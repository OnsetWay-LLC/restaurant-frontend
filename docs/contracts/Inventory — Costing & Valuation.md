# Inventory — Costing & Valuation (التكلفة وقيمة المخزون) — Addendum v1.3

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة على v1.2 (الدفعات) — فيه **الجديد والمتغيّر بس**
**التاريخ:** 2026-10-01
**المتطلبات:** FR-INV-006، BR-INV-08، BR-INV-09

---

# 0. الفكرة باختصار

- كل صنف إله **طريقة تكلفة**: `weighted_average` (المتوسط المرجّح — الافتراضي) أو `fifo`.
- **الاستلام** صار بدّه **سعر الوحدة** (`unit_cost`).
- **الصرف** تكلفته بتنحسب لحالها وبتنحفظ على الحركة وقت الصرف، وما بتتغيّر بعدين أبداً.
  - `weighted_average` → بسعر المتوسط الحالي للصنف.
  - `fifo` → بسعر **الدفعة** اللي انصرفت فعلاً.
- `moving_avg_cost` على الصنف = قيمة المخزون الحالية ÷ الكمية، بيتحدّث تلقائياً.

---

# 1. ⚠️ تغيير على الموجود (Breaking)

## `POST /inventory/movements` — الاستلام بدّه `unit_cost`

```json
{
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "movement_type": "receive",
  "qty": 10,
  "uom_id": "UOM_UUID",
  "batch_no": "Y1",
  "expiry_date": "2027-03-01",
  "unit_cost": 2
}
```

| الحقل       | النوع                | القواعد                                                                        |
| ----------- | -------------------- | ------------------------------------------------------------------------------ |
| `unit_cost` | number (حتى 4 خانات) | **سعر الوحدة المدخلة** (`uom_id`). مثلاً إذا الاستلام بالكرتونة → سعر الكرتونة |
|             |                      | `receive`: **إجباري** و > 0                                                    |
|             |                      | `adjustment` موجبة: اختياري (افتراضي = التكلفة الحالية)                        |
|             |                      | `issue` / `waste` / `adjustment` سالبة: **ممنوع** (`400`)                      |

الباك إند بيحوّله لسعر الوحدة الأساسية: `unit_cost × qty ÷ الكمية بالوحدة الأساسية`.

## أخطاء جديدة

| HTTP | Code                 | المعنى             | نص مقترح                                        |
| ---- | -------------------- | ------------------ | ----------------------------------------------- |
| 422  | `UNIT_COST_REQUIRED` | استلام بدون سعر    | "سعر الوحدة مطلوب عند الاستلام"                 |
| 422  | `INVALID_UNIT_COST`  | السعر صفر أو سالب  | "سعر الوحدة يجب أن يكون أكبر من صفر"            |
| 400  | —                    | `unit_cost` مع صرف | "unit_cost is only allowed when stock is added" |

---

# 2. التكلفة على الحركات

كل حركة (بـ`movements[]` و`GET /inventory/movements`) صار فيها:

| الحقل        | المعنى                                |
| ------------ | ------------------------------------- |
| `unit_cost`  | تكلفة الوحدة **الأساسية** وقت الحركة  |
| `total_cost` | `unit_cost × qty_signed` (سالب للصرف) |

مثال صرف FIFO انقسم على دفعتين:

```json
"movements": [
  { "batch_id": "Y1...", "qty_signed": "-3.0000", "unit_cost": "2.0000", "total_cost": "-6.0000" },
  { "batch_id": "Y2...", "qty_signed": "-2.0000", "unit_cost": "3.5000", "total_cost": "-7.0000" }
]
```

- الحركات القديمة (قبل التكلفة) ممكن يكون فيها `unit_cost: null`.
- عكس حركة (reversal) بياخد **نفس تكلفة** الحركة الأصلية.

---

# 3. قيمة المخزون للصنف

## GET `/inventory/items/:id/valuation`

صلاحية: `inv.valuation.view` (حسب الفرع — بيحسب بس المستودعات اللي ضمن صلاحيات المستخدم).

```json
{
  "item_id": "88964b46-...",
  "costing_method": "fifo",
  "moving_avg_cost": "3.3043",
  "qty_on_hand": "23.0000",
  "total_value": "76.0000",
  "layers": [
    {
      "batch_id": "...",
      "batch_no": "Y1",
      "expiry_date": "2027-03-01",
      "unit_cost": "2.0000",
      "qty_on_hand": "3.0000",
      "value": "6.0000"
    },
    {
      "batch_id": "...",
      "batch_no": "Y2",
      "expiry_date": "2027-06-01",
      "unit_cost": "3.5000",
      "qty_on_hand": "20.0000",
      "value": "70.0000"
    }
  ],
  "unbatched_qty": "0.0000"
}
```

| الحقل           | المعنى                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `total_value`   | `fifo`: مجموع (كمية الدفعة × سعرها). `weighted_average`: الكمية × المتوسط |
| `layers`        | الدفعات اللي فيها رصيد مع سعر كل وحدة                                     |
| `unbatched_qty` | مخزون قديم من قبل الدفعات (بينحسب بالمتوسط)                               |

Errors: `404 ITEM_NOT_FOUND`.

---

# 4. تغيير طريقة التكلفة

## PATCH `/inventory/items/:id/costing-method`

صلاحية: `inv.item.configure` (Tenant).

```json
{ "costing_method": "fifo" }
```

Response `200`: الصنف كامل.

- التغيير على **الحركات الجاية بس**. الحركات القديمة ما بتتغيّر تكلفتها.
- `400 NOTHING_TO_UPDATE` إذا نفس الطريقة الحالية.
- `costing_method` لسا ممنوع بـ`PATCH /inventory/items/:id` العادي — بس من هون.

**اقتراح للشاشة:** قبل التأكيد اعرضي تحذير: "التغيير سيطبّق على الحركات القادمة فقط".

---

# 5. الشاشات

```text
Item Details
├── التكلفة: costing_method + moving_avg_cost        (من GET /inventory/items/:id)
├── تغيير طريقة التكلفة                              PATCH /inventory/items/:id/costing-method
└── قيمة المخزون                                     GET /inventory/items/:id/valuation

استلام (Receive)  ← حقل "سعر الوحدة" إجباري
سجل الحركات       ← عمودين جداد: تكلفة الوحدة، إجمالي التكلفة
```

| الزر                | الصلاحية             |
| ------------------- | -------------------- |
| قيمة المخزون        | `inv.valuation.view` |
| تغيير طريقة التكلفة | `inv.item.configure` |
