# عقد واجهة البرمجة لموديول وحدات القياس (UOM) — للفرونت إند

**الحالة:** مستقر وجاهز للربط مع الفرونت
**نسخة العقد:** v1.1 (2026-09-24)
**نسخة الـ API:** v1
**الرابط الأساسي (Base URL):**

```text
http://localhost:3000/api/v1
```

كل الـ endpoints المحمية بتحتاج:

```http
Authorization: Bearer <access_token>
```

---

# 0. سجل التغييرات (Changelog)

## v1.1 — 2026-09-24

ما تغيّر ولا انحذف أي route أو method أو شكل body للطلبات. التغييرات تحت هي تصليحات بسلوك الباك إند عشان يطابق هالعقد، وتوضيحات إضافية.

| #   | القسم                      | التغيير                                                                                                                                                           | المطلوب من الفرونت                                                                             |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | الصلاحيات (§2)             | الصلاحيات صارت **مفروضة من الباك إند** على كل endpoints الـ UOM والأصناف. المستخدم اللي ما عنده الصلاحية بيرجعله `403 PERMISSION_DENIED`.                         | التعامل مع `403 PERMISSION_DENIED` (شوفي §2.1). ويضل إخفاء/تعطيل الأزرار حسب صلاحيات المستخدم. |
| 2   | قائمة الفئات (§3.1)        | `GET /units-of-measure/categories` صار فعلياً يدعم `page` و`limit` و`dimension`، وبيرجّع الشكل المرقّم `{ items, total, page, limit }`. قبل كان يرجّع array عادي. | اقرئي القائمة من `response.items` مش من `response`.                                            |
| 3   | قائمة الفئات (§3.1)        | قيمة `dimension` غلط أو `limit` أكبر من 100 بترجع `400`.                                                                                                          | ابعتي بس القيم المسموحة.                                                                       |
| 4   | قائمة الوحدات (§4.1)       | `is_active=false` صار يرجّع **الوحدات المعطّلة بس** زي المفروض. قبل كان يرجّع الفعّالة. `is_active` بتقبل بس `true` أو `false`.                                   | ما في تغيير إذا أصلاً بتبعتي `true` / `false`.                                                 |
| 5   | الوحدة الأساسية للصنف (§5) | إنشاء صنف مخزني (`POST /inventory/items` مع `base_uom_id`) صار **ينشئ رابط الوحدة الأساسية تلقائياً**.                                                            | **ما في داعي** تنادي `PUT base-unit` بعد إنشاء الصنف. استعمليه بس لتغيير الوحدة الأساسية.      |
| 6   | أكواد الأخطاء (§18)        | انضافت أكواد أخطاء الفئات والوحدات اللي كانت ناقصة، و`403 PERMISSION_DENIED`، وأكواد `401` العامة تبع تسجيل الدخول.                                               | تحديث التعامل مع الأخطاء والرسائل.                                                             |

---

# 1. قواعد خاصة بالباك إند تبع المشروع

الباك إند تبع المطعم ماشي على هالتعديلات:

| القاعدة                       | التطبيق الحالي                                             |
| ----------------------------- | ---------------------------------------------------------- |
| تعدد المستأجرين (Tenancy)     | قاعدة بيانات PostgreSQL منفصلة لكل مطعم                    |
| `tenant_id`                   | مش مطلوب بطلبات الفرونت                                    |
| حقول اللغة                    | الباك إند بستعمل حقل واحد `name` بدل `name_ar` / `name_en` |
| لغة الواجهة                   | مسؤولية الفرونت                                            |
| حسابات التحويل                | مسؤولية الباك إند                                          |
| حسابات الكثافة                | مسؤولية الباك إند                                          |
| حساب معاملات الوحدات المركّبة | مسؤولية الباك إند                                          |
| الإصدارات التاريخية للمعاملات | مسؤولية الباك إند                                          |

الفرونت **ما لازم يكرر معادلات التحويل**.

لتحويل الكميات استعملي دائماً:

```text
POST /units-of-measure/convert
```

هيكل الفرونت بالـ SRS بيقسم إدارة الـ UOM لشاشات: الفئات، والوحدات، ووحدات الصنف.

---

# 2. الصلاحيات

| الصلاحية                  | الاستخدام                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| `uom.category.view`       | عرض فئات وحدات القياس                                                                          |
| `uom.category.create`     | إنشاء فئة مخصصة                                                                                |
| `uom.category.configure`  | تعديل فئة مخصصة                                                                                |
| `uom.unit.view`           | عرض الوحدات                                                                                    |
| `uom.unit.create`         | إنشاء وحدة مخصصة                                                                               |
| `uom.unit.configure`      | تعديل وحدة مخصصة                                                                               |
| `uom.item-unit.view`      | عرض الوحدات المربوطة بصنف مخزني                                                                |
| `uom.item-unit.configure` | إعداد الوحدة الأساسية والبديلة والتسلسل الهرمي والافتراضيات والإصدارات والكثافة وإعدادات العرض |
| `uom.convert.view`        | تنفيذ التحويل بين الوحدات                                                                      |

الفرونت لازم يخفي أو يعطّل الأزرار حسب صلاحيات المستخدم الفعلية.

## 2.1 فرض الصلاحيات من الباك إند

الباك إند بيفحص كل صلاحية من اللي فوق. إخفاء الزر بالواجهة هو لتجربة المستخدم بس، والقرار النهائي للباك إند.

إذا المستخدم ما عنده الصلاحية المطلوبة:

```text
403 Forbidden
```

```json
{
  "statusCode": 403,
  "code": "PERMISSION_DENIED",
  "message": "Permission 'uom.unit.view' is required."
}
```

فحص الصلاحية بصير **قبل** فحص الـ body، يعني المستخدم اللي ما عنده صلاحية بيرجعله `403` حتى لو الـ body فاضي أو غلط.

السلوك المقترح بالفرونت:

```text
403 PERMISSION_DENIED  →  عرض رسالة "ليس لديك صلاحية لتنفيذ هذا الإجراء."
                          بدون إعادة محاولة تلقائية
```

الـ OWNER هو اللي بيعطي الصلاحيات للأدوار (Roles). لما تتغير صلاحيات دور معيّن، الـ token الحالي للمستخدم بصير قديم، والباك إند بيرجّع `401 AUTHORIZATION_CHANGED`، ولازم المستخدم يعمل refresh للـ token أو يسجّل دخول من جديد (شوفي §18).

---

# 3. فئات وحدات القياس (Categories)

## 3.1 عرض قائمة الفئات

```http
GET /units-of-measure/categories
```

الصلاحية:

```text
uom.category.view
```

معاملات الـ Query:

| الحقل       | النوع  | إجباري | الافتراضي | القواعد                                                                 |
| ----------- | ------ | ------ | --------- | ----------------------------------------------------------------------- |
| `page`      | number | لا     | `1`       | رقم صحيح ≥ 1                                                            |
| `limit`     | number | لا     | `20`      | رقم صحيح من 1 لـ 100                                                    |
| `dimension` | string | لا     | —         | وحدة من: `weight`, `volume`, `count`, `length`, `area`, `time`, `other` |

أمثلة:

```http
GET /units-of-measure/categories?page=1&limit=20
GET /units-of-measure/categories?dimension=weight
```

الرد (`200 OK`):

```json
{
  "items": [
    {
      "id": "a1fb9ee9-fcd7-4385-9f73-1ed8d50ffa2e",
      "code": "WEIGHT",
      "name": "Weight",
      "dimension": "weight",
      "canonical_base_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
      "is_system_defined": true,
      "is_active": true,
      "created_at": "2026-09-21T10:09:05.119Z",
      "updated_at": "2026-09-21T11:01:38.022Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

ملاحظات:

- الرد دائماً object مرقّم، والقائمة بتنقرأ من `items`.
- `total` هو عدد كل الفئات المطابقة، مش بس الصفحة الحالية.
- الترتيب أبجدي حسب `name` تصاعدياً.
- الفئات المعطّلة بتطلع بالقائمة؛ استعملي `is_active` لعرضها كمعطّلة.
- `canonical_base_unit_id` هي الوحدة المرجعية للفئة (مثلاً KG لـ WEIGHT، وL لـ VOLUME). ممكن تكون `null` للفئات المخصصة.

أخطاء التحقق (`400 Bad Request`):

```json
{
  "message": [
    "dimension must be one of the following values: weight, volume, count, length, area, time, other"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

```json
{
  "message": ["limit must not be greater than 100"],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

## 3.2 إنشاء فئة مخصصة

```http
POST /units-of-measure/categories
```

الصلاحية:

```text
uom.category.create
```

الطلب:

```json
{
  "code": "LENGTH_CUSTOM",
  "name": "Length",
  "dimension": "length"
}
```

النجاح:

```text
201 Created
```

الفئات النظامية (System-defined) بينشئها النظام، مش مستخدمين المطعم.

الأخطاء المحتملة:

| HTTP | الكود                         | المعنى                     |
| ---- | ----------------------------- | -------------------------- |
| 422  | `INVALID_DIMENSION`           | قيمة `dimension` مش مسموحة |
| 409  | `UOM_CATEGORY_CODE_DUPLICATE` | في فئة ثانية بنفس الكود    |
| 409  | `CATEGORY_NAME_DUPLICATE`     | في فئة ثانية بنفس الاسم    |

---

## 3.3 تعديل فئة

```http
PATCH /units-of-measure/categories/:id
```

الصلاحية:

```text
uom.category.configure
```

مثال:

```json
{
  "name": "Length Updated",
  "is_active": false
}
```

النجاح:

```text
200 OK
```

الفئات النظامية للقراءة فقط.

الأخطاء المحتملة:

| HTTP | الكود                       | المعنى                   |
| ---- | --------------------------- | ------------------------ |
| 404  | `UOM_CATEGORY_NOT_FOUND`    | الفئة مش موجودة          |
| 400  | `UOM_CATEGORY_UPDATE_EMPTY` | ما انبعت ولا حقل للتعديل |
| 409  | `SYSTEM_CATEGORY_READONLY`  | الفئة نظامية وما بتنعدل  |
| 409  | `CATEGORY_NAME_DUPLICATE`   | في فئة ثانية بنفس الاسم  |

---

# 4. الوحدات (Units)

نموذج الوحدة الحالي فيه الحقول المطلوبة بالـ SRS: الفئة، والرمز، ومعامل التحويل لأساس الفئة، وعدد الخانات العشرية، ودعم الكسور.

## 4.1 عرض قائمة الوحدات

```http
GET /units-of-measure/units
```

الصلاحية:

```text
uom.unit.view
```

معاملات الـ Query:

| الحقل         | النوع   | إجباري | الافتراضي | القواعد                               |
| ------------- | ------- | ------ | --------- | ------------------------------------- |
| `page`        | number  | لا     | `1`       | رقم صحيح ≥ 1                          |
| `limit`       | number  | لا     | `20`      | رقم صحيح من 1 لـ 100                  |
| `category_id` | UUID    | لا     | —         | UUID صحيح                             |
| `is_active`   | boolean | لا     | —         | بالضبط `true` أو `false` (أحرف صغيرة) |

سلوك `is_active`:

| الـ Query          | النتيجة                                     |
| ------------------ | ------------------------------------------- |
| `?is_active=true`  | الوحدات الفعّالة بس                         |
| `?is_active=false` | الوحدات المعطّلة بس                         |
| (بدونه)            | الفعّالة والمعطّلة                          |
| `?is_active=yes`   | `400` — `is_active must be a boolean value` |

مثال:

```http
GET /units-of-measure/units?category_id=e6818a5f-bca1-40e3-9fd9-2c240f6f69e4&is_active=true&page=1&limit=20
```

الرد:

```json
{
  "items": [
    {
      "id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
      "category_id": "e6818a5f-bca1-40e3-9fd9-2c240f6f69e4",
      "code": "L",
      "name": "Liter",
      "symbol": "L",
      "factor_to_category_base": "1.000000",
      "decimal_places": 2,
      "allow_fractional": true,
      "is_system_defined": true,
      "is_active": true,
      "created_at": "2026-09-21T11:01:38.022Z",
      "updated_at": "2026-09-21T11:01:38.022Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

---

## 4.2 إنشاء وحدة مخصصة

```http
POST /units-of-measure/units
```

الصلاحية:

```text
uom.unit.create
```

الطلب:

```json
{
  "category_id": "a1fb9ee9-fcd7-4385-9f73-1ed8d50ffa2e",
  "code": "BAG25KG",
  "name": "25 Kg Bag",
  "symbol": "bag25",
  "factor_to_category_base": 25,
  "decimal_places": 2,
  "allow_fractional": true
}
```

النجاح:

```text
201 Created
```

تحقق مهم:

```text
factor_to_category_base > 0
```

الأخطاء المحتملة:

| HTTP | الكود                    | المعنى                                          |
| ---- | ------------------------ | ----------------------------------------------- |
| 422  | `INVALID_FACTOR`         | `factor_to_category_base` لازم يكون أكبر من صفر |
| 404  | `UOM_CATEGORY_NOT_FOUND` | الـ `category_id` مش موجود                      |
| 422  | `CATEGORY_INACTIVE`      | الفئة معطّلة                                    |
| 409  | `UNIT_CODE_DUPLICATE`    | كود الوحدة موجود بنفس الفئة                     |

---

## 4.3 تعديل وحدة

```http
PATCH /units-of-measure/units/:id
```

الصلاحية:

```text
uom.unit.configure
```

الحقول الممكنة:

```json
{
  "name": "Updated Unit Name",
  "symbol": "kg",
  "decimal_places": 3,
  "allow_fractional": true,
  "is_active": false
}
```

النجاح:

```text
200 OK
```

الوحدات النظامية للقراءة فقط.

الأخطاء المحتملة:

| HTTP | الكود                   | المعنى                   |
| ---- | ----------------------- | ------------------------ |
| 404  | `UNIT_NOT_FOUND`        | الوحدة مش موجودة         |
| 400  | `UOM_UNIT_UPDATE_EMPTY` | ما انبعت ولا حقل للتعديل |
| 403  | `SYSTEM_UNIT_READONLY`  | الوحدة نظامية وما بتنعدل |

---

# 5. الوحدة الأساسية للصنف (Base Unit)

كل صنف مخزني لازم يكون إله وحدة أساسية وحدة بالضبط.

## 5.0 الوحدة الأساسية عند إنشاء الصنف (جديد بـ v1.1)

لما ينعمل صنف مخزني:

```http
POST /inventory/items
```

```json
{
  "sku": "TEST-FLOUR-001",
  "name": "Test Flour",
  "base_uom_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d"
}
```

الباك إند بينشئ الصنف **و**رابط الوحدة الأساسية تبعه مع بعض (بنفس الـ transaction):

```json
{
  "unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "roles": ["base"],
  "factor_to_base": "1.000000",
  "effective_to": null
}
```

يعني مباشرة بعد إنشاء الصنف، الفرونت بتقدر تنادي:

```http
GET  /units-of-measure/items/:itemId/units
POST /units-of-measure/items/:itemId/units
POST /units-of-measure/convert
```

بدون ما تنادي `PUT base-unit` أول.

`PUT base-unit` تحت بتحتاجيه بس لـ**تغيير** الوحدة الأساسية لصنف موجود.

## تعيين / تغيير الوحدة الأساسية

```http
PUT /units-of-measure/items/:itemId/base-unit
```

الصلاحية:

```text
uom.item-unit.configure
```

الطلب:

```json
{
  "unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5"
}
```

النجاح:

```text
200 OK
```

الرد هو object كامل من نوع `UomItemUnit`.

مثال:

```json
{
  "id": "7fdd5c57-ff65-47d3-8300-55d3b2277b72",
  "item_id": "f42c8df7-21c2-4216-97ef-3da5247976fa",
  "unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5",
  "roles": ["base"],
  "parent_item_unit_id": null,
  "level_order": 0,
  "factor_to_parent": "1.000000",
  "factor_to_base": "1.000000",
  "decimal_places_override": null,
  "show_dual_display": false,
  "dual_display_unit_id": null,
  "effective_from": "2026-09-22T07:23:03.866Z",
  "effective_to": null,
  "revision_reason": null,
  "is_active": true,
  "created_at": "2026-09-22T07:23:03.866Z",
  "updated_at": null,
  "created_by": null,
  "updated_by": null
}
```

الفرونت ما لازم يبعت معامل (factor) للوحدة الأساسية.

الباك إند دائماً بيفرض:

```text
factor_to_base = 1
```

---

# 6. عرض وحدات الصنف

```http
GET /units-of-measure/items/:itemId/units
```

الصلاحية:

```text
uom.item-unit.view
```

مثال:

```http
GET /units-of-measure/items/f42c8df7-21c2-4216-97ef-3da5247976fa/units?page=1&limit=20
```

الرد:

```json
{
  "items": [
    {
      "id": "uuid",
      "item_id": "uuid",
      "unit_id": "uuid",
      "roles": ["alternate", "purchase"],
      "parent_item_unit_id": null,
      "level_order": 0,
      "factor_to_parent": "1.000000",
      "factor_to_base": "1000.000000",
      "decimal_places_override": null,
      "show_dual_display": false,
      "dual_display_unit_id": null,
      "effective_from": "2026-09-22T09:23:28.765Z",
      "effective_to": null,
      "revision_reason": null,
      "is_active": true,
      "created_at": "2026-09-22T09:23:28.765Z",
      "updated_at": null,
      "created_by": null,
      "updated_by": null
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

الأدوار (Roles) الممكنة:

```text
base
alternate
purchase
issue
sale
```

الرابط الواحد ممكن يحمل أكثر من دور.

مثال:

```json
{
  "roles": ["alternate", "purchase"]
}
```

---

# 7. إضافة وحدة بديلة

```http
POST /units-of-measure/items/:itemId/units
```

الصلاحية:

```text
uom.item-unit.configure
```

## وحدة بديلة بسيطة

مثال:

```text
Base = G
1 KG = 1000 G
```

الطلب:

```json
{
  "unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "factor_to_base": 1000,
  "roles": ["alternate"]
}
```

النجاح:

```text
201 Created
```

`factor_to_base` لازم يكون أكبر من صفر.

---

# 8. الوحدات المركّبة / متعددة المستويات

الفرونت بتحدد الوحدة الأب (parent).

الباك إند بيحسب `factor_to_base` التراكمي.

مثال:

```text
Piece = base

1 Box = 24 Pieces

1 Carton = 10 Boxes

Carton factor_to_base
= 10 × 24
= 240
```

طلب إضافة الكرتونة:

```http
POST /units-of-measure/items/:itemId/units
```

```json
{
  "unit_id": "CARTON_UNIT_ID",
  "parent_item_unit_id": "BOX_ITEM_UNIT_LINK_ID",
  "factor_to_parent": 10,
  "roles": ["alternate"]
}
```

الفرونت **ما لازم تحسب أو تبعت `factor_to_base` للوحدات المركّبة**.

الباك إند هو اللي بيحسبه.

أقصى عمق للتسلسل:

```text
5 levels
```

---

# 9. التسلسل الهرمي لوحدات الصنف

```http
GET /units-of-measure/items/:itemId/units/hierarchy
```

الصلاحية:

```text
uom.item-unit.configure
```

الرد:

```json
{
  "item_id": "uuid",
  "items": [
    {
      "id": "BASE_LINK",
      "unit_id": "PIECE",
      "level_order": 0,
      "parent_item_unit_id": null,
      "factor_to_base": "1.000000"
    },
    {
      "id": "BOX_LINK",
      "unit_id": "BOX",
      "level_order": 1,
      "parent_item_unit_id": "BASE_LINK",
      "factor_to_parent": "24.000000",
      "factor_to_base": "24.000000"
    },
    {
      "id": "CARTON_LINK",
      "unit_id": "CARTON",
      "level_order": 2,
      "parent_item_unit_id": "BOX_LINK",
      "factor_to_parent": "10.000000",
      "factor_to_base": "240.000000"
    }
  ]
}
```

الفرونت بتقدر تعرضه كشجرة (tree).

---

# 10. الوحدات الافتراضية

الافتراضيات التشغيلية المدعومة:

```text
Purchase
Issue
Sale
```

الوحدة المختارة لازم تكون أصلاً مربوطة بالصنف.

## 10.1 عرض الافتراضيات

```http
GET /units-of-measure/items/:itemId/default-units
```

الصلاحية:

```text
uom.item-unit.configure
```

الرد:

```json
{
  "item_id": "f42c8df7-21c2-4216-97ef-3da5247976fa",
  "purchase_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "issue_unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5",
  "sale_unit_id": null
}
```

إذا دور Purchase أو Issue مش محدد صراحةً، الباك إند ممكن يرجّع الوحدة الأساسية بداله.

---

## 10.2 تعيين الافتراضيات

```http
PUT /units-of-measure/items/:itemId/default-units
```

الطلب:

```json
{
  "purchase_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "issue_unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5",
  "sale_unit_id": null
}
```

النجاح:

```text
200 OK
```

إرسال:

```json
{
  "sale_unit_id": null
}
```

بيمسح افتراضي البيع (Sale).

عدم إرسال حقل معناه:

```text
لا تغيّر هذا الافتراضي.
```

---

# 11. التحويل المركزي بين الوحدات

```http
POST /units-of-measure/convert
```

الصلاحية:

```text
uom.convert.view
```

الطلب:

```json
{
  "item_id": "f42c8df7-21c2-4216-97ef-3da5247976fa",
  "from_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "to_unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5",
  "qty": 5
}
```

الرد:

```json
{
  "item_id": "f42c8df7-21c2-4216-97ef-3da5247976fa",
  "from_unit_code": "KG",
  "to_unit_code": "G",
  "qty_input": 5,
  "qty_converted": 5000,
  "conversion_path": ["KG", "G"]
}
```

النجاح:

```text
200 OK
```

التحويل لنفس الوحدة مسموح:

```text
750 G → 750 G
```

الفرونت لازم تستعمل هالـ endpoint بدل ما تكتب معادلات التحويل عندها.

---

# 12. تعديل معامل التحويل (Factor Revision)

بيُستعمل لتغيير معامل تحويل وحدة لصنف معيّن.

```http
POST /units-of-measure/items/:itemId/units/:unitLinkId/actions/revise-factor
```

الصلاحية:

```text
uom.item-unit.configure
```

الطلب:

```json
{
  "new_factor": 900,
  "reason": "Supplier packaging specification changed"
}
```

الرد:

```json
{
  "item": {
    "id": "uuid",
    "item_id": "uuid",
    "unit_id": "uuid",
    "factor_to_base": "900.000000",
    "revision_reason": "Supplier packaging specification changed"
  },
  "created_new_version": false,
  "warning": null
}
```

النجاح:

```text
200 OK
```

السلوك:

| الحالة                      | سلوك الباك إند                         |
| --------------------------- | -------------------------------------- |
| الرابط ما انستعمل تاريخياً  | تعديل السطر الحالي                     |
| الرابط انستعمل تاريخياً     | إغلاق الإصدار القديم وإنشاء إصدار جديد |
| تغيّر معامل وحدة أب مركّبة  | إعادة حساب المستويات التابعة           |
| إرسال نفس المعامل مرة ثانية | نجاح مع تحذير                          |

الفرونت ما بتقرر أبداً إذا لازم إصدار تاريخي جديد.

---

# 13. سجل معاملات التحويل

```http
GET /units-of-measure/items/:itemId/units/:unitLinkId/history
```

الصلاحية:

```text
uom.item-unit.configure
```

الـ Query:

```text
?page=1&limit=20
```

الرد:

```json
{
  "items": [
    {
      "id": "uuid",
      "unit_id": "uuid",
      "factor_to_base": "1000.000000",
      "effective_from": "2026-09-20T10:00:00.000Z",
      "effective_to": "2026-09-22T10:00:00.000Z",
      "revision_reason": "Old specification"
    },
    {
      "id": "uuid",
      "unit_id": "uuid",
      "factor_to_base": "900.000000",
      "effective_from": "2026-09-22T10:00:00.000Z",
      "effective_to": null,
      "revision_reason": "Supplier packaging specification changed"
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 20
}
```

`effective_to = null` معناها إنه هاد الإصدار الحالي.

---

# 14. الكثافة (Density)

الكثافة خاصة بكل صنف.

مثال:

```text
Olive Oil
Density = 0.920 KG/L
```

الكثافة بتسمح بالتحويل:

```text
Weight ↔️ Volume
```

الـ SRS بيعرّف الكثافة ككتلة لكل حجم مع فترة صلاحية زمنية.

## 14.1 عرض الكثافة

```http
GET /units-of-measure/items/:itemId/density
```

الصلاحية:

```text
uom.item-unit.configure
```

الرد:

```json
{
  "id": "uuid",
  "item_id": "uuid",
  "density_value": "0.920000",
  "mass_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "volume_unit_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
  "source": "manual",
  "effective_from": "2026-09-22T11:02:42.172Z",
  "effective_to": null,
  "created_at": "2026-09-22T11:02:42.172Z",
  "updated_at": null,
  "created_by": null,
  "updated_by": null
}
```

---

## 14.2 تعيين / تعديل الكثافة

```http
PUT /units-of-measure/items/:itemId/density
```

الصلاحية:

```text
uom.item-unit.configure
```

الطلب:

```json
{
  "density_value": 0.92,
  "mass_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "volume_unit_id": "e76c4467-dcdc-48eb-98d6-20d22dca3122",
  "source": "manual"
}
```

المصادر المسموحة:

```text
manual
lab_measured
supplier_provided
```

الرد:

```json
{
  "density": {
    "id": "uuid",
    "item_id": "uuid",
    "density_value": "0.920000",
    "mass_unit_id": "uuid",
    "volume_unit_id": "uuid",
    "source": "manual",
    "effective_to": null
  },
  "created_new_version": false
}
```

الكثافة لازم تكون أكبر من صفر.

وحدة الكتلة لازم تكون من فئة:

```text
WEIGHT
```

وحدة الحجم لازم تكون من فئة:

```text
VOLUME
```

---

# 15. مثال تحويل بالكثافة

الطلب:

```http
POST /units-of-measure/convert
```

```json
{
  "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "from_unit_id": "6cf85f45-d280-4722-a52c-a32cd56ecc78",
  "to_unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "qty": 500
}
```

لما تكون:

```text
Density = 0.920 KG/L
```

الرد:

```json
{
  "item_id": "a5dc7b96-34eb-414f-a4b3-3b7d49161a78",
  "from_unit_code": "ML",
  "to_unit_code": "KG",
  "qty_input": 500,
  "qty_converted": 0.46,
  "conversion_path": ["ML", "DENSITY", "KG"]
}
```

التحويل العكسي مدعوم كمان:

```text
0.46 KG → 500 ML
```

---

# 16. إعدادات العرض المزدوج (Dual Display)

بتُستعمل لما بدنا كمية الصنف تنعرض كمان بوحدة ثانية مربوطة فيه.

مثال:

```text
2 KG / 2000 G
```

## الإعداد

```http
PATCH /units-of-measure/items/:itemId/units/:unitLinkId/display-settings
```

الصلاحية:

```text
uom.item-unit.configure
```

تفعيل:

```json
{
  "show_dual_display": true,
  "dual_display_unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5"
}
```

الرد:

```json
{
  "id": "3a15ab95-97ac-4463-b1e1-43cb5691483c",
  "item_id": "f42c8df7-21c2-4216-97ef-3da5247976fa",
  "unit_id": "00a3156c-bb78-4fc2-aaad-b0a0f65a116d",
  "show_dual_display": true,
  "dual_display_unit_id": "f661eb1e-2282-4beb-ba0d-07687835cfd5"
}
```

تعطيل:

```json
{
  "show_dual_display": false
}
```

الرد بيحتوي:

```json
{
  "show_dual_display": false,
  "dual_display_unit_id": null
}
```

---

# 17. دقة الكميات والتقريب

بيانات الوحدة فيها:

```text
decimal_places
allow_fractional
```

الباك إند بيستعمل:

```text
ROUND_HALF_UP
```

مثال:

```text
3.3355 L
decimal_places = 2

→ 3.34 L
```

إذا:

```text
allow_fractional = false
```

الكميات العشرية مش مسموحة.

مثال:

```text
12.7 PIECE
```

قاعدة الباك إند:

```text
QTY_FRACTION_ON_INDIVISIBLE_UNIT
```

الفرونت ما لازم يحوّل بصمت:

```text
12.7 → 13
```

خدمة عرض الكميات بالباك إند حالياً داخلية؛ ما في endpoint عام منفصل للتنسيق.

---

# 18. أكواد الأخطاء المعتمدة

| HTTP | الكود                              | المعنى للفرونت                        |
| ---- | ---------------------------------- | ------------------------------------- |
| 404  | `ITEM_NOT_FOUND`                   | الصنف المخزني مش موجود                |
| 404  | `UNIT_NOT_FOUND`                   | الوحدة مش موجودة                      |
| 404  | `UNIT_LINK_NOT_FOUND`              | رابط الصنف/الوحدة مش موجود            |
| 404  | `DENSITY_NOT_DEFINED`              | ما في إعداد كثافة للصنف               |
| 403  | `SYSTEM_UNIT_READONLY`             | الوحدة نظامية وما بتنعدل              |
| 422  | `BASE_UNIT_REQUIRED`               | الصنف بحتاج وحدة أساسية               |
| 422  | `UNIT_INACTIVE`                    | الوحدة المختارة معطّلة                |
| 422  | `INVALID_FACTOR`                   | المعامل لازم يكون أكبر من صفر         |
| 422  | `CATEGORY_MISMATCH`                | فئة الوحدة غير متوافقة                |
| 422  | `UNIT_NOT_LINKED_TO_ITEM`          | الوحدة لازم تنربط بالصنف أول          |
| 422  | `PARENT_UNIT_NOT_FOUND`            | الوحدة الأب للمركّبة غير صالحة/معطّلة |
| 422  | `MAX_UNIT_LEVELS_EXCEEDED`         | أكثر من خمس مستويات بالتسلسل          |
| 422  | `CIRCULAR_UNIT_HIERARCHY`          | تسلسل دائري غير مسموح                 |
| 422  | `CONVERSION_PATH_NOT_FOUND`        | ما في مسار تحويل صالح                 |
| 422  | `DENSITY_NOT_DEFINED`              | التحويل وزن↔حجم بحتاج كثافة           |
| 422  | `DENSITY_NOT_APPLICABLE`           | الكثافة ما بتنطبق على هالفئات         |
| 422  | `INVALID_DENSITY_VALUE`            | الكثافة لازم تكون أكبر من صفر         |
| 422  | `DUAL_DISPLAY_UNIT_REQUIRED`       | العرض المزدوج مفعّل بدون وحدة مرجعية  |
| 422  | `QTY_FRACTION_ON_INDIVISIBLE_UNIT` | كمية عشرية لوحدة ما بتقبل كسور        |
| 409  | `ALTERNATE_UNIT_ALREADY_LINKED`    | الوحدة مربوطة أصلاً بالصنف            |
| 409  | `CONCURRENT_REVISION_CONFLICT`     | تعديل متزامن على نفس المعامل          |

### جديد بـ v1.1 — الفئات والوحدات

| HTTP | الكود                         | المعنى للفرونت                   |
| ---- | ----------------------------- | -------------------------------- |
| 404  | `UOM_CATEGORY_NOT_FOUND`      | الفئة مش موجودة                  |
| 422  | `INVALID_DIMENSION`           | الـ dimension تبع الفئة مش مسموح |
| 409  | `UOM_CATEGORY_CODE_DUPLICATE` | كود الفئة موجود                  |
| 409  | `CATEGORY_NAME_DUPLICATE`     | اسم الفئة موجود                  |
| 409  | `SYSTEM_CATEGORY_READONLY`    | الفئة نظامية وما بتنعدل          |
| 400  | `UOM_CATEGORY_UPDATE_EMPTY`   | طلب تعديل فئة بدون حقول          |
| 422  | `CATEGORY_INACTIVE`           | ما بنقدر نضيف وحدة لفئة معطّلة   |
| 409  | `UNIT_CODE_DUPLICATE`         | كود الوحدة موجود بنفس الفئة      |
| 400  | `UOM_UNIT_UPDATE_EMPTY`       | طلب تعديل وحدة بدون حقول         |

### جديد بـ v1.1 — تسجيل الدخول والصلاحيات (كل الـ endpoints)

| HTTP | الكود                   | المعنى للفرونت                                                |
| ---- | ----------------------- | ------------------------------------------------------------- |
| 401  | `ACCESS_TOKEN_REQUIRED` | ما في header `Authorization: Bearer` أو شكله غلط              |
| 401  | `INVALID_ACCESS_TOKEN`  | الـ token غير صالح أو منتهي → اعملي refresh                   |
| 401  | `AUTHORIZATION_CHANGED` | أدوار/صلاحيات المستخدم تغيّرت → refresh أو تسجيل دخول من جديد |
| 401  | `SEC_SESSION_REVOKED`   | الـ session انتهت → تسجيل دخول من جديد                        |
| 403  | `PERMISSION_DENIED`     | المستخدم ما عنده الصلاحية المذكورة بالـ `message`             |

فحص الـ DTO العام ممكن كمان يرجّع رد NestJS القياسي:

```json
{
  "message": ["validation error"],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

# 19. الربط المستقبلي مع حركات المخزون

الـ UOM API مستقر للاستعمال من الفرونت.

في قاعدتين بالباك إند رح يصيروا مفعّلين بالكامل لما ينعمل جدول/موديول حركات المخزون (Stock Movements):

| القاعدة                                          | الوضع الحالي                                         |
| ------------------------------------------------ | ---------------------------------------------------- |
| `BASE_UNIT_LOCKED_HAS_MOVEMENTS`                 | نقطة الربط جاهزة؛ موديول الحركات لسا ما انعمل        |
| إصدارات المعامل التاريخية بعد حركة مُرحّلة فعلية | منطق الإصدارات جاهز؛ بيتفعّل لما تصير في حركات مخزون |

الفرونت لازم تكون جاهزة من هلأ للتعامل مع:

```text
409 BASE_UNIT_LOCKED_HAS_MOVEMENTS
```

ما رح يحتاج أي تغيير بتصميم الـ API بالفرونت لما يكتمل هالربط.

---

# 20. الشاشات المقترحة للفرونت

الـ SRS بيحدد شاشات منفصلة للفئات والوحدات، وشاشة إعداد وحدات على مستوى الصنف.

| الشاشة            | الـ Route المقترح                |
| ----------------- | -------------------------------- |
| فئات الوحدات      | `/settings/uom/categories`       |
| الوحدات           | `/settings/uom/units`            |
| إعداد وحدات الصنف | `/inventory/items/:itemId/units` |

شاشة وحدات الصنف ممكن يكون فيها أقسام/تبويبات:

```text
Base Unit
Alternative Units
Compound Hierarchy
Default Units
Density
Dual Display
Conversion Preview
Revision History
```

---

# 21. ترتيب التحميل المقترح لشاشة وحدات الصنف

لما تنفتح:

```text
/inventory/items/:itemId/units
```

الفرونت بتحمّل:

```http
GET /units-of-measure/items/:itemId/units
GET /units-of-measure/items/:itemId/default-units
```

الكثافة بتنحمّل لما ينفتح قسم الكثافة:

```http
GET /units-of-measure/items/:itemId/density
```

التسلسل الهرمي بينحمّل لما تحتاجي عرض الشجرة:

```http
GET /units-of-measure/items/:itemId/units/hierarchy
```

لقوائم اختيار الوحدات:

```http
GET /units-of-measure/units?is_active=true&page=1&limit=100
```

بعد أي تعديل ناجح على الإعدادات، أعيدي تحميل إعدادات وحدات الصنف.

---

# 22. قواعد الفرونت

الفرونت ما لازم تحسب:

```text
factor_to_base for compound units
Weight ↔️ Volume density conversion
historical version decisions
dependent hierarchy recalculations
base-unit lock rules
```

الفرونت بتقدر تتحقق من المدخلات الواضحة (زي الحقول الإجبارية والقيم الموجبة)، بس القرار النهائي للباك إند.

لمعاينة التحويل استعملي:

```text
POST /units-of-measure/convert
```

بقائمة اختيار الوحدة الافتراضية، اعرضي بس الوحدات المربوطة حالياً بالصنف.

بقائمة اختيار الوحدة الأب للمركّبة، اعرضي بس الروابط الفعّالة تبع نفس الصنف.

باختيار وحدة العرض المزدوج، اعرضي بس الوحدات المربوطة والمتوافقة.

الفئات والوحدات النظامية لازم تبين بالواجهة إنها للقراءة فقط.

---

# 23. ملخص الـ Endpoints المستقرة

| Method | Endpoint                                                                  | الصلاحية                  |
| ------ | ------------------------------------------------------------------------- | ------------------------- |
| GET    | `/units-of-measure/categories`                                            | `uom.category.view`       |
| POST   | `/units-of-measure/categories`                                            | `uom.category.create`     |
| PATCH  | `/units-of-measure/categories/:id`                                        | `uom.category.configure`  |
| GET    | `/units-of-measure/units`                                                 | `uom.unit.view`           |
| POST   | `/units-of-measure/units`                                                 | `uom.unit.create`         |
| PATCH  | `/units-of-measure/units/:id`                                             | `uom.unit.configure`      |
| PUT    | `/units-of-measure/items/:itemId/base-unit`                               | `uom.item-unit.configure` |
| GET    | `/units-of-measure/items/:itemId/units`                                   | `uom.item-unit.view`      |
| POST   | `/units-of-measure/items/:itemId/units`                                   | `uom.item-unit.configure` |
| GET    | `/units-of-measure/items/:itemId/units/hierarchy`                         | `uom.item-unit.configure` |
| GET    | `/units-of-measure/items/:itemId/default-units`                           | `uom.item-unit.configure` |
| PUT    | `/units-of-measure/items/:itemId/default-units`                           | `uom.item-unit.configure` |
| POST   | `/units-of-measure/items/:itemId/units/:unitLinkId/actions/revise-factor` | `uom.item-unit.configure` |
| GET    | `/units-of-measure/items/:itemId/units/:unitLinkId/history`               | `uom.item-unit.configure` |
| GET    | `/units-of-measure/items/:itemId/density`                                 | `uom.item-unit.configure` |
| PUT    | `/units-of-measure/items/:itemId/density`                                 | `uom.item-unit.configure` |
| PATCH  | `/units-of-measure/items/:itemId/units/:unitLinkId/display-settings`      | `uom.item-unit.configure` |
| POST   | `/units-of-measure/convert`                                               | `uom.convert.view`        |

---

# 24. حالة التسليم للفرونت

```text
UOM Categories              READY
UOM Units                   READY
Item Base Unit              READY
Alternative Units           READY
Default Units               READY
Compound Units              READY
Conversion API              READY
Factor Revision             READY
Factor History              READY
Density                     READY
Weight/Volume Conversion    READY
Dual Display Settings       READY
Rounding Rules              READY
Permission Enforcement      READY (v1.1)
Categories Pagination       READY (v1.1)
Auto Base Unit on Create    READY (v1.1)
```

كل سلوكيات v1.1 انختبرت بطلبات API بتاريخ 2026-09-24 (على مستخدم OWNER ومستخدم ثاني غير OWNER).

**حالة العقد: مستقر وجاهز للربط مع الفرونت (v1.1).**
