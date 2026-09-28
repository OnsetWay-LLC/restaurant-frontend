# RBAC + App Access Contract — إضافة v1.3: تأكيد الإيميل (Email Verification)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة (Addendum) على v1.2 — فيه **الجديد بس**
**التاريخ:** 2026-09-28
**ملاحظة:** هاي الميزة **قرار من المشروع** (مش من الـSRS) — هدفها نضمن إنه الإيميل اللي بيدخله الأونر للموظف صحيح وتابع إله.

---

# 0. الفكرة باختصار

- كل مستخدم جديد **لازم يأكد إيميله** قبل ما يقدر يسجل دخول. **إجباري**.
- الأونر بينشئ المستخدم → النظام بيبعت **رابط تأكيد** على إيميل الموظف تلقائياً.
- الموظف بيكبس الرابط → بتنفتح صفحة بالفرونت → الفرونت بتبعت التوكن للـBackend → الإيميل بيصير مؤكد.
- قبل التأكيد: أي محاولة دخول بترجع `403 EMAIL_NOT_VERIFIED` (حتى لو كلمة السر صح).
- المستخدمين القدام (الموجودين قبل هاي الإضافة) معتبرين **مؤكدين** — ما حدا انقفل.

```text
الأونر: POST /security/users  (email إجباري)
        │
        ▼
   📧 إيميل للموظف فيه زر "Verify Email"
        │   الرابط: {FRONTEND}/verify-email?token=XXXX
        ▼
الفرونت: صفحة /verify-email  →  POST /auth/verify-email { token }
        │
        ▼
   ✅ email_verified_at = تاريخ التأكيد  →  الموظف بيقدر يسجل دخول
```

---

# 1. التغييرات على الموجود

## 1.1 `POST /security/users` — الإيميل صار إجباري

| الحقل   | قبل     | هلأ        |
| ------- | ------- | ---------- |
| `email` | اختياري | **إجباري** |

الرد فيه حقلين جداد:

```json
{
  "id": "USER_UUID",
  "username": "verify.test",
  "email": "employee@example.com",
  "email_verified_at": null,
  "...": "باقي حقول البروفايل زي v1.2",
  "verification_email_sent": true
}
```

| الحقل                     | المعنى                                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `email_verified_at`       | `null` = لسا ما أكّد. تاريخ = أكّد بهاد الوقت                                                                          |
| `verification_email_sent` | `true` = الإيميل انبعت. `false` = صار خطأ بالإرسال (المستخدم انعمل عادي) — اعرضي تنبيه للأونر مع زر "إعادة إرسال" (§3) |

## 1.2 `GET /security/users` و `GET /security/users/:id`

صار فيهم الحقل:

```json
"email_verified_at": "2026-09-28T09:10:00.000Z"
```

أو `null`.

**اقتراح للعرض:** جنب الإيميل شارة:

- `email_verified_at != null` → ✅ "مؤكد"
- `email_verified_at == null` → ⏳ "بانتظار التأكيد" + زر "إعادة إرسال الرابط" (إذا المستخدم عنده `sec.user.update`)

## 1.3 `POST /auth/login` — خطأ جديد

إذا كلمة السر صح بس الإيميل مش مؤكد:

`403 Forbidden`

```json
{
  "statusCode": 403,
  "code": "EMAIL_NOT_VERIFIED",
  "message": "Your email is not verified. Please use the link sent to your email."
}
```

نص مقترح: **"لم يتم تأكيد بريدك الإلكتروني بعد. افتح الرابط المرسل إلى بريدك لتفعيل حسابك، أو تواصل مع المسؤول لإعادة إرساله."**

⚠️ هاد `403` مش `401` — ما في توكن أصلاً، فبس اعرضي الرسالة بشاشة الدخول.

---

# 2. صفحة تأكيد الإيميل (جديدة بالفرونت)

## الـRoute

```text
/verify-email?token=XXXX
```

هاد الرابط اللي بيوصل بالإيميل. الـBackend بيبنيه من إعداد `FRONTEND_RESET_BASE_URL` (نفس الإعداد اللي بيستعمله reset-password)، يعني الصفحة لازم تكون على نفس الدومين تبع صفحة `/reset-password`.

## شو بتعمل الصفحة

1. تقرأ `token` من الـquery string.
2. تبعته مباشرة (بدون ما المستخدم يكبس إشي) على:

## POST `/auth/verify-email`

```http
POST /api/v1/auth/verify-email
Content-Type: application/json
```

**عام** — بدون `Authorization`.

```json
{ "token": "81103GFRszO-V37wkp3KsPLss-yPzg-EgpHUsRgvGDY" }
```

Response `200 OK`:

```json
{
  "success": true,
  "email": "employee@example.com"
}
```

→ اعرضي: **"تم تأكيد بريدك الإلكتروني بنجاح ✅"** + زر "تسجيل الدخول".

Error `400 Bad Request`:

```json
{
  "code": "INVALID_OR_EXPIRED_VERIFICATION_TOKEN",
  "message": "The verification link is invalid or expired."
}
```

→ اعرضي: **"رابط التأكيد غير صالح أو منتهي الصلاحية. تواصل مع المسؤول لإرسال رابط جديد."**

متى بيطلع هاد الخطأ:

- التوكن غلط.
- التوكن انتهت صلاحيته (**24 ساعة**).
- التوكن انستعمل قبل (كل رابط **لمرة وحدة**).
- الأونر بعت رابط جديد بعده (الرابط القديم بيبطل).

⚠️ **مهم:** إذا الصفحة بتنعمل refresh أو بتنفتح مرتين، الطلب الثاني رح يرجع `400` لأنه التوكن انستعمل. الأفضل تبعتي الطلب **مرة وحدة** بس عند فتح الصفحة (مثلاً في React: حماية من التشغيل المزدوج بـ`useEffect` بالـStrictMode).

---

# 3. إعادة إرسال رابط التأكيد (للأونر)

## POST `/security/users/:id/send-verification-email`

```http
POST /api/v1/security/users/USER_UUID/send-verification-email
Authorization: Bearer <access_token>
```

Required:

```text
sec.user.update
Tenant
```

بدون body.

Response `200 OK`:

```json
{
  "message": "Verification email sent.",
  "sent_to": "employee@example.com"
}
```

- بيبعت رابط جديد، و**الرابط القديم بيبطل**.
- استعمليه لزر "إعادة إرسال الرابط" بصفحة المستخدم أو بعد `verification_email_sent: false`.

Errors:

| HTTP | Code                     | المعنى                        | نص مقترح                          |
| ---- | ------------------------ | ----------------------------- | --------------------------------- |
| 404  | `USER_NOT_FOUND`         | المستخدم مش موجود             |                                   |
| 409  | `EMAIL_ALREADY_VERIFIED` | الإيميل مؤكد أصلاً            | "البريد مؤكد مسبقاً" — خبّي الزر  |
| 422  | `USER_EMAIL_MISSING`     | المستخدم ما إله إيميل         |                                   |
| 503  | `EMAIL_DELIVERY_FAILED`  | فشل الإرسال (إعدادات الإيميل) | "تعذّر إرسال البريد، حاول لاحقاً" |

---

# 4. تحديث الشاشات

```text
Security
└── Users
     ├── مستخدم جديد               POST /security/users   (email صار إجباري)
     │    └── بعد النجاح: إذا verification_email_sent = false → تنبيه + زر إعادة إرسال
     └── User Profile
          └── General Information
               └── Email  [✅ مؤكد | ⏳ بانتظار التأكيد  + إعادة إرسال]
                                                    POST /security/users/:id/send-verification-email

Public (بدون تسجيل دخول)
└── /verify-email?token=...          POST /auth/verify-email

Login
└── معالجة 403 EMAIL_NOT_VERIFIED
```

| الزر               | الصلاحية                                                     |
| ------------------ | ------------------------------------------------------------ |
| إعادة إرسال الرابط | `sec.user.update` (ويظهر بس إذا `email_verified_at == null`) |

---

# 5. تحديث قائمة الـAPI

```text
POST
/auth/verify-email                                (عام)

POST
/security/users/:id/send-verification-email
```

---

# 6. أكواد أخطاء جديدة

```text
EMAIL_NOT_VERIFIED                       (403 — login)
INVALID_OR_EXPIRED_VERIFICATION_TOKEN    (400 — verify-email)
EMAIL_ALREADY_VERIFIED                   (409 — resend)
USER_EMAIL_MISSING                       (422 — resend)
EMAIL_DELIVERY_FAILED                    (503 — resend)
```
