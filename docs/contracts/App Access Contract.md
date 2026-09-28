# RBAC + App Access Contract — إضافة v1.2: إدارة المستخدمين (إنشاء / تعديل / تغيير كلمة السر)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة (Addendum) على الـContract الأساسي وعلى إضافة v1.1 — فيه **الجديد بس**
**التاريخ:** 2026-09-27
**المرجع بالـSRS:** ز-1 الصلاحيات والأمان (SEC) — `FR-SEC-001` إدارة المستخدمين، `FR-SEC-007` سياسة كلمات المرور

---

# 0. ملخص الإضافة

انضافت 3 endpoints:

| #   | Method | Endpoint                              | الصلاحية                                | الاستخدام                                                |
| --- | ------ | ------------------------------------- | --------------------------------------- | -------------------------------------------------------- |
| 1   | POST   | `/security/users`                     | `sec.user.create`                       | إنشاء مستخدم جديد بكلمة سر مبدئية                        |
| 2   | PATCH  | `/security/users/:id`                 | `sec.user.update`                       | تعديل الاسم / الفرع الافتراضي، أو تعطيل / إرجاع المستخدم |
| 3   | POST   | `/security/users/:id/change-password` | — (أي مستخدم مسجّل دخول، لحسابه هو فقط) | المستخدم بيغيّر كلمة سره                                 |

- ما في صلاحيات جديدة. `sec.user.create` و`sec.user.update` موجودات من قبل ومعطاة للـOWNER.
- ما تغيّر أي endpoint موجود.
- هيك بيتلغى البند §8 "غير متوفر حالياً" بإضافة v1.1 — الـPOST والـPATCH صاروا موجودين.

---

# 1. رحلة الأونر كاملة (للشاشات)

```text
1. GET  /security/permissions                     → كتالوج الصلاحيات
2. POST /security/roles                           → إنشاء دور
3. PUT  /security/roles/:id/permissions           → تحديد صلاحيات الدور
4. POST /security/users                           → إنشاء المستخدم        ✨ جديد
5. POST /security/users/:id/roles                 → إعطاء المستخدم دور (كل المطعم أو فرع)
6. GET  /security/users/:id/effective-permissions → التأكد من صلاحياته الفعلية
```

⚠️ **الصلاحيات ما بتنعطى للمستخدم مباشرة.** بتنعطى للدور، والدور بينعطى للمستخدم مع نطاق (`tenant` = كل المطعم، `branch` = فروع محددة). إذا موظف واحد بدّه صلاحيات مختلفة، بينعمله دور خاص.

⚠️ بعد أي تغيير على أدوار أو صلاحيات مستخدم، التوكن القديم تبعه بيرجع `401 AUTHORIZATION_CHANGED` — لازم يسجّل دخول من جديد (موجود بالـContract الأساسي).

---

# 2. إنشاء مستخدم

## POST `/security/users`

```http
POST /api/v1/security/users
Authorization: Bearer <access_token>
Content-Type: application/json
```

Required:

```text
sec.user.create
Tenant
```

Body:

```json
{
  "username": "cashier2",
  "full_name": "Cashier Two",
  "email": "cashier2@onsetway.local",
  "phone": "0790000002",
  "default_branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
  "password": "Temp@12345"
}
```

| الحقل               | النوع  | إجباري | القواعد                                                                                                        |
| ------------------- | ------ | ------ | -------------------------------------------------------------------------------------------------------------- |
| `username`          | string | نعم    | 3–100 حرف. أحرف إنجليزية وأرقام و `.` `_` `-` فقط (بدون مسافات). لازم يكون فريد                                |
| `full_name`         | string | نعم    | حتى 200 حرف                                                                                                    |
| `email`             | string | لا     | إيميل صحيح، حتى 255. لازم يكون فريد. **الدخول للنظام بالإيميل** — فالمستخدم اللي بدّه يدخل لازم يكون إله إيميل |
| `phone`             | string | لا     | حتى 30 حرف. لازم يكون فريد                                                                                     |
| `default_branch_id` | UUID   | لا     | فرع موجود                                                                                                      |
| `password`          | string | نعم    | كلمة السر المبدئية — 8 أحرف وفوق، فيها حرف كبير + حرف صغير + رقم + رمز                                         |

### توليد كلمة السر (مقترح للفرونت)

- حطي زر **"توليد"** جنب حقل كلمة السر، بيولّد كلمة قوية **بالمتصفح** ويعبّيها بالحقل (مثلاً 12 حرف فيها كبير + صغير + رقم + رمز).
- الأونر بيشوفها وبيعطيها للموظف، أو بيكتب وحدة بإيده.
- الـBackend **ما بيولّد ولا بيرجّع** كلمة السر أبداً (لأسباب أمنية) — هي بتنبعت بالـbody بس.

Response `201 Created`:

```json
{
  "id": "bee21843-ac5f-47a4-bdbf-3b328337b5a1",
  "employee_id": null,
  "username": "cashier2",
  "email": "cashier2@onsetway.local",
  "phone": "0790000002",
  "full_name": "Cashier Two",
  "status": "active",
  "default_branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
  "locale_code": null,
  "mfa_enabled": false,
  "must_change_password": true,
  "last_login_at": null,
  "locked_until": null,
  "deactivated_at": null,
  "deactivated_reason": null,
  "created_at": "2026-09-27T13:08:28.596Z",
  "updated_at": null
}
```



- نفس شكل البروفايل (`GET /security/users/:id`).
- المستخدم بينعمل `active` وبدون أدوار — بعدها أعطيه دور (الخطوة 5 بـ§1).
- الـBackend **ما بيرجّع أبداً** كلمة السر أو الـhash.

Errors:

| HTTP | Code                    | المعنى                         | نص مقترح                     |
| ---- | ----------------------- | ------------------------------ | ---------------------------- |
| 400  | —                       | حقل ناقص أو غلط، كلمة سر ضعيفة | رسائل التحقق                 |
| 409  | `SEC_USERNAME_EXISTS`   | اسم المستخدم مستعمل            | "اسم المستخدم مستعمل بالفعل" |
| 409  | `SEC_USER_EMAIL_EXISTS` | الإيميل مستعمل                 | "هذا البريد مسجَّل بالفعل"   |
| 409  | `SEC_USER_PHONE_EXISTS` | الهاتف مستعمل                  | "رقم الهاتف مسجَّل بالفعل"   |
| 422  | `BRANCH_NOT_FOUND`      | الفرع الافتراضي مش موجود       |                              |

---

# 3. تعديل / تعطيل مستخدم

## PATCH `/security/users/:id`

```http
PATCH /api/v1/security/users/USER_UUID
Authorization: Bearer <access_token>
Idempotency-Key: <UUID>
Content-Type: application/json
```

Required:

```text
sec.user.update
Tenant
```

⚠️ هيدر `Idempotency-Key` **إجباري** (UUID). ولّديه عند فتح نموذج التعديل، وأعيدي نفسه إذا صار retry.

Body — كل الحقول اختيارية، بس لازم واحد على الأقل:

| الحقل               | النوع          | القواعد                                     |
| ------------------- | -------------- | ------------------------------------------- |
| `status`            | string         | `active` / `suspended` / `terminated`       |
| `full_name`         | string         | حتى 200 حرف                                 |
| `default_branch_id` | UUID أو `null` | فرع موجود، أو `null` لإلغاء الفرع الافتراضي |

أمثلة:

```json
{ "status": "suspended" }
```

```json
{ "full_name": "Cashier Two Updated", "default_branch_id": null }
```

Response `200 OK`: نفس شكل البروفايل (§2) بالقيم الجديدة.

### معنى الحالات

| الحالة       | المعنى             | الزر المقترح                        |
| ------------ | ------------------ | ----------------------------------- |
| `active`     | نشط                | "تفعيل" (يظهر إذا الحالة مش active) |
| `suspended`  | موقوف مؤقتاً       | "إيقاف"                             |
| `terminated` | منتهي (بديل الحذف) | "إنهاء الحساب" — مع تأكيد           |

- **التعطيل** (`suspended` أو `terminated`):
  - بيتسجل `deactivated_at`.
  - **بتنلغى كل جلساته** فوراً — أي طلب بتوكنه بيرجع `401`، والدخول مرفوض.
- **الإرجاع لـ`active`**: `deactivated_at` بيرجع `null` والمستخدم بيقدر يدخل.
- **ما في حذف (DELETE) أبداً** — الحذف = `terminated`. ما تعملي زر حذف.
- **المستخدم ما بيقدر يغيّر حالة حسابه هو** — خبّي أزرار الإيقاف/الإنهاء بصفحة الشخص المسجّل دخول.

Errors:

| HTTP | Code                            | المعنى                                        |
| ---- | ------------------------------- | --------------------------------------------- |
| 400  | —                               | Idempotency-Key ناقص/غلط، body فاضي، قيمة غلط |
| 403  | `SEC_SELF_STATUS_CHANGE_DENIED` | محاولة تغيير حالة حسابك إنتِ                  |
| 404  | `USER_NOT_FOUND`                | المستخدم مش موجود                             |
| 422  | `BRANCH_NOT_FOUND`              | الفرع مش موجود                                |

---

# 4. تغيير كلمة السر

## POST `/security/users/:id/change-password`

```http
POST /api/v1/security/users/MY_USER_UUID/change-password
Authorization: Bearer <access_token>
Content-Type: application/json
```

Required:

```text
مستخدم مسجّل دخول — لحسابه هو فقط (الـid لازم يكون نفس id المستخدم الحالي)
```

Body:

```json
{
  "current_password": "Temp@12345",
  "new_password": "MyNew@Pass2026"
}
```

| الحقل              | القواعد                                                      |
| ------------------ | ------------------------------------------------------------ |
| `current_password` | كلمة السر الحالية                                            |
| `new_password`     | 8 أحرف وفوق، حرف كبير + صغير + رقم + رمز، ومختلفة عن الحالية |

Response `200 OK`:

```json
{
  "message": "Password changed successfully.",
  "must_change_password": false
}
```

Errors:

| HTTP | Code                            | المعنى                             | نص مقترح                        |
| ---- | ------------------------------- | ---------------------------------- | ------------------------------- |
| 400  | —                               | كلمة السر الجديدة ضعيفة / حقل ناقص | رسائل التحقق                    |
| 403  | `SEC_CHANGE_PASSWORD_SELF_ONLY` | محاولة تغيير كلمة سر مستخدم ثاني   |                                 |
| 422  | `SEC_CURRENT_PASSWORD_INVALID`  | كلمة السر الحالية غلط              | "كلمة المرور الحالية غير صحيحة" |
| 422  | `SEC_PASSWORD_REUSE_DENIED`     | الجديدة نفس الحالية                | "اختر كلمة مرور مختلفة"         |

⚠️ `SEC_CURRENT_PASSWORD_INVALID` هو `422` مش `401` — **لا تعملي logout** عليه، اعرضي رسالة بس.

### `must_change_password` — اختياري مش إجباري

- المستخدم الجديد بيكون عنده `must_change_password: true` (يعني لسا عم يستعمل الكلمة المبدئية).
- القيمة بترجع بـ`POST /auth/login` داخل `user`، وبالبروفايل.
- **ما بتمنع أي إشي** — المستخدم بيقدر يستعمل النظام عادي.
- اقتراح: إذا `true`، اعرضي تنبيه صغير بعد الدخول "ننصحك بتغيير كلمة المرور المبدئية" مع زر يفتح شاشة التغيير. بعد التغيير بتصير `false`.

---

# 5. شاشة المستخدمين (تحديث على §5 بإضافة v1.1)

```text
Security
└── Users                              GET  /security/users
     ├── زر "مستخدم جديد"               POST /security/users                        ✨
     └── User Profile
          ├── General Information       GET   /security/users/:id
          │    ├── تعديل                PATCH /security/users/:id                   ✨
          │    └── إيقاف / تفعيل / إنهاء PATCH /security/users/:id  {status}        ✨
          ├── Assigned Roles            GET  /security/users/:id/roles
          │    ├── Add Role             POST /security/users/:id/roles
          │    └── Revoke               POST /security/users/:userId/roles/:assignmentId/revoke
          └── Effective Permissions     GET  /security/users/:id/effective-permissions

My Account
└── تغيير كلمة المرور                   POST /security/users/:myId/change-password   ✨
```

إظهار الأزرار حسب الصلاحيات:

| القسم / الزر                  | الصلاحية                                    |
| ----------------------------- | ------------------------------------------- |
| زر "مستخدم جديد"              | `sec.user.create`                           |
| تعديل / إيقاف / تفعيل / إنهاء | `sec.user.update` (ومش على حساب الشخص نفسه) |
| تغيير كلمة المرور (حسابي)     | أي مستخدم مسجّل دخول                        |

`myId` = `user.id` من رد الدخول أو من `GET /security/me/access-profile`.

---

# 6. ملاحظة: النطاق (tenant / branch)

- صلاحيات بنطاق `branch` بتشتغل بس على الـendpoints اللي بتقبل نطاق الفرع.
- الـendpoints الحالية (المستخدمين، الأدوار، المخزون…) معمولة بنطاق `tenant` — يعني دور معطى على **فرع** ما بيفتحها.
- تحويل بعض الشاشات (مثل المخزون) لنطاق الفرع رح يجي بتحديث لاحق.

---

# 7. تحديث قائمة الـAPI (إضافة على §50)

```text
POST
/security/users

PATCH
/security/users/:id

POST
/security/users/:id/change-password
```

---

# 8. أكواد أخطاء جديدة (إضافة على §35)

```text
SEC_USERNAME_EXISTS
SEC_USER_EMAIL_EXISTS
SEC_USER_PHONE_EXISTS
SEC_SELF_STATUS_CHANGE_DENIED
SEC_CHANGE_PASSWORD_SELF_ONLY
SEC_CURRENT_PASSWORD_INVALID
SEC_PASSWORD_REUSE_DENIED
BRANCH_NOT_FOUND
```
