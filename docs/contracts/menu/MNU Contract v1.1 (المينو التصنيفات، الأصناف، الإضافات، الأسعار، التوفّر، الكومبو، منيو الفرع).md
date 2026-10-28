# MNU — Contract v1.1 (المينو: التصنيفات، الأصناف، الإضافات، الأسعار، التوفّر، الكومبو، منيو الفرع)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**التاريخ:** 2026-10-11 (v1.1: الصورة صارت رابط مباشر `image_url`)
**النطاق:** المينو A-1 + A-2 + A-3. الوصفات (RCP) **مش ضمن هالعقد**؛ بتستنى مراجعة التيم ليدر.

> كل الـendpoints بهالملف **انعملها تست** على السيرفر.
> نفس قواعد العقود السابقة:
>
> - `Authorization: Bearer <token>`.
> - الأرقام المالية `string` بـ4 منازل (`"3.5000"`)، وبتنبعت بالـbody كـ`number`.
> - الخطأ `{ code, message, ...تفاصيل }`.
> - `PATCH` و`DELETE` لازم معهم هيدر `Idempotency-Key` (UUID جديد لكل طلب).
> - أخطاء الـvalidation (نوع/طول/حقل ناقص) بترجع `400` بشكل NestJS: `{ message: string[], error, statusCode }`.

### قرارات عامة

- **اسم واحد** `name` لكل إشي (تصنيف، صنف، إضافة، كومبو). الترجمة للـ8 لغات بالفرونت.
- **التعديل مباشر**: أي تعديل بيطلع عالمينو فوراً، ما في نسخ (versions) ولا موافقات.
- **مركزي**: المينو بيديره الأونر. مدير الفرع بس بيطفي خيارات إضافات لفرعه، بيعدّل سعر فرعه، وبيوقف أصناف (86).
- **الضريبة** (tax groups) للأونر والمحاسب.
- `branch_id = null` يعني **كل المطعم**. إذا فيه قيمة، بيكون للفرع هاد بس.

---

# 1. الصلاحيات

| الصلاحية                                                    | OWNER |  BRANCH_MANAGER  | SHIFT_SUPERVISOR | KITCHEN | ACCOUNTANT | CASHIER / WAITER / AUDITOR |
| ----------------------------------------------------------- | :---: | :--------------: | :--------------: | :-----: | :--------: | :------------------------: |
| `mnu.item.view` (قراءة كل المينو + منيو الفرع)              |  ✅   |        ✅        |        ✅        |   ✅    |     ✅     |             ✅             |
| `mnu.category.create` / `mnu.category.update`               |  ✅   |                  |                  |         |            |                            |
| `mnu.item.create` / `mnu.item.update` (صورة، باركود، ترتيب) |  ✅   |                  |                  |         |            |                            |
| `mnu.modifier.create` / `mnu.modifier.update`               |  ✅   |                  |                  |         |            |                            |
| `mnu.item_modifier.configure` (ربط الإضافات بالصنف)         |  ✅   |                  |                  |         |            |                            |
| `mnu.item_modifier.override_branch` (إطفاء خيار بفرع)       |  ✅   |        ✅        |                  |         |            |                            |
| `mnu.price.configure` (أسعار القنوات + سعر الفرع)           |  ✅   | ✅ (سعر فرعه بس) |                  |         |            |                            |
| `mnu.item.configure_availability` (أيام وساعات البيع)       |  ✅   |                  |                  |         |            |                            |
| `mnu.item.suspend` (86 / رجوع للبيع)                        |  ✅   |        ✅        |        ✅        |   ✅    |            |                            |
| `mnu.item.configure_tax` (ضريبة الصنف لكل قناة)             |  ✅   |                  |                  |         |     ✅     |                            |
| `mnu.combo.create` / `mnu.combo.update`                     |  ✅   |                  |                  |         |            |                            |

- الصلاحيات اللي على مستوى المطعم (`tenant`) بتحتاج تعيين على مستوى المطعم مش فرع.
- الصلاحيات اللي على فرع (سعر الفرع، 86، إطفاء خيار، منيو الفرع) بتتحقق إنه الفرع ضمن نطاق المستخدم. إذا الفرع برا النطاق، بترجع `403`.

---

# 2. الـEnums

| الاسم                                   | القيم                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| حالة الصنف / الكومبو `ItemStatus`       | `draft`, `active`, `inactive`, `archived`                                                                   |
| حالة التصنيف / مجموعة الإضافات / الخيار | `active`, `inactive`                                                                                        |
| قنوات البيع `SalesChannel`              | `dine_in`, `takeaway`, `delivery`, `drive_thru`, `kiosk`, `qr_order`                                        |
| مصدر السعر `PriceSource`                | `branch_override`, `channel`, `base`, `open_price`                                                          |
| نوع الباركود                            | `ean13`, `ean8`, `upc`, `code128`, `qr`, `other` (الافتراضي `other`)                                        |
| سبب عدم التوفّر                         | `item_not_active`, `other_branch`, `suspended`, `outside_schedule`, `modifier_unavailable` (بمنيو الفرع بس) |
| يوم الأسبوع `day_of_week`               | `0` = الأحد … `6` = السبت                                                                                   |

- `draft`: صنف لسا بيتجهّز، ما بيطلع بالمنيو.
- `inactive`: موقوف مؤقتاً.
- `archived`: محذوف منطقياً، وبيختفي من القوائم الافتراضية.

---

# 3. التصنيفات (Categories)

حد أقصى **3 مستويات**. التصنيف الابن لازم يكون بنفس فرع الأب، إذا الأب خاص بفرع.

### `GET /menu/categories?branch_id&include_inactive=true|false`

بترجع **شجرة**:

```json
[
  {
    "id": "uuid",
    "branch_id": null,
    "parent_category_id": null,
    "name": "مقبلات",
    "level": 1,
    "sort_order": 0,
    "status": "active",
    "item_count": 3,
    "children": [{ "...": "نفس الشكل", "level": 2, "children": [] }],
    "created_by": "uuid",
    "updated_by": null,
    "created_at": "...",
    "updated_at": null
  }
]
```

- `item_count` = عدد الأصناف غير المؤرشفة.

### `POST /menu/categories`

```json
{
  "name": "سلطات",
  "parent_category_id": "uuid?",
  "branch_id": "uuid?",
  "sort_order": 0
}
```

بترجع التصنيف (`201`).

### `GET /menu/categories/:id`

### `PATCH /menu/categories/:id`

```json
{ "name": "...", "sort_order": 2, "status": "inactive" }
```

### `PATCH /menu/categories/reorder` (سحب وإفلات بطلب واحد)

```json
{
  "items": [
    { "id": "uuid", "sort_order": 0 },
    { "id": "uuid", "sort_order": 1 }
  ]
}
```

بترجع `{ "updated": 2 }`. الحد الأقصى 500 عنصر.

### `DELETE /menu/categories/:id`

بترجع `204`. بتنحذف **بس إذا فاضية**. غير هيك: `409 CATEGORY_IN_USE { children, items }`، والحل تعطيلها (`status: inactive`).

| الخطأ                             | متى                            |
| --------------------------------- | ------------------------------ |
| `404 CATEGORY_NOT_FOUND`          | التصنيف أو الأب مش موجود       |
| `404 BRANCH_NOT_FOUND`            |                                |
| `422 PARENT_CATEGORY_INACTIVE`    | الأب معطّل                     |
| `422 MAX_CATEGORY_DEPTH_EXCEEDED` | أكثر من 3 مستويات              |
| `422 CATEGORY_BRANCH_MISMATCH`    | فرع الابن غير فرع الأب         |
| `409 CATEGORY_IN_USE`             | حذف تصنيف فيه أصناف أو تصنيفات |
| `422 NOTHING_TO_UPDATE`           | PATCH فاضي                     |

---

# 4. الأصناف (Items)

### `GET /menu/items?category_id&branch_id&status&search&page&limit`

- `limit` افتراضي 50 وأقصى 200.
- `search` بيدوّر بالاسم والـSKU.
- بدون `status` بترجع كل الأصناف ما عدا المؤرشفة.

```json
{
  "items": [
    {
      "id": "uuid",
      "branch_id": null,
      "category_id": "uuid",
      "category_name": "وجبات رئيسية",
      "name": "برغر كلاسيك",
      "description": null,
      "sku": "BRG-001",
      "base_price": "3.5000",
      "is_open_price": false,
      "min_amount": null,
      "max_amount": null,
      "default_tax_group_code": "STANDARD_16",
      "status": "active",
      "sort_order": 5,
      "is_featured": true,
      "badge_label": "الأكثر مبيعاً",
      "has_image": false,
      "image_url": null,
      "archived_at": null,
      "created_by": "uuid",
      "updated_by": "uuid",
      "created_at": "...",
      "updated_at": "..."
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 50
}
```

### `GET /menu/items/:id` — تفاصيل `MenuItemDetail`

نفس شكل عنصر القائمة، ومعه:

```json
{
  "barcodes": [
    {
      "id": "uuid",
      "item_id": "uuid",
      "barcode": "6251234567890",
      "barcode_type": "ean13",
      "is_primary": true,
      "created_at": "..."
    }
  ],
  "modifier_groups": [
    {
      "link_id": "uuid",
      "display_order": 0,
      "id": "uuid",
      "name": "حجم المشروب",
      "min_select": 1,
      "max_select": 1,
      "is_required": true,
      "status": "active",
      "options": [
        {
          "id": "uuid",
          "modifier_group_id": "uuid",
          "name": "كبير",
          "price_delta": "0.5000",
          "sort_order": 2,
          "status": "active",
          "branch_overrides": [
            {
              "id": "uuid",
              "branch_id": "uuid",
              "reason": "خلص",
              "expires_at": null,
              "created_by": "uuid",
              "created_at": "..."
            }
          ]
        }
      ]
    }
  ],
  "warnings": []
}
```

### `GET /menu/items/lookup?barcode=...`

بترجع نفس `MenuItemDetail`. إذا الباركود مش موجود: `404 BARCODE_NOT_FOUND`.

### `POST /menu/items`

```json
{
  "name": "برغر كلاسيك",
  "description": "...",
  "category_id": "uuid",
  "branch_id": "uuid?",
  "sku": "BRG-001",
  "base_price": 3.5,
  "is_open_price": false,
  "min_amount": null,
  "max_amount": null,
  "default_tax_group_code": "STANDARD_16",
  "status": "draft",
  "sort_order": 0,
  "is_featured": false,
  "badge_label": "جديد"
}
```

- **السعر الثابت**: `base_price > 0`.
- **السعر المفتوح** (`is_open_price: true`): لازم `min_amount ≤ max_amount`، وكلهم أكبر من صفر. `base_price` بتصير `0` تلقائياً، والكاشير بيدخل السعر وقت البيع ضمن المدى.
- `sku` بتقبل حروف وأرقام و `. _ - /`، لحد 60 حرف، وما بتتكرر (بغض النظر عن حالة الأحرف).
- الحالة الافتراضية `draft`. ما بتقدري تفعّلي صنف إذا تصنيفه معطّل.
- إذا الصنف فعّال وفي صنف تاني بنفس التصنيف اسمه قريب، بتطلع بالرد `warnings: ["SIMILAR_NAME_EXISTS"]`. هاد **تنبيه بس** والحفظ بيصير عادي.

### `PATCH /menu/items/:id`

نفس الحقول، وكلها اختيارية. بتقدري تبعتي `null` لـ`description` و`sku` و`default_tax_group_code` و`badge_label` عشان تمسحيهم.

- للأرشفة: `{ "status": "archived" }`.

### `PATCH /menu/items/reorder`

نفس شكل reorder تبع التصنيفات.

### الصورة

| Endpoint                       | ملاحظة                                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `POST /menu/items/:id/image`   | `multipart/form-data`، الحقل اسمه `file`. الأنواع المسموحة png / jpeg / webp، والحجم لحد **5MB**. بترجع `200` مع `MenuItemDetail` |
| `DELETE /menu/items/:id/image` | بترجع `MenuItemDetail`                                                                                                            |

- كل صنف بيرجع معه **`image_url`**، مثلاً `"/uploads/menu/items/2dec0afe-....jpg"`، أو `null` إذا ما إله صورة. هاد بالقائمة والتفاصيل ومنيو الفرع.
- 💡 الرابط نسبي، فحطي قبله عنوان السيرفر نفسه اللي بتستعمليه للـAPI (بدون `/api/v1`): `<img src={API_HOST + item.image_url}>`. **بدون توكن.**
- لما تتغير الصورة بيتغير الرابط، والقديمة بتنحذف.
- ⚠️ **محذوف بـv1.1:** `GET /menu/items/:id/image`.
- `has_image` لسا موجود.
- ⚠️ **معروف**: صورة أكبر من 5MB بترجع `413 File too large` من السيرفر بدل `422 IMAGE_TOO_LARGE`. تعاملي مع الاثنين كنفس الخطأ، والأحسن تفحصي الحجم بالفرونت قبل الرفع.

### الباركود

- `POST /menu/items/:id/barcodes` مع الـbody `{ "barcode": "6251234567890", "barcode_type": "ean13", "is_primary": true }`. بترجع `MenuItemDetail`.
- `DELETE /menu/items/:id/barcodes/:barcodeId`.
- الباركود: 3–60 حرف أو رقم أو `-` أو `.`، وما بيتكرر على مستوى المطعم (`409 DUPLICATE_BARCODE`).

| الخطأ                                                               | متى                                                    |
| ------------------------------------------------------------------- | ------------------------------------------------------ |
| `404 ITEM_NOT_FOUND` / `CATEGORY_NOT_FOUND` / `BRANCH_NOT_FOUND`    |                                                        |
| `422 CATEGORY_INACTIVE`                                             | تفعيل صنف وتصنيفه معطّل                                |
| `422 CATEGORY_BRANCH_MISMATCH`                                      | صنف لفرع بتصنيف خاص بفرع تاني                          |
| `422 INVALID_PRICE`                                                 | سعر ثابت ≤ 0                                           |
| `422 OPEN_PRICE_LIMITS_REQUIRED` / `INVALID_PRICE_RANGE`            | السعر المفتوح بدون حدود، أو الحد الأدنى أكبر من الأعلى |
| `409 DUPLICATE_SKU` / `DUPLICATE_BARCODE`                           |                                                        |
| `422 IMAGE_REQUIRED` / `IMAGE_TYPE_NOT_ALLOWED` / `IMAGE_TOO_LARGE` |                                                        |
| `404 IMAGE_NOT_FOUND` / `BARCODE_NOT_FOUND`                         |                                                        |

---

# 5. الإضافات (Modifiers)

### `GET /menu/modifier-groups?include_inactive=true|false`

بترجع `ModifierGroupView[]`، وهو نفس شكل `modifier_groups` بتفاصيل الصنف بس بدون `link_id` و`display_order`.

### `POST /menu/modifier-groups`

```json
{
  "name": "حجم المشروب",
  "min_select": 1,
  "max_select": 1,
  "is_required": true,
  "options": [
    { "name": "صغير", "price_delta": 0, "sort_order": 0 },
    { "name": "كبير", "price_delta": 0.5, "sort_order": 1 }
  ]
}
```

- القاعدة: `0 ≤ min_select ≤ max_select`. والمجموعة الإجبارية (`is_required`) لازم `min_select ≥ 1`. غير هيك: `422 INVALID_SELECTION_RANGE`.
- `price_delta` بتكون موجبة أو سالبة أو صفر.

### `GET /menu/modifier-groups/:id` و `PATCH /menu/modifier-groups/:id`

```json
{
  "name": "...",
  "min_select": 0,
  "max_select": 3,
  "is_required": false,
  "status": "inactive"
}
```

### الخيارات

- `POST /menu/modifier-groups/:id/options` مع `{ "name": "وسط", "price_delta": 0.25, "sort_order": 1 }`.
- `PATCH /menu/modifier-options/:id` مع `{ "name", "price_delta", "sort_order", "status" }`.
- **الخيارات ما بتنحذف**، بتتعطّل (`status: inactive`). كل الردود بترجع المجموعة كاملة.

### إطفاء خيار بفرع (مدير الفرع)

- `POST /menu/modifier-options/:id/branch-overrides` مع `{ "branch_id": "uuid", "reason": "خلص", "expires_at": "2026-10-08T00:00:00Z?" }`.
- `DELETE /menu/modifier-options/:id/branch-overrides/:branchId` بيرجّع الخيار.
- `expires_at` اختياري. بعد ما يخلص الوقت بيرجع الخيار لحاله، ولازم يكون بالمستقبل (`422 INVALID_EXPIRY`).

### ربط مجموعة بصنف (الردود `MenuItemDetail`)

| Endpoint                                          | Body                                                  |
| ------------------------------------------------- | ----------------------------------------------------- |
| `POST /menu/items/:id/modifier-groups`            | `{ "modifier_group_id": "uuid", "display_order": 0 }` |
| `PATCH /menu/items/:id/modifier-groups/:groupId`  | `{ "display_order": 1 }`                              |
| `DELETE /menu/items/:id/modifier-groups/:groupId` | —                                                     |

| الخطأ                                                                                                  | متى                              |
| ------------------------------------------------------------------------------------------------------ | -------------------------------- |
| `404 MODIFIER_GROUP_NOT_FOUND` / `MODIFIER_OPTION_NOT_FOUND` / `LINK_NOT_FOUND` / `OVERRIDE_NOT_FOUND` |                                  |
| `422 MODIFIER_GROUP_INACTIVE` / `MODIFIER_GROUP_EMPTY`                                                 | ربط مجموعة معطّلة أو بدون خيارات |
| `409 DUPLICATE_LINK`                                                                                   | المجموعة مربوطة أصلاً            |
| `422 INVALID_SELECTION_RANGE` / `INVALID_EXPIRY`                                                       |                                  |

---

# 6. الأسعار

**أولوية السعر:** سعر الفرع × القناة ← سعر القناة ← السعر الأساسي (`base_price`). العروض بتيجي لاحقاً مع موديول PRM.
**الصنف بسعر مفتوح** ما إله أسعار قنوات ولا فروع (`422 OPEN_PRICE_ITEM`).

### `GET /menu/items/:id/prices`

```json
{
  "item_id": "uuid",
  "is_open_price": false,
  "base_price": "3.5000",
  "channels": [
    { "channel": "dine_in", "price": null, "effective_price": "3.5000" },
    { "channel": "delivery", "price": "4.0000", "effective_price": "4.0000" }
  ],
  "branch_overrides": [
    {
      "item_id": "uuid",
      "branch_id": "uuid",
      "branch_name": "الفرع الرئيسي",
      "channel": "delivery",
      "price": "4.2500",
      "updated_at": "..."
    }
  ]
}
```

| Endpoint                                                  | Body                                       | الصلاحية               |
| --------------------------------------------------------- | ------------------------------------------ | ---------------------- |
| `PUT /menu/items/:id/prices/:channel`                     | `{ "price": 4 }`                           | مستوى المطعم           |
| `DELETE /menu/items/:id/prices/:channel`                  | —                                          | مستوى المطعم           |
| `PUT /menu/items/:id/branch-prices/:branchId`             | `{ "channel": "delivery", "price": 4.25 }` | فرع (مدير الفرع لفرعه) |
| `DELETE /menu/items/:id/branch-prices/:branchId/:channel` | —                                          | فرع                    |

كلهم بيرجعوا `ItemPrices` محدّثة. `PUT` بيستبدل القيمة الموجودة.

### `GET /menu/items/:id/effective-price?branch_id&channel`

```json
{
  "item_id": "uuid",
  "branch_id": "uuid",
  "channel": "delivery",
  "is_open_price": false,
  "price": "4.0000",
  "min_amount": null,
  "max_amount": null,
  "source": "channel"
}
```

- للصنف بسعر مفتوح: `price = null`، ومعه `min_amount` و`max_amount`، و`source = "open_price"`.

| الخطأ                    | متى                           |
| ------------------------ | ----------------------------- |
| `422 INVALID_CHANNEL`    | قناة مش من القائمة (بالـpath) |
| `404 PRICE_NOT_FOUND`    | حذف سعر مش موجود              |
| `422 OPEN_PRICE_ITEM`    |                               |
| `422 ITEM_NOT_IN_BRANCH` | صنف خاص بفرع تاني             |

---

# 7. الضريبة لكل قناة (الأونر + المحاسب)

**الضريبة الفعلية للقناة** = ضريبة القناة إذا محددة، وإذا لا بتكون `default_tax_group_code` تبع الصنف.

### `GET /menu/items/:id/tax-groups`

```json
{
  "item_id": "uuid",
  "default_tax_group_code": "STANDARD_16",
  "channels": [
    {
      "channel": "dine_in",
      "tax_group_code": "SERVICE_INCLUDED_18",
      "effective_tax_group_code": "SERVICE_INCLUDED_18"
    },
    {
      "channel": "takeaway",
      "tax_group_code": null,
      "effective_tax_group_code": "STANDARD_16"
    }
  ]
}
```

- `PUT /menu/items/:id/tax-groups/:channel` مع `{ "tax_group_code": "SERVICE_INCLUDED_18" }`.
- `DELETE /menu/items/:id/tax-groups/:channel`. إذا ما في ضريبة للقناة: `404 TAX_GROUP_NOT_FOUND`.
- 💡 الكود حالياً **نص حر** (لحد 40 حرف). جدول الضرائب نفسه بيجي مع الفوترة والمحاسبة، فاعرضيه كحقل نص أو قائمة ثابتة مؤقتاً.

---

# 8. التوفّر و 86

### جدول البيع — أيام وساعات (الوقت بتوقيت الفرع)

`GET /menu/items/:id/availability-schedule` بترجع `{ "item_id", "windows": [...] }`.

`PUT /menu/items/:id/availability-schedule` بتستبدل الجدول كامل:

```json
{
  "windows": [
    { "day_of_week": 5, "start_time": "11:00", "end_time": "16:00" },
    {
      "day_of_week": 4,
      "start_time": "22:00",
      "end_time": "02:00",
      "crosses_midnight": true
    }
  ]
}
```

- `windows: []` يعني الصنف **متوفر كل الوقت**.
- الوقت بصيغة `HH:MM`.
- `crosses_midnight` معناها الفترة بتمتد لليوم اللي بعده لحد `end_time`.
- إذا الأوقات غلط: `422 INVALID_TIME_WINDOW`.

### `GET /menu/items/:id/availability?branch_id`

```json
{
  "item_id": "uuid",
  "branch_id": "uuid",
  "available": false,
  "reason": "suspended",
  "local_time": "16:14",
  "local_day_of_week": 3,
  "suspension": {
    "id": "uuid",
    "reason": "خلص",
    "started_at": "...",
    "auto_reset_at": null,
    "...": "..."
  },
  "today_windows": [
    { "start_time": "11:00", "end_time": "16:00", "crosses_midnight": false }
  ]
}
```

### 86 (إيقاف صنف بفرع)

| Endpoint                                                   | Body / Query                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `POST /menu/items/:id/86`                                  | `{ "branch_id": "uuid", "reason": "خلص", "auto_reset_at": "ISO?" }` بترجع `201 Suspension` |
| `POST /menu/items/:id/86/:recordId/reset`                  | بترجع `200 Suspension`، والصنف بيرجع للبيع                                                 |
| `GET /menu/86?branch_id&item_id&include_ended=true\|false` | `SuspensionView[]`، وكل واحدة معها `item_name` و`branch_name`                              |

- `auto_reset_at` (اختياري) بيرجّع الصنف للبيع لحاله بالوقت المحدد، وبتصير قيمة `end_reason` هي `auto`.
- الصنف بيكون إله إيقاف مفتوح واحد بس بكل فرع.

| الخطأ                    | متى                       |
| ------------------------ | ------------------------- |
| `422 INVALID_AUTO_RESET` | الوقت مش بالمستقبل        |
| `422 ITEM_NOT_IN_BRANCH` |                           |
| `404 RECORD_NOT_FOUND`   |                           |
| `409 ITEM_ALREADY_86D`   | الصنف موقوف أصلاً بهالفرع |
| `409 ALREADY_ENDED`      | الإيقاف خالص قبل          |

---

# 9. الكومبو (Combos) — جديد A-3

الكومبو إله سعر أساسي، وفيه **خانات** (slots). كل خانة فيها أصناف يختار الزبون منها، بين `min_select` و`max_select`. كل صنف بالخانة إله فرق سعر `price_delta` (موجب أو سالب أو صفر).

**سعر الكومبو بالبيع** = `base_price` + مجموع `price_delta` للأصناف المختارة.

### `ComboDetail`

```json
{
  "id": "uuid",
  "branch_id": null,
  "category_id": "uuid",
  "name": "وجبة برغر",
  "description": null,
  "base_price": "5.5000",
  "default_tax_group_code": "STANDARD_16",
  "status": "active",
  "sort_order": 0,
  "is_featured": true,
  "badge_label": "توفير",
  "archived_at": null,
  "created_by": "uuid",
  "updated_by": "uuid",
  "created_at": "...",
  "updated_at": "...",
  "slots": [
    {
      "id": "uuid",
      "combo_id": "uuid",
      "name": "الطبق الرئيسي",
      "min_select": 1,
      "max_select": 1,
      "sort_order": 0,
      "items": [
        {
          "id": "uuid",
          "combo_slot_id": "uuid",
          "item_id": "uuid",
          "item_name": "برغر كلاسيك",
          "item_status": "active",
          "price_delta": "0.0000",
          "sort_order": 0
        },
        {
          "id": "uuid",
          "combo_slot_id": "uuid",
          "item_id": "uuid",
          "item_name": "طبق اليوم",
          "item_status": "active",
          "price_delta": "1.0000",
          "sort_order": 1
        }
      ]
    }
  ]
}
```

### `GET /menu/combos?status&branch_id`

بترجع `ComboDetail[]`. بدون `status` بترجع الكل ما عدا المؤرشف. مع `branch_id` بترجع كومبوهات المطعم كله وكومبوهات هالفرع.

### `GET /menu/combos/:id`

### `POST /menu/combos` (الأونر)

```json
{
  "name": "وجبة برغر",
  "base_price": 5.5,
  "description": "...",
  "category_id": "uuid?",
  "branch_id": "uuid?",
  "default_tax_group_code": "STANDARD_16",
  "status": "draft",
  "sort_order": 0,
  "is_featured": true,
  "badge_label": "توفير",
  "slots": [
    {
      "name": "الطبق الرئيسي",
      "min_select": 1,
      "max_select": 1,
      "sort_order": 0,
      "items": [{ "item_id": "uuid" }, { "item_id": "uuid", "price_delta": 1 }]
    },
    {
      "name": "المشروب",
      "min_select": 1,
      "max_select": 1,
      "items": [{ "item_id": "uuid" }]
    }
  ]
}
```

- `base_price > 0`.
- الحالة الافتراضية `draft`.
- الخانة: `min_select` افتراضي 1 ولازم `≥ 0`، و`max_select` افتراضي 1 ولازم `≥ 1`، و`min ≤ max`.
- الخانة اللي `min_select = 0` اختيارية (مثلاً إضافة جانبية).
- إذا الكومبو بتصنيف خاص بفرع، الكومبو لازم يكون بنفس الفرع.
- بتقدري تعملي الكومبو `draft` وتكمّلي الخانات بعدين.

**شروط التفعيل** (`status: active`). بتنفحص عند الإنشاء والتعديل، وبعد أي تغيير بالخانات لما الكومبو فعّال:

1. لازم يكون في خانة وحدة على الأقل، غير هيك `422 COMBO_WITHOUT_SLOTS`.
2. كل خانة لازم فيها أصناف **فعّالة** بعدد `max(min_select, 1)` على الأقل، غير هيك `422 EMPTY_COMBO_SLOT`:

```json
{
  "code": "EMPTY_COMBO_SLOT",
  "slot_id": "uuid",
  "slot_name": "المشروب",
  "active_items": 0,
  "min_select": 1
}
```

3. الأصناف لازم تكون من نفس فرع الكومبو أو للمطعم كله، غير هيك `422 ITEM_NOT_IN_BRANCH`.

### `PATCH /menu/combos/:id`

```json
{ "name", "description", "base_price", "category_id", "default_tax_group_code", "status", "sort_order", "is_featured", "badge_label" }
```

كلهم اختياريين. بتقدري تبعتي `null` لـ`description` و`category_id` و`default_tax_group_code` و`badge_label`. الأرشفة: `{ "status": "archived" }`.

### الخانات (الردود كلها `ComboDetail` كامل)

| Endpoint                                              | Body                                                                                                                                    |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /menu/combos/:id/slots`                         | `{ "name": "إضافة جانبية", "min_select": 0, "max_select": 2, "sort_order": 2, "items": [ { "item_id": "uuid", "price_delta": 0.5 } ] }` |
| `PATCH /menu/combos/:id/slots/:slotId`                | `{ "name", "min_select", "max_select", "sort_order" }`                                                                                  |
| `DELETE /menu/combos/:id/slots/:slotId`               | —                                                                                                                                       |
| `POST /menu/combos/:id/slots/:slotId/items`           | `{ "item_id": "uuid", "price_delta": 0, "sort_order": 0 }`                                                                              |
| `DELETE /menu/combos/:id/slots/:slotId/items/:itemId` | — (`itemId` = id الصنف نفسه)                                                                                                            |

- على كومبو فعّال، أي تعديل بيكسر شروط التفعيل بينرفض وما بيتغير إشي. مثلاً حذف آخر مشروب بيرجع `EMPTY_COMBO_SLOT`.

| الخطأ                                                                                   | متى                           |
| --------------------------------------------------------------------------------------- | ----------------------------- |
| `404 COMBO_NOT_FOUND` / `SLOT_NOT_FOUND` / `SLOT_ITEM_NOT_FOUND` / `CATEGORY_NOT_FOUND` |                               |
| `422 COMBO_WITHOUT_SLOTS` / `EMPTY_COMBO_SLOT`                                          | شروط التفعيل                  |
| `422 DUPLICATE_SLOT_ITEM`                                                               | نفس الصنف مرتين بنفس الخانة   |
| `422 INVALID_SLOT_ITEM`                                                                 | صنف مش موجود أو مؤرشف         |
| `422 ITEM_NOT_IN_BRANCH` / `CATEGORY_BRANCH_MISMATCH`                                   |                               |
| `422 INVALID_SELECTION_RANGE`                                                           | `min_select > max_select`     |
| `400`                                                                                   | `base_price ≤ 0` (validation) |

---

# 10. منيو الفرع (للكاشير، الكشك، QR، الدليفري) — جديد A-3

### `GET /menu/branch-menu?branch_id=uuid&channel=delivery&include_unavailable=false`

- **الطلب الوحيد** اللي بتحتاجيه لشاشة البيع. بيرجّع كل إشي محسوب للفرع والقناة **هلأ**.
- الصلاحية `mnu.item.view`، والفرع لازم يكون ضمن نطاق المستخدم.
- `include_unavailable`:
  - `false` (الافتراضي): بيخفي الأصناف والكومبوهات غير المتوفرة.
  - `true`: بيرجّعهم مع `available: false` والسبب، عشان تعرضيهم باهتين.

```json
{
  "branch_id": "uuid",
  "channel": "delivery",
  "local_time": "16:14",
  "local_day_of_week": 3,
  "categories": [
    {
      "id": "uuid",
      "name": "وجبات رئيسية",
      "level": 1,
      "sort_order": 0,
      "items": [
        {
          "id": "uuid",
          "name": "برغر كلاسيك",
          "description": null,
          "sku": "BRG-001",
          "sort_order": 5,
          "is_featured": true,
          "badge_label": "الأكثر مبيعاً",
          "has_image": false,
          "image_url": null,
          "is_open_price": false,
          "price": "4.0000",
          "min_amount": null,
          "max_amount": null,
          "price_source": "channel",
          "tax_group_code": "STANDARD_16",
          "available": true,
          "unavailable_reason": null,
          "modifier_groups": [
            {
              "id": "uuid",
              "name": "حجم المشروب",
              "min_select": 1,
              "max_select": 1,
              "is_required": true,
              "display_order": 0,
              "options": [
                {
                  "id": "uuid",
                  "name": "صغير",
                  "price_delta": "0.0000",
                  "sort_order": 0
                }
              ]
            }
          ]
        }
      ],
      "children": [{ "...": "نفس الشكل" }]
    }
  ],
  "combos": [
    {
      "id": "uuid",
      "name": "وجبة برغر",
      "description": null,
      "category_id": "uuid",
      "base_price": "5.5000",
      "tax_group_code": "STANDARD_16",
      "sort_order": 0,
      "is_featured": true,
      "badge_label": "توفير",
      "available": true,
      "slots": [
        {
          "id": "uuid",
          "name": "المشروب",
          "min_select": 1,
          "max_select": 1,
          "items": [
            {
              "item_id": "uuid",
              "name": "كولا",
              "price_delta": "0.0000",
              "available": true
            }
          ]
        }
      ]
    }
  ]
}
```

**كيف بينحسب:**

- **الأصناف**: بس الفعّالة (`active`) واللي للمطعم كله أو لهالفرع.
- **التصنيفات**: الفعّالة بس. التصنيف الفاضي بيختفي من الشجرة (ما فيه أصناف ولا تصنيفات فرعية ولا كومبو). وإذا التصنيف الأب معطّل، الفرع كامل تحته بيختفي.
- **السعر**: نفس أولوية القسم 6. بالسعر المفتوح بتكون `price = null`، والكاشير بيدخل السعر بين `min_amount` و`max_amount`.
- **`tax_group_code`**: ضريبة القناة، وإذا مش محددة ضريبة الصنف الافتراضية. ممكن تكون `null`.
- **`available`**: الصنف لازم يكون ضمن جدول البيع بتوقيت الفرع، ومش موقوف 86. والسبب بيرجع بـ`unavailable_reason`.
  - `modifier_unavailable`: الصنف فيه مجموعة إجبارية وخياراتها المتاحة بالفرع أقل من `min_select`.
- **الإضافات**: المجموعات والخيارات الفعّالة بس، وبدون الخيارات المطفية بهالفرع.
- **الكومبو**: الفعّالة للمطعم أو للفرع.
  - `available = false` إذا خانة إجبارية (`min_select > 0`) أصنافها المتوفرة هلأ أقل من `min_select`. مثلاً المشروب الوحيد موقوف 86.
  - داخل الخانة، كل صنف إله `available` تبعه. اعرضي غير المتوفر باهت وما تخلّي الزبون يختاره.
  - الكومبو مش داخل شجرة التصنيفات. استعملي `category_id` عشان تحطيه تحت التصنيف (أو بقسم "عروض/كومبو" إذا `null`).
- **`local_time` و`local_day_of_week`**: وقت الفرع اللي انحسب عليه التوفّر.

| الخطأ                  | متى                                             |
| ---------------------- | ----------------------------------------------- |
| `400`                  | `channel` مش من القائمة، أو `branch_id` مش UUID |
| `404 BRANCH_NOT_FOUND` |                                                 |
| `403`                  | الفرع برا نطاق المستخدم                         |

💡 **نصائح للفرونت:**

- اعملي refresh لمنيو الفرع كل كم دقيقة، أو بعد أي 86، لأن التوفّر بيتغير مع الوقت.
- سعر السطر بالسلة = `price` (أو المبلغ المدخل بالسعر المفتوح) + مجموع `price_delta` للإضافات المختارة.
- لازم تحترمي `min_select` و`max_select` بكل مجموعة إضافات وبكل خانة كومبو قبل الإضافة للسلة.

---

# 11. ملخص الـEndpoints

| Method                | Path                                                         | الصلاحية                           |
| --------------------- | ------------------------------------------------------------ | ---------------------------------- |
| GET                   | `/menu/categories`                                           | view                               |
| POST                  | `/menu/categories`                                           | category.create                    |
| PATCH                 | `/menu/categories/reorder`                                   | category.update                    |
| GET / PATCH / DELETE  | `/menu/categories/:id`                                       | view / category.update             |
| GET                   | `/menu/items` · `/menu/items/lookup` · `/menu/items/:id`     | view                               |
| POST                  | `/menu/items`                                                | item.create                        |
| PATCH                 | `/menu/items/reorder` · `/menu/items/:id`                    | item.update                        |
| POST / DELETE         | `/menu/items/:id/image`                                      | item.update                        |
| GET (بدون توكن)       | `/uploads/...` (من `image_url`)                              | —                                  |
| POST / DELETE         | `/menu/items/:id/barcodes[/:barcodeId]`                      | item.update                        |
| POST / PATCH / DELETE | `/menu/items/:id/modifier-groups[/:groupId]`                 | item_modifier.configure            |
| GET / POST            | `/menu/modifier-groups`                                      | view / modifier.create             |
| GET / PATCH           | `/menu/modifier-groups/:id`                                  | view / modifier.update             |
| POST                  | `/menu/modifier-groups/:id/options`                          | modifier.update                    |
| PATCH                 | `/menu/modifier-options/:id`                                 | modifier.update                    |
| POST / DELETE         | `/menu/modifier-options/:id/branch-overrides[/:branchId]`    | item_modifier.override_branch      |
| GET                   | `/menu/items/:id/prices` · `/menu/items/:id/effective-price` | view                               |
| PUT / DELETE          | `/menu/items/:id/prices/:channel`                            | price.configure                    |
| PUT / DELETE          | `/menu/items/:id/branch-prices/:branchId[/:channel]`         | price.configure                    |
| GET                   | `/menu/items/:id/tax-groups`                                 | view                               |
| PUT / DELETE          | `/menu/items/:id/tax-groups/:channel`                        | item.configure_tax                 |
| GET / PUT             | `/menu/items/:id/availability-schedule`                      | view / item.configure_availability |
| GET                   | `/menu/items/:id/availability`                               | view                               |
| GET                   | `/menu/86`                                                   | view                               |
| POST                  | `/menu/items/:id/86` · `/menu/items/:id/86/:recordId/reset`  | item.suspend                       |
| GET                   | `/menu/combos` · `/menu/combos/:id`                          | view                               |
| POST                  | `/menu/combos`                                               | combo.create                       |
| PATCH                 | `/menu/combos/:id`                                           | combo.update                       |
| POST / PATCH / DELETE | `/menu/combos/:id/slots[/:slotId]`                           | combo.update                       |
| POST / DELETE         | `/menu/combos/:id/slots/:slotId/items[/:itemId]`             | combo.update                       |
| GET                   | `/menu/branch-menu`                                          | view                               |
