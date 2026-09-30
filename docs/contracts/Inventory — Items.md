# Inventory — Items (الأصناف المخزنية) Contract

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**الإصدار:** v1.0
**التاريخ:** 2026-09-30
**ملاحظة:** هدول الـendpoints **موجودين وشغّالين من قبل** بالباك إند، بس ما كانوا موثّقين بملف لحالهم (كانوا مذكورين باختصار بـ§5.0 بـUOM Contract v1.1). هاد الملف بيكمّل Contract حركات المخزون (INV Stock Movements v1.1).

---

# 0. الترتيب الصحيح للشاشات (من الصفر لحد أول حركة)

```text
1. الوحدات                GET  /units-of-measure/units            (UOM Contract §4)
2. إنشاء صنف + وحدته الأساسية  POST /inventory/items                ← هاد الملف
3. وحدات بديلة للصنف (اختياري)  POST /units-of-measure/items/:itemId/units   (UOM Contract §7)
4. المستودعات              GET  /inventory/warehouses
5. أول حركة (استلام)        POST /inventory/movements              (INV Stock Movements Contract)
```

- **الوحدة الأساسية بتنحدد مع إنشاء الصنف** (`base_uom_id`) — ما في داعي أي خطوة ثانية.
- الباك إند بينشئ الصنف **و**رابط الوحدة الأساسية بـ`uom_item_units` مع بعض.
- تغيير الوحدة الأساسية لاحقاً: `PUT /units-of-measure/items/:itemId/base-unit` (UOM Contract §5) — وممنوع إذا الصنف عليه حركات مخزون (`409 BASE_UNIT_LOCKED_HAS_MOVEMENTS`).

---

# 1. الصلاحية

```text
inv.item.configure
Tenant
```

- نفس الصلاحية للإنشاء والعرض.
- معطاة للـOWNER افتراضياً.

---

# 2. إنشاء صنف

## POST `/inventory/items`

```http
POST /api/v1/inventory/items
Authorization: Bearer <access_token>
Content-Type: application/json
```

Body:

```json
{
  "sku": "OLIVE-OIL-001",
  "name": "Olive Oil",
  "base_uom_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
  "branch_id": null,
  "requires_batch_tracking": false,
  "costing_method": "weighted_average"
}
```

| الحقل                     | النوع   | إجباري | القواعد                                                                                         |
| ------------------------- | ------- | ------ | ----------------------------------------------------------------------------------------------- |
| `sku`                     | string  | نعم    | حتى 64 حرف. **فريد**. الباك إند بيحوّله لأحرف كبيرة ويشيل المسافات من الأطراف                   |
| `name`                    | string  | نعم    | حتى 200 حرف                                                                                     |
| `base_uom_id`             | UUID    | نعم    | **الوحدة الأساسية** — وحدة موجودة وفعّالة (`is_active = true`) من `GET /units-of-measure/units` |
| `branch_id`               | UUID    | لا     | فارغ = الصنف للمطعم كله. قيمة = صنف خاص بفرع                                                    |
| `requires_batch_tracking` | boolean | لا     | افتراضي `false`. خلّيه `false` حالياً (الدفعات قيد التطوير، §7)                                 |
| `costing_method`          | string  | لا     | `weighted_average` (افتراضي) أو `fifo`                                                          |

كيف تختاري الوحدة الأساسية: **أصغر وحدة بتنعدّ أو بتنوزن فيها المادة عادة** — مثلاً لتر للزيت، كغم للطحين، حبة للبيض. باقي الوحدات (صندوق، كرتونة، غرام…) بتنضاف كوحدات بديلة وبتتحوّل للأساسية تلقائياً بالحركات.

Response `201 Created`:

```json
{
  "id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "branch_id": null,
  "sku": "OLIVE-OIL-001",
  "name": "Olive Oil",
  "base_uom_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
  "requires_batch_tracking": false,
  "costing_method": "weighted_average",
  "moving_avg_cost": "0.0000",
  "reorder_level": null,
  "reorder_qty": null,
  "reorder_uom_id": null,
  "status": "active",
  "created_at": "2026-09-21T13:20:00.000Z",
  "updated_at": "2026-09-21T13:20:00.000Z"
}
```

Errors:

| HTTP | Code                 | المعنى           | نص مقترح                      |
| ---- | -------------------- | ---------------- | ----------------------------- |
| 400  | —                    | حقل ناقص أو غلط  | رسائل التحقق                  |
| 404  | `BRANCH_NOT_FOUND`   | الفرع مش موجود   |                               |
| 404  | `UNIT_NOT_FOUND`     | الوحدة مش موجودة |                               |
| 409  | `ITEM_SKU_DUPLICATE` | الـSKU مستعمل    | "رمز الصنف مستخدم مسبقاً"     |
| 422  | `UOM_INACTIVE`       | الوحدة موقوفة    | "لا يمكن استخدام وحدة موقوفة" |

---

# 3. قائمة الأصناف

## GET `/inventory/items`

```http
GET /api/v1/inventory/items
Authorization: Bearer <access_token>
```

Query params (كلهم اختياريين):

| Param       | النوع                  | الافتراضي | المعنى                                             |
| ----------- | ---------------------- | --------- | -------------------------------------------------- |
| `page`      | int ≥ 1                | `1`       | رقم الصفحة                                         |
| `limit`     | int 1–100              | `20`      | عدد العناصر بالصفحة                                |
| `search`    | string                 | —         | بحث جزئي بالـ**SKU أو الاسم** (ما بيفرق كبير/صغير) |
| `status`    | `active` \| `archived` | — (الكل)  | فلترة حسب الحالة                                   |
| `branch_id` | UUID                   | —         | الأصناف الخاصة بهاد الفرع                          |

أمثلة:

```http
GET /api/v1/inventory/items?page=1&limit=20
GET /api/v1/inventory/items?search=oil&status=active
```

Response `200 OK` — نفس شكل باقي القوائم بالنظام، مرتبة حسب الاسم:

```json
{
  "items": [
    {
      "id": "...",
      "sku": "OLIVE-OIL-001",
      "name": "Olive Oil",
      "base_uom_id": "...",
      "status": "active",
      "...": "نفس شكل §2"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

- **اقتراح:** بشاشة الأصناف خلّي الافتراضي `status=active`، وحطّي تبويب/فلتر "المؤرشفة".
- بقوائم الاختيار بشاشات الحركات (اختيار صنف): استعملي `status=active` + `search` مع البحث أثناء الكتابة، لأنه الصنف المؤرشف ما بتنعمله حركات.

Errors: `400` إذا قيمة param غلط (مثلاً `limit=500` أو `status=deleted`).

---

# 4. صنف واحد

## GET `/inventory/items/:id`

Response `200 OK`: نفس شكل §2.

| HTTP | Code             | المعنى         |
| ---- | ---------------- | -------------- |
| 400  | —                | الـid مش UUID  |
| 404  | `ITEM_NOT_FOUND` | الصنف مش موجود |

---

# 5. تعديل صنف / أرشفة

## PATCH `/inventory/items/:id`

```http
PATCH /api/v1/inventory/items/ITEM_UUID
Authorization: Bearer <access_token>
Content-Type: application/json
```

الصلاحية: `inv.item.configure` (Tenant).

Body — ابعتي **بس الحقول اللي تغيرت** (واحد على الأقل):

```json
{
  "name": "Extra Virgin Olive Oil",
  "sku": "OLIVE-OIL-EV-001"
}
```

| الحقل    | النوع                  | القواعد                               |
| -------- | ---------------------- | ------------------------------------- |
| `sku`    | string                 | حتى 64 حرف، فريد. بيتحوّل لأحرف كبيرة |
| `name`   | string                 | حتى 200 حرف                           |
| `status` | `active` \| `archived` | أرشفة أو إرجاع للتفعيل                |

**أرشفة صنف:**

```json
{ "status": "archived" }
```

**إرجاعه:**

```json
{ "status": "active" }
```

Response `200 OK`: الصنف بعد التعديل (نفس شكل §2).

ما بيتعدّل من هون:

| الحقل                     | ليش                                      | وين                                                      |
| ------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| `base_uom_id`             | إله endpoint خاص                         | `PUT /units-of-measure/items/:itemId/base-unit` (UOM §5) |
| `costing_method`          | تغييره بعد وجود مخزون بيخرب حساب التكلفة | —                                                        |
| `requires_batch_tracking` | مرتبط بالدفعات (قيد التطوير)             | —                                                        |
| `branch_id`               | الصنف ما بينقل بين الفروع                | —                                                        |

إذا انبعت أي حقل منهم بالـbody → `400`.

Errors:

| HTTP | Code                 | المعنى                                   | نص مقترح                                                         |
| ---- | -------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| 400  | —                    | حقل غلط أو حقل مش مسموح                  | رسائل التحقق                                                     |
| 400  | `NOTHING_TO_UPDATE`  | ما في ولا تغيير (body فاضي أو نفس القيم) | "لا توجد تغييرات للحفظ"                                          |
| 404  | `ITEM_NOT_FOUND`     | الصنف مش موجود                           |                                                                  |
| 409  | `ITEM_SKU_DUPLICATE` | الـSKU الجديد مستعمل                     | "رمز الصنف مستخدم مسبقاً"                                        |
| 409  | `ITEM_HAS_STOCK`     | محاولة أرشفة صنف إله رصيد                | "لا يمكن أرشفة صنف لديه رصيد في المخزون (الرصيد: {qty_on_hand})" |

مثال `ITEM_HAS_STOCK`:

```json
{
  "statusCode": 409,
  "code": "ITEM_HAS_STOCK",
  "message": "Item cannot be archived while it still has stock on hand.",
  "qty_on_hand": "12.5000"
}
```

`qty_on_hand` هو مجموع الرصيد بكل المستودعات بالوحدة الأساسية.

**شو بيصير للصنف المؤرشف:**

- ما بيطلع بقائمة `status=active`.
- ما بتنعمله حركات مخزون جديدة (`POST /inventory/movements` بترجع `ITEM_NOT_FOUND_OR_INACTIVE`).
- حركاته القديمة ورصيده بيضلّوا ظاهرين عادي (تاريخ).
- بتقدري ترجّعيه `active` بأي وقت.

---

# 6. شاشة الصنف المقترحة

```text
Inventory
└── Items                               GET  /inventory/items?status=active&search=...
     ├── صنف جديد                        POST /inventory/items   (الاسم + SKU + الوحدة الأساسية)
     └── Item Details                    GET  /inventory/items/:id
          ├── تعديل (الاسم / SKU)         PATCH /inventory/items/:id
          ├── أرشفة / إلغاء الأرشفة       PATCH /inventory/items/:id  { status }
          ├── الوحدات                    GET  /units-of-measure/items/:itemId/units        (UOM §6)
          │    ├── إضافة وحدة بديلة       POST /units-of-measure/items/:itemId/units        (UOM §7)
          │    └── تغيير الوحدة الأساسية  PUT  /units-of-measure/items/:itemId/base-unit    (UOM §5)
          ├── الكثافة                    GET/PUT /units-of-measure/items/:itemId/density   (UOM §14)
          ├── الرصيد                     GET  /inventory/items/:id/balance                 (INV Movements §6)
          └── الحركات                    GET  /inventory/movements?item_id=:id              (INV Movements §5)
```

بنموذج "صنف جديد": قائمة الوحدة الأساسية من `GET /units-of-measure/units?is_active=true`.

---

| الزر                     | الصلاحية             |
| ------------------------ | -------------------- |
| صنف جديد / تعديل / أرشفة | `inv.item.configure` |

---

# 7. قيد التطوير (رح توصلك بإضافة على هاد الملف)

```text
حقول إعادة الطلب (reorder_*)   FR-INV-009
الدفعات وتاريخ الصلاحية        FR-INV-003 (requires_batch_tracking)
```

هدول **مش ناقصين بالغلط**. الباك إند شغّال على إكمال قسم المخزون كامل، وكل إشي منهم رح يوصلك بملف إضافة (Addendum) لما يخلص. الموجود بهاد الملف ثابت وما رح يتغيّر شكله، فبتقدري تبني عليه من هلأ.
