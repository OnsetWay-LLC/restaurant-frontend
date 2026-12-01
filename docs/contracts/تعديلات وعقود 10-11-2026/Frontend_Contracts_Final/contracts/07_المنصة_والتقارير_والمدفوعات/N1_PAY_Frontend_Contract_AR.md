# عقد الواجهة الأمامية — N1_PAY (المدفوعات / الموصلات / الموازين)

التاريخ: 2026-11-09 — الوحدة: `src/modules/payments` — كل المسارات تحت `/api/v1` — المصادقة `Authorization: Bearer <JWT>` ما عدا ما يُذكر "عام".

**حالة التغييرات: كلها إضافية (additive). لا يوجد أي BREAKING في مسارات موجودة.** مسارات POS/DRC الحالية لم تتغير؛ ربط البطاقة بـ POS و DRC والاستلام منفَّذ (قسم 9) ومتوافق مع الخلف: أي `reference` يدوي يعمل كما كان.

> تنبيه: الكود لم يُشغَّل على قاعدة بيانات حقيقية؛ اختبروا بخطة `briefs/N1_PAY_TESTPLAN.md` قبل الاعتماد.

## 0. قواعد عامة
* المبالغ نصوص بأربع خانات: `"12.5000"` (يُقبل إرسال `"12.500"` أو رقم JSON). العملة 3 خانات للدينار (JOD) — مبالغ الدينار في البطاقة يجب أن تكون بمضاعفات `0.010` وإلا `422 PAY_AMOUNT_PRECISION`.
* الأخطاء: `{ "statusCode", "code", "message", ...حقول إضافية }`. اعتمدوا على `code` وليس على النص.
* **لا ترسلوا أبداً رقم البطاقة أو CVV إلى الخادم.** المتصفح/الجهاز يتحدث مع Stripe مباشرة (Stripe.js / PaymentElement) ويحصل على `payment_method` (`pm_...`)؛ هذا فقط ما يُرسل. أي رقم بطاقة في أي حقل نصي → `422 PAY_PCI_CARD_DATA_REJECTED`.
* مفاتيح التكرار (`idempotency_key`): نص من 8 إلى 100 حرف (UUID مناسب). أعيدوا نفس المفتاح عند إعادة المحاولة بعد انقطاع الشبكة.
* حالات الدفعة (`status`): `requires_payment_method` | `requires_confirmation` | `requires_action` | `processing` | `authorized` | `succeeded` | `canceled` | `failed`. الدفعة تُعتبر مدفوعة **فقط** عند `succeeded`.
* الصلاحيات تُمنح عبر seed `084` (الأدوار: OWNER/GENERAL_MANAGER الكل؛ BRANCH_MANAGER، SHIFT_SUPERVISOR، CASHIER، ACCOUNTANT، HQ_ACCOUNTANT، CFO، AUDITOR، STOREKEEPER، INVENTORY_MANAGER، PURCHASING_OFFICER، KITCHEN_MANAGER، WAITER حسب الجدول في الـ seed).

## 1. تدفق الدفع بالبطاقة (Stripe) للواجهة
1. عند فتح شاشة الدفع: `GET /payments/intents/client-config?branch_id=<id>` → `{ config_id, provider_code, mode, publishable_key, default_currency, capture_method }`. إن لم يوجد مزوّد مفعّل → `422 PAY_NO_PROVIDER` (اعرضوا "الدفع بالبطاقة غير مفعّل" وأبقوا الإدخال اليدوي).
2. أنشئوا الدفعة `POST /payments/intents` (الجسم في قسم 3). الرد يحوي `client_secret` (مرة واحدة) و`status`.
3. مع `provider_code="stripe"`: مرّروا `client_secret` إلى Stripe.js (`stripe.confirmPayment` / `handleNextAction`) لإكمال البطاقة و3-D Secure. لا حاجة لإرسال `payment_method` للخادم في هذا المسار.
4. بعد الإكمال استدعوا `POST /payments/intents/:id/actions/refresh` (أو انتظروا الـ webhook ثم `GET /payments/intents/:id`) حتى `status = "succeeded"`.
5. في شاشة الكاشير: بعد `succeeded` استدعوا `POST /pos/orders/:orderId/payments` الحالي بـ `method:"card"` و`reference:` = **معرّف الدفعة `id`** (UUID) — راجع قسم 9.
6. حالات خاصة: `requires_action` + `next_action_url` → وجّهوا الزبون للرابط أو دعوا Stripe.js يكمل؛ بطاقة مرفوضة تعود **كدفعة عادية** (HTTP 201) بحالة `requires_payment_method` وحقلي `last_error_code` / `last_error_message` — اعرضوا الرسالة وأعيدوا المحاولة عبر `actions/confirm` ببطاقة أخرى.

## 2. شكل الدفعة (IntentView) — يعود من كل مسارات intents
```json
{
  "id": "uuid", "config_id": "uuid", "provider_code": "stripe|mock", "branch_id": "uuid|null",
  "source_type": "pos_order|drc_order|manual", "source_id": "uuid|null", "terminal_id": "uuid|null", "customer_id": "uuid|null",
  "amount": "12.5000", "currency": "JOD", "capture_method": "automatic|manual", "status": "succeeded",
  "provider_intent_id": "pi_...", "amount_captured": "12.5000", "amount_refunded": "0.0000",
  "fee_amount": "0.4000|null", "fee_estimated": false,
  "card_brand": "visa|null", "card_last4": "4242|null", "auth_code": "string|null", "receipt_url": "string|null",
  "last_error_code": "string|null", "last_error_message": "string|null",
  "pos_payment_id": "uuid|null", "description": "string|null", "metadata": {},
  "created_by": "uuid|null", "created_at": "ISO", "updated_at": "ISO|null", "authorized_at": "ISO|null", "captured_at": "ISO|null", "canceled_at": "ISO|null",
  "client_secret": "string|null  (يُرسل في create/confirm/refresh فقط، لا يُخزَّن)",
  "next_action_url": "string|null", "idempotent_replay": false
}
```
`GET /payments/intents/:id` يضيف `refunds: [...]` و`disputes: [...]`.

## 3. المدفوعات (intents)
| الطريقة | المسار | الصلاحية | الجسم / الاستعلام | النتيجة |
|---|---|---|---|---|
| GET | `/payments/intents/client-config` | pay.intent.create | `branch_id?` | المفتاح العام للمزوّد |
| POST | `/payments/intents` | pay.intent.create | `amount` (مطلوب)، `currency?` (مطلوب إن لم يكن للمزوّد عملة افتراضية؛ مع `pos_order` تُؤخذ من الطلب)، `source_type?` (`pos_order`/`drc_order`/`manual`)، `source_id?` (مطلوب لغير manual)، `branch_id?`، `terminal_id?`، `customer_id?`، `provider_code?`، `capture_method?` (`automatic`/`manual` للحجز المسبق)، `description?` (≤250)، `payment_method?` (`pm_...`/`tok_...`)، `confirm?` (bool)، `return_url?`، `idempotency_key` (مطلوب)، `metadata?` (≤20 مفتاحاً، قيم نصية) | 201 IntentView |
| GET | `/payments/intents` | pay.intent.view | `status?`، `source_type?`، `source_id?`، `branch_id?`، `from?`، `to?`، `limit?` (≤200، افتراضي 50)، `offset?` | `{ items, total }` |
| GET | `/payments/intents/:id` | pay.intent.view | — | IntentView + refunds + disputes |
| POST | `/payments/intents/:id/actions/confirm` | pay.intent.create | `payment_method?`، `return_url?` | 200 IntentView |
| POST | `/payments/intents/:id/actions/refresh` | pay.intent.create | — | 200 IntentView (مع `client_secret`) |
| POST | `/payments/intents/:id/actions/capture` | pay.intent.manage | `amount?` (جزئي؛ الافتراضي كامل) | 200 IntentView |
| POST | `/payments/intents/:id/actions/cancel` | pay.intent.manage | `reason?` | 200 IntentView |
| POST | `/payments/intents/:id/refunds` | pay.refund.create | `amount?` (الافتراضي المتبقي)، `reason?` (`requested_by_customer`/`duplicate`/`fraudulent`)، `note?`، `idempotency_key` (مطلوب) | 201 `{ refund, idempotent_replay }` |

أكواد الأخطاء: `PAY_NO_PROVIDER` 422، `PAY_CURRENCY_REQUIRED` 422، `PAY_CURRENCY_MISMATCH` 422، `PAY_AMOUNT_PRECISION` 422، `PAY_AMOUNT_EXCEEDS_BALANCE` 422 (مع `remaining`)، `PAY_SOURCE_ID_REQUIRED` 422، `PAY_ORDER_NOT_FOUND` 404، `PAY_ORDER_NOT_PAYABLE` 409، `PAY_IDEMPOTENCY_KEY_REUSED` 422، `PAY_INTENT_NOT_FOUND` 404، `PAY_INTENT_STATE_INVALID` 409، `PAY_INTENT_NOT_AT_PROVIDER` 409، `PAY_CAPTURE_EXCEEDS_AUTH` 422، `PAY_REFUND_EXCEEDS_PAID` 422 (مع `refundable`)، `PAY_PROVIDER_REJECTED` 422 (مع `provider_code`)، `PAY_PROVIDER_UNREACHABLE`/`PAY_PROVIDER_UNAVAILABLE` 503 (أعيدوا المحاولة بنفس مفتاح التكرار)، `PAY_PCI_CARD_DATA_REJECTED` 422.

**إعادة المحاولة (replay)**: نفس المفتاح ونفس الجسم يعيد نفس الدفعة مع `idempotent_replay:true` و`client_secret:null` — استدعوا `actions/refresh` للحصول على السر. نفس المفتاح بمبلغ مختلف → `PAY_IDEMPOTENCY_KEY_REUSED`.

## 4. إعدادات المزوّدين (شاشة الإدارة)
| الطريقة | المسار | الصلاحية | ملاحظات |
|---|---|---|---|
| GET | `/payments/providers` | pay.provider.view | `{ items:[{ code, label, credential_fields }] }` لبناء نموذج الإدخال |
| GET | `/payments/configs` · `/payments/configs/:id` | pay.provider.view | المفاتيح السرية **لا تعود أبداً**: `has_secret_key`، `secret_key_hint` (آخر 4 محارف)، `has_webhook_secret`، `webhook_path` (الرابط الذي يوضع في لوحة Stripe)، `last_test_ok/at/message` |
| POST | `/payments/configs` | pay.provider.manage | `provider_code`، `display_name`، `branch_id?` (فارغ = كل الفروع)، `mode?` (`test`/`live`)، `default_currency?`، `capture_method?`، `settings?`، `secret_key?`، `webhook_secret?`، `publishable_key?` |
| PATCH | `/payments/configs/:id` | pay.provider.manage | نفس الحقول؛ تغيير المفتاح أو الـ mode يُعطّل المزوّد ويُلغي نتيجة الاختبار |
| POST | `/payments/configs/:id/actions/test` | pay.provider.manage | `{ ok, message }` |
| POST | `/payments/configs/:id/actions/enable` / `disable` | pay.provider.manage | التفعيل يتطلب مفتاحاً + اختباراً ناجحاً (mock لا يتطلب) |
| DELETE | `/payments/configs/:id` | pay.provider.manage | 204؛ 409 `PAY_CONFIG_IN_USE` إن كانت له مدفوعات |
| GET / PUT / DELETE | `/payments/fees` · `/payments/fees/:id` | view / manage | جدول رسوم: `provider_code`، `method_type?`، `currency?`، `percent`، `fixed_amount?`، `is_active?` |

أخطاء: `PAY_SECRET_KEY_MISSING` 503 (إعداد الخادم)، `PAY_CONFIG_EXISTS` 409، `PAY_PROVIDER_NOT_INSTALLED` 422، `PAY_PROVIDER_KEYS_MISSING` 422، `PAY_PROVIDER_NOT_TESTED` 422، `PAY_MOCK_NOT_ALLOWED_IN_PRODUCTION` 422.

## 5. المطابقة والنزاعات
| الطريقة | المسار | الصلاحية | الجسم |
|---|---|---|---|
| POST | `/payments/reconciliations` | pay.reconcile.manage | `config_id`، `from`، `to` (تاريخ)، `note?` — يسحب كشف المزوّد |
| POST | `/payments/reconciliations/import` | pay.reconcile.manage | `config_id`، `from`، `to`، `lines:[{ txn_id, ref?, kind (charge/refund/fee/payout/dispute/other), gross, fee?, net?, currency, occurred_at? }]` (≤2000 سطر؛ تُحلَّل الملفات في الواجهة) |
| GET | `/payments/reconciliations` · `/payments/reconciliations/:id` | pay.reconcile.view | `:id` يقبل `match_status?`، `limit?`، `offset?` ويعيد الأسطر |
| POST | `/payments/reconciliations/:id/lines/:lineId/actions/acknowledge` | pay.reconcile.manage | `note` (إقرار فرق يدوياً) |
| POST | `/payments/reconciliations/:id/actions/close` | pay.reconcile.manage | `note?` — 422 `PAY_RECON_OPEN_DIFFERENCES` ما دامت هناك فروق غير مُقرّة |
| GET | `/payments/disputes` | pay.dispute.view | `status?`، `limit?`، `offset?` |
| PATCH | `/payments/disputes/:id/note` | pay.dispute.manage | `note` |

`match_status` للسطر: `matched` | `amount_mismatch` | `missing_local` | `ignored` | `acknowledged`. الرد يحوي أيضاً `missing_at_provider` (دفعات محلية لا تظهر في كشف المزوّد) والعدّادات. المطابقة بالمعرّف الدقيق فقط (لا تخمين). أخطاء: `PAY_RECON_NOT_FOUND` 404، `PAY_RECON_CLOSED` 409، `PAY_RECON_LINE_NOT_FOUND` 404، `PAY_PERIOD_INVALID` 422.

## 6. Webhook (للمزوّد وليس للواجهة)
`POST /payments/webhooks/:configId` عام بلا JWT، يتحقق من توقيع `Stripe-Signature`. الواجهة لا تستدعيه؛ تعرض فقط `webhook_path` في شاشة الإعدادات ليضعه المالك في لوحة Stripe (`https://<الدومين>` + المسار). يتطلب `rawBody:true` في main.ts (على الـ lead).

## 7. الموصلات العامة (Connectors) — تكامل أي API خارجي
الصلاحيات: `cnx.connector.view/manage/call`، `cnx.log.view`.
| الطريقة | المسار | ملاحظات |
|---|---|---|
| GET/POST | `/connectors` | إنشاء: `code` (a-z 0-9 - _)، `name`، `description?`، `base_url` (https فقط)، `auth_type` (`none`/`api_key_header`/`api_key_query`/`bearer`/`basic`/`oauth2_client_credentials`)، `auth_config?` (`header_name`، `param_name`، `token_url`، `scope`، `client_auth: basic|body`)، `default_headers?`، `timeout_ms?` (500–60000)، `retry_max?` (0–5)، `retry_backoff_ms?` |
| GET/PATCH/DELETE | `/connectors/:id` | GET يعيد `endpoints` و`credential_fields_required` و`credential_fields_set` (أسماء فقط) |
| PUT | `/connectors/:id/credentials` | `{ values }`: `api_key` | `token` | `username`+`password` | `client_id`+`client_secret` — لا تعود القيم أبداً |
| POST | `/connectors/:id/actions/enable` · `disable` | التفعيل يتطلب بيانات اعتماد (إن لزمت) |
| GET/POST | `/connectors/:id/endpoints` | `code`، `name`، `method`، `path` (يبدأ بـ `/` ويقبل `{{input.x}}`)، `query_template?`، `headers_template?`، `body_template?` (كائن/مصفوفة بـ `{{input.x}}` و`{{mapped.x}}`)، `request_mapping?`، `response_mapping?`، `success_statuses?`، `idempotent?`، `is_active?` |
| PATCH/DELETE | `/connectors/:id/endpoints/:endpointId` | |
| POST | `/connectors/:id/endpoints/:endpointId/actions/test` | `{ input?, dry_run? }` — يعمل والموصل معطّل؛ `dry_run:true` يعرض الطلب كما سيُرسل دون إرسال |
| POST | `/connectors/:id/actions/call` | `{ endpoint_code, input?, correlation_id? }` — دائماً HTTP 200؛ اقرأوا `ok/status/error/data` |
| GET | `/connectors/logs` · `/connectors/logs/:logId` | `connector_id?`، `ok?` (`true`/`false`)، `from?`، `to?`، `limit?`، `offset?` |

قاعدة التعيين (mapping rule): `{ "to": "order.no", "from": "number", "value": <ثابت>, "default": <قيمة>, "transform": "string|number|boolean|upper|lower|trim|iso_date|json", "required": true }` (يلزم أحد `from` أو `value` أو `default`).
نتيجة الاستدعاء: `{ ok, dry_run, status, attempts, duration_ms, data, error, log_id, request }` (`request` فقط في dry_run).
أخطاء: `CNX_URL_HTTPS_REQUIRED`، `CNX_URL_HOST_BLOCKED` (عناوين محلية/خاصة محظورة)، `CNX_CREDENTIALS_MISSING`، `CNX_CREDENTIAL_FIELDS_INVALID`، `CNX_CONNECTOR_DISABLED` 409، `CNX_FIELD_REQUIRED` 422، `CNX_CODE_EXISTS` 409، `CNX_CONNECTOR_NOT_FOUND`/`CNX_ENDPOINT_NOT_FOUND` 404، `CNX_OAUTH_FAILED`.
السجل يخفي الأسرار (`••••`). الإعادة التلقائية للطلبات GET/PUT/DELETE أو النقاط المعلّمة `idempotent` فقط.

## 8. الموازين
الصلاحيات: `scl.scale.view/manage/read`، `scl.reading.consume`، `scl.reading.manual`.
### 8.1 إدارة الميزان
| الطريقة | المسار | ملاحظات |
|---|---|---|
| GET | `/devices/scales` | `branch_id?`، `terminal_id?` → `{ items }` كل ميزان فيه `online` (آخر اتصال < 60 ثانية) و`has_bridge_token` |
| POST | `/devices/scales` | `branch_id`، `terminal_id?`، `device_id?` (جهاز من نوع scale في dev_devices)، `code`، `name`، `protocol?` (`generic_ascii`/`cas_standard`/`mettler_sics`/`toledo_8217`/`custom_regex`/`json`)، `protocol_config?`، `unit?` (`kg`/`g`/`lb`/`oz`)، `decimals?`، `capacity?`، `stable_required?`، `max_age_seconds?` — الرد يحوي **`bridge_token` مرة واحدة فقط** |
| GET/PATCH/DELETE | `/devices/scales/:id` | GET يضيف `last_reading`؛ DELETE يفشل 409 `SCL_SCALE_IN_USE` إن استُعملت قراءات |
| POST | `/devices/scales/:id/actions/rotate-token` | `{ id, bridge_token }` مرة واحدة |
| POST | `/devices/scales/:id/actions/tare` | `{ mode:"preset", value:"0.200" }` (وزن الوعاء يُطرح) أو `{ mode:"device" }` (أمر للميزان عبر الجسر) |
| POST | `/devices/scales/:id/actions/clear-tare` · `/actions/zero` | |
| GET | `/devices/scales/:id/readings` | `limit?` |
| POST | `/devices/scales/:id/readings/manual` | `weight`، `unit?`، `tare?`، `reason` (≥3 أحرف، تُدقَّق) — صلاحية `scl.reading.manual` |
| GET / PUT / DELETE | `/devices/scales/item-config` · `/item-config/:id` | أصناف تُباع/تُستلم بالوزن: `scope` (`menu`/`inventory`)، `item_id`، `weigh_unit?`، `require_scale?`، `tare_default?`، `tolerance_pct?` (افتراضي 2%) |

### 8.2 استخدام الوزن في الكاشير والاستلام
1. `GET /devices/scales?terminal_id=<الجهاز>` لاختيار الميزان.
2. `GET /devices/scales/:id/weigh?unit=kg&max_age_seconds=?` → `{ reading_id, unit, net, gross, tare, original_unit, stable, source, recorded_at, age_seconds }`. استخدموا `net` ككمية السطر.
3. بعد حفظ السطر: `POST /devices/scales/readings/:readingId/actions/consume` `{ purpose:"pos_line"|"goods_receipt"|"other", ref_id? }` — القراءة تُستعمل مرة واحدة.
4. الاستلام: `POST /devices/scales/goods-receipt/check` `{ reading_id, item_id, declared_qty, declared_unit }` → `{ weighed_qty, declared_qty, difference, difference_pct, tolerance_pct, within_tolerance }`.

أكواد `weigh`: 409 `SCL_NO_READING` (لم يرسل الميزان شيئاً)، 409 `SCL_READING_STALE` (قراءة قديمة، افحصوا الاتصال)، 409 `SCL_WEIGHT_UNSTABLE` (الوزن يتحرك — أعيدوا المحاولة بعد ثانية)، 409 `SCL_READING_ALREADY_USED` (ضعوا العنصر التالي)، 422 `SCL_OVERLOAD`، 422 `SCL_WEIGHT_NOT_POSITIVE` (الميزان فارغ). أخرى: `SCL_SCALE_NOT_FOUND` 404، `SCL_CODE_EXISTS` 409، `SCL_PATTERN_INVALID` 422، `SCL_TARE_VALUE_REQUIRED` 422، `SCL_READING_NOT_FOUND` 404، `SCL_ITEM_NOT_FOUND` 404.

### 8.3 وكيل الجسر (برنامج محلي بجانب الميزان — ليس واجهة المستخدم)
بلا JWT، الترويسة `X-Scale-Token: <bridge_token>`:
* `POST /devices/scales/:id/readings` `{ "readings":[{ "raw":"ST,GS,  0.250kg", "client_generated_id":"seq-1", "recorded_at":"ISO" }] }` (حتى 50). بدل `raw` يمكن `raw_b64` (إطارات ثنائية Toledo) أو `weight`+`unit`+`stable`+`tare?`+`overload?` إن حلّل الجسر السطر بنفسه. الرد: `{ accepted, duplicates, rejected:[{index,reason}], commands:[{id,command}] }` — `commands` هي أوامر `tare`/`zero` المعلّقة ليُنفّذها الجسر.
* `GET /devices/scales/:id/commands` · `POST /devices/scales/:id/commands/:commandId/ack` `{ ok, result? }`.
* ينصح بإرسال القراءة عند تغيّرها (وليس 10 مرات في الثانية) وعند الاستقرار. أخطاء: 401 `SCL_BRIDGE_TOKEN_INVALID`، 403 `SCL_SCALE_INACTIVE`.
* صيغ الأسطر المدعومة: `ST,GS,  0.250kg` (CAS)، `S S      0.250 kg` (Mettler SICS)، أي "رقم + وحدة" (generic)، `custom_regex` بمجموعات مسماة (`weight`,`unit`,`stable`,`tare`)، وإطار Toledo 8217 الثنائي (غير مجرّب على جهاز حقيقي).

## 9. ربط POS و DRC والاستلام (منفَّذ — تعديلات إضافية)
**POS بطاقة**: `POST /pos/orders/:id/payments` مع `method:"card"`؛ إذا كان `reference` = معرّف دفعة (`id` أو `pi_...`) فالخادم يتحقق ويربطها. الأخطاء: 422 `PAY_INTENT_NOT_PAID`، 422 `PAY_INTENT_ORDER_MISMATCH`، 409 `PAY_INTENT_ALREADY_USED`، 422 `PAY_INTENT_AMOUNT_MISMATCH` (مع `charged`). أي مرجع آخر (إيصال يدوي) يعمل كما كان. الجسم لم يتغير.
**استرجاع بطاقة POS**: `POST /pos/orders/:id/refunds` بـ `method:"card"` يرسل الاسترجاع للمزوّد تلقائياً (الربط بالطلب؛ `reference` اختياري يحدد الدفعة). فشل المزوّد → 422 `PAY_REFUND_FAILED` ولا يُسجَّل استرجاع POS. لا توجد دفعة واحدة تكفي → 422 `PAY_REFUND_EXCEEDS_PAID` (قسّموا الاسترجاع). البطاقة اليدوية (بلا دفعة) بلا استدعاء مزوّد.
**DRC أونلاين**:
* الطريقة القديمة (token) كما هي: `payment_token` — الآن تمر عبر المزوّد المفعّل (mock: `tok_success`/`tok_declined`). بلا مزوّد → `DRC_PAYMENT_DECLINED` والسبب `gateway_error`.
* الجديدة (3-D Secure / Apple Pay): `POST /public/direct/checkout` بـ `{"payment_method":"online","provider_sdk":true, ...}` بدل `payment_token` → الطلب `pending_payment` ولا يُرسل للمطبخ. ثم `POST /public/direct/orders/:id/online-payment` (جلسة الزبون) → `{ intent_id, status, client_secret, next_action_url, publishable_key }` وتمررون السر إلى Stripe.js. بعد الإكمال استعلموا `GET /public/direct/orders/:id/online-payment` → `{ order_status, payment_status, paid, intent_id, intent_status }` حتى `paid:true`؛ الـ webhook قد يسبق ذلك ويدفع الطلب تلقائياً. أخطاء: 409 `DRC_ORDER_NOT_PAYABLE`، 404 `DRC_ORDER_NOT_FOUND`، و`PAY_*` من الجدول أعلاه. الطلبات التي لم تُدفع تبقى `pending_payment` (لا مهمة إلغاء تلقائي بعد).
**الميزان في POS**: `POST /pos/orders/:id/lines` و`PATCH .../lines/:lineId` يقبلان `scale_reading_id` (UUID من `weigh`). الصنف المضبوط `require_scale` يرفض بدونها: 422 `SCL_SCALE_REQUIRED`؛ الكمية يجب أن تساوي وزن الميزان ضمن التسامح: 422 `SCL_QUANTITY_MISMATCH` (مع `weighed_qty`,`unit`)؛ قراءة لصنف غير مضبوط 422 `SCL_ITEM_NOT_WEIGHED`؛ فرع مختلف 422 `SCL_READING_BRANCH_MISMATCH`؛ ومعها أكواد `weigh` (قديمة/غير مستقرة/مستخدمة). تُستهلك القراءة تلقائياً مع السطر — لا حاجة لاستدعاء `consume` يدوياً.
**الميزان في استلام المشتريات**: كل سطر في `POST/PATCH /purchasing/goods-receipts` يقبل `scale_reading_id`؛ المقبول + المرفوض = الوزن ضمن تسامح الصنف (افتراضي 2%) ووحدة السطر يجب أن تكون وحدة وزن (kg/g/lb/oz) وإلا 422 `SCL_UOM_NOT_WEIGHT`. الأخطاء تحمل `line_no`. القراءة تُستهلك مع حفظ المسودة (إعادة حفظ نفس المسودة بنفس القراءة مسموحة). يجب أن يكون فرع الميزان هو فرع الاستلام.
كل ذلك إضافي؛ لا تغيير يكسر العقود السابقة (الحقول الجديدة اختيارية).

## 10. المؤجل / غير مبني
* قارئات البطاقات (EMV / Stripe Terminal) والدفع باللمس، رمز QR ديناميكي بمهلة دقيقتين، BNPL، DCC وتعدد العملات عند الدفع، حقول شهادة P2PE للأجهزة، دفع بعد المغادرة (Tab)، توزيع البقشيش.
* مزوّدو المنطقة (Geidea / HyperPay / Network / mada / CliQ / InstaPay / Fawry): واجهة `PaymentProvider` جاهزة لكن لا محوّل لأي منها؛ يمكن الوصول لأي API عبر الموصلات العامة.
* قيود محاسبية لرسوم المزوّد والنزاعات (تحتاج مفاتيح mapping يضيفها وكيل LOY).
* Stripe متاح في دول محدودة فقط — على المالك التأكد من دولة الكيان القانوني قبل الاعتماد عليه.
* الموصلات: استدعاءات صادرة فقط (لا استقبال webhook لكل موصل)، JSON فقط.
* إلغاء تلقائي لطلبات DRC غير المدفوعة، وفحص الميزان عند تغييرات الكمية الأخرى في POS (تقسيم/استبدال سطر).
* برنامج الجسر نفسه (يقرأ المنفذ التسلسلي/الشبكي ويرسل HTTP) غير مضمّن؛ البروتوكول موثّق أعلاه.
* مفتاح `PAY_SECRET_KEY` في ‎.env مطلوب لحفظ أي سر؛ و`rawBody:true` لاستقبال الـ webhook.
