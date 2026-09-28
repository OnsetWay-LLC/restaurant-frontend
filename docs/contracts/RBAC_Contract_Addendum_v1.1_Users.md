# RBAC + App Access Contract — إضافة v1.1: المستخدمين (Users)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة (Addendum) على الـContract الأساسي — فيه **الجديد بس**
**التاريخ:** 2026-09-24
**المرجع بالـSRS:** ز-1 الصلاحيات والأمان (SEC) — `FR-SEC-001` إدارة المستخدمين، `FR-SEC-023` نطاق الصلاحية

---

# 0. ملخص الإضافة

انضافت 3 endpoints للقراءة فقط:

| # | Method | Endpoint | الصلاحية | الاستخدام |
|---|---|---|---|---|
| 1 | GET | `/security/users` | `sec.user.view` | شاشة قائمة المستخدمين |
| 2 | GET | `/security/users/:id` | `sec.user.view` | بروفايل مستخدم |
| 3 | GET | `/security/users/:id/roles` | `sec.scope.view` | الأدوار المعيّنة للمستخدم + `assignment_id` للـRevoke |

وانضافت صلاحية جديدة:

```text
sec.user.view
```

ما تغيّر أي Endpoint موجود بالـContract الأساسي.

---

# 1. صلاحية جديدة: `sec.user.view` 

| الصلاحية | الاستخدام |
| -------- | --------- |
| `sec.user.view` | عرض قائمة المستخدمين وبروفايل المستخدم | 

- معطاة افتراضياً لـ`OWNER` فقط.
- الـOWNER بيقدر يعطيها لأي Role ثاني عن طريق `PUT /security/roles/:id/permissions` (§27 بالـContract الأساسي).
- بتظهر بـ`GET /security/permissions` تحت `owner_module = SEC`.

الصلاحيات المطلوبة لشاشة المستخدمين كاملة: 

```text
sec.user.view        → قائمة المستخدمين + البروفايل
sec.scope.view       → تبويب الأدوار المعيّنة
sec.permission.view  → تبويب الصلاحيات الفعلية (Effective Permissions)
sec.user.update      → إضافة Role / Revoke
```

---

# 2. قائمة المستخدمين

## GET `/security/users`

```http
GET /api/v1/security/users?page=1&limit=20&search=ahmad&status=active
Authorization: Bearer <access_token>
```

Required:

```text
sec.user.view
Tenant
```

Query Parameters:

| الحقل | النوع | إجباري | الافتراضي | القواعد |
| ----- | ----- | ------ | --------- | ------- |
| `page` | number | لا | `1` | رقم صحيح ≥ 1 |
| `limit` | number | لا | `20` | رقم صحيح من 1 لـ 100 |
| `search` | string | لا | — | بحث جزئي (بدون حساسية أحرف) بـ `username` أو `email` أو `full_name` أو `phone`. حد أقصى 100 حرف |
| `status` | string | لا | — | `active` أو `suspended` أو `terminated` |

Response `200 OK`:

```json
{
  "items": [
    {
      "id": "c2351a14-8496-438a-998c-89a2c394a04f",
      "username": "cashier1",
      "email": "cashier@example.com",
      "phone": null,
      "full_name": "Cashier User",
      "status": "active",
      "default_branch_id": "BRANCH_UUID",
      "mfa_enabled": false,
      "last_login_at": "2026-09-24T10:15:00.000Z",
      "created_at": "2026-09-10T08:00:00.000Z",
      "roles": [
        "CASHIER"
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

ملاحظات:

- القائمة بتنقرأ من `items`، و`total` هو عدد كل المستخدمين المطابقين (مش بس الصفحة الحالية).
- الترتيب حسب `full_name` تصاعدياً.
- `roles` = أكواد الأدوار المعيّنة للمستخدم **حالياً** (بدون المُلغاة). للعرض بالجدول بس — تفاصيل كل تعيين (النطاق والفرع) من §4.
- المستخدمين بكل الحالات بيطلعوا إذا ما انبعت `status`.
- الـBackend **ما بيرجّع أبداً** كلمة المرور أو الـPIN أو سر الـMFA.

أخطاء التحقق `400 Bad Request`:

```json
{
  "message": ["status must be one of the following values: active, suspended, terminated"],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

# 3. بروفايل مستخدم

## GET `/security/users/:id`

```http
GET /api/v1/security/users/USER_UUID
Authorization: Bearer <access_token>
```

Required:

```text
sec.user.view
Tenant
```

Response `200 OK`:

```json
{
  "id": "c2351a14-8496-438a-998c-89a2c394a04f",
  "employee_id": null,
  "username": "cashier1",
  "email": "cashier@example.com",
  "phone": null,
  "full_name": "Cashier User",
  "status": "active",
  "default_branch_id": "BRANCH_UUID",
  "locale_code": null,
  "mfa_enabled": false,
  "must_change_password": true,
  "last_login_at": "2026-09-24T10:15:00.000Z",
  "locked_until": null,
  "deactivated_at": null,
  "deactivated_reason": null,
  "created_at": "2026-09-10T08:00:00.000Z",
  "updated_at": null
}
```

معنى الحقول المهمة للعرض:

| الحقل | المعنى |
| ----- | ------ |
| `status` | `active` نشط / `suspended` موقوف / `terminated` منتهي |
| `locked_until` | إذا مش `null` وتاريخه بالمستقبل → الحساب مقفول مؤقتاً بسبب محاولات دخول فاشلة |
| `must_change_password` | لازم يغيّر كلمة المرور بأول دخول |
| `mfa_enabled` | فعّل التحقق الثنائي |
| `deactivated_at` / `deactivated_reason` | متى وليش انعطّل الحساب |

Errors:

| HTTP | Code | المعنى |
| ---- | ---- | ------ |
| 400 | — | الـ`id` مش UUID |
| 404 | `USER_NOT_FOUND` | المستخدم مش موجود |

---

# 4. الأدوار المعيّنة للمستخدم

## GET `/security/users/:id/roles`

```http
GET /api/v1/security/users/USER_UUID/roles
GET /api/v1/security/users/USER_UUID/roles?include_revoked=true
Authorization: Bearer <access_token>
```

Required:

```text
sec.scope.view
Tenant
```

Query Parameters:

| الحقل | النوع | إجباري | الافتراضي | القواعد |
| ----- | ----- | ------ | --------- | ------- |
| `include_revoked` | boolean | لا | `false` | بالضبط `true` أو `false`. `true` بيرجّع التعيينات المُلغاة كمان (سجل تاريخي) |

Response `200 OK`:

```json
{
  "user_id": "USER_UUID",
  "items": [
    {
      "assignment_id": "ASSIGNMENT_UUID_1",
      "role": {
        "id": "ROLE_UUID",
        "code": "CASHIER",
        "name": "Cashier"
      },
      "scope_type": "branch",
      "branch": {
        "id": "BRANCH_UUID",
        "code": "H0001",
        "name": "Head Office"
      },
      "station_id": null,
      "is_active": true,
      "effective_from": "2026-09-17T09:00:00.000Z",
      "effective_to": null,
      "created_by": "ACTOR_UUID",
      "created_at": "2026-09-17T09:00:00.000Z"
    },
    {
      "assignment_id": "ASSIGNMENT_UUID_2",
      "role": {
        "id": "ROLE_UUID_2",
        "code": "OWNER",
        "name": "Owner"
      },
      "scope_type": "tenant",
      "branch": null,
      "station_id": null,
      "is_active": true,
      "effective_from": "2026-09-01T09:00:00.000Z",
      "effective_to": null,
      "created_by": null,
      "created_at": "2026-09-01T09:00:00.000Z"
    }
  ]
}
```

ملاحظات:

- كل عنصر = **تعيين واحد**. نفس الـRole على فرعين = عنصرين منفصلين.
- `scope_type = tenant` → `branch = null` (صلاحية على كل المطعم).
- `assignment_id` هو اللي بينبعت لـRevoke:

```http
POST /security/users/:userId/roles/:assignmentId/revoke
```

- هيك **ما عاد في داعي** الفرونت تحتفظ بالـ`assignment.id` من رد الـAssign (الملاحظة بـ§30 بالـContract الأساسي). بعد أي Assign أو Revoke، أعيدي تحميل هالـEndpoint.
- الترتيب: الفعّالة أول، بعدين حسب كود الـRole، بعدين كود الفرع.
- مع `include_revoked=true` التعيينات المُلغاة بيكون فيها `is_active = false` و`effective_to` فيه تاريخ الإلغاء.

Errors:

| HTTP | Code | المعنى |
| ---- | ---- | ------ |
| 400 | — | الـ`id` مش UUID، أو `include_revoked` قيمته مش `true`/`false` |
| 404 | `USER_NOT_FOUND` | المستخدم مش موجود |

---

# 5. شاشة المستخدمين المقترحة (تحديث على §49)

```text
Security
└── Users                              GET /security/users
     └── User Profile
          ├── General Information       GET /security/users/:id
          ├── Assigned Roles            GET /security/users/:id/roles
          │    ├── Add Role             POST /security/users/:id/roles
          │    └── Revoke               POST /security/users/:userId/roles/:assignmentId/revoke
          └── Effective Permissions     GET /security/users/:id/effective-permissions
```

الـRoutes المقترحة (حسب الـSRS):

```text
/security/users          → UsersListScreen
/security/users/:id      → User Profile
```

إظهار الأقسام حسب الصلاحيات:

| القسم / الزر | الصلاحية |
| ------------ | -------- |
| Sidebar → Users + القائمة + البروفايل | `sec.user.view` |
| تبويب Assigned Roles | `sec.scope.view` |
| زر Add Role / Revoke | `sec.user.update` |
| تبويب Effective Permissions | `sec.permission.view` |

ترتيب التحميل عند فتح البروفايل:

```text
GET /security/users/:id
GET /security/users/:id/roles          (إذا عنده sec.scope.view)
GET /security/users/:id/effective-permissions   (لما ينفتح التبويب)
```

---

# 6. تحديث قائمة الـAPI (إضافة على §50)

```text
GET
/security/users

GET
/security/users/:id

GET
/security/users/:id/roles
```

---

# 7. أكواد أخطاء (إضافة على §35)

ما في أكواد جديدة. الـEndpoints الجديدة بتستعمل:

```text
USER_NOT_FOUND
PERMISSION_DENIED
```

---

# 8. غير متوفر حالياً

مذكور بالـSRS (FR-SEC-001) بس **مش مبني بالـBackend لسا** — الفرونت ما تعمل أزراره هلأ:

```text
POST  /security/users        إنشاء مستخدم
PATCH /security/users/:id    تعديل / تعطيل مستخدم
```

رح ينضافوا بإضافة لاحقة على الـContract.
