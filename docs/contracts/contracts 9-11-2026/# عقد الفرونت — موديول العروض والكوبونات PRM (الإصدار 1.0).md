# عقد الفرونت — موديول العروض والكوبونات PRM (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/promotions` (الكنترولرز والـ DTOs الفعلية) و`NOTES.md`. كل المسارات تحت `/api/v1`، والـ Bearer مطلوب، ولا توجد مسارات عامة. الصلاحيات المكتوبة `(any)` تعمل بنطاق `scope: any` (أي فرع)؛ الباقي نطاق **المطعم كله (tenant)** وهي صلاحيات المكتب الرئيسي فقط ولا تُمنح لأدوار الفروع.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422 لقواعد العمل، و409 للتعارض/الحالة، و404 غير موجود، بشكل `{ code, message }`. رفض الكوبون يرجع كذلك `message_ar` (اعرضه للكاشير مباشرة).
- **المبالغ:** نصوص (string) بحد أقصى 4 خانات عشرية (`/^\d{1,14}(\.\d{1,4})?$/`). الكميات نصوص أيضاً بمسارات السلة.
- **الأكواد (`code`, `promotion_code`, `stacking_group_code`, `coupon_codes`)** تُحوَّل تلقائياً لأحرف كبيرة.
- **الترقيم:** `page` (≥1) و`limit` (1–200).
- **ترويسة `Idempotency-Key`** (8–100 حرف) إجبارية على `POST /coupons/redeem` فقط، وغيابها → 400 `IDEMPOTENCY_KEY_INVALID`.
- **النسخ (versions):** كل نسخة من العرض صف مستقل بنفس `code` وبـ `version_no` أعلى. العداد والكوبونات والتعارضات مرتبطة بالـ `code` فتبقى بين النسخ. العرض النشط **غير قابل للتعديل** (`PRM_ACTIVE_IMMUTABLE`)؛ للتعديل أنشئ نسخة جديدة `POST /promotions/:id/versions`.
- **`ruleset_version`** (مثل `rs_12`) يرجع بنتيجة evaluate وsync ويتغير عند أي نشر/إيقاف/انتهاء/تغيير إعدادات — استعمله لإبطال الكاش بالجهاز. (لا يوجد ترويسة `X-Ruleset-Version`، الرقم بالجسم.)
- **الخصم قبل الضريبة**، والضريبة تُحسب على السعر بعد الخصم، وتوزيع الخصم على البنود بأكبر باقي بحيث يتطابق المجموع.
- **ترتيب المسارات:** المسارات الثابتة (`/promotions/settings`, `/promotions/evaluate`...) مسجلة قبل `/promotions/:id`، فلا تتعارض.

## 1) دورة حياة العرض

الحالات: `draft → pending_approval → approved → scheduled/active ⇄ paused → expired → archived`، و`rejected` يرجع لـ `draft`. انتقال غير مسموح → 409 `PRM_INVALID_STATE_TRANSITION`.
الموافقة: عرض يتجاوز العتبات المالية (`finance_approval_threshold` / `finance_approval_discount_percent`) يحتاج موافقة ثانية مالية. نفس الشخص لا يوافق مرتين → `PRM_SAME_APPROVER`، ولا يوافق على عرضه → `PRM_SELF_APPROVAL(_FORBIDDEN)` (403).

| الطريقة | المسار                                         | الصلاحية                    | الجسم                                                                                                                     |
| ------- | ---------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| POST    | `/promotions/:id/submit`                       | `promotion.submit`          | `{ note? ≤500 }`                                                                                                          |
| POST    | `/promotions/:id/approve`                      | `promotion.approve`         | `{ comment? }` — موافقة التشغيل                                                                                           |
| POST    | `/promotions/:id/approve-finance`              | `promotion.approve.finance` | `{ comment?, finance_justification_note? ≤1000 }` — مطلوب إن كان العرض يحتاج مالية (`PRM_FINANCE_JUSTIFICATION_REQUIRED`) |
| POST    | `/promotions/:id/reject`                       | `promotion.approve`         | `{ reason 3–500 }`                                                                                                        |
| POST    | `/promotions/:id/publish`                      | `promotion.publish`         | `{ confirm_margin_warning?, starts_at?, ends_at? }`                                                                       |
| POST    | `/promotions/:id/pause`                        | `promotion.publish`         | `{ reason 3–300 }`                                                                                                        |
| POST    | `/promotions/:id/resume`                       | `promotion.publish`         | —                                                                                                                         |
| POST    | `/promotions/:id/archive`                      | `promotion.publish`         | —                                                                                                                         |
| GET     | `/promotions/:id/approvals`                    | `promotion.view (any)`      | ملخص الموافقات                                                                                                            |
| POST    | `/promotions/:id/versions`                     | `promotion.update`          | — ينشئ نسخة مسودة جديدة                                                                                                   |
| GET     | `/promotions/:id/versions`                     | `promotion.view (any)`      |                                                                                                                           |
| POST    | `/promotions/:id/versions/:versionId/rollback` | `promotion.rollback`        | `{ reason 5–500 }`                                                                                                        |

عند النشر: تحقق الهامش — `PRM_MARGIN_BREACH` (محجوب)، `PRM_MARGIN_CONFIRM_REQUIRED` (أعد الطلب بـ `confirm_margin_warning:true`)، `PRM_MARGIN_OVERRIDE_REQUIRED` (يحتاج `promotion.override_margin`). `PRM_SIMULATION_REQUIRED` إذا الميزانية ≥ `simulation_required_budget` ولم تُجرَ محاكاة.
مهمة كل دقيقة: `scheduled → active` وانتهاء العروض بعد `valid_to`.

## 2) تعريف العرض (CRUD)

| الطريقة | المسار                                                        | الصلاحية                                                        |
| ------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| POST    | `/promotions`                                                 | `promotion.create`                                              |
| GET     | `/promotions?status&type&branch_id&q&current_only&page&limit` | `promotion.view (any)`                                          |
| GET     | `/promotions/:id`                                             | `promotion.view (any)`                                          |
| GET     | `/promotions/:id/definition`                                  | `promotion.view (any)` — التعريف الكامل (قواعد، شروط، فوائد...) |
| PATCH   | `/promotions/:id`                                             | `promotion.update` — مسودة فقط                                  |
| DELETE  | `/promotions/:id`                                             | `promotion.update` — 204، مسودة لم تُنشر أبداً                  |
| POST    | `/promotions/:id/rules`                                       | `promotion.update`                                              |
| DELETE  | `/promotions/:id/rules/:ruleId`                               | `promotion.update` (204)                                        |
| PUT     | `/promotions/:id/rules/:ruleId/conditions`                    | `promotion.update`                                              |
| PUT     | `/promotions/:id/rules/:ruleId/benefits`                      | `promotion.update`                                              |
| PUT     | `/promotions/:id/schedule`                                    | `promotion.update`                                              |
| PUT     | `/promotions/:id/scope`                                       | `promotion.update`                                              |
| PUT     | `/promotions/:id/customer-scope`                              | `promotion.update`                                              |
| PUT     | `/promotions/:id/limits`                                      | `promotion.update`                                              |
| PUT     | `/promotions/:id/tiers`                                       | `promotion.update`                                              |
| PUT     | `/promotions/:id/slots`                                       | `promotion.update`                                              |
| PUT     | `/promotions/:id/stacking`                                    | `promotion.stacking.manage`                                     |

كل `PUT` يستبدل المجموعة كاملة (replace) ويعيد بناء اللقطة (snapshot) المستعملة بالمحرك.

**إنشاء:** `code` (`/^[A-Z0-9][A-Z0-9_-]{1,59}$/`)، `name_ar` (2–150)، `promo_type` إجبارية؛ اختياري: `name_en, description (≤2000), valid_from, valid_to, priority (0–10000), exclusivity (stackable|exclusive_in_group|exclusive_global), stacking_group_code, apply_on (item|order), stack_basis (original|post_discount), requires_coupon, params{ eligible_items{item_ids[≤200],category_ids[≤100]}, bundle_price, max_applications (1–1000), hint_threshold }`.
`promo_type`: `percentage_discount, fixed_amount_discount, fixed_price, bogo, cross_item, second_item_discount, tiered_discount, free_gift, free_delivery, loyalty_multiplier, coupon, bundle, combo`.
**تعديل (PATCH):** `name_ar, name_en, description, requires_coupon, params, apply_on` فقط (لا يغيّر النوع ولا الـ code).

**قاعدة:** `{ label? ≤150, rule_priority? 1–1000 }`.
**الشروط (`root`):** شجرة أو `null` = دائماً. عقدة مجموعة: `{ op:'and'|'or'|'not', children:[...] }`، وورقة: `{ type, operator?, value? }`. العمق ≤3 والعقد ≤50 وإلا `PRM_CONDITION_LIMIT`/`PRM_CONDITION_INVALID`، والتناقض → `PRM_CONTRADICTORY_CONDITION`.
أنواع الشروط: `cart_subtotal, cart_item_count, item_in_cart, category_in_cart, item_quantity, channel, branch, order_type, day_of_week, time_range, date_range, customer_segment, customer_first_order, payment_method, coupon_code, loyalty_tier`. المعاملات: `eq, neq, gt, gte, lt, lte, in, not_in, between`. أمثلة قيم: `item_in_cart`: `{item_ids:[], min_qty}`؛ `time_range`: `{from:"HH:mm", to:"HH:mm"}`؛ `date_range`: `{from:"YYYY-MM-DD", to}`.
**الفوائد:** `{ benefits:[1..20] }`، كل فائدة: `benefit_type` (`percentage_discount|fixed_amount_discount|fixed_price|free_item|free_delivery|points_multiplier|bonus_points|bogo|cross_item|second_item_discount`)، `scope` (`order|item|category`)، `value_numeric`، `max_discount_amount`، `max_applications_per_order`، `target_items`، `params{ buy_qty, get_qty, buy_scope, get_scope, get_discount_percent, selection(cheapest|most_expensive|same_item|customer_choice), max_repeats, trigger_scope, trigger_min_qty, grant_scope, grant_qty, group_size(2–20), discounted_qty_per_group, policy(cheapest_matched|most_expensive_matched), max_covered_fee, quantity }`. أخطاء: `PRM_BENEFIT_NOT_ALLOWED`, `PRM_TYPE_MISMATCH`, `PRM_VALUE_INVALID`, `PRM_PERCENT_OUT_OF_RANGE`, `PRM_BOGO_INVALID`.
**الجدولة:** `{ valid_from?, valid_to?, windows:[{day_of_week 0–6, start "HH:mm", end}], excluded_dates:[{date "YYYY-MM-DD", reason?}] }` → `PRM_INVALID_PERIOD`, `PRM_WINDOW_ALREADY_PASSED`.
**النطاق:** `{ all_channels?, channels[], all_branches?, branch_ids[], excluded_branch_ids[] }`، القنوات: `dine_in, takeaway, delivery, delivery_own, delivery_aggregator, kiosk, mobile_app, web_ordering, call_center, drive_thru, qr_order`. → `PRM_SCOPE_INVALID|REQUIRED`.
**نطاق العملاء:** `{ scopes:[{ condition_type, value }] }` بأنواع `customer_segment, is_first_order, loyalty_tier, has_birthday_within_days, lifetime_spend_gte, specific_customer`.
**الحدود:** `{ limits:[≤12 {limit_type, limit_value}], no_limits_confirmed? }` بأنواع `max_total_redemptions, max_redemptions_per_customer, max_redemptions_per_customer_per_day, max_redemptions_per_day, max_redemptions_per_branch, min_order_amount, max_order_amount, min_items_count, budget_amount, max_total_discount_amount`. عرض بلا حدود لازم `no_limits_confirmed:true` وإلا `PRM_LIMITS_REQUIRED`. تكرار نوع → `PRM_LIMIT_DUPLICATE`.
**الشرائح (tiers):** `{ tiers:[1..20 {tier_no, min_amount, benefit_type(percentage_discount|fixed_amount_discount|free_delivery), value_numeric?, basis?(subtotal|eligible_items_subtotal)}] }` → `PRM_TIER_OVERLAP`.
**الباقات (slots):** `{ slots:[1..10 {slot_no, name_ar, name_en?, required_qty 1–50, is_mandatory?, items:[1..200 {menu_item_id, upcharge?}]}] }` → `PRM_BUNDLE_SLOT_INVALID`, `PRM_SLOT_DUPLICATE`.
**التكديس:** `{ priority 0–10000, exclusivity, stacking_group_code?, stack_basis? }` → `PRM_STACKING_INVALID`.

## 3) التقييم وقت البيع (POS) — Runtime

| الطريقة | المسار                                            | الصلاحية                   | ملاحظة                                                                   |
| ------- | ------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------ |
| POST    | `/promotions/evaluate`                            | `promotion.evaluate (any)` | تقييم سلة أو طلب (200)                                                   |
| POST    | `/promotions/preview`                             | `promotion.simulate (any)` | معاينة عرض (حتى المسودة) على سلة: `{ promotion_id, cart:{EvaluateDto} }` |
| GET     | `/promotions/sync?branch_id=`                     | `promotion.evaluate (any)` | للأجهزة offline: `ruleset_version` + الإعدادات + العروض النشطة للفرع     |
| GET     | `/promotions/discount-capacity?order_id=`         | `promotion.evaluate (any)` | الهامش المتبقي تحت سقف الخصم الكلي                                       |
| GET     | `/orders/:orderId/promotion-applications`         | `promotion.view (any)`     | العروض المطبقة على الطلب                                                 |
| POST    | `/orders/:orderId/promotion-applications/apply`   | `promotion.evaluate (any)` | `{ coupon_codes[≤10], opened_at?, payment_method? }`                     |
| POST    | `/orders/:orderId/promotion-applications/commit`  | `promotion.approve`        | للاختبار/المكتب؛ الـ POS يستدعيه داخلياً                                 |
| POST    | `/orders/:orderId/promotion-applications/reverse` | `promotion.approve`        | `{ reason 3–300 }`                                                       |

**جسم evaluate:** `branch_id` إجباري؛ إما `order_id` أو `lines[≤200]` (وإلا `PRM_CART_EMPTY`)؛ اختياري: `channel, order_type (dine_in|takeaway|delivery|drive_thru|kiosk|qr_order), customer_id, opened_at, coupon_codes[≤10], delivery_fee, payment_method (≤30), include_trace, manual_discount_total`.
**سطر السلة:** `menu_item_id`, `quantity`, `unit_price` (نصوص)، اختياري: `line_no, category_id, modifiers_total, tax_rate (0–1)`.
**الاستجابة:** `{ ruleset_version, result:{ ... decision_trace ... } }`؛ `decision_trace` فارغ إلا إذا `include_trace:true`. تحتوي الخصومات لكل بند، `suggested_lines` (بنود مجانية للإضافة)، `hints` (الشريحة القادمة/عنصر ناقص بالباقة)، `points` (مضاعف/نقاط للولاء)، `coupons` (صلاحية كل كود)، و`vip` (هل يُلغى خصم VIP).
**الأولوية:** وضع `priority` (افتراضي) أو `best_for_customer`؛ ترتيب الفئات حسب `vip_precedence`. السقف الكلي للخصم يحسب اليدوي + المجاني + VIP + العروض ويقتطع آخر العروض (`capped_amount`).
**خصم يدوي:** يتحكم به `manual_discount_mode`: `block_manual_when_promo | allow_with_approval | allow_free`. الرفض → `PRM_MANUAL_DISCOUNT_BLOCKED` أو `PRM_DISCOUNT_CAP_EXCEEDED`. اعرض `discount-capacity` قبل ما يطلب الكاشير خصماً.
**الالتزام (commit):** يحرّك العدادات ويستهلك الكوبونات؛ إن استُنفد حد بالأثناء → 409 `PRM_LIMIT_REACHED` (أعد الحساب)، `PRM_ORDER_ALREADY_COMMITTED`، `PRM_BUDGET_EXHAUSTED`.

## 4) الكوبونات — `coupons`

| الطريقة | المسار                                                 | الصلاحية                | ملاحظة                          |
| ------- | ------------------------------------------------------ | ----------------------- | ------------------------------- |
| GET     | `/coupons?promotion_code&status&batch_id&q&page&limit` | `coupon.view (any)`     |                                 |
| GET     | `/coupons/:id`                                         | `coupon.view (any)`     |                                 |
| POST    | `/coupons`                                             | `coupon.manage`         |                                 |
| PATCH   | `/coupons/:id`                                         | `coupon.manage`         |                                 |
| POST    | `/coupons/batches`                                     | `coupon.generate`       |                                 |
| GET     | `/coupons/batches`                                     | `coupon.view (any)`     |                                 |
| GET     | `/coupons/batches/:batchId/export`                     | `coupon.generate`       | CSV (`text/csv; charset=utf-8`) |
| POST    | `/coupons/validate`                                    | `coupon.validate (any)` | 200                             |
| POST    | `/coupons/redeem`                                      | `coupon.redeem (any)`   | 200، **Idempotency-Key**        |

- **إنشاء:** `promotion_code`, `coupon_kind` (`single_use|multi_use|customer_specific`) إجبارية؛ `code` (3–60، يُولَّد إن حُذف)، `max_redemptions` (1–1,000,000)، `max_per_customer` (1–1000)، `customer_id` (لـ customer_specific → `COUPON_CUSTOMER_REQUIRED`)، `valid_from`, `valid_to`.
- **تعديل:** `{ status: active|disabled, valid_to?, max_redemptions?, disabled_reason? ≤300 }` (`COUPON_MAX_TOO_LOW` إذا أقل من المستعمل).
- **دفعة:** `name` (2–150), `promotion_code`, `count` (1–100000) إجبارية؛ `coupon_kind` (`single_use|multi_use`), `prefix` (≤12 حرف/رقم)، `code_length` (6–20)، `max_redemptions`, `max_per_customer`, `valid_from`, `valid_to`. التصادم → `COUPON_BATCH_COLLISION`.
- **validate:** `{ code, branch_id, channel?, customer_id?, order_id?, lines[]?, reserve? }`. `reserve:true` يحجز الكود لهذا الطلب دقائق (`coupon_reserve_minutes` بالإعدادات، افتراضياً يُفرَج تلقائياً كل 5 دقائق)، ويعمل لأكواد الاستعمال الواحد فقط.
- **redeem:** `{ code, order_id, customer_id? }` + `Idempotency-Key`.
- حالات الرفض: `COUPON_NOT_FOUND, COUPON_DISABLED, COUPON_EXPIRED, COUPON_NOT_YET_VALID, COUPON_CUSTOMER_MISMATCH, COUPON_CUSTOMER_LIMIT, COUPON_ALREADY_REDEEMED, COUPON_EXHAUSTED, COUPON_RESERVED, COUPON_PROMOTION_INACTIVE, COUPON_REQUIRED, COUPON_CODE_DUPLICATE`.
- الكوبون يُتحقق منه بالكود فقط (لا QR ولا قسائم موقّعة).

## 5) المحاكاة والهامش

| الطريقة | المسار                                      | الصلاحية                   | ملاحظة                                                                                                |
| ------- | ------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- |
| POST    | `/promotions/:id/margin-simulation`         | `promotion.simulate (any)` | `{ branch_ids?[≤100] }` — تقدير الهامش                                                                |
| POST    | `/promotions/:id/simulations`               | `promotion.simulate (any)` | `{ window_from, window_to (YYYY-MM-DD، مدة 7–180 يوم), branch_ids?, channels?[≤20] }` — يبدأ بالخلفية |
| GET     | `/promotions/:id/simulations`               | `promotion.simulate (any)` |                                                                                                       |
| GET     | `/promotions/:id/simulations/:simulationId` | `promotion.simulate (any)` | افحص `status` دورياً (polling) حتى ينتهي                                                              |

أخطاء: `PRM_SIMULATION_WINDOW_INVALID`, `PRM_SIMULATION_NOT_FOUND`. المحاكاة بالذاكرة (حتى 20000 طلب، فلاتر فرع+قناة فقط)، وأثر الهامش تقدير أعلى (upper bound).

## 6) الإعدادات والسياسات (مكتب رئيسي)

| الطريقة | المسار                        | الصلاحية                    |
| ------- | ----------------------------- | --------------------------- |
| GET     | `/promotions/settings`        | `promotion.view (any)`      |
| PUT     | `/promotions/settings`        | `promotion.settings.manage` |
| GET     | `/promotions/margin-policies` | `promotion.view (any)`      |
| PUT     | `/promotions/margin-policies` | `promotion.margin.manage`   |
| GET     | `/promotions/conflicts`       | `promotion.view (any)`      |
| PUT     | `/promotions/conflicts`       | `promotion.stacking.manage` |

- **الإعدادات (جزئي):** `stacking_mode` (`priority|best_for_customer`)، `vip_precedence` (`canon|promotion_first`)، `best_combo_cap` (1–200)، `max_total_discount_percent`, `max_total_discount_amount`, `clear_discount_cap`, `manual_discount_mode`, `require_approval`, `finance_approval_threshold`, `finance_approval_discount_percent`, `simulation_required_budget`, `free_item_accounting` (`promotion_expense|sales_discount`)، `free_item_tax_policy` (`zero_rated_gift|tax_on_cost|tax_on_full_price`)، `coupon_reserve_minutes` (1–120).
- **سياسات الهامش (replace):** `{ policies:[≤500 {scope_type: tenant|category|item, scope_ref_id?, min_margin_percent, breach_action: block|warn|require_approval}] }` → `PRM_MARGIN_POLICY_INVALID|DUPLICATE`.
- **مصفوفة التعارض (replace):** `{ pairs:[≤500 {promotion_code, conflicting_code, resolution: block_both|prefer_first|prefer_higher_value}] }` → `PRM_CONFLICT_INVALID`.

## 7) التقارير والتدقيق

كلها GET، بنفس مرشحات `DateRangeQueryDto`: `from, to (YYYY-MM-DD), branch_id, channel, version_no, granularity (day|week|month), page, limit`.

| المسار                                                                           | الصلاحية                                                                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------- | -------- | ---------- |
| `/promotions/performance`                                                        | `promotion.report.view (any)`                                                                                       |
| `/promotions/:id/performance` · `/timeseries` · `/usage`                         | `promotion.report.view (any)`                                                                                       |
| `/promotions/reports/cost`                                                       | `report.promotion_cost.view (any)`                                                                                  |
| `/promotions/applications` · `/promotions/applications/:id`                      | `promotion.audit.view (any)` — مرشحات إضافية: `promotion_code, promotion_id, order_id, customer_id, status (pending | committed | reversed | reversal)` |
| `/promotions/:id/audit`                                                          | `promotion.audit.view (any)`                                                                                        |
| `/promotions/offline-variances?review_status=pending_review\|accepted\|disputed` | `promotion.variance.review (any)`                                                                                   |
| POST `/promotions/offline-variances/:id/review`                                  | `promotion.variance.review (any)` — `{ review_status: accepted\|disputed, review_note? ≤500 }`                      |
| `/promotions/alerts?open_only=true`                                              | `promotion.report.view (any)`                                                                                       |
| POST `/promotions/alerts/:id/acknowledge`                                        | `promotion.report.view (any)`                                                                                       |

التنبيه يظهر عند 80% من الميزانية ويُوقَف العرض تلقائياً عند الاستنفاد. لا يوجد تصدير CSV للتقارير ولا endpoint لتحديث view مادي — التقارير تُحسب حياً.

## 8) طلبات الاستثناء من الفروع

| الطريقة | المسار                                       | الصلاحية                                                           |
| ------- | -------------------------------------------- | ------------------------------------------------------------------ |
| POST    | `/promotions/exception-requests`             | `promotion.exception.request (any)`                                |
| GET     | `/promotions/exception-requests?status=`     | `promotion.exception.request (any)` — مقيَّد بنطاق بيانات المستخدم |
| POST    | `/promotions/exception-requests/:id/approve` | `promotion.approve` — `{ comment? }`                               |
| POST    | `/promotions/exception-requests/:id/reject`  | `promotion.approve` — `{ reason? }`                                |

الجسم: `branch_id`, `request_type` (`extend_window|extra_local_discount|new_local_promotion`), `requested_value_json` (object), `reason` (**20–1000** حرف)، `promotion_id?`. الموافقة على `extend_window` تنشئ نسخة جديدة مسودة. أخطاء: `PRM_EXCEPTION_INVALID|DUPLICATE|DECIDED|NOT_FOUND`.

## 9) رموز الأخطاء (ملخص)

- **422:** `PRM_CART_EMPTY, PRM_BRANCH_REQUIRED, PRM_NO_RULES, PRM_INCOMPLETE_DEFINITION, PRM_CONDITION_INVALID, PRM_CONDITION_LIMIT, PRM_CONTRADICTORY_CONDITION, PRM_BENEFIT_NOT_ALLOWED, PRM_TYPE_MISMATCH, PRM_VALUE_INVALID, PRM_PERCENT_OUT_OF_RANGE, PRM_BOGO_INVALID, PRM_BUNDLE_SLOT_INVALID, PRM_SLOT_DUPLICATE, PRM_TIER_OVERLAP, PRM_LIMITS_REQUIRED, PRM_LIMIT_DUPLICATE, PRM_RULE_LIMIT, PRM_STACKING_INVALID, PRM_CONFLICT_INVALID, PRM_SCOPE_INVALID, PRM_SCOPE_REQUIRED, PRM_BRANCH_OUT_OF_SCOPE, PRM_TARGET_REQUIRED, PRM_REFERENCE_NOT_FOUND, PRM_INVALID_PERIOD, PRM_WINDOW_ALREADY_PASSED, PRM_SIMULATION_REQUIRED, PRM_SIMULATION_WINDOW_INVALID, PRM_MARGIN_BREACH, PRM_MARGIN_CONFIRM_REQUIRED, PRM_MARGIN_OVERRIDE_REQUIRED, PRM_MARGIN_POLICY_INVALID, PRM_MARGIN_POLICY_DUPLICATE, PRM_FINANCE_JUSTIFICATION_REQUIRED, PRM_APPROVAL_NOT_REQUIRED, PRM_MANUAL_DISCOUNT_BLOCKED, PRM_DISCOUNT_CAP_EXCEEDED, PRM_EXCEPTION_INVALID, PRM_SETTINGS_MISSING` وأخطاء الكوبون أعلاه.
- **409:** `PRM_INVALID_STATE_TRANSITION, PRM_ACTIVE_IMMUTABLE, PRM_NOT_EDITABLE, PRM_CODE_DUPLICATE, PRM_VERSION_IN_PROGRESS, PRM_ALREADY_APPROVED, PRM_SAME_APPROVER, PRM_LIMIT_REACHED, PRM_BUDGET_EXHAUSTED, PRM_ORDER_ALREADY_COMMITTED, PRM_EXCEPTION_DUPLICATE, PRM_EXCEPTION_DECIDED, COUPON_ALREADY_REDEEMED, COUPON_EXHAUSTED, COUPON_RESERVED, COUPON_CODE_DUPLICATE`؛ و403 `PRM_SELF_APPROVAL(_FORBIDDEN)`؛ و`IDEMPOTENCY_KEY_REUSED`.
- **404:** `PRM_NOT_FOUND, PRM_PROMOTION_NOT_FOUND, PRM_ORDER_NOT_FOUND, PRM_BRANCH_NOT_FOUND, PRM_RULE_NOT_FOUND, PRM_VERSION_NOT_FOUND, PRM_SIMULATION_NOT_FOUND, PRM_APPLICATION_NOT_FOUND, PRM_ALERT_NOT_FOUND, PRM_VARIANCE_NOT_FOUND, PRM_EXCEPTION_NOT_FOUND, COUPON_NOT_FOUND, COUPON_BATCH_NOT_FOUND`.
- **400:** `IDEMPOTENCY_KEY_INVALID`.

## 10) الصلاحيات

**على مستوى المطعم فقط (tenant_only، مكتب رئيسي):** `promotion.create, update, submit, approve, approve.finance, publish, rollback, stacking.manage, settings.manage, override_margin, margin.manage`, `coupon.manage`, `coupon.generate`.
**قابلة للفرع:** `promotion.view, simulate, evaluate, apply.manual, exception.request, report.view, audit.view, variance.review`, `report.promotion_cost.view`, `coupon.view, validate, redeem`.
التوزيع (seed 060): المالك والمدير العام للكل؛ مدير الفرع: استخدام الـ POS + `apply.manual` + `exception.request` + تقارير/تدقيق/فروقات + `coupon.view`؛ مشرف الوردية: POS + `apply.manual` + `coupon.view`؛ الكاشير: `promotion.view/evaluate` + `coupon.validate/redeem`؛ الويتر: `promotion.view/evaluate` + `coupon.validate`؛ CFO: عرض مالي + `approve.finance` + `simulate` + `variance.review` + `margin.manage`؛ المحاسب والمدقق: عرض فقط. لا يوجد دور تسويق حالياً.

## 11) المؤجل / غير مبني

- **ربط الـ POS:** لم أجد استدعاء لـ `PromotionsService` داخل `src/modules/pos` (بحث بالكود)، وحسب `NOTES.md` الربط (`applyToOrder` داخل `recalcDiscounts`، `commitOrder` عند تجميد الفاتورة، `reverse` عند الإلغاء، `assertManualDiscountAllowed` للخصم اليدوي) على عاتق الـ POS. إلى أن يتم، `evaluate/apply` يعملان لكن لا تظهر العروض تلقائياً كبنود خصم بالطلب (`source: 'promotion'`).
- لا استرجاع جزئي (reversal) — الطلب كاملاً فقط. `order_gross` بالتقارير قد يُحسب مرتين لو طُبّق عرضان على نفس الطلب.
- نطاق VIP `matched_categories` يُعامل كخصم على كامل الطلب. قواعد الشريحة `branch_id` و`has_allergy` تُتجاهل عند التقييم. الضريبة تُقرأ من آخر نسبة لمجموعة الصنف بدون استثناءات الدولة/الفرع.
- مفتاح محاسبي `promotion_expense` غير مضاف بعد، فالمعتمد `free_item_accounting='sales_discount'` (مفتاح `discount_promotions`).
- بدون ترويسة `X-Ruleset-Version`، بدون فحوص حدود الخطة (402)، بدون تصدير أداء/تحديث view مادي، بدون QR أو قسائم موقّعة.
- المحاكاة تعمل بالعملية نفسها وإعادة التشغيل تترك صف `running` بدون استئناف.
- الصف "CANON §9.9" غير موجود بالـ SRS؛ ترتيب الأولوية مستنتج ويحتاج تأكيد.
- المسؤول عن الكود لم يشغّل `npm run build/lint` ولا أي طلب HTTP حسب `NOTES.md`؛ لا تعتمد على سلوك مُختبر بعد.
