# Frontend Contract — Restaurant Profile + Branches

**Base URL**

```text
/api/v1
```

جميع الـEndpoints التالية محمية بـ:

```http
Authorization: Bearer <access_token>
```

والـBackend هي المسؤولة عن التحقق النهائي من الـPermissions والـScope.

---

# 1. أين تظهر هذه الجزئيات في الـFrontend؟

داخل `restaurant-web` يفضل يكون الـSidebar بهذا الشكل:

```text
Restaurant Management

Dashboard

Organization
├── Restaurant Profile
└── Branches

Inventory
...
```

## Restaurant Profile

صفحة مثل:

```text
Organization
→ Restaurant Profile
```

Route مقترحة:

```text
/organization/restaurant
```

تستخدم لعرض وتعديل:

```text
Restaurant Name
Legal Name
Email
Phone
Commercial Registration Number
Tax Number
Country
Currency
Timezone
```

---

## Branches

صفحة مثل:

```text
Organization
→ Branches
```

Route مقترحة:

```text
/organization/branches
```

تستخدم لإدارة الفروع:

```text
List branches
Create branch
View branch
Edit branch
Activate / Deactivate
```

---

# 2. Restaurant Profile Permissions

```text
org.restaurant.view
org.restaurant.update
```

Frontend behavior:

```text
org.restaurant.view
→ يظهر Restaurant Profile بالـSidebar
→ يسمح بفتح الصفحة

org.restaurant.update
→ يظهر Edit / Save controls
```

ممنوع الاعتماد على Role مثل:

```ts
if (role === 'OWNER')
```

الاعتماد دائمًا على Permission.

---

# 3. Get Restaurant Profile

## GET

```http
GET /api/v1/organization/restaurant
```

Required permission:

```text
org.restaurant.view
Tenant scope
```

Response:

```json
{
  "id": "c7a11806-60c1-4243-bed7-8f8a5c03225c",
  "name": "Onset Way Restaurant",
  "legal_name": "Onset Restaurant Demo",
  "email": "restaurant@example.com",
  "phone": "0790000000",
  "commercial_registration_number": null,
  "tax_number": null,
  "country_code": "JO",
  "currency_code": "JOD",
  "timezone": "Asia/Amman",
  "created_at": "2026-08-31T12:17:34.920Z",
  "updated_at": "2026-09-20T08:43:42.519Z"
}
```

Frontend تستخدم هذه الـEndpoint عند فتح Restaurant Profile page.

---

# 4. Update Restaurant Profile

## PATCH

```http
PATCH /api/v1/organization/restaurant
```

Required permission:

```text
org.restaurant.update
Tenant scope
```

كل الحقول Optional، لكن يجب إرسال حقل واحد على الأقل.

مثال:

```json
{
  "name": "Onset Way Restaurant",
  "country_code": "jo",
  "currency_code": "jod",
  "timezone": "Asia/Amman"
}
```

Backend تعمل normalization.

مثال:

```text
jo
→ JO

jod
→ JOD

"  Restaurant Name  "
→ "Restaurant Name"
```

Response:

```json
{
  "id": "c7a11806-60c1-4243-bed7-8f8a5c03225c",
  "name": "Onset Way Restaurant",
  "legal_name": "Onset Restaurant Demo",
  "email": "restaurant@example.com",
  "phone": "0790000000",
  "commercial_registration_number": null,
  "tax_number": null,
  "country_code": "JO",
  "currency_code": "JOD",
  "timezone": "Asia/Amman",
  "created_at": "...",
  "updated_at": "..."
}
```

---

# 5. Restaurant Profile Validation

Important frontend validation:

```text
name
→ max 150

legal_name
→ max 200

email
→ valid email
→ max 255

phone
→ max 30

commercial_registration_number
→ max 100

tax_number
→ max 100

country_code
→ exactly 2 characters

currency_code
→ exactly 3 characters

timezone
→ max 100
```

Empty request:

```json
{}
```

returns:

```http
400 Bad Request
```

```json
{
  "code": "RESTAURANT_UPDATE_EMPTY",
  "message": "At least one restaurant profile field must be provided."
}
```

---

# 6. Branch Permissions

```text
org.branch.view
org.branch.create
org.branch.update
```

Frontend behavior:

```text
org.branch.view
→ Branches page / View branch

org.branch.create
→ Add Branch button

org.branch.update
→ Edit / Activate / Deactivate actions
```

لكن يجب الانتباه للـScope.

---

# 7. Administrative Branch List

## GET

```http
GET /api/v1/organization/branches
```

Required:

```text
org.branch.view
Tenant scope
```

هذه Endpoint للإدارة.

ترجع:

```text
active branches
+
inactive branches
```

مثال Response:

```json
[
  {
    "id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
    "restaurant_profile_id": "c7a11806-60c1-4243-bed7-8f8a5c03225c",
    "parent_branch_id": null,
    "hierarchy_path": "b_801fb07cd9c544268398d8ec074d8106",
    "level_no": 0,
    "code": "H0001",
    "name": "Main Head Office",
    "contract_type": "company_owned",
    "is_head_office": true,
    "currency_code": "JOD",
    "timezone_code": "Asia/Amman",
    "country_code": "JO",
    "status": "active",
    "created_at": "...",
    "updated_at": "..."
  }
]
```

مهم:

Branch-scoped user قد يحصل على:

```text
403 PERMISSION_DENIED
```

من هذه Endpoint، وهذا طبيعي.

---

# 8. Runtime Branch Selector

## GET

```http
GET /api/v1/organization/branches/accessible
```

هذه Endpoint مخصصة للـruntime UI مثل:

```text
Current Branch Selector
Branch Dropdown
```

لا تحتاج Frontend ترسل:

```text
user_id
branch_ids
```

الـBackend تأخذ الفروع المسموحة من:

```text
currentUser.authorization.allowed_branches
```

Response:

```json
[
  {
    "id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
    "code": "H0001",
    "name": "Main Head Office",
    "is_head_office": true,
    "currency_code": "JOD",
    "timezone_code": "Asia/Amman",
    "country_code": "JO",
    "status": "active"
  }
]
```

هذه Endpoint ترجع فقط:

```text
Authorized branches
+
status = active
```

لا ترجع inactive branches.

---

# 9. Important Difference

لا تخلط Frontend بين:

```text
GET /organization/branches
```

و:

```text
GET /organization/branches/accessible
```

الأولى:

```text
Administration
→ كل الفروع
→ active + inactive
→ تحتاج tenant scope
```

الثانية:

```text
Runtime
→ فقط الفروع المسموحة للمستخدم
→ active فقط
→ تستخدم للBranch Selector
```

---

# 10. App Scope + Branch Selector

لو Access Profile رجعت:

```json
{
  "applications": [
    {
      "code": "restaurant",
      "tenant_access": false,
      "branch_ids": [
        "H0001_UUID"
      ]
    }
  ]
}
```

و:

```http
GET /organization/branches/accessible
```

رجعت:

```text
H0001
H0002
```

داخل `restaurant-web` Frontend تعمل intersection بين:

```text
application.branch_ids
```

و:

```text
accessible branches
```

حتى تعرض فقط Branches المسموحة لهذا Application.

مثال:

```text
Restaurant app:
H0001 only

POS:
H0002 only
```

Frontend لا تحسب RBAC.

هي فقط تطابق IDs موجودة أصلًا بالـBackend responses.

---

# 11. Get Single Branch

## GET

```http
GET /api/v1/organization/branches/:id
```

Required:

```text
org.branch.view
Branch scope
```

مثال:

```http
GET /api/v1/organization/branches/801fb07c-d9c5-4426-8398-d8ec074d8106
```

إذا المستخدم عنده permission على الفرع:

```text
200 OK
```

إذا الفرع موجود لكن خارج Scope:

```text
403 PERMISSION_DENIED
```

---

# 12. Create Branch

## POST

```http
POST /api/v1/organization/branches
```

Required:

```text
org.branch.create
Tenant scope
```

Request:

```json
{
  "parent_branch_id": null,
  "code": "AMMAN02",
  "name": "Amman Branch",
  "contract_type": "company_owned",
  "is_head_office": false,
  "currency_code": "JOD",
  "timezone_code": "Asia/Amman",
  "country_code": "JO"
}
```

Possible `contract_type`:

```text
company_owned
franchise
managed_third_party
```

Backend always creates branch initially as:

```text
status = active
```

---

# 13. Create Branch Normalization

Backend تعمل:

```text
code
→ trim + uppercase

name
→ trim

currency_code
→ trim + uppercase

country_code
→ trim + uppercase

timezone_code
→ trim
```

مثال Frontend:

```json
{
  "code": "  amman01 ",
  "name": "  Amman Main Branch  ",
  "currency_code": "jod",
  "country_code": "jo"
}
```

DB / Response:

```text
AMMAN01
Amman Main Branch
JOD
JO
```

---

# 14. Branch Limit

Branch creation مرتبطة بالـSubscription Entitlement:

```text
branches_limit
```

إذا وصل العميل للحد:

```http
403 Forbidden
```

Response:

```json
{
  "code": "ENTITLEMENT_EXCEEDED",
  "message": "Branch limit has been reached.",
  "limit": 5
}
```

Frontend تعرض Message مناسبة مثل:

```text
Branch limit reached.
Upgrade your plan or contact administration.
```

لا تحاول Frontend حساب الـlimit بنفسها.

---

# 15. Duplicate Branch Code

إذا code مستخدمة:

```http
409 Conflict
```

```json
{
  "code": "BRANCH_CODE_ALREADY_EXISTS",
  "message": "Branch code already exists."
}
```

الـcomparison يحصل بعد normalization.

يعني:

```text
test01
TEST01
" test01 "
```

تعامل كنفس Code.

---

# 16. Parent Branch Rules

Create Branch يمكن أن يحتوي:

```json
{
  "parent_branch_id": "BRANCH_UUID"
}
```

إذا Parent غير موجود:

```text
422 INVALID_PARENT_BRANCH
```

إذا لا ينتمي لنفس Restaurant:

```text
422 INVALID_PARENT_BRANCH
```

---

# 17. Head Office Rules

إذا:

```json
{
  "is_head_office": true
}
```

لا يجوز وجود:

```text
parent_branch_id
```

وإلا:

```text
422 INVALID_HEAD_OFFICE_PARENT
```

ولا يمكن وجود أكثر من Head Office واحدة.

إذا موجودة أصلًا:

```text
409 HEAD_OFFICE_ALREADY_EXISTS
```

---

# 18. Update Branch

## PATCH

```http
PATCH /api/v1/organization/branches/:id
```

Required:

```text
org.branch.update
Branch scope
```

Request مثال:

```json
{
  "code": "AMMAN02",
  "name": "Amman Branch Updated",
  "currency_code": "JOD",
  "timezone_code": "Asia/Amman",
  "country_code": "JO",
  "status": "active"
}
```

Allowed fields:

```text
code
name
contract_type
currency_code
timezone_code
country_code
status
```

---

# 19. Branch Status

Possible values:

```text
active
inactive
```

مثال Deactivate:

```json
{
  "status": "inactive"
}
```

`GET /organization/branches`

تظل تعرض الفرع.

لكن:

```text
GET /organization/branches/accessible
```

لا تعرض inactive branch.

---

# 20. Empty Branch Update

Request:

```json
{}
```

Response:

```http
400 Bad Request
```

```json
{
  "code": "BRANCH_UPDATE_EMPTY",
  "message": "At least one branch field must be provided."
}
```

---

# 21. Branch DTO Validation

Create:

```text
parent_branch_id
→ optional UUID

code
→ required
→ 2–30 characters

name
→ required
→ max 150

contract_type
→ company_owned
→ franchise
→ managed_third_party

is_head_office
→ optional boolean

currency_code
→ exactly 3

timezone_code
→ required
→ max 50

country_code
→ exactly 2
```

Update:

```text
code
→ optional
→ 2–30

name
→ optional
→ max 150

contract_type
→ optional enum

currency_code
→ optional
→ exactly 3

timezone_code
→ optional
→ max 50

country_code
→ optional
→ exactly 2

status
→ active | inactive
```

---

# 22. Frontend Suggested Branch Screen

```text
Organization
└── Branches

Header:
Branches

[ Add Branch ] ← only if org.branch.create

Table:
Code
Name
Contract Type
Head Office
Country
Currency
Timezone
Status
Actions
```

Actions:

```text
View
→ org.branch.view

Edit
→ org.branch.update

Activate / Deactivate
→ org.branch.update
```

---

# 23. Suggested Restaurant Profile Screen

```text
Organization
└── Restaurant Profile

General Information
├── Restaurant Name
├── Legal Name
├── Email
├── Phone
├── Commercial Registration
└── Tax Number

Localization
├── Country
├── Currency
└── Timezone

[Save Changes]
```

Save button يظهر فقط مع:

```text
org.restaurant.update
```

---

# 24. Frontend Flow

بعد Login + MFA:

```text
GET /security/me/access-profile
↓
Load permissions
↓
Load allowed application
↓
Enter restaurant-web
↓
GET /organization/branches/accessible
↓
Set current branch
↓
Build sidebar
```

ثم:

```text
Restaurant Profile
→ GET /organization/restaurant

Branches Administration
→ GET /organization/branches
```

---

# 25. Error Handling

Frontend يجب تعتمد على:

```text
error.code
```

Important codes:

```text
ACCESS_TOKEN_REQUIRED

PERMISSION_DENIED

RESTAURANT_PROFILE_NOT_FOUND
RESTAURANT_UPDATE_EMPTY

BRANCH_NOT_FOUND
BRANCH_UPDATE_EMPTY
BRANCH_CODE_ALREADY_EXISTS

INVALID_PARENT_BRANCH
INVALID_HEAD_OFFICE_PARENT
HEAD_OFFICE_ALREADY_EXISTS

INSTANCE_LIMITS_NOT_CONFIGURED
ENTITLEMENT_EXCEEDED
```

---

# 26. Final Frontend Rule

Restaurant Profile:

```text
Permission
→ controls page/actions
```

Branches:

```text
Permission
+
Scope
→ controls access
```

Branch Selector:

```text
/security/me/access-profile
+
/organization/branches/accessible
```

Backend remains:

```text
Final Authorization Authority
```

Frontend فقط:

```text
Render
Filter
Protect UX routes
Show / Hide actions
Handle API errors
```