# Inventory — Stock Movements & Balances Contract

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**الإصدار:** v1.1 (المرحلة 1 + نطاق الفروع)
**التاريخ:** 2026-09-28
**المرجع بالـSRS:** ج-1 المخزون (INV) — `FR-INV-001` سجل الحركات، `FR-INV-002` الأرصدة، `FR-INV-005` التحويل للوحدة الأساسية، `BR-INV-02` الحركة العكسية، `BR-INV-16` منع الرصيد السالب، `FR-WHS-012` المستودع المجمّد، `FR-SEC-004` / `FR-SEC-023` نطاق الفروع

---

# Changelog

| الإصدار | التغيير                                                                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.1    | **نطاق الفروع:** كل endpoints المخزون صارت تشتغل حسب فروع المستخدم (§0.1). المستخدم بدور على فرع صار يقدر يدخل ويشوف فروعه بس (كان بياخد `403`). خطأ جديد `403 SCOPE_OUT_OF_BOUNDS`. |
| v1.0    | الإصدار الأول.                                                                                                                                                                       |

---

# 0. الفكرة باختصار

- كل تغيير على كمية صنف = **سطر حركة جديد**. الحركات **ما بتتعدّل ولا بتنحذف أبداً**.
- **الرصيد = مجموع الحركات** (`qty_signed`)، بالوحدة الأساسية للصنف.
- الغلط بيتصحّح بـ**حركة عكسية** بتأشّر على الأصلية، والاثنتين بيضلّوا بالسجل.
- الموظف بيدخّل الكمية بأي وحدة مرتبطة بالصنف (مل، صندوق…)، والـBackend بيحوّلها للوحدة الأساسية.

---

# 0.1 نطاق الفروع (مهم) — v1.1

كل endpoint هون بيشتغل حسب **فروع المستخدم الحالي**، اللي بتنحدد من طريقة تعيين الدور إله (`scope_type` بـ`POST /security/users/:id/roles`):

| المستخدم                            | الدور معطى على              | شو بيشوف / بيعمل                            |
| ----------------------------------- | --------------------------- | ------------------------------------------- |
| مدير المطعم العام / الأونر          | `tenant` (كل المطعم)        | **كل الفروع**، ومعها المستودع الأب (Parent) |
| مدير فرع / موظف                     | `branch` = فرع واحد أو أكثر | **فروعه بس**. إذا عنده فرعين بيشوف الاثنين  |
| أي حدا ما عنده الصلاحية على ولا فرع | —                           | `403 PERMISSION_DENIED`                     |

شو يعني عملياً:

- **القوائم** (`GET /inventory/movements`, `GET /inventory/balances`): الـBackend بيفلتر لحاله — ما في داعي الفرونت تبعت `branch_id`. المستخدم بيشوف بس حركات وأرصدة مستودعات فروعه.
- **رصيد صنف** (`GET /inventory/items/:id/balance`): الرصيد والمجموع محسوبين **من مستودعات فروعه بس**. يعني نفس الصنف ممكن يطلع رصيده مختلف لمستخدمين مختلفين — وهاد صح.
- **فلتر `branch_id` صريح لفرع مش إله** → `403 SCOPE_OUT_OF_BOUNDS`.
- **إنشاء حركة** على مستودع تابع لفرع مش إله → `403 SCOPE_OUT_OF_BOUNDS`.
- **المستودع الأب** (`branch_id = null`): بيشوفه وبيعمل عليه حركات **بس** اللي دوره على `tenant`.

```json
{
  "statusCode": 403,
  "code": "SCOPE_OUT_OF_BOUNDS",
  "message": "This resource is outside your branch scope."
}
```

نص مقترح: **"لا تملك صلاحية على هذا الفرع."**

اقتراحات للواجهة:

- **فلتر الفرع** بشاشات المخزون: اعرضي بس فروع المستخدم. القائمة من `GET /security/me/access-profile` (الفروع المسموحة) أو من `allowed_branches` بالتوكن.
- **اختيار المستودع** بنموذج الحركة: اعرضي بس مستودعات فروعه (والأب بس لأصحاب `tenant`).
- إذا المستخدم عنده فرع واحد بس، ممكن تخبّي فلتر الفرع كلياً.

---

# 1. الـEndpoints

| #   | Method | Endpoint                       | الصلاحية              | الشاشة                                |
| --- | ------ | ------------------------------ | --------------------- | ------------------------------------- |
| 1   | POST   | `/inventory/movements`         | `inv.movement.create` | نموذج حركة / زر عكس                   |
| 2   | GET    | `/inventory/movements`         | `inv.movement.view`   | `StockLedgerScreen`                   |
| 3   | GET    | `/inventory/items/:id/balance` | `inv.balance.view`    | `BalanceSummaryPanel` / `BalanceCard` |
| 4   | GET    | `/inventory/balances`          | `inv.balance.view`    | `StockBalanceScreen`                  |

---

# 2. الصلاحيات الجديدة

```text
inv.movement.create   → إنشاء حركة + حركة عكسية
inv.movement.view     → سجل الحركات
inv.balance.view      → الأرصدة
```

- معطاة افتراضياً لـ`OWNER` فقط.
- الـOWNER بيعطيها لأي Role عن طريق `PUT /security/roles/:id/permissions`.
- بتظهر بـ`GET /security/permissions` تحت `owner_module = INV`.
- بدون الصلاحية: `403 PERMISSION_DENIED`.

---

# 3. أنواع الحركات (`movement_type`)

القيم من الـSRS (FR-INV-001):

| القيمة       | المعنى                      | الإشارة                      | متاحة بالـPOST هلأ؟    |
| ------------ | --------------------------- | ---------------------------- | ---------------------- |
| `receive`    | استلام — بضاعة دخلت         | **+**                        | ✅                     |
| `issue`      | صرف — بضاعة طلعت للاستعمال  | **−**                        | ✅                     |
| `waste`      | هدر — تالف / منتهي الصلاحية | **−**                        | ✅                     |
| `adjustment` | تسوية يدوية                 | **+ أو −** (حسب إشارة `qty`) | ✅                     |
| `transfer`   | تحويل بين مستودعات          | —                            | ❌ لاحقاً (FR-INV-008) |
| `count`      | نتيجة جرد                   | —                            | ❌ لاحقاً (FR-INV-007) |

`transfer` و`count` ممكن يظهروا بسجل الحركات بعدين (للعرض والفلترة)، بس ما بينبعتوا بالـPOST هلأ.

أسماء عربية مقترحة للعرض:

```text
receive    → استلام
issue      → صرف
waste      → هدر
adjustment → تسوية
transfer   → تحويل
count      → جرد
```

---

# 4. إنشاء حركة

## POST `/inventory/movements`

```http
POST /api/v1/inventory/movements
Authorization: Bearer <access_token>
Idempotency-Key: <UUID>
Content-Type: application/json
```

Required:

```text
inv.movement.create
Tenant أو Branch (حسب فروع المستخدم — §0.1)
```

## 4.1 الهيدر `Idempotency-Key` (إجباري)

بيمنع إنه نفس العملية تنحفظ مرتين إذا انقطع النت وانعاد الإرسال.

| الحالة                     | النتيجة                                          |
| -------------------------- | ------------------------------------------------ |
| الهيدر مش موجود أو مش UUID | `400`                                            |
| مفتاح جديد                 | بتنعمل حركة جديدة `201`                          |
| مفتاح انبعت قبل            | بيرجع **نفس الحركة السابقة** وما بينعمل إشي جديد |

طريقة الاستعمال بالفرونت:

- ولّدي UUID (`crypto.randomUUID()`) **لما ينفتح النموذج** — مش مع كل كبسة.
- إذا صار retry (فشل شبكة / timeout) → ابعتي **نفس المفتاح**.
- بعد النجاح، أو لما المستخدم يبلش حركة جديدة → ولّدي مفتاح جديد.

⚠️ نفس المفتاح مع body مختلف = بيرجع الحركة القديمة. كل عملية جديدة لازم إلها مفتاح جديد.

## 4.2 Body — حركة عادية

```json
{
  "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "warehouse_id": "7837a07f-257c-481c-8d6b-b28dcfe6f1d7",
  "movement_type": "issue",
  "qty": 500,
  "uom_id": "6cf85f45-d280-4722-a52c-a32cd56ecc78"
}
```

| الحقل           | النوع  | إجباري | القواعد                                                                                                        |
| --------------- | ------ | ------ | -------------------------------------------------------------------------------------------------------------- |
| `item_id`       | UUID   | نعم    | صنف موجود و`active`                                                                                            |
| `warehouse_id`  | UUID   | نعم    | مستودع موجود ومش مجمّد                                                                                         |
| `movement_type` | string | نعم    | `receive` / `issue` / `adjustment` / `waste`                                                                   |
| `qty`           | number | نعم    | ≠ 0، حد أقصى 4 خانات عشرية. **موجبة** لـ`receive`/`issue`/`waste`. لـ`adjustment` موجبة (زيادة) أو سالبة (نقص) |
| `uom_id`        | UUID   | نعم    | الوحدة اللي دخّل فيها المستخدم الكمية. لازم تكون قابلة للتحويل لوحدة الصنف الأساسية                            |

ملاحظة: الـSRS بيسمّي حقول النموذج `qty_entered` و`uom_entered_id`. بالـAPI اسمهم `qty` و`uom_id`، وبالرد بيرجعوا باسم `qty_entered` و`uom_entered_id`.

حقول اختيارية **لا تبعتها الفرونت** (للأنظمة الثانية زي الـPOS لاحقاً):

| الحقل           | الاستخدام                                             |
| --------------- | ----------------------------------------------------- |
| `source_type`   | مصدر الحركة (حد أقصى 30 حرف). إذا ما انبعت → `manual` |
| `source_ref_id` | UUID مرجع المصدر (مثلاً رقم طلب POS)                  |

## 4.3 Body — حركة عكسية (تصحيح غلط)

```json
{
  "reversed_movement_id": "26cfa5bc-5b3e-4286-b17b-490de048f507"
}
```

- بس هاد الحقل. **أي حقل ثاني معه → `400`**.
- الـBackend بياخد الصنف والمستودع والنوع والوحدة من الحركة الأصلية، وبيعكس إشارة `qty_signed`.
- الحركة العكسية بيكون فيها `source_type = "reversal"` و`reversed_movement_id` = الأصلية.
- الحركة ما بتنعكس غير مرة وحدة.
- الحركة العكسية بتمر على نفس الفحوصات (المستودع المجمّد، الرصيد السالب…). مثلاً عكس استلام بعد ما انصرفت الكمية ممكن يرجع `409 INSUFFICIENT_STOCK`.

## 4.4 Response `201 Created`

```json
{
  "id": "26cfa5bc-5b3e-4286-b17b-490de048f507",
  "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
  "warehouse_id": "7837a07f-257c-481c-8d6b-b28dcfe6f1d7",
  "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "movement_type": "issue",
  "qty_entered": "500.0000",
  "uom_entered_id": "6cf85f45-d280-4722-a52c-a32cd56ecc78",
  "qty_signed": "-0.5000",
  "unit_cost": null,
  "total_cost": null,
  "transfer_group_id": null,
  "reversed_movement_id": null,
  "source_type": "manual",
  "source_ref_id": null,
  "external_document_ref": null,
  "client_generated_id": "02a5de62-13de-4ef8-9a06-1b078085851c",
  "local_seq": null,
  "approved_by": null,
  "server_received_at": "2026-09-27T09:28:18.551Z",
  "client_occurred_at": null,
  "created_at": "2026-09-27T09:28:18.551Z",
  "created_by": "c2351a14-8496-438a-998c-89a2c394a04f"
}
```

معنى الحقول المهمة للعرض:

| الحقل                            | المعنى                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------- |
| `qty_entered` + `uom_entered_id` | الكمية والوحدة **زي ما دخّلها المستخدم** (500 مل) — للعرض                         |
| `qty_signed`                     | الكمية **بوحدة الصنف الأساسية مع الإشارة** (−0.5 لتر) — هاي اللي بتأثر على الرصيد |
| `branch_id`                      | فرع المستودع. `null` إذا المستودع أب (Parent)                                     |
| `reversed_movement_id`           | إذا مش `null` → هاي حركة عكسية (اعرضي `ReversalBadge`)                            |
| `source_type`                    | `manual` يدوي / `reversal` تصحيح / غيرها من أنظمة ثانية                           |
| `server_received_at`             | وقت الحركة المعتمد بالترتيب                                                       |
| `created_by`                     | المستخدم اللي عمل الحركة                                                          |
| `unit_cost` / `total_cost`       | دايماً `null` بهالمرحلة — التكلفة بمرحلة لاحقة                                    |

⚠️ كل الكميات بترجع **string** (مثلاً `"20.0000"`) عشان الدقة. حوّليها لرقم للعرض بس.

## 4.5 الأخطاء

| HTTP | Code                         | متى                                                                                                              | اقتراح للعرض                               |
| ---- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 400  | —                            | Idempotency-Key ناقص/غلط، حقل ناقص أو غلط، `qty` سالبة لغير `adjustment`، حقول زيادة مع `reversed_movement_id`   | رسائل التحقق                               |
| 403  | `SCOPE_OUT_OF_BOUNDS`        | المستودع تابع لفرع مش من فروع المستخدم (أو المستودع الأب والمستخدم مش `tenant`) — بينطبق كمان على الحركة العكسية | "لا تملك صلاحية على هذا الفرع"             |
| 404  | `WAREHOUSE_NOT_FOUND`        | المستودع مش موجود                                                                                                |                                            |
| 404  | `MOVEMENT_NOT_FOUND`         | الحركة المراد عكسها مش موجودة                                                                                    |                                            |
| 409  | `INSUFFICIENT_STOCK`         | الحركة بتخلّي الرصيد سالب                                                                                        | "الكمية المتوفرة X فقط" (من `qty_on_hand`) |
| 409  | `WAREHOUSE_FROZEN`           | المستودع مجمّد                                                                                                   | "المستودع مجمّد للجرد"                     |
| 409  | `MOVEMENT_ALREADY_REVERSED`  | الحركة انعكست قبل                                                                                                | خبّي زر العكس                              |
| 409  | `DUPLICATE_SOURCE_REFERENCE` | نفس مرجع المصدر انصرف قبل                                                                                        |                                            |
| 422  | `ZERO_QUANTITY_MOVEMENT`     | `qty = 0`                                                                                                        | "الكمية لا يمكن أن تكون صفر"               |
| 422  | `ITEM_NOT_FOUND_OR_INACTIVE` | الصنف مش موجود أو مؤرشف                                                                                          |                                            |
| 422  | `INCOMPATIBLE_UOM`           | الوحدة ما إلها تحويل لوحدة الصنف                                                                                 | "هذه الوحدة غير مرتبطة بالصنف"             |
| 422  | `INVALID_CONVERSION_FACTOR`  | التحويل طلّع كمية صفر أو سالبة                                                                                   |                                            |
| 422  | `BASE_UNIT_REQUIRED`         | الصنف ما إله وحدة أساسية                                                                                         |                                            |

شكل `INSUFFICIENT_STOCK`:

```json
{
  "code": "INSUFFICIENT_STOCK",
  "message": "Insufficient stock for this movement.",
  "qty_on_hand": "139.5000",
  "qty_requested": "1000.0000"
}
```

`qty_on_hand` و`qty_requested` بالوحدة الأساسية للصنف.

---

# 5. سجل الحركات

## GET `/inventory/movements`

```http
GET /api/v1/inventory/movements?item_id=ITEM_UUID&movement_type=issue&page=1&limit=20
Authorization: Bearer <access_token>
```

Required:

```text
inv.movement.view
Tenant أو Branch (حسب فروع المستخدم — §0.1)
```

Query Parameters (كلها اختيارية):

| الحقل           | النوع    | الافتراضي | القواعد                                                    |
| --------------- | -------- | --------- | ---------------------------------------------------------- |
| `page`          | number   | `1`       | ≥ 1                                                        |
| `limit`         | number   | `20`      | 1 – 100                                                    |
| `item_id`       | UUID     | —         |                                                            |
| `warehouse_id`  | UUID     | —         |                                                            |
| `branch_id`     | UUID     | —         | لازم يكون من فروع المستخدم، وإلا `403 SCOPE_OUT_OF_BOUNDS` |
| `movement_type` | string   | —         | أحد الأنواع الستة                                          |
| `from`          | ISO date | —         | `server_received_at >= from`                               |
| `to`            | ISO date | —         | `server_received_at <= to`                                 |

Response `200 OK`:

```json
{
  "items": [{ "...": "نفس شكل الحركة بـ§4.4" }],
  "total": 6,
  "page": 1,
  "limit": 20
}
```

ملاحظات:

- **النتائج مفلترة تلقائياً بفروع المستخدم** (§0.1) — `total` كمان محسوب من فروعه بس.
- الترتيب: الأحدث أول.
- الشاشة **للقراءة فقط** — ما في تعديل ولا حذف (حسب الـSRS). الإجراء الوحيد على صف هو **عكس** (§4.3)، ويظهر بس إذا:
  - المستخدم عنده `inv.movement.create`
  - و`reversed_movement_id = null` (مش حركة عكسية هي نفسها — اختياري حسب قرار الواجهة)
  - وما انعكست قبل (إذا رجع `409 MOVEMENT_ALREADY_REVERSED` خبّي الزر)
- لعرض اسم الصنف/الوحدة/المستودع استعملي الـAPIs الموجودة (`/inventory/items`، `/units-of-measure/units`، `/inventory/warehouses`).

---

# 6. رصيد صنف واحد

## GET `/inventory/items/:id/balance`

```http
GET /api/v1/inventory/items/ITEM_UUID/balance
Authorization: Bearer <access_token>
```

Required:

```text
inv.balance.view
Tenant أو Branch (حسب فروع المستخدم — §0.1)
```

Response `200 OK`:

```json
{
  "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "base_uom_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
  "qty_on_hand": "139.0000",
  "warehouses": [
    {
      "warehouse_id": "7837a07f-257c-481c-8d6b-b28dcfe6f1d7",
      "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
      "qty_on_hand": "139.0000"
    }
  ]
}
```

- `qty_on_hand` الإجمالي = مجموع المستودعات **اللي المستخدم بيشوفها** (§0.1) — مش بالضرورة كل المطعم.
- بالوحدة الأساسية `base_uom_id`.
- صنف ما عليه حركات → `qty_on_hand = "0.0000"` و`warehouses = []`.

Errors:

| HTTP | Code             | المعنى         |
| ---- | ---------------- | -------------- |
| 400  | —                | `id` مش UUID   |
| 404  | `ITEM_NOT_FOUND` | الصنف مش موجود |

---

# 7. قائمة الأرصدة

## GET `/inventory/balances`

```http
GET /api/v1/inventory/balances?branch_id=BRANCH_UUID&page=1&limit=20
Authorization: Bearer <access_token>
```

Required:

```text
inv.balance.view
Tenant أو Branch (حسب فروع المستخدم — §0.1)
```

Query Parameters (كلها اختيارية):

| الحقل          | النوع  | الافتراضي | القواعد |
| -------------- | ------ | --------- | ------- |
| `page`         | number | `1`       | ≥ 1     |
| `limit`        | number | `20`      | 1 – 100 |
| `item_id`      | UUID   | —         |         |
| `branch_id`    | UUID   | —         |         |
| `warehouse_id` | UUID   | —         |         |

Response `200 OK`:

```json
{
  "items": [
    {
      "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
      "sku": "OLIVE-OIL-001",
      "item_name": "Olive Oil",
      "base_uom_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
      "warehouse_id": "7837a07f-257c-481c-8d6b-b28dcfe6f1d7",
      "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
      "qty_on_hand": "139.0000"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

- **مفلترة تلقائياً بفروع المستخدم** (§0.1). وإذا بعتّي `branch_id` لفرع مش إله → `403 SCOPE_OUT_OF_BOUNDS`.
- كل عنصر = **صنف واحد بمستودع واحد**.
- بيطلعوا بس الأصناف اللي عليها حركات.
- الترتيب حسب اسم الصنف.

---

# 8. الشاشات المقترحة (حسب الـSRS)

```text
Inventory
├── Stock Ledger            /inventory/ledger     → StockLedgerScreen
│    ├── FilterBar          (النوع، الصنف، الفترة، المستودع)
│    ├── MovementTable      GET /inventory/movements
│    │    ├── MovementRow
│    │    └── ReversalBadge (عند reversed_movement_id)
│    ├── BalanceSummaryPanel GET /inventory/items/:id/balance (لما يكون في فلتر صنف)
│    └── زر "حركة جديدة"    POST /inventory/movements
└── Stock Balances          /inventory/balances   → StockBalanceScreen
     └── BalanceCard        GET /inventory/balances
```

إظهار الأقسام حسب الصلاحيات:

| القسم / الزر                                   | الصلاحية              |
| ---------------------------------------------- | --------------------- |
| Sidebar → Stock Ledger + الجدول                | `inv.movement.view`   |
| زر حركة جديدة / زر عكس                         | `inv.movement.create` |
| Sidebar → Stock Balances + BalanceSummaryPanel | `inv.balance.view`    |

نموذج "حركة جديدة":

1. اختيار الصنف (`/inventory/items`).
2. اختيار المستودع (`/inventory/warehouses`) — المستودعات المجمّدة (`status = frozen`) الأفضل تنعرض disabled.
3. اختيار النوع (receive / issue / waste / adjustment).
4. الكمية + الوحدة — الوحدات المرتبطة بالصنف من `GET /units-of-measure/items/:itemId/units`.
5. لـ`adjustment`: خلّي المستخدم يختار زيادة/نقص وحوّليها لإشارة `qty`.

---

# 9. تأثير على UOM Contract

صار شغّال (كان مذكور بالـSRS ومستنّي جدول الحركات):

| Endpoint                                        | التغيير                                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| `PUT /units-of-measure/items/:itemId/base-unit` | إذا الصنف عليه حركات وبدك تغيّري وحدته الأساسية → `409 BASE_UNIT_LOCKED_HAS_MOVEMENTS` |

اقتراح: بشاشة وحدات الصنف، إذا الصنف عليه رصيد/حركات خبّي أو عطّلي زر تغيير الوحدة الأساسية.

---

# 10. غير متوفر حالياً

مذكور بالـSRS بس **مش مبني لسا** — الفرونت ما تعمل أزراره هلأ:

```text
التحويل بين المستودعات   (FR-INV-008)  /inventory/transfers
الجرد                    (FR-INV-007)  /inventory/counts
الدفعات والصلاحية        (FR-INV-003/004) /inventory/batches
تكلفة الحركات والتقييم    (FR-INV-006)  unit_cost / total_cost = null
تنبيهات إعادة الطلب       (FR-INV-009)
الحجوزات                 (FR-INV-010)
تصدير CSV للسجل
```

---

# 11. أكواد الأخطاء الجديدة (إضافة على §35)

```text
INSUFFICIENT_STOCK
WAREHOUSE_FROZEN
MOVEMENT_ALREADY_REVERSED
MOVEMENT_NOT_FOUND
DUPLICATE_SOURCE_REFERENCE
ZERO_QUANTITY_MOVEMENT
ITEM_NOT_FOUND_OR_INACTIVE
INCOMPATIBLE_UOM
INVALID_CONVERSION_FACTOR
BASE_UNIT_LOCKED_HAS_MOVEMENTS
SCOPE_OUT_OF_BOUNDS            (v1.1)
```
