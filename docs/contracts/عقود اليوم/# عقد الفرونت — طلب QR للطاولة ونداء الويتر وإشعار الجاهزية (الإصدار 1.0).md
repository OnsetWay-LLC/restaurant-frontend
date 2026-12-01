# عقد الفرونت — طلب QR للطاولة ونداء الويتر وإشعار الجاهزية (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/pos/qr` (الكنترولرز: `qr-public`, `qr-admin`, `qr-serve`, `qr-reports` والـ DTOs) و`NOTES.md`. كل المسارات تحت `/api/v1`. القسم 1 **عام بدون توكن**؛ الأقسام 2–5 تحتاج Bearer وصلاحية `scope: any`.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و`{ code, message }` لقواعد العمل (رموزها بالقسم 7).
- **هوية الضيف:** لا حساب. الضيف يُعرَّف بـ **توكن الجلسة (`sessionToken`) داخل المسار** (لا ترويسة خاصة، فلا حاجة لتعديل CORS) + `device_id` يخترعه المتصفح مرة واحدة ويخزنه (مثل UUID في localStorage): `^[A-Za-z0-9_-]{8,64}$`. شكل التوكنات `^[A-Za-z0-9_-]{16,40}$` وإلا 401/404.
- **تحديد المعدل (rate limit)** بالذاكرة لكل IP ولكل جلسة، وعند التجاوز 429 `QR_RATE_LIMITED`. الحدود: IP 240/دقيقة للجلسة؛ كتابة الجلسة 40/دقيقة، قراءة 120؛ مسح الـ QR 20/دقيقة/IP و30/دقيقة/توكن؛ طلبات الخدمة 6/دقيقة/جلسة؛ الإرسال والهاتف 5/دقيقة؛ التتبع 90/دقيقة/IP؛ SSE 10/دقيقة/IP؛ الاشتراك بالإشعار 10/دقيقة/IP؛ الشاشة 90/دقيقة/IP.
- **الجلسة = إشغال واحد** مربوط بالطلب النشط للطاولة. تغيّر/انتهى الطلب ← تُغلق الجلسة (المسودات abandoned، النداءات cancelled) والرابط القديم يرجع **401 `QR_SESSION_EXPIRED`** (اعرض "امسح الـ QR من جديد").
- **الضيف لا يفتح طاولة:** مسح QR على طاولة بلا طلب مفتوح ← 409 `QR_TABLE_NOT_OCCUPIED` ("اطلب من الويتر").
- **`qr_enabled=false` أو `hall_screen_only=true`:** المسح وكل نداءات الجلسة ترجع 403 `QR_DISABLED` (مع `reason`)؛ الشاشة العامة والتتبع يبقيان شغالين.
- **الأسعار:** يرى الضيف قائمة القناة `qr_order`؛ الطلب يُسعَّر بقناة `dine_in`. الإعداد `qr_same_price` (افتراضي true) يوحّد أسعار QR مع dine_in.
- **متغيرات البيئة:** `QR_PUBLIC_BASE_URL` (عنوان الفرونت بدون `/` أخيرة): رابط الطاولة `<base>/qr/t/<token>` والتتبع `<base>/o/<token>`؛ بدونه يرجع الـ API الحقل `qr_path` فقط. `TRUST_PROXY` (ليكون IP العميل الحقيقي خلف nginx). `QR_VAPID_PUBLIC_KEY/PRIVATE_KEY/SUBJECT` فقط لتفعيل Web Push فعلي.
- **الرسائل** بالإنجليزية كبقية الـ API (النص الثنائي اللغة الوحيد هو نص "جاهز").

## 1) المسارات العامة (الضيف) — `public/qr`

### 1.1 الدخول والجلسة

| الطريقة | المسار                               | الوصف                                                                                                                                              |
| ------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET     | `/public/qr/t/:tableQrToken/session` | يرجع أو ينشئ الجلسة النشطة: `{ session_token, table:{code}, branch_id, order_mode, allow_phone_entry }`. توكن غير معروف → 404 `QR_TABLE_NOT_FOUND` |
| GET     | `/public/qr/s/:sessionToken`         | الحالة: المسودة المفتوحة (بنودها مع `device_id`)، المسودات المرسلة، الطلبات النشطة                                                                 |
| GET     | `/public/qr/s/:sessionToken/menu`    | قائمة الفرع للقناة `qr_order` (نفس الأسعار والتوفر ومجموعات الإضافات كالـ POS)                                                                     |

### 1.2 طلبات الخدمة (نداء الويتر)

| الطريقة | المسار                                           | الجسم                                         |
| ------- | ------------------------------------------------ | --------------------------------------------- |
| POST    | `/public/qr/s/:sessionToken/requests`            | `{ type, sub_type?, note? ≤200, device_id? }` |
| GET     | `/public/qr/s/:sessionToken/requests`            | طلبات الطاولة النشطة                          |
| DELETE  | `/public/qr/s/:sessionToken/requests/:requestId` | الضيف يلغي طلبه                               |

`type`: `call_waiter | order_more | bill | need_service | help_complaint`. `sub_type` (`water | napkins | other`) فقط مع `need_service` وإلا 422 `QR_SUBTYPE_INVALID`.
**منع الإزعاج:** طلب نشط واحد لكل (طاولة + نوع)، ولـ `need_service` لكل sub_type أيضاً (ماء ومناديل يتجاورون). الضغط المتكرر لا ينشئ جديداً: يرجع `repeated: true` ويحدّث `since` و`press_count` ويرسل تنبيهاً للويتر. التصعيد يُحسب من أول ضغطة.
حالات الطلب: `pending → acknowledged → resolved` أو `cancelled`. بعد الإغلاق: 409 `QR_REQUEST_CLOSED`.

### 1.3 المسودة المشتركة للطلب

| الطريقة | المسار                                                      | الجسم                                                                                                                                                                                         |
| ------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST    | `/public/qr/s/:sessionToken/draft/items`                    | `{ device_id, item_id, quantity (0.001–99، حتى 3 خانات), modifiers?[≤50 {group_id, option_id}], notes? ≤300 }` ← الحالة الجديدة                                                               |
| PATCH   | `/public/qr/s/:sessionToken/draft/items/:itemId`            | `{ device_id, quantity?, notes? }` — فقط الجهاز الذي أضاف البند (`QR_ITEM_NOT_YOURS` 403)                                                                                                     |
| DELETE  | `/public/qr/s/:sessionToken/draft/items/:itemId?device_id=` | نفس القيد                                                                                                                                                                                     |
| PUT     | `/public/qr/s/:sessionToken/draft/contact`                  | `{ device_id, phone (6–20) }` — الاستجابة `{ saved: true }` دائماً (لا تكشف إن كان الرقم لعميل). يتطلب `allow_phone_entry` وإلا 403 `QR_PHONE_DISABLED`؛ رقم غلط `CRM_INVALID_PHONE`. 5/دقيقة |
| POST    | `/public/qr/s/:sessionToken/draft/submit`                   | `{ device_id, note? ≤300 }` (200)                                                                                                                                                             |

- **assisted (الافتراضي):** الإرسال يجعل المسودة `submitted` وينبّه الويتر المسؤول (تحذير إن وُجدت حساسية). **direct:** تتحول المسودة فوراً لبنود طلب وتُرسل للمطبخ باسم موظف `direct_user_id`؛ أي فشل يُبقيها `submitted` وينبّه الويتر (`draft_direct_failed`).
- **قيود:** لا كومبو (أصناف فقط)، الأصناف مفتوحة السعر مرفوضة (`QR_ITEM_OPEN_PRICE`). مسودة فارغة `QR_DRAFT_EMPTY`، ممتلئة `QR_DRAFT_FULL`، غير صالحة `QR_DRAFT_INVALID` (حقل `items[]` يحدد البنود)، طلبات معلّقة كثيرة `QR_TOO_MANY_PENDING`، بند غير موجود `QR_ITEM_NOT_FOUND`، ورموز الـ POS: `POS_ITEM_NOT_SOLD|UNAVAILABLE|NO_PRICE`, `POS_MODIFIER_INVALID|DUPLICATE|COUNT`.
- حالات المسودة: `open, submitted, converting, converted, rejected, abandoned, expired`. المسودة المفتوحة الخاملة >3 ساعات تُهمل تلقائياً.

### 1.4 تتبع الطلب وإشعار الجاهزية (طلبات غير الصالة)

| الطريقة   | المسار                              | الوصف                                                                                                                                                                              |
| --------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET       | `/public/qr/o/:trackerToken`        | `{ order_no, status, ready_at, vibrate, poll_after_seconds }` ولا شيء غيره (لا بيانات شخصية/دفع). التوكن صالح 24 ساعة. حالات: `confirmed, in_kitchen, ready, completed, cancelled` |
| GET (SSE) | `/public/qr/o/:trackerToken/stream` | يبثّ نفس الكائن كحدث `type: "tracker"` عند كل تغيير (استطلاع داخلي كل 3 ثوانٍ)، ويُغلق عند `completed/cancelled` أو بعد ساعتين                                                     |
| POST      | `/public/qr/o/:trackerToken/notify` | `{ channel: sms\|whatsapp, phone }` (200) — موافقة إشعار تشغيلية (transactional)، يُحذف الرقم بعد الإرسال                                                                          |
| POST      | `/public/qr/o/:trackerToken/push`   | `{ endpoint (https), keys{ p256dh ≤200, auth ≤100 } }` (200)                                                                                                                       |
| GET       | `/public/qr/push/config`            | `{ enabled, public_key }` — الافتراضي `enabled:false` (المزود معطل)                                                                                                                |
| GET       | `/public/qr/board?branch=<uuid>`    | شاشة الصالة: `{ ready:[رقم], preparing:[رقم] }` لطلبات غير الصالة آخر 12 ساعة                                                                                                      |

عند الجاهزية (مرة واحدة فقط): الطبقة 1 Web Push (إن فُعّل)، الطبقة 2 SMS/WhatsApp (إن وافق الضيف)، الطبقة 3 صفحة الحالة (`vibrate: true`). كل إرسال يُسجَّل بلا رقم هاتف. للاستماع بـ `EventSource` من المتصفح: يعمل بدون ترويسة.

## 2) المدير — `pos/qr` (صلاحية `pos.qr.manage`)

| الطريقة | المسار                                     | الوصف                                                                                     |
| ------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| POST    | `/pos/qr/tables/:tableId/token`            | توليد توكن الطاولة (idempotent) — يرجع `qr_path` و`qr_url` (إن وُجد `QR_PUBLIC_BASE_URL`) |
| POST    | `/pos/qr/tables/:tableId/token/regenerate` | توكن جديد، القديم يتوقف (200)                                                             |
| POST    | `/pos/qr/tables/:tableId/token/unbind`     | تعطيل الـ QR المطبوع (200)                                                                |
| POST    | `/pos/qr/tables/:tableId/token/bind`       | إعادة تفعيله (200)                                                                        |
| POST    | `/pos/qr/tokens/generate-all`              | `{ branch_id }` — توكن لكل طاولة نشطة بلا توكن (200)                                      |
| GET     | `/pos/qr/sheet?branch_id=`                 | بيانات الطباعة لكل طاولة: الكود، القسم، التوكن، `qr_path`, `qr_url`                       |
| GET     | `/pos/qr/settings?branch_id=`              | إعدادات الفرع (قيم افتراضية إن لم يوجد صف)                                                |
| PUT     | `/pos/qr/settings?branch_id=`              | تعديل جزئي                                                                                |
| GET     | `/pos/qr/sections/:sectionId/waiters`      | ويترية القسم                                                                              |
| PUT     | `/pos/qr/sections/:sectionId/waiters`      | `{ user_ids: [≤50 uuid] }` (استبدال) → `QR_WAITER_INVALID`                                |
| POST    | `/pos/qr/requests/:id/reassign`            | `{ user_id }` (200) → `QR_ASSIGNEE_INVALID`                                               |

**الإعدادات:** `qr_enabled`, `hall_screen_only` (الخيار الدائم: الضيوف يخدمون من شاشة الصالة فقط), `order_mode` (`assisted|direct`)، `escalation_minutes` (1–120، الافتراضي 3)، `allow_phone_entry`, `direct_user_id` (موظف فعّال دوره يملك `pos.order.update` و`pos.order.view_all` بالفرع، وإلا `QR_DIRECT_USER_INVALID`؛ ولا يمكن `direct` بدونه `QR_DIRECT_NOT_CONFIGURED`)، `connectivity_checked`, `connectivity_note (≤300)`, `pager_notice_date`, `pager_decommission_date` (التواريخ لازم منطقية `QR_PAGER_DATES_INVALID`).
**التعيين التلقائي:** ويتر القسم الأقل حملاً، وإن لم يوجد فالموظف المسؤول `responsible_user_id` عن الطلب.
**التصعيد (مهمة كل 30 ث):** طلب `pending` أكثر من `escalation_minutes` ← `is_red` + `escalated_at` + إشعار `request_escalated` (شدة red، للمدير).

## 3) الويتر — `pos/qr` (صلاحية `pos.qr.serve`)

| الطريقة   | المسار                                                       | الوصف                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | --------- | ------------------------------------------------------- | -------- |
| GET       | `/pos/qr/requests?branch_id=&status=&mine=`                  | افتراضي pending+acknowledged، الأحمر أولاً. `status`: `pending                                                                                                                                                                                                                                               | acknowledged | resolved  | cancelled`؛ `mine=true` طلباتي أو غير المعيَّنة بأقسامي |
| POST      | `/pos/qr/requests/:id/acknowledge`                           | 200                                                                                                                                                                                                                                                                                                          |
| POST      | `/pos/qr/requests/:id/resolve`                               | 200                                                                                                                                                                                                                                                                                                          |
| GET       | `/pos/qr/drafts?branch_id=&status=&mine=`                    | افتراضي `submitted`؛ `status`: `submitted                                                                                                                                                                                                                                                                    | converting   | converted | rejected                                                | expired` |
| GET       | `/pos/qr/drafts/:id`                                         | البنود مع `device_id`، تحذيرات الحساسية، العميل                                                                                                                                                                                                                                                              |
| POST      | `/pos/qr/drafts/:id/convert`                                 | `{ send_to_kitchen? (افتراضي false), customer_id? }` (200) — يضيف البنود لطلب الطاولة المفتوح عبر `OrdersService.addLine` (تحقق كامل + خصم VIP). الاستجابة تسرد `failed` و`warnings` و`allergy_warnings`؛ النجاح جزئي لكل بند ولا يتكرر ما أُضيف عند إعادة المحاولة. تحذير `QR_PRICE_CHANGED` إن اختلف السعر |
| POST      | `/pos/qr/drafts/:id/reject`                                  | `{ reason (3–200) }` (200)                                                                                                                                                                                                                                                                                   |
| GET       | `/pos/qr/notifications?branch_id=&unread=true\|false&limit=` | `limit` ≤200                                                                                                                                                                                                                                                                                                 |
| POST      | `/pos/qr/notifications/:id/read`                             | 200                                                                                                                                                                                                                                                                                                          |
| POST      | `/pos/qr/trackers`                                           | `{ order_id }` (200) — توكن إيصال idempotent، يرجع `url` (يحتاج `QR_PUBLIC_BASE_URL`) لطباعته كـ QR على الإيصال                                                                                                                                                                                              |
| GET       | `/pos/qr/trackers/by-order/:orderId`                         | نفس النتيجة                                                                                                                                                                                                                                                                                                  |
| POST      | `/pos/qr/trackers/by-order/:orderId/resend-ready`            | إعادة إرسال "جاهز" يدوياً (200) → `QR_ORDER_ALREADY_READY` 409                                                                                                                                                                                                                                               |
| GET (SSE) | `/pos/qr/stream?branch_id=&status=&mine=`                    | بث حي: حدث `type: "qr"` بالبيانات `{ requests, drafts, notifications }` عند كل تغيير (استطلاع داخلي كل ثانيتين)                                                                                                                                                                                              |

**SSE بتوكن:** المسار يحتاج ترويسة `Authorization: Bearer ...` — `EventSource` الأصلي لا يدعمها، فاستخدم مكتبة fetch-based SSE (مثل `@microsoft/fetch-event-source`) كما بـ `/pos/stream`. المعاملات نفس `ListRequestsQueryDto` (`branch_id` إجباري).
`convert` يحتاج أن يملك الويتر `pos.order.update` (و`pos.order.view_all` إن لم يكن هو المسؤول)؛ قفل التعديل 30 ث قد يرجع `ORDER_LOCKED`. أخطاء: `QR_DRAFT_NOT_FOUND`, `QR_DRAFT_NOT_PENDING` (409), `QR_NO_ORDER_ON_TABLE` (409), `QR_REQUEST_NOT_FOUND`, `QR_NOTIFICATION_NOT_FOUND`, `QR_TRACKER_NOT_FOUND`.

## 4) التقارير — `pos/qr/reports` (صلاحية `pos.qr.report`)

`GET /pos/qr/reports/summary` · `GET /pos/qr/reports/response-times` · `GET /pos/qr/reports/peak-hours`
المعاملات: `branch_id` (إجباري)، `from`, `to` (`YYYY-MM-DD`، الافتراضي آخر 30 يوم)، `tz` (IANA، الافتراضي `Asia/Amman`؛ غلط → 422 `QR_BAD_TIMEZONE`، مدى غلط `QR_BAD_RANGE`).
`summary`: الطلبات حسب النوع، عدد `call_waiter` مقابل الطلبات المباشرة/المساعَدة، متوسط زمن الاستجابة، نسبة الهجر، أداء كل ويتر، ساعات الذروة. (تُحتسب المسودات التي فيها بند واحد على الأقل.)

## 5) الربط مع الـ POS (حالة التوصيل)

الخطافات (hooks) تُستدعى من `PosQrNotifyService` وهي لا ترمي أخطاء. **المتحقَّق منه بالكود:** `QrModule` مضاف لـ `AppModule`، و`QrCoreModule` مستورد بـ `PosModule`، والخطافات موصولة في:

- إنشاء الطلب بطاولة ← `onTableOccupied`؛ نقل/دمج/تقسيم الطلب ← `onTableFreed('order_moved')` و`onTableOccupied`؛ تأكيد الطلب ← `onOrderConfirmed`؛ إلغاء الطلب ← `onTableFreed('cancelled')`.
- **غير موصولة (لم أجد استدعاءً لها):** تحرير الطاولة عند الدفع/إصدار الفاتورة (`'paid'`)، التحرير اليدوي للطاولة (`setStatus available` / `unmerge`)، إرسال المطبخ للتأكيد (`OrderKitchenService.send`)، و**`onOrderReady`** عند جاهزية الطلب من المطبخ. الأثر: شبكة الأمان تغلق الجلسات اليتيمة كل 5 دقائق، لكن **إشعار "جاهز" (push/SMS/تنبيه الويتر) والتتبع التلقائي لا يعملان تلقائياً** — استعمل `POST /pos/qr/trackers` و`resend-ready` يدوياً.

## 6) المهام الخلفية

كل 30 ث: تصعيد الطلبات المتأخرة. كل 5 دقائق: إغلاق جلسات طلبها غاب، إهمال المسودات الخاملة >3 ساعات، تحرير المسودات العالقة `converting` >5 دقائق، حذف أرقام الضيوف القديمة (24 ساعة بعد إغلاق المسودة)، تعطيل اشتراكات push للتتبع المنتهي.

## 7) رموز الأخطاء

`QR_SESSION_EXPIRED` 401 · `QR_TABLE_NOT_FOUND` 404 · `QR_TABLE_NOT_OCCUPIED` 409 · `QR_DISABLED` 403 · `QR_RATE_LIMITED` 429 · `QR_SUBTYPE_INVALID` 422 · `QR_REQUEST_NOT_FOUND` 404 · `QR_REQUEST_CLOSED` 409 · `QR_ASSIGNEE_INVALID` 422 · `QR_DRAFT_EMPTY|FULL|INVALID` 422 · `QR_TOO_MANY_PENDING` 422 · `QR_ITEM_NOT_FOUND` 404 · `QR_ITEM_NOT_YOURS` 403 · `QR_ITEM_OPEN_PRICE` 422 · `QR_PHONE_DISABLED` 403 · `QR_DRAFT_NOT_FOUND` 404 · `QR_DRAFT_NOT_PENDING` 409 · `QR_NO_ORDER_ON_TABLE` 409 · `QR_DIRECT_NOT_CONFIGURED` 422/409 · `QR_DIRECT_USER_INVALID` 422 · `QR_PAGER_DATES_INVALID` 422 · `QR_TOKEN_NOT_FOUND` 404 · `QR_WAITER_INVALID` 422 · `QR_TRACKER_NOT_FOUND` 404 · `QR_ORDER_ALREADY_READY` 409 · `QR_BAD_TIMEZONE|QR_BAD_RANGE` 422 · `QR_NOTIFICATION_NOT_FOUND` 404.
أكواد POS المعاد استعمالها: `POS_ITEM_NOT_SOLD`, `POS_ITEM_UNAVAILABLE`, `POS_ITEM_NO_PRICE`, `POS_MODIFIER_INVALID|DUPLICATE|COUNT`, `ORDER_LOCKED`, `PERMISSION_DENIED`, `SCOPE_OUT_OF_BOUNDS`, `CRM_INVALID_PHONE`.

## 8) الصلاحيات

`pos.qr.manage` (توكنات، إعدادات، ويترية الأقسام، إعادة تعيين) · `pos.qr.serve` (الويتر: طلبات، مسودات، إشعارات، تتبع، SSE) · `pos.qr.report`.
التوزيع (seed 063): المالك والمدير العام ومدير الفرع الثلاث؛ مشرف الوردية `serve` + `report`؛ الكاشير والويتر `serve`؛ المحاسبون وCFO والمدقق `report`.

## 9) المؤجل / غير مبني

- لم يُشغَّل build/lint/API test (حسب `NOTES.md`).
- مزود Web Push افتراضي معطل (`DisabledWebPushProvider`)؛ إرسال SMS/WhatsApp مجرد `LogNotificationProvider` يسجل سطراً مقنّعاً ولا يرسل فعلياً.
- خطافات POS غير الموصولة (القسم 5).
- لا كومبو ولا أصناف مفتوحة السعر من QR؛ الضيف لا يفتح طاولة؛ التحويل يحتاج طلباً مفتوحاً على الطاولة.
- تقسيم الفاتورة حسب الجهاز (split-by-device) مُحضَّر فقط (ربط `order_line_id`) بدون endpoint في الـ POS.
- محدد المعدل وكاش القائمة داخل العملية الواحدة (يكفي مطعماً بنسخة واحدة)؛ البث بالاستطلاع (ثانيتان للصالة، 3 ثوانٍ للتتبع) وليس push حقيقياً.
- الرسائل غير مترجمة عدا نص "جاهز"؛ التقارير تقطع الأيام والساعات بمنطقة زمنية واحدة.
