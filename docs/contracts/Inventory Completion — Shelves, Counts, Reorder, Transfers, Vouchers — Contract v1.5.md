# Inventory Completion — Shelves, Counts, Reorder, Transfers, Vouchers — Contract v1.5

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** إضافة على `INV_Stock_Movements_Frontend_Contract_v1.1` و`INV_Costing_Contract_Addendum_v1.3` و`ACC_Inventory_Postings_Suppliers_Addendum_v1.2`
**التاريخ:** 2026-10-06 (v1.5: إضافة سندات الإدخال والإخراج — القسم 5)
**المتطلبات:** FR-WHS (الرفوف والمستودعات النظامية)، FR-INV-007 (الجرد)، FR-INV-009 (إعادة الطلب)، FR-TRF (التحويل بالسندات)، سندات الإدخال والإخراج

> كل الـendpoints بهالملف **انعملها تست كامل** على السيرفر. كل الكميات **بالوحدة الأساسية للصنف** إلا إذا الحقل معه `uom_id`.
> **ملاحظة عامة:** الأرقام بترجع كـ`string` بـ4 منازل عشرية (مثل `"10.0000"`).

---

# 0. الفكرة باختصار

| الجزء                      | شو صار                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **الرفوف**                 | كل مستودع إله رفوف، و**كل حركة مخزون صارت على رف**. الصنف ممكن يكون إله رف افتراضي بكل مستودع                                  |
| **المستودعات النظامية**    | انعملوا لحالهم: **بضاعة بالطريق** (`SYS-TRANSIT`) و**مستودع التالف** (`SYS-SCRAP`). ما بينعدّلوا ولا بينعمل عليهم حركات يدوية  |
| **الجرد**                  | جرد كامل (بيجمّد المستودع) أو جزئي (رف و/أو أصناف). الفروقات بتصير تسويات مع قيودها لما ينعتمد                                 |
| **إعادة الطلب**            | حد لكل صنف، وتنبيه تلقائي لكل فرع لما الرصيد ينزل للحد                                                                         |
| **التحويل**                | طلب ← اعتماد ← سند إخراج للبضاعة بالطريق ← استلام بالوجهة ← إغلاق. مع إرجاع، وشطب فروقات، واسترجاع شحنة، وعكس                  |
| **سندات الإدخال والإخراج** | سند بنوع من قائمة (افتراضية + الأونر بيضيف). مسودة ← ترحيل. الإدخال بيزيد المخزون والإخراج بينقّصه لحظة الترحيل، مع قيد تلقائي |

---

# 1. المستودعات والرفوف

## 1.1 تغيير على كائن المستودع

`GET /inventory/warehouses` و`GET /inventory/warehouses/:id` صار فيهم:

| الحقل          | المعنى                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------- |
| `storage_kind` | `general` · `cold_storage` · `freezer` · `kitchen_prep` (للمستخدم)، و`in_transit` · `scrap` (نظامي) |
| `is_system`    | `true` للمستودعين النظاميين                                                                         |

- `POST /inventory/warehouses` و`PATCH`: حقل اختياري `storage_kind` (من الأربعة الأولى بس).
- **المستودعات النظامية:** اعرضوها بشارة "نظامي"، واخفوا أزرار التعديل والتجميد. أي محاولة بترجع `409 SYSTEM_WAREHOUSE_LOCKED`.
- **بقوائم الاختيار** (استلام، صرف، جرد، تحويل): فلتروا `is_system = false`.

## 1.2 الرفوف

### كائن الرف

```json
{
  "id": "1656b11d-bbee-41fd-9582-4641d2e5d9bc",
  "warehouse_id": "54aa4fc1-2be0-4982-ac3f-ebff2fd097db",
  "code": "T1",
  "name": "رف تست",
  "is_active": true,
  "qty_on_hand": "80.0000",
  "created_at": "2026-10-05T12:04:30.000Z",
  "created_by": "USER_UUID",
  "updated_at": null,
  "updated_by": null
}
```

`qty_on_hand` = مجموع كل الأصناف على الرف (بيطلع بالقائمة بس).

### GET `/inventory/warehouses/:warehouseId/locations?include_inactive=false`

**الصلاحية:** `inv.warehouse.view` · **الرد:** مصفوفة رفوف، مرتبة بالكود.

### POST `/inventory/warehouses/:warehouseId/locations`

**الصلاحية:** `inv.warehouse.update`

```json
{ "code": "A-01", "name": "رف الخضار" }
```

| الحقل  | القواعد                                                                                      |
| ------ | -------------------------------------------------------------------------------------------- |
| `code` | حروف وأرقام و`.` `_` `-`، لحد 30. **بينحفظ capital** (`t1` ← `T1`)، وما بيتكرر بنفس المستودع |
| `name` | لحد 100                                                                                      |

**الرد `201`:** الرف.

### PATCH `/inventory/locations/:id`

```json
{ "code": "A-02", "name": "رف جديد", "is_active": false }
```

كل الحقول اختيارية.

- **توقيف رف عليه بضاعة ممنوع** (`LOCATION_HAS_STOCK`). انقلوا البضاعة أول.
- توقيف الرف بيمسح أي "رف افتراضي" بيأشّر عليه.

### أخطاء الرفوف

| الخطأ                     | HTTP | متى                       |
| ------------------------- | ---- | ------------------------- |
| `LOCATION_CODE_DUPLICATE` | 409  | الكود موجود بنفس المستودع |
| `LOCATION_HAS_STOCK`      | 409  | توقيف رف عليه بضاعة       |
| `SYSTEM_WAREHOUSE_LOCKED` | 409  | رفوف لمستودع نظامي        |
| `LOCATION_NOT_FOUND`      | 404  |                           |
| `NOTHING_TO_UPDATE`       | 400  |                           |

## 1.3 الرف الافتراضي للصنف

الاستلام بدون `location_id` بيروح على الرف الافتراضي للصنف بهداك المستودع.

| Endpoint                                                         | الصلاحية             | الوصف                                                                                   |
| ---------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------- |
| `GET /inventory/items/:itemId/default-locations`                 | `inv.warehouse.view` | قائمة الرفوف الافتراضية للصنف بكل المستودعات                                            |
| `PUT /inventory/items/:itemId/default-locations`                 | `inv.item.configure` | body: `{ "warehouse_id": "...", "location_id": "..." }` (بيستبدل الموجود لنفس المستودع) |
| `DELETE /inventory/items/:itemId/default-locations/:warehouseId` | `inv.item.configure` | `204`                                                                                   |

```json
[
  {
    "item_id": "...",
    "warehouse_id": "...",
    "warehouse_code": "CENTRAL01",
    "warehouse_name": "Central Warehouse",
    "branch_id": null,
    "location_id": "...",
    "location_code": "T1",
    "location_name": "رف تست"
  }
]
```

## 1.4 الرصيد حسب الرف

### GET `/inventory/location-balances`

**الصلاحية:** `inv.balance.view`

| Query          | المعنى                                                   |
| -------------- | -------------------------------------------------------- |
| `warehouse_id` | **إلزامي**                                               |
| `location_id`  | رف واحد                                                  |
| `unassigned`   | `true` = البضاعة القديمة اللي ما إلها رف (من قبل الرفوف) |
| `item_id`      | صنف واحد                                                 |
| `include_zero` | الافتراضي `false`                                        |

```json
[
  {
    "warehouse_id": "...",
    "location_id": "1656b11d-...",
    "location_code": "T1",
    "location_name": "رف تست",
    "item_id": "...",
    "item_sku": "ITEM-ASWV",
    "item_name": "خيار",
    "batch_id": "7a2ec410-...",
    "batch_no": "T1-1791201876234",
    "expiry_date": "2027-01-31",
    "qty_on_hand": "46.0000"
  }
]
```

- `location_id: null` = **بضاعة غير موزّعة على رف** (من قبل الرفوف). اعرضوها بسطر "غير محدد"، مع زر "نقل لرف".
- `batch_id: null` = بضاعة بدون دفعة.

## 1.5 تغيير على حركات المخزون `POST /inventory/movements`

حقل جديد **`location_id`**:

| نوع الحركة            | `location_id`                                   |
| --------------------- | ----------------------------------------------- |
| استلام / تسوية (+)    | **إلزامي**، إلا إذا للصنف رف افتراضي بالمستودع  |
| صرف / هدر / تسوية (−) | اختياري. بدونه الـFEFO بيدوّر على **كل الرفوف** |
| عكس حركة              | ما بينبعت، بياخد رف الحركة الأصلية              |

`allocations[]` بالرد صار فيها `location_id`.

| الخطأ الجديد                    | HTTP | متى                                              |
| ------------------------------- | ---- | ------------------------------------------------ |
| `LOCATION_REQUIRED`             | 422  | استلام بدون رف وما في رف افتراضي                 |
| `WAREHOUSE_HAS_NO_LOCATIONS`    | 422  | المستودع ما إله رفوف. "عرّف رفوف المستودع أولاً" |
| `LOCATION_NOT_IN_WAREHOUSE`     | 422  | الرف من مستودع تاني                              |
| `LOCATION_INACTIVE`             | 422  | رف موقوف                                         |
| `SYSTEM_WAREHOUSE_LOCKED`       | 422  | حركة يدوية على مستودع نظامي                      |
| `TRANSFER_REVERSAL_NOT_ALLOWED` | 422  | عكس حركة نقل (رجّعوها بنقل جديد)                 |

> **بفورم الحركة:** بعد اختيار المستودع جيبوا رفوفه (`GET .../locations`)، واعملوا الرف الافتراضي للصنف هو الاختيار المبدئي.

## 1.6 نقل بين رفّين بنفس المستودع

### POST `/inventory/relocations`

**الصلاحية:** `inv.movement.create` · **هيدر:** `Idempotency-Key` (UUID) إلزامي

```json
{
  "item_id": "...",
  "warehouse_id": "...",
  "from_location_id": "...",
  "to_location_id": "...",
  "batch_id": "...",
  "qty": 5,
  "uom_id": "...",
  "reason": "ترتيب المستودع"
}
```

| الحقل              | القواعد                           |
| ------------------ | --------------------------------- |
| `from_location_id` | `null` = من البضاعة غير الموزّعة  |
| `batch_id`         | اختياري. بدونه FEFO على رف المصدر |

**الرد `201`:** نفس رد الحركة (`movement_type: "transfer"`، صفّين لكل دفعة). **بدون قيد محاسبي** (`journal_entry: null`).

| الخطأ                | HTTP |
| -------------------- | ---- |
| `SAME_LOCATION`      | 422  |
| `INSUFFICIENT_STOCK` | 409  |

---

# 2. الجرد

## 2.1 الصلاحيات

| الصلاحية            | لشو                          | OWNER | STOREKEEPER |
| ------------------- | ---------------------------- | :---: | :---------: |
| `inv.count.create`  | فتح جرد وإلغاؤه              |  ✅   |     ✅      |
| `inv.count.update`  | عرض الجرد وإدخال الكميات     |  ✅   |     ✅      |
| `inv.count.approve` | اعتماد الجرد وترحيل الفروقات |  ✅   |             |

## 2.2 الدورة

`open` ← (إدخال الكميات) ← `posted`، أو `open` ← `cancelled`

| النوع         | بيشمل                                      | التجميد                                                              | الكمية الدفترية                 |
| ------------- | ------------------------------------------ | -------------------------------------------------------------------- | ------------------------------- |
| `full` (كامل) | كل المستودع                                | **بيجمّد المستودع** لحد الاعتماد أو الإلغاء، يعني ما في أي حركة عليه | ثابتة                           |
| `spot` (جزئي) | رف (`location_id`) و/أو أصناف (`item_ids`) | لا                                                                   | **بتنقرا من جديد وقت الاعتماد** |

- **جرد مفتوح واحد** بس لكل مستودع.
- سطر لكل **صنف + رف + دفعة** فيهم رصيد.

## 2.3 كائن الجرد

```json
{
  "id": "...",
  "count_number": "CNT-000001",
  "warehouse_id": "...",
  "warehouse_code": "CENTRAL01",
  "warehouse_name": "Central Warehouse",
  "branch_id": null,
  "count_type": "spot",
  "location_id": "...",
  "location_code": "T1",
  "status": "posted",
  "froze_warehouse": false,
  "notes": "تست جرد",
  "total_variance_value": "7.1481",
  "lines_total": 4,
  "lines_counted": 4,
  "created_at": "...",
  "created_by": "...",
  "posted_at": "...",
  "posted_by": "...",
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "lines": [
    {
      "id": "...",
      "count_id": "...",
      "item_id": "...",
      "item_sku": "ITEM-ASWV",
      "item_name": "خيار",
      "base_uom_id": "...",
      "location_id": "...",
      "location_code": "T1",
      "location_name": "رف تست",
      "batch_id": "...",
      "batch_no": "T1-1791201876234",
      "expiry_date": "2027-01-31",
      "expected_qty": "48.0000",
      "counted_qty": "47.0000",
      "variance_qty": "-1.0000",
      "variance_value": "-2.3827",
      "counted_at": "...",
      "counted_by": "...",
      "adjustment_group_id": "..."
    }
  ]
}
```

| الحقل                  | المعنى                                               |
| ---------------------- | ---------------------------------------------------- |
| `expected_qty`         | الكمية بالدفاتر (بالجرد الجزئي بتتحدّث وقت الاعتماد) |
| `counted_qty`          | `null` = لسا ما انعدّ                                |
| `variance_qty`         | المعدود − الدفتري                                    |
| `variance_value`       | قيمة الفرق (بتطلع بعد الاعتماد)                      |
| `adjustment_group_id`  | حركة التسوية. `null` إذا ما في فرق                   |
| `total_variance_value` | مجموع قيم الفروقات (سالب = نقص)                      |

## 2.4 Endpoints

### POST `/inventory/stock-counts` — `inv.count.create`

```json
{
  "warehouse_id": "...",
  "count_type": "spot",
  "location_id": "...",
  "item_ids": ["..."],
  "notes": "جرد آخر الشهر"
}
```

| الحقل                      | القواعد                                                         |
| -------------------------- | --------------------------------------------------------------- |
| `count_type`               | `full` · `spot`                                                 |
| `location_id` / `item_ids` | **مع `spot` بس**، ولازم واحد منهم على الأقل. `item_ids` لحد 500 |

**الرد `201`:** الجرد مع أسطره.

### GET `/inventory/stock-counts` — `inv.count.update`

Query: `page`, `limit` (≤100), `warehouse_id`, `status` (`open`/`posted`/`cancelled`), `count_type`

```json
{
  "items": [
    /* بدون lines */
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

### GET `/inventory/stock-counts/:id` — `inv.count.update`

### PATCH `/inventory/stock-counts/:id/lines/:lineId` — `inv.count.update`

```json
{ "counted_qty": 47 }
```

### PATCH `/inventory/stock-counts/:id/lines` — `inv.count.update` (كذا سطر)

```json
{
  "lines": [
    { "line_id": "...", "counted_qty": 47 },
    { "line_id": "...", "counted_qty": 30 }
  ]
}
```

### POST `/inventory/stock-counts/:id/lines` — `inv.count.update` (بضاعة لقيناها مش بالدفاتر)

```json
{ "item_id": "...", "location_id": "...", "batch_id": "...", "counted_qty": 5 }
```

`batch_id` اختياري. الكمية الدفترية بتكون `0`.

### POST `/inventory/stock-counts/:id/actions/approve` — `inv.count.approve`

بدون body. كل الأسطر لازم تكون منجرده. **الرد `200`:** الجرد بحالة `posted`.

- كل فرق بيصير **تسوية** على نفس الرف والدفعة، مع **قيد محاسبي** (فروقات المخزون).
- المستودع بيرجع يتفك تجميده.

### POST `/inventory/stock-counts/:id/actions/cancel` — `inv.count.create`

```json
{ "reason": "انعمل غلط" }
```

بيفك تجميد المستودع.

> **كل الردود** (إلا القائمة) بترجع **الجرد كامل مع أسطره**، فحدّثوا الشاشة من الرد.

## 2.5 الأخطاء

| الخطأ                      | HTTP | متى                                                                          |
| -------------------------- | ---- | ---------------------------------------------------------------------------- |
| `COUNT_ALREADY_OPEN`       | 409  | في جرد مفتوح بنفس المستودع                                                   |
| `INVALID_COUNT_SCOPE`      | 422  | `full` مع رف أو أصناف، أو `spot` بدونهم، أو سطر على رف غير رف الجرد          |
| `INVALID_COUNTED_QTY`      | 422  | كمية سالبة                                                                   |
| `COUNT_LINES_NOT_COUNTED`  | 422  | اعتماد وفي أسطر ما انعدّت (`lines_not_counted`)                              |
| `COUNT_NOT_OPEN`           | 409  | تعديل أو اعتماد جرد مسكّر (`status`)                                         |
| `COUNT_LINE_DUPLICATE`     | 409  | سطر مضاف موجود أصلاً. عدّلوا السطر                                           |
| `COUNT_LINE_NOT_FOUND`     | 404  |                                                                              |
| `COUNT_NOT_FOUND`          | 404  |                                                                              |
| `SYSTEM_WAREHOUSE_LOCKED`  | 422  | جرد مستودع نظامي                                                             |
| `WAREHOUSE_FROZEN`         | 409  | (بشاشات الحركات) المستودع مجمّد لأنه عليه جرد كامل                           |
| `WAREHOUSE_HAS_OPEN_COUNT` | 409  | (`POST /inventory/warehouses/:id/unfreeze`) فك تجميد يدوي وفي جرد كامل مفتوح |

## 2.6 الشاشات

| الشاشة                                                                                                                                                  | الـendpoints                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **قائمة الجرد:** فلتر مستودع وحالة ونوع، ورقم الجرد، والتقدّم (`lines_counted / lines_total`)                                                           | `GET /inventory/stock-counts`                        |
| **فتح جرد:** المستودع، والنوع، ولـ`spot`: رف و/أو أصناف                                                                                                 | `POST /inventory/stock-counts`                       |
| **ورقة الجرد:** جدول الأسطر (رف، صنف، دفعة، صلاحية)، وخانة "المعدود". اخفوا عامود الدفتري إذا بدكم "جرد أعمى". زر حفظ (كذا سطر)، وزر "إضافة صنف لقيناه" | `GET .../:id` · `PATCH .../lines` · `POST .../lines` |
| **الاعتماد:** الفروقات ملوّنة (أحمر نقص، أخضر زيادة)، والمجموع، وزر اعتماد وزر إلغاء                                                                    | `.../actions/approve` · `.../actions/cancel`         |

---

# 3. حد إعادة الطلب

## 3.1 الصلاحيات

| الصلاحية                       | لشو                        | OWNER | STOREKEEPER |
| ------------------------------ | -------------------------- | :---: | :---------: |
| `inv.reorder_policy.configure` | تعديل الحد (للأم بس)       |  ✅   |             |
| `inv.reorder_alert.view`       | عرض التنبيهات وسياسة الصنف |  ✅   |     ✅      |

## 3.2 كيف بيشتغل

- الحد **للصنف**، وبينفحص **لكل فرع** لحاله (مجموع مستودعات الفرع). الأم (`branch_id: null`) إلها حسبة لحالها.
- الفحص **بعد كل حركة مخزون** مباشرة.
- الرصيد ≤ الحد ← بينفتح **تنبيه واحد** للصنف بالفرع. إذا الرصيد ضل ينزل، **نفس التنبيه بيتحدّث** وما بيتكرر.
- الرصيد > الحد ← التنبيه بيتسكّر لحاله (`stock_replenished`).
- تعديل الحد بيعيد الفحص لكل الفروع فوراً (`policy_changed`). و`null` بيوقف المراقبة (`policy_removed`).

## 3.3 Endpoints

### PUT `/inventory/items/:id/reorder-policy` — `inv.reorder_policy.configure`

```json
{ "reorder_level": 20, "reorder_qty": 50, "reorder_uom_id": "UOM_UUID" }
```

| الحقل            | القواعد                                                            |
| ---------------- | ------------------------------------------------------------------ |
| `reorder_level`  | **إلزامي**، > 0، أو `null` لإيقاف المراقبة                         |
| `reorder_qty`    | اختياري، > 0 (الكمية المقترحة للطلب)                               |
| `reorder_uom_id` | اختياري، الافتراضي الوحدة الأساسية. الحد بيتحوّل للأساسية للمقارنة |

### GET `/inventory/items/:id/reorder-policy` — `inv.reorder_alert.view`

(ونفس الرد بيرجع من الـPUT)

```json
{
  "item_id": "...",
  "sku": "ITEM-ASWV",
  "name": "خيار",
  "base_uom_id": "...",
  "reorder_level": "20.0000",
  "reorder_qty": "50.0000",
  "reorder_uom_id": "...",
  "reorder_level_base": "20.0000",
  "branches": [
    {
      "branch_id": null,
      "branch_name": null,
      "qty_on_hand": "92.0000",
      "below_level": false,
      "open_alert_id": null
    }
  ]
}
```

`branch_id: null` = **الأم**، فاعرضوها "المستودعات الرئيسية".

### GET `/inventory/reorder-alerts` — `inv.reorder_alert.view`

| Query                  | المعنى                          |
| ---------------------- | ------------------------------- |
| `status`               | `open` (الافتراضي) · `resolved` |
| `branch_id`, `item_id` | فلاتر                           |
| `page`, `limit`        |                                 |

```json
{
  "items": [
    {
      "id": "...",
      "item_id": "...",
      "item_sku": "ITEM-ASWV",
      "item_name": "خيار",
      "base_uom_id": "...",
      "branch_id": null,
      "branch_name": null,
      "current_qty": "82.0000",
      "reorder_level": "100000.0000",
      "reorder_qty": "500.0000",
      "reorder_uom_id": "...",
      "shortage_qty": "99918.0000",
      "severity": "high",
      "status": "open",
      "triggered_at": "...",
      "updated_at": "...",
      "resolved_at": null,
      "resolved_reason": null
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

| الحقل                           | المعنى                                                         |
| ------------------------------- | -------------------------------------------------------------- |
| `current_qty` / `reorder_level` | **بالوحدة الأساسية**                                           |
| `shortage_qty`                  | الحد − الرصيد                                                  |
| `severity`                      | `critical` (خلص) 🔴 · `high` (نص الحد أو أقل) 🟠 · `normal` 🟡 |
| `resolved_reason`               | `stock_replenished` · `policy_changed` · `policy_removed`      |

**الترتيب:** المفتوحة حسب **شدة النقص** (الرصيد ÷ الحد، الأقل أول). المسكّرة حسب الأحدث.

| الخطأ                   | HTTP |
| ----------------------- | ---- |
| `INVALID_REORDER_LEVEL` | 422  |
| `INVALID_REORDER_QTY`   | 422  |
| `INCOMPATIBLE_UOM`      | 422  |
| `ITEM_NOT_FOUND`        | 404  |

## 3.4 الشاشات

| الشاشة                                                                                      | الـendpoints                                  |
| ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **تبويب "إعادة الطلب" بشاشة الصنف:** الحد، والكمية، والوحدة، وجدول الفروع (رصيد، تحت الحد؟) | `GET/PUT /inventory/items/:id/reorder-policy` |
| **لوحة التنبيهات:** شارة لونية حسب `severity`، وفلتر فرع، وتبويب "المسكّرة"                 | `GET /inventory/reorder-alerts`               |

---

# 4. التحويل بالسندات (TRF)

## 4.1 الفكرة

```
draft ──submit──► pending_approval ──approve──► approved ──goods-issue──► in_transit
  ▲                     │                          │                        │
  └──────reject─────────┘                          │          receipts / returns / variances
                                                   │                        │
cancel: draft / pending_approval / approved ───────┘                        ▼
recall (قبل أي استلام) ──► cancelled                          received ──finalize──► closed ──reverse──► reversed
```

- **البضاعة ما بتروح مباشرة للوجهة:** بتطلع من المصدر لـ**بضاعة بالطريق** (`SYS-TRANSIT`)، وبتوصل للوجهة **مع كل استلام**.
- **الاعتماد مستوى واحد**، من فرع المصدر، و**اللي عمل الطلب ما بيقدر يعتمده**.
- **الحجز:** لما ينقدّم الطلب، الكمية بتنحجز، فما بيقدر تحويل تاني يحجزها لحد الإخراج أو الرفض أو الإلغاء.
- **الدفعات:** الإخراج بالـFEFO (أقرب صلاحية، وبدون المحظورة والمنتهية)، أو بدفعة ورف محددين بالبند. **نفس الدفعة بتمشي** لحد الاستلام.
- **المحاسبة تلقائية:**

| السند         | مدين                 | دائن          |
| ------------- | -------------------- | ------------- |
| إخراج `GIV`   | بضاعة بالطريق (1104) | المخزون       |
| استلام `GRV`  | المخزون              | بضاعة بالطريق |
| إرجاع `RTV`   | المخزون              | بضاعة بالطريق |
| شطب فرق `WOF` | مصروف الهدر          | بضاعة بالطريق |
| عكس `REV`     | عكس كل اللي فوق      |               |

التكلفة ما بتتغير بالتحويل (نفس تكلفة الدفعة).

## 4.2 الترقيم

تسلسلي **بدون فجوات** لكل نوع سند ولكل فرع: `{نوع}-{كود الفرع}-{رقم}`. الأم كودها `HQ`.

| النوع | المعنى      | فرع الترقيم | مثال               |
| ----- | ----------- | ----------- | ------------------ |
| `TRQ` | طلب التحويل | المصدر      | `TRQ-HQ-000001`    |
| `GIV` | سند إخراج   | المصدر      | `GIV-HQ-000001`    |
| `GRV` | سند استلام  | الوجهة      | `GRV-HO001-000001` |
| `RTV` | سند إرجاع   | المصدر      | `RTV-HQ-000001`    |
| `WOF` | شطب فرق     | الوجهة      | `WOF-HO001-000001` |
| `REV` | عكس         | المصدر      | `REV-HQ-000001`    |

## 4.3 الصلاحيات

| الصلاحية                                 | لشو                                      | OWNER | BRANCH_MANAGER | STOREKEEPER |
| ---------------------------------------- | ---------------------------------------- | :---: | :------------: | :---------: |
| `trf.transfer_request.view`              | عرض التحويلات والمطابقة وسلسلة المستندات |  ✅   |       ✅       |     ✅      |
| `trf.transfer_request.create`            | إنشاء طلب (ومن قالب)                     |  ✅   |       ✅       |     ✅      |
| `trf.transfer_request.update`            | تعديل المسودة وبنودها                    |  ✅   |       ✅       |     ✅      |
| `trf.transfer_request.submit`            | تقديم                                    |  ✅   |       ✅       |     ✅      |
| `trf.transfer_request.approve`           | اعتماد                                   |  ✅   |       ✅       |             |
| `trf.transfer_request.reject`            | رفض                                      |  ✅   |       ✅       |             |
| `trf.transfer_request.cancel`            | إلغاء قبل الإخراج                        |  ✅   |       ✅       |     ✅      |
| `trf.goods_issue.create`                 | سند الإخراج                              |  ✅   |       ✅       |     ✅      |
| `trf.shipment.update`                    | بيانات الشحن                             |  ✅   |       ✅       |     ✅      |
| `trf.shipment.recall`                    | استرجاع الشحنة                           |  ✅   |       ✅       |             |
| `trf.goods_receipt.create`               | الاستلام                                 |  ✅   |       ✅       |     ✅      |
| `trf.goods_receipt.finalize`             | الإغلاق                                  |  ✅   |       ✅       |             |
| `trf.return_in_transit.create`           | الإرجاع                                  |  ✅   |       ✅       |     ✅      |
| `trf.variance.classify`                  | شطب الفروقات                             |  ✅   |       ✅       |             |
| `trf.transfer.reverse`                   | العكس (الأم بس)                          |  ✅   |                |             |
| `trf.in_transit_stock.view`              | البضاعة بالطريق                          |  ✅   |       ✅       |     ✅      |
| `trf.batch_trace.view`                   | تتبّع الدفعة                             |  ✅   |       ✅       |     ✅      |
| `trf.transfer_template.view` / `.create` | القوالب                                  |  ✅   |       ✅       |     ✅      |
| `trf.transfer_template.delete_soft`      | حذف قالب (الأم بس)                       |  ✅   |                |             |
| `trf.control_tower.view`                 | لوحة المتابعة                            |  ✅   |       ✅       |     ✅      |
| `trf.performance_report.view`            | المؤشرات                                 |  ✅   |       ✅       |             |

**مين بيشوف شو:** التحويل بيبيّن لأي حدا عنده **فرع المصدر أو فرع الوجهة**.

- **الاعتماد والرفض والإخراج والشحن والاسترجاع:** لازم يكون عنده **فرع المصدر**.
- **الاستلام والإغلاق:** لازم يكون عنده **فرع الوجهة**.

## 4.4 كائن التحويل (`TransferDetail`)

كل endpoints الطلب والسندات بترجع **التحويل كامل**:

```json
{
  "id": "...",
  "transfer_number": "TRQ-HQ-000001",
  "source_warehouse_id": "...",
  "source_warehouse_code": "CENTRAL01",
  "source_warehouse_name": "Central Warehouse",
  "destination_warehouse_id": "...",
  "destination_warehouse_code": "AMM-WH01",
  "destination_warehouse_name": "Amman Main Warehouse",
  "source_branch_id": null,
  "destination_branch_id": "801fb07c-...",
  "status": "closed",
  "notes": "ملاحظة",
  "template_id": null,
  "lines_count": 1,

  "created_at": "...",
  "created_by": "...",
  "updated_at": null,
  "updated_by": null,
  "submitted_at": "...",
  "submitted_by": "...",
  "approved_at": "...",
  "approved_by": "...",
  "rejected_at": null,
  "rejected_by": null,
  "rejection_reason": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "issued_at": "...",
  "issued_by": "...",
  "received_at": "...",
  "closed_at": "...",
  "closed_by": "...",
  "reversed_at": null,
  "reversed_by": null,
  "reverse_reason": null,

  "carrier_name": "سيارة المطعم",
  "vehicle_no": null,
  "driver_name": "أحمد",
  "driver_phone": "0790000000",
  "tracking_ref": "TRK-1",
  "expected_arrival_at": "2026-10-06T10:00:00.000Z",
  "shipment_notes": null,

  "lines": [
    {
      "id": "...",
      "transfer_id": "...",
      "line_no": 1,
      "item_id": "...",
      "item_sku": "ITEM-ASWV",
      "item_name": "خيار",
      "base_uom_id": "...",
      "qty_entered": "10.0000",
      "uom_entered_id": "...",
      "requested_qty": "10.0000",
      "batch_id": null,
      "batch_no": null,
      "from_location_id": null,
      "from_location_code": null,
      "notes": null,
      "reserved_qty": "0.0000",
      "issued_qty": "10.0000",
      "short_reason": null,
      "received_qty": "7.0000",
      "rejected_qty": "2.0000",
      "rejection_reason": "damaged",
      "returned_qty": "2.0000",
      "written_off_qty": "1.0000",
      "in_transit_qty": "0.0000",
      "rejected_pending_qty": "0.0000",
      "awaiting_receipt_qty": "0.0000"
    }
  ],
  "vouchers": [
    {
      "id": "...",
      "transfer_id": "...",
      "voucher_type": "GIV",
      "voucher_number": "GIV-HQ-000001",
      "branch_id": null,
      "notes": "إخراج تست",
      "created_at": "...",
      "created_by": "..."
    }
  ],
  "events": [
    {
      "id": "...",
      "event_type": "goods_issued",
      "from_status": "approved",
      "to_status": "in_transit",
      "voucher_id": "...",
      "notes": null,
      "created_at": "...",
      "created_by": "..."
    }
  ]
}
```

### كميات البند (كلها بالوحدة الأساسية)

| الحقل                               | المعنى                                               |
| ----------------------------------- | ---------------------------------------------------- |
| `requested_qty`                     | المطلوب (= المعتمد)                                  |
| `reserved_qty`                      | المحجوز (بين التقديم والإخراج)                       |
| `issued_qty`                        | المُرسَل. لو أقل من المطلوب، معه `short_reason`      |
| `received_qty`                      | المستلم بالوجهة                                      |
| `rejected_qty` / `rejection_reason` | المرفوض عند الاستلام (بيضل بالطريق لحد إرجاع أو شطب) |
| `returned_qty`                      | المرجّع للمصدر                                       |
| `written_off_qty`                   | المشطوب (فرق مصنّف)                                  |
| **`in_transit_qty`**                | لسا بالطريق = المرسل − المستلم − المرجّع − المشطوب   |
| **`rejected_pending_qty`**          | مرفوض لسا بستنى إرجاع أو شطب                         |
| **`awaiting_receipt_qty`**          | **الأقصى اللي بينفع ينستلم أو ينرفض هلأ**            |

### `events[].event_type`

`created` · `submitted` · `approved` · `rejected` · `cancelled` · `goods_issued` · `shipment_updated` · `received` · `received_with_rejection` · `returned` · `variance_written_off` · `fully_received` · `closed` · `recalled` · `reversed`

اعرضوهم كـ**سجل زمني** (Timeline) بشاشة التحويل.

## 4.5 الطلب

### POST `/transfers/requests` — `trf.transfer_request.create`

```json
{
  "source_warehouse_id": "...",
  "destination_warehouse_id": "...",
  "notes": "تزويد الفرع",
  "lines": [
    {
      "item_id": "...",
      "qty": 10,
      "uom_id": "...",
      "batch_id": "...",
      "from_location_id": "...",
      "notes": "..."
    }
  ]
}
```

| الحقل                           | القواعد                                        |
| ------------------------------- | ---------------------------------------------- |
| المستودعين                      | مختلفين، وعاديين (مش نظاميين)                  |
| `lines`                         | اختياري (لحد 200). بتقدروا تضيفوا بعدين        |
| `qty` / `uom_id`                | > 0. بتتحوّل للوحدة الأساسية (`requested_qty`) |
| `batch_id` / `from_location_id` | **اختياريين**. بدونهم FEFO وقت الإخراج         |

**الرد `201`:** `TransferDetail` بحالة `draft`.

### GET `/transfers/requests` — `trf.transfer_request.view`

| Query                                             | المعنى                                                |
| ------------------------------------------------- | ----------------------------------------------------- |
| `page`, `limit`                                   |                                                       |
| `status`                                          | من الحالات                                            |
| `source_warehouse_id`, `destination_warehouse_id` |                                                       |
| `branch_id`                                       | المصدر **أو** الوجهة                                  |
| `search`                                          | رقم الطلب                                             |
| `is_overdue`                                      | `true` = بالطريق أكتر من 24 ساعة أو تعدّى موعد الوصول |

```json
{
  "items": [
    /* بدون lines/vouchers/events */
  ],
  "total": 3,
  "page": 1,
  "limit": 20
}
```

### GET `/transfers/requests/:id` — `trf.transfer_request.view`

### تعديل المسودة (`draft` بس) — `trf.transfer_request.update`

| Endpoint                                       | Body                                                                                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `PATCH /transfers/requests/:id`                | `{ "source_warehouse_id"?, "destination_warehouse_id"?, "notes"? }` (`notes: null` بيفضّيها). تغيير المصدر بيمسح رفوف البنود |
| `POST /transfers/requests/:id/lines`           | نفس شكل البند. `201`                                                                                                         |
| `PATCH /transfers/requests/:id/lines/:lineId`  | `{ "qty"?, "uom_id"?, "batch_id"?, "from_location_id"?, "notes"? }` (`null` بيفضّي)                                          |
| `DELETE /transfers/requests/:id/lines/:lineId` | `200` مع التحويل                                                                                                             |

### POST `.../actions/submit` — `trf.transfer_request.submit`

بدون body. بيفحص التوفّر وبيحجز. **`409 INSUFFICIENT_STOCK`** معه:

```json
{
  "code": "INSUFFICIENT_STOCK",
  "shortages": [
    {
      "line_id": null,
      "item_id": "...",
      "requested_qty": "85.0000",
      "available_qty": "82.0000"
    }
  ]
}
```

- `line_id: null` = النقص على **مجموع الصنف** بالمستودع.
- `line_id` موجود = نقص بدفعة أو رف محدد بالبند.
- `available_qty` = الصالح للتحويل، بدون المحظور والمنتهي والمحجوز لتحويلات تانية.

### POST `.../actions/approve` — `trf.transfer_request.approve`

بدون body. من `pending_approval` ← `approved`.
**`403 CANNOT_APPROVE_OWN_TRANSFER`** إذا المعتمد هو اللي عمل الطلب أو قدّمه، فاخفوا الزر بهالحالة.

### POST `.../actions/reject` — `trf.transfer_request.reject`

`{ "reason": "عدّل الكمية" }`. بيرجع `draft`، وبيفك الحجز، و`rejection_reason` بيضل ظاهر.

### POST `.../actions/cancel` — `trf.transfer_request.cancel`

`{ "reason": "..." }`. من `draft` / `pending_approval` / `approved` ← `cancelled`.

## 4.6 سند الإخراج

### POST `/transfers/requests/:id/goods-issue` — `trf.goods_issue.create`

من `approved` ← `in_transit`.

```json
{
  "lines": [
    { "line_id": "...", "qty": 8, "short_reason": "ما في كفاية بالرف" }
  ],
  "shipment": {
    "carrier_name": "سيارة المطعم",
    "vehicle_no": "12-34567",
    "driver_name": "أحمد",
    "driver_phone": "0790000000",
    "tracking_ref": "TRK-1",
    "expected_arrival_at": "2026-10-06T10:00:00Z",
    "shipment_notes": null
  },
  "notes": "..."
}
```

- **كل شي اختياري:** `{}` = إخراج **كل المعتمد**.
- `lines`: البنود اللي بدكم تغيّروا كميتها بس. الباقي بيطلع كامل. `qty: 0` = البند ما طلع.
- `qty` أقل من المعتمد ← `short_reason` **إلزامي**.

### PATCH `/transfers/requests/:id/shipment` — `trf.shipment.update`

نفس حقول `shipment`، كلها اختيارية، و`null` بيفضّي. مسموح بحالة `approved` و`in_transit`.

### POST `.../actions/recall` — `trf.shipment.recall`

`{ "reason": "..." }`. **قبل أي استلام**: كل اللي بالطريق بيرجع للمصدر (سند `RTV`)، والتحويل بيصير `cancelled`.

## 4.7 الاستلام

### POST `/transfers/requests/:id/goods-receipt` — `trf.goods_receipt.create`

بحالة `in_transit`. بينفع **أكتر من مرة** (استلام جزئي).

```json
{
  "lines": [
    {
      "line_id": "...",
      "received_qty": 6,
      "rejected_qty": 2,
      "rejection_reason": "damaged",
      "to_location_id": "..."
    }
  ],
  "notes": "..."
}
```

| الحقل                           | القواعد                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `received_qty` + `rejected_qty` | ≤ `awaiting_receipt_qty`                                                                   |
| `rejection_reason`              | **إلزامي مع الرفض**: `damaged` · `expired` · `wrong_item` · `quality` · `excess` · `other` |
| `to_location_id`                | رف الوجهة. بدونه الرف الافتراضي للصنف هناك، وإلا `LOCATION_REQUIRED`                       |

- **رصيد الوجهة بيزيد فوراً** (سند `GRV`).
- **المرفوض بيضل بالطريق** لحد ما ينرجّع أو ينشطب.
- لما `in_transit_qty` تصير صفر لكل البنود ← الحالة `received` لحالها.

### POST `/transfers/requests/:id/returns` — `trf.return_in_transit.create`

إرجاع للمصدر (مرفوض أو لا):

```json
{
  "lines": [{ "line_id": "...", "qty": 2, "to_location_id": "..." }],
  "reason": "تالف بالنقل"
}
```

`qty` ≤ `in_transit_qty`. بدون `to_location_id` بيرجع لرف البند الأصلي، أو الرف الافتراضي بالمصدر.

### POST `/transfers/requests/:id/variances` — `trf.variance.classify`

شطب فرق مصنّف (ضايع، تالف…) من البضاعة بالطريق:

```json
{
  "lines": [
    { "line_id": "...", "qty": 1, "variance_type": "lost", "notes": "ضايع" }
  ]
}
```

`variance_type`: `damage` · `theft` · `count_error` · `expiry` · `lost` · `other`

### POST `/transfers/requests/:id/goods-receipt/finalize` — `trf.goods_receipt.finalize`

بدون body. من `received` ← `closed`.

## 4.8 العكس

### POST `/transfers/requests/:id/actions/reverse` — `trf.transfer.reverse` (الأم بس)

`{ "reason": "..." }`. للتحويل **`closed`** بس.

- كل حركة بتنعكس (من الأحدث للأقدم) مع قيدها.
- البضاعة بترجع للمصدر، والسندات الأصلية بتضل، وبينضاف سند `REV`.
- لازم البضاعة المستلمة **لسا موجودة** بالوجهة، وإلا `409 INSUFFICIENT_STOCK`.

## 4.9 المتابعة والتقارير

### GET `/transfers/requests/:id/reconciliation` — `trf.transfer_request.view`

**المطابقة الثلاثية** (مطلوب / مرسل / مستلم):

```json
{
  "transfer_id": "...",
  "transfer_number": "TRQ-HQ-000001",
  "status": "received",
  "is_reconciled": true,
  "lines": [
    /* نفس lines فوق */
  ]
}
```

### GET `/transfers/requests/:id/document-chain` — `trf.transfer_request.view`

```json
{
  "transfer": {
    /* TransferDetail */
  },
  "vouchers": [
    {
      "id": "...",
      "voucher_type": "GIV",
      "voucher_number": "GIV-HQ-000001",
      "branch_id": null,
      "notes": "...",
      "created_at": "...",
      "created_by": "...",
      "lines": [
        {
          "id": "...",
          "transfer_line_id": "...",
          "item_id": "...",
          "item_sku": "ITEM-ASWV",
          "item_name": "خيار",
          "batch_id": "...",
          "batch_no": "T1-1791201876234",
          "location_id": "...",
          "location_code": "T1",
          "qty": "10.0000",
          "unit_cost": "2.3955",
          "movement_group_id": "...",
          "variance_type": null,
          "notes": null
        }
      ],
      "journal_entries": [{ "id": "...", "entry_number": "JE-000020" }]
    }
  ]
}
```

- `location_id` بسطر السند = الرف بالمستودع العادي (المصدر بالإخراج والإرجاع، والوجهة بالاستلام).
- اعملوا `journal_entries` روابط لـ`GET /accounting/journal-entries/:id`.

### GET `/transfers/in-transit-stock?branch_id=&item_id=` — `trf.in_transit_stock.view`

```json
[
  {
    "transfer_id": "...",
    "transfer_number": "TRQ-HQ-000001",
    "status": "in_transit",
    "source_warehouse_id": "...",
    "destination_warehouse_id": "...",
    "source_branch_id": null,
    "destination_branch_id": "...",
    "issued_at": "...",
    "expected_arrival_at": "...",
    "transfer_line_id": "...",
    "item_id": "...",
    "item_sku": "ITEM-ASWV",
    "item_name": "خيار",
    "batch_id": "...",
    "batch_no": "T1-...",
    "qty": "10.0000",
    "value": "23.9550"
  }
]
```

### GET `/transfers/batch-trace?batch_id=` — `trf.batch_trace.view`

وين راحت الدفعة عبر التحويلات:

```json
[
  {
    "transfer_id": "...",
    "transfer_number": "TRQ-HQ-000001",
    "transfer_status": "closed",
    "voucher_id": "...",
    "voucher_type": "WOF",
    "voucher_number": "WOF-HO001-000001",
    "voucher_created_at": "...",
    "source_warehouse_id": "...",
    "destination_warehouse_id": "...",
    "item_id": "...",
    "batch_id": "...",
    "qty": "1.0000",
    "location_id": "...",
    "variance_type": "lost"
  }
]
```

### GET `/transfers/control-tower` — `trf.control_tower.view`

نفس Query القائمة، ومعها ملخص:

```json
{
  "items": [
    /* TransferView */
  ],
  "total": 5,
  "page": 1,
  "limit": 20,
  "summary": [
    { "status": "in_transit", "count": 2 },
    { "status": "pending_approval", "count": 1 }
  ],
  "overdue_count": 1
}
```

**متأخر** = `in_transit` أكتر من 24 ساعة، أو تعدّى `expected_arrival_at`. لوّنوه أحمر.

### GET `/transfers/performance-metrics?branch_id=&date_from=&date_to=` — `trf.performance_report.view`

```json
{
  "date_from": "2026-10-01",
  "date_to": "2026-10-05",
  "branch_id": null,
  "transfers_total": 5,
  "by_status": [
    { "status": "cancelled", "count": 4 },
    { "status": "reversed", "count": 1 }
  ],
  "avg_approval_hours": "0.24",
  "avg_transit_hours": "0.00",
  "avg_cycle_hours": "0.26",
  "requested_qty": "105.0000",
  "issued_qty": "10.0000",
  "received_qty": "7.0000",
  "returned_qty": "2.0000",
  "written_off_qty": "1.0000",
  "fill_rate": "9.52",
  "receipt_accuracy": "70.00"
}
```

| الحقل                | المعنى                      |
| -------------------- | --------------------------- |
| `avg_approval_hours` | من التقديم للاعتماد         |
| `avg_transit_hours`  | من الإخراج لاكتمال الاستلام |
| `avg_cycle_hours`    | من الإنشاء للإغلاق          |
| `fill_rate`          | % المرسل من المطلوب         |
| `receipt_accuracy`   | % المستلم من المرسل         |

التحويلات المحسوبة هي اللي **انعملت** بالفترة (`created_at`).

## 4.10 القوالب

| Endpoint                                             | الصلاحية                            | الوصف                                                                 |
| ---------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------- |
| `POST /transfers/templates`                          | `trf.transfer_template.create`      | انظر تحت. `201`                                                       |
| `GET /transfers/templates`                           | `trf.transfer_template.view`        | القوالب الفعّالة                                                      |
| `POST /transfers/requests/from-template/:templateId` | `trf.transfer_request.create`       | بيعمل **مسودة** من القالب. `201` `TransferDetail` (معه `template_id`) |
| `DELETE /transfers/templates/:id`                    | `trf.transfer_template.delete_soft` | `204` (حذف ناعم)                                                      |

```json
{
  "name": "تزويد عمّان اليومي",
  "source_warehouse_id": "...",
  "destination_warehouse_id": "...",
  "lines": [{ "item_id": "...", "qty": 2, "uom_id": "..." }],
  "notes": "..."
}
```

القالب بالرد: `{ id, name, source_warehouse_id, destination_warehouse_id, lines: [{item_id, qty, uom_id}], notes, is_active, created_at, created_by, deleted_at, deleted_by }`

## 4.11 أخطاء التحويل

| الخطأ                                              | HTTP      | متى                                                              |
| -------------------------------------------------- | --------- | ---------------------------------------------------------------- |
| `TRANSFER_NOT_FOUND`                               | 404       |                                                                  |
| `TRANSFER_LINE_NOT_FOUND`                          | 404 / 422 | بند مش تبع التحويل (`line_id`)                                   |
| `INVALID_TRANSFER_STATUS`                          | 409       | العملية مش مسموحة بالحالة الحالية (`status`, `allowed_statuses`) |
| `SAME_WAREHOUSE`                                   | 422       | المصدر = الوجهة                                                  |
| `SYSTEM_WAREHOUSE_LOCKED`                          | 422       | مستودع نظامي كمصدر أو وجهة                                       |
| `WAREHOUSE_NOT_FOUND`                              | 404       |                                                                  |
| `ITEM_NOT_FOUND_OR_INACTIVE`                       | 422       |                                                                  |
| `INVALID_QTY`                                      | 422       | كمية ≤ 0                                                         |
| `INCOMPATIBLE_UOM`                                 | 422       | الوحدة ما بتتحوّل للأساسية                                       |
| `BATCH_NOT_FOUND`                                  | 404       |                                                                  |
| `LOCATION_NOT_IN_WAREHOUSE`                        | 422       | رف مش بالمستودع الصح                                             |
| `TRANSFER_HAS_NO_LINES`                            | 422       | تقديم بدون بنود                                                  |
| `INSUFFICIENT_STOCK`                               | 409       | تقديم والكمية ناقصة (`shortages`)، أو عكس والبضاعة مش موجودة     |
| `CANNOT_APPROVE_OWN_TRANSFER`                      | 403       | المعتمد هو صاحب الطلب                                            |
| `SCOPE_OUT_OF_BOUNDS`                              | 403       | الفرع مش ضمن صلاحياتك                                            |
| `ISSUE_QTY_EXCEEDS_APPROVED`                       | 422       | إخراج أكتر من المعتمد                                            |
| `SHORT_REASON_REQUIRED`                            | 422       | إخراج أقل بدون سبب                                               |
| `NOTHING_TO_ISSUE`                                 | 422       | كل الكميات صفر                                                   |
| `RECEIPT_QTY_EXCEEDS_IN_TRANSIT`                   | 422       | استلام + رفض أكتر من `awaiting_receipt_qty`                      |
| `REJECTION_REASON_REQUIRED`                        | 422       | رفض بدون سبب                                                     |
| `NOTHING_TO_RECEIVE`                               | 422       | كله صفر                                                          |
| `QTY_EXCEEDS_IN_TRANSIT`                           | 422       | إرجاع أو شطب أكتر من `in_transit_qty`                            |
| `DUPLICATE_LINE`                                   | 400       | نفس `line_id` مرتين بنفس الطلب                                   |
| `SHIPMENT_ALREADY_RECEIVED`                        | 409       | استرجاع بعد ما انستلم جزء. استعملوا الإرجاع                      |
| `LOCATION_REQUIRED` / `WAREHOUSE_HAS_NO_LOCATIONS` | 422       | ما في رف للاستلام أو الإرجاع                                     |
| `WAREHOUSE_FROZEN`                                 | 409       | المصدر أو الوجهة مجمّد (عليه جرد كامل)                           |
| `TEMPLATE_NOT_FOUND`                               | 404       |                                                                  |
| `ACCOUNT_MAPPING_MISSING`                          | 422       | حساب "بضاعة بالطريق" (`inventory_in_transit`) مش مربوط           |

## 4.12 الشاشات

| الشاشة                     | المحتوى                                                                                        | الـendpoints                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **قائمة التحويلات**        | رقم، مصدر ← وجهة، حالة (شارة لونية)، تاريخ، فلاتر وبحث                                         | `GET /transfers/requests`                                  |
| **طلب جديد / تعديل مسودة** | المستودعين، والبنود (صنف، كمية، وحدة، ودفعة ورف اختياريين)، وزر "من قالب"                      | `POST /transfers/requests` · `.../lines` · `from-template` |
| **تفاصيل التحويل**         | الرأس، وجدول البنود مع كل الكميات، والسندات، والسجل الزمني (`events`)، وأزرار حسب الحالة (تحت) | `GET /transfers/requests/:id`                              |
| **الإخراج**                | جدول البنود مع "الكمية المرسلة" (افتراضي = المعتمد) وسبب النقص، وبيانات الشحن                  | `goods-issue`                                              |
| **الاستلام**               | جدول بـ`awaiting_receipt_qty`، و"مستلم"، و"مرفوض" مع السبب، ورف الاستلام                       | `goods-receipt`                                            |
| **الفروقات**               | لما `in_transit_qty > 0`: زر "إرجاع للمصدر" وزر "شطب فرق"                                      | `returns` · `variances`                                    |
| **المطابقة**               | جدول مطلوب / مرسل / مستلم / مرجّع / مشطوب، ومؤشر `is_reconciled`                               | `reconciliation`                                           |
| **سلسلة المستندات**        | كل سند مع أسطره (دفعة، رف، كمية، تكلفة) وروابط القيود                                          | `document-chain`                                           |
| **البضاعة بالطريق**        | جدول مع القيمة وتاريخ الإخراج                                                                  | `in-transit-stock`                                         |
| **تتبّع دفعة**             | إدخال الدفعة، وجدول مسارها                                                                     | `batch-trace`                                              |
| **لوحة المتابعة**          | كروت لكل حالة (`summary`)، وعدد المتأخر، والقائمة مع فلتر "متأخر"                              | `control-tower`                                            |
| **المؤشرات**               | فترة وفرع، وكروت للأرقام                                                                       | `performance-metrics`                                      |
| **القوالب**                | قائمة، وإضافة، وحذف                                                                            | `templates`                                                |

### الأزرار حسب الحالة

| الحالة                   | الأزرار                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `draft`                  | تعديل · تقديم · إلغاء                                                                 |
| `pending_approval`       | اعتماد (مش لصاحب الطلب) · رفض · إلغاء                                                 |
| `approved`               | إخراج · بيانات الشحن · إلغاء                                                          |
| `in_transit`             | استلام · إرجاع · شطب فرق · بيانات الشحن · استرجاع (إذا `received_qty` = 0 لكل البنود) |
| `received`               | إغلاق                                                                                 |
| `closed`                 | عكس (الأم بس)                                                                         |
| `cancelled` / `reversed` | عرض بس                                                                                |

---

# 5. سندات الإدخال والإخراج (Vouchers)

## 5.1 الفكرة

- **سند الإدخال** (`direction: in`) بيزيد المخزون، و**سند الإخراج** (`direction: out`) بينقّصه.
- كل سند إله **نوع** (Voucher Type). الأنواع **قائمة منسدلة (dropdown)** بتيجي من الـAPI. في أنواع افتراضية جاهزة، والأونر بيقدر يضيف أنواع جديدة.
- كل نوع إله **أثر أساسي** (`base_effect`). الأثر هو اللي بيحدد شو بيصير بالمخزون وبالقيد. **ما في حساب منفصل لكل نوع**.
- الدورة: **مسودة `draft` ← ترحيل `posted`**. نفس المستخدم بيقدر يعمل المسودة ويرحّلها، إذا عنده صلاحية الترحيل.
- **المخزون والقيد بيتحركوا لحظة الترحيل بس**. المسودة ما بتأثر على أي إشي.
- الترحيل **كله أو ولا إشي**: إذا سطر واحد فشل، ما بيترحّل ولا سطر والسند بيضل مسودة. الخطأ بيرجع ومعه `line_no`.

## 5.2 الصلاحيات

| الصلاحية                  | شو بتسمح                                     | OWNER | BRANCH_MANAGER | STOREKEEPER |
| ------------------------- | -------------------------------------------- | :---: | :------------: | :---------: |
| `inv.voucher_type.manage` | إضافة وتعديل الأنواع (على مستوى المطعم كامل) |  ✅   |       —        |      —      |
| `inv.voucher.view`        | عرض الأنواع والسندات                         |  ✅   |       ✅       |     ✅      |
| `inv.voucher.create`      | إنشاء وتعديل وإلغاء المسودة                  |  ✅   |       ✅       |     ✅      |
| `inv.voucher.post`        | الترحيل                                      |  ✅   |       ✅       |     ✅      |
| `inv.voucher.reverse`     | عكس سند مرحّل                                |  ✅   |       —        |      —      |

> السندات بتنفلتر حسب فروع المستخدم (Data Scope) عن طريق فرع المستودع.

## 5.3 الأنواع والأثر

### الآثار المسموحة

| الاتجاه | `base_effect` | شو بيعني                        |
| ------- | ------------- | ------------------------------- |
| `out`   | `issue`       | صرف (للمطبخ، ضيافة، عينات...)   |
| `out`   | `waste`       | هدر أو تالف                     |
| `out`   | `adjustment`  | تسوية بالنقص                    |
| `in`    | `purchase`    | شراء من مورد. **المورد إجباري** |
| `in`    | `opening`     | رصيد افتتاحي                    |
| `in`    | `adjustment`  | تسوية بالزيادة أو مرتجع         |

### الأنواع الافتراضية (`is_system: true`)

| الاتجاه | `code`           | `name`          | `base_effect` |
| ------- | ---------------- | --------------- | ------------- |
| out     | `KITCHEN_ISSUE`  | صرف للمطبخ      | issue         |
| out     | `HOSPITALITY`    | ضيافة           | issue         |
| out     | `SAMPLES`        | عينات           | issue         |
| out     | `WASTE`          | هدر             | waste         |
| out     | `DAMAGED`        | تالف            | waste         |
| out     | `EXPIRED`        | منتهي الصلاحية  | waste         |
| out     | `SHORTAGE`       | تسوية بالنقص    | adjustment    |
| in      | `PURCHASE`       | شراء من مورد    | purchase      |
| in      | `OPENING`        | رصيد افتتاحي    | opening       |
| in      | `KITCHEN_RETURN` | مرتجع من المطبخ | adjustment    |
| in      | `SURPLUS`        | تسوية بالزيادة  | adjustment    |

### كائن النوع (`VoucherType`)

```json
{
  "id": "uuid",
  "code": "KITCHEN_ISSUE",
  "name": "صرف للمطبخ",
  "direction": "out",
  "base_effect": "issue",
  "is_system": true,
  "is_active": true,
  "sort_order": 10,
  "created_at": "...",
  "created_by": "uuid|null",
  "updated_at": "...|null",
  "updated_by": "uuid|null"
}
```

### GET `/inventory/voucher-types?direction=out&include_inactive=false` — `inv.voucher.view`

بيرجع **array** مرتّب حسب `sort_order`. هاي اللي بتعبّي الـdropdown بشاشة السند (فلتري بـ`direction`).
`include_inactive=true` بيرجع الموقوفة كمان، وهاد لشاشة إدارة الأنواع بس.

### POST `/inventory/voucher-types` — `inv.voucher_type.manage`

```json
{
  "name": "وجبات موظفين",
  "direction": "out",
  "base_effect": "issue",
  "code": "STAFF_MEALS",
  "sort_order": 100
}
```

| الحقل         | القواعد                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `name`        | إجباري، لحد 100 حرف                                                                                                          |
| `direction`   | `in` · `out`                                                                                                                 |
| `base_effect` | لازم يكون من آثار نفس الاتجاه (الجدول فوق)                                                                                   |
| `code`        | اختياري. أحرف إنجليزي وأرقام و`_`، من 2 لـ30 حرف، وبينحفظ capital. إذا ما انبعت بيتولّد تلقائياً (`CUSTOM_1`، `CUSTOM_2`...) |
| `sort_order`  | اختياري، رقم ≥ 0                                                                                                             |

**الرد `201`:** كائن النوع.

### PATCH `/inventory/voucher-types/:id` — `inv.voucher_type.manage`

```json
{ "name": "...", "base_effect": "waste", "is_active": false, "sort_order": 5 }
```

- كل الحقول اختيارية، بس لازم واحد على الأقل (غير هيك بيرجع `NOTHING_TO_UPDATE`).
- **الاسم والترتيب والتفعيل** بينعدّلوا لأي نوع، حتى الافتراضي.
- **`base_effect`** بينعدّل **بس** لنوع مش افتراضي **وما انستخدم** بأي سند.
- **ما في حذف**. الإيقاف (`is_active: false`) بيخفيه من الـdropdown، والسندات القديمة بتضل تعرضه.
- `direction` و`code` ما بيتغيّروا.

## 5.4 قواعد السطر حسب الأثر

الكمية `qty` دايماً **موجبة** (> 0) وبوحدة `uom_id`. الاتجاه هو اللي بيحدد إذا بتزيد أو بتنقص.

| الحقل                      | إخراج (`issue`/`waste`/`adjustment`) | إدخال `purchase` / `opening`                      | إدخال `adjustment`                                                                        |
| -------------------------- | ------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `item_id`, `qty`, `uom_id` | إجباري                               | إجباري                                            | إجباري                                                                                    |
| `location_id` (الرف)       | اختياري                              | إجباري **إلا إذا** الصنف إله رف افتراضي بالمستودع | نفس الإدخال                                                                               |
| `batch_id`                 | اختياري (بدونه السحب بيكون FEFO)     | **ممنوع**                                         | `batch_id` لدفعة موجودة **أو** `batch_no` + `expiry_date` لدفعة جديدة. **لازم واحد منهم** |
| `batch_no` + `expiry_date` | **ممنوع**                            | **إجباري** (دفعة جديدة)                           | (السطر اللي فوق)                                                                          |
| `unit_cost`                | **ممنوع** (التكلفة من المخزون)       | **إجباري > 0**                                    | اختياري (بدونه بيتحسب بمتوسط التكلفة)                                                     |
| `notes`                    | اختياري                              | اختياري                                           | اختياري                                                                                   |

- السند فيه من 1 لـ200 سطر.
- إذا السطر ما فيه `location_id` واستخدم الرف الافتراضي، الحقل بيضل `null` بالسطر، بس الحركة بتنسجّل على الرف الافتراضي.
- المورد `supplier_id` **إجباري لنوع `purchase`** و**ممنوع لأي نوع تاني**.
- **المستودعات النظامية** (بضاعة بالطريق والتالف) **ممنوعة** بالسندات.
- المستودع المجمّد بسبب جرد كامل ما بيقبل ترحيل (نفس خطأ الحركات).

## 5.5 الترقيم

- الرقم بيتعطى **لحظة الإنشاء** ومتسلسل بدون فراغات **لكل فرع ولكل اتجاه**:
  - إدخال: `IN-HQ-000001`
  - إخراج: `OUT-HQ-000001`
- `HQ` هو كود فرع المستودع.

## 5.6 كائن السند (`InventoryVoucherDetail`)

```json
{
  "id": "uuid",
  "voucher_number": "IN-HQ-000001",
  "direction": "in",
  "voucher_type_id": "uuid",
  "voucher_type_code": "PURCHASE",
  "voucher_type_name": "شراء من مورد",
  "base_effect": "purchase",
  "warehouse_id": "uuid",
  "warehouse_code": "MAIN",
  "warehouse_name": "المستودع الرئيسي",
  "branch_id": "uuid",
  "supplier_id": "uuid|null",
  "supplier_name": "مورد الخضار|null",
  "reference_no": "INV-5531|null",
  "notes": "...|null",
  "status": "posted",
  "lines_count": 2,
  "total_cost": "80.0000",
  "created_at": "...",
  "created_by": "uuid",
  "updated_at": "...|null",
  "updated_by": "uuid|null",
  "posted_at": "...|null",
  "posted_by": "uuid|null",
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "reversed_at": null,
  "reversed_by": null,
  "reverse_reason": null,
  "lines": [
    {
      "id": "uuid",
      "voucher_id": "uuid",
      "line_no": 1,
      "item_id": "uuid",
      "item_sku": "TOM-001",
      "item_name": "بندورة",
      "qty": "10.0000",
      "uom_id": "uuid",
      "location_id": "uuid|null",
      "location_code": "A-01|null",
      "batch_id": "uuid|null",
      "existing_batch_no": "B-100|null",
      "batch_no": "B-200|null",
      "expiry_date": "2026-12-31|null",
      "unit_cost": "5.0000|null",
      "notes": null,
      "movement_group_id": "uuid|null",
      "total_cost": "50.0000|null",
      "journal_entry": { "id": "uuid", "entry_number": "JE-..." }
    }
  ]
}
```

| الحقل                                         | ملاحظات                                                               |
| --------------------------------------------- | --------------------------------------------------------------------- |
| `total_cost` (بالسند)                         | مجموع تكلفة الأسطر. `null` وهو مسودة                                  |
| `lines[].total_cost`                          | تكلفة السطر الفعلية بعد الترحيل (للإخراج: حسب تكلفة الدفعات المسحوبة) |
| `lines[].existing_batch_no`                   | رقم الدفعة إذا السطر مربوط بـ`batch_id`                               |
| `lines[].movement_group_id` / `journal_entry` | بيتعبّوا بعد الترحيل. `journal_entry` رابط للقيد                      |
| `expiry_date`                                 | بصيغة `YYYY-MM-DD`                                                    |

## 5.7 Endpoints

### POST `/inventory/vouchers` — `inv.voucher.create`

بيعمل **مسودة**. الاتجاه بيتحدد من النوع.

```json
{
  "voucher_type_id": "uuid",
  "warehouse_id": "uuid",
  "supplier_id": "uuid",
  "reference_no": "INV-5531",
  "notes": "فاتورة الخضار",
  "lines": [
    {
      "item_id": "uuid",
      "qty": 10,
      "uom_id": "uuid",
      "location_id": "uuid",
      "batch_no": "B-200",
      "expiry_date": "2026-12-31",
      "unit_cost": 5
    }
  ]
}
```

**الرد `201`:** السند كامل (`InventoryVoucherDetail`) بحالة `draft`.

> قواعد الأسطر (5.4) بتنفحص **لحظة الإنشاء والتعديل**، فالأخطاء بتبين بدري. نقص الرصيد والتكلفة وربط الحسابات بينفحصوا لحظة الترحيل.

### GET `/inventory/vouchers` — `inv.voucher.view`

Query:

| Param                             | الوصف                                         |
| --------------------------------- | --------------------------------------------- |
| `page`, `limit`                   | `limit` ≤ 100 (الافتراضي 20)                  |
| `direction`                       | `in` · `out`                                  |
| `status`                          | `draft` · `posted` · `cancelled` · `reversed` |
| `voucher_type_id`, `warehouse_id` | فلاتر                                         |
| `search`                          | رقم السند أو `reference_no`                   |
| `date_from`, `date_to`            | `YYYY-MM-DD` على تاريخ الإنشاء                |

```json
{
  "items": [
    /* بدون lines */
  ],
  "total": 6,
  "page": 1,
  "limit": 20
}
```

مرتّبة من الأحدث للأقدم.

### GET `/inventory/vouchers/:id` — `inv.voucher.view`

السند كامل مع أسطره.

### PATCH `/inventory/vouchers/:id` — `inv.voucher.create` (`draft` بس)

```json
{
  "notes": "...",
  "reference_no": null,
  "lines": [
    /* كل الأسطر */
  ]
}
```

- كل الحقول اختيارية: `voucher_type_id`, `warehouse_id`, `supplier_id`, `reference_no`, `notes`, `lines`.
- `null` بيمسح `supplier_id` و`reference_no` و`notes`.
- **`lines` بتستبدل كل الأسطر** (ابعتي القائمة كاملة).
- النوع الجديد لازم يكون **بنفس الاتجاه** (غير هيك `VOUCHER_DIRECTION_MISMATCH`)، لأنه رقم السند انعطى.

### POST `/inventory/vouchers/:id/actions/post` — `inv.voucher.post`

بدون body. بيرحّل كل الأسطر: كل سطر بيعمل حركة مخزون وقيد، **وكله بعملية وحدة**.
**الرد `200`:** السند بحالة `posted` مع `movement_group_id` و`journal_entry` لكل سطر.

### POST `/inventory/vouchers/:id/actions/cancel` — `inv.voucher.create` (`draft` بس)

```json
{ "reason": "انعمل بالغلط" }
```

**الرد `200`:** السند بحالة `cancelled`. ما بيأثر على أي إشي.

### POST `/inventory/vouchers/:id/actions/reverse` — `inv.voucher.reverse` (`posted` بس)

```json
{ "reason": "الكمية غلط" }
```

بيعمل حركات عكسية وقيود عكسية لكل الأسطر. **الرد `200`:** السند بحالة `reversed`.

> عكس سند إدخال ممكن يفشل بـ`INSUFFICIENT_STOCK` إذا البضاعة انصرفت.

## 5.8 الحالات والأزرار

| الحالة                   | الأزرار               |
| ------------------------ | --------------------- |
| `draft`                  | تعديل · ترحيل · إلغاء |
| `posted`                 | عكس                   |
| `cancelled` / `reversed` | عرض بس                |

## 5.9 القيود حسب الأثر

| الأثر              | مدين           | دائن                                                        | مفتاح الربط (`mapping key`)          |
| ------------------ | -------------- | ----------------------------------------------------------- | ------------------------------------ |
| إدخال `purchase`   | المخزون        | ذمة المورد (حسابه بينعمل تلقائياً تحت ذمم الموردين أول مرة) | `inventory` + حساب المورد            |
| إدخال `opening`    | المخزون        | أرصدة افتتاحية                                              | `inventory` + `opening_balances`     |
| إدخال `adjustment` | المخزون        | فروقات المخزون                                              | `inventory` + `inventory_adjustment` |
| إخراج `issue`      | تكلفة المبيعات | المخزون                                                     | `cogs` + `inventory`                 |
| إخراج `waste`      | مصروف الهدر    | المخزون                                                     | `waste_expense` + `inventory`        |
| إخراج `adjustment` | فروقات المخزون | المخزون                                                     | `inventory_adjustment` + `inventory` |

- القيد: `entry_type: inventory` و`source_module: "INV"`، وما بينعكس من شاشة القيود. العكس بيصير من السند.
- إذا مفتاح مش مربوط بحساب، الترحيل بيفشل بـ`ACCOUNT_MAPPING_MISSING` والسند بيضل مسودة. **بالشجرة الجاهزة كله مربوط**. بالشجرة اليدوية لازم الأونر يربطهم من شاشة ربط الحسابات.

## 5.10 الأخطاء

| الكود                               | HTTP     | متى                                                                |
| ----------------------------------- | -------- | ------------------------------------------------------------------ |
| `VOUCHER_NOT_FOUND`                 | 404      | السند مش موجود أو برا فروع المستخدم                                |
| `VOUCHER_TYPE_NOT_FOUND`            | 404      | النوع مش موجود                                                     |
| `VOUCHER_TYPE_INACTIVE`             | 422      | النوع موقوف (إنشاء أو تعديل أو ترحيل)                              |
| `INVALID_BASE_EFFECT`               | 422      | الأثر مش مسموح لهالاتجاه                                           |
| `VOUCHER_TYPE_CODE_DUPLICATE`       | 409      | الكود مستخدم                                                       |
| `SYSTEM_VOUCHER_TYPE_LOCKED`        | 422      | محاولة تغيير أثر نوع افتراضي                                       |
| `VOUCHER_TYPE_IN_USE`               | 409      | محاولة تغيير أثر نوع انستخدم                                       |
| `NOTHING_TO_UPDATE`                 | 422      | PATCH فاضي                                                         |
| `INVALID_VOUCHER_STATUS`            | 409      | العملية مش مسموحة بهالحالة. بيرجع معه `status` و`allowed_statuses` |
| `VOUCHER_DIRECTION_MISMATCH`        | 422      | تغيير النوع لنوع باتجاه تاني                                       |
| `WAREHOUSE_NOT_FOUND`               | 404      | المستودع مش موجود                                                  |
| `SYSTEM_WAREHOUSE_LOCKED`           | 422      | مستودع نظامي                                                       |
| `SUPPLIER_REQUIRED`                 | 422      | سند شراء بدون مورد                                                 |
| `SUPPLIER_NOT_ALLOWED`              | 422      | مورد على نوع مش شراء                                               |
| `SUPPLIER_NOT_FOUND`                | 404      | المورد مش موجود                                                    |
| `INVALID_QTY`                       | 422      | كمية ≤ 0 · **مع `line_no`**                                        |
| `ITEM_NOT_FOUND_OR_INACTIVE`        | 422      | **مع `line_no`**                                                   |
| `LOCATION_NOT_IN_WAREHOUSE`         | 422      | الرف مش من المستودع · **مع `line_no`**                             |
| `BATCH_NOT_FOUND`                   | 422      | الدفعة مش لهالصنف · **مع `line_no`**                               |
| `LINE_FIELD_NOT_ALLOWED`            | 422      | حقل ممنوع حسب الجدول 5.4 · **مع `line_no`**                        |
| `BATCH_INFO_REQUIRED`               | 422      | دفعة ناقصة · **مع `line_no`**                                      |
| `UNIT_COST_REQUIRED`                | 422      | شراء/افتتاحي بدون تكلفة · **مع `line_no`**                         |
| `INSUFFICIENT_STOCK`                | 409      | الرصيد ما بيكفي (ترحيل إخراج أو عكس إدخال) · **مع `line_no`**      |
| `ACCOUNT_MAPPING_MISSING`           | نفس v1.2 | حساب مش مربوط · **مع `line_no`**                                   |
| أي خطأ من أخطاء الحركات (v1.1/v1.4) | —        | بيرجع بنفس الكود ومعه `line_no`                                    |

> **للفرونت:** لما يرجع `line_no`، علّمي السطر بالأحمر بالجدول واعرضي الرسالة جنبه.

## 5.11 الشاشات

1. **قائمة السندات**: تبويبين (إدخال / إخراج)، وفلاتر (الحالة، النوع، المستودع، التاريخ، بحث). أعمدة: الرقم، النوع، المستودع، المورد، المرجع، عدد الأسطر، التكلفة، الحالة، التاريخ.
2. **سند جديد / تعديل**:
   - dropdown النوع (من `GET /inventory/voucher-types?direction=...`).
   - المستودع (بدون النظامية).
   - المورد بيبين **بس** إذا `base_effect = purchase`.
   - رقم المرجع والملاحظات.
   - جدول أسطر. الأعمدة بتتغير حسب الأثر (الجدول 5.4): الدفعة وتاريخ الانتهاء والتكلفة بتبين للإدخال بس. بإدخال `adjustment` خلّي المستخدم يختار: دفعة موجودة أو دفعة جديدة.
   - أزرار: حفظ مسودة · ترحيل.
3. **عرض السند**: التفاصيل مع رابط القيد لكل سطر، والأزرار حسب الحالة (5.8)، و dialog بسبب للإلغاء والعكس.
4. **إدارة الأنواع** (للأونر): جدول بالأنواع مع إضافة، وتعديل الاسم والترتيب، وتفعيل/إيقاف. حقل الأثر مقفول للأنواع الافتراضية والمستخدمة.

---

# 6. ما تغيّر على المحاسبة

- حساب **"بضاعة بالطريق" (1104)** صار يتحرّك مع التحويلات. لازم يكون مربوط بـ`inventory_in_transit` (بالشجرة الجاهزة مربوط تلقائياً).
- قيود الجرد والتحويل كلها `entry_type: inventory` و`source_module: "INV"`، وما بتنعكس من شاشة القيود (نفس قاعدة v1.2).
- النقل بين رفّين **ما إله قيد**.
- سندات الإدخال والإخراج: قيد لكل سطر حسب الأثر (القسم 5.9). المفاتيح المستخدمة: `inventory`, `cogs`, `waste_expense`, `inventory_adjustment`, `opening_balances`، وحساب المورد.

---

# 7. مؤجّل (مش بهالنسخة)

| الشي                                                                   | ليش                                       |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| قيود Due-To / Due-From بين الفروع، وسعر التحويل الداخلي                | بدها قرار محاسبي                          |
| التصعيد الآلي للفروقات العالقة، والتحويلات الدورية، والاقتراحات الآلية | بدها Scheduler                            |
| تأخير 15 دقيقة لتنبيهات إعادة الطلب، وتحويل التنبيه لطلب شراء          | بدها Scheduler وموديول المشتريات          |
| حساب منفصل لكل نوع سند، واعتماد السند من شخص تاني                      | انتقرر نبدأ بالأثر الأساسي وبنفس المستخدم |
| المسح بالموبايل                                                        | بده أجهزة وباركود                         |
| الحجز بيمنع التحويلات التانية بس، **مش الصرف العادي**                  | الحجز الكامل مع أوامر الإنتاج             |
