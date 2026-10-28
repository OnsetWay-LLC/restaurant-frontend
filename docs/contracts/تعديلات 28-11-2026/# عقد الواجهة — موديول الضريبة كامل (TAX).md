# عقد الواجهة — موديول الضريبة كامل (TAX)

**النسخة:** 2.1 — 2026-10-26 · **بيلغي ويستبدل:** `Tax_Contract_T1_AR.md`، `T1b`، `T2`، `T3` (ارجعولي لهاد بس)

> - كل المسارات تحت `/api/v1`، وكل الطلبات بـ `Authorization: Bearer <access_token>`.
> - الأخطاء بالشكل: `{ statusCode, code, message, ...تفاصيل }`.
> - أخطاء الـ validation (حقل ناقص/غلط، **`null` بحقل مش nullable**، أو **حقل مش معروف بالـ body**) بترجع `400` بشكل Nest العادي: `{ statusCode: 400, message: [...], error: "Bad Request" }` — **بدون `code`**.
> - أخطاء الصلاحيات (بكل المسارات): `403 PERMISSION_DENIED { required_permission, scope }` · `403 BRANCH_SCOPE_REQUIRED` (مسار branch بدون فرع) · `403 SCOPE_OUT_OF_BOUNDS` (سجل لفرع برا نطاقك).
> - الأرقام (`NUMERIC`) بترجع **نص** (`"16.0000"`)، وبتنبعت **رقم** (`16`). النسب **مئوية** (16 = 16%). التواريخ `YYYY-MM-DD`.

---

## 0. الفكرة باختصار

- **كل الإعدادات من الأم، ولا إشي ثابت بالكود:** المجموعات الضريبية، النسب لكل بلد، أساس الضريبة، الضمنية، ضريبة الخدمة، الفترة الضريبية، الرقم الضريبي لكل فرع. القيم بتضل `null` لحد ما الأونر يحددها، و**المحرك ما بيفترض صفر أبداً**.
- **ضريبة وحدة على كل بند.** الأونر بيختار الأساس: `item` (مجموعة الصنف ← الكاتيجوري) أو `channel` (مجموعة القناة).
- **الفرع بيعدّل نسبته بس** (مع سبب)، والأم بتشوف كل الفروع المستثناة.
- **`POST /tax/compute` هو المكان الوحيد اللي بيحسب ضريبة.** الفرونت **ما بيحسب ضريبة أبداً**، بيعرض الأرقام اللي بترجع. كل حساب بينحفظ بـ **سجل حسابات** ما بينعدل ولا بينحذف.
- **إعفاء الفاتورة:** جهة معفاة (سفارة، جمعية...) بشهادة ← الفاتورة كلها بدون ضريبة مبيعات (ضريبة الخدمة بتضل). الإعفاء لفاتورة وحدة وبحد أقصى للمبلغ.
- أي تعديل بالإعدادات بيسري على **الجديد بس**، وبينحفظ بسجل التغييرات.

## 1. الصلاحيات

| الصلاحية                    | لشو                                           | الأدوار بالبداية                           |
| --------------------------- | --------------------------------------------- | ------------------------------------------ |
| `tax.config.view`           | عرض الإعدادات والمجموعات والنسب، وشاشات الفرع | OWNER, ACCOUNTANT, AUDITOR, BRANCH_MANAGER |
| `tax.config.configure`      | كل إعدادات الأم + أسباب الإعفاء               | OWNER                                      |
| `tax.branch_rate.configure` | الفرع يعدّل نسبته                             | OWNER, BRANCH_MANAGER                      |
| `tax.compute.preview`       | `POST /tax/compute`                           | OWNER, ACCOUNTANT, BRANCH_MANAGER          |
| `tax.calculation_log.view`  | سجل حسابات الضريبة                            | OWNER, ACCOUNTANT, AUDITOR                 |
| `tax.exemption.request`     | طلب إعفاء، رفع الشهادة، الإلغاء               | OWNER, BRANCH_MANAGER, CASHIER             |
| `tax.exemption.approve`     | موافقة/رفض الإعفاء                            | OWNER, BRANCH_MANAGER, ACCOUNTANT          |
| `tax.exemption.view`        | سجل الإعفاءات والشهادة                        | OWNER, BRANCH_MANAGER, ACCOUNTANT, AUDITOR |

**الـ scope:** `tenant` = لازم الصلاحية على مستوى المطعم (الأم). `branch` = على الفرع اللي بالطلب. `any` = على المطعم أو أي فرع، والقوائم بتتفلتر على فروعك.

> مدير الفرع ما بيشوف الإعدادات العامة (tenant)؛ بيشوف بس `/tax/branches/:branchId/...` لفرعه، و`GET /tax/groups`.

---

## 2. الإعدادات العامة

| Method · Path                                   | الصلاحية           | ملاحظة                                                                                              |
| ----------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------- |
| `GET /tax/settings`                             | view · tenant      |                                                                                                     |
| `PUT /tax/settings`                             | configure · tenant | كل الحقول اختيارية، ابعتي اللي تغيّر بس ← بيرجّع نفس `GET`                                          |
| `PUT /tax/settings/service-charge-exempt-items` | configure · tenant | `{ item_ids: uuid[] }` (≤ 2000، بدون تكرار) بيستبدل القائمة كاملة، `[]` بيفضّيها ← بيرجّع نفس `GET` |

**الإعدادات:**

```json
{
  "tax_basis": "item",
  "price_includes_tax": true,
  "service_charge_enabled": true,
  "service_charge_rate": "10.0000",
  "service_charge_taxable": true,
  "service_charge_treatment": "revenue",
  "service_charge_channels": ["dine_in"],
  "tax_period_months": 2,
  "tax_period_start_date": "2026-01-01",
  "updated_by": "uuid",
  "updated_at": "...",
  "service_charge_exempt_items": [{ "item_id": "uuid", "name": "طبق اليوم" }]
}
```

**حقول `PUT /tax/settings`:**
| الحقل | النوع / القيم |
|---|---|
| `tax_basis` | `item` \| `channel` \| `null` |
| `price_includes_tax` | boolean |
| `confirm_price_mode_change` | `true` — **إجباري** إذا الضمنية كانت محددة وبدك تغيّريها |
| `service_charge_enabled` | boolean |
| `service_charge_rate` | 0.0001 – 100 (4 خانات) \| `null` |
| `service_charge_taxable` | boolean \| `null` — هل ضريبة المبيعات بتنحسب على ضريبة الخدمة |
| `service_charge_treatment` | `revenue` (إيراد للمطعم) \| `staff_payable` (للموظفين) \| `null` |
| `service_charge_channels` | array بدون تكرار من: `dine_in, takeaway, delivery, drive_thru, kiosk, qr_order` |
| `tax_period_months` | `1, 2, 3, 4, 6, 12` \| `null` |
| `tax_period_start_date` | تاريخ \| `null` — بيمشي مع `tax_period_months` سوا |

| الخطأ                                                         | متى                                                                                 | الفرونت                                                                                             |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `409 PRICE_MODE_CONFIRMATION_REQUIRED { current, requested }` | تغيير الضمنية بدون تأكيد                                                            | dialog «هاد رح يغيّر شو بيدفع الزبون، متأكد؟» وابعتي مرة تانية مع `confirm_price_mode_change: true` |
| `422 SERVICE_CHARGE_TAXABLE_UNDEFINED`                        | ضريبة الخدمة مفعّلة و`service_charge_taxable` مش محدد                               | خلّي الحقل إجباري (آه/لا) بدون اختيار افتراضي                                                       |
| `422 SERVICE_CHARGE_INCOMPLETE { missing[] }`                 | ناقص `service_charge_rate` / `service_charge_treatment` / `service_charge_channels` | علّمي الحقول الناقصة                                                                                |
| `422 TAX_PERIOD_INCOMPLETE`                                   | واحد من حقلين الفترة بدون التاني                                                    |                                                                                                     |
| `422 NOTHING_TO_UPDATE`                                       | body فاضي                                                                           |                                                                                                     |
| `422 MENU_ITEM_NOT_FOUND { item_ids[] }`                      | (الأصناف المعفاة) صنف مش موجود                                                      |                                                                                                     |

---

## 3. المجموعات الضريبية

| Method · Path                            | الصلاحية           | ملاحظة                                                     |
| ---------------------------------------- | ------------------ | ---------------------------------------------------------- |
| `GET /tax/groups?include_inactive=false` | view · **any**     | مرتبة بالكود. هاي **القائمة المنسدلة لشاشات المينو**       |
| `GET /tax/groups/:id`                    | view · tenant      | المجموعة + `usage` + `rates[]` (كل نسبها، بدون الملغية)    |
| `POST /tax/groups`                       | configure · tenant | `201` ← المجموعة                                           |
| `PATCH /tax/groups/:id`                  | configure · tenant | `{ name?, description?, is_active? }` ← المجموعة + `usage` |

**المجموعة:**

```json
{
  "id": "uuid",
  "code": "STANDARD",
  "name": "ضريبة المبيعات العامة",
  "description": null,
  "tax_treatment": "standard",
  "is_active": true,
  "created_at": "...",
  "updated_at": null
}
```

`GET /:id` و`PATCH` بيضيفوا: `"usage": { "menu_items": 12, "channels": 1 }` — `menu_items` = أصناف + كومبوهات مستعملة الكود.

**`POST` body:** `{ code, name, description?, tax_treatment }`

- `code`: `A-Z 0-9 _` (حتى 40، بيتحول capital)، **ما بيتغير بعد الإنشاء**. `name` حتى 120، `description` حتى 300.
- `tax_treatment`: `standard` (إلها نسب لكل بلد) · `zero_rated` (خاضعة بـ 0%، بدون نسب) · `exempt` (معفاة، بدون نسب).

| الخطأ                       | متى      |
| --------------------------- | -------- |
| `409 TAX_GROUP_CODE_EXISTS` | كود مكرر |
| `404 TAX_GROUP_NOT_FOUND`   |          |

> بعد التعطيل: إذا `usage` > 0 اعرضي تنبيه — البيع على الأصناف المربوطة فيها رح ينرفض (`TAX_GROUP_INACTIVE`).

---

## 4. نسب الأم (لكل بلد)

| Method · Path                                                      | الصلاحية           | ملاحظة                                                                                                      |
| ------------------------------------------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `GET /tax/rates?tax_group_id&country_code&as_of&include_cancelled` | view · tenant      | array (بدون pagination). `as_of` = السارية بهداك اليوم بس. الملغية ما بترجع إلا بـ `include_cancelled=true` |
| `POST /tax/rates`                                                  | configure · tenant | `{ tax_group_id, country_code, rate_value, effective_from }` ← `201` النسبة                                 |
| `POST /tax/rates/:id/cancel`                                       | configure · tenant | بس لنسبة **لسا ما بلشت** ← `200` النسبة                                                                     |

**النسبة:**

```json
{
  "id": "uuid",
  "tax_group_id": "uuid",
  "tax_group_code": "STANDARD",
  "tax_group_name": "...",
  "country_code": "JO",
  "rate_value": "16.0000",
  "effective_from": "2026-10-13",
  "effective_to": null,
  "created_by": "uuid",
  "created_at": "...",
  "cancelled_at": null
}
```

- `country_code`: حرفين ISO، `rate_value`: 0–100 (4 خانات)، `effective_from` ≥ اليوم (توقيت الأم).
- إذا في نسبة مفتوحة قبلها، **بتتسكّر تلقائياً** باليوم اللي قبل (16% لحد 31/10 و18% من 1/11).
- الإلغاء: النسبة اللي قبلها بتاخد أيامها. إذا الملغية كانت الأخيرة، اللي قبلها بترجع مفتوحة. وإذا كانت بالنص (أ ← ب ← ج وألغيتي ب)، أ بتمتد لحد ما تبلش ج. يعني ما في يوم بيضل بدون نسبة.

| الخطأ                                                              | متى                                                   |
| ------------------------------------------------------------------ | ----------------------------------------------------- |
| `409 TAX_RATE_PERIOD_OVERLAP { conflicting_id, conflicting_from }` | في نسبة بتبلش بنفس اليوم أو بعده — لازم تنلغى أول     |
| `422 EFFECTIVE_DATE_IN_PAST { today }`                             |                                                       |
| `422 RATES_NOT_ALLOWED_FOR_TREATMENT`                              | مجموعة `zero_rated` / `exempt`                        |
| `422 TAX_GROUP_INACTIVE` · `404 TAX_GROUP_NOT_FOUND`               |                                                       |
| `409 TAX_RATE_ALREADY_EFFECTIVE`                                   | إلغاء نسبة سارية — ضيفي نسبة جديدة بتاريخ لاحق بدالها |
| `409 TAX_RATE_ALREADY_CANCELLED` · `404 TAX_RATE_NOT_FOUND`        |                                                       |
| `409 HEAD_OFFICE_MISSING`                                          | ما في فرع أم                                          |

---

## 5. ضريبة القنوات (لما الأساس `channel`)

| Method · Path                | الصلاحية           | ملاحظة                                                                             |
| ---------------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| `GET /tax/channels`          | view · tenant      | الست قنوات دايماً                                                                  |
| `PUT /tax/channels/:channel` | configure · tenant | `{ "tax_group_id": "uuid" \| null }` (الحقل إجباري، `null` بيمسح) ← **الست قنوات** |

```json
[
  {
    "channel": "dine_in",
    "tax_group_id": null,
    "tax_group_code": null,
    "tax_group_name": null,
    "tax_group_active": null
  }
]
```

| الخطأ                                                | متى |
| ---------------------------------------------------- | --- |
| `404 UNKNOWN_CHANNEL`                                |     |
| `404 TAX_GROUP_NOT_FOUND` · `422 TAX_GROUP_INACTIVE` |     |

---

## 6. الفروع

| Method · Path                              | الصلاحية               | ملاحظة                                                                       |
| ------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------- |
| `GET /tax/branches`                        | view · tenant          | كل الفروع (الأم أول، بعدين بالاسم)                                           |
| `GET /tax/branches/:branchId/config`       | view · branch          | عنصر واحد                                                                    |
| `PUT /tax/branches/:branchId/config`       | configure · **tenant** | ← العنصر                                                                     |
| `GET /tax/branches/:branchId/rates?as_of=` | view · branch          | النسب اللي الفرع **فعلياً** بيستعملها (`as_of` افتراضياً اليوم بتوقيت الفرع) |

**الفرع:**

```json
{
  "id": "uuid",
  "code": "H0001",
  "name": "Main Head Office",
  "country_code": "JO",
  "currency_code": "JOD",
  "timezone_code": "Asia/Amman",
  "is_head_office": true,
  "status": "active",
  "tax_registration_number": "123456789",
  "commercial_registration_number": "CR-1",
  "einvoice_system": "JOFOTARA",
  "exemption_approval_threshold": "20.0000",
  "active_overrides": 0
}
```

`active_overrides` = تعديلات نسبة سارية **أو مجدولة** ← إذا > 0 علّمي الفرع «مستثنى عن نسبة الأم».

**`PUT .../config` body** (كل حقل اختياري، `null` بيمسح):
| الحقل | النوع |
|---|---|
| `tax_registration_number` | نص حتى 50 |
| `commercial_registration_number` | نص حتى 50 |
| `einvoice_system` | `A-Z 0-9 _` حتى 30 (بيتحول capital) — كود حر حالياً (JOFOTARA, ZATCA...) |
| `exemption_approval_threshold` | رقم ≥ 0 (بعملة الفرع) — حد الموافقة التلقائية على الإعفاء (القسم 13) |

أخطاء: `404 BRANCH_NOT_FOUND` · `422 NOTHING_TO_UPDATE`.

**`GET .../rates`:**

```json
{
  "branch": {
    "id": "...",
    "code": "...",
    "name": "فرع خلدا",
    "country_code": "JO",
    "currency_code": "JOD",
    "timezone_code": "Asia/Amman",
    "is_head_office": false,
    "status": "active"
  },
  "as_of": "2026-10-25",
  "groups": [
    {
      "tax_group_id": "uuid",
      "tax_group_code": "STANDARD",
      "tax_group_name": "...",
      "tax_treatment": "standard",
      "head_office_rate": "16.0000",
      "branch_rate": "8.0000",
      "effective_rate": "8.0000",
      "source": "branch",
      "branch_override_id": "uuid"
    },
    {
      "tax_group_id": "uuid",
      "tax_group_code": "ZERO",
      "tax_group_name": "...",
      "tax_treatment": "zero_rated",
      "head_office_rate": null,
      "branch_rate": null,
      "effective_rate": "0.0000",
      "source": "treatment",
      "branch_override_id": null
    }
  ]
}
```

`source`: `head_office` · `branch` (معدّلة) · `treatment` (صفر/معفى؛ المعفاة `effective_rate: null`) · `missing` (ما في نسبة لبلد الفرع — مشكلة إعداد). أخطاء: `404 BRANCH_NOT_FOUND`.

---

## 7. تعديل الفرع لنسبته (Override)

| Method · Path                                                  | الصلاحية                       | ملاحظة                                                                       |
| -------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| `GET /tax/branches/:branchId/rate-overrides?current_only=true` | view · branch                  | تعديلات الفرع                                                                |
| `POST /tax/branches/:branchId/rate-overrides`                  | branch_rate.configure · branch | `{ tax_group_id, rate_value, effective_from, reason }` ← `201` عنصر override |
| `POST /tax/branches/:branchId/rate-overrides/:id/end`          | branch_rate.configure · branch | «رجوع لنسبة الأم» ← `200` عنصر override                                      |
| `GET /tax/rate-overrides?branch_id&current_only=true`          | view · tenant                  | شاشة «فروع مستثناة عن نسبة الأم»                                             |

`current_only` افتراضياً `true` = الساري والمجدول بس؛ `false` = التاريخ كامل (مع المنتهي والملغي).

**عنصر override:**

```json
{
  "id": "uuid",
  "branch_id": "uuid",
  "branch_name": "فرع خلدا",
  "country_code": "JO",
  "tax_group_id": "uuid",
  "tax_group_code": "STANDARD",
  "tax_group_name": "...",
  "rate_value": "8.0000",
  "head_office_rate": "16.0000",
  "difference": "-8.0000",
  "effective_from": "2026-10-13",
  "effective_to": null,
  "reason": "منطقة تنموية",
  "created_by": "uuid",
  "created_by_name": "...",
  "created_at": "...",
  "ended_at": null,
  "cancelled_at": null,
  "status": "active"
}
```

`status`: `active` · `scheduled` · `ended` · `cancelled`. `head_office_rate` / `difference` ممكن `null` إذا ما في نسبة أم.

- `reason` إجباري (حتى 300). `rate_value` 0–100. نفس قواعد التواريخ والتداخل تبعت نسب الأم (بتوقيت الفرع).
- **end:** تعديل **مجدول** ← بينلغى (`cancelled`)، والتعديل اللي قبله بياخد أيامه (نفس قاعدة نسب الأم). تعديل **ساري** ← بيخلص اليوم، ونسبة الأم بترجع **من بكرا**، وأي تعديل مجدول بعده بينلغى.

| الخطأ                                                                                   | متى                                   |
| --------------------------------------------------------------------------------------- | ------------------------------------- |
| `422 HEAD_OFFICE_USES_BASE_RATES`                                                       | على فرع الأم — يعدّل من شاشة نسب الأم |
| `409 TAX_RATE_PERIOD_OVERLAP { conflicting_id, conflicting_from }`                      |                                       |
| `422 EFFECTIVE_DATE_IN_PAST` · `RATES_NOT_ALLOWED_FOR_TREATMENT` · `TAX_GROUP_INACTIVE` |                                       |
| `404 TAX_GROUP_NOT_FOUND` · `404 BRANCH_NOT_FOUND` · `404 BRANCH_RATE_NOT_FOUND`        |                                       |
| `409 BRANCH_RATE_ALREADY_ENDED` · `409 BRANCH_RATE_ALREADY_CANCELLED`                   |                                       |

---

## 8. حالة السيت اب وسجل التغييرات

### `GET /tax/setup-status` — view · tenant

```json
{
  "ready": false,
  "issues": [
    { "severity": "error", "code": "TAX_BASIS_MISSING", "message": "..." },
    {
      "severity": "warning",
      "code": "TAX_REGISTRATION_MISSING",
      "message": "...",
      "branch_id": "uuid"
    }
  ]
}
```

`ready = true` إذا ما في ولا `error`.

| code                          | severity | معناه                                                                          | حقول إضافية                      |
| ----------------------------- | -------- | ------------------------------------------------------------------------------ | -------------------------------- |
| `TAX_BASIS_MISSING`           | error    | ما انختار الأساس                                                               |                                  |
| `PRICE_MODE_MISSING`          | error    | ما انختارت الضمنية                                                             |                                  |
| `NO_TAX_GROUPS`               | error    | ما في مجموعات فعّالة                                                           |                                  |
| `RATE_MISSING`                | error    | مجموعة `standard` ما إلها نسبة اليوم لبلد فرع فعّال                            | `country_code`, `tax_group_code` |
| `CHANNEL_GROUP_INACTIVE`      | error    | (أساس القناة) مجموعة القناة معطّلة                                             | `channel`                        |
| `CHANNEL_GROUP_MISSING`       | warning  | (أساس القناة) قناة بدون مجموعة — البيع عليها رح ينرفض                          | `channel`                        |
| `TAX_REGISTRATION_MISSING`    | warning  | فرع فعّال بدون رقم ضريبي                                                       | `branch_id`                      |
| `MENU_TAX_GROUP_UNKNOWN`      | warning  | المينو (كاتيجوري، صنف، ضريبة قناة، كومبو) فيه أكواد مش موجودة أو معطّلة        | `codes[]`                        |
| `MENU_ITEM_WITHOUT_TAX_GROUP` | warning  | (أساس الصنف) أصناف فعّالة بدون مجموعة لا عليها ولا على قناة ولا على الكاتيجوري | `count`                          |
| `TAX_PERIOD_MISSING`          | warning  | ما انحددت الفترة الضريبية                                                      |                                  |

### `GET /tax/config-audit?entity&branch_id&page=1&limit=25` — view · tenant

`limit` حتى 100. الأحدث أول.

```json
{
  "items": [
    {
      "id": "uuid",
      "entity": "branch_rate",
      "entity_id": "uuid",
      "branch_id": "uuid",
      "action": "create",
      "old_values": {
        "head_office_rate": "16.0000",
        "closed_override_id": null
      },
      "new_values": { "rate_value": "8.0000", "...": "..." },
      "changed_by": "uuid",
      "changed_by_name": "...",
      "changed_at": "..."
    }
  ],
  "total": 21,
  "page": 1,
  "limit": 25
}
```

| `entity`                      | `action`                                  |
| ----------------------------- | ----------------------------------------- |
| `settings`                    | `update`                                  |
| `tax_group`                   | `create`, `update`, `deactivate`          |
| `tax_rate`                    | `create`, `cancel`                        |
| `branch_rate`                 | `create`, `cancel`, `end`                 |
| `branch_config`               | `update`                                  |
| `channel_tax_group`           | `set`, `clear` (`entity_id` = اسم القناة) |
| `service_charge_exempt_items` | `replace`                                 |

---

## 9. ربط المينو بالمجموعات (من موديول المينو)

- أي كود مجموعة بالمينو **لازم يكون مجموعة موجودة ومفعّلة**. بينحفظ **capital**. `""` أو `null` بيمسح.
- **الفرونت:** كل حقول المجموعة الضريبية بالمينو **قائمة منسدلة** من `GET /tax/groups` (بتعرض `name` وبتبعت `code`).
- الصنف/الكومبو بدون مجموعة بياخد مجموعة الكاتيجوري، وإذا ما إلها، أقرب كاتيجوري أب إله.

| Method · Path                                                                                | الصلاحية                                  | الحقل                                        |
| -------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------- |
| `POST /menu/categories` · `PATCH /menu/categories/:id`                                       | `mnu.category.create` / `update` · tenant | `tax_group_code` (بيرجع بكل ردود الكاتيجوري) |
| `POST /menu/items` · `PATCH /menu/items/:id`                                                 | `mnu.item.create` / `update` · tenant     | `default_tax_group_code`                     |
| `POST /menu/combos` · `PATCH /menu/combos/:id`                                               | `mnu.combo.create` / `update` · tenant    | `default_tax_group_code`                     |
| `GET /menu/items/:id/tax-groups` · `GET /menu/combos/:id/tax-groups`                         | `mnu.item.view` · any                     |                                              |
| `PUT /menu/items/:id/tax-groups/:channel` · `PUT /menu/combos/:id/tax-groups/:channel`       | `mnu.item.configure_tax` · tenant         | `{ "tax_group_code": "ZERO" }` (إجباري)      |
| `DELETE /menu/items/:id/tax-groups/:channel` · `DELETE /menu/combos/:id/tax-groups/:channel` | `mnu.item.configure_tax` · tenant         | مسح مجموعة القناة                            |
| `GET /menu/branch-menu?branch_id&channel`                                                    | `mnu.item.view` · any                     | `tax_group_code` الفعلي لكل صنف وكومبو       |

**`GET .../tax-groups`** (نفس الشكل للصنف والكومبو — بالكومبو `item_id` هو id الكومبو):

```json
{
  "item_id": "uuid",
  "default_tax_group_code": null,
  "category_tax_group_code": "STANDARD",
  "channels": [
    {
      "channel": "dine_in",
      "tax_group_code": null,
      "effective_tax_group_code": "STANDARD"
    },
    {
      "channel": "delivery",
      "tax_group_code": "ZERO",
      "effective_tax_group_code": "ZERO"
    }
  ]
}
```

| الخطأ                                        | متى                                                      |
| -------------------------------------------- | -------------------------------------------------------- |
| `422 TAX_GROUP_NOT_FOUND { tax_group_code }` | الكود مش موجود                                           |
| `422 TAX_GROUP_INACTIVE { tax_group_code }`  | المجموعة معطّلة                                          |
| `422 TAX_GROUP_REQUIRED`                     | `PUT .../tax-groups/:channel` بكود فاضي — للمسح `DELETE` |
| `404 TAX_GROUP_NOT_FOUND`                    | `DELETE` وما في مجموعة على هالقناة                       |
| `400 INVALID_CHANNEL`                        | قناة غلط                                                 |

> اقتراح: جنب كل قناة اكتبي مصدر المجموعة: «خاصة بالقناة» / «الصنف» / «الكاتيجوري». والكاتيجوري الفرعية بـ `tax_group_code = null` وأبوها إله: «موروثة من: ...».

---

## 10. محرك الحساب — `POST /tax/compute`

**الصلاحية:** `tax.compute.preview` · branch (من `branch_id` بالـ body) · **`200`**

هاد **معاينة للشاشات** (السعر بعد الضريبة، تجربة الإعدادات، فاتورة معفاة). الـ POS/المبيعات/التوصيل رح يستعملوا نفس المحرك من جوا الباكند.

### قواعد الحساب

| القاعدة                           | التفصيل                                                                                                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **مجموعة البند (أساس `item`)**    | `tax_group_code` بالبند (بيفرض مجموعة) ← **صنف:** مجموعة الصنف للقناة ← الصنف ← الكاتيجوري (أو أقرب أب) · **كومبو:** مجموعة الكومبو للقناة ← الكومبو ← الكاتيجوري                 |
| **مجموعة البند (أساس `channel`)** | مجموعة القناة لكل البنود (حتى `tax_group_code` بالبند **بينتجاهل**)                                                                                                               |
| **النسبة**                        | نسبة الفرع المعدّلة إذا موجودة، غير هيك نسبة الأم لبلد الفرع — **بتاريخ المعاملة بتوقيت الفرع**                                                                                   |
| **نوع المجموعة**                  | `standard` بنسبتها · `zero_rated` = 0 · `exempt` = بدون ضريبة (كلهم بيظهروا بالتفصيل)                                                                                             |
| **ضمني**                          | الصافي = السعر ÷ (1 + النسبة)، الضريبة = السعر − الصافي                                                                                                                           |
| **غير ضمني**                      | الضريبة = الصافي × النسبة، فوق السعر                                                                                                                                              |
| **الخصم**                         | الضريبة على السعر **بعد** الخصم (`discount_amount` للبند كامل)                                                                                                                    |
| **ضريبة الخدمة**                  | بس إذا مفعّلة **وعلى قناة البيع**؛ = الصافي × نسبتها. الأصناف المعفاة منها بتطلع `0` مع `service_charge_exempt: true`. **الكومبو** معفى إذا كل الأصناف اللي ممكن تنختار فيه معفاة |
| **ضريبة على ضريبة الخدمة**        | إذا `service_charge_taxable = true`: ضريبة الخدمة بتدخل بوعاء ضريبة المبيعات **بنفس نسبة البند** (مش للمعفى)                                                                      |
| **الإكرامية**                     | برا أي ضريبة، بتنضاف للإجمالي بس                                                                                                                                                  |
| **التقريب**                       | البنود والتفصيل بـ 4 خانات. الإجمالي **بيتقرّب مرة وحدة** لخانتين (Half-Up). أجزاء `totals` **مجموعها = الإجمالي دايماً** — فرق التقريب بيضل بالـ `subtotal`                      |
| **الإعفاء**                       | مع `exemption_id`: ضريبة المبيعات (وضريبتها على الخدمة) = 0 وبتنحط بـ `exempted_*`. ضريبة الخدمة بتضل. إذا الأسعار ضمنية الزبون بيدفع **الصافي**                                  |

### Request

```json
{
  "branch_id": "uuid",
  "channel": "dine_in",
  "transaction_at": "2026-10-25T10:00:00+03:00",
  "lines": [
    {
      "line_no": 1,
      "item_id": "uuid",
      "quantity": 2,
      "unit_price": 5.5,
      "discount_amount": 1
    },
    { "line_no": 2, "combo_id": "uuid", "quantity": 1, "unit_price": 7 },
    {
      "line_no": 3,
      "tax_group_code": "STANDARD",
      "quantity": 1,
      "unit_price": 3
    }
  ],
  "tip_amount": 2,
  "exemption_id": null,
  "source_document_type": "preview",
  "source_document_id": null
}
```

| الحقل                                             | النوع / ملاحظات                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------- |
| `branch_id`                                       | uuid، إجباري                                                               |
| `channel`                                         | `dine_in, takeaway, delivery, drive_thru, kiosk, qr_order`                 |
| `transaction_at`                                  | ISO datetime، اختياري (افتراضياً هلأ) — بيحدد أي نسبة بتنطبق               |
| `lines[]`                                         | 1–500 بند                                                                  |
| `lines[].line_no`                                 | int ≥ 1، اختياري (افتراضياً ترتيبه 1، 2، ...)، بدون تكرار                  |
| `lines[].item_id` / `combo_id` / `tax_group_code` | واحد منهم (مش صنف وكومبو سوا). `tax_group_code` حتى 40 — لبند حر/سعر مفتوح |
| `lines[].quantity`                                | > 0 (4 خانات)                                                              |
| `lines[].unit_price`                              | ≥ 0 — سعر الوحدة **زي ما هو بالمينو** (شامل الضريبة إذا الأسعار ضمنية)     |
| `lines[].discount_amount`                         | ≥ 0، خصم البند **كامل** (مش للوحدة)                                        |
| `tip_amount`                                      | ≥ 0                                                                        |
| `exemption_id`                                    | uuid لإعفاء **موافق عليه** (القسم 13)                                      |
| `source_document_type`                            | `a-z 0-9 _` حتى 40، افتراضياً `preview`                                    |
| `source_document_id`                              | نص حتى 100                                                                 |

> **هاد المسار معاينة للشاشات وما بيستهلك الإعفاء أبداً** (`exemption.used` دايماً `false`)، حتى لو انبعت `source_document_type` / `source_document_id` (بينحفظوا بالسجل بس). الإعفاء بينستهلك لما الـ POS يحسب الفاتورة الحقيقية جوا الباك إند.

### Response `200`

```json
{
  "calculation_log_id": "uuid",
  "branch_id": "uuid",
  "channel": "dine_in",
  "tax_date": "2026-10-25",
  "currency_code": "JOD",
  "tax_basis": "item",
  "price_includes_tax": false,
  "service_charge_taxable": true,
  "lines": [
    {
      "line_no": 1,
      "item_id": "uuid",
      "combo_id": null,
      "tax_group_code": "STANDARD",
      "tax_group_source": "category",
      "tax_treatment": "standard",
      "rate": "16.0000",
      "rate_source": "head_office",
      "quantity": "2.0000",
      "unit_price": "5.5000",
      "discount_amount": "1.0000",
      "gross_amount": "10.0000",
      "net_amount": "10.0000",
      "service_charge_amount": "1.0000",
      "service_charge_exempt": false,
      "sales_tax_amount": "1.7600",
      "exempted_tax_amount": "0.0000",
      "line_total": "12.7600"
    }
  ],
  "breakdown": [
    {
      "tax_type": "service_charge",
      "tax_group_code": null,
      "tax_treatment": null,
      "rate": "10.0000",
      "base": "10.0000",
      "amount": "1.0000"
    },
    {
      "tax_type": "sales_tax",
      "tax_group_code": "STANDARD",
      "tax_treatment": "standard",
      "rate": "16.0000",
      "base": "11.0000",
      "amount": "1.7600",
      "exempted_amount": "0.0000"
    }
  ],
  "raw": {
    "subtotal": "10.0000",
    "service_charge": "1.0000",
    "sales_tax": "1.7600",
    "tip": "2.0000",
    "grand_total": "14.7600"
  },
  "totals": {
    "subtotal": "10.00",
    "service_charge": "1.00",
    "sales_tax": "1.76",
    "tip": "2.00",
    "grand_total": "14.76"
  },
  "raw_amount": "2.7600",
  "rounded_amount": "2.76",
  "rounding_adjustment": "0.0000",
  "exemption": null
}
```

| الحقل                           | معناه                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `service_charge_taxable`        | `null` إذا ضريبة الخدمة ما بتنطبق على القناة                                                                              |
| `tax_group_source`              | `line` · `channel` · `item_channel` · `item` · `combo_channel` · `combo` · `category`                                     |
| `rate_source`                   | `head_office` · `branch` (نسبة الفرع المعدّلة) · `treatment` (صفر/معفى)                                                   |
| `gross_amount`                  | سعر × كمية − خصم                                                                                                          |
| `net_amount`                    | الصافي قبل الضريبة                                                                                                        |
| `service_charge_exempt`         | `true` بس إذا ضريبة الخدمة بتنطبق والصنف معفى منها                                                                        |
| `exempted_tax_amount`           | الضريبة اللي ما انحسبت بسبب الإعفاء (دايماً موجود، `0.0000` بدون إعفاء)                                                   |
| `line_total`                    | اللي بيدفعه الزبون على البند (مع ضريبة الخدمة وضريبتها)                                                                   |
| `breakdown`                     | سطر لضريبة الخدمة (بس إذا بتنطبق على القناة، حتى لو صفر) + سطر لكل مجموعة/نسبة. `exempted_amount` على سطور `sales_tax` بس |
| `raw`                           | الإجماليات الدقيقة (4 خانات) — للمحاسبة                                                                                   |
| `totals`                        | **اللي بينعرض للزبون** — مجموع الأجزاء = `grand_total`                                                                    |
| `raw_amount` / `rounded_amount` | مجموع الضرائب (خدمة + مبيعات) قبل/بعد التقريب                                                                             |
| `rounding_adjustment`           | `grand_total` المقرّب − الدقيق                                                                                            |

**`exemption`** (مع `exemption_id`، غير هيك `null`):

```json
{
  "id": "uuid",
  "reason_code": "EMBASSY",
  "reason_name": "سفارة",
  "entity_name": "سفارة اليابان",
  "certificate_no": "JP-2026-77",
  "approved_tax_amount": "16.00",
  "exempted_amount": "16.0000",
  "used": false
}
```

**للعرض بالفاتورة/الإيصال:** `totals` + `breakdown` (ضريبة الخدمة وضريبة المبيعات سطرين منفصلين). مع إعفاء: «معفى — {الجهة} — شهادة {الرقم}» وقيمة الضريبة المعفاة.

### الأخطاء

| الخطأ                                                                     | متى                                                                                                                                                          |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `404 BRANCH_NOT_FOUND` · `422 BRANCH_COUNTRY_UNDEFINED`                   |                                                                                                                                                              |
| `409 TAX_CONFIG_MISSING { missing[] }`                                    | إعداد ناقص — `missing` فيها `tax_basis` / `price_includes_tax` / `channel_tax_group` (+ `channel`) / `rate` (+ `tax_group_code`, `country_code`, `tax_date`) |
| `422 CHANNEL_NOT_ENABLED { channel, sales_channels }`                     | القناة مش مفعّلة بالفرع (نفس قاعدة المينو)                                                                                                                   |
| `422 DUPLICATE_LINE_NO` · `422 LINE_ITEM_AND_COMBO { line_no }`           |                                                                                                                                                              |
| `422 MENU_ITEM_NOT_FOUND { line_no }` · `422 COMBO_NOT_FOUND { line_no }` | (أساس الصنف)                                                                                                                                                 |
| `422 LINE_TAX_GROUP_MISSING { line_no }`                                  | بند بدون مجموعة لا على البند ولا الصنف ولا الكاتيجوري                                                                                                        |
| `422 UNKNOWN_TAX_CATEGORY { tax_group_code }`                             | كود مجموعة مش موجود                                                                                                                                          |
| `422 TAX_GROUP_INACTIVE { tax_group_code }`                               | المجموعة معطّلة — لازم يتعدّل الصنف                                                                                                                          |
| `422 DISCOUNT_EXCEEDS_LINE { line_no }`                                   | الخصم أكبر من قيمة البند                                                                                                                                     |
| `422 EXEMPTION_NOT_FOUND` · `422 EXEMPTION_BRANCH_MISMATCH`               |                                                                                                                                                              |
| `409 EXEMPTION_NOT_APPROVED { status }`                                   | بانتظار الموافقة، مرفوض أو ملغي                                                                                                                              |
| `409 EXEMPTION_ALREADY_USED { used_document_id }`                         | انستعمل بفاتورة تانية                                                                                                                                        |
| `422 EXEMPTION_ATTACHMENT_REQUIRED`                                       | السبب بده صورة الشهادة وما انرفعت                                                                                                                            |
| `422 EXEMPTION_AMOUNT_EXCEEDED { approved_tax_amount, exempted_amount }`  | ضريبة الفاتورة أكبر من الموافق عليه (مثلاً تغيّرت البنود) — اعملي إعفاء جديد                                                                                 |

---

## 11. سجل حسابات الضريبة (قراءة بس)

| Method · Path                                                                                             | الصلاحية                      | ملاحظة                                                                                         |
| --------------------------------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /tax/calculation-log?date_from&date_to&branch_id&source_document_type&source_document_id&page&limit` | calculation_log.view · tenant | `date_from` و`date_to` **إجباريين** (على `tax_date`). `limit` حتى 100 (افتراضي 25). الأحدث أول |
| `GET /tax/calculation-log/:id`                                                                            | calculation_log.view · tenant | العنصر + `request_payload` (المدخلات) + `response_payload` (النتيجة كاملة) + `breakdown`       |

```json
{
  "items": [
    {
      "id": "uuid",
      "branch_id": "uuid",
      "branch_name": "Main Head Office",
      "channel": "dine_in",
      "source_document_type": "preview",
      "source_document_id": null,
      "tax_date": "2026-10-25",
      "currency_code": "JOD",
      "raw_amount": "2.7600",
      "rounded_amount": "2.7600",
      "rounding_adjustment": "0.0000",
      "exemption_id": null,
      "exempted_amount": "0.0000",
      "estimated": false,
      "client_occurred_at": null,
      "server_received_at": "...",
      "created_by": "uuid",
      "created_by_name": "..."
    }
  ],
  "total": 12,
  "page": 1,
  "limit": 25
}
```

- `client_occurred_at` = `transaction_at` إذا انبعت.
- ما في أي endpoint للتعديل أو الحذف، والداتابيز نفسها بترفض.

| الخطأ                           | متى                                   |
| ------------------------------- | ------------------------------------- |
| `400`                           | `date_from` / `date_to` ناقصين أو غلط |
| `422 INVALID_DATE_RANGE`        | `date_to` قبل `date_from`             |
| `404 CALCULATION_LOG_NOT_FOUND` |                                       |

---

## 12. أسباب الإعفاء (إعداد الأونر)

| Method · Path                      | الصلاحية                                                    | ملاحظة                                                                                 |
| ---------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /tax/exemption-reasons`       | **أي وحدة من** `tax.exemption.request` / `approve` / `view` | الفعّالة (للكاشير)؛ `?all=true` للكل (شاشة الإعداد). مرتبة بـ `sort_order` بعدين الاسم |
| `POST /tax/exemption-reasons`      | config.configure · tenant                                   | `{ code, name, requires_certificate?, requires_attachment?, sort_order? }` ← `201`     |
| `PATCH /tax/exemption-reasons/:id` | config.configure · tenant                                   | `{ name?, requires_certificate?, requires_attachment?, is_active?, sort_order? }`      |

- `code`: `A-Z 0-9 _` حتى 40 (بيتحول capital). `name` حتى 150. `requires_certificate` افتراضي `true`، `requires_attachment` افتراضي `false`، `sort_order` int ≥ 0 (افتراضي 0).

```json
{
  "id": "uuid",
  "code": "EMBASSY",
  "name": "سفارة",
  "requires_certificate": true,
  "requires_attachment": false,
  "is_active": true,
  "sort_order": 0,
  "created_by": "uuid",
  "created_at": "...",
  "updated_by": null,
  "updated_at": null
}
```

| الخطأ                              | متى               |
| ---------------------------------- | ----------------- |
| `409 EXEMPTION_REASON_CODE_EXISTS` | كود مكرر          |
| `404 EXEMPTION_REASON_NOT_FOUND`   | (PATCH)           |
| `422 NOTHING_TO_UPDATE`            | (PATCH) body فاضي |

---

## 13. إعفاء الفاتورة

### التسلسل (شاشة الكاشير)

1. معاينة الفاتورة عادي: `POST /tax/compute` ← خدي `totals.sales_tax`.
2. **«فاتورة معفاة»** ← `POST /tax/exemptions` بـ `tax_amount` = ضريبة المعاينة.
3. إذا السبب `requires_attachment` ← `POST /tax/exemptions/:id/attachment`.
4. إذا `status = "pending_approval"` ← «بانتظار موافقة المدير» (بيوصله إشعار، ولما يقرر بيوصل الكاشير إشعار).
5. إذا `approved` ← `POST /tax/compute` مع `exemption_id`.
6. الفاتورة الحقيقية (الـ POS لاحقاً): نفس الشي مع `source_document_type` + `source_document_id` ← `used`.

**الموافقة:**

- ضريبة الإعفاء **≤ `exemption_approval_threshold`** للفرع ← موافقة فورية (`approval_mode: "threshold"`).
- **فوق الحد أو الحد `null`** ← بده موافقة، إلا إذا الطالب عنده `tax.exemption.approve` على الفرع (`approval_mode: "self"`). الموافقة اليدوية: `approval_mode: "manual"`.

**الحالات:** `pending_approval` ← `approved` ← `used` · `pending_approval` ← `rejected` · (`pending_approval` أو `approved`) ← `cancelled`.

| Method · Path                                                         | الصلاحية                                           | ملاحظة                                                                                                                          |
| --------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `POST /tax/exemptions`                                                | exemption.request · branch (`branch_id` بالـ body) | `201` ← الإعفاء                                                                                                                 |
| `GET /tax/exemptions?branch_id&status&date_from&date_to&q&page&limit` | exemption.view · any                               | `{ items, total, page, limit }` الأحدث أول. التواريخ على `requested_at`. `q`: الجهة، رقم الشهادة، رقم الفاتورة. `limit` حتى 100 |
| `GET /tax/exemptions/:id`                                             | exemption.view · any                               |                                                                                                                                 |
| `POST /tax/exemptions/:id/attachment`                                 | exemption.request · any                            | multipart، الحقل `file` (PDF/JPG/PNG حتى 10MB). بيستبدل الملف القديم. بس بـ `pending_approval` / `approved` ← `200` الإعفاء     |
| `GET /tax/exemptions/:id/attachment`                                  | exemption.view · any                               | الملف نفسه (inline)                                                                                                             |
| `POST /tax/exemptions/:id/approve`                                    | exemption.approve · any                            | بس `pending_approval`. الطالب ما بيوافق على طلبه ← `200`                                                                        |
| `POST /tax/exemptions/:id/reject`                                     | exemption.approve · any                            | `{ "reason": "..." }` (إجباري، حتى 500) ← `200`                                                                                 |
| `POST /tax/exemptions/:id/cancel`                                     | exemption.request · any                            | قبل الاستعمال ← `200`                                                                                                           |

**`POST /tax/exemptions` body:**
| الحقل | النوع |
|---|---|
| `branch_id` | uuid |
| `reason_code` | `A-Z 0-9 _` حتى 40 (بيتحول capital) |
| `entity_name` | نص حتى 200، إجباري |
| `certificate_no` | نص حتى 100 — إجباري إذا السبب `requires_certificate` |
| `notes` | نص حتى 500 |
| `tax_amount` | > 0 (4 خانات) — أقصى ضريبة بتنعفى |

**الإعفاء:**

```json
{
  "id": "uuid",
  "branch_id": "uuid",
  "branch_name": "فرع خلدا",
  "reason_id": "uuid",
  "reason_code": "EMBASSY",
  "reason_name": "سفارة",
  "requires_attachment": false,
  "entity_name": "سفارة اليابان",
  "certificate_no": "JP-2026-77",
  "notes": null,
  "tax_amount": "16.0000",
  "currency_code": "JOD",
  "status": "approved",
  "approval_mode": "threshold",
  "has_attachment": false,
  "file_name": null,
  "file_mime": null,
  "file_size": null,
  "customer_id": null,
  "requested_by": "uuid",
  "requested_by_name": "...",
  "requested_at": "...",
  "decided_by": "uuid",
  "decided_by_name": "...",
  "decided_at": "...",
  "rejection_reason": null,
  "used_at": null,
  "used_document_type": null,
  "used_document_id": null,
  "calculation_log_id": null,
  "cancelled_by": null,
  "cancelled_at": null
}
```

`customer_id` فاضي هلأ (بيترتبط بالعميل مع الـ CRM).

| الخطأ                                             | متى                                          |
| ------------------------------------------------- | -------------------------------------------- |
| `404 BRANCH_NOT_FOUND`                            |                                              |
| `422 EXEMPTION_REASON_NOT_FOUND { reason_code }`  | سبب غلط أو معطّل                             |
| `422 EXEMPTION_CERTIFICATE_REQUIRED`              |                                              |
| `404 EXEMPTION_NOT_FOUND`                         |                                              |
| `403 CANNOT_APPROVE_OWN_EXEMPTION`                |                                              |
| `422 EXEMPTION_ATTACHMENT_REQUIRED`               | موافقة بدون صورة الشهادة (والسبب بدها)       |
| `409 INVALID_EXEMPTION_STATUS { status }`         | موافقة/رفض/إلغاء/رفع ملف بحالة غلط           |
| `422 FILE_REQUIRED` · `422 FILE_TYPE_NOT_ALLOWED` | رفع الملف (النوع بيتفحص من محتوى الملف كمان) |
| `413` (بدون `code`)                               | ملف أكبر من 10MB — بيرفضه الرفع قبل ما يوصل  |
| `404 FILE_NOT_FOUND`                              | تنزيل ملف مش موجود                           |

---

## 14. الإشعارات (ضيفوا جملها)

| type                     | category · priority | لمين                                                                            | params                                                                |
| ------------------------ | ------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `tax.exemption_pending`  | approvals · action  | `tax.exemption.approve` على الفرع (بتتجمّع لكل فرع) — بينحسم بالقرار أو الإلغاء | `entity_name, reason_name, certificate_no, tax_amount, currency_code` |
| `tax.exemption_approved` | my_requests · info  | الطالب (بالموافقة اليدوية بس)                                                   | نفسها + `reason: null`                                                |
| `tax.exemption_rejected` | my_requests · info  | الطالب                                                                          | نفسها + `reason`                                                      |

`entity.kind = "tax_exemption"`، `tax_amount` بخانتين.

---

## 15. اقتراح للشاشات

- **إعدادات الضريبة (الأم) — Setup Wizard:** checklist من `GET /tax/setup-status` بالأعلى، وبعدين بالترتيب:
  1. المجموعات الضريبية ← 2. النسب لكل بلد (لكل مجموعة `standard` ولكل بلد فيه فرع) ← 3. الأساس + الضمنية ← 4. (أساس القناة) مجموعة لكل قناة ← 5. ضريبة الخدمة + الأصناف المعفاة منها ← 6. بيانات الفروع (الرقم الضريبي، السجل التجاري، حد الإعفاء) ← 7. الفترة الضريبية ← 8. `ready: true`.
  - طول ما `ready = false` الحساب رح يرفض بـ `TAX_CONFIG_MISSING`.
- **النسب:** جدول لكل مجموعة/بلد مع الفترات، زر «إلغاء» بس للمجدولة.
- **فروع مستثناة:** جدول `GET /tax/rate-overrides` مع الفرق (أحمر/أخضر) والحالة.
- **شاشة الفرع (مدير الفرع):** «النسب اللي بستعملها» (`.../rates`) + تعديل النسبة + «رجوع لنسبة الأم».
- **المينو:** القوائم المنسدلة للمجموعات، ومصدر المجموعة جنب كل قناة.
- **سجل التغييرات** و**سجل الحسابات** (للمدقق): جداول بفلاتر، والتفصيل بيعرض المدخلات والنتيجة.
- **الكاشير:** زر «فاتورة معفاة» ← فورم (السبب، الجهة، رقم الشهادة، الصورة إذا لازم) ← حالة «بانتظار الموافقة» أو الحساب مباشرة.
- **سجل الإعفاءات:** فلاتر بالحالة والفرع والتاريخ والبحث، وأزرار موافقة/رفض للي عنده الصلاحية، وعرض الشهادة.

---

## 16. شو تغيّر عن العقود القديمة (T1، T1b، T2، T3)

1. **عقد واحد** بدل الأربعة، وانشالت أقسام نتائج التست.
2. **مجموعة الكومبو لكل قناة:** ترتيب الكومبو صار: قناة الكومبو ← الكومبو ← الكاتيجوري، و`tax_group_source` فيه قيمة جديدة `combo_channel`. وفي endpoints `GET/PUT/DELETE /menu/combos/:id/tax-groups/:channel` (الرد مفتاحه `item_id` = id الكومبو).
3. **بأساس القناة** `tax_group_code` بالبند **بينتجاهل** (T2 كان بيقول إنه بيفرض مجموعة دايماً).
4. **`GET /tax/exemption-reasons`** بتفتح لأي حدا عنده `tax.exemption.request` أو `approve` أو `view` (الكاشير والمحاسب والمدقق).
5. **الحقول الكاملة بالردود:** السبب فيه `created_by, updated_by, created_at, updated_at`؛ الإعفاء فيه `cancelled_by`؛ عنصر override فيه `tax_group_id, tax_group_name, created_by, ended_at, cancelled_at`؛ `GET .../rates` كل مجموعة فيها `tax_group_id, tax_group_name, head_office_rate, branch_rate, branch_override_id` دايماً.
6. **سجل الحسابات:** كل عنصر فيه `exemption_id` و`exempted_amount`. خطأ جديد `422 INVALID_DATE_RANGE`، و`404 CALCULATION_LOG_NOT_FOUND`.
7. **`exempted_amount`** موجود على سطور `sales_tax` بالـ `breakdown` **دايماً** (`0.0000` بدون إعفاء)، ومش على سطر ضريبة الخدمة. والإعفاء بيصفّر كمان ضريبة المبيعات على ضريبة الخدمة.
8. **`service_charge_taxable`** بالـ compute بيرجع `null` إذا ضريبة الخدمة ما بتنطبق على القناة.
9. **`PUT /tax/channels/:channel`** بيرجّع **الست قنوات** (ما كان موضّح).
10. **`usage.menu_items`** بيعد الأصناف **والكومبوهات**.
11. **`active_overrides`** بيعد الساري **والمجدول**.
12. **setup-status:** تنبيهات القناة فيها `channel`؛ فحص أكواد المينو بيشمل الكومبوهات ومجموعاتها لكل قناة؛ والصنف اللي إله مجموعة على أي قناة ما بينعد «بدون مجموعة».
13. **أخطاء ما كانت مذكورة:** `BRANCH_COUNTRY_UNDEFINED`، `HEAD_OFFICE_MISSING`، `TAX_RATE_NOT_FOUND`، `BRANCH_NOT_FOUND` (config/rates/overrides/exemptions)، `NOTHING_TO_UPDATE` (config الفرع، أسباب الإعفاء)، `EXEMPTION_REASON_NOT_FOUND 404` (PATCH)، `EXEMPTION_NOT_FOUND 404` (مسارات الإعفاء؛ بالـ compute بيضل 422)، `FILE_NOT_FOUND`، `INVALID_CHANNEL`، وأخطاء الصلاحيات العامة. وتفاصيل جديدة: `TAX_RATE_PERIOD_OVERLAP` فيه `conflicting_from`، `PRICE_MODE_CONFIRMATION_REQUIRED` فيه `current, requested`، `EXEMPTION_ALREADY_USED` فيه `used_document_id`.
14. **الملف الأكبر من 10MB** بيرجع `413` بدون `code` (مش `422 FILE_TOO_LARGE` زي ما كان بـ T3).
15. **`DELETE .../tax-groups/:channel`** وما في مجموعة ← `404 TAX_GROUP_NOT_FOUND` (نفس الكود بس 404).
16. **إشعار `tax.exemption_approved`** فيه `reason: null`، وبيوصل بالموافقة اليدوية بس.
17. **حد الإعفاء** `exemption_approval_threshold` صار جزء من شكل الفرع الأساسي (`GET /tax/branches` و`/config`).

### تصليحات 2026-10-26 (v2.1)

18. **`POST /tax/compute`** ما بيستهلك الإعفاء أبداً (معاينة بس).
19. **`POST /tax/compute`** بيرفض قناة مش مفعّلة بالفرع ← `422 CHANNEL_NOT_ENABLED`.
20. **الكومبو** بينعفى من ضريبة الخدمة إذا كل أصنافه معفاة.
21. **إلغاء نسبة (أو تعديل فرع) مجدولة بالنص** ما بيترك أيام بدون نسبة.
22. **`null`** بحقول مش nullable (`price_includes_tax`، `service_charge_enabled`، `service_charge_channels`، `confirm_price_mode_change`، `name` و`is_active` بالمجموعة والسبب، `requires_*` و`sort_order` بالسبب) صار `400` بدل `500`.
