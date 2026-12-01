# عقد الواجهة — Q2_RECIPES_PRD: تحسينات الوصفات (RCP v1.4 + v1.5) وإعدادات أوامر الإنتاج

**رقم نسخة العقد:** `RCP Contract v1.6` (يرد على `962bce7a-recipes-requests.md`).
البادئة `/api/v1`، كل المسارات تحتاج JWT، الأخطاء بصيغة `{ "code": "...", "message": "..." }`.
**كل التغييرات additive ما عدا بند واحد BREAKING** (تأكيد PIN عند تسجيل الصرف، القسم 6).
الـmigration: `20261109200000_recipes_names_prd_settings`، الـseed: `094`.

---

## 0. ملخص التغييرات

| # | التغيير | النوع |
|---|---|---|
| 1 | `names` (اسم الوصفة بكل لغة) إرسالاً واستلاماً + `recipe_names` في الردود | additive |
| 2 | `open_version.can_approve` في `GET /recipes/:id` | additive |
| 3 | `can_approve` على كل بديل في `GET /recipes/:id/substitutes` | additive |
| 4 | `portion_uom_code` في `VersionDetail` | additive |
| 5 | إعدادات الإنتاج: استراتيجية الصرف FEFO/FIFO، نسبة التسامح، قاعدة الـPIN | additive (حقول جديدة بنفس المسار) |
| 6 | تأكيد `picked_by` بـPIN عند تسجيل بند الصرف + قفل بعد 5 محاولات + مسار فك القفل | **BREAKING** (حقل `pin` مطلوب افتراضياً) |
| 7 | تصدير الوصفات (data-io) صار يحتوي المكونات | additive (أعمدة وورقة جديدة) |

---

## 1. اسم الوصفة بكل لغة `names`

### الإرسال
`POST /recipes` و`PATCH /recipes/:id` (الصلاحيات كما هي: `rcp.recipe.create` / `rcp.recipe.update`):

```json
{ "names": { "ar": "صلصة طماطم", "en": "Tomato sauce" } }
```

- نفس قواعد `names` بالمينو بالزبط (نفس الكود `MenuLocaleService`):
  - اللغات المسموحة = `menu_languages` فقط (إعدادات المطعم، لغة أو لغتين).
  - اللغة الأولى إجبارية عند الإنشاء، وعند التعديل تبقى كما هي إذا ما انبعتت.
  - بالتعديل ابعتي اللغة اللي تغيّرت بس. `null` أو `""` بيمسح تلك اللغة (ما بتنمسح الأولى: بيطلع `PRIMARY_NAME_REQUIRED`).
  - الحد 150 حرف لكل لغة.
- `name` القديم لسا شغّال = اللغة الأولى. بالإنشاء ممكن تبعتي `name` أو `names` أو الاثنين. `name` لحاله بيحدّث اللغة الأولى فقط.
- `POST /recipes`: `name` صار اختيارياً بالـDTO بس لازم واحد من `name` / `names` وإلا `422 PRIMARY_NAME_REQUIRED`.
- `PATCH /recipes/:id`: جسم فاضي → `422 NOTHING_TO_UPDATE`.

| الكود | HTTP | الحالة |
|---|---|---|
| `LANGUAGE_NOT_ENABLED` | 422 | لغة مش من `menu_languages` (الرد فيه `menu_languages`) |
| `TEXT_TOO_LONG` | 422 | أكتر من 150 حرف (`language`, `max_length`) |
| `INVALID_TRANSLATION` | 422 | القيمة مش نص ولا null |
| `PRIMARY_NAME_REQUIRED` | 422 | اللغة الأولى فاضية |
| `NOTHING_TO_UPDATE` | 422 | `PATCH` بدون `name` ولا `names` |

### الاستلام
- **`name` + `names`** (`{ "ar": "...", "en": "..." }`): قائمة الوصفات `GET /recipes`، التفاصيل `GET /recipes/:id` (وكل الردود اللي بترجّع RecipeDetail)، بعد الإنشاء/التعديل.
- **`recipe_names`** (نفس الشكل) جنب `recipe_name` بكل مكان فيه اسم وصفة:
  - `GET /recipes/pending-approvals` (كل عنصر)
  - `GET /recipes/:id/cost` (الجذر وكل `lines[].sub_recipe`) و`cost-comparison`
  - `GET /recipes/cost-report` (كل صف في `rows`)
  - الدفعات: `GET /recipes/production`, `GET /recipes/production/:id`, `GET /recipes/production/preview`
  - أوامر الإنتاج: `GET /recipes/production-orders` و`/:id`
  - `GET /recipes/:id/spec-card`
  - الإشعارات: `params.recipe_names` لأنواع `recipe.approval_pending`, `recipe.approved`, `recipe.rejected`, `recipe.substitute_pending`, `recipe.substitute_approved`, `recipe.substitute_rejected`.
- الحقول القديمة (`name`, `recipe_name`) ما تغيّرت.
- لسا بدون `recipe_names`: عرض التوفر (auto-86) وعرض مسببات الحساسية (قيد التأجيل).
- فرع نسخة من وصفة الإدارة بينسخ `names`.
- `GET /recipes?search=` بيدوّر بكل اللغات.
- لما المالك بيغيّر لغات المينو: `name` بيتبع اللغة الأولى الجديدة (إذا مملوءة)، و`missing_primary_names.recipes` بيرجع عدد الوصفات الناقصة اللغة الأولى (بنفس مكان باقي العدّادات).

---

## 2. `can_approve` على الوصفة

`GET /recipes/:id` → `open_version.can_approve` (boolean):

```json
{ "open_version": { "id": "...", "status": "pending_approval", "can_approve": true } }
```

- `true` فقط إذا: الإصدار `pending_approval` **و** دور المستخدم من `approver_role_codes` (إعدادات المطبخ) على مستوى المطعم (tenant) **و** مش هو اللي قدّم.
- غير هيك `false` (مسودة، أو المقدِّم نفسه، أو دور بدون صلاحية اعتماد).
- بدون إصدار مفتوح: `open_version: null`.
- نفس الحقل بترجعه الردود اللي بترجّع RecipeDetail: إنشاء، تعديل الاسم، أرشفة، `revert-to-head-office`، حذف إصدار، `approve`، `branch-copies`.
- لا تغيير على `pending-approvals` (`can_approve` هناك موجود من قبل).

## 3. `can_approve` على البدائل

`GET /recipes/:id/substitutes` → على كل عنصر:

```json
{ "id": "...", "status": "pending_approval", "can_approve": true, "usable": false }
```

- `true` فقط إذا: `status = pending_approval` **و** المستخدم من المعتمِدين (مستوى المطعم) **و** مش هو اللي أضاف البديل.
- بقية الحالات `false` (approved / rejected / المضيف نفسه / دور بدون صلاحية).
- نفس الحقل بردود `POST /recipes/:id/substitutes`, `/approve`, `/reject`, `DELETE`.
- الأخطاء الحالية لم تتغيّر: `403 NOT_RECIPE_APPROVER`, `403 SELF_APPROVAL_FORBIDDEN`, `409 SUBSTITUTE_NOT_PENDING`.

## 4. `portion_uom_code`

على كل `VersionDetail` (تفاصيل الوصفة `current_version`/`open_version`، `GET /recipes/:id/versions/:versionId`، وردود المكونات والإصدارات):

```json
{ "portion_size": "250.0000", "portion_uom_id": "...", "portion_uom_code": "G" }
```

`null` إذا ما في حصة. (`yield_uom_code` موجود من قبل.)

---

## 5. إعدادات الإنتاج (FR-PRD-010 / BR-PRD-02)

### المسارات (نفس المسارات الحالية)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/recipes/production-config/settings` | `prd.order.view` |
| POST | `/recipes/production-config/settings` | `prd.config.manage` (صارت لمدير المطبخ `KITCHEN_MANAGER` كمان) |

### الرد (قائمة صفوف: صف المطعم `branch_id: null` + صف لكل فرع له إعدادات)
```json
[{
  "branch_id": null,
  "rework_approval_threshold": "50.0000",
  "pick_strategy": null,
  "require_pick_pin": null,
  "default_tolerance_pct": null,
  "effective_pick_strategy": "fefo",
  "effective_require_pick_pin": true,
  "effective_tolerance_pct": "5.0000"
}]
```
- `pick_strategy`: `"fefo"` (الأقرب انتهاءً أولاً) أو `"fifo"` (الأقدم استلاماً أولاً). `null` = يورث من صف المطعم، وإذا ما في فـ`fefo`.
- `default_tolerance_pct`: نسبة التسامح الافتراضية للمطعم (أو للفرع إذا الصف لفرع). **صفر أو أكثر بدون سقف أعلى.** `null` = غير مضبوطة، يُستخدم الافتراضي 5%. بتنحفظ كصف `tenant` (أو `branch`) في `GET /recipes/production-config/tolerances` فأسبقية التسامح ما تغيّرت: وصفة > فئة > فرع > المطعم > النظام 5%.
- `require_pick_pin`: `true`/`false`/`null` (الافتراضي الفعلي `true`) — القسم 6.
- الحقول `effective_*` جاهزة للعرض (قيمة الصف، وإلا قيمة صف المطعم، وإلا الافتراضي).

### الإرسال (patch: ابعتي اللي بتغيّره بس، `null` بيمسح)
```json
{ "branch_id": "<اختياري: بدونه صف المطعم>", "pick_strategy": "fifo", "default_tolerance_pct": 12.5, "require_pick_pin": true, "rework_approval_threshold": 100 }
```
- `rework_approval_threshold` صار اختيارياً (كان مطلوباً). جسم بدون أي إعداد → `422 NOTHING_TO_UPDATE`.
- تحقق: `pick_strategy` ∈ {fefo, fifo, null}؛ `default_tolerance_pct` رقم ≥ 0 (حتى 4 منازل) أو null؛ `require_pick_pin` boolean أو null → خطأ `400` من الـvalidation.
- `POST /recipes/production-config/tolerances`: الحد الأعلى لـ`tolerance_pct` صار بلا سقف عملي (كان 100)، الصفر مسموح.

### أين تُطبَّق الاستراتيجية
- اقتراح الدفعات في قائمة الصرف عند `start` (وبتنحفظ لقطة على الأمر: حقل `pick_strategy` في تفاصيل الأمر وقائمته).
- خصم المخزون عند `commit` الأمر (باللقطة المحفوظة عند البدء).
- `POST /recipes/production` (دفعة سريعة): حسب إعداد فرع المستودع.
- إعادة التصنيع (rework): حسب إعداد فرع المستودع.
- الدفعات المنتهية أو المحظورة تُتجاهل دائماً. تغيير الإعداد لا يأثر على لقطة أمر بدأ.

---

## 6. تأكيد PIN لمن نفّذ الصرف (BR-PRD-12) — **BREAKING**

`POST /recipes/production-orders/:id/pick-lines/:lineId/pick` (الصلاحية `prd.order.create`).

```json
{ "picked_qty": 1.5, "picked_by": "<userId اختياري>", "pin": "4821", "override_note": "..." }
```

- `picked_by` الافتراضي المستخدم الحالي. `pin` = PIN **صاحب `picked_by`** (نفس PIN الـPOS: يُضبط من `POST /pos/auth/pin`، 4 إلى 8 أرقام).
- **`pin` مطلوب:** (أ) دائماً إذا `picked_by` مستخدم تاني (جهاز مطبخ مشترك)، (ب) وللمستخدم الحالي نفسه ما دام `effective_require_pick_pin = true` (الافتراضي). إذا الإعداد `false` الصرف الذاتي بدون PIN، والصرف نيابةً عن غيرك يطلب PIN الغير دائماً.
- **BREAKING:** شاشة الصرف لازم تطلب PIN من العامل (أو تُطفئ `require_pick_pin` من الإعدادات مؤقتاً للصرف الذاتي). الجسم القديم `{}` بيطلع `422 PIN_REQUIRED` طالما القاعدة شغّالة.
- بند الصرف بعد النجاح: `picked_by`, `picked_by_name`, `picked_at`, **`pin_confirmed_at`** (جديد، null إذا ما استُخدم PIN).

| الكود | HTTP | الحالة |
|---|---|---|
| `PIN_REQUIRED` | 422 | ما انبعت `pin` (الرد فيه `picked_by`) |
| `PIN_INVALID_FORMAT` | 422 | مش 4–8 أرقام |
| `PICKED_BY_NOT_FOUND` | 422 | مستخدم غير موجود |
| `PICKED_BY_INACTIVE` | 422 | المستخدم غير فعّال |
| `PICKED_BY_NO_PIN` | 422 | المستخدم ما عنده PIN (يضبطه من إدارة PIN الـPOS) |
| `PICKED_BY_NOT_IN_BRANCH` | 422 | المستخدم مش من فرع الأمر (التعيين على مستوى المطعم بيقبل) |
| `INVALID_PIN` | 401 | PIN غلط، الرد فيه `attempts_left` |
| `PIN_LOCKED` | 423 | 5 محاولات غلط → قفل 5 دقائق للمستخدم، الرد فيه `locked_until` و`retry_after_seconds` |
| `PICK_LINE_NOT_FOUND` | 404 | (موجود من قبل) |
| `INVALID_ORDER_STATE` | 409 | (موجود من قبل) |

ملاحظة: PIN صحيح قبل المحاولة الخامسة بيصفّر العداد. محاولة بـlineId غلط مع PIN صحيح بتنسجّل كمحاولة ناجحة (محدودية معروفة).

### فك القفل — مسار جديد
`POST /recipes/production-config/pin-locks/:userId/reset` — الصلاحية **`prd.pick.reset_lock`** (OWNER، GENERAL_MANAGER، KITCHEN_MANAGER، BRANCH_MANAGER) — بدون جسم.
الرد `200 { "user_id": "...", "cleared": 5 }`.

---

## 7. تصدير الوصفات مع المكونات (data-io)

- `GET /exports/recipes` (data-io، xlsx أو csv، صلاحية `rcp.recipe.view`، مقيّد بنطاق الفروع) صار له مُصدِّر خاص:
  - **الورقة 1 (الوصفات):** أعمدة مستورد الوصفات نفسها: `recipe_type, name, menu_item_sku, output_item_sku, yield_qty, yield_uom_code, expected_yield_pct, total_input_qty, total_output_qty, portion_size, portion_uom_code, portion_tolerance_pct, notes, ingredients`. عمود `ingredients` بصيغة `SKU:الكمية:الوحدة:الفاقد` مفصولة بـ`;` ومعه `name_<لغة>` للّغة الثانية، و`status, version_no, version_status, branch_code, ingredient_count`.
  - **الورقة 2 (Ingredients):** صف لكل مكون: `recipe_type, recipe_name, branch_code, version_no, line_no, ingredient_sku, ingredient_name, net_qty, uom_code, shrinkage_pct, gross_qty, base_qty, is_optional, notes`.
  - الإصدار المصدَّر: المعتمَد الحالي، وإلا المسودة/المنتظِر. فلاتر: `branch_id`, `recipe_type` (menu|prep), `status` (الافتراضي غير المؤرشفة). السقف 20000 وصفة (`X-Export-Truncated`).
- ملف الورقة 1 يُستورد من جديد بمستورد الوصفات (يقرأ `ingredients` وأعمدة `name_<لغة>`)؛ الاستيراد ينشئ مسودات فقط ولا يعدّل وصفة موجودة. علم `is_optional` موجود بالورقة 2 فقط.
- `GET /recipes/export` (JSON/CSV، `rcp.recipe.export`): بقي كما هو، والـJSON يحمل `names` الآن (وكذلك استيراد JSON يقرؤه).

---

## 8. ما تأجّل / حدود معروفة
- لم يُشغَّل أي كود (لا npm ولا قاعدة بيانات). خطة الاختبار في `briefs/Q2_RECIPES_PRD_TESTPLAN.md`.
- `recipe_names` غير موجود بعد في عرض التوفر (auto-86) ومسببات الحساسية.
- تجاوز الدفعة يدوياً عند الصرف (BR-PRD-02) غير مبني؛ الاقتراح والخصم حسب الاستراتيجية.
- الأعمدة `name_<لغة>` غير مدرجة في قالب الاستيراد المولَّد (تُقرأ إذا وُجدت في الملف).
