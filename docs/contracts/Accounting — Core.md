# Accounting — Core (المحاسبة الأساسية) — Contract v1.0

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**نوع الملف:** كونتراكت جديد كامل (شجرة الحسابات، الربط، السنة المالية والفترات، القيود)
**التاريخ:** 2026-10-01
**المتطلبات:** FR-ACC-001، 002، 003، 004، 007، 008، 009، 025 + قرارات التيم ليدر

---

# 0. الفكرة باختصار

- **شجرة الحسابات:** الأونر بيختار مرة وحدة يا **شجرة مطعم جاهزة** يا **يبنيها بنفسه**، وبالحالتين بيقدر يعدّل.
- **الربط (Mapping):** النظام بيعرف من خلاله على أي حساب يسجّل القيود التلقائية (المخزون، تكلفة المبيعات، الهدر…).
- **السنة المالية:** 12 شهر، والأونر بيحدد شهر البداية. كل شهر فترة، والفترة بتضل قابلة للتعديل **شهرين** بعد ما تخلص، وبعدها بتنقفل نهائياً.
- **القيود:** القيد اليدوي بيمر بـ: مسودة ← تقديم ← اعتماد (مرحّل). القيد المرحّل **ما بيتعدّل ولا بينحذف**، والتصحيح بيصير **بقيد عكسي**.
- **كل المحاسبة للأم بس.** الفروع ما بتشوف ولا بتعدّل إشي، حتى التقارير الخاصة فيها بتظهر بالأم بس.

---

# 1. قواعد عامة

| الموضوع             | القاعدة                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| المصادقة            | `Authorization: Bearer <access_token>` بكل الطلبات                                                          |
| النطاق              | كل الـendpoints على مستوى المطعم (tenant). مستخدم دوره على فرع بس بياخد `403`                               |
| المبالغ بالطلب      | **أرقام** (`500`، `12.75`)، أقصى حد 4 خانات عشرية                                                           |
| المبالغ بالرد       | **نصوص** بـ4 خانات: `"500.0000"`. لا تحوّلوها لـfloat بالحسابات، استخدموا مكتبة decimal أو اعرضوها زي ما هي |
| التواريخ            | `YYYY-MM-DD` (مثلاً `2026-10-01`)                                                                           |
| الأوقات             | ISO 8601 UTC (`2026-10-01T12:39:39.193Z`)                                                                   |
| شكل الخطأ           | `{ "code": "ERROR_CODE", "message": "...", ...تفاصيل }`                                                     |
| أخطاء الـvalidation | `400` بالشكل الافتراضي تبع Nest (`message` مصفوفة). أي حقل زيادة مش بالكونتراكت = `400`                     |
| بعد إضافة صلاحيات   | المستخدم لازم يعمل **login من جديد**                                                                        |

---

# 2. الصلاحيات

| الصلاحية                          | لشو                                    | OWNER | ACCOUNTANT |
| --------------------------------- | -------------------------------------- | :---: | :--------: |
| `acc.chart-of-accounts.view`      | عرض الشجرة                             |  ✅   |     ✅     |
| `acc.chart-of-accounts.configure` | تهيئة الشجرة، إضافة وتعديل الحسابات    |  ✅   |     ❌     |
| `acc.account-mapping.configure`   | عرض الربط وتعديله                      |  ✅   |     ❌     |
| `acc.settings.configure`          | إعدادات السنة المالية والاعتماد الذاتي |  ✅   |     ❌     |
| `acc.period.view`                 | عرض الإعدادات والفترات                 |  ✅   |     ✅     |
| `acc.period.update`               | إقفال فترة                             |  ✅   |     ✅     |
| `acc.period.approve`              | إعادة فتح فترة                         |  ✅   |     ❌     |
| `acc.journal-entry.view`          | عرض القيود                             |  ✅   |     ✅     |
| `acc.journal-entry.create`        | إنشاء وتعديل وحذف المسودات وتقديمها    |  ✅   |     ✅     |
| `acc.journal-entry.approve`       | اعتماد القيود أو رفضها                 |  ✅   |     ✅     |
| `acc.journal-entry.void`          | عكس القيود المرحّلة                    |  ✅   |     ✅     |

> اخفوا الأزرار حسب الصلاحيات اللي بترجع مع المستخدم، بس الباك هو اللي بيقرر بالآخر.

---

# 3. شجرة الحسابات

## 3.1 كائن الحساب (Account)

```json
{
  "id": "c3970fdf-fc0d-4fbd-8cfe-81ad5b81e3b9",
  "code": "1101",
  "name": "الصندوق",
  "account_type": "asset",
  "normal_balance": "debit",
  "parent_account_id": "cfb9cd31-676d-4f1e-adde-b68c8388b62a",
  "level": 3,
  "is_postable": true,
  "is_system": false,
  "is_active": true,
  "created_at": "2026-10-01T10:21:17.275Z",
  "created_by": "USER_UUID",
  "updated_at": null,
  "updated_by": null
}
```

| الحقل            | المعنى                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `account_type`   | `asset` أصول · `liability` خصوم · `equity` حقوق ملكية · `revenue` إيرادات · `expense` مصروفات |
| `normal_balance` | `debit` أو `credit`. بيتحدد تلقائياً من النوع                                                 |
| `level`          | من 1 لـ5. المستوى 1 هو الجذر                                                                  |
| `is_postable`    | `true` = حساب فرعي بنسجّل عليه. `false` = حساب أب (مجموع اللي تحته) وما بنسجّل عليه           |
| `is_system`      | `true` للحسابات الرئيسية الخمسة (الجذور). اسمها بيتغيّر بس، ما بتتعطّل                        |

**الأكواد:** الجذر رقم واحد (1 أصول، 2 خصوم، 3 حقوق ملكية، 4 إيرادات، 5 مصروفات). المستوى الثاني = كود الأب + رقم (`11`). المستوى الثالث وما بعد = كود الأب + رقمين (`1101`، `110201`).

---

## 3.2 حالة الشجرة

### GET `/accounting/accounts/status`

**الصلاحية:** `acc.chart-of-accounts.view`

```json
{
  "initialized": false,
  "accounts_count": 0,
  "unmapped_keys": [
    "inventory",
    "inventory_in_transit",
    "accounts_payable",
    "cogs",
    "waste_expense",
    "inventory_adjustment",
    "opening_balances",
    "retained_earnings"
  ]
}
```

- `initialized: false` → اعرضوا شاشة **"تهيئة شجرة الحسابات"**.
- `unmapped_keys` مش فاضية → اعرضوا تنبيه إنه في حسابات نظامية مش مربوطة، لأنه القيود التلقائية رح تفشل.

---

## 3.3 تهيئة الشجرة (مرة وحدة)

### POST `/accounting/accounts/initialize`

**الصلاحية:** `acc.chart-of-accounts.configure`

```json
{ "mode": "template" }
```

| `mode`     | شو بيصير                                                |
| ---------- | ------------------------------------------------------- |
| `template` | شجرة مطعم جاهزة (27 حساب) + الربط الافتراضي كامل        |
| `empty`    | الحسابات الرئيسية الخمسة بس، والأونر بيكمّل ويربط بنفسه |

**الرد `201`:** نفس شكل `status`.

| الخطأ                       | HTTP | متى                   |
| --------------------------- | ---- | --------------------- |
| `CHART_ALREADY_INITIALIZED` | 409  | الشجرة متهيّئة من قبل |

<details>
<summary>الشجرة الجاهزة (template)</summary>

```text
1 الأصول
  11 الأصول المتداولة
    1101 الصندوق · 1102 البنك · 1103 المخزون · 1104 بضاعة بالطريق
2 الخصوم
  21 الخصوم المتداولة
    2101 ذمم موردين · 2102 ضريبة مبيعات مستحقة
3 حقوق الملكية
  31 رأس المال والأرباح
    3101 رأس المال · 3102 أرباح محتجزة · 3103 أرصدة افتتاحية
4 الإيرادات
  41 إيرادات المبيعات → 4101 المبيعات
5 المصروفات
  51 تكلفة المبيعات → 5101 تكلفة المبيعات
  52 الهدر والفروقات → 5201 مصروف هدر · 5202 فروقات المخزون
  53 المصاريف التشغيلية → 5301 رواتب · 5302 إيجار
```

</details>

---

## 3.4 عرض الحسابات

### GET `/accounting/accounts`

**الصلاحية:** `acc.chart-of-accounts.view`

| Query          | النوع          | المعنى                                                                              |
| -------------- | -------------- | ----------------------------------------------------------------------------------- |
| `tree`         | `true`/`false` | `true` → شجرة متداخلة (كل حساب فيه `children`). الافتراضي قائمة مسطّحة مرتبة بالكود |
| `search`       | نص             | بحث بالكود أو الاسم                                                                 |
| `account_type` | `asset`…       | فلتر بالنوع                                                                         |
| `is_active`    | `true`/`false` |                                                                                     |
| `is_postable`  | `true`/`false` | **`true` لقائمة اختيار الحساب بسطر القيد** (الحسابات الفرعية بس)                    |

**الرد:** مصفوفة `Account`. ومع `tree=true` كل عنصر فيه `"children": [...]`.

> ⚠️ مع `tree=true` استخدموه بدون فلاتر، لأنه لو فلترتوا ممكن يطلع حساب بدون أبوه.

### GET `/accounting/accounts/:id`

**الرد:** `Account` · **404** `ACCOUNT_NOT_FOUND`

---

## 3.5 إضافة حساب

### GET `/accounting/accounts/next-code?parent_account_id=UUID`

**الصلاحية:** `acc.chart-of-accounts.configure`

```json
{ "code": "1105" }
```

استخدموه لتعبّوا حقل الكود مسبقاً بالفورم.

### POST `/accounting/accounts`

**الصلاحية:** `acc.chart-of-accounts.configure`

```json
{
  "parent_account_id": "cfb9cd31-676d-4f1e-adde-b68c8388b62a",
  "name": "صندوق فرعي",
  "code": "1105",
  "account_type": "asset"
}
```

| الحقل               | إلزامي | القواعد                                                  |
| ------------------- | :----: | -------------------------------------------------------- |
| `parent_account_id` |   ✅   | ما بنفع تعملوا جذر جديد. الجذور الخمسة بتنعمل مع التهيئة |
| `name`              |   ✅   | لحد 200 حرف                                              |
| `code`              |   ❌   | أرقام بس. لو ما انبعت بياخد الكود الجاي تلقائياً         |
| `account_type`      |   ❌   | للتأكيد بس، ولازم يساوي نوع الأب                         |

**الرد `201`:** `Account`.

- الحساب الجديد **بياخد نوع أبوه** وجهته الطبيعية.
- **الأب بيصير `is_postable: false` تلقائياً.**

| الخطأ                          | HTTP | متى                                                 |
| ------------------------------ | ---- | --------------------------------------------------- |
| `PARENT_ACCOUNT_NOT_FOUND`     | 404  | الأب مش موجود                                       |
| `PARENT_ACCOUNT_INACTIVE`      | 422  | الأب معطّل                                          |
| `PARENT_ACCOUNT_HAS_ENTRIES`   | 409  | الأب عليه قيود، فما بينفع يصير حساب أب              |
| `MAX_ACCOUNT_LEVEL_EXCEEDED`   | 422  | الأب بالمستوى 5                                     |
| `ACCOUNT_TYPE_MISMATCH`        | 422  | `account_type` غير نوع الأب                         |
| `ACCOUNT_CODE_OUT_OF_RANGE`    | 422  | الكود ما بيبلش برقم النوع (مثلاً حساب أصول كوده 2…) |
| `ACCOUNT_CODE_DUPLICATE`       | 409  | الكود مستخدم                                        |
| `ACCOUNT_CODE_RANGE_EXHAUSTED` | 409  | خلصت الأكواد المتاحة تحت هالأب                      |

---

## 3.6 تعديل حساب

### PATCH `/accounting/accounts/:id`

**الصلاحية:** `acc.chart-of-accounts.configure`

```json
{ "name": "الصندوق الرئيسي", "is_active": false }
```

- بيتعدّل **الاسم** و**التفعيل** بس. الكود والنوع والأب ما بيتغيّروا.
- **ما في حذف للحسابات**، في تعطيل بس.

| الخطأ                         | HTTP | متى                                              |
| ----------------------------- | ---- | ------------------------------------------------ |
| `NOTHING_TO_UPDATE`           | 400  | ما في تغيير                                      |
| `SYSTEM_ACCOUNT_LOCKED`       | 409  | تعطيل حساب رئيسي (جذر)                           |
| `ACCOUNT_IS_MAPPED`           | 409  | تعطيل حساب مربوط بالنظام. لازم تغيّروا الربط أول |
| `ACCOUNT_HAS_ACTIVE_CHILDREN` | 409  | تعطيل أب تحته حسابات فعّالة                      |
| `PARENT_ACCOUNT_INACTIVE`     | 422  | تفعيل حساب أبوه معطّل                            |
| `ACCOUNT_NOT_FOUND`           | 404  |                                                  |

---

# 4. ربط الحسابات النظامية (Mapping)

**الصلاحية لكل الـendpoints:** `acc.account-mapping.configure`

| `mapping_key`          | المعنى                | بالشجرة الجاهزة |
| ---------------------- | --------------------- | --------------- |
| `inventory`            | المخزون               | 1103            |
| `inventory_in_transit` | بضاعة بالطريق         | 1104            |
| `accounts_payable`     | ذمم الموردين          | 2101            |
| `cogs`                 | تكلفة المبيعات        | 5101            |
| `waste_expense`        | مصروف الهدر           | 5201            |
| `inventory_adjustment` | فروقات المخزون والجرد | 5202            |
| `opening_balances`     | الأرصدة الافتتاحية    | 3103            |
| `retained_earnings`    | الأرباح المحتجزة      | 3102            |

### GET `/accounting/account-mappings`

```json
[
  {
    "mapping_key": "inventory",
    "label": "Inventory",
    "default": {
      "account_id": "c46fdd02-720e-4acb-97dc-c52fc61232a7",
      "account_code": "1103",
      "account_name": "المخزون"
    },
    "branch_overrides": [
      {
        "branch_id": "BRANCH_UUID",
        "account_id": "ACCOUNT_UUID",
        "account_code": "1105",
        "account_name": "مخزون فرع الزرقاء"
      }
    ]
  }
]
```

- `default: null` → المفتاح مش مربوط، فالقيود التلقائية تبعته رح تفشل. اعرضوه بلون تحذير.
- `branch_overrides` → ربط خاص بفرع معيّن، وهو بيغلب الربط العام لهداك الفرع.
- `label` إنجليزي، فترجموه بالفرونت حسب `mapping_key`.

### PUT `/accounting/account-mappings/:mappingKey`

```json
{ "account_id": "ACCOUNT_UUID", "branch_id": "BRANCH_UUID" }
```

- بدون `branch_id` بيعدّل **الربط العام**. ومع `branch_id` بيعمل أو بيعدّل **ربط الفرع**.
- بيأثر على القيود **الجاية بس**.
- **الرد:** عنصر واحد بنفس شكل القائمة.

### DELETE `/accounting/account-mappings/:mappingKey?branch_id=UUID`

بيحذف ربط الفرع، والفرع بيرجع للربط العام. **الرد:** العنصر بعد الحذف.

| الخطأ                   | HTTP | متى                                      |
| ----------------------- | ---- | ---------------------------------------- |
| `MAPPING_KEY_NOT_FOUND` | 404  | مفتاح مش موجود (الرد فيه `allowed_keys`) |
| `ACCOUNT_NOT_FOUND`     | 404  |                                          |
| `ACCOUNT_NOT_POSTABLE`  | 422  | الحساب أب أو معطّل                       |
| `BRANCH_NOT_FOUND`      | 404  |                                          |
| `MAPPING_NOT_FOUND`     | 404  | حذف ربط فرع مش موجود                     |

---

# 5. إعدادات المحاسبة

### GET `/accounting/settings`

**الصلاحية:** `acc.period.view`

```json
{
  "is_configured": true,
  "fiscal_year_start_month": 1,
  "posting_grace_months": 2,
  "allow_self_approval": false,
  "current_fiscal_year": 2026,
  "updated_at": "2026-10-01T12:38:35.700Z",
  "updated_by": "USER_UUID"
}
```

| الحقل                     | المعنى                                                 |
| ------------------------- | ------------------------------------------------------ |
| `is_configured`           | `false` → لازم يتحدد شهر البداية قبل أي قيد            |
| `fiscal_year_start_month` | 1 = كانون الثاني … 12 = كانون الأول                    |
| `posting_grace_months`    | مرونة التعديل بعد نهاية الفترة (ثابتة 2، للعرض بس)     |
| `allow_self_approval`     | `true` = اللي عمل القيد بيقدر يعتمده (للمطاعم الصغيرة) |
| `current_fiscal_year`     | السنة المالية الحالية = السنة اللي بلشت فيها           |

### PUT `/accounting/settings`

**الصلاحية:** `acc.settings.configure`

```json
{ "fiscal_year_start_month": 1, "allow_self_approval": false }
```

- الحقلين اختياريين.
- أول ما يتحدد شهر البداية، **فترات السنة الحالية الـ12 بتنعمل تلقائياً**.
- **شهر البداية بينقفل** بعد ما تنعمل الفترات. نبّهوا المستخدم قبل الحفظ.

| الخطأ                      | HTTP | متى                                          |
| -------------------------- | ---- | -------------------------------------------- |
| `FISCAL_YEAR_START_LOCKED` | 409  | محاولة تغيير شهر البداية بعد ما انعملت فترات |
| `NOTHING_TO_UPDATE`        | 400  | نفس القيم الحالية                            |

---

# 6. الفترات المالية

## 6.1 كائن الفترة

```json
{
  "id": "cba28a1f-be8b-46e3-a178-9351fbc11401",
  "fiscal_year": 2026,
  "period_number": 9,
  "start_date": "2026-09-01",
  "end_date": "2026-09-30",
  "status": "open",
  "closed_at": null,
  "closed_by": null,
  "reopened_at": null,
  "reopened_by": null,
  "reopen_reason": null,
  "created_at": "2026-10-01T12:38:35.700Z",
  "editable_until": "2026-11-30",
  "is_locked": false
}
```

**حالة الفترة الفعلية للعرض:**

| `status` | `is_locked` | اعرضوها           | بينفع نرحّل عليها؟ |
| -------- | ----------- | ----------------- | :----------------: |
| `open`   | `false`     | 🟢 مفتوحة         |         ✅         |
| `closed` | `false`     | 🟡 مقفلة (بتنفتح) |         ❌         |
| أي حالة  | `true`      | 🔒 مقفلة نهائياً  |         ❌         |

- `editable_until` = آخر يوم بينفع نرحّل فيه على هالفترة، وهو آخر الشهر اللي بعد نهايتها بشهرين.
- بعد هالتاريخ الفترة بتنقفل **تلقائياً ونهائياً**، والتصحيح بيصير بقيد عكسي بفترة مفتوحة.

## 6.2 عرض الفترات

### GET `/accounting/periods?fiscal_year=2026`

**الصلاحية:** `acc.period.view` · `fiscal_year` اختياري (الافتراضي: السنة الحالية)

```json
{
  "fiscal_year": 2026,
  "start_date": "2026-01-01",
  "end_date": "2026-12-31",
  "periods": [
    /* 12 فترة */
  ]
}
```

- سنة ما فيها قيود ممكن ترجع `periods: []`، لأنه الفترات بتنعمل أول ما يصير عليها قيد.
- **422** `FISCAL_YEAR_NOT_CONFIGURED` → اعرضوا رابط لشاشة الإعدادات.

## 6.3 إقفال فترة

### POST `/accounting/periods/:id/actions/close`

**الصلاحية:** `acc.period.update` · **بدون body** · **الرد `200`:** الفترة

| الخطأ                        | HTTP | متى                                                                                                                      |
| ---------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------ |
| `PERIOD_NOT_ENDED`           | 422  | الفترة لسا ما خلصت (`end_date` فيه)                                                                                      |
| `PERIOD_HAS_PENDING_ENTRIES` | 422  | فيها قيود مسودة أو بانتظار الاعتماد. الرد فيه `entries: [{id, entry_number, status, entry_date}]`، فاعرضوها كقائمة روابط |
| `PERIOD_ALREADY_CLOSED`      | 409  |                                                                                                                          |
| `PERIOD_NOT_FOUND`           | 404  |                                                                                                                          |

## 6.4 إعادة فتح فترة

### POST `/accounting/periods/:id/actions/reopen`

**الصلاحية:** `acc.period.approve`

```json
{ "reason": "تصحيح قيد" }
```

`reason` إلزامي (لحد 500 حرف). **الرد `200`:** الفترة.

| الخطأ               | HTTP | متى                                           |
| ------------------- | ---- | --------------------------------------------- |
| `PERIOD_LOCKED`     | 409  | خلصت فترة المرونة (الرد فيه `editable_until`) |
| `PERIOD_NOT_CLOSED` | 409  | الفترة مفتوحة أصلاً                           |
| `PERIOD_NOT_FOUND`  | 404  |                                               |

---

# 7. القيود (Journal Entries)

## 7.1 دورة حياة القيد

```text
                 submit                approve
   ┌───────┐ ─────────────> ┌──────────────────┐ ─────────> ┌────────┐  reverse  ┌──────────┐
   │ draft │                │ pending_approval │            │ posted │ ────────> │ reversed │
   └───────┘ <───────────── └──────────────────┘            └────────┘           └──────────┘
       │        reject (سبب)                                     │
    DELETE                                                       └──> قيد جديد نوعه reversal (posted)
```

| `status`           | المعنى                             | لون مقترح         |
| ------------------ | ---------------------------------- | ----------------- |
| `draft`            | مسودة، ما إلها أي أثر على الحسابات | رمادي             |
| `pending_approval` | بانتظار الاعتماد، وللقراءة بس      | برتقالي           |
| `posted`           | مرحّل، وأثّر على الحسابات          | أخضر              |
| `reversed`         | انعكس بقيد تاني، وأثره صار صفر     | أحمر فاتح / مشطوب |

| `entry_type` | المعنى                                                                  |
| ------------ | ----------------------------------------------------------------------- |
| `manual`     | قيد يدوي                                                                |
| `reversal`   | قيد عكسي (بينعمل من زر "عكس")                                           |
| `inventory`  | قيد تلقائي من المخزون (**جاي بالمرحلة الجاية**، وبيكون `posted` مباشرة) |

**الأزرار حسب الحالة:**

| الحالة                          | تعديل | حذف | تقديم | اعتماد | رفض | عكس |
| ------------------------------- | :---: | :-: | :---: | :----: | :-: | :-: |
| `draft`                         |  ✅   | ✅  |  ✅   |        |     |     |
| `pending_approval`              |       |     |       |   ✅   | ✅  |     |
| `posted` (`manual`/`inventory`) |       |     |       |        |     | ✅  |
| `posted` (`reversal`)           |       |     |       |        |     |     |
| `reversed`                      |       |     |       |        |     |     |

> **فصل المهام:** إذا `created_by` هو المستخدم الحالي، و`allow_self_approval = false`، اخفوا زر "اعتماد" أو عطّلوه مع ملاحظة.

## 7.2 كائن القيد

```json
{
  "id": "0619f31f-193e-4bcd-bb51-fe19816e5abf",
  "entry_number": "JE-000001",
  "entry_date": "2026-10-01",
  "period_id": "d5ad7ac3-f115-4a1e-a7d7-9bf16647b469",
  "entry_type": "manual",
  "status": "reversed",
  "description": "تحويل من الصندوق للبنك",
  "source_module": null,
  "source_event_id": null,
  "total_debit": "500.0000",
  "total_credit": "500.0000",
  "reverses_entry_id": null,
  "reversed_by_entry_id": "070936ea-27a0-4cb7-80fd-101d223c793b",
  "created_at": "...",
  "created_by": "USER_UUID",
  "updated_at": "...",
  "updated_by": "USER_UUID",
  "submitted_at": "...",
  "submitted_by": "USER_UUID",
  "approved_at": "...",
  "approved_by": "USER_UUID",
  "rejected_at": null,
  "rejected_by": null,
  "rejection_reason": null,
  "posted_at": "...",
  "posted_by": "USER_UUID",
  "reversed_at": "...",
  "reversed_by": "USER_UUID",
  "reversal_reason": "تجربة العكس",

  "reverses_entry_number": null,
  "reversed_by_entry_number": "JE-000002",
  "lines": [
    {
      "id": "facad0b9-60e9-430f-9a27-47913cd385ff",
      "entry_id": "0619f31f-193e-4bcd-bb51-fe19816e5abf",
      "line_no": 1,
      "account_id": "5169c26d-9a3a-4cc1-aec3-138b9aacfb2f",
      "account_code": "110201",
      "account_name": "بنك الإسكان",
      "branch_id": null,
      "branch_name": null,
      "debit": "500.0000",
      "credit": "0.0000",
      "description": null
    }
  ]
}
```

- `reverses_entry_number` / `reversed_by_entry_number` + الـids → اعملوها **روابط** بين القيد الأصلي والعكسي.
- `period_id` بيكون `null` لحد ما القيد يترحّل.
- `rejection_reason` بيضل موجود بعد ما يرجع القيد مسودة، فاعرضوه كتنبيه بأعلى الفورم.
- `source_module` و`source_event_id` للقيود التلقائية (المرحلة الجاية).
- الحقول اللي بآخر الكائن (`reverses_entry_number`، `reversed_by_entry_number`، `lines`) بترجع **بالتفاصيل بس**، مش بالقائمة.

## 7.3 قائمة القيود

### GET `/accounting/journal-entries`

**الصلاحية:** `acc.journal-entry.view`

| Query           | المعنى                                               |
| --------------- | ---------------------------------------------------- |
| `page`, `limit` | الافتراضي `1` و`20`، وأقصى `limit` هو 100            |
| `status`        | `draft` · `pending_approval` · `posted` · `reversed` |
| `entry_type`    | `manual` · `reversal` · `inventory`                  |
| `from`, `to`    | فلتر على `entry_date` (`YYYY-MM-DD`)                 |
| `account_id`    | القيود اللي فيها سطر على هالحساب                     |
| `branch_id`     | القيود اللي فيها سطر على هالفرع                      |
| `search`        | برقم القيد أو بالوصف                                 |

```json
{
  "items": [
    /* قيود بدون lines */
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

الترتيب: الأحدث تاريخاً أول.

> شاشة "بانتظار الاعتماد" للمعتمِد = `?status=pending_approval`.

### GET `/accounting/journal-entries/:id`

**الرد:** القيد كامل مع `lines`. **404** `JOURNAL_ENTRY_NOT_FOUND`.

## 7.4 إنشاء قيد (مسودة)

### POST `/accounting/journal-entries`

**الصلاحية:** `acc.journal-entry.create`

```json
{
  "entry_date": "2026-10-01",
  "description": "تحويل من الصندوق للبنك",
  "lines": [
    {
      "account_id": "5169c26d-9a3a-4cc1-aec3-138b9aacfb2f",
      "debit": 500,
      "description": "إيداع"
    },
    {
      "account_id": "c3970fdf-fc0d-4fbd-8cfe-81ad5b81e3b9",
      "credit": 500,
      "branch_id": "BRANCH_UUID"
    }
  ]
}
```

| الحقل                      |    إلزامي    | القواعد                                                              |
| -------------------------- | :----------: | -------------------------------------------------------------------- |
| `entry_date`               |      ✅      | تاريخ حقيقي بفترة مفتوحة                                             |
| `description`              |      ❌      | لحد 500                                                              |
| `lines`                    |      ✅      | **سطرين على الأقل**، لحد 200                                         |
| `lines[].account_id`       |      ✅      | حساب **فرعي فعّال**                                                  |
| `lines[].debit` / `credit` | ✅ واحد منهم | **واحد بس أكبر من صفر**، والتاني فاضي أو صفر. 4 خانات عشرية كحد أقصى |
| `lines[].branch_id`        |      ❌      | الفرع اللي بيخصه السطر (لتقارير الفروع بالأم)                        |
| `lines[].description`      |      ❌      | لحد 500                                                              |

**الرد `201`:** القيد كامل، `status: draft`، ورقم قيد جديد.

> **بالـUI:** اعملوا شريط مجموع حي (مجموع المدين، مجموع الدائن، الفرق)، ولوّنوه أحمر وعطّلوا الحفظ إذا في فرق. والباك بيفحص كمان.

## 7.5 تعديل مسودة

### PATCH `/accounting/journal-entries/:id`

**الصلاحية:** `acc.journal-entry.create` · **للمسودات بس**

```json
{
  "entry_date": "2026-10-02",
  "description": "...",
  "lines": [
    /* لو انبعتت بتستبدل كل الأسطر */
  ]
}
```

كل الحقول اختيارية. **الرد `200`:** القيد كامل.

## 7.6 حذف مسودة

### DELETE `/accounting/journal-entries/:id`

**الصلاحية:** `acc.journal-entry.create` · **للمسودات بس** · **الرد `204`** بدون body

## 7.7 الإجراءات

| Endpoint                                               | الصلاحية  | Body                                                 | الرد                             |
| ------------------------------------------------------ | --------- | ---------------------------------------------------- | -------------------------------- |
| `POST /accounting/journal-entries/:id/actions/submit`  | `create`  | بدون                                                 | `200` القيد (`pending_approval`) |
| `POST /accounting/journal-entries/:id/actions/approve` | `approve` | بدون                                                 | `200` القيد (`posted`)           |
| `POST /accounting/journal-entries/:id/actions/reject`  | `approve` | `{ "reason": "المبلغ غلط" }`                         | `200` القيد (رجع `draft`)        |
| `POST /accounting/journal-entries/:id/actions/reverse` | `void`    | `{ "reason": "...", "reversal_date": "2026-10-05" }` | `201` **القيد العكسي الجديد**    |

- `reason` بالرفض إلزامي (لحد 500)، وبالعكس إلزامي (لحد 400).
- `reversal_date` اختياري، والافتراضي **اليوم**، ولازم يكون بفترة مفتوحة.
- **بعد العكس** الرد هو القيد **الجديد** (`JE-000002`، `entry_type: reversal`). روحوا لصفحته، أو حدّثوا القيد الأصلي ليبيّن `reversed`.
- التقديم والاعتماد بيعيدوا يفحصوا القيد كامل، لأنه ممكن حساب انعطّل أو فترة انقفلت من وقت ما انحفظت المسودة.

## 7.8 أخطاء القيود

| الخطأ                                  | HTTP | متى                                                                  | تفاصيل بالرد                                |
| -------------------------------------- | ---- | -------------------------------------------------------------------- | ------------------------------------------- |
| `JOURNAL_ENTRY_REQUIRES_MIN_TWO_LINES` | 422  | أقل من سطرين                                                         |                                             |
| `INVALID_JOURNAL_LINE`                 | 422  | سطر فيه مدين ودائن مع بعض، أو صفرين، أو رقم سالب، أو أكتر من 4 خانات | `line_index`                                |
| `ACCOUNT_NOT_FOUND`                    | 422  | حساب السطر مش موجود                                                  | `line_index`                                |
| `ACCOUNT_NOT_POSTABLE`                 | 422  | حساب أب أو معطّل                                                     | `line_index`, `account_code`                |
| `BRANCH_NOT_FOUND`                     | 422  | فرع السطر مش موجود                                                   | `line_index`                                |
| `JOURNAL_ENTRY_UNBALANCED`             | 422  | المدين ≠ الدائن                                                      | `total_debit`, `total_credit`, `difference` |
| `INVALID_ENTRY_DATE`                   | 422  | تاريخ مش حقيقي (مثل `2026-02-30`)                                    |                                             |
| `FISCAL_YEAR_NOT_CONFIGURED`           | 422  | ما في شهر بداية للسنة                                                |                                             |
| `PERIOD_CLOSED`                        | 409  | فترة التاريخ مقفلة                                                   | `period_id`                                 |
| `PERIOD_LOCKED`                        | 409  | فترة التاريخ مقفلة نهائياً                                           | `period_id`, `editable_until`               |
| `INVALID_ENTRY_STATUS`                 | 409  | الإجراء مش مسموح بالحالة الحالية                                     | `status`                                    |
| `SELF_APPROVAL_NOT_ALLOWED`            | 403  | اعتماد قيد عملته أنت                                                 |                                             |
| `ENTRY_ALREADY_REVERSED`               | 409  | عكس قيد معكوس                                                        | `reversed_by_entry_id`                      |
| `REVERSAL_ENTRY_CANNOT_BE_REVERSED`    | 422  | عكس قيد عكسي                                                         |                                             |
| `JOURNAL_ENTRY_NOT_FOUND`              | 404  |                                                                      |                                             |
| `NOTHING_TO_UPDATE`                    | 400  | PATCH فاضي                                                           |                                             |

> **`line_index` بيبلش من 0**: `line_index: 0` = السطر الأول. لوّنوا السطر الغلط بالفورم.

---

# 8. الشاشات المقترحة

| الشاشة                                                                                              | الـendpoints                                                                |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **تهيئة المحاسبة** (أول مرة): اختيار الشجرة الجاهزة أو الفاضية، وبعدها شهر بداية السنة              | `GET accounts/status` · `POST accounts/initialize` · `PUT settings`         |
| **شجرة الحسابات:** شجرة قابلة للطي، بإضافة حساب فرعي من أي أب، وتعديل الاسم، وتعطيل                 | `GET accounts?tree=true` · `GET accounts/next-code` · `POST/PATCH accounts` |
| **الحسابات النظامية:** جدول بالمفاتيح الـ8، ومع كل مفتاح قائمة اختيار حساب فرعي، وتبويب لربط الفروع | `GET/PUT/DELETE account-mappings`                                           |
| **الإعدادات:** شهر البداية (مقفل بعد أول مرة) والاعتماد الذاتي                                      | `GET/PUT settings`                                                          |
| **الفترات:** 12 شهر بألوان الحالة، وأزرار إقفال وإعادة فتح، وتاريخ `editable_until`                 | `GET periods` · `actions/close` · `actions/reopen`                          |
| **القيود:** جدول بفلاتر وتبويبات حسب الحالة                                                         | `GET journal-entries`                                                       |
| **فورم القيد:** أسطر متعددة، وقائمة حسابات (`is_postable=true&is_active=true`)، وشريط التوازن       | `POST/PATCH journal-entries`                                                |
| **تفاصيل القيد:** الأسطر، والحالة، والأزرار حسب الجدول بـ§7.1، وروابط الأصلي والعكسي                | `GET journal-entries/:id` · `actions/*`                                     |

---

# 9. ملاحظات

- **العرض للأم بس:** لا تحطوا شاشات المحاسبة بقائمة الفرع أبداً.
- **قائمة اختيار الحساب بالقيد:** `GET /accounting/accounts?is_postable=true&is_active=true`، واعرضوا `code - name`.
- **الأرقام:** اعرضوا المبالغ بخانتين أو تلاتة حسب عملة المطعم، بس ابعتوها زي ما دخلها المستخدم.

**جاي قريباً (addendum منفصل):**

- **v1.1:** دفتر الأستاذ (`GET /accounting/general-ledger/:accountId`) وميزان المراجعة (`GET /accounting/trial-balance`).
- **v1.2:** قيود المخزون التلقائية (`entry_type: inventory`). ما في تغيير على الـendpoints الحالية.
