# عقد الفرونت الكامل — موديول إدارة العملاء CRM (الإصدار C2)

التاريخ: 2026-11-09 — المصدر: `src/modules/crm/**` (الكنترولرز والـ DTOs والسيرفسز الفعلية) وسيدز الصلاحيات `047` و`058`. كل المسارات تحت `/api/v1`، والـ Bearer مطلوب على الجميع. هذا العقد يحل محل `CRM_Frontend_Contract_AR.md` وقسم CRM في `W6`.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }` (ValidationPipe whitelist: أي حقل زيادة بالجسم = رفض). 422 قواعد عمل، 404 غير موجود، 409 تعارض، 403 ممنوع. الشكل `{ code, message }` وأحياناً حقول إضافية (`blockers`, `balance`).
- **العميل ملف واحد لكل المطعم** (مش لكل فرع)، فكل الصلاحيات `scope: any` ما عدا ثلاثة استثناءات:
  - `crm.vip.configure` نطاقها `tenant` (المالك/المدير العام فقط عملياً).
  - `POST /customers/:id/visits` نطاق `branch` ويقرأ `branch_id` من الجسم.
  - عمليات المحفظة تتحقق أن `branch_id` بالجسم ضمن نطاق بيانات المستخدم (يطلع 403 إن لا).
- **الجوال:** المفتاح الفريد، يُخزّن بصيغة E.164. تقدر ترسل `0791234567` أو `+962791234567`؛ السيرفر يطبّعه حسب رمز دولة المطعم. الرد دائماً E.164.
- **المبالغ:** نصوص بحد أقصى 4 خانات عشرية (`/^\d{1,14}(\.\d{1,4})?$/`) بالمحفظة؛ والردود 4 خانات. أما `min_spend_threshold` و`discount_value` بالـ VIP فأرقام (number) بالطلب.
- **الترقيم:** `{ items, total, page, limit }`. `page` ≥ 1. الحد الأعلى للـ limit: 100 (العملاء، الزيارات، VIP history) أو 200 (محفظة، DSAR، segments members). الافتراضي 50 غالباً.
- **Idempotency-Key:** إجبارية (8–100 حرف) على `POST wallet/topups` و`POST wallet/adjustments` فقط. غيابها → 400 `IDEMPOTENCY_KEY_INVALID`. نفس المفتاح بمحتوى مختلف → 409 `IDEMPOTENCY_KEY_REUSED`. نفس المفتاح ونفس المحتوى → يرجع نفس الحركة (لا تتكرر). ولّد UUID جديد لكل محاولة المستخدم، وأعد استخدامه فقط عند إعادة المحاولة بعد انقطاع.
- **الملف المجهول (anonymized) أو المدموج (merged):** ما يتعدّل (409 `CRM_CUSTOMER_ANONYMIZED`)، وما يظهر بالبحث بالجوال `lookup`.
- **التدقيق:** كل كتابة تنسجل بسجل CRM audit (لا يوجد endpoint لقراءته حالياً، انظر الفجوات).

## 1) خريطة الشاشات

| الشاشة                     | الاستخدام        | المسارات                                     |
| -------------------------- | ---------------- | -------------------------------------------- |
| قائمة العملاء + بحث        | الكاشير/المدير   | `GET /customers`                             |
| بحث سريع بالجوال (POS)     | الكاشير          | `GET /customers/lookup?phone=`               |
| إضافة عميل (مع الموافقة)   | الكاشير          | `POST /customers` + نص الموافقة من الإعدادات |
| ملف العميل (تبويبات)       | الكل             | `GET /customers/:id` ثم التبويبات أدناه      |
| تبويب: التفضيلات والحساسية | الكل             | `/customers/:id/preferences`                 |
| تبويب: العناوين            | الكاشير/الدليفري | `/customers/:id/addresses`                   |
| تبويب: الملاحظات           | الكل             | `/customers/:id/notes`                       |
| تبويب: المناسبات           | المدير/التسويق   | `/customers/:id/occasions`                   |
| تبويب: الزيارات            | الكل             | `/customers/:id/visits`                      |
| تبويب: VIP + السجل         | المدير           | `/customers/:id/vip-status...`               |
| تبويب: المحفظة             | الكاشير/المحاسب  | `/customers/:id/wallet...`                   |
| دمج مكررين                 | المدير العام+    | `POST /customers/:id/actions/merge`          |
| إعداد شرائح VIP            | المالك           | `/customers/vip-tiers...`                    |
| الشرائح (Segments)         | التسويق          | `/crm/segments...`                           |
| المناسبات القادمة          | التسويق          | `GET /crm/occasions/upcoming`                |
| طلبات الخصوصية DSAR        | المدير           | `/crm/dsar...`                               |
| الاحتفاظ بالبيانات         | المالك           | `/crm/retention...`                          |
| إعدادات CRM                | المالك           | `/crm/settings`                              |

## 2) الصلاحيات ومن يملكها (من السيد 047 و058)

| الصلاحية                         | OWNER | GM  | BRANCH_MGR | CASHIER  | WAITER   | ACCOUNTANT/HQ_ACC/CFO |
| -------------------------------- | ----- | --- | ---------- | -------- | -------- | --------------------- |
| crm.customer.view                | ✔     | ✔   | ✔          | ✔        | ✔        | ✔                     |
| crm.customer.create              | ✔     | ✔   | ✔          | ✔        | ✘        | ✘                     |
| crm.customer.update (يشمل الحظر) | ✔     | ✔   | ✔          | ✘        | ✘        | ✘                     |
| crm.customer.change-phone        | ✔     | ✔   | ✔          | ✘        | ✘        | ✘                     |
| crm.customer.merge               | ✔     | ✔   | ✘          | ✘        | ✘        | ✘                     |
| crm.preference.view / manage     | ✔     | ✔   | ✔          | ✔ / ✔    | view فقط | view فقط (قراءة)      |
| crm.vip.view                     | ✔     | ✔   | ✔          | ✔        | ✘        | ✔                     |
| crm.vip.configure / override     | ✔     | ✔   | ✘          | ✘        | ✘        | ✘                     |
| crm.visit.view / create          | ✔     | ✔   | ✔          | ✔ / ✔    | ✘        | view                  |
| crm.address.view / manage        | ✔     | ✔   | ✔          | ✔ / ✔    | view فقط | view                  |
| crm.note.view / manage           | ✔     | ✔   | ✔          | view فقط | view فقط | view                  |
| crm.occasion.view / manage       | ✔     | ✔   | ✔          | view     | ✘        | view                  |
| crm.wallet.view                  | ✔     | ✔   | ✔          | ✔        | ✘        | ✔                     |
| crm.wallet.topup                 | ✔     | ✔   | ✔          | ✔        | ✘        | ✘                     |
| crm.wallet.adjust                | ✔     | ✘   | ✘          | ✘        | ✘        | ✔                     |
| crm.segment.view / manage        | ✔     | ✔   | ✘          | ✘        | ✘        | view                  |
| crm.dsar.view / manage           | ✔     | ✔   | ✘          | ✘        | ✘        | view                  |
| crm.privacy.manage               | ✔     | ✔   | ✘          | ✘        | ✘        | ✘                     |
| crm.settings.view / configure    | ✔     | ✔   | ✘          | ✘        | ✘        | view                  |

> الجدول مشتق من ملفات السيد؛ الأدوار التي لا تظهر (مثل HR) ما عندها شي. تأكد من الدور الفعلي من `GET /auth/me` (الصلاحيات) واخفِ الأزرار حسب الصلاحية — لا تعتمد على الدور.
> ملاحظة: `crm.vip.override` موجودة بـ047 والتوزيع الدقيق لأدوار 047 (FRONT_LINE/المدير) تأكد منه بالسيد؛ ما كل الأدوار فوق مؤكدة لسطر 047 بالتفصيل.

## 3) العملاء — `customers`

| الطريقة | المسار                                        | الصلاحية            | ملاحظة                                                          |
| ------- | --------------------------------------------- | ------------------- | --------------------------------------------------------------- |
| GET     | `/customers?q&segment&blacklisted&page&limit` | crm.customer.view   | `q` يبحث بالاسم/الجوال (≥3 أرقام تطابق جزء الجوال). limit ≤ 100 |
| GET     | `/customers/lookup?phone=`                    | crm.customer.view   | 404 `CRM_CUSTOMER_NOT_FOUND` إن ما في. لا يرجع المجهول/المدموج  |
| GET     | `/customers/:id`                              | crm.customer.view   | الملف الكامل + VIP + الحساسية                                   |
| POST    | `/customers`                                  | crm.customer.create | 201                                                             |
| PATCH   | `/customers/:id`                              | crm.customer.update | تغيير الجوال يحتاج إضافةً `crm.customer.change-phone`           |

**قائمة العملاء (عنصر):** `id, phone, name, segment_code, lifetime_orders, lifetime_spend, last_order_at, is_blacklisted, anonymized_at`.

**الملف (`GET /customers/:id`):** `id, phone, name, email, dob, gender, acquisition_source, lifetime_orders, lifetime_spend (string), first_order_at, last_order_at, segment_code, churn_risk_score, merged_into, is_blacklisted, blacklist_reason, consent_recorded_at, consent_source, consent_version, anonymized_at, created_at, updated_at` + `vip` (`{tier_id, tier_code, tier_name, priority, effective_from, at_risk_since}` أو `null`) + `allergies[] {id, value, severity}` + `allergy_alert` (true إذا فيه حساسية `severe` أو `life_threatening` → اعرض بانر أحمر بالـ POS).

**إنشاء (POST):** `phone` (5–25، إجباري)، `name` (1–150، إجباري)، `email`، `dob` (ISO date)، `gender` (`male|female|other`)، `acquisition_source` (≤50)، `consent_given` (**لازم `true`** وإلا 422 `CRM_CONSENT_REQUIRED`)، `consent_source` (`pos|web|mobile|staff|import`)، `consent_version` (≤20). اعرض نص الموافقة للعميل قبل ما يضغط الكاشير "موافق" (انظر الفجوة 1).

**تعديل (PATCH):** كل الحقول اختيارية؛ `email/dob/gender/acquisition_source` تقبل `null` للمسح. `is_blacklisted=true` يتطلب `blacklist_reason` (أو موجود مسبقاً) وإلا 422 `CRM_BLACKLIST_REASON_REQUIRED`؛ فك الحظر يمسح السبب. جسم فاضي يرجع الملف بدون تغيير.

**شرائح الصحة `segment_code`:** `new | active | regular | at_risk | churned` (تُحسب تلقائياً).

أخطاء: `CRM_INVALID_PHONE` (422) · `CRM_PHONE_DUPLICATE` (409) · `CRM_PHONE_CHANGE_FORBIDDEN` (403) · `CRM_CONSENT_REQUIRED` (422) · `CRM_BLACKLIST_REASON_REQUIRED` (422) · `CRM_CUSTOMER_ANONYMIZED` (409) · `CRM_CUSTOMER_NOT_FOUND` (404).

## 4) التفضيلات والحساسية — `customers/:customerId/preferences`

| GET | `| crm.preference.view | قائمة |
| POST |` | crm.preference.manage | `{preference_type, value, severity?, notes?}` |
| DELETE | `/:preferenceId` | crm.preference.manage | 204 |

- `preference_type`: `dietary | allergy | favorite_item`. `value` 1–200. `notes` ≤500.
- `severity` (`mild | moderate | severe | life_threatening`) **إجباري عند allergy** → 422 `CRM_ALLERGY_SEVERITY_REQUIRED`.
- تكرار نفس النوع+القيمة (غير حساس لحالة الأحرف) → 409 `CRM_PREFERENCE_DUPLICATE`. قيمة فاضية → 422 `CRM_PREFERENCE_VALUE_REQUIRED`. 404 `CRM_PREFERENCE_NOT_FOUND`.
- لا يوجد PATCH: التعديل = حذف + إضافة. الحساسية بيانات صحية وكل إضافة/حذف مسجّل.

## 5) العناوين — `customers/:customerId/addresses`

GET (crm.address.view) · POST/PATCH/DELETE (crm.address.manage، DELETE يرجع 204).

- الحقول: `label` ≤30، `line1` (إجباري 2–200)، `line2`، `city`، `area`، `building` (≤100)، `notes` ≤300، `latitude` (-90..90)، `longitude` (-180..180)، `is_default`.
- أول عنوان يصير افتراضي تلقائياً. تعيين `is_default:true` يلغي الافتراضي السابق. بالـ PATCH تقدر ترسل `null` لمسح الحقول الاختيارية.
- الترتيب: الافتراضي أولاً. خطأ: `CRM_ADDRESS_NOT_FOUND` (404).

## 6) الملاحظات — `customers/:customerId/notes`

GET (crm.note.view) · POST/PATCH/DELETE (crm.note.manage).

- `body` 1–1000 (يُقصّ)، `visibility` = `all | managers` (افتراضي all)، `is_pinned`.
- **الفلترة بالسيرفر:** من ما عنده `crm.note.manage` ما يشوف ملاحظات `managers` ولا يكتبها (403 `CRM_NOTE_MANAGERS_ONLY`). الصلاحية هي المعيار وليس اسم الدور.
- الترتيب: المثبّتة أولاً. 404 `CRM_NOTE_NOT_FOUND`.

## 7) المناسبات

| GET | `/customers/:customerId/occasions` | crm.occasion.view |
| POST | `/customers/:customerId/occasions` | crm.occasion.manage |
| DELETE | `/customers/:customerId/occasions/:occasionId` | crm.occasion.manage (204) |
| GET | `/crm/occasions/upcoming?days&occasion_type` | crm.occasion.view |

- `occasion_type`: `birthday | anniversary | other`. `month` 1–12، `day` 1–31، `year` اختياري (1900–2200)، `label` ≤100. تاريخ غير موجود (30 فبراير) → 422 `CRM_OCCASION_DATE_INVALID`. 404 `CRM_OCCASION_NOT_FOUND`.
- `upcoming`: `days` 1–366 (افتراضي 7). الرد `{days, items[]}` وكل عنصر فيه `customer_name`, `label`, `month`, `day`, `year`, `next_date` (YYYY-MM-DD)، `days_until`. **الموديول فقط يعرض، ما يرسل رسائل** (الإرسال بموديول التسويق).

## 8) الزيارات — `customers/:customerId/visits`

- GET (crm.visit.view): `?branch_id&page&limit`؛ العنصر: `id, branch_id, branch name, order_id, channel, party_size, checked_in_at, checked_out_at, is_voided`.
- POST (crm.visit.create، نطاق فرع من `branch_id` بالجسم): `{branch_id (إجباري), party_size (1–500), checked_in_at}` — زيارة يدوية بدون طلب. فرع غلط → 422 `BRANCH_NOT_FOUND`.
- زيارات الطلبات تُنشأ تلقائياً من الدفع بالـ POS؛ زيارة طلب ملغى تظهر `is_voided=true` ولا تُحسب.

## 9) VIP

| الطريقة | المسار                                                 | الصلاحية                            |
| ------- | ------------------------------------------------------ | ----------------------------------- |
| GET     | `/customers/vip-tiers?include_inactive=true`           | crm.vip.view                        |
| POST    | `/customers/vip-tiers`                                 | crm.vip.configure                   |
| PATCH   | `/customers/vip-tiers/:tierId`                         | crm.vip.configure                   |
| PUT     | `/customers/vip-tiers/:tierId/discount-policy`         | crm.vip.configure                   |
| DELETE  | `/customers/vip-tiers/:tierId/discount-policy`         | crm.vip.configure (204)             |
| GET     | `/customers/:customerId/vip-status`                    | crm.vip.view → `{customer_id, vip}` |
| GET     | `/customers/:customerId/vip-status/history?page&limit` | crm.vip.view                        |
| POST    | `/customers/:customerId/vip-status/actions/override`   | crm.vip.override (200)              |

- **شريحة (POST):** `tier_code` (`^[A-Z0-9_]{2,30}$`)، `name` ≤100، `min_spend_threshold` (≥0، 4 خانات)، `min_visit_count` (≥0)، `evaluation_window_days` (1–3650)، `demotion_grace_days` (0–365)، `priority` (≥1، الأعلى = أصعب). التعديل نفس الحقول ما عدا الكود + `is_active`.
- كل شريحة في القائمة فيها `discount_policy` (أو null).
- **سياسة الخصم (PUT):** `discount_type` = `percentage|amount`، `discount_value` ≥0.0001 (النسبة ≤100 وإلا 422 `CRM_VIP_DISCOUNT_INVALID`)، `max_discount_amount` (أو null)، `scope` = `whole_order|matched_categories`، `stackable`. الـ POS يطبقها كسطر خصم `vip_auto`.
- **Override:** `{tier_id | null, reason}` — `null` يشيل الـ VIP. السبب إجباري → 422 `CRM_VIP_REASON_REQUIRED`. نفس الشريحة → 409 `CRM_VIP_NO_CHANGE`. شريحة مؤرشفة → 422 `CRM_VIP_TIER_INACTIVE`.
- **السلّم:** الأولوية الأعلى لازم تكون أصعب (إنفاق وزيارات ≥ الأدنى وواحد منهم أكبر) وإلا 409 `CRM_VIP_TIER_OVERLAP`. أولوية مأخوذة بشريحة فعالة → 409 `CRM_VIP_TIER_PRIORITY_TAKEN`. كود مكرر → 409 `CRM_VIP_TIER_CODE_EXISTS`. شريحة عليها عملاء لا تُحذف/تُؤرشف → 409 `CRM_VIP_TIER_IN_USE`.
- أخطاء أخرى: 404 `CRM_VIP_TIER_NOT_FOUND`، 404 `CRM_VIP_POLICY_NOT_FOUND`.
- الترقية تلقائية عند الدفع، والتنزيل بعد فترة السماح بالمهمة اليومية. `at_risk_since` مو null = العميل بفترة سماح قبل التنزيل.

## 10) المحفظة — `customers/:customerId/wallet`

| GET | ``| crm.wallet.view |`{customer_id, balance, funding_by_branch[{branch_id, branch_name, balance}], updated_at}`|
| GET |`/transactions?page&limit`| crm.wallet.view |`limit ≤200`، الأحدث أولاً |
| POST | `/topups`| crm.wallet.topup | **201**، Idempotency-Key إجباري |
| POST |`/adjustments` | crm.wallet.adjust | **201**، Idempotency-Key إجباري |

- **Top-up:** `{amount, method: cash|card|bank_transfer, branch_id, terminal_id?, reference?}`.
  - `cash` يتطلب `terminal_id` (422 `CRM_WALLET_TERMINAL_REQUIRED`) ووردية وجلسة نقدية مفتوحة على الجهاز بنفس الفرع (409 `POS_NO_OPEN_SHIFT`).
- **Adjustment:** `{amount, direction: in|out, branch_id, reason (5–500)}`. السحب (`out`) لا يتجاوز الرصيد ولا حصة الفرع من الرصيد → 422 `CRM_WALLET_INSUFFICIENT` (فيه `balance` بالرد).
- المبلغ ≤ 0 → 422 `CRM_WALLET_AMOUNT_INVALID`. عميل مجهول/مدموج → 409 `CRM_CUSTOMER_INACTIVE`.
- **أنواع الحركة `tx_type`:** `topup | adjust_in | adjust_out | spend | refund | reversal` (والدمج ينتج حركات نقل). الحركة: `id, tx_type, amount, balance_after, branch_id, method, reference/reason, created_by, created_at` وغيرها.
- الرصيد لا ينزل تحت صفر أبداً. السجل append-only (التصحيح = حركة جديدة). الصرف من المحفظة يتم بدفع الـ POS (مو من هنا). كل فرع كيان قانوني: الرصيد موزّع حسب الفرع الذي استلم المال (`funding_by_branch`).
- بعد 5xx أو انقطاع: أعد نفس الطلب بنفس المفتاح.

## 11) الشرائح اليدوية Segments — `crm/segments`

| GET | ``| crm.segment.view | `{items}` |
| POST | `/preview` | crm.segment.view (200) | `{rules}` → `{count, sample[10]}` |
| POST |`` | crm.segment.manage | `{name 2–100, description ≤300, rules}` |
| GET | `/:id` | view | |
| PATCH | `/:id` | manage | `name, description, rules, is_active` |
| DELETE | `/:id` | manage (204) | |
| GET | `/:id/members?page&limit` | view | |

- **rules:** `min_spend, max_spend, min_visits, max_visits, branch_id (طلب عند هذا الفرع)، last_order_older_than_days, last_order_within_days, health[] (≤5 من new/active/regular/at_risk/churned)، vip_tier_ids[] (≤20)، has_allergy`. كلها اختيارية وتُجمع بـ AND.
- اسم مكرر → 409 `CRM_SEGMENT_NAME_EXISTS`. 404 `CRM_SEGMENT_NOT_FOUND`. اعرض عدد الأعضاء بالـ preview قبل الحفظ.
- `POST /crm/health/actions/recalculate` (crm.segment.manage، 200) يعيد حساب شرائح الصحة وتنزيلات VIP الآن → `{customers_updated, vip_customers_checked}`.

## 12) دمج المكررين

`POST /customers/:customerId/actions/merge` (crm.customer.merge، 200) — الجسم `{duplicate_id, reason (5–500)}`؛ `:customerId` هو **الناجي**. المكرر لا يُحذف: يُعلَّم `merged_into` وتنتقل إليه كل البيانات (طلبات، فواتير، دفعات، شيكات، زيارات، تفضيلات، عناوين، ملاحظات، مناسبات، رصيد المحفظة...). التفضيلات المكررة تُتخطى.
أخطاء: `CRM_MERGE_SAME_CUSTOMER` (422) · `CRM_MERGE_NOT_ALLOWED` (409: مجهول أو مدموج مسبقاً) · `CRM_CUSTOMER_NOT_FOUND` (404). **لا رجعة بالدمج**: اعرض تأكيداً واضحاً.

## 13) الخصوصية DSAR والاحتفاظ

| GET | `/crm/dsar?status&customer_id&page&limit` | crm.dsar.view |
| POST | `/crm/dsar` | crm.dsar.manage (201) `{customer_id, request_type, details?}` |
| GET | `/crm/dsar/:id` | crm.dsar.view |
| POST | `/crm/dsar/:id/actions/start` | manage (200) |
| POST | `/crm/dsar/:id/actions/complete` | manage (200) `{fields?: {name, email, dob}}` |
| POST | `/crm/dsar/:id/actions/reject` | manage (200) `{reason 5–500}` |
| GET | `/crm/retention/candidates?limit` | crm.privacy.manage → `{retention_months, items}` |
| POST | `/crm/retention/actions/anonymize` | crm.privacy.manage (200) `{customer_ids?[]}` → `{anonymized, skipped[]}` |

- `request_type`: `access | rectify | erase | portability`. الحالات: `open → in_progress → completed | rejected`. الموعد `due_at` = الإنشاء + 30 يوم.
- complete حسب النوع: access/portability → تُحفظ بيانات العميل كاملة بحقل `result` (اعرضها/نزّلها للعميل)؛ rectify → **لازم `fields`** (422 `CRM_DSAR_FIELDS_REQUIRED`) وتُطبَّق؛ erase → إخفاء هوية (anonymize) وليس حذف: العناوين والملاحظات والمناسبات تُحذف والاسم/الجوال يُمسخ.
- منع الإخفاء إذا في رصيد محفظة أو طلب مفتوح → 409 `CRM_ERASE_BLOCKED` مع `blockers[]` (`open_order`, ورصيد المحفظة). `on_account_history` يظهر بالقائمة لكنه لا يمنع.
- start على غير open، أو complete/reject على مغلق → 409 `CRM_DSAR_STATE`. 404 `CRM_DSAR_NOT_FOUND`.
- مرشحو الاحتفاظ: عملاء آخر نشاط لهم أقدم من `retention_months` (افتراضي 36) ورصيدهم صفر. التنفيذ بحد أقصى 200 بالمرة.

## 14) إعدادات CRM

`GET /crm/settings` (crm.settings.view) · `PUT /crm/settings` (crm.settings.configure). الحقول كلها اختيارية بالـ PUT:
`retention_months` (1–240)، `auto_anonymize` (bool)، `consent_version` (≤20)، `consent_text` (20–4000)، `health_active_days`، `health_regular_days`، `health_at_risk_days` (أعداد صحيحة ≥1). لازم `active < regular < at_risk` وإلا 422 `CRM_HEALTH_THRESHOLDS_INVALID`. الرد: الإعدادات + `updated_at`.

## 15) المهام الخلفية (للمعلومة)

مؤقت كل 15 دقيقة: مرة باليوم يعيد حساب شرائح الصحة وتنزيلات VIP، ومرة بالشهر يُخفي هوية المنتهين حسب الاحتفاظ **فقط إذا `auto_anonymize=true`**. لا يوجد إشعار للمستخدم بنتائجها.

## 16) جدول رموز الأخطاء

| الرمز                                                                                                                                                                                           | HTTP | المعنى                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------- |
| VALIDATION_FAILED                                                                                                                                                                               | 400  | تحقق DTO                        |
| IDEMPOTENCY_KEY_INVALID                                                                                                                                                                         | 400  | مفتاح ناقص/طوله غلط             |
| IDEMPOTENCY_KEY_REUSED                                                                                                                                                                          | 409  | نفس المفتاح بمحتوى مختلف        |
| CRM_CUSTOMER_NOT_FOUND                                                                                                                                                                          | 404  |                                 |
| CRM_CUSTOMER_ANONYMIZED                                                                                                                                                                         | 409  | الملف مجهول                     |
| CRM_CUSTOMER_INACTIVE                                                                                                                                                                           | 409  | مجهول أو مدموج (محفظة)          |
| CRM_INVALID_PHONE                                                                                                                                                                               | 422  |                                 |
| CRM_PHONE_DUPLICATE                                                                                                                                                                             | 409  |                                 |
| CRM_PHONE_CHANGE_FORBIDDEN                                                                                                                                                                      | 403  | يحتاج crm.customer.change-phone |
| CRM_CONSENT_REQUIRED                                                                                                                                                                            | 422  |                                 |
| CRM_BLACKLIST_REASON_REQUIRED                                                                                                                                                                   | 422  |                                 |
| CRM_ALLERGY_SEVERITY_REQUIRED / CRM_PREFERENCE_VALUE_REQUIRED                                                                                                                                   | 422  |                                 |
| CRM_PREFERENCE_DUPLICATE                                                                                                                                                                        | 409  |                                 |
| CRM_PREFERENCE_NOT_FOUND / CRM_ADDRESS_NOT_FOUND / CRM_NOTE_NOT_FOUND / CRM_OCCASION_NOT_FOUND / CRM_SEGMENT_NOT_FOUND / CRM_DSAR_NOT_FOUND / CRM_VIP_TIER_NOT_FOUND / CRM_VIP_POLICY_NOT_FOUND | 404  |                                 |
| CRM_NOTE_MANAGERS_ONLY                                                                                                                                                                          | 403  |                                 |
| CRM_OCCASION_DATE_INVALID                                                                                                                                                                       | 422  |                                 |
| BRANCH_NOT_FOUND                                                                                                                                                                                | 422  | زيارة يدوية                     |
| CRM_VIP_REASON_REQUIRED / CRM_VIP_TIER_INACTIVE / CRM_VIP_DISCOUNT_INVALID                                                                                                                      | 422  |                                 |
| CRM_VIP_NO_CHANGE / CRM_VIP_TIER_CODE_EXISTS / CRM_VIP_TIER_PRIORITY_TAKEN / CRM_VIP_TIER_OVERLAP / CRM_VIP_TIER_IN_USE                                                                         | 409  |                                 |
| CRM_WALLET_AMOUNT_INVALID / CRM_WALLET_TERMINAL_REQUIRED / CRM_WALLET_INSUFFICIENT                                                                                                              | 422  |                                 |
| POS_NO_OPEN_SHIFT                                                                                                                                                                               | 409  |                                 |
| CRM_SEGMENT_NAME_EXISTS                                                                                                                                                                         | 409  |                                 |
| CRM_MERGE_SAME_CUSTOMER                                                                                                                                                                         | 422  |                                 |
| CRM_MERGE_NOT_ALLOWED                                                                                                                                                                           | 409  |                                 |
| CRM_DSAR_FIELDS_REQUIRED                                                                                                                                                                        | 422  |                                 |
| CRM_DSAR_STATE                                                                                                                                                                                  | 409  |                                 |
| CRM_ERASE_BLOCKED                                                                                                                                                                               | 409  | مع `blockers[]`                 |
| CRM_HEALTH_THRESHOLDS_INVALID                                                                                                                                                                   | 422  |                                 |
| 403 من الحارس                                                                                                                                                                                   | 403  | لا صلاحية / فرع خارج النطاق     |

## 17) فجوات لقيناها بالكود (Gaps found in code)

1. **نص الموافقة غير متاح للكاشير:** نص/نسخة الموافقة تُقرأ فقط من `GET /crm/settings` المحتاج `crm.settings.view`، والكاشير ما عنده هذي الصلاحية. فشاشة إنشاء عميل بالـ POS ما تقدر تعرض النص. الحل المقترح: endpoint خفيف (`GET /crm/consent`) بصلاحية `crm.customer.create`، أو منح الكاشير `crm.settings.view`.
2. **الحظر (blacklist) لا يُنفَّذ بالـ POS:** `is_blacklisted` يُقرأ فقط في مسار ارتداد الشيكات (وهناك يُحظر تلقائياً). لا يوجد منع أو تحذير عند فتح طلب/دفع لعميل محظور. على الفرونت اعرض تحذيراً من الملف، لكن السيرفر لا يمنع.
3. **لا يوجد endpoint لقراءة سجل تدقيق العميل** رغم أن كل الكتابات تُسجَّل (`crm_audit`).
4. **لا يوجد PATCH للتفضيلات** (حذف + إضافة فقط).
5. **لا تصدير للشرائح** (CSV) ولا ربط مباشر بالحملات؛ الأعضاء يُقرؤون بالصفحات فقط.
6. **لا endpoint لعمر/إحصائيات العميل منفصل** (churn_risk_score موجود بالملف فقط)، ولا فلتر بالقائمة على VIP tier أو فرع.
7. **الحظر والتعديل بنفس الصلاحية** (`crm.customer.update`)؛ لا صلاحية مستقلة للحظر.
8. **عدم تناسق التنسيق:** المحفظة تستخدم 4 خانات عشرية بينما عملة المطعم 3 (الأردن)؛ اعرض 3 خانات بالواجهة.
9. **الاحتفاظ التلقائي بدون إشعار:** المهمة الشهرية تُخفي الهوية بصمت عند `auto_anonymize=true`، ولا يوجد سجل/إشعار للمدير بالنتيجة.
10. **`GET /customers` لا يستثني المجهولين** (يرجعهم مع `anonymized_at`)؛ الفرونت يميّزهم أو يفلتر.
11. **تأكيد الأدوار:** جدول الصلاحيات بقسم 2 مشتق من السيدز؛ جزء أدوار 047 (FRONT_LINE) مقروء جزئياً، تحقق منه قبل الإنتاج.
12. **لم يتم تشغيل أي اختبار حي** — العقد مبني على قراءة الكود فقط (لا تشغيل npm/curl).
