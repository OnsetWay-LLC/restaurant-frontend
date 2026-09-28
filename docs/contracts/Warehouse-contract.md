# Warehouse Frontend API Contract

## Base URL

```text
http://localhost:3000/api/v1
```

جميع الطلبات المحمية ترسل:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

الـFrontend لا يعتمد على Role Name لتحديد السماح بالعملية.
الصلاحيات والـscope يطبقها الـBackend، وأي `403` يعني أن المستخدم الحالي لا يملك الصلاحية المطلوبة ضمن النطاق المطلوب.

---

# 1. Warehouse Model

الشكل العام للمستودع:

```ts
interface Warehouse {
  id: string;
  restaurant_profile_id: string;

  branch_id: string | null;

  code: string;
  name: string;

  warehouse_type: "parent" | "child";

  costing_method: string;

  status: "active" | "frozen";
  is_active: boolean;

  frozen_at: string | null;
  frozen_reason: string | null;
  frozen_by: string | null;

  created_at: string;
  updated_at: string;
}
```

ملاحظة:

```text
parent warehouse
→ branch_id = null

child warehouse
→ branch_id required
```

---

# 2. Create Warehouse

```http
POST /inventory/warehouses
```

Request:

```json
{
  "code": "CENTRAL01",
  "name": "Central Warehouse",
  "warehouse_type": "parent",
  "costing_method": "weighted_average"
}
```

Child warehouse example:

```json
{
  "code": "BR001-WH01",
  "name": "Branch Warehouse",
  "warehouse_type": "child",
  "branch_id": "branch-uuid",
  "costing_method": "weighted_average"
}
```

Rules:

```text
parent → branch_id must not be sent
child  → branch_id is required
```

`costing_method` إذا لم يُرسل، القيمة الافتراضية:

```text
weighted_average
```

Success:

```http
201 Created
```

Response:

```json
{
  "id": "warehouse-uuid",
  "restaurant_profile_id": "restaurant-uuid",
  "branch_id": null,
  "code": "CENTRAL01",
  "name": "Central Warehouse",
  "warehouse_type": "parent",
  "costing_method": "weighted_average",
  "status": "active",
  "is_active": true,
  "frozen_at": null,
  "frozen_reason": null,
  "frozen_by": null,
  "created_at": "2026-09-21T08:00:00.000Z",
  "updated_at": "2026-09-21T08:00:00.000Z"
}
```

Important errors:

```text
409 WAREHOUSE_CODE_ALREADY_EXISTS

422 INVALID_WAREHOUSE_BRANCH_ASSIGNMENT

403 ENTITLEMENT_EXCEEDED

503 INSTANCE_LIMITS_NOT_CONFIGURED
```

---

# 3. Get Warehouses

```http
GET /inventory/warehouses
```

Success:

```http
200 OK
```

Response:

```json
[
  {
    "id": "warehouse-uuid",
    "restaurant_profile_id": "restaurant-uuid",
    "branch_id": null,
    "code": "CENTRAL01",
    "name": "Central Warehouse",
    "warehouse_type": "parent",
    "costing_method": "weighted_average",
    "status": "active",
    "is_active": true,
    "frozen_at": null,
    "frozen_reason": null,
    "frozen_by": null,
    "created_at": "2026-09-21T08:00:00.000Z",
    "updated_at": "2026-09-21T08:00:00.000Z"
  }
]
```

الـBackend مسؤول عن إرجاع البيانات التي يستطيع المستخدم الحالي الوصول إليها حسب الـRBAC scope.

---

# 4. Get Warehouse by ID

```http
GET /inventory/warehouses/:id
```

Example:

```http
GET /inventory/warehouses/53685f67-ecbb-468b-ae85-1a0d7e9b5eae
```

Success:

```http
200 OK
```

Error:

```http
404 Not Found
```

```json
{
  "code": "WAREHOUSE_NOT_FOUND",
  "message": "Warehouse not found"
}
```

---

# 5. Update Warehouse

```http
PATCH /inventory/warehouses/:id
```

ترسل فقط الحقول التي تم تعديلها.

Example:

```json
{
  "name": "Updated Central Warehouse"
}
```

أو:

```json
{
  "code": "CENTRAL02"
}
```

Success:

```http
200 OK
```

ويرجع Warehouse object بعد التعديل.

Important errors:

```text
404 WAREHOUSE_NOT_FOUND
409 WAREHOUSE_CODE_ALREADY_EXISTS
403 PERMISSION_DENIED
```

---

# 6. Freeze Warehouse

```http
POST /inventory/warehouses/:id/freeze
```

Request:

```json
{
  "reason": "Inventory count"
}
```

Success:

```http
201 Created
```

Warehouse بعد العملية:

```json
{
  "status": "frozen",
  "frozen_at": "2026-09-21T08:30:00.000Z",
  "frozen_reason": "Inventory count"
}
```

إذا كان Frozen أصلًا:

```http
409 Conflict
```

```json
{
  "code": "WAREHOUSE_ALREADY_FROZEN",
  "message": "Warehouse is already frozen"
}
```

الـFrontend:

```text
إذا status === "frozen"
→ يظهر Frozen state
→ لا يعرض Freeze button مرة ثانية
→ يعرض Unfreeze action حسب صلاحية المستخدم
```

---

# 7. Unfreeze Warehouse

```http
POST /inventory/warehouses/:id/unfreeze
```

لا يوجد Body.

Success:

```http
201 Created
```

بعد العملية:

```text
status = active
frozen_at = null
frozen_reason = null
frozen_by = null
```

إذا المستودع غير مجمد:

```http
409 Conflict
```

```json
{
  "code": "WAREHOUSE_NOT_FROZEN",
  "message": "Warehouse is not frozen"
}
```

---

# 8. Warehouse Supply Link Model

```ts
interface WarehouseSupplyLink {
  id: string;

  source_warehouse_id: string;
  target_warehouse_id: string;

  priority: number;
  is_active: boolean;

  created_at: string;
  updated_at: string;
}
```

---

# 9. Create Warehouse Supply Link

```http
POST /inventory/warehouse-supply-links
```

Required permission:

```text
inv.warehouse_supply_link.create
```

Request:

```json
{
  "source_warehouse_id": "source-warehouse-uuid",
  "target_warehouse_id": "target-warehouse-uuid",
  "priority": 1
}
```

`priority` optional.

Default:

```text
1
```

Success:

```http
201 Created
```

Response:

```json
{
  "id": "link-uuid",
  "source_warehouse_id": "source-warehouse-uuid",
  "target_warehouse_id": "target-warehouse-uuid",
  "priority": 1,
  "is_active": true,
  "created_at": "2026-09-21T08:00:00.000Z",
  "updated_at": "2026-09-21T08:00:00.000Z"
}
```

Business validations:

```text
source != target
```

Duplicate source → target relation not allowed.

Child warehouse → Parent warehouse direction is not allowed.

Errors:

```text
404 WAREHOUSE_NOT_FOUND

409 WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS

422 WAREHOUSE_SUPPLY_SELF_LINK_NOT_ALLOWED

422 INVALID_WAREHOUSE_SUPPLY_DIRECTION

403 PERMISSION_DENIED
```

---

# 10. Get Warehouse Supply Links

```http
GET /inventory/warehouse-supply-links
```

Required permission:

```text
inv.warehouse_supply_link.view
```

Success:

```http
200 OK
```

Response:

```json
[
  {
    "id": "link-uuid",
    "source_warehouse_id": "source-warehouse-uuid",
    "target_warehouse_id": "target-warehouse-uuid",
    "priority": 1,
    "is_active": true,
    "created_at": "2026-09-21T08:00:00.000Z",
    "updated_at": "2026-09-21T08:00:00.000Z"
  }
]
```

الـFrontend لا يعمل filtering أمني بنفسه.

الـBackend هو المسؤول عن الـRBAC والـscope.

---

# 11. Get Warehouse Supply Link by ID

```http
GET /inventory/warehouse-supply-links/:id
```

Required permission:

```text
inv.warehouse_supply_link.view
```

Success:

```http
200 OK
```

Not Found:

```http
404 Not Found
```

```json
{
  "code": "WAREHOUSE_SUPPLY_LINK_NOT_FOUND",
  "message": "Warehouse supply link not found"
}
```

---

# Frontend Rules

1. جميع UUIDs تعامل كـ`string`.

2. التواريخ القادمة من Backend تعامل كـISO Date Strings.

3. لا يعتمد الـFrontend على Roles مثل:

```text
OWNER
STOREKEEPER
BRANCH_MANAGER
```

لتحديد الصلاحية.

يعتمد على Effective Permissions الموجودة في نظام RBAC.

4. `403 PERMISSION_DENIED` يجب أن يعامل كحالة Authorization وليس Validation Error.

5. لا ترسل:

```text
restaurant_profile_id
status
frozen_at
frozen_reason
frozen_by
created_at
updated_at
```

عند Create Warehouse.

هذه حقول يتحكم بها Backend.

6. عند إنشاء Parent Warehouse:

```text
branch_id = null / omitted
```

وعند إنشاء Child Warehouse:

```text
branch_id required
```

7. لا يوجد حاليًا Frontend API لتعديل أو حذف أو activate/deactivate Warehouse Supply Link.

لا يتم بناء UI لهذه العمليات حاليًا.

---

# Current Warehouse API Summary

```text
POST   /inventory/warehouses
GET    /inventory/warehouses
GET    /inventory/warehouses/:id
PATCH  /inventory/warehouses/:id

POST   /inventory/warehouses/:id/freeze
POST   /inventory/warehouses/:id/unfreeze

POST   /inventory/warehouse-supply-links
GET    /inventory/warehouse-supply-links
GET    /inventory/warehouse-supply-links/:id
```

Authentication:

```text
Bearer Access Token
```

Authorization:

```text
Backend RBAC + Scope Authorization
```
