# عقد الواجهة: N5_DLV_PLAT — ربط منصات التوصيل (طلبات، طابور الإرسال، مزامنة المنيو، التقييمات)

Base: `/api/v1/delivery/platform`. كل التغييرات **ADDITIVE** (لا يوجد BREAKING): مسار الـ webhook القديم `POST /api/v1/delivery/webhooks/:providerId` لم يتغير، ويستمر بالعمل كما هو لأي مزوّد ليس لديه محوّل مفعّل. الأخطاء: `{statusCode, code, message, details?}`. المبالغ سلاسل بأربع خانات.

## 0. تنبيه مهم للواجهة والمالك
حقول وروابط Talabat وCareem الافتراضية **غير مُتحقَّق منها** مع واجهاتهم الحقيقية (لا يوجد حساب شريك ولا شبكة وقت البناء). كل شيء قابل للتعديل من الشاشة (path_map, endpoints, verify_mode, signature_header, auth_mode)، وهناك زر **"معاينة قراءة طلب"** (preview-normalize) يلصق فيه المالك نموذج payload حقيقي ليرى كيف يُقرأ قبل التفعيل. المنصة الثالثة اسمها الحقيقي (اشيائي) يُحفظ في `display_name` والرمز البرمجي `custom_aggregator_1`.
المحوّل **معطّل افتراضيا** حتى يكتمل الإعداد، ولا يُرسل أي شيء للمنصة وهو معطّل.

## 1. الصلاحيات (seed 088)
`delivery.platform.view` (عرض الإعدادات والطابور والمزامنة)، `delivery.platform.configure` (إنشاء/تعديل/تفعيل المحوّل)، `delivery.platform.manage` (اختبار الاتصال، إعادة/تجاهل عناصر الطابور، تشغيل المزامنة، إرجاع المخزون، إدخال تقييم)، `delivery.platform.rating.view` (عرض التقييمات).
الأدوار: OWNER/GENERAL_MANAGER/CFO الكل؛ BRANCH_MANAGER: view+manage+rating.view؛ SHIFT_SUPERVISOR/HQ_ACCOUNTANT/AUDITOR: view+rating.view؛ CASHIER/ACCOUNTANT: view.

## 2. إعداد المحوّل لكل مزوّد
المزوّد يُنشأ من شاشة المزوّدين الحالية (D1) مع مفتاح الـ API وسر الـ webhook (لا تُعاد قيمهما أبدا). ثم:
| المسار | الصلاحية | الوصف |
|---|---|---|
| GET adapters | view | قائمة الإعدادات مع `readiness {ready, missing[]}` و`credentials {api_key_set, webhook_secret_set}` |
| GET adapters/defaults/:adapter | view | القيم الافتراضية لـ generic / talabat / careem / custom_aggregator_1 (path_map, endpoints, verify_mode, signature_header, note) |
| GET adapters/:providerId | view | 404 `DLV_PLAT_CONFIG_NOT_FOUND`. يتضمن `effective_path_map`, `effective_endpoints`, `webhook_path`, `last_test_*` |
| PUT adapters/:providerId | configure | إنشاء/تعديل جزئي. أول مرة `adapter` إلزامي |
| POST adapters/:providerId/actions/enable , /disable | configure | التفعيل يرفض بـ 422 `DLV_PLAT_NOT_CONFIGURED` مع `missing[]` |
| POST adapters/:providerId/actions/test-connection {path?} | manage | يرجع `{ok, http_status, message}` |
| POST adapters/:providerId/actions/preview-normalize {payload} | configure | معاينة بدون حفظ؛ يرجع النتيجة المطبَّعة أو 422 `DLV_WEBHOOK_PAYLOAD_INVALID` |
| POST adapters/:providerId/actions/install-statement-template | configure | قالب كشف افتراضي (عناوين أعمدة تقريبية يعدلها المحاسب) |
| POST adapters/:providerId/actions/install-commission-rule {rate_percent, commission_base?, effective_from} | configure | قاعدة عمولة نسبية على مستوى المزوّد؛ لا توجد نسبة افتراضية |

جسم PUT (كل الحقول اختيارية بعد الإنشاء الأول):
`adapter` (generic|talabat|careem|custom_aggregator_1), `display_name`, `environment` (sandbox|production), `base_url` (https فقط، أو http://localhost للاختبار), `auth_mode` (none|bearer|api_key_header|basic|oauth_client_credentials), `api_key_header_name`, `token_url`, `client_id`, `verify_mode` (hmac_sha256_hex|hmac_sha256_base64|shared_token|bearer_token), `signature_header`, `event_id_path`, `path_map{}`, `endpoints{}`, `timeout_ms` (1000-60000), `max_retries` (0-10), `menu_sync_enabled`, `menu_sync_interval_minutes` (1-1440).
تغيير `adapter` لمزوّد مفعّل يعطّله تلقائيا. أخطاء: 422 `DLV_PLAT_ADAPTER_REQUIRED`, `DLV_PLAT_PATH_MAP_INVALID`, `DLV_PLAT_ENDPOINT_INVALID`, 404 `DLV_PROVIDER_NOT_FOUND`.

مفاتيح `path_map` المسموحة: event_type, event_map{}, order_root, id, store_id, placed_at, order_type, pickup_values[], collection, restaurant_collects_values[], provider_collects_values[], customer_name[], customer_phone, address[], items, item_code, item_name, item_qty, item_price, tax, delivery_fee, discount, promo_code, reason, party, status, status_map{}, rating_order, rating_comment, rating_items, rating_item_code, rating_item_name, rating_item_stars, rating_item_comment. القيم مسارات بنقاط (`customer.name`, `products.0.code`)، والمصفوفات تُدمج بمسافة/فاصلة.
`endpoints`: مفتاح لكل إجراء (accept, reject, ready, dispatched, cancel, menu_availability, menu_push) بالشكل `{method: POST|PUT|PATCH, path: "/..." , body: {...}, item_fields?}`؛ المتغيرات في path/body: `{order_id} {store_id} {reason} {prep} {now}` و`"{items}"` لقائمة المنيو.

## 3. الطلبات الواردة (webhook)
المسار نفسه: `POST /api/v1/delivery/webhooks/:providerId` (عام، بدون JWT). عند تفعيل المحوّل يُتحقق من التوقيع حسب `verify_mode` و`signature_header` وسر الـ webhook المخزّن، ويُقرأ الـ payload حسب path_map. 401 `DLV_WEBHOOK_BAD_SIGNATURE` عند الفشل. أنواع الأحداث المدعومة: order.created, order.cancelled, order.returned (كالإلغاء), order.status, order.rated. الطلب المنشأ يظهر في `platform-orders` (D1) كما كان. جديد في `GET platform-orders/:id`: `platform_status` و`platform_status_at` (آخر حالة أبلغت عنها المنصة؛ للعرض فقط).
مطلوب من الباك الرئيسي تفعيل `rawBody: true` في main.ts ليتطابق التوقيع.

## 4. طابور الإرسال للمنصة
عند قبول/رفض/إلغاء من الموظف، ووضع الطلب "جاهز" ثم "استلمه السائق" (`status {to}` في D1) يُنشأ عنصر في الطابور ويرسله عامل خلفي كل 15 ثانية (لا يبطئ الكاشير). إلغاء المنصة نفسها لا يرجع كإلغاء صادر.
| المسار | الصلاحية |
|---|---|
| GET queue ?provider_id&status&action&page&limit | view |
| GET queue/stats | view — `{pending, sending, sent, skipped, dead_letter, discarded: عدد}` |
| GET queue/:id | view |
| POST queue/:id/actions/retry | manage — من dead_letter/skipped/discarded؛ 422 `DLV_PLAT_QUEUE_INVALID_STATE`، 409 `DLV_PLAT_QUEUE_DUPLICATE` |
| POST queue/:id/actions/discard | manage |
عنصر الطابور: `id, provider_id, branch_id, platform_order_id, external_order_id, action, payload, status, attempts, next_attempt_at, last_http_status, last_error, last_response, created_at, sent_at`. الحالات: pending, sending, sent, skipped (المحوّل معطّل — لم يُرسل شيء), dead_letter, discarded.
إعادة المحاولة التلقائية: 10ث، 30ث، 2د، 10د، 30د، ساعة؛ حتى `max_retries` ثم dead_letter. أخطاء 4xx (غير 408/425/429) تذهب لـ dead_letter مباشرة. اقتراح شاشة: شارة حمراء على عدد dead_letter.

## 5. مزامنة المنيو والتوفر (86)
| المسار | الصلاحية |
|---|---|
| GET menu-sync/preview?provider_id&branch_id | view — `[{code, name, available, price, reason}]` (reason مثل `item 86` / `item inactive`) |
| GET menu-sync/state?provider_id&branch_id | view — آخر ما أُرسل لكل رمز |
| POST menu-sync/actions/run {provider_id, branch_id?, full?} | manage — يرجع مصفوفة `{branch_id, mode: availability|full, items_total, items_queued, queue_ids[]}`؛ `full:true` يرسل الأسماء والأسعار والتوفر |
أخطاء: 422 `DLV_PLAT_ADAPTER_DISABLED`, `DLV_PROVIDER_BRANCH_NOT_LINKED` (الفرع بلا external_store_id).
المزامنة التلقائية تعمل كل `menu_sync_interval_minutes` عندما `menu_sync_enabled=true` (استطلاع وليس لحظيا؛ زر "مزامنة الآن" فوري). الصنف متاح إذا كانت كل مكوّنات الربط فعّالة ولا يوجد إيقاف 86 مفتوح (يدوي أو تلقائي من الوصفات).

## 6. إرجاع مخزون الطلبات الملغاة/المرتجعة
`POST orders/:id/actions/return-stock {disposition: "resellable"|"waste", reason}` (manage) — `:id` معرّف طلب المنصة. الاستجابة `{platform_order_id, disposition, movements_reversed, stock_effect}`.
متى: الطلب ملغى (أو مسلَّم ومتنازع عليه) وحالة المخزون `kept_as_waste`. الإلغاء المبكر (قبل الطبخ) يعيد المخزون تلقائيا كما في D1. الأخطاء: 422 `DLV_PLAT_RETURN_NOT_ALLOWED`, `DLV_PLAT_NOTHING_TO_RETURN`، 409 `DLV_PLAT_ALREADY_RETURNED`. مرة واحدة لكل طلب. شاشة: زر على الطلب الملغى مع اختيار "صالح لإعادة البيع / هدر" وسبب.

## 7. التقييمات
| المسار | الصلاحية |
|---|---|
| GET ratings ?provider_id&branch_id&scope=order|item&max_stars&from&to&page&limit | rating.view — عناصر فيها `scope, stars, comment, item_code, item_name, menu_item_id, verified, is_low, rtg_synced_at` |
| GET ratings/summary (نفس الفلاتر) | rating.view — `{overall{count,average}, by_branch[], by_item[], low_ratings}` |
| POST ratings {provider_id, external_order_id, order_stars?, comment?, items[{code, stars, comment?}]} | manage — إدخال يدوي؛ 404 `DLV_PLATFORM_ORDER_NOT_FOUND`، 422 `DLV_PLAT_RATING_EMPTY`؛ استجابة `{inserted, duplicates, order_known}` |
| POST ratings/actions/sync-pending | manage — `{synced, pending, sink_bound}` |
التقييم يصل تلقائيا من حدث `order.rated` للمنصة. تقييم واحد لكل (مزوّد، طلب، نطاق، صنف). `is_low` = نجمتان أو أقل. الربط بجدول التقييمات العام (N4_RET_RTG) معلّق حتى يوفّر خدمته (`sink_bound:false` حاليا).

## 8. المؤجّل / غير مبني
* التحقق من حقول Talabat وCareem مع واجهاتهم الحقيقية؛ وصيغ مصادقة متقدمة (توقيع الطلبات، mTLS).
* حالات المنصة الواردة لا تحرّك حالة الطلب الداخلية (للعرض فقط).
* دفع المنيو الكامل (مجموعات الإضافات، الصور، الجداول الزمنية)؛ نرسل الاسم والسعر والتوفر فقط.
* مزامنة 86 لحظية (حاليا استطلاع بالفاصل المحدد).
* تنبيه التقييمات المنخفضة وتخزينها في RTG (ينتظر N4).
* تنزيل كشوف المنصة تلقائيا عبر API (الاستيراد CSV فقط كما في D1).
