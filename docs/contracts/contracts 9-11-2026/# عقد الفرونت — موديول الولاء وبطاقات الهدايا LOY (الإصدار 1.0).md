# عقد الفرونت — موديول الولاء وبطاقات الهدايا LOY (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/loyalty` (الكنترولرز والـ DTOs الفعلية) و`NOTES.md`. كل المسارات تحت `/api/v1`، والـ Bearer مطلوب على الجميع، والصلاحيات `scope: any`. لا يوجد أي مسار عام (بدون توكن) في هذا الموديول.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق بشكل `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422 لقواعد العمل، و404 غير موجود، و409 تعارض، بشكل `{ code, message }`.
- **المبالغ:** نصوص (string) بحد أقصى 3 خانات عشرية في الطلب (`/^\d{1,12}(\.\d{1,3})?$/`). بعض الاستجابات ترجع 4 خانات (مثل `value` بالاسترداد). النقاط أعداد صحيحة (number).
- **`Idempotency-Key`:** ترويسة إجبارية (8–100 حرف) على كل POST يحرّك نقاط/رصيد، وعلامتها **K** بالجداول. غيابها أو شكل غلط → `IDEMPOTENCY_KEY_INVALID`، وإعادتها بمحتوى مختلف → `IDEMPOTENCY_KEY_REUSED`. إعادة نفس المفتاح بنفس المحتوى ترجع نفس النتيجة (مع `duplicate: true` ببطاقات الهدايا).
- **الترقيم:** `page` (≥1) و`limit` (1–200، الافتراضي 50) حيث ذُكر.
- **التقارير:** JSON افتراضياً، و`?format=csv` يرجع ملف CSV (`Content-Disposition: attachment; filename="loyalty-<report>.csv"`).
- **أرقام البطاقات** تظهر مقنّعة دائماً (`**** **** **** 1234`) إلا بنتيجة الإصدار/التفعيل/الاستبدال حيث تظهر كاملة مرة واحدة مع الـ PIN. **الـ PIN لا يُرجع مرة ثانية.**
- **إعدادات البرنامج** (`loy.settings`) للمالك فقط؛ المدير العام ما عنده `loy.settings` ولا `loy.tier.grant`.
- **تغيير الإعدادات** يسري من `effective_from` (افتراضياً الآن، وليس بالماضي)؛ والتغيير المجدول يظهر بـ `GET /loyalty/settings` كـ upcoming.
- **عرض الرصيد حسب الدور:** `GET customers/:id/loyalty` يرجع الشريحة (tier) فقط لمن عنده `loy.view` فقط (الويتر)، والرصيد الكامل لمن عنده أي من `loy.redeem | loy.adjust | loy.reports | loy.settings`.

## 1) الإعدادات والفروع — `loyalty/...`

| الطريقة | المسار                                           | الصلاحية       | ملاحظة                                                                       |
| ------- | ------------------------------------------------ | -------------- | ---------------------------------------------------------------------------- |
| GET     | `/loyalty/settings`                              | `loy.view`     | الحالية + القادمة                                                            |
| PUT     | `/loyalty/settings`                              | `loy.settings` | جسم جزئي، `reason` إجباري                                                    |
| GET     | `/loyalty/settings/history?page&limit`           | `loy.settings` | سجل التغييرات                                                                |
| DELETE  | `/loyalty/settings/upcoming/:id`                 | `loy.settings` | يلغي تغييراً مجدولاً (204)                                                   |
| GET     | `/loyalty/branches`                              | `loy.settings` | حالة التفعيل لكل فرع                                                         |
| PUT     | `/loyalty/branches/:branchId`                    | `loy.settings` | `{ enabled: boolean }`                                                       |
| GET     | `/loyalty/category-rates`                        | `loy.view`     |                                                                              |
| POST    | `/loyalty/category-rates`                        | `loy.settings` | `{ category_id, earn_rate }`                                                 |
| PATCH   | `/loyalty/category-rates/:id`                    | `loy.settings` | `{ earn_rate?, is_active? }`                                                 |
| DELETE  | `/loyalty/category-rates/:id`                    | `loy.settings` | 204                                                                          |
| GET     | `/loyalty/tiers`                                 | `loy.view`     | شرائح CRM مع المضاعف                                                         |
| PUT     | `/loyalty/tiers/:tierId/multiplier`              | `loy.settings` | `{ earn_multiplier }`                                                        |
| GET     | `/loyalty/bonus-rules`                           | `loy.view`     |                                                                              |
| POST    | `/loyalty/bonus-rules`                           | `loy.settings` | `{ bonus_type: first_visit\|birthday\|profile_completion, points 1–100000 }` |
| PATCH   | `/loyalty/bonus-rules/:id`                       | `loy.settings` | `{ points?, is_active? }`                                                    |
| POST    | `/loyalty/jobs/actions/run`                      | `loy.settings` | يشغّل المهام الآن؛ يرجع الملخص أو `{ skipped:true, message }` إن كانت شغالة  |
| POST    | `/loyalty/actions/recompute-all?fix=true\|false` | `loy.settings` | إعادة احتساب كل الأرصدة (`fix=true` يصحّح)                                   |

**جسم `PUT /loyalty/settings`** (كلها اختيارية ما عدا `reason`): `reason` (3–300)، `effective_from` (ISO)، `earn_rate` (نص 0–10، حتى 3 خانات)، `points_per_unit` (1–100000)، `redeem_multiple` (1–100000)، `min_redeem_points` (≥0)، `max_redeem_pct` (نص 1–100)، `expiry_months` (3–36)، `reminder_days` (0–365)، `daily_cross_branch_cap` (≥0)، `manager_adjust_cap` (≥0)، `commission_on_redeemed_items` (bool)، `staff_participation` (bool)، `same_day_alert_threshold` (≥1)، `balance_scope` (`unified|per_branch`)، `accounting_method` (`deferred|simple`)، `gc_min_validity_months` (0–120)، `gc_breakage_enabled` (bool)، `gc_cash_refund_threshold` (مبلغ).

- `balance_scope` و`accounting_method` يُقفلان بعد أول حركة نقاط → `LOY_SETTING_LOCKED`.
- تفعيل فرع بدون حسابات محاسبية مربوطة → 422 `LOY_ACCOUNTS_NOT_MAPPED` مع `missing[]`.

## 2) الاستبدال والمكافآت

| الطريقة    | المسار                                                         | الصلاحية            | ملاحظة                 |
| ---------- | -------------------------------------------------------------- | ------------------- | ---------------------- |
| POST       | `/loyalty/actions/preview-redemption`                          | `loy.redeem`        | معاينة قبل الدفع (200) |
| GET        | `/loyalty/rewards?active&page&limit`                           | `loy.view`          |                        |
| GET        | `/loyalty/rewards/:id`                                         | `loy.view`          |                        |
| POST       | `/loyalty/rewards`                                             | `loy.reward.manage` | إنشاء                  |
| PATCH      | `/loyalty/rewards/:id`                                         | `loy.reward.manage` |                        |
| DELETE     | `/loyalty/rewards/:id`                                         | `loy.reward.manage` | تعطيل (204)            |
| POST **K** | `/loyalty/rewards/:id/actions/redeem`                          | `loy.redeem`        | استبدال مكافأة مباشرة  |
| GET        | `/loyalty/reward-redemptions?customer_id&branch_id&page&limit` | `loy.view`          |                        |
| POST       | `/loyalty/reward-redemptions/:id/actions/cancel`               | `loy.reward.manage` | `{ reason }` (3–300)   |

**معاينة الاستبدال:** `{ customer_id, branch_id }` إجباريان، واختياري: `order_id, eligible_amount, bill_remaining` (مبالغ)، `requested_points` (≥1)، `offers_stackable` (bool).
الاستجابة (دايماً 200 حتى لو مرفوض): `{ allowed, reasons:[{code,message}], balance, usable_points, min_redeem_points, redeem_multiple, max_redeem_pct, points_per_unit, eligible_amount, max_points, max_value, requested_points, applicable_points, applicable_value, cross_branch_left, accounting_method }`. اعرض `reasons` للكاشير إذا `allowed=false`.

**إنشاء مكافأة:** `name` (2–120)، `points_cost` (1–10,000,000)، `reward_type` (`menu_item|discount_amount|discount_percent`) إجبارية؛ اختياري: `description` (≤500)، `menu_item_id` (لنوع `menu_item`)، `discount_value` (لنوعي الخصم؛ النسبة ≤100)، `branch_ids[]` (≤100، فارغ = كل الفروع)، `min_tier_id`، `valid_from`، `valid_to`. التعديل نفس الحقول (بدون `reward_type`) + `is_active`.

**استبدال مكافأة:** `{ customer_id, branch_id, order_id?, pin?, phone_last4? }` (`pin` ≤12، `phone_last4` أربع خانات). النتيجة تتضمن المكافأة (`menu_item_id` يُضاف للطلب بسعر صفر، أو قيمة الخصم) والـ POS هو من يطبّقها.

## 3) ملف العميل — `customers/:customerId/loyalty/...`

| الطريقة    | المسار                                          | الصلاحية         | ملاحظة                                                                   |
| ---------- | ----------------------------------------------- | ---------------- | ------------------------------------------------------------------------ |
| GET        | `/`                                             | `loy.view`       | ملخص حسب الدور (انظر 0)                                                  |
| GET        | `/progress`                                     | `loy.view`       | التقدم للشريحة التالية                                                   |
| GET        | `/rewards?branch_id=`                           | `loy.redeem`     | `branch_id` إجباري؛ ما يقدر العميل يشتريه                                |
| GET        | `/transactions?type&from&to&page&limit`         | `loy.redeem`     | `type`: `earn\|redeem\|expire\|cancel\|adjust\|bonus\|reversal\|restore` |
| GET        | `/lots`                                         | `loy.redeem`     | دفعات النقاط وتواريخ انتهائها                                            |
| GET        | `/statement?from&to&branch_id&limit&format=csv` | `loy.view`       | كشف حساب JSON/CSV                                                        |
| POST       | `/actions/enroll`                               | `loy.redeem`     | `{ consent:true, channel?: pos\|qr\|phone\|web, branch_id? }`            |
| POST       | `/actions/unenroll`                             | `loy.adjust`     | `{ reason }`                                                             |
| POST **K** | `/adjustments`                                  | `loy.adjust`     | `{ branch_id, points (±1,000,000), reason }`                             |
| PUT        | `/pin`                                          | `loy.redeem`     | `{ pin: "4–6 أرقام", current_pin? }`                                     |
| DELETE     | `/pin`                                          | `loy.adjust`     | 204                                                                      |
| POST       | `/actions/recompute?fix=`                       | `loy.adjust`     |                                                                          |
| GET        | `/tier-grants`                                  | `loy.view`       |                                                                          |
| POST       | `/tier-grants`                                  | `loy.tier.grant` | `{ tier_id, valid_until?, reason }`                                      |
| DELETE     | `/loyalty/tier-grants/:grantId`                 | `loy.tier.grant` | 204 (مسار على مستوى loyalty وليس تحت customers)                          |

**الملخص الكامل:** `customer_id, name, enrolled, enrolled_at, tier{tier_id,tier_code,name,source,valid_until}|null, balance, negative, available, next_expiry_at, expiring_soon{within_days,points}, value, lifetime{earned,redeemed,...}` وغيرها. الملخص المقتصر (ويتر): الحقول الأساسية + `tier` فقط.

- **التعديل اليدوي** فوق `manager_adjust_cap` يصير `pending` بانتظار موافقة المالك (ليس مباشراً) — اعرض حالته من `GET /loyalty/adjustments`.

### الموافقات والدفعات

| الطريقة | المسار                                                              | الصلاحية       | ملاحظة                       |
| ------- | ------------------------------------------------------------------- | -------------- | ---------------------------- |
| GET     | `/loyalty/adjustments?status=pending\|applied\|rejected&page&limit` | `loy.adjust`   |                              |
| POST    | `/loyalty/adjustments/:id/actions/approve`                          | `loy.settings` | `{ note? }` (≤300)           |
| POST    | `/loyalty/adjustments/:id/actions/reject`                           | `loy.settings` | `{ note? }`                  |
| POST    | `/loyalty/lots/:lotId/actions/extend-expiry`                        | `loy.adjust`   | `{ new_expires_at, reason }` |

الموافقة على تعديل أنشأته أنت → `LOY_SELF_APPROVAL`. قرار متخذ سابقاً → `LOY_ADJUSTMENT_DECIDED`.

## 4) التقارير — `loyalty/reports/...` (صلاحية `loy.reports`)

كلها GET بنفس الاستعلام: `from, to` (ISO)، `branch_id`، `limit` (1–5000)، `format=json|csv`.

| المسار                                  | ملاحظة                                                          |
| --------------------------------------- | --------------------------------------------------------------- |
| `/movement`                             | حركة النقاط (مكتسب/مستبدل/منتهي)                                |
| `/reconciliation`                       | مطابقة الدفتر مع الدفعات (فرع بعملة مختلفة قد يظهر فرق سعر صرف) |
| `/exceptions`                           | الحالات الشاذة                                                  |
| `/expiring-by-month`                    | المنتهي حسب الشهر                                               |
| `/expiring-customers?within_days=1–365` | عملاء نقاطهم تنتهي قريباً (قائمة فقط، لا يوجد إرسال تذكير)      |
| `/members-vs-non-members`               |                                                                 |
| `/tier-distribution`                    | يتجاهل from/to                                                  |
| `/absentees`                            | الغائبون                                                        |

شكل النتيجة JSON: `{ report, ... }` (الاسم `report` يُستعمل باسم ملف CSV).

## 5) بطاقات الهدايا — `gift-cards/...`

### 5.1 الأنواع والدفعات

| الطريقة | المسار                           | الصلاحية                | ملاحظة                                                          |
| ------- | -------------------------------- | ----------------------- | --------------------------------------------------------------- |
| GET     | `/gift-cards/types?active=true`  | `giftcard.view`         |                                                                 |
| POST    | `/gift-cards/types`              | `giftcard.batch.manage` |                                                                 |
| PATCH   | `/gift-cards/types/:id`          | `giftcard.batch.manage` |                                                                 |
| GET     | `/gift-cards/batches?page&limit` | `giftcard.batch.manage` |                                                                 |
| POST    | `/gift-cards/batches`            | `giftcard.batch.manage` | `{ type_id, quantity 1–5000 }` ← بطاقات بحالة `issued` بدون PIN |
| GET     | `/gift-cards/batches/:id/export` | `giftcard.batch.manage` | CSV للطباعة: الرقم وقيمة الباركود (CODE128)، لا PIN أبداً       |

**نوع البطاقة:** `name` (2–100)، `validity_months` (1–120) إجباريان؛ `face_value, min_amount, max_amount` (مبالغ)، `reloadable`، `pin_required` اختيارية؛ التعديل + `is_active`. مدة أقل من `gc_min_validity_months` → 422 `COUNTRY_RULE_VIOLATION`.

### 5.2 البيع والعمليات

| الطريقة    | المسار                                                 | الصلاحية               | ملاحظة                                                                                                     |
| ---------- | ------------------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| POST **K** | `/gift-cards`                                          | `giftcard.issue`       | بيع + تفعيل بطاقة جديدة                                                                                    |
| GET        | `/gift-cards?status&type_id&batch_id&last4&page&limit` | `giftcard.view`        | `status`: `issued\|active\|partially_used\|depleted\|expired\|voided\|blocked`                             |
| POST       | `/gift-cards/actions/balance`                          | `giftcard.redeem`      | `{ card_number (12–40), pin? }` → `{ card_id, masked_number, status, balance, currency_code, expires_at }` |
| GET        | `/gift-cards/scan/:code?pin=`                          | `giftcard.redeem`      | نفس نتيجة الرصيد (قارئ باركود/كاميرا)                                                                      |
| GET        | `/gift-cards/:id`                                      | `giftcard.view`        |                                                                                                            |
| GET        | `/gift-cards/:id/transactions?page&limit`              | `giftcard.view`        |                                                                                                            |
| POST **K** | `/gift-cards/:id/actions/activate`                     | `giftcard.issue`       | بيع بطاقة من دفعة (حالة `issued`)                                                                          |
| POST **K** | `/gift-cards/:id/actions/reload`                       | `giftcard.reload`      | النوع لازم `reloadable`                                                                                    |
| POST       | `/gift-cards/:id/actions/block`                        | `giftcard.block`       | `{ reason }`                                                                                               |
| POST       | `/gift-cards/:id/actions/unblock`                      | `giftcard.block`       | `{ reason }`                                                                                               |
| POST       | `/gift-cards/:id/actions/void`                         | `giftcard.block`       | `{ reason, terminal_id? }` — بطاقة غير مستعملة فقط، تعكس قيد البيع                                         |
| POST       | `/gift-cards/:id/actions/replace`                      | `giftcard.block`       | `{ reason }` — تحجب القديمة وتنقل الرصيد لبطاقة جديدة (PIN جديد مرة واحدة)                                 |
| POST **K** | `/gift-cards/:id/actions/cash-refund`                  | `giftcard.cash_refund` | `{ reason, branch_id, terminal_id }`                                                                       |
| POST       | `/gift-cards/:id/actions/extend`                       | `giftcard.block`       | `{ new_expires_at, reason }`                                                                               |

**البيع/التفعيل/الشحن:** `amount` (مبلغ)، `method` (`cash|card|bank_transfer|promo`)، `branch_id` إجبارية؛ `type_id` فقط للبيع الجديد؛ `terminal_id` (إجباري للنقد وإلا `GIFTCARD_TERMINAL_REQUIRED`، ويلزم وردية مفتوحة وإلا `POS_NO_OPEN_SHIFT`)؛ `buyer_customer_id`, `recipient_customer_id` (بيع/تفعيل)؛ `reason` (≤300، إجباري لـ `promo` وإلا `GIFTCARD_PROMO_REASON_REQUIRED`، و`promo` يحتاج `giftcard.promo` وإلا `GIFTCARD_PROMO_NOT_ALLOWED`).
**الاستجابة (بيع/تفعيل):** `{ card:{ id, card_number(كامل), status, balance, expires_at, has_pin, ... }, pin, duplicate }` — `pin` يظهر مرة واحدة فقط (يكون `null` عند `duplicate:true`)؛ اعرضه/اطبعه فوراً. الشحن/الحجب وغيرها ترجع `{ card, duplicate }` برقم مقنّع.

- **قفل البطاقة:** 5 محاولات PIN خاطئة خلال 15 دقيقة = قفل 30 دقيقة (`GIFTCARD_LOCKED`).
- **الاسترداد النقدي** يعمل فقط إذا `gc_cash_refund_threshold` > 0 والرصيد ≤ العتبة، وإلا `CASH_REFUND_THRESHOLD_NOT_MET`.

## 6) الربط مع الـ POS (قيد الربط — POS integration being wired)

> حالة الكود: خدمات الولاء جاهزة (`previewRedemption`, `redeemPoints`, `redeemGiftCard`, `reverseForRefund`, `restoreRedemption`, `restoreGiftCardRedemption`)، لكن إضافة الطريقتين لـ `pos_payments.method` وجسم الدفعة قيد التنفيذ بالـ POS. لم أجد `loyalty_points` أو `gift_card_code` بكود الـ POS وقت كتابة العقد، فاعتبر الحقول أدناه **المخطط له وليس مؤكداً** وراجع عقد الـ POS عند الدمج.

- **الدفع بالنقاط:** `POST /pos/orders/:id/payments` بـ `method: "loyalty_points"` و`points` (عدد صحيح مضاعف لـ `redeem_multiple`) + `pin` أو `phone_last4` عند الحاجة. استدعِ أولاً `POST /loyalty/actions/preview-redemption` لعرض الحد الأقصى.
- **الدفع ببطاقة هدايا:** `method: "gift_card"` و`gift_card_code` (+ `pin` إن كان النوع يتطلبه). يُخصم `min(المبلغ, الرصيد)` ويرجع `remaining_to_pay` ليُدفع بطريقة أخرى.
- **الاسترجاع:** نقاط → تُستعاد للدفعات (ما انتهى منها خلال الفترة لا يعود ويُسجّل كإيراد منتهي). بطاقة هدايا → ترجع لنفس البطاقة، أو لبطاقة بديلة إن كانت محجوبة/منتهية (لا يُرجع نقداً أبداً).
- **الاكتساب التلقائي:** عند إصدار الفاتورة (`earnForInvoice`) إذا العميل مسجّل بالبرنامج والفرع مفعّل؛ لا يرمي خطأ إن لم تُكتسب نقاط.
- **بيع بطاقة هدايا من داخل طلب POS: غير مربوط** — استخدم `POST /gift-cards` ويُستثنى بند الطلب من اكتساب النقاط.
- رمز الخطأ المتوقع بالدفع: `LOY_NOT_ENROLLED`, `LOY_BRANCH_DISABLED`, `LOY_IDENTITY_REQUIRED|FAILED`, `LOY_ORDER_BLOCKED` (3 محاولات خاطئة على الطلب)، `REDEEM_*`, `LOY_INSUFFICIENT_POINTS`, `GIFTCARD_*`.

## 7) رموز الأخطاء

**البرنامج:** `LOY_NOT_ENROLLED`, `LOY_CONSENT_REQUIRED`, `LOY_BRANCH_DISABLED`, `LOY_ACCOUNTS_NOT_MAPPED`, `LOY_SETTING_LOCKED`, `LOY_SETTINGS_CHANGE_PENDING`, `LOY_SETTINGS_CONFLICT`, `LOY_SETTINGS_NOT_UPCOMING`, `LOY_EFFECTIVE_DATE_PAST`, `LOY_EFFECTIVE_DATE_INVALID`, `LOY_EARN_RATE_OUT_OF_RANGE`, `LOY_MAX_PCT_OUT_OF_RANGE`, `LOY_MULTIPLIER_OUT_OF_RANGE`, `LOY_NOTHING_TO_CHANGE`, `LOY_NEGATIVE_BALANCE`, `LOY_INSUFFICIENT_POINTS`, `LOY_POINTS_INVALID`, `REDEEM_BELOW_MINIMUM`, `REDEEM_NOT_MULTIPLE`, `REDEEM_ABOVE_LIMIT`, `LOY_OFFER_NOT_STACKABLE`, `LOY_IDENTITY_REQUIRED`, `LOY_IDENTITY_FAILED`, `LOY_ORDER_BLOCKED`, `LOY_PIN_CURRENT_REQUIRED`, `LOY_CUSTOMER_BLOCKED`, `LOY_SELF_APPROVAL`, `LOY_ADJUSTMENT_NOT_FOUND`, `LOY_ADJUSTMENT_DECIDED`, `LOY_LOT_NOT_FOUND`, `LOY_LOT_NOT_EXTENDABLE`, `LOY_LOT_CHANGED`, `LOY_EXPIRY_NOT_LATER`, `LOY_GRANT_EXPIRY_INVALID`, `LOY_TIER_GRANT_NOT_FOUND`, `LOY_BONUS_RULE_EXISTS|NOT_FOUND`, `LOY_CATEGORY_RATE_EXISTS|NOT_FOUND`, `LOY_RESTORE_REFERENCE_REQUIRED`, `REFUND_EXCEEDS_PAID_AMOUNT`.
**المكافآت:** `LOY_REWARD_NOT_FOUND`, `LOY_REWARD_ITEM_REQUIRED`, `LOY_REWARD_VALUE_REQUIRED`, `LOY_REWARD_PERCENT_INVALID`, `LOY_REWARD_NOT_IN_BRANCH`, `LOY_REWARD_NOT_VALID_NOW`, `LOY_REWARD_TIER_TOO_LOW`, `LOY_REDEMPTION_NOT_FOUND`, `LOY_REDEMPTION_CANCELLED`.
**بطاقات الهدايا:** `GIFTCARD_NOT_FOUND`, `GIFTCARD_NUMBER_INVALID`, `GIFTCARD_NOT_ACTIVATED`, `GIFTCARD_ALREADY_ACTIVATED`, `GIFTCARD_BLOCKED`, `GIFTCARD_ALREADY_BLOCKED`, `GIFTCARD_NOT_BLOCKED`, `GIFTCARD_EXPIRED`, `GIFTCARD_INVALID_PIN`, `GIFTCARD_LOCKED`, `GIFTCARD_AMOUNT_INVALID`, `INVALID_FACE_VALUE`, `INSUFFICIENT_BALANCE`, `GIFTCARD_RELOAD_NOT_ALLOWED`, `GIFTCARD_NOT_RELOADABLE_STATE`, `GIFTCARD_VOID_NOT_ALLOWED`, `GIFTCARD_REPLACE_NOT_ALLOWED`, `CASH_REFUND_THRESHOLD_NOT_MET`, `GIFTCARD_TERMINAL_REQUIRED`, `GIFTCARD_PROMO_NOT_ALLOWED`, `GIFTCARD_PROMO_REASON_REQUIRED`, `GIFTCARD_EXPIRY_INVALID`, `GIFTCARD_EXPIRY_NOT_LATER`, `GIFTCARD_TYPE_NOT_FOUND|EXISTS|INACTIVE`, `GIFTCARD_BATCH_NOT_FOUND`, `GIFTCARD_RANGE_INVALID`, `GIFTCARD_NUMBER_COLLISION`, `FEATURE_PROHIBITED_IN_COUNTRY`, `COUNTRY_RULE_VIOLATION`.
**عامة:** `IDEMPOTENCY_KEY_INVALID|REUSED`, `POS_NO_OPEN_SHIFT`, `CRM_CUSTOMER_NOT_FOUND`, `CRM_CUSTOMER_INACTIVE` (مجهول أو مدموج), `CRM_VIP_TIER_NOT_FOUND`, `BRANCH_NOT_FOUND`, `MENU_ITEM_NOT_FOUND`, `MNU_CATEGORY_NOT_FOUND`.

## 8) الصلاحيات

`loy.view`, `loy.redeem`, `loy.adjust`, `loy.settings` (مالك فقط), `loy.reports`, `loy.tier.grant` (مالك فقط), `loy.reward.manage`, `giftcard.view`, `giftcard.issue`, `giftcard.promo`, `giftcard.redeem`, `giftcard.reload`, `giftcard.block`, `giftcard.batch.manage`, `giftcard.cash_refund`.
التوزيع (من seed 059): المالك للكل؛ المدير العام كلها ما عدا `loy.settings` و`loy.tier.grant`؛ مدير الفرع: `loy.view/redeem/adjust/reports/reward.manage` + `giftcard.view/issue/redeem/reload/block/cash_refund`؛ مشرف الوردية: `loy.view/redeem` + `giftcard.view/issue/redeem/reload`؛ الكاشير: `loy.view/redeem` + `giftcard.view/issue/redeem`؛ الويتر: `loy.view` فقط؛ المحاسب/CFO/المدقق: `loy.view`, `loy.reports`, `giftcard.view`.

## 9) المؤجل / غير مبني (من NOTES)

- ربط الدفع بالنقاط وبطاقة الهدايا بالـ POS وبيع بطاقة من داخل الطلب (انظر 6).
- تدوير QR/توكن للبطاقات، حزم الدول ورسوم الخمول (dormancy)، مسح باركود بطاقة ولاء العميل، إرسال تذكيرات انتهاء النقاط (القائمة فقط)، رصيد لحظي بين الفروع (realtime)، محفظة العائلة، الإحالات، الأختام (stamps)، التحديات، أيام النقاط المضاعفة، نقاط التقييم، LOY-E-05.
- العمولة على البنود المستبدلة: إعداد `commission_on_redeemed_items` فقط، والرواتب (payroll) لازم تقرأه.
- الفروع ذات الدفاتر "scratch" لا تُنشأ لها حسابات ولاء فلا يمكن تفعيل البرنامج أو بيع بطاقات منها.
- استرداد دفعتين جزئيتين على بطاقة بديلة قد يتجاوز المسموح (غير محروس).
- لم يُشغَّل الكود مع Nest/Postgres مجتمعين حسب `NOTES.md`؛ توقع ملاحظات build/lint أولى.
