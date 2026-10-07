# Inventory — Batches, Expiry & FEFO (الدفعات والصلاحية) — Addendum v1.2

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة على INV Stock Movements Contract v1.1 و INV Items Contract v1.0 — فيه **الجديد والمتغيّر بس**
**التاريخ:** 2026-10-01
**المتطلبات:** FR-INV-003 (الدفعات والصلاحية)، FR-INV-004 (الصرف FEFO)، BR-INV-04/05/06/16

---

# 0. الفكرة باختصار

- **كل صنف إله دفعات.** كل **استلام** بيعمل **دفعة جديدة** إلها رقم وتاريخ انتهاء.
- **الصرف بيصير تلقائياً من الأقرب انتهاءً (FEFO).** إذا الكمية أكبر من دفعة وحدة، بتتوزّع على أكثر من دفعة.
- الدفعة **المنتهية** أو **الموقوفة** ما بتنصرف تلقائياً.
- حالة الدفعة بتنحسب لحالها: `active` / `near_expiry` / `expired` / `depleted` / `blocked`.
- في **إعدادات مخزون** جديدة: عدد أيام التنبيه قبل الانتهاء، والسماح بالرصيد السالب.

---

# 1. ⚠️ تغييرات على الموجود (Breaking)

## 1.1 `POST /inventory/movements` — الاستلام صار بدّه دفعة

أي `receive` بدون `batch_no` و`expiry_date` → `422 BATCH_INFO_REQUIRED`.

## 1.2 `POST /inventory/movements` — شكل الرد تغيّر

قبل: كان يرجع **حركة وحدة**.
هلأ: بيرجع **مجموعة حركات** لأنه طلب صرف واحد ممكن ينقسم على أكثر من دفعة.

```json
{
  "movement_group_id": "59f819e0-5016-4480-add8-187bca457288",
  "movement_type": "issue",
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "branch_id": "BRANCH_UUID",
  "qty_signed_total": "-7.0000",
  "allocations": [
    {
      "movement_id": "80026009-...",
      "batch_id": "c6117352-...",
      "batch_no": "A-001",
      "expiry_date": "2026-10-15",
      "qty_signed": "-5.0000"
    },
    {
      "movement_id": "2308f186-...",
      "batch_id": "09fc9ce3-...",
      "batch_no": "B-001",
      "expiry_date": "2027-01-31",
      "qty_signed": "-2.0000"
    }
  ],
  "movements": [
    { "...": "صفوف الحركات كاملة (نفس شكل v1.1 + حقول جديدة §1.3)" }
  ]
}
```

| الحقل               | المعنى                                                      |
| ------------------- | ----------------------------------------------------------- |
| `movement_group_id` | رقم الطلب. كل الحركات اللي نتجت عن نفس الطلب إلها نفس الرقم |
| `qty_signed_total`  | مجموع الكمية (بالوحدة الأساسية، سالب للصرف)                 |
| `allocations`       | **اعرضي هاد للمستخدم:** من أي دفعة انخصم/انضاف وكم          |
| `movements`         | الصفوف الكاملة (للتفاصيل)                                   |

- الـ`Idempotency-Key` نفسه → نفس الرد بالزبط (نفس `movement_group_id`).
- إذا الصرف انقسم على أكثر من دفعة، كل صف بينحفظ بالوحدة الأساسية للصنف.

## 1.3 حقول جديدة على الحركة (بالـ`movements[]` وبـ`GET /inventory/movements`)

| الحقل               | المعنى                                     |
| ------------------- | ------------------------------------------ |
| `batch_id`          | الدفعة. `null` = مخزون قديم من قبل الدفعات |
| `movement_group_id` | رقم الطلب اللي أنتج الحركة                 |
| `reason`            | ملاحظة / سبب تجاوز FEFO                    |

`GET /inventory/movements` صار يقبل فلتر جديد: `batch_id`.

## 1.4 الأصناف

| الحقل                         | التغيير                                                             |
| ----------------------------- | ------------------------------------------------------------------- |
| `requires_batch_tracking`     | صار دايماً `true`. لو انبعت بالإنشاء بيتجاهل                        |
| `allow_negative_stock` (جديد) | boolean، افتراضي `false`. بينبعت بـ`POST` و`PATCH /inventory/items` |

---

# 2. Body الحركة — حقول الدفعة الجديدة

`POST /inventory/movements` (Idempotency-Key إجباري زي قبل)

| الحقل                | النوع        | متى                                                                  |
| -------------------- | ------------ | -------------------------------------------------------------------- |
| `batch_no`           | string ≤100  | **إجباري** مع `receive`. ومع `adjustment` موجبة إذا ما في `batch_id` |
| `expiry_date`        | `YYYY-MM-DD` | **إجباري** مع `batch_no`                                             |
| `supplier_batch_ref` | string ≤100  | اختياري — رقم دفعة المورد                                            |
| `batch_id`           | UUID         | اختياري مع `issue` / `waste` / `adjustment`. **ممنوع** مع `receive`  |
| `reason`             | string ≤500  | ملاحظة. **إجباري** إذا الصرف من دفعة غير دفعة FEFO (§4)              |

## أمثلة

**استلام:**

```json
{
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "movement_type": "receive",
  "qty": 10,
  "uom_id": "UOM_UUID",
  "batch_no": "B-001",
  "expiry_date": "2027-01-31",
  "supplier_batch_ref": "SUP-7781"
}
```

**صرف عادي (FEFO تلقائي):**

```json
{
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "movement_type": "issue",
  "qty": 7,
  "uom_id": "UOM_UUID"
}
```

**صرف من دفعة محددة (تجاوز FEFO):**

```json
{
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "movement_type": "issue",
  "qty": 1,
  "uom_id": "UOM_UUID",
  "batch_id": "BATCH_UUID",
  "reason": "customer request"
}
```

**إتلاف دفعة منتهية:**

```json
{
  "item_id": "ITEM_UUID",
  "warehouse_id": "WAREHOUSE_UUID",
  "movement_type": "waste",
  "qty": 3,
  "uom_id": "UOM_UUID",
  "batch_id": "EXPIRED_BATCH_UUID"
}
```

## قواعد كل نوع

| النوع            | الدفعة                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `receive`        | `batch_no` + `expiry_date` إجباري → دفعة جديدة. `expiry_date` ما بيكون قبل اليوم                |
| `adjustment` (+) | إما `batch_id` لدفعة موجودة، أو `batch_no` + `expiry_date` لدفعة جديدة                          |
| `issue`          | بدون `batch_id` → FEFO (بيتجاهل المنتهي والموقوف). مع `batch_id` → من هاي الدفعة                |
| `waste`          | بدون `batch_id` → FEFO (المنتهي **مسموح**، الموقوف لا). مع `batch_id` → حتى لو منتهية أو موقوفة |
| `adjustment` (−) | نفس `waste`                                                                                     |
| reversal         | بياخذ نفس دفعة الحركة الأصلية. ما تبعتي حقول دفعة                                               |

---

# 3. أخطاء جديدة على الحركات

| HTTP | Code                        | المعنى                                  | نص مقترح                                            |
| ---- | --------------------------- | --------------------------------------- | --------------------------------------------------- |
| 422  | `BATCH_INFO_REQUIRED`       | استلام بدون رقم دفعة/تاريخ انتهاء       | "رقم الدفعة وتاريخ الانتهاء مطلوبان"                |
| 422  | `INVALID_EXPIRY_DATE`       | تاريخ الانتهاء قبل تاريخ الاستلام       | "تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ الاستلام" |
| 404  | `BATCH_NOT_FOUND`           | الدفعة مش موجودة أو مش لهاد الصنف       | "الدفعة غير موجودة"                                 |
| 409  | `BATCH_BLOCKED`             | صرف من دفعة موقوفة                      | "هذه الدفعة موقوفة ولا يمكن صرفها"                  |
| 422  | `BATCH_EXPIRED`             | صرف (issue) من دفعة منتهية              | "الدفعة منتهية — سجّلها كإتلاف"                     |
| 409  | `INSUFFICIENT_BATCH_STOCK`  | الدفعة ما فيها كمية كافية بهاد المستودع | "الكمية في هذه الدفعة غير كافية"                    |
| 409  | `NO_AVAILABLE_BATCH`        | في رصيد بس كله بدفعات منتهية/موقوفة     | "المخزون المتوفر منتهي أو موقوف"                    |
| 403  | `FEFO_OVERRIDE_NOT_ALLOWED` | اختيار دفعة غير دفعة FEFO بدون صلاحية   | "لا تملك صلاحية تجاوز ترتيب الصرف"                  |
| 422  | `OVERRIDE_REASON_REQUIRED`  | تجاوز FEFO بدون سبب                     | "يجب إدخال سبب تجاوز ترتيب الصرف"                   |
| 409  | `INSUFFICIENT_STOCK`        | (موجود قبل) الرصيد الكلي ما بيكفي       |                                                     |

أمثلة:

```json
{
  "code": "NO_AVAILABLE_BATCH",
  "message": "Stock exists only in blocked or expired batches. ...",
  "qty_on_hand": "8.0000",
  "qty_available": "0.0000",
  "qty_requested": "1.0000"
}
```

```json
{
  "code": "OVERRIDE_REASON_REQUIRED",
  "message": "A reason is required to override FEFO.",
  "fefo_batch_id": "37122112-ee7c-40d4-8421-61dcb999410f"
}
```

`fefo_batch_id` = الدفعة اللي كان المفروض تنصرف أول — ممكن تعرضيها للمستخدم ("الدفعة المقترحة: C-001").

---

# 4. تجاوز FEFO

لما المستخدم يختار `batch_id` بصرف `issue` وهاي الدفعة **مش** الأقرب انتهاءً:

1. لازم يكون عنده صلاحية `inv.movement.override_fefo` → وإلا `403 FEFO_OVERRIDE_NOT_ALLOWED`.
2. لازم يبعت `reason` (3 أحرف على الأقل) → وإلا `422 OVERRIDE_REASON_REQUIRED`.

إذا اختار نفس دفعة FEFO → ما بدها صلاحية ولا سبب.

**اقتراح للشاشة:** بشاشة الصرف، خلّي اختيار الدفعة اختياري (افتراضي "تلقائي FEFO"). إذا اختار دفعة غير المقترحة، اظهري حقل "سبب" إجباري.

---

# 5. الدفعات

صلاحيات: `inv.batch.view` (عرض)، `inv.batch.block` (إيقاف/تفعيل). حسب الفرع (branch scope).

## GET `/inventory/batches`

صف لكل (دفعة × مستودع).

| Param                  | النوع                                                     | الافتراضي         | المعنى                                          |
| ---------------------- | --------------------------------------------------------- | ----------------- | ----------------------------------------------- |
| `page` / `limit`       | int                                                       | 1 / 20 (أقصى 100) |                                                 |
| `item_id`              | UUID                                                      | —                 |                                                 |
| `warehouse_id`         | UUID                                                      | —                 |                                                 |
| `branch_id`            | UUID                                                      | —                 | برّا الصلاحيات → `403`                          |
| `status`               | `active`\|`near_expiry`\|`expired`\|`depleted`\|`blocked` | —                 |                                                 |
| `expiring_within_days` | int 0–3650                                                | —                 | بتنتهي خلال N يوم (والمنتهية كمان)، والكمية > 0 |
| `include_depleted`     | `true`\|`false`                                           | `false`           | الدفعات اللي خلصت مخفية افتراضياً               |

مرتبة حسب تاريخ الانتهاء (الأقرب أول).

```json
{
  "items": [
    {
      "batch_id": "c6117352-8bca-4734-a4eb-5862a4177138",
      "item_id": "f8f9bdb5-...",
      "sku": "ARCHIVE-TEST-001",
      "item_name": "Archive Test",
      "base_uom_id": "e76c4467-...",
      "batch_no": "A-001",
      "supplier_batch_ref": null,
      "expiry_date": "2026-10-15",
      "received_at": "2026-10-01T07:44:08.454Z",
      "qty_received": "5.0000",
      "is_blocked": false,
      "blocked_reason": null,
      "warehouse_id": "7837a07f-...",
      "branch_id": "801fb07c-...",
      "qty_on_hand": "5.0000",
      "days_to_expiry": 14,
      "status": "near_expiry"
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 20,
  "today": "2026-10-01",
  "near_expiry_alert_days": 30
}
```

| الحالة        | المعنى                               | لون مقترح |
| ------------- | ------------------------------------ | --------- |
| `active`      | صالحة                                | أخضر      |
| `near_expiry` | بتنتهي خلال `near_expiry_alert_days` | برتقالي   |
| `expired`     | انتهت (ما بتنصرف، بس بتنتلف)         | أحمر      |
| `depleted`    | خلصت كميتها                          | رمادي     |
| `blocked`     | موقوفة يدوياً                        | أسود/مقفل |

- `days_to_expiry` سالب = منتهية من كم يوم.
- `today` = تاريخ اليوم بتوقيت المطعم — استعمليه بدل ساعة الجهاز.

**اقتراح:** ويدجت "قرب الانتهاء" بالداشبورد: `GET /inventory/batches?status=near_expiry`.

## GET `/inventory/batches/:id`

```json
{
  "id": "09fc9ce3-...",
  "item_id": "f8f9bdb5-...",
  "batch_no": "B-001",
  "supplier_batch_ref": null,
  "expiry_date": "2027-01-31",
  "received_at": "2026-10-01T07:45:02.587Z",
  "qty_received": "10.0000",
  "unit_cost": null,
  "source_type": "receive",
  "is_blocked": false,
  "blocked_reason": null,
  "blocked_at": null,
  "blocked_by": null,
  "created_at": "...",
  "created_by": "USER_UUID",
  "sku": "ARCHIVE-TEST-001",
  "item_name": "Archive Test",
  "base_uom_id": "e76c4467-...",
  "qty_on_hand": "8.0000",
  "days_to_expiry": 122,
  "status": "active",
  "warehouses": [
    {
      "warehouse_id": "7837a07f-...",
      "branch_id": "801fb07c-...",
      "qty_on_hand": "8.0000"
    }
  ]
}
```

- `qty_on_hand` و`warehouses` = بس المستودعات اللي ضمن صلاحيات المستخدم.
- حركات الدفعة: `GET /inventory/movements?batch_id=:id`.

Errors: `404 BATCH_NOT_FOUND`.

## POST `/inventory/batches/:id/block`

```json
{ "reason": "quality check" }
```

`reason` إجباري (3–500 حرف). Response `200`: نفس شكل `GET /:id` مع `status: "blocked"`.

## POST `/inventory/batches/:id/unblock`

بدون body. Response `200`.

| HTTP | Code                                          |
| ---- | --------------------------------------------- |
| 404  | `BATCH_NOT_FOUND`                             |
| 409  | `BATCH_ALREADY_BLOCKED` / `BATCH_NOT_BLOCKED` |

---

# 6. إعدادات المخزون

صلاحية: `inv.settings.configure` (Tenant).

## GET `/inventory/settings`

```json
{
  "id": 1,
  "allow_negative_stock": false,
  "near_expiry_alert_days": 30,
  "updated_at": null,
  "updated_by": null
}
```

## PUT `/inventory/settings`

ابعتي بس اللي تغيّر:

```json
{ "near_expiry_alert_days": 15 }
```

| الحقل                    | القواعد    |
| ------------------------ | ---------- |
| `allow_negative_stock`   | boolean    |
| `near_expiry_alert_days` | int 0–3650 |

`400 NOTHING_TO_UPDATE` إذا body فاضي.

## الرصيد السالب

بيصير مسموح **بس** إذا:

- إعدادات المخزون `allow_negative_stock = true` **و**
- الصنف نفسه `allow_negative_stock = true`.

غير هيك → `409 INSUFFICIENT_STOCK` زي قبل. الكمية اللي بتنزل تحت الصفر بتنسجّل بدون دفعة.

---

# 7. الشاشات المقترحة

```text
Inventory
├── Settings                         GET/PUT /inventory/settings
├── Batches                          GET /inventory/batches?status=&expiring_within_days=
│    └── Batch Details               GET /inventory/batches/:id
│         ├── إيقاف / تفعيل          POST /inventory/batches/:id/block | unblock
│         └── حركات الدفعة          GET /inventory/movements?batch_id=:id
├── استلام (Receive)                 POST /inventory/movements  + batch_no + expiry_date
└── صرف (Issue)                      POST /inventory/movements  (دفعة: تلقائي FEFO أو اختيار + سبب)
```

| الزر                 | الصلاحية                     |
| -------------------- | ---------------------------- |
| عرض الدفعات          | `inv.batch.view`             |
| إيقاف/تفعيل دفعة     | `inv.batch.block`            |
| اختيار دفعة غير FEFO | `inv.movement.override_fefo` |
| الإعدادات            | `inv.settings.configure`     |
