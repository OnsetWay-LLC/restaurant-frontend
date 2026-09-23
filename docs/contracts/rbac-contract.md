# RBAC + App Access Frontend Integration Contract

**Project:** Onset Way Restaurant
**Backend:** NestJS + PostgreSQL + Knex
**API Version:** `/api/v1`
**Status:** Approved for Frontend Integration

---

# 1. Purpose

هذا الـContract يحدد طريقة ربط الـFrontend مع نظام:

* Authentication Context
* Application Access
* Roles
* Permissions
* Role Inheritance
* ALLOW / DENY
* Tenant / Branch Scope
* Effective Permissions
* User Role Assignments
* Privilege Escalation Protection

الـBackend هو **Final Authorization Authority**.

الـFrontend مسؤول فقط عن:

* عرض التطبيقات المسموحة.
* Filter للـSidebar.
* حماية Routes على مستوى UX.
* إظهار/إخفاء Buttons وActions.
* إرسال API Requests.
* التعامل مع `401 / 403 / 404 / 409 / 422`.

الـFrontend **لا يعيد حساب RBAC**.

---

# 2. Base URL

Development:

```text
http://localhost:3000/api/v1
```

جميع RBAC endpoints تحتاج:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

الـLogin وMFA Contract منفصل ومطبق مسبقًا.

---

# 3. Authorization Model

النظام يعمل بهذا التسلسل:

```text
User
 ↓
Role Assignment
 ↓
Role
 ↓
Direct Permissions
 +
Inherited Permissions
 ↓
ALLOW / DENY Resolution
 ↓
Scope Resolution
Tenant / Branch / Station
 ↓
Effective Authority
```

الـRole لا تحدد UI بشكل مباشر.

الـPermissions الناتجة عن الـRole هي التي تحدد ما يستطيع المستخدم فعله.

---

# 4. Application Access

التطبيقات الداخلية الحالية:

```text
restaurant
pos
kds
```

الـBackend تمثل الدخول إليها كـPermissions عادية داخل نفس RBAC:

```text
app.restaurant.access
app.pos.access
app.kds.access
```

لا يوجد Authorization system منفصل للتطبيقات.

لا يوجد:

```text
user_applications
role_applications
```

App Access جزء من الـRBAC نفسه.

---

# 5. Important Distinction

## App Access

يحدد:

```text
هل المستخدم يستطيع دخول التطبيق؟
```

مثال:

```text
app.pos.access
```

---

## Feature Permission

تحدد ماذا يستطيع أن يفعل داخل التطبيق.

مثال:

```text
pos.sale.create
org.branch.view
org.branch.update
reports.view
```

---

## Scope

يحدد أين يستطيع تنفيذ العملية.

مثال:

```text
Tenant
→ Restaurant-wide

Branch H0001
→ فقط داخل H0001
```

إذن:

```text
App Access
→ WHERE can I enter?

Permission
→ WHAT can I do?

Scope
→ WHERE can I do it?
```

---

# 6. Current Default System Role App Access

الـSeed الحالية تحتوي Default mappings:

```text
OWNER
→ restaurant
→ pos
→ kds

BRANCH_MANAGER
→ restaurant

CASHIER
→ pos

KITCHEN
→ kds
```

هذا ليس Hardcoded authorization logic.

العلاقة مخزنة كـPermissions داخل:

```text
sec_role_permissions
```

مثال:

```text
CASHIER
↓
app.pos.access
```

وبالتالي الـOwner يستطيع لاحقًا إدارة الـRole permissions من نفس RBAC system حسب الـbusiness rules المعتمدة.

---

# 7. Current User Access Profile

## GET `/security/me/access-profile`

هذه أهم Endpoint للـFrontend Runtime.

تُستدعى بعد نجاح:

```text
Login
↓
MFA if required
↓
Access Token
```

Request:

```http
GET /api/v1/security/me/access-profile
Authorization: Bearer <access_token>
```

لا يوجد Body.

ولا يحتاج المستخدم:

```text
sec.permission.view
```

لأنه يطلب صلاحيات **نفسه**.

الـBackend تعرف المستخدم من الـJWT.

الـFrontend لا ترسل `userId`.

---

# 8. Access Profile Response

مثال:

```json
{
  "user": {
    "id": "c2351a14-8496-438a-998c-89a2c394a04f",
    "username": "test.mfa",
    "email": "user@example.com",
    "full_name": "Test MFA User"
  },

  "roles": [
    "OWNER"
  ],

  "requires_mfa": true,

  "applications": [
    {
      "code": "restaurant",
      "tenant_access": true,
      "branch_ids": [
        "branch-uuid-1",
        "branch-uuid-2"
      ]
    },
    {
      "code": "pos",
      "tenant_access": true,
      "branch_ids": [
        "branch-uuid-1",
        "branch-uuid-2"
      ]
    },
    {
      "code": "kds",
      "tenant_access": true,
      "branch_ids": [
        "branch-uuid-1",
        "branch-uuid-2"
      ]
    }
  ],

  "allowed_branches": [
    "branch-uuid-1",
    "branch-uuid-2"
  ],

  "perm_hash": "sha256-value",

  "scopes": {
    "tenant": {
      "permissions": [
        {
          "code": "app.restaurant.access",
          "effect": "allow"
        }
      ]
    },

    "branches": [
      {
        "branch_id": "branch-uuid-1",
        "permissions": [
          {
            "code": "org.branch.view",
            "effect": "allow"
          }
        ]
      }
    ],

    "stations": []
  }
}
```

---

# 9. Meaning of `applications[]`

مثال:

```json
{
  "code": "pos",
  "tenant_access": false,
  "branch_ids": [
    "H0001_UUID"
  ]
}
```

المعنى:

```text
POS ✅

لكن فقط على Branch H0001
```

مثال:

```json
{
  "code": "restaurant",
  "tenant_access": true,
  "branch_ids": [
    "H0001_UUID",
    "H0002_UUID"
  ]
}
```

المعنى:

```text
Restaurant Management ✅
Restaurant-wide authority
```

---

# 10. App Launcher

بعد تحميل:

```http
GET /security/me/access-profile
```

الـFrontend تستخدم فقط:

```json
applications
```

لتحديد Cards التي تظهر.

مثال Backend:

```json
{
  "applications": [
    {
      "code": "restaurant"
    },
    {
      "code": "pos"
    }
  ]
}
```

Frontend تعرض:

```text
Restaurant Management ✅
Point of Sale ✅
```

ولا تعرض:

```text
Kitchen Display ❌
```

الـFrontend **لا تستنتج App Access** من:

```text
orders.view
pos.sale.create
reports.view
```

ولا تعمل:

```ts
if (
  permissions.includes('pos.sale.create') ||
  permissions.includes('pos.payment.create')
) {
  showPOS();
}
```

هذا ممنوع.

App Launcher تعتمد فقط على:

```text
applications[]
```

القادمة من الـBackend.

---

# 11. App Catalog

الـFrontend يمكن أن تحتفظ بـUI Catalog ثابت:

```ts
const APP_CATALOG = [
  {
    code: 'restaurant',
    title: 'Restaurant Management',
    path: '/apps/restaurant',
  },
  {
    code: 'pos',
    title: 'Point of Sale',
    path: '/apps/pos',
  },
  {
    code: 'kds',
    title: 'Kitchen Display',
    path: '/apps/kds',
  },
];
```

ثم:

```ts
const availableApps = APP_CATALOG.filter((app) =>
  accessProfile.applications.some(
    (allowedApp) => allowedApp.code === app.code,
  ),
);
```

---

# 12. Important: `customer-web`

`customer-web` ليست جزءًا من Staff RBAC App Launcher حاليًا.

لا يوجد حاليًا:

```text
app.customer.access
```

إلا إذا تمت إضافة Requirement لاحقًا تنص أن Staff Users يدخلون Customer Application بنفس Staff Authentication.

---

# 13. Frontend Authorization State

بعد تحميل Access Profile يفضل تخزين:

```ts
interface AccessProfile {
  user: {
    id: string;
    username: string;
    email: string | null;
    full_name: string | null;
  };

  roles: string[];

  requires_mfa: boolean;

  applications: ApplicationAccess[];

  allowed_branches: string[];

  perm_hash: string;

  scopes: EffectiveScopes;
}
```

---

# 14. Application Access Type

```ts
type ApplicationCode =
  | 'restaurant'
  | 'pos'
  | 'kds';

interface ApplicationAccess {
  code: ApplicationCode;

  tenant_access: boolean;

  branch_ids: string[];
}
```

---

# 15. Permission Type

```ts
type PermissionEffect =
  | 'allow'
  | 'deny';

interface EffectivePermission {
  code: string;
  effect: PermissionEffect;
}
```

---

# 16. Permissions Are Not Just Pages

Permission لا تعني Page فقط.

Permission تعني **Business Capability**.

مثال:

```text
org.branch.view
```

قد تتحكم بـ:

```text
Sidebar item
Route
Branches Page
```

بينما:

```text
org.branch.create
```

قد تتحكم بـ:

```text
Add Branch button
Create Branch modal
POST Create Branch
```

و:

```text
org.branch.update
```

قد تتحكم بـ:

```text
Edit button
Save changes action
PATCH branch API
```

---

# 17. Frontend Permission Mapping

قاعدة عامة:

```text
*.view
→ Page / Route / Sidebar

*.create
→ Create / Add button

*.update
→ Edit / Save / Update

*.delete
→ Delete

Special Permission
→ Specific Business Action
```

لكن الـBackend يبقى المصدر النهائي للحماية.

---

# 18. Sidebar Example

User effective permissions:

```text
org.branch.view
org.branch.update

inventory.item.view

reports.sales.view
```

ولا يوجد:

```text
org.branch.create
sec.permission.view
sec.role.update
```

الـSidebar:

```text
Dashboard

Organization
└── Branches

Inventory
└── Items

Reports
└── Sales Reports
```

لا يظهر:

```text
Security
Roles
Permissions
```

---

# 19. Page Example

User يدخل:

```text
Branches
```

وعنده:

```text
org.branch.view   ✅
org.branch.update ✅
org.branch.create ❌
```

الصفحة:

```text
Branches

[View] [Edit]

Create Branch ❌ hidden
```

إخفاء الـButton هو UX فقط.

Backend ستفحص API مرة أخرى.

---

# 20. Scope Rules

## Tenant

```text
scope_type = tenant
```

يعني:

```text
Restaurant-wide authority
```

لأن كل Restaurant عندها Database مستقلة.

Request Role Assignment:

```json
{
  "role_id": "ROLE_UUID",
  "scope_type": "tenant"
}
```

أو:

```json
{
  "role_id": "ROLE_UUID",
  "scope_type": "tenant",
  "scope_id": []
}
```

يمنع إرسال Branch IDs مع Tenant.

---

## Branch

```json
{
  "role_id": "ROLE_UUID",
  "scope_type": "branch",
  "scope_id": [
    "BRANCH_UUID_1",
    "BRANCH_UUID_2"
  ]
}
```

يمكن تعيين نفس Role على أكثر من Branch.

---

## Station

الـType موجود:

```text
station
```

لكن غير متاح حاليًا.

Backend ترجع:

```json
{
  "code": "SEC_SCOPE_STATION_INVALID",
  "message": "Station scope is not available until the station registry is implemented."
}
```

Frontend لا تعرض Station Scope حاليًا.

---

# 21. Permission Resolution

الـBackend تطبق:

```text
DENY > ALLOW
```

مثال:

```text
Role A
org.branch.update = allow

Role B
org.branch.update = deny
```

Final:

```text
org.branch.update = deny
```

الـFrontend لا تعيد حساب هذه القاعدة.

تستخدم النتيجة النهائية فقط.

---

# 22. Role Inheritance

Role يمكن أن يكون لها Parent Role واحد.

مثال:

```text
SHIFT_SUPERVISOR
↓ inherits
WAITER
```

Child تحصل على Permissions الخاصة بالParent.

الـFrontend لا تحسب Inheritance.

Backend تحسبها.

Circular inheritance ممنوعة:

```text
A → B
B → A
```

أو:

```text
A → B → C → A
```

---

# 23. Permission Catalog

## GET `/security/permissions`

```http
GET /api/v1/security/permissions
Authorization: Bearer <token>
```

Required Authority:

```text
sec.permission.view
Tenant scope
```

Response:

```json
[
  {
    "id": "UUID",
    "code": "app.pos.access",
    "name": "Access POS Application",
    "owner_module": "APP",
    "description": "Access the Point of Sale application.",
    "is_active": true
  },
  {
    "id": "UUID",
    "code": "org.branch.view",
    "name": "View Branches",
    "owner_module": "ORG",
    "description": "View branch information within the authorized scope.",
    "is_active": true
  }
]
```

يفضل Frontend تعمل Group حسب:

```text
owner_module
```

مثال:

```text
APP
SEC
ORG
POS
INV
...
```

---

# 24. List Roles

## GET `/security/roles`

```http
GET /api/v1/security/roles
Authorization: Bearer <token>
```

Required:

```text
sec.permission.view
Tenant
```

Response:

```json
[
  {
    "id": "UUID",
    "code": "CASHIER",
    "name": "Cashier",
    "description": "POS cashier role.",
    "is_system_role": true,
    "is_active": true,
    "requires_mfa": false,
    "parent_role_id": null,
    "permissions": [
      {
        "permission_id": "UUID",
        "permission_code": "app.pos.access",
        "permission_name": "Access POS Application",
        "owner_module": "APP",
        "effect": "allow"
      }
    ]
  }
]
```

---

# 25. Get Single Role

## GET `/security/roles/:id`

```http
GET /api/v1/security/roles/<ROLE_UUID>
```

Required:

```text
sec.permission.view
Tenant
```

Response:

```json
{
  "id": "UUID",
  "code": "CASHIER",
  "name": "Cashier",
  "description": "POS cashier role.",
  "is_system_role": true,
  "is_active": true,
  "requires_mfa": false,
  "parent_role_id": null,
  "permissions": []
}
```

---

# 26. Create Role

## POST `/security/roles`

Required:

```text
sec.role.create
Tenant
```

Request:

```json
{
  "code": "POS_SUPERVISOR",
  "name": "POS Supervisor",
  "description": "Supervises POS operations.",
  "requires_mfa": false
}
```

Response:

```http
201 Created
```

```json
{
  "id": "UUID",
  "code": "POS_SUPERVISOR",
  "name": "POS Supervisor",
  "description": "Supervises POS operations.",
  "is_system_role": false,
  "is_active": true,
  "requires_mfa": false,
  "parent_role_id": null,
  "permissions": []
}
```

---

# 27. Update Role Permissions

## PUT `/security/roles/:id/permissions`

Required:

```text
sec.role.update
Tenant
```

Request:

```json
{
  "permissions": [
    {
      "code": "app.pos.access",
      "effect": "allow"
    },
    {
      "code": "pos.sale.create",
      "effect": "allow"
    }
  ]
}
```

Important:

هذه Endpoint تعمل **Full Replacement**.

إذا Role عندها:

```text
A
B
C
```

والFrontend ترسل:

```text
A
B
```

بعد العملية:

```text
A
B
```

و`C` تتم إزالتها.

لذلك Frontend يجب أن ترسل Final Complete Permission Set.

---

# 28. App Access Managed Through Role Permissions

إذا الـOwner يريد Custom Role تدخل POS:

```json
{
  "permissions": [
    {
      "code": "app.pos.access",
      "effect": "allow"
    }
  ]
}
```

لا يوجد API منفصل مثل:

```text
assignApplicationToRole
```

App Access Permission عادية.

---

# 29. Role Parent / Inheritance

## PUT `/security/roles/:id/parent`

Required:

```text
sec.role.update
Tenant
```

Set Parent:

```json
{
  "parent_role_id": "PARENT_ROLE_UUID"
}
```

Remove Parent:

```json
{
  "parent_role_id": null
}
```

---

# 30. Assign Role To User

## POST `/security/users/:id/roles`

Required:

```text
sec.user.update
Tenant
```

Tenant Assignment:

```json
{
  "role_id": "ROLE_UUID",
  "scope_type": "tenant"
}
```

Branch Assignment:

```json
{
  "role_id": "ROLE_UUID",
  "scope_type": "branch",
  "scope_id": [
    "BRANCH_UUID"
  ]
}
```

Response:

```http
201 Created
```

```json
{
  "user": {
    "id": "USER_UUID",
    "username": "cashier1",
    "email": "cashier@example.com",
    "full_name": "Cashier User"
  },

  "role": {
    "id": "ROLE_UUID",
    "code": "CASHIER",
    "name": "Cashier"
  },

  "assignments": [
    {
      "id": "ASSIGNMENT_UUID",
      "user_id": "USER_UUID",
      "role_id": "ROLE_UUID",
      "scope_type": "branch",
      "branch_id": "BRANCH_UUID",
      "station_id": null,
      "effective_from": "2026-09-17T...",
      "effective_to": null,
      "created_by": "ACTOR_UUID",
      "updated_by": null,
      "created_at": "...",
      "updated_at": null
    }
  ]
}
```

Frontend يجب أن تحتفظ بـ:

```text
assignment.id
```

لأنها تستخدم في Revoke.

---

# 31. Revoke User Role Assignment

## POST `/security/users/:userId/roles/:assignmentId/revoke`

Required:

```text
sec.user.update
Tenant
```

Request:

```http
POST /api/v1/security/users/USER_UUID/roles/ASSIGNMENT_UUID/revoke
```

No Body.

Response:

```json
{
  "id": "ASSIGNMENT_UUID",
  "effective_to": "...",
  "already_revoked": false
}
```

إذا كرر نفس Request:

```json
{
  "id": "ASSIGNMENT_UUID",
  "already_revoked": true
}
```

`already_revoked = true` ليست Error.

---

# 32. Admin Effective Permissions Endpoint

## GET `/security/users/:id/effective-permissions`

هذه Endpoint إدارية.

Required:

```text
sec.permission.view
Tenant
```

تستخدم عندما Owner/Admin يريد رؤية Effective Authority لمستخدم آخر.

Response:

```json
{
  "user": {
    "id": "USER_UUID",
    "username": "cashier1",
    "email": "cashier@example.com",
    "full_name": "Cashier User"
  },

  "roles": [
    "CASHIER"
  ],

  "requires_mfa": false,

  "has_tenant_scope": false,

  "allowed_branches": [
    "BRANCH_UUID"
  ],

  "perm_hash": "...",

  "scopes": {
    "tenant": {
      "permissions": []
    },

    "branches": [
      {
        "branch_id": "BRANCH_UUID",
        "permissions": [
          {
            "code": "app.pos.access",
            "effect": "allow"
          }
        ]
      }
    ],

    "stations": []
  }
}
```

---

# 33. Difference Between The Two Current-User/Admin Endpoints

Runtime user:

```http
GET /security/me/access-profile
```

Purpose:

```text
Current logged-in user UI bootstrap.
```

Used for:

```text
App Launcher
Sidebar
Routes
Buttons
Branch access
```

Admin endpoint:

```http
GET /security/users/:id/effective-permissions
```

Purpose:

```text
View another user's final authority.
```

Used in:

```text
Security / User Access administration screen
```

Do not confuse them.

---

# 34. Privilege Escalation Protection

Frontend may successfully have permission:

```text
sec.user.update
```

but that does not mean the user can grant any Role.

Backend checks that actor does not grant authority beyond what actor owns.

Example error:

```http
403 Forbidden
```

```json
{
  "statusCode": 403,
  "code": "SEC_PRIVILEGE_ESCALATION_DENIED",
  "message": "Operation would grant permissions beyond the acting user authority.",
  "missing_permissions": [
    "app.pos.access"
  ]
}
```

Frontend should display a clear authorization error.

Do not attempt to calculate privilege escalation on Frontend.

---

# 35. Important Error Codes

Frontend should use:

```text
error.code
```

not only `message`.

Current important codes:

```text
PERMISSION_DENIED

SEC_PRIVILEGE_ESCALATION_DENIED

ROLE_NOT_FOUND
ROLE_CODE_ALREADY_EXISTS
ROLE_INACTIVE

PARENT_ROLE_NOT_FOUND
PARENT_ROLE_INACTIVE
ROLE_INHERITANCE_CYCLE

DUPLICATE_ROLE_PERMISSION
INVALID_PERMISSION

USER_NOT_FOUND

TENANT_SCOPE_ID_NOT_ALLOWED

SEC_SCOPE_BRANCH_REQUIRED
SEC_SCOPE_BRANCH_INVALID

SEC_SCOPE_STATION_INVALID

USER_ROLE_ASSIGNMENT_NOT_FOUND
USER_ROLE_REVOKE_CONFLICT
```

---

# 36. HTTP Status Handling

```text
200
→ Successful request

201
→ Resource / role assignment created

400
→ Invalid DTO / request

401
→ Authentication missing/invalid/expired

403
→ Authenticated but not authorized

404
→ Resource does not exist

409
→ Business conflict

422
→ Scope/business validation failure
```

---

# 37. Recommended Frontend Permission Helper

Frontend may create a helper like:

```ts
function can(
  permissions: EffectivePermission[],
  permissionCode: string,
): boolean {
  const permission = permissions.find(
    (item) => item.code === permissionCode,
  );

  return permission?.effect === 'allow';
}
```

لكن يجب استخدام الـEffective permissions القادمة من Backend.

لا تحسب:

```text
Inheritance
ALLOW/DENY
Scope merging
Privilege escalation
```

داخل Frontend.

---

# 38. Recommended Navigation Config

مثال:

```ts
const navigation = [
  {
    key: 'branches',
    label: 'Branches',
    route: '/organization/branches',
    permission: 'org.branch.view',
  },

  {
    key: 'roles',
    label: 'Roles',
    route: '/security/roles',
    permission: 'sec.permission.view',
  },
];
```

Filtering:

```text
Navigation Config
+
Effective Permissions
↓
Render Allowed Items
```

---

# 39. Route Protection

مثال داخل `restaurant-web`:

```text
/apps/restaurant/branches
```

Frontend UX flow:

```text
RequireAuth
↓
RequireAppAccess("restaurant")
↓
RequirePermission("org.branch.view")
↓
BranchesPage
```

لكن حتى لو تم تجاوز Frontend Route Guard:

```text
Backend PermissionGuard
```

تظل السلطة النهائية.

---

# 40. Button Protection

مثال:

```text
Branches Page
```

Button:

```text
Add Branch
```

يتطلب:

```text
org.branch.create
```

Edit:

```text
org.branch.update
```

Frontend قد تخفي Button.

Backend تفحص API أيضًا.

---

# 41. Branch Selector

`allowed_branches` تحدد Branches المتاحة عمومًا للمستخدم.

لكن يجب الانتباه:

صلاحية معينة قد تكون محددة على Branch معينة.

لذلك عند تنفيذ Action داخل Branch، Backend تظل تفحص الـScope.

Frontend لا تفترض أن وجود Branch داخل:

```text
allowed_branches
```

يعني أن المستخدم يمتلك كل Permissions عليها.

---

# 42. `perm_hash`

`perm_hash` هو Fingerprint لحالة Authorization الحالية للمستخدم.

يشمل بشكل مفاهيمي:

```text
Roles
Permissions
Effects
Scopes
Branches
Stations
Inherited authority
MFA requirement
```

Frontend لا تحتاج تفسيره أو إعادة حسابه.

يجب الاحتفاظ به ضمن Access Profile لاستخدامات مستقبلية مثل:

```text
Detecting stale authorization state
Authorization caching/versioning
Session permission refresh
```

---

# 43. Frontend Must Not Hardcode Role Logic

ممنوع:

```ts
if (user.role === 'CASHIER') {
  showPOS();
}
```

وممنوع:

```ts
if (user.role === 'BRANCH_MANAGER') {
  showRestaurant();
}
```

الصحيح:

```text
Applications
→ from accessProfile.applications

Features
→ from Effective Permissions
```

لأن Custom Roles مدعومة.

---

# 44. Frontend Must Not Infer App Access

ممنوع:

```ts
if (
  can('pos.sale.create') ||
  can('pos.payment.create')
) {
  showPOS();
}
```

الصحيح:

```ts
hasAppAccess('pos')
```

باستخدام:

```text
accessProfile.applications
```

---

# 45. Frontend Bootstrap Flow

```text
User Login
   ↓
MFA if required
   ↓
Access Token
   ↓
GET /security/me/access-profile
   ↓
Store Access Profile
   ↓
Build App Launcher
   ↓
User selects Application
   ↓
Check App Access
   ↓
Enter Application
   ↓
Build Sidebar
   ↓
Protect Routes
   ↓
Show/Hide Actions
   ↓
API Requests
   ↓
Backend guards every protected operation
```

---

# 46. Recommended App Launcher Flow

Current UI may remain.

After Login:

```text
/apps
```

always displays only allowed applications.

Example:

```json
{
  "applications": [
    {
      "code": "pos"
    }
  ]
}
```

UI:

```text
Choose an application

[ Point of Sale ]
```

Auto redirect when only one application exists is optional UX behavior and is not required by Backend.

---

# 47. Role Management UI

Recommended flow:

```text
Security
└── Roles
     ├── List Roles
     ├── Create Role
     └── Role Details
          ├── General Information
          ├── Application Access
          ├── Permissions
          └── Parent Role
```

Important:

`Application Access` UI can simply be a visual grouping of:

```text
app.restaurant.access
app.pos.access
app.kds.access
```

They are still normal Permissions.

---

# 48. Example Role Editor

```text
Role: POS Supervisor

Application Access
☐ Restaurant Management
☑ Point of Sale
☐ Kitchen Display

POS Permissions
☑ View Sales
☑ Create Sale
☑ Approve Refund

Reports
☑ Daily Report
```

On Save Frontend converts selections into:

```json
{
  "permissions": [
    {
      "code": "app.pos.access",
      "effect": "allow"
    },
    {
      "code": "pos.sale.create",
      "effect": "allow"
    },
    {
      "code": "pos.refund.approve",
      "effect": "allow"
    }
  ]
}
```

---

# 49. User Access Management UI

Recommended:

```text
User
└── Access
     ├── Assigned Roles
     ├── Add Role
     ├── Scope
     ├── Revoke Assignment
     └── Effective Permissions
```

Add Role:

```text
Choose Role
↓
Choose Scope
↓
Tenant OR Branch
↓
Choose Branches when needed
↓
POST /security/users/:id/roles
```

---

# 50. Complete RBAC API List

```text
GET
/security/me/access-profile

GET
/security/permissions

GET
/security/roles

GET
/security/roles/:id

POST
/security/roles

PUT
/security/roles/:id/permissions

PUT
/security/roles/:id/parent

POST
/security/users/:id/roles

POST
/security/users/:userId/roles/:assignmentId/revoke

GET
/security/users/:id/effective-permissions
```

---

# 51. Backend Responsibilities

Backend is responsible for:

```text
Authentication verification

Role resolution

Role inheritance

ALLOW / DENY resolution

Tenant/Branch/Station scope resolution

Application access resolution

Privilege escalation protection

Final API authorization

Effective Permissions

perm_hash
```

---

# 52. Frontend Responsibilities

Frontend is responsible for:

```text
Load /security/me/access-profile

Render allowed Applications

Protect App Routes UX-wise

Build Sidebar from Permissions

Hide/disable unauthorized actions

Send correct Scope/Branch context

Render Role/Permission administration screens

Handle API errors

Refresh UI after Role/Permission changes
```

---

# 53. Frontend Must Never Become RBAC Engine

Frontend must not calculate:

```text
Parent role inheritance

DENY precedence

Privilege escalation

Effective scope merging

Application access inference

Final authorization
```

Backend already handles these.

---

# 54. End-to-End Test Scenario

Use this scenario whenever Backend and Frontend RBAC integration needs regression testing:

```text
1. Login as OWNER
→ success

2. GET /security/me/access-profile
→ Restaurant + POS + KDS

3. GET /security/permissions
→ contains app.*.access permissions

4. Create custom Role
→ 201

5. Add:
   app.pos.access
   + POS permissions
→ success

6. Assign Role to test user
   @ Branch H0001
→ 201

7. Login as test user

8. GET /security/me/access-profile

Expected:
POS ✅
Restaurant ❌
KDS ❌

POS branch_ids:
H0001 only

9. Open POS
→ allowed

10. Open Restaurant manually
→ Frontend blocks UX

11. Call unauthorized Backend endpoint
→ 403 PERMISSION_DENIED

12. Call POS API on H0001
→ allowed

13. Call same scoped API on H0002
→ 403

14. Revoke assignment
→ 200

15. Reload access profile

Expected:
POS disappears

16. Retry protected POS API
→ 403
```

If this scenario passes:

```text
Login
+
JWT
+
App Access
+
Role
+
Permission
+
Scope
+
Frontend navigation
+
Backend Guard
```

are integrated correctly.

---

# 55. Final Integration Rule

Always use:

```text
Access Profile
→ Which Application?

Effective Permission
→ Which feature/action?

Scope
→ Where?

Backend Guard
→ Final decision
```

Frontend is **Access-aware UI**.

Backend remains **Authorization Authority**.