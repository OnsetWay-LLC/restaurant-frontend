# عقد الواجهة: المرتجعات الآلية (RET) والتقييمات (RTG) — N4_RET_RTG

البادئة لكل المسارات: `/api/v1`. الأموال نصوص بأربع خانات عشرية. الأخطاء بصيغة `{ code, message, ...}`.
الحالة: لم يُشغَّل الكود بعد (لا npm)، يجب تشغيل الـ build والـ lint وخطة الاختبار `briefs/N4_RET_RTG_TESTPLAN.md`.

## 0) ملخص التغييرات على المسارات الموجودة
| المسار | النوع | التغيير |
|---|---|---|
| `POST pos/orders/:id/refunds` | **إضافي** (سلوك جديد) | حقول اختيارية `lines[].disposition` و `default_disposition`. الاستجابة تحوي الآن `return_effects`. **تغيير سلوك:** إرجاع بنود يُعيد المواد الخام للمخزون تلقائياً (الافتراضي restock) ما لم يُطفأ من إعدادات الفرع `auto_restock=false`. |
| `GET pos/refunds/:id` , `GET pos/refunds` | بلا تغيير | — |
| إشعارات | **إضافي** | نوعان جديدان: `rtg.low_rating` و `rtg.low_item_rating` (يحتاجان جملة في الواجهة). |
| لا يوجد BREAKING | | |

## 1) المرتجعات (RET)

### 1.1 إنشاء مرتجع — `POST pos/orders/:id/returns`
الصلاحية: `pos.invoice.view` + (`pos.refund.create` أو `approver_pin` لمدير). ترويسة اختيارية `Idempotency-Key`.
الجسم:
```json
{
  "terminal_id": "uuid",
  "refund_to": "original | cash | card | wallet | store_credit | bank_transfer | on_account | loyalty_points | gift_card",
  "lines": [{ "line_id": "uuid", "quantity": 1, "disposition": "restock | waste | none" }],
  "amount": 0,
  "default_disposition": "restock | waste | none",
  "reason_code": "string(2..30)",
  "reason": "string?", "reference": "string? (إلزامي للبطاقة/المحفظة/التحويل)",
  "approver_pin": "4..8 digits?", "client_generated_id": "string?"
}
```
- إما `lines` أو `amount` (مرتجع مبلغ فقط = تسوية سعر، لا يحرّك المخزون). الاثنان معاً: 422 `POS_REFUND_SCOPE_INVALID`.
- `refund_to=original`: وسيلة أكبر دفعة مكتملة للطلب (النقد→cash، البطاقة→card، ...). `store_credit` = رصيد محفظة العميل (يتطلب عميلاً على الطلب).
- التصرف بالمخزون لكل بند: `restock` يعيد للمخزون، `waste` يسجّله هالكاً (المخزون يبقى مصروفاً)، `none` لا أثر. إن لم يُرسَل: `default_disposition` ثم سبب الإرجاع (أسباب الهالك المعرّفة بالفرع) ثم افتراضي الفرع.
- الاستجابة (201): نفس استجابة الاسترداد السابقة (`id, refund_no, amount, method, lines[], einvoice`, ...) **مضافاً** إليها:
```json
{ "tender_restore": null, "refund_method": "cash", "refund_to": "original",
  "return_effects": {
    "effects": { "stock_status": "processing|done|partial|none|failed", "stock_error": null,
                 "restocked_cost": "0.0000", "waste_cost": "0.0000",
                 "drawer_cash_out": "20.0000", "drawer_expected_after": "100.0000", "drawer_shortfall": false },
    "lines": [{ "order_line_id": "", "item_name": "", "quantity": "", "disposition": "restock", "disposition_source": "explicit|request|reason|default|amount", "stock_cost": "", "note": null }],
    "stock_returns": [{ "inventory_item_id": "", "warehouse_id": "", "qty": "", "mode": "reversal|adjustment", "cost": "" }] } }
```
  `return_effects` قد تكون `null` إن فشلت المعالجة نفسها؛ حالة `failed` تعني أن المال خرج لكن المخزون لم يعد (يعاد تلقائياً أو يدوياً، انظر 1.4).
- المبلغ يخرج من الدرج تلقائياً: المتوقع في جلسة الكاش ينقص بمبلغ المرتجع النقدي (لا حاجة لحركة cash-out يدوية، لا تضف واحدة أبداً).
- الأخطاء: 403 `POS_REFUND_APPROVAL_REQUIRED`, 409 `POS_ORDER_NOT_REFUNDABLE`, 409 `POS_NO_OPEN_SHIFT`, 422 `REFUND_EXCEEDS_PAID_AMOUNT` (مع `refundable`), 422 `POS_REFUND_LINE_INVALID`, 422 `POS_CUSTOMER_REQUIRED`, 422 `POS_PAYMENT_REFERENCE_REQUIRED`, 422 `POS_REFUND_TENDER_EXCEEDED`, 422 `RET_NO_ORIGINAL_PAYMENT`, 422 `RET_AMOUNT_HAS_NO_STOCK`, 422 `RET_DRAWER_INSUFFICIENT` (مع `drawer_cash`, `refund_estimate`; فقط إن فعّل الفرع `block_cash_over_drawer`).

### 1.2 شاشة الإرجاع — `GET pos/orders/:id/returnable`
`pos.invoice.view`. يعيد: `status, refundable, grand_total, refunded_total, remaining`، `lines[{ line_id, item_id, name, sold_quantity, returned_quantity, returnable_quantity, line_total, stock_movements, issued_cost }]`، `payments[{ id, method, amount, restored_amount, reference, refund_method }]`، `settings`. استخدمه لعرض الكميات القابلة للإرجاع واقتراح وسيلة الإرجاع الأصلية.

### 1.3 آثار مرتجع — `GET pos/refunds/:id/effects`
`pos.invoice.view` → `{ refund_no, effects, lines, stock_returns }`.

### 1.4 إعادة محاولة — `POST pos/refunds/:id/effects/retry`
`ret.effect.retry` (مدير). يعيد `{refund_no, effects, lines, stock_returns}`. النظام يعيد المحاولة وحده كل ~30 ثانية (حتى 5 مرات).

### 1.5 التقارير والإعدادات
| الطريقة | المسار | الصلاحية | ملاحظات |
|---|---|---|---|
| GET | `pos/returns/report?branch_id&from&to` | `ret.report.view` | `totals{refunds,amount,cash_out,restocked_cost,waste_cost,shortfalls}`, `by_method[]`, `by_reason[]`, `by_disposition[]`, `top_items[]`, `stock_status[]` |
| GET | `pos/returns/drawer/:cashSessionId` | `ret.report.view` | `expected_cash`, `cash_refunds_total`, `refunds[]` |
| GET | `pos/returns/settings/:branchId` | `pos.invoice.view` | `auto_restock, default_disposition, waste_reason_codes[], none_reason_codes[], block_cash_over_drawer, is_default` |
| PUT | `pos/returns/settings/:branchId` | `ret.settings.manage` | نفس الحقول كلها اختيارية |

## 2) التقييمات (RTG)

### 2.1 الواجهات العامة (بدون تسجيل دخول)
| الطريقة | المسار | الاستخدام |
|---|---|---|
| GET / POST | `ratings/public/:token` | رابط/QR الفاتورة أو الـ SMS. `token` يظهر في `url` المطبوع. |
| GET / POST | `ratings/public/qr/:session` | رمز جلسة الطاولة QR (نفس رمز الجلسة المستخدم في `public/qr/s/:session`). |
| GET / POST | `ratings/public/direct/orders/:drcOrderId` | طلب الويب/التطبيق، ترويسة `Authorization: Bearer drc_...` (ضيف أو عميل صاحب الطلب). |

`GET` يعيد النموذج: `{ order_id, order_no, business_date, branch_name, order_type, waiter_visible, items:[{item_id,name,quantity}], expires_at, comment_max:1000, token }`. أخفِ محور «تقييم النادل» إذا `waiter_visible=false`.
`POST` (201) الجسم:
```json
{ "overall": 1-5 (إلزامي), "food": 1-5?, "service": 1-5?, "ambiance": 1-5?, "waiter": 1-5?,
  "comment": "<=1000", "customer_name": "?", "customer_phone": "+9627...?", "customer_email": "?",
  "items": [{ "item_id": "uuid", "rating": 1-5, "comment": "<=500?" }],
  "device_fingerprint": "<=100?" }
```
الاستجابة: `{ "ok": true, "rating_id": "uuid", "verified_purchase": true }`. تقييم واحد لكل فاتورة، وتقييم واحد لكل صنف داخل التقييم؛ الفرع/النادل/الوقت يُحدَّدون من الخادم.
الأخطاء: 404 `RATING_LINK_NOT_FOUND`، 410 `RATING_LINK_EXPIRED` (اعرض «انتهت صلاحية الرابط»)، 409 `RATING_ALREADY_EXISTS` («تم تقييم هذه الفاتورة مسبقاً، شكراً لك»)، 422 `ORDER_NOT_CLOSED`، 422 `RATING_DISABLED`، 422 `RATING_WAITER_NOT_APPLICABLE`، 422 `RATING_ITEM_NOT_ON_ORDER`، 400 فشل تحقق (التقييم 1..5، التعليق 1000)، 429 `RATING_RATE_LIMITED`، 404 `RATING_SESSION_NOT_FOUND`، 409 `RATING_NO_ORDER_YET`، 409 `RATING_ORDER_NOT_READY`، 404 `DRC_ORDER_NOT_FOUND`، 401 `DRC_UNAUTHENTICATED` / `DRC_SESSION_EXPIRED`.
ملاحظة: قد يُقبل التقييم بحالة «معلّق للمراجعة» (flagged) عند الاشتباه؛ الزبون يرى نفس رسالة النجاح دائماً.

### 2.2 رابط الفاتورة (للكاشير/الطباعة)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| POST | `ratings/links` `{ order_id, renew? }` | `rtg.link.create` |
| GET | `ratings/orders/:orderId/link` | `rtg.link.create` |

الاستجابة: `{ order_id, token, url, qr_payload_url, expires_at, expired, used, dispatch_status }`. اطبع `qr_payload_url` كـ QR وكنص بديل. 422 `ORDER_NOT_CLOSED` إن لم يُدفع الطلب. النظام ينشئ الرابط تلقائياً لكل طلب مدفوع خلال دقيقة.

### 2.3 إدارة التقييمات (JWT)
| الطريقة | المسار | الصلاحية | ملاحظات |
|---|---|---|---|
| GET | `ratings` | `rtg.rating.view` | فلاتر: `branch_id, from, to, status (published/flagged/hidden/removed_soft), min_rating, max_rating, channel, waiter_id*, item_id, order_id, unanswered, page, limit`. `*` يحتاج `rtg.rating.view_staff`. الافتراضي يستثني `removed_soft`. |
| GET | `ratings/:id` | `rtg.rating.view` | تفاصيل + `items[]` + `flags[]` و`fraud_score` للمشرف فقط |
| POST | `ratings` | `rtg.rating.create` | إدخال موظف: نفس نموذج الزبون + `order_id` + `customer_id?` (القناة `staff`) |
| POST | `ratings/:id/reply` `{ text }` | `rtg.rating.respond` | رد واحد فعّال؛ 409 `RATING_NOT_RESPONDABLE` لمخفي/محذوف |
| POST | `ratings/:id/moderate` `{ action: publish|hide|flag|remove, reason }` | `rtg.rating.moderate` | `hide` و`remove` يتطلبان `reason` (422 `RATING_REASON_REQUIRED`)؛ انتقال غير مسموح: 409 `RATING_INVALID_TRANSITION` |
| GET | `ratings/flagged?branch_id` | `rtg.rating.moderate` | طابور المراجعة |
| GET | `ratings/alerts?branch_id` | `rtg.rating.view` | سجل التنبيهات |
| GET / PUT | `ratings/settings/:branchId` | `rtg.rating.view` / `rtg.settings.manage` | `enabled, token_valid_days(1..90), auto_link_enabled, low_threshold(1..4), item_low_threshold, alert_enabled, fraud_max_attempts, fraud_window_minutes, dispatch_enabled, dispatch_delay_minutes` |

صف التقييم: `id, order_id, order_no, branch_id, branch_name, source_channel, verified_purchase, overall_rating, food_rating, service_rating, ambiance_rating, waiter_rating, comment, customer_name, customer_phone*, customer_email*, status, response_text, responded_at, rated_at, server_received_at, waiter_user_id**, waiter_name**, waiter_hidden`.
`*` تظهر فقط لمن يملك `rtg.rating.respond`. `**` بدون `rtg.rating.view_staff` تكون `null` و`waiter_name="—"` و`waiter_hidden=true` (احترم ذلك في الشاشة).
قيم `source_channel`: `invoice_qr, sms, table_qr, direct_app, staff, kiosk_survey` ورموز المنصات (`talabat, careem, custom_aggregator_1` ...).

### 2.4 اللوحات والتقارير (`rtg.report.view`، المنشورة فقط)
مرشحات: `branch_id, from, to (ISO), channel, bucket=day|week|month, sort=worst|best|count, min_count`. الافتراضي آخر 30 يوماً.
- `GET ratings/analytics/summary` → `kpi{count,avg_overall,avg_food,avg_service,avg_ambiance,avg_waiter,low_count,low_pct,responded_pct,flagged_pending}`, `distribution[{stars,count}]`, `trend[{period,count,avg_overall}]`, `by_channel[]`.
- `GET ratings/analytics/branches` — لكل فرع نفس مؤشرات kpi.
- `GET ratings/analytics/items` — لكل صنف `item_id,item_name,count,avg_rating,low_count,last_rated_at`.
- `GET ratings/items/:itemId/summary` (`rtg.rating.view`) — `count, avg_rating, distribution[], recent_comments[]` لبطاقة الصنف في القائمة.
- `GET ratings/analytics/waiters` — يحتاج أيضاً `rtg.rating.view_staff` (وإلا 403) → `items[{waiter_user_id,waiter_name,count,avg_waiter,avg_overall,enough_data}]`, `min_count` (الافتراضي 5): اعرض «لا تتوفر بيانات كافية» حين `enough_data=false` أو `avg_waiter=null`.
- `GET ratings/analytics/export` → ملف CSV (UTF-8 مع BOM، حتى 50,000 صف؛ أكثر: 422 `RATING_EXPORT_TOO_LARGE`)، عمود النادل فقط لمن يملك `rtg.rating.view_staff`.

### 2.5 تقييمات منصات التوصيل
`POST ratings/ingest/platform` (`rtg.ingest.manage`): `{ source_channel, external_ref, external_order_ref?, branch_id, order_id?, overall, food?, service?, comment?, customer_name?, rated_at?, items:[{ item_id?, item_name, external_item_ref?, rating, comment? }] }` → `{ rating_id, duplicate }` (متكرر الاستدعاء بأمان). وحدة N5 تستدعي الخدمة مباشرة.

### 2.6 الإشعارات
- `rtg.low_rating` (عاجل): `params { order_no, overall, lowest_axis (food|service|ambiance|waiter|null), waiter_name, channel, comment }`، الكيان `rtg_rating`.
- `rtg.low_item_rating`: `params { order_no, items:[{name,rating}] }`.
يصل لحاملي `rtg.alert.receive` في الفرع.

## 3) الصلاحيات الجديدة (seed 087)
`ret.settings.manage, ret.report.view, ret.effect.retry, rtg.rating.view, rtg.rating.view_staff, rtg.rating.create, rtg.rating.respond, rtg.rating.moderate, rtg.report.view, rtg.settings.manage, rtg.link.create, rtg.ingest.manage, rtg.alert.receive`.
الأدوار: OWNER/GENERAL_MANAGER الكل؛ BRANCH_MANAGER الكل عدا `rtg.ingest.manage`؛ SHIFT_SUPERVISOR: عرض/إدخال/رد/رابط/تنبيهات + تقرير المرتجعات؛ CASHIER: `rtg.rating.create, rtg.link.create`؛ المحاسبون/المدقق: التقارير (+ عرض التقييمات للمدير المالي والمدقق). النادل لا يملك شيئاً (خصوصية).

## 4) المؤجّل / غير مكتمل
- إرسال بريد الرد للزبون؛ التصدير غير المتزامن لأكثر من 50,000 صف؛ مزوّد SMS حقيقي (الافتراضي سجل فقط، الإرسال معطّل افتراضياً).
- رد المبلغ على البطاقة عبر Stripe (ينتظر N1_PAY)؛ قيد COGS للإرجاع الجزئي يُسجَّل على حساب تسوية المخزون.
- مرتجعات فواتير المبيعات B2B (SAL) لا تحرّك مخزوناً (الفواتير نفسها لا تصرف مخزوناً).
- طباعة QR على الإيصال وإظهار رابط التقييم في تفاصيل طلب DRC: يلزم ربطها من الواجهة/الخادم (انظر `ratings/NOTES.md`).
- متغير بيئة مطلوب: `RTG_PUBLIC_BASE_URL` (أصل صفحة الويب التي تخدم `/rate/<token>`)، والواجهة العامة هي من يبني صفحة `/rate/:token`.
