# RCP — Contract v1.2 (الوصفات: الإعدادات، الوصفات والإصدارات، المكوّنات، الاعتماد، نسخ الفروع، التكلفة، الإضافات، البدائل، الحصة)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**التاريخ:** 2026-10-12

> كل الـendpoints بهالملف **انعملها تست** على السيرفر.
> نفس القواعد العامة:
>
> - `Authorization: Bearer <token>`.
> - `PATCH` و`DELETE` بدهم هيدر `Idempotency-Key`.
> - الخطأ بيرجع `{ code, message, ...تفاصيل }`.
> - أخطاء الـvalidation (نوع أو طول أو حقل ناقص) بترجع `400`.
> - الكميات بتنبعت `number` وبترجع `string`.
>
> **v1.1:** انضاف القسم 8 (التكلفة، ونسبة تكلفة الطعام، والمقارنة، واللقطات).
>
> **v1.2 (جديد):**
>
> - **حجم الحصة:** حقول `portion_*` على الإصدار (بالقسم 3 والقسم 4).
> - **القسم 9:** مكوّنات الإضافات (modifier options).
> - **القسم 10:** البدائل مع الاعتماد.

---

# 0. الفكرة باختصار

- **وصفة `menu`:** مربوطة بصنف مينو (`menu_item_id`)، يعني شو بيدخل بالصنف وبكم.
- **وصفة `prep` (تحضيرية):** صلصة أو عجينة بتنعمل دفعات، والناتج تبعها **مادة مخزون** (`output_item_id`)، مثلاً "صلصة جاهزة".
  - لما تستعملي هالمادة كمكوّن بوصفة تانية، هاي هي **الوصفة الفرعية**، والنظام بيربطهم لحاله.
  - أقصى عمق 5 مستويات، وممنوع الحلقات.
- **الإصدارات:**
  - أي تعديل بيصير بـ**مسودة** (`draft`).
  - المسودة بتتقدّم للاعتماد (`pending_approval`).
  - بعد الاعتماد بتصير `approved` و**الحالية**، والقديمة بتصير `superseded`.
  - **الإصدار المعتمد ما بيتعدّل أبداً.**
- **الاعتماد:**
  - الرولات اللي بتعتمد بتنختار من **إعدادات المطبخ**.
  - اللي قدّم الطلب ما بيعتمده (Maker-Checker).
  - **حتى الوصفة الجديدة** بتحتاج اعتماد قبل ما تشتغل.
- **وصفات الأم ونسخ الفروع:**
  - وصفات الأم بتشتغل بكل الفروع.
  - الفرع بيقدر يعمل **نسخة خاصة فيه** وبيعدّل عليها، وهي كمان بتمر بالاعتماد.
  - الوصفة التحضيرية بتنعمل بالأم بس.
- **اسم واحد** `name`.

---

# 1. الرولات والصلاحيات

رولين جداد: **`KITCHEN_MANAGER`** (مدير المطبخ) و**`CHEF`** (الشيف).

| الصلاحية                                                        |                OWNER                 | KITCHEN_MANAGER | CHEF | BRANCH_MANAGER | ACCOUNTANT | KITCHEN | AUDITOR |
| --------------------------------------------------------------- | :----------------------------------: | :-------------: | :--: | :------------: | :--------: | :-----: | :-----: |
| `rcp.settings.view`                                             |                  ✅                  |       ✅        |  ✅  |       ✅       |     ✅     |         |         |
| `rcp.settings.configure` (رولات الاعتماد + فرق العائد)          |                  ✅                  |       ✅        |  ✅  |       ✅       |            |         |         |
| `rcp.settings.configure_cost` (حدود تكلفة الطعام + نسبة البديل) |                  ✅                  |       ✅        |  ✅  |       ✅       |     ✅     |         |         |
| `rcp.recipe.view`                                               |                  ✅                  |       ✅        |  ✅  |       ✅       |     ✅     |   ✅    |   ✅    |
| `rcp.recipe.create` (وصفات الأم)                                |                  ✅                  |       ✅        |  ✅  |                |            |         |         |
| `rcp.recipe.update` (المسودات، المكوّنات، التقديم، نسخ الفروع)  |                  ✅                  |       ✅        |  ✅  |                |            |         |         |
| **الاعتماد والرفض**                                             | حسب `approver_role_codes` بالإعدادات |                 |      |                |            |         |         |

- **وصفات الأم:** التعديل عليها بده `rcp.recipe.update` على **مستوى المطعم كله**.
- **نسخة الفرع:** التعديل عليها بده الصلاحية **على هداك الفرع**. غير هيك بيرجع `403 RECIPE_SCOPE_DENIED`.
- `KITCHEN_MANAGER` و`CHEF` عندهم كمان صلاحية مشاهدة المينو والوحدات، و86.

---

# 2. إعدادات المطبخ

### `GET /recipes/settings`

```json
{
  "id": 1,
  "approver_role_codes": ["OWNER", "KITCHEN_MANAGER"],
  "food_cost_warning_pct": "30.00",
  "food_cost_critical_pct": "40.00",
  "substitute_approval_pct": "10.00",
  "yield_variance_warning_pts": "10.00",
  "updated_by": "uuid",
  "updated_at": "...",
  "available_roles": [
    { "code": "CHEF", "name": "Chef" },
    { "code": "OWNER", "name": "Owner" }
  ]
}
```

- `available_roles` هي القائمة اللي بتنعرض كـcheckbox لرولات الاعتماد.

### `PUT /recipes/settings`

كل الحقول اختيارية:

```json
{
  "approver_role_codes": ["OWNER", "KITCHEN_MANAGER", "CHEF"],
  "food_cost_warning_pct": 30,
  "food_cost_critical_pct": 40,
  "substitute_approval_pct": 10,
  "yield_variance_warning_pts": 10
}
```

| الحقل                                              | معناه                                                           | مين بيعدّله                            |
| -------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| `approver_role_codes`                              | الرولات اللي بتعتمد الوصفات                                     | مدير المطبخ، الشيف، الأونر، مدير الفرع |
| `yield_variance_warning_pts`                       | الفرق (بالنقاط) بين العائد المعلن والفعلي اللي فوقه بيطلع تحذير | نفسهم                                  |
| `food_cost_warning_pct` / `food_cost_critical_pct` | حدود نسبة تكلفة الطعام                                          | نفسهم + **المحاسب**                    |
| `substitute_approval_pct`                          | البديل الأغلى من الأصل بأكثر من هالنسبة بده اعتماد              | نفسهم + **المحاسب**                    |

| الخطأ                                       | متى                                                                              |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| `403 SETTINGS_FIELD_NOT_ALLOWED { fields }` | المحاسب بعت حقل مطبخ. **الطلب كله بينرفض**، فخلي حقول المطبخ معطّلة عنده بالشاشة |
| `422 UNKNOWN_ROLE { roles }`                | رول مش موجود                                                                     |
| `422 INVALID_THRESHOLD_ORDER`               | حد التحذير أكبر من الحرج                                                         |
| `422 NOTHING_TO_UPDATE`                     | الطلب فاضي                                                                       |
| `400`                                       | قائمة رولات فاضية، أو رول مكرر، أو نسبة برّا 0–100                               |

---

# 3. الوصفات

### `GET /recipes?recipe_type=menu|prep&status=draft|active|archived&menu_item_id&branch_id&search`

- **`status`:** بدونه بترجع كل الوصفات ما عدا المؤرشفة.
- **`branch_id`:**
  - `head_office`: وصفات الأم بس.
  - `<uuid>`: نسخ هداك الفرع.
  - بدونه: الكل.

```json
[
  {
    "id": "uuid",
    "recipe_type": "menu",
    "name": "برغر كلاسيك - الوصفة",
    "menu_item_id": "uuid",
    "menu_item_name": "برغر كلاسيك",
    "output_item_id": null,
    "output_item_name": null,
    "branch_id": null,
    "branch_name": null,
    "source_recipe_id": null,
    "status": "active",
    "current_version_id": "uuid",
    "current_version_no": 2,
    "open_version_no": null,
    "open_version_status": null,
    "archived_at": null,
    "created_by": "uuid",
    "updated_by": "uuid",
    "created_at": "...",
    "updated_at": "..."
  }
]
```

- **`status` الوصفة:**
  - `draft`: لسا ما انعتمدلها ولا إصدار.
  - `active`: إلها إصدار معتمد.
  - `archived`: مؤرشفة.
- **`open_version_*`:** إذا في مسودة أو طلب بانتظار الاعتماد، بيبيّن رقمه وحالته.

### `POST /recipes` (وصفات الأم بس)

```json
{
  "recipe_type": "menu",
  "name": "وصفة برغر كلاسيك",
  "menu_item_id": "uuid",
  "yield_qty": 1,
  "yield_uom_id": "uuid-PIECE",
  "expected_yield_pct": 90,
  "total_input_qty": 10,
  "total_output_qty": 8.5,
  "notes": "...",
  "portion_size": 250,
  "portion_uom_id": "uuid-G",
  "portion_tolerance_pct": 5,
  "ingredients": [
    {
      "inventory_item_id": "uuid",
      "net_qty": 150,
      "uom_id": "uuid-G",
      "shrinkage_pct": 15
    },
    {
      "inventory_item_id": "uuid",
      "net_qty": 10,
      "uom_id": "uuid-ML",
      "is_optional": true,
      "notes": "زينة"
    }
  ]
}
```

- **`recipe_type: "menu"`:** بده `menu_item_id`، والصنف لازم ما يكون مؤرشف.
- **`recipe_type: "prep"`:** بده `output_item_id` (مادة المخزون اللي بتنتج)، و`yield_uom_id` لازم يتحوّل لوحدة المادة الأساسية.
- **`yield_qty` + `yield_uom_id`:** العائد، مثلاً 1 قطعة، أو 5 كغم للصلصة.
- **`total_input_qty` / `total_output_qty`:** اختياريين، بس الاثنين مع بعض، وبوحدة العائد. هدول كمية الدفعة الداخلة والطالعة فعلياً.
  - `actual_yield_pct` بينحسب لحاله.
  - **الوصفة التحضيرية لازم يكون فيها هدول قبل الاعتماد.**
- `expected_yield_pct`: العائد المعلن، للمقارنة.
- **حجم الحصة (جديد v1.2، اختياري):**
  - `portion_size` و`portion_uom_id` بينبعتوا **مع بعض** أو ولا واحد منهم.
  - `portion_tolerance_pct`: نسبة السماحية، من 0 لـ50، والافتراضي 5.
- بتنعمل الوصفة ومعها **الإصدار 1 كمسودة**، وبترجع `RecipeDetail` (تحت).

### `GET /recipes/:id` (تفاصيل `RecipeDetail`)

نفس عنصر القائمة، ومعه:

```json
{
  "current_version": { "...": "VersionDetail أو null" },
  "open_version": {
    "...": "VersionDetail أو null (المسودة أو اللي بانتظار الاعتماد)"
  }
}
```

### `VersionDetail`

```json
{
  "id": "uuid",
  "recipe_id": "uuid",
  "version_no": 2,
  "status": "draft",
  "yield_qty": "1.0000",
  "yield_uom_id": "uuid",
  "yield_uom_code": "PIECE",
  "expected_yield_pct": "90.00",
  "total_input_qty": "10.0000",
  "total_output_qty": "7.0000",
  "actual_yield_pct": "70.00",
  "portion_size": "250.0000",
  "portion_uom_id": "uuid",
  "portion_tolerance_pct": "5.00",
  "portion_min": "237.5000",
  "portion_max": "262.5000",
  "notes": null,
  "rejection_reason": null,
  "submitted_by": null,
  "submitted_at": null,
  "approved_by": null,
  "approved_at": null,
  "created_by": "uuid",
  "created_at": "...",
  "updated_at": "...",
  "levels": 2,
  "warnings": ["YIELD_VARIANCE"],
  "ingredients": [
    {
      "id": "uuid",
      "inventory_item_id": "uuid",
      "item_name": "Chicken Breast",
      "item_sku": "...",
      "net_qty": "150.000000",
      "uom_id": "uuid",
      "uom_code": "G",
      "shrinkage_pct": "15.00",
      "gross_qty": "176.470588",
      "base_qty": "176.470588",
      "base_uom_id": "uuid",
      "base_uom_code": "G",
      "is_optional": false,
      "sort_order": 0,
      "notes": null,
      "prep_recipe_id": null,
      "prep_recipe_name": null,
      "warnings": []
    }
  ]
}
```

- **`net_qty`:** الكمية الصافية اللي بتدخل الطبق.
- **`gross_qty`** = `net ÷ (1 − الفاقد%)`، يعني الكمية قبل التنظيف.
- **`base_qty`:** الـgross بالوحدة الأساسية للمادة، **وهي اللي رح تنخصم من المخزون**.
- **`prep_recipe_id` / `prep_recipe_name`:** إذا المكوّن ناتج وصفة تحضيرية (وصفة فرعية).
- **`levels`:** عمق الوصفة.
  - `1`: مواد خام بس.
  - `2`: فيها وصفة تحضيرية.
  - وهكذا لحد 5.
- **`rejection_reason`:** إذا الطلب انرفض، اعرضيه للشيف.
- **حجم الحصة (v1.2):**
  - `portion_min` / `portion_max` = الحجم ∓ السماحية، وبينحسبوا لحالهم.
  - إذا ما في حجم حصة، الأربع حقول بيرجعوا `null` (إلا السماحية بترجع قيمتها).
  - 💡 اعرضيهم على بطاقة الوصفة للمطبخ، مثلاً "الحصة 250 غ (237.5 – 262.5)".

### التحذيرات (ما بتمنع الحفظ، بس اعرضيها)

| الكود                  | وين   | المعنى                                                               |
| ---------------------- | ----- | -------------------------------------------------------------------- |
| `SHRINKAGE_NOT_SET`    | مكوّن | ما في نسبة فاقد. تأكدي إنه هاد مقصود                                 |
| `HIGH_SHRINKAGE`       | مكوّن | الفاقد أكبر من 50%                                                   |
| `NO_INGREDIENTS`       | إصدار | ما في مكوّنات                                                        |
| `DUPLICATE_INGREDIENT` | إصدار | نفس المادة بسطرين، اقترحي دمجهم                                      |
| `OUTPUT_ABOVE_INPUT`   | إصدار | المخرجات أكبر من المدخلات                                            |
| `YIELD_VARIANCE`       | إصدار | الفرق بين العائد الفعلي والمعلن أكبر من `yield_variance_warning_pts` |
| `YIELD_DATA_MISSING`   | إصدار | وصفة تحضيرية بدون مدخلات ومخرجات (لازمين قبل الاعتماد)               |

### `PATCH /recipes/:id`

تغيير الاسم بس: `{ "name": "..." }`.

### `POST /recipes/:id/archive`

- بتأرشف الوصفة، ولا إشي بينحذف.
- بعد الأرشفة بتقدري تعملي وصفة جديدة لنفس الصنف.
- الوصفة التحضيرية المستعملة بوصفات تانية ما بتتأرشف: `409 RECIPE_IN_USE { used_by: [{id, name}] }`.

### `GET /recipes/ingredient-options?search=`

قائمة مواد المخزون الفعّالة لاختيار المكوّن، لحد 100 نتيجة:

```json
[
  {
    "id": "uuid",
    "sku": "...",
    "name": "مكدوس",
    "base_uom_id": "uuid",
    "base_uom_code": "KG",
    "moving_avg_cost": "0.0000",
    "prep_recipe_id": "uuid",
    "prep_recipe_name": "تحضير مكدوس"
  }
]
```

- `prep_recipe_name` معناها المادة ناتج وصفة تحضيرية. اعرضيها بأيقونة "وصفة فرعية".
- **الوحدات:** `GET /units-of-measure/units` (مدير المطبخ والشيف صار عندهم صلاحية).

---

# 4. الإصدارات والمكوّنات (المسودة بس)

| Endpoint                                                            | Body                                                                                                                                             | ملاحظة                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `GET /recipes/:id/versions`                                         | —                                                                                                                                                | كل الإصدارات، الأحدث أول                                                                      |
| `GET /recipes/:id/versions/:versionId`                              | —                                                                                                                                                | `VersionDetail`                                                                               |
| `POST /recipes/:id/versions`                                        | —                                                                                                                                                | **تعديل وصفة معتمدة:** مسودة جديدة منسوخة من الإصدار الحالي                                   |
| `PATCH /recipes/:id/versions/:versionId`                            | `{ yield_qty, yield_uom_id, expected_yield_pct, total_input_qty, total_output_qty, notes, portion_size, portion_uom_id, portion_tolerance_pct }` | كلها اختيارية. `null` بتمسح. لمسح الحصة ابعتي `portion_size` و`portion_uom_id` الاثنين `null` |
| `DELETE /recipes/:id/versions/:versionId`                           | —                                                                                                                                                | بتحذف المسودة                                                                                 |
| `POST /recipes/:id/versions/:versionId/ingredients`                 | `{ inventory_item_id, net_qty, uom_id, shrinkage_pct?, is_optional?, sort_order?, notes? }`                                                      |                                                                                               |
| `PATCH /recipes/:id/versions/:versionId/ingredients/:ingredientId`  | `{ net_qty?, uom_id?, shrinkage_pct?, is_optional?, sort_order?, notes? }`                                                                       | المادة نفسها ما بتتغير. احذفي السطر وضيفي غيره                                                |
| `DELETE /recipes/:id/versions/:versionId/ingredients/:ingredientId` | —                                                                                                                                                |                                                                                               |

- كلهم بيرجعوا `VersionDetail` المحدّث، إلا الحذف بيرجع `RecipeDetail`.
- **`shrinkage_pct`:** من 0 لـ99.99.
- **`is_optional`:** المكوّن اختياري، مثل الزينة.

| الخطأ                                                                                                     | متى                                                  |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `404 RECIPE_NOT_FOUND` / `VERSION_NOT_FOUND` / `INGREDIENT_LINE_NOT_FOUND`                                |                                                      |
| `409 DUPLICATE_ACTIVE_RECIPE`                                                                             | الصنف (أو المادة الناتجة) إله وصفة أصلاً بنفس النطاق |
| `422 MENU_ITEM_REQUIRED` / `OUTPUT_ITEM_REQUIRED`                                                         | نوع الوصفة ما بيتطابق مع الحقل                       |
| `422 ITEM_NOT_FOUND_OR_INACTIVE` / `OUTPUT_ITEM_NOT_FOUND` / `INGREDIENT_NOT_FOUND` / `UNIT_NOT_FOUND`    |                                                      |
| `422 CONVERSION_PATH_NOT_FOUND` / `DENSITY_NOT_APPLICABLE` / `DENSITY_NOT_DEFINED` / `BASE_UNIT_REQUIRED` | الوحدة ما بتتحوّل لوحدة المادة                       |
| `422 YIELD_IO_INCOMPLETE`                                                                                 | مدخلات بدون مخرجات أو العكس                          |
| `422 PORTION_INCOMPLETE`                                                                                  | حجم الحصة بدون وحدة أو العكس (v1.2)                  |
| `422 SUB_RECIPE_NOT_ACTIVE`                                                                               | المكوّن ناتج وصفة تحضيرية لسا مش معتمدة              |
| `422 CIRCULAR_RECIPE_REFERENCE { path: ["أ","ب","أ"] }`                                                   | الوصفات بتستعمل بعض بحلقة، و`path` فيه أسماء الوصفات |
| `422 MAX_SUB_RECIPE_DEPTH_EXCEEDED { max_levels: 5, levels }`                                             | أعمق من 5                                            |
| `409 VERSION_IMMUTABLE`                                                                                   | تعديل إصدار مش مسودة (معتمد أو بانتظار الاعتماد)     |
| `409 OPEN_VERSION_EXISTS { version_id, status }`                                                          | في مسودة أو طلب مفتوح أصلاً                          |
| `422 NO_APPROVED_VERSION`                                                                                 | إصدار جديد لوصفة ما انعتمدلها إشي لسا                |
| `409 ONLY_VERSION`                                                                                        | حذف الإصدار الوحيد، والحل أرشفة الوصفة               |
| `409 RECIPE_ARCHIVED`                                                                                     |                                                      |
| `403 RECIPE_SCOPE_DENIED`                                                                                 | ما عندك صلاحية على وصفات الأم أو هالفرع              |

---

# 5. الاعتماد

```
draft ──submit──► pending_approval ──approve──► approved (الحالي)   القديم ► superseded
  ▲                    │
  └──reject / withdraw─┘   (reject بيرجع مسودة ومعها rejection_reason)
```

| Endpoint                                   | مين                          | Body                  | بيرجع                        |
| ------------------------------------------ | ---------------------------- | --------------------- | ---------------------------- |
| `POST /recipes/:id/versions/:vid/submit`   | اللي بيكتب الوصفة            | —                     | `VersionDetail`              |
| `POST /recipes/:id/versions/:vid/withdraw` | اللي بيكتب الوصفة            | —                     | `VersionDetail` (رجعت مسودة) |
| `POST /recipes/:id/versions/:vid/approve`  | رول من `approver_role_codes` | —                     | `RecipeDetail`               |
| `POST /recipes/:id/versions/:vid/reject`   | رول من `approver_role_codes` | `{ "reason": "..." }` | `VersionDetail`              |

**قبل التقديم والاعتماد بيتحقق من:**

- في مكوّن واحد على الأقل: `422 RECIPE_EMPTY`.
- الوصفة التحضيرية فيها مدخلات ومخرجات: `422 YIELD_DATA_REQUIRED`.
- الوصفات الفرعية معتمدة، وما في حلقات، والعمق لحد 5.

**مين بيعتمد:**

- لازم يكون رولُه من `approver_role_codes`، غير هيك `403 NOT_RECIPE_APPROVER { approver_roles }`.
- لوصفات الأم لازم الرول يكون على مستوى المطعم. لنسخة الفرع ممكن يكون على مستوى المطعم أو على هداك الفرع.
- اللي قدّم الطلب ما بيعتمده ولا بيرفضه: `403 SELF_APPROVAL_FORBIDDEN`.
- إذا الإصدار مش بانتظار الاعتماد: `409 VERSION_NOT_PENDING`.

### `GET /recipes/pending-approvals`

```json
[
  {
    "recipe_id": "uuid",
    "recipe_name": "تحضير مكدوس",
    "recipe_type": "prep",
    "branch_id": null,
    "branch_name": null,
    "version_id": "uuid",
    "version_no": 1,
    "submitted_by": "uuid",
    "submitted_by_name": "...",
    "submitted_at": "...",
    "is_new_recipe": true,
    "can_approve": false
  }
]
```

- `can_approve`: اعرضي زرّي اعتماد ورفض بس إذا `true`. بتكون `false` إذا رول المستخدم مش من المعتمدين، أو هو نفسه اللي قدّم الطلب.
- `is_new_recipe`: وصفة جديدة، مش تعديل.
- 💡 **للمقارنة قبل الاعتماد:** `GET /recipes/:id/cost-comparison` (القسم 8).

---

# 6. نسخ الفروع

### `POST /recipes/:id/branch-copies`

- الـbody: `{ "branch_id": "uuid" }`.
- بتنعمل نسخة للفرع من **الإصدار المعتمد** لوصفة الأم: وصفة جديدة فيها `branch_id` و`source_recipe_id`، والإصدار 1 مسودة بنفس المكوّنات.
- بعدها بتتعدّل وبتتقدّم وبتنعتمد زي أي وصفة.
- **وصفة الأم ما بتتأثر.** الفرع بيستعمل نسخته بعد ما تنعتمد، والفروع التانية بتضل على وصفة الأم.

| الخطأ                                              | متى                     |
| -------------------------------------------------- | ----------------------- |
| `422 NOT_HEAD_OFFICE_RECIPE`                       | نسخ من نسخة             |
| `422 NO_APPROVED_VERSION`                          | وصفة الأم لسا مش معتمدة |
| `409 DUPLICATE_ACTIVE_RECIPE`                      | الفرع عنده نسخة أصلاً   |
| `404 BRANCH_NOT_FOUND` / `403 RECIPE_SCOPE_DENIED` |                         |

---

# 8. التكلفة (جديد v1.1)

**كيف بتنحسب:**

- **المكوّن:** `base_qty × متوسط التكلفة المرجّح` للمادة بالمخزون.
- **المكوّن اللي هو ناتج وصفة تحضيرية معتمدة:** تكلفته بتطلع **من الوصفة التحضيرية** نفسها، من تحت لفوق (شجرة).
- **تكلفة الوحدة** (`cost_per_unit`) = المجموع ÷ المخرجات الفعلية (`total_output_qty`)، وإذا مش موجودة ÷ `yield_qty`. لوصفة المينو هاي **تكلفة الحصة**.
- **التحديث:** التكلفة **بتنحسب كل مرة بتطلبيها**، فلما يتغير سعر مادة بالمخزون بتتحدث لحالها.

### `GET /recipes/:id/cost?version_id=`

بدون `version_id` بترجع تكلفة الإصدار الحالي، وإذا ما في حالي بترجع المسودة.

```json
{
  "recipe_id": "uuid",
  "recipe_name": "برغر كلاسيك",
  "recipe_type": "menu",
  "version_id": "uuid",
  "version_no": 3,
  "version_status": "approved",
  "output_qty": "1.0000",
  "output_uom_code": "PIECE",
  "cost_total": "0.0840",
  "cost_per_unit": "0.0840",
  "cost_complete": false,
  "warnings": ["COST_MISSING"],
  "lines": [
    {
      "ingredient_id": "uuid",
      "inventory_item_id": "uuid",
      "item_name": "مكدوس",
      "is_optional": false,
      "base_qty": "0.060000",
      "base_uom_code": "KG",
      "unit_cost": "1.399300",
      "unit_cost_source": "sub_recipe",
      "line_cost": "0.0840",
      "sub_recipe": { "...": "نفس الشكل لوصفة المكدوس (شجرة)" }
    }
  ],
  "food_cost": [
    {
      "channel": "dine_in",
      "price": "3.5000",
      "food_cost_pct": "2.40",
      "level": "ok"
    }
  ],
  "thresholds": { "warning_pct": "30.00", "critical_pct": "40.00" }
}
```

- **`unit_cost_source`:**
  - `inventory_average`: من متوسط تكلفة المادة.
  - `sub_recipe`: من الوصفة التحضيرية، وتفصيلها بـ`sub_recipe`.
  - `missing`: المادة ما إلها تكلفة لسا.
- **`cost_complete: false`** مع تحذير `COST_MISSING` معناها في مكوّن بدون تكلفة، فالرقم أقل من الحقيقي. اعرضي تنبيه.
- **`food_cost`:** لوصفات المينو بس (للتحضيرية `null`)، وواحدة لكل قناة.
  - `food_cost_pct` = تكلفة الحصة ÷ سعر القناة × 100.
  - **نسخة الفرع** بتنحسب على أسعار الفرع.
  - **`level`:** `ok` / `warning` / `critical`، حسب حدود إعدادات المطبخ. لوّني حسبها.
  - **السعر المفتوح:** `price`، `food_cost_pct`، و`level` كلهم بيكونوا `null`.

### `GET /recipes/:id/cost-comparison`

للمعتمِد، قبل ما يعتمد:

```json
{ "current": { "...RecipeCost للإصدار الحالي" }, "proposed": { "...RecipeCost للمسودة أو اللي بانتظار الاعتماد" },
  "cost_per_unit_diff": "0.0420", "cost_per_unit_diff_pct": "100.00" }
```

- إذا ما في إصدار حالي، `current` بتكون `null`. وإذا ما في مسودة، `proposed` بتكون `null`.
- 💡 اعرضيهم جنب بعض، مع الفرق ونسبة تكلفة الطعام قبل وبعد.

### `POST /recipes/:id/cost/recalculate` (صلاحية `rcp.recipe.update`)

بيحسب تكلفة الإصدار الحالي وبيحفظ **لقطة**، وبيرجّع `RecipeCost`.

### `GET /recipes/:id/cost-snapshots`

```json
[
  {
    "id": "uuid",
    "recipe_id": "uuid",
    "version_id": "uuid",
    "version_no": 3,
    "reason": "approval",
    "cost_total": "0.0840",
    "cost_per_unit": "0.0840",
    "cost_complete": false,
    "computed_by": "uuid",
    "computed_at": "..."
  }
]
```

- `reason`:
  - `approval`: بتنحفظ لحالها مع كل اعتماد.
  - `manual_recalc`: من زر إعادة الحساب.

---

# 9. مكوّنات الإضافات (جديد v1.2)

كل خيار إضافة (مثلاً "جبنة" بمجموعة "إضافات البرغر") إله مكوّنات، و**بتنخصم من المخزون وقت البيع**.

- **`add`:** الإضافة بتزيد مادة، مثلاً جبنة إضافية بتنخصم.
- **`remove`:** الإضافة بتشيل مادة، مثلاً "بدون بصل" بتوفّر منها.
- ما في إصدارات ولا اعتماد هون، الحفظ مباشر زي المينو.

### `GET /recipes/modifier-options/:optionId/ingredients` (صلاحية `rcp.recipe.view`)

```json
{
  "modifier_option_id": "uuid",
  "option_name": "جبنة",
  "group_name": "إضافات البرغر",
  "lines": [
    {
      "id": "uuid",
      "inventory_item_id": "uuid",
      "item_name": "خيار",
      "direction": "add",
      "net_qty": "50.000000",
      "uom_id": "uuid",
      "uom_code": "G",
      "shrinkage_pct": "0.00",
      "base_qty": "0.050000",
      "base_uom_code": "KG",
      "unit_cost": "2.203900",
      "line_cost": "0.1102",
      "cost_missing": false
    },
    {
      "id": "uuid",
      "inventory_item_id": "uuid",
      "item_name": "بندورة",
      "direction": "remove",
      "net_qty": "20.000000",
      "uom_id": "uuid",
      "uom_code": "G",
      "shrinkage_pct": "10.00",
      "base_qty": "0.022222",
      "base_uom_code": "KG",
      "unit_cost": "0.000000",
      "line_cost": "0.0000",
      "cost_missing": true
    }
  ],
  "cost_added": "0.1102",
  "cost_removed": "0.0000",
  "net_cost": "0.1102"
}
```

- **`base_qty`:** الكمية بالوحدة الأساسية للمادة (بعد الفاقد)، وهي اللي رح تنخصم أو تتوفّر.
- **`net_cost`** = `cost_added − cost_removed`. 💡 اعرضيه جنب `price_delta` تبع الإضافة، عشان يبيّن إذا سعرها بيغطي تكلفتها.
- **`cost_missing: true`:** المادة ما إلها تكلفة لسا، فاعرضي تنبيه.
- إذا الخيار ما إله مكوّنات، `lines` بترجع فاضية.

### `PUT /recipes/modifier-options/:optionId/ingredients` (صلاحية `rcp.recipe.update`، مستوى المطعم)

```json
{
  "lines": [
    {
      "inventory_item_id": "uuid",
      "direction": "add",
      "net_qty": 50,
      "uom_id": "uuid-G"
    },
    {
      "inventory_item_id": "uuid",
      "direction": "remove",
      "net_qty": 20,
      "uom_id": "uuid-G",
      "shrinkage_pct": 10
    }
  ]
}
```

- **بتستبدل كل السطور مرة وحدة.** ابعتي القائمة كاملة كل مرة، و`lines: []` بتمسح الكل.
- الحد الأقصى 50 سطر. `shrinkage_pct` اختياري (من 0 لـ99.99).
- نفس الصنف بيصير يكون `add` و`remove` بنفس الوقت، بس **مش نفس الصنف بنفس الاتجاه مرتين**.
- بترجع نفس شكل الـ`GET`.

| الخطأ                                                                       | متى                                            |
| --------------------------------------------------------------------------- | ---------------------------------------------- |
| `404 MODIFIER_OPTION_NOT_FOUND`                                             |                                                |
| `422 DUPLICATE_INGREDIENT_LINE`                                             | نفس الصنف بنفس الاتجاه مرتين                   |
| `422 INGREDIENT_NOT_FOUND` / `UNIT_NOT_FOUND` / `CONVERSION_PATH_NOT_FOUND` | زي مكوّنات الوصفة                              |
| `400`                                                                       | `direction` غير `add` أو `remove`، أو حقل ناقص |

---

# 10. البدائل (جديد v1.2)

البديل معناه: إذا مادة بالوصفة خلصت، شو بنستعمل مكانها.

- **`conversion_ratio`:** كم وحدة أساسية من البديل مقابل وحدة وحدة من الأصلي. الافتراضي 1.
- **قاعدة الاعتماد:** إذا البديل أغلى من الأصلي بنسبة أكبر من `substitute_approval_pct` (من إعدادات المطبخ، حالياً 10%)، أو ما في تكلفة نقارن فيها، بيصير `pending_approval` وبيستنى اعتماد. غير هيك بينعتمد لحاله.
- **ما بينستعمل البديل إلا إذا `usable: true`**، يعني معتمد.

### `GET /recipes/:id/substitutes` (صلاحية `rcp.recipe.view`)

```json
[
  {
    "id": "uuid",
    "recipe_id": "uuid",
    "original_item_id": "uuid",
    "original_item_name": "خيار",
    "substitute_item_id": "uuid",
    "substitute_item_name": "Cost Test 2",
    "conversion_ratio": "0.650000",
    "status": "approved",
    "notes": null,
    "created_by": "uuid",
    "created_at": "...",
    "approved_by": null,
    "approved_at": "...",
    "original_cost": "2.203900",
    "substitute_cost": "2.147795",
    "cost_delta": "-0.056105",
    "cost_delta_pct": "-2.55",
    "usable": true
  }
]
```

- **`original_cost`:** تكلفة وحدة أساسية من الأصلي.
- **`substitute_cost`:** تكلفة كمية البديل اللي بتقابلها (التكلفة × `conversion_ratio`).
- **`cost_delta_pct`:** موجب يعني البديل أغلى. بيرجع **`null`** إذا وحدة من التكلفتين ناقصة.
- 💡 لوّني الحالة: معتمد بالأخضر، بانتظار الاعتماد بالبرتقالي.
- **`approved_by: null` مع `status: approved`** معناها انعتمد لحاله لأنه ضمن النسبة.

### `POST /recipes/:id/substitutes` (صلاحية `rcp.recipe.update` على نطاق الوصفة)

```json
{
  "original_item_id": "uuid",
  "substitute_item_id": "uuid",
  "conversion_ratio": 0.65,
  "notes": "..."
}
```

- `conversion_ratio` و`notes` اختياريين.
- `original_item_id` لازم يكون من مكوّنات الإصدار الحالي أو المسودة المفتوحة.
- بترجع `201` مع عنصر بنفس شكل القائمة.

### `POST /recipes/:id/substitutes/:substituteId/approve`

- مسموحة **بس للأدوار المعتمِدة** بإعدادات المطبخ (`approver_role_codes`)، على مستوى المطعم أو نفس فرع الوصفة.
- **اللي أضاف البديل ما بيقدر يعتمده بنفسه.**
- بترجع العنصر المحدّث (`status: approved`، `usable: true`).
- 💡 اعرضي زر "اعتماد" بس للبدائل `pending_approval`.

### `DELETE /recipes/:id/substitutes/:substituteId` (صلاحية `rcp.recipe.update`)

بترجع القائمة المحدّثة.

| الخطأ                                           | متى                                 |
| ----------------------------------------------- | ----------------------------------- |
| `404 RECIPE_NOT_FOUND` / `SUBSTITUTE_NOT_FOUND` | البديل مش موجود أو تابع لوصفة تانية |
| `422 INVALID_SUBSTITUTE_SELF_REFERENCE`         | البديل هو نفس الصنف الأصلي          |
| `422 NOT_A_RECIPE_INGREDIENT`                   | الصنف الأصلي مش من مكوّنات الوصفة   |
| `422 INGREDIENT_NOT_FOUND`                      | البديل مش موجود أو مؤرشف            |
| `409 DUPLICATE_SUBSTITUTE`                      | نفس البديل لنفس الصنف موجود أصلاً   |
| `409 SUBSTITUTE_NOT_PENDING`                    | اعتماد بديل معتمد أصلاً             |
| `409 RECIPE_ARCHIVED`                           |                                     |
| `403 RECIPE_SCOPE_DENIED`                       | ما عندك صلاحية على هالوصفة          |
| `403 NOT_RECIPE_APPROVER { approver_roles }`    | دورك مش من المعتمِدين               |
| `403 SELF_APPROVAL_FORBIDDEN`                   |                                     |

---

# 7. ملخص الـEndpoints

| Method                | Path                                                                                 | الصلاحية                                   |
| --------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------ |
| GET / PUT             | `/recipes/settings`                                                                  | settings.view / settings.configure(\_cost) |
| GET                   | `/recipes` · `/recipes/:id` · `/recipes/pending-approvals`                           | recipe.view                                |
| GET                   | `/recipes/ingredient-options`                                                        | recipe.update                              |
| POST                  | `/recipes`                                                                           | recipe.create (مستوى المطعم)               |
| PATCH                 | `/recipes/:id`                                                                       | recipe.update                              |
| POST                  | `/recipes/:id/archive` · `/recipes/:id/branch-copies`                                | recipe.update                              |
| GET / POST            | `/recipes/:id/versions`                                                              | view / update                              |
| GET / PATCH / DELETE  | `/recipes/:id/versions/:vid`                                                         | view / update                              |
| POST                  | `/recipes/:id/versions/:vid/submit` · `/withdraw`                                    | recipe.update                              |
| POST                  | `/recipes/:id/versions/:vid/approve` · `/reject`                                     | الإعدادات (approver roles)                 |
| POST / PATCH / DELETE | `/recipes/:id/versions/:vid/ingredients[/:ingredientId]`                             | recipe.update                              |
| GET                   | `/recipes/:id/cost` · `/recipes/:id/cost-comparison` · `/recipes/:id/cost-snapshots` | recipe.view                                |
| POST                  | `/recipes/:id/cost/recalculate`                                                      | recipe.update                              |
| GET / PUT             | `/recipes/modifier-options/:optionId/ingredients`                                    | recipe.view / recipe.update (مستوى المطعم) |
| GET / POST            | `/recipes/:id/substitutes`                                                           | recipe.view / recipe.update                |
| DELETE                | `/recipes/:id/substitutes/:substituteId`                                             | recipe.update                              |
| POST                  | `/recipes/:id/substitutes/:substituteId/approve`                                     | الإعدادات (approver roles)                 |
