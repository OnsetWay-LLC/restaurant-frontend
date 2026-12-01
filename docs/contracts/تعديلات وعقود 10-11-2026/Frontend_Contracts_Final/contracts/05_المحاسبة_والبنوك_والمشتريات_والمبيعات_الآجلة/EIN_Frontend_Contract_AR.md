# عقد الفرونت — موديول الفوترة الإلكترونية EIN (الإصدار 1.0)

التاريخ: 2026-11-01 — يغطي كل مسارات `einvoicing` (الأردن JoFotara، السعودية ZATCA، مصر ETA، والدول الجاهزة بالواجهة فقط). كل المسارات تحت `/api/v1/einvoicing`، والـ Bearer مطلوب، والصلاحيات `scope: any` والوثائق تُفلتر حسب نطاق الفروع للمستخدم.

## 0) قواعد عامة

- **الدولة** = دولة الفرع (`branches.country_code`). الإعدادات لكل دولة (مش لكل فرع)، والرمز دائماً حرفين كبيرين (`JO`, `SA`, `EG` ...). رمز غير صحيح → 400 `EIN_COUNTRY_UNKNOWN`.
- **البيع لا ينتظر الفوترة الإلكترونية ولا يفشل بسببها.** الفاتورة تنصدر وتنطبع فوراً، والإرسال للسلطة بالخلفية (مهمة كل 30 ثانية). الـ QR يظهر مؤقتاً (placeholder) لين ترد السلطة (§8).
- **الأخطاء:** 400 للتحقق بشكل `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422/409/404 لقواعد العمل بشكل `{ code, message }` (وأحياناً `errors[]`).
- **المبالغ** نصوص (string) بخانات عشرية حسب العملة. التواريخ ISO.
- **الوثيقة المقبولة لا تتعدل.** التصحيح بإشعار دائن (refund في الـ POS أو credit note في المبيعات).
- **الأسرار** (مفاتيح، كلمات سر، شهادات) لا ترجع بأي استجابة أبداً. تُحفظ مشفرة، وتُعرض كـ `set` + `masked`.
- حالات الوثيقة: `draft | pending | submitted | accepted | rejected | failed | cancelled`.
  - `pending` بالانتظار (أو إعادة محاولة بعد خطأ شبكة)، `submitted` السلطة استلمتها وبانتظار الرد النهائي، `accepted` مقبولة، `rejected` السلطة رفضتها (لا إعادة تلقائية)، `failed` فشل بناء أو استنفدت المحاولات، `cancelled` ملغاة.
- أنواع المصدر `source_type`: `pos_invoice | pos_refund | sal_invoice | sal_credit_note | sal_invoice_void`. نوع الوثيقة `document_kind`: `invoice | credit_note`.

## 1) الصلاحيات

| الصلاحية | تفتح |
|---|---|
| `ein.settings.view` | قائمة الدول، قراءة الإعدادات (الأسرار مقنّعة) |
| `ein.settings.configure` | تعديل الإعدادات، اختبار الاتصال، إجراءات الربط السعودي |
| `ein.document.view` | قائمة الوثائق، التفاصيل، المحاولات، الـ QR |
| `ein.document.submit` | إرسال يدوي `submit-for`، `report-original` |
| `ein.document.retry` | `retry`، `resubmit`، `run-queue` |
| `ein.document.cancel` | `cancel` |
| `ein.report.view` | تقرير الملخص |

المنح الافتراضية: المالك/المدير العام/المدير المالي كل شي. مدير الفرع: document.view/submit/retry + report.view. المحاسب/محاسب المركز/المدقق: settings.view + document.view + report.view. الكاشير ما عنده شي من هذه، لكن يقرأ QR مبيعاته عبر `GET /qr` (§8) وحقل `einvoice` على الفاتورة.

## 2) الدول — `GET /countries` (`ein.settings.view`)

```json
{ "items": [{
  "country_code": "PT", "display_name": "Portugal (SAF-T / ATCUD)",
  "implemented": false, "status": "interface_ready",
  "integration_model": "certified_hardware_or_software",
  "required_from_restaurant": ["..."], "legal_dates": ["ATCUD + QR ... [SEC]"],
  "docs_urls": ["https://..."], "notes": ["..."],
  "enabled": false, "environment": null, "configured": false,
  "credential_fields": [FieldSpec], "config_fields": [FieldSpec]
}]}
```

- `status`: **`implemented`** (JO, SA, EG: تشتغل فعلياً) أو **`interface_ready`** (DE, ES, PT, IT, FR, TR, AE, CN: الواجهة جاهزة والحفظ مسموح، لكن ما تُفعّل ولا ترسل). القيمة القديمة `planned` ما عادت موجودة.
- `integration_model`: `direct_api` (المطعم يتصل مباشرة) | `accredited_intermediary` (لازم وسيط معتمد) | `certified_hardware_or_software` (جهاز/برنامج معتمد) | `no_open_api` (ما في API مفتوح).
- `required_from_restaurant`: شو لازم يجهّزه المالك خارج النظام (شهادة، عقد مع مزود ...). اعرضها كقائمة تحضير.
- `legal_dates`: كل سطر ينتهي بوسم المصدر: `[OFF]` رسمي، `[SEC]` ثانوي، `[MEM]` غير متحقق، `[CONFLICT]` المصادر تتعارض. اعرض الوسم للمستخدم ولا تخفيه (بعض التواريخ غير مؤكدة).
- `FieldSpec`: `{ key, label, location:'credentials'|'config', type:'string'|'secret'|'number'|'boolean'|'select', required, options?, default?, help? }`. **ارسم نموذج الإعدادات من هذه الحقول** بدل ما تثبّتها بالفرونت: `secret` حقل كلمة سر (لا تعرض قيمة قديمة)، `select` من `options`.
- القائمة مرتبة بالرمز، وتشمل الدول الـ11 كلها حتى لو ما أُعدّت.

## 3) الإعدادات

### 3.1 `GET /settings/:country_code` (`ein.settings.view`)
```json
{ "country_code":"EG", "display_name":"Egypt - ETA e-Invoice / e-Receipt", "implemented":true, "status":"implemented",
  "integration_model":"direct_api", "required_from_restaurant":[], "legal_dates":[], "docs_urls":[], "notes":[],
  "enabled":false, "environment":"sandbox", "config":{ "seller_rin":"100015840" },
  "credentials":[{ "key":"client_id", "set":true, "masked":"ab••••yz" }, { "key":"client_secret", "set":false, "masked":null }],
  "credential_fields":[...], "config_fields":[...], "enabled_at":null, "updated_at":null, "updated_by":null }
```
`credentials` يسرد **أسماء** الحقول مع `set` و`masked` فقط (القيمة الحقيقية لا ترجع).

### 3.2 `PUT /settings/:country_code` (`ein.settings.configure`)
```json
{ "enabled": true, "environment": "sandbox|production",
  "credentials": { "client_id": "...", "client_secret": "" },
  "config": { "seller_rin": "100015840", "pos_os_version": null } }
```
- كل الحقول اختيارية. `credentials`: المفتاح غير المرسل يبقى كما هو، **نص فارغ `""` يحذفه**. `config`: دمج سطحي، **`null` يحذف المفتاح**.
- مفتاح credential أو config غير معروف للدولة → 422 `EIN_SETTINGS_INVALID` (للدول `interface_ready` يُفحص الاثنان؛ للدول المفعّلة يُفحص الـ credential فقط).
- حفظ credentials يحتاج متغير البيئة `EIN_SECRET_KEY` بالسيرفر، وإلا 422 `EIN_SECRET_KEY_MISSING`.
- `enabled:true` يشغّل فحص الإعدادات: ناقص أو غلط → 422 `EIN_SETTINGS_INVALID` مع `errors:[{field, code, message}]` (اعرضها بجانب الحقول؛ `field` مثل `config.activity_code` أو `credentials.client_id`).
- البيع الذي قبل `enabled_at` لا يُرسل أبداً. التفعيل ما يرجع بالزمن.
- **الدول `interface_ready`:** تقدر تحفظ credentials وconfig مسبقاً (تُشفّر، و`enabled` يبقى `false`). أي محاولة `enabled:true` → 422 `EIN_COUNTRY_NOT_IMPLEMENTED` برسالة تسمّي التكامل الناقص، مثلاً "... cannot be enabled yet: the integration is missing (an AT-certified SAF-T / ATCUD module ...). Settings can be saved in advance." اعرض الرسالة كما هي.
- كل حفظ يُسجل بسجل التدقيق (أسماء المفاتيح فقط، بدون قيم).

### 3.3 `POST /settings/:country_code/actions/test-connection` (`ein.settings.configure`، يرد 200)
يرجع `{ ok, message, details }`. الإعدادات ناقصة → `ok:false` مع `details.errors`. الدولة `interface_ready` → 422 `EIN_COUNTRY_NOT_IMPLEMENTED`.
- الأردن: يجرب الوصول لـ JoFotara. مصر: يجلب توكن ويفحص شهادة التوقيع (RSA، مطابقة المفتاح، الصلاحية بالأيام `details`). السعودية: يتحقق أن المفتاح يطابق الشهادة.

### 3.4 الأردن JO (للعلم)
credentials: `client_id`, `secret_key`. config أساسية: `taxpayer_type`, `invoice_scope`, `activity_number`, `seller_tax_number?`, `seller_name?`, `buyer_required_threshold`. وضع الاختبار `mock:true` (+ `mock_reject`).

### 3.5 مصر EG
- **وضع المستند `config.document_mode`:** `auto` (الافتراضي: بيع POS لزبون عادي → إيصال إلكتروني e-Receipt؛ مشتري له رقم تسجيل ضريبي أو أي فاتورة مبيعات SAL → فاتورة إلكترونية e-Invoice) | `receipt` | `invoice`. إشعار الدائن يتبع نوع الأصل.
- **حقول إجبارية للتفعيل (حقيقي):** `seller_rin` (رقم التسجيل الضريبي)، `activity_code`، عنوان المُصدِر `issuer_governate / issuer_region_city / issuer_street / issuer_building_number`، `default_item_code` (كود صنف EGS/GS1 مسجل عند ETA، واحد لكل الأصناف حالياً)، `pos_serial` للإيصالات؛ credentials: `client_id`, `client_secret` (+ `pos_client_id`, `pos_client_secret`, `pos_preshared_key` للإيصالات)؛ والتوقيع (التالي).
- **التوقيع `config.signer_mode`:** الفاتورة والإيصال يُوقّعان بشهادة الختم الإلكتروني (eSeal) للمنشأة. `pem` (مفتاح وشهادة PEM بالـ credentials `signer_private_key_pem` / `signer_certificate_pem` / `signer_key_passphrase`)، أو **`external`** (موصى به للـ USB token/HSM: `signer_url` + credential `signer_api_key`، خدمة توقيع عند المالك تستلم النص القانوني وترجع `signature_base64`)، أو `none` (فقط للإيصالات مع `sign_receipts:false`). واجهة الإعدادات: اعرض شرحاً أن مفتاح الـ token لا يغادر جهاز المالك بوضع `external`.
- وضع الاختبار `mock:true` (+ `mock_reject:true` رفض جاهز): لا اتصال ولا شهادة ولا credentials؛ النظام يتحقق من التوقيع والـ UUID فعلاً. للتجربة فقط، اعرض شارة "وضع تجريبي" عند `config.mock === true`.
- `on_behalf_of_rin` لوضع الوسيط (ترويسة onbehalfof).

### 3.6 السعودية SA — إجراءات الربط (الصلاحية `ein.settings.configure`، كلها `POST`، تردّ 200)
المسار تحت `/settings/SA/actions`، بالترتيب:

| # | المسار | الجسم | يعمل |
|---|---|---|---|
| 1 | `/generate-csr` | `{ force?: boolean }` | ينشئ مفتاح الجهاز (مشفر) وطلب الشهادة CSR. يرجع `{ csr_pem, csr_base64, egs_serial, common_name, curve, template_name, private_key_stored, next_step }`. مفتاح موجود بدون `force` → `SA_KEY_EXISTS`؛ `force:true` يستبدله ويلغي الشهادات القديمة (اعرض تأكيداً) |
| 2 | `/compliance-csid` | `{ otp }` — 6 أرقام بالضبط | يرسل الـ CSR مع الـ OTP (من بوابة فاتورة، صالح نحو ساعة). يرجع `{ request_id, disposition_message, certificate_subject, certificate_valid_to, next_step }` |
| 3 | `/run-compliance-checks` | — | يرسل عينات موقعة؛ يرجع `{ passed, at, invoice_type_mask, results:[{label, http_status, outcome, messages[]}] }` |
| 4 | `/production-csid` | — | يبدّل الشهادة التجريبية بالإنتاجية (يتطلب نجاح الفحوص، وإلا `SA_COMPLIANCE_NOT_PASSED`) |

ثم `PUT settings/SA {enabled:true}`. اعرض الخطوات كمعالج (wizard) يتقدم حسب `next_step`. لا استجابة فيها مفتاح أو سر. أخطاء الربط: `SA_KEY_EXISTS`, `SA_CSR_MISSING`, `SA_CSID_MISSING`, `SA_COMPLIANCE_NOT_PASSED`, `SA_ONBOARDING_REJECTED` (رفض السلطة، الرسالة منها)، `SA_ONBOARDING_INCOMPLETE`, `SA_AUTHORITY_UNAVAILABLE` (502، السلطة لا تردّ). حقول الإعداد السعودية كثيرة (البائع، العنوان، `invoice_type_mask`، `zatca_stage` ...): خذها من `config_fields`.

## 4) الوثائق

### 4.1 `GET /documents` (`ein.document.view`)
فلاتر اختيارية: `status`, `country_code`, `branch_id`, `source_type`, `source_id`, `document_kind`, `local_number` (بحث جزئي)، `from`, `to` (`YYYY-MM-DD` على تاريخ الإنشاء)، `limit` (حتى 200، افتراضي 50)، `offset`. يرد `{ items:[Document], total, limit, offset }` مرتبة الأحدث أولاً.

حقول `Document`: `id, source_type, source_id, branch_id, country_code, document_kind, local_number, uuid, icv, status, submission_attempts, auto_attempts, next_attempt_at, last_error_code, last_error_message, authority_reference, qr_payload, qr_is_final, currency_code, net_amount, tax_amount, total_amount, ref_document_id` (إشعار الدائن → وثيقة الأصل)، `document_hash, deadline_at` (السعودية: موعد الإبلاغ، 24 ساعة؛ مصر: إيصال 24 ساعة)، `submitted_at, accepted_at, created_at, updated_at`.

`authority_reference`: الأردن/السعودية معرّف السلطة؛ **مصر**: فاتورة = UUID من ETA (26 حرف)، إيصال = `<uuid 64 hex>:<submissionUUID>`.

### 4.2 `GET /documents/:id`
نفس الحقول + `request_payload` (النص المرسل: XML أو JSON) + `response_payload` (رد السلطة؛ الفشل بالبناء: `validation.errors`) + `attempts[]`. استخدمه لشاشة التفاصيل والدعم. لا تعرض `request_payload` للكاشير.

### 4.3 `GET /documents/:id/attempts` → `{ items:[Attempt] }`
`Attempt`: `id, document_id, attempt_no, started_at, finished_at, outcome` (`accepted|rejected|pending|transient_error`)، `http_status, error_code, error_message, response_excerpt`. الأحدث أولاً. رسائل السلطة (أكواد التحقق) تظهر في `error_message`/`response_excerpt`.

### 4.4 `GET /documents/:id/qr`
فقط للمقبولة: `{ document_id, local_number, uuid, status, authority_reference, qr_payload }` — `qr_payload` هو **النص** الذي يتحول لـ QR على الفاتورة (مش صورة). غير مقبولة أو بلا QR → 404 `EIN_QR_NOT_AVAILABLE` (مع `status`).

### 4.5 إجراءات الوثيقة (كلها `POST`، ترد 200 بالوثيقة بصيغة `Document`)
| المسار | الصلاحية | الجسم | شو يعمل |
|---|---|---|---|
| `/documents/:id/actions/retry` | `ein.document.retry` | — | يعيد إرسال **نفس** الحمولة المخزنة (pending/failed/draft)، وإن كانت `submitted` يسأل السلطة عن الحالة. يصفّر عدّاد المحاولات |
| `/documents/:id/actions/resubmit` | `ein.document.retry` | — | يعيد بناء الوثيقة من البيع ثم يرسل (failed/rejected/pending/draft)، للإصلاح بعد تصحيح بيانات (مثلاً بيانات المشتري). السعودية ومصر تُصدران هوية جديدة (uuid وتسلسل جديدان) |
| `/documents/:id/actions/cancel` | `ein.document.cancel` | `{ reason }` 3–500 حرف | يلغي وثيقة **غير مقبولة**. `submitted` يطلب الإلغاء من السلطة إن دعمته (مصر للفواتير فقط)، غير ذلك يلغي محلياً. مقبولة → 409 `EIN_DOCUMENT_ACCEPTED_IMMUTABLE` (أصدر إشعار دائن). إلغاء فاتورة يلغي إشعارات دائنها غير المقبولة |
| `/documents/:id/actions/report-original` | `ein.document.submit` | — | لإشعار دائن فشل بـ `EIN_ORIGINAL_NOT_FOUND` (الفاتورة الأصلية صدرت قبل تفعيل الدولة): يضع **الأصل** بالطابور (إبلاغ متأخر) ويرجع إشعار الدائن للانتظار حتى يُقبل الأصل. غير إشعار دائن → 409 `EIN_NOT_A_CREDIT_NOTE` |
| `/documents/actions/submit-for` | `ein.document.submit` | `{ source_type, source_id }` | ينشئ ويرسل وثيقة لبيع معيّن يدوياً (مثلاً بيع فاته الطابور). مكرر → 409 `EIN_DOCUMENT_EXISTS` مع `document_id`. بيع غير جاهز → 422 `EIN_SOURCE_NOT_READY`، غير موجود → 404 `EIN_SOURCE_NOT_FOUND` |
| `/documents/actions/run-queue` | `ein.document.retry` | — | يشغّل دورة المهمة الآن: `{ processed, polled, swept }` (للمدير عند الاستعجال) |

اقتراح أزرار: `rejected`/`failed` → "إعادة بناء وإرسال" (resubmit) أو "إعادة المحاولة" (retry)؛ `pending` بعد أخطاء شبكة → retry؛ `pending` مع `EIN_ORIGINAL_NOT_ACCEPTED` → لا زر (ينتظر الأصل). انتبه: `rejected` لا يُعاد تلقائياً أبداً.

### 4.6 إشعارات الدائن
كل استرجاع POS وكل إشعار دائن SAL وثيقة مستقلة (uuid وتسلسل خاص)، تشير للفاتورة الأصلية، وتنتظر `pending` (`EIN_ORIGINAL_NOT_ACCEPTED` يُعاد فحصه كل 5 دقائق؛ `EIN_ORIGINAL_FAILED` كل ساعة) حتى يُقبل الأصل. مجموع الإشعارات لا يتجاوز الأصل (+0.05) وإلا `failed EIN_CREDIT_EXCEEDS_ORIGINAL`. إلغاء فاتورة SAL (void) بعد القبول ينتج إشعار دائن كامل `sal_invoice_void` برقم `<رقم الفاتورة>-V`.

## 5) التقرير — `GET /reports/summary` (`ein.report.view`)
فلاتر: `branch_id`, `from`, `to`. يرد:
```json
{ "by_country_status":[{ "country_code":"EG","status":"accepted","count":12,"total_amount":"1530.500" }],
  "by_status":{ "accepted":12, "pending":2, "rejected":1 },
  "by_source_type":[{ "source_type":"pos_invoice","status":"accepted","count":10 }],
  "oldest_pending_at":"2026-11-01T09:00:00.000Z", "needs_attention":1,
  "past_deadline":0, "near_deadline":1 }
```
`needs_attention` = rejected + failed (اعرضه كشارة تنبيه على الشاشة الرئيسية). `past_deadline`/`near_deadline` (أقل من 4 ساعات) لوثائق لها موعد (السعودية، وإيصالات مصر) ولم تُقبل بعد.

## 6) حقل `einvoice` على الفواتير والاسترجاعات
يظهر في: POS `GET pos/orders/:id/invoice`، `GET pos/invoices/:id`، رد إعادة الطباعة، `GET pos/refunds/:id` ورد إنشاء الاسترجاع؛ المبيعات `GET sales/invoices/:id` و`GET sales/credit-notes/:id`:
```json
"einvoice": { "enabled": true, "status": "pending", "is_placeholder": true,
              "qr_payload": "PENDING-EINV|EG|INV-0001|7b1c...", "authority_reference": null }
```
- `enabled:false` (الدولة غير مفعّلة، أو بيع قبل التفعيل): **لا تطبع QR**.
- `enabled:true`: اطبع `qr_payload` كـ QR دائماً (مؤقتاً أو نهائياً).
- في فواتير/إشعارات SAL تظهر حالة الوثيقة أيضاً بحقل `e_invoice_status` (`queued → accepted/rejected/failed/cancelled`) و`e_invoice_id` = مرجع السلطة.

## 7) سلوك الـ QR المؤقت (Placeholder)
- النص المؤقت: `PENDING-EINV|<country>|<رقم الفاتورة>|<uuid الوثيقة أو معرّف البيع>` (محدد، وواضح أنه ليس QR قانونياً). `is_placeholder:true` لكل الحالات ما عدا `accepted` وما عدا QR أصدره المحوّل نهائياً قبل الإرسال.
- **QR نهائي فوراً** (بدون انتظار): السعودية للفاتورة المبسطة، ومصر لإيصال e-Receipt (رابط ETA يتكوّن محلياً).
- **QR بعد القبول:** الأردن، فاتورة مصر الإلكترونية (رابط مشاركة ETA بعد القبول). سلطة قبلت بدون QR → `qr_payload:""` و`is_placeholder:false` (لا تطبع شيئاً، ولا QR وهمي على فاتورة مقبولة).
- `rejected`/`failed`: يبقى المؤقت، ونبّه المدير (§5).
- على إيصال الطابعة: اطبع QR + سطر ظاهر "E-INVOICE PENDING - not a valid tax QR" طالما `is_placeholder`. لما يصير نهائياً اعرض/نفّذ إعادة طباعة (`POST pos/invoices/:id/reprints`، ختم "COPY n" يبقى).

### `GET /qr?source_type=&source_id=`
صلاحية: `ein.document.view` **أو** صلاحية عرض الفاتورة بوحدتها (`pos.invoice.view` لـ pos_*، `sal.invoice.view`/`sal.credit_note.view` لـ sal_*) على فرع البيع. لا يرمي خطأ بسبب الدولة:
```json
{ "enabled": true, "is_placeholder": true, "qr_payload": "PENDING-EINV|...", "status": "pending",
  "document_id": null, "authority_reference": null, "country_code": "EG" }
```
بيع غير موجود → 404 `EIN_SOURCE_NOT_FOUND`، بدون صلاحية → 403 `PERMISSION_DENIED`.

### `GET /qr/stream` (SSE)
نفس الاستعلام والصلاحية. يرسل الحالة الحالية فوراً، ثم حدث `einvoice_qr` عند كل تغيّر (فحص كل 2 ثانية)، ويُغلق لما يصير الـ QR نهائياً أو الدولة غير مفعّلة أو بعد 10 دقائق. كل رسالة: `{ "type":"einvoice_qr", "data": <نفس شكل GET /qr> }`. التوكن يمر بترويسة `Authorization` (استخدم مكتبة SSE تدعم الترويسات مثل `pos/stream/floor`، لا `EventSource` العادي). عند الإغلاق بدون نهائي: ارجع للـ polling كل 5–10 ثوان نحو دقيقتين.

## 8) أكواد الأخطاء

على الاستجابة (HTTP): `EIN_COUNTRY_UNKNOWN` (404/400)، `EIN_COUNTRY_NOT_IMPLEMENTED` (422، يشمل التفعيل واختبار الاتصال لدولة `interface_ready`، والرسالة تسمّي التكامل الناقص)، `EIN_NOT_ENABLED` (422)، `EIN_SETTINGS_INVALID` (422، `errors[]`)، `EIN_SECRET_KEY_MISSING` (422)، `EIN_DOCUMENT_NOT_FOUND` (404)، `EIN_SOURCE_NOT_FOUND` (404)، `EIN_SOURCE_NOT_READY` (422)، `EIN_DOCUMENT_EXISTS` (409)، `EIN_DOCUMENT_ACCEPTED_IMMUTABLE` (409)، `EIN_DOCUMENT_STATE_INVALID` (409)، `EIN_CANCEL_NOT_SUPPORTED` (422، رسالة السلطة إن رفضت)، `EIN_QR_NOT_AVAILABLE` (404)، `EIN_NOT_A_CREDIT_NOTE` (409)، `PERMISSION_DENIED` (403).

على الوثيقة (`last_error_code`، اعرضها بالتفاصيل): `EIN_VALIDATION_FAILED` (الأخطاء بـ `response_payload.validation.errors[]` — صحّح البيانات ثم resubmit)، `EIN_ORIGINAL_NOT_FOUND`, `EIN_ORIGINAL_NOT_ACCEPTED`, `EIN_ORIGINAL_NOT_QUEUED`, `EIN_ORIGINAL_FAILED`, `EIN_CREDIT_EXCEEDS_ORIGINAL`, `EIN_MAX_ATTEMPTS_REACHED`, `EIN_NETWORK_ERROR`, `EIN_AUTH_FAILED`, `EIN_AUTHORITY_UNAVAILABLE`, `EIN_REJECTED`, `EIN_QR_MISSING` (تحذير)، `EIN_CANCELLED`, `EIN_INTERNAL_ERROR` + أكواد السلطة نفسها.

أكواد التحقق **لمصر** (داخل `EIN_VALIDATION_FAILED`): `EG_SELLER_RIN`, `EG_SELLER_NAME`, `EG_CONFIG_MISSING`, `EG_CURRENCY` (العملة غير الجنيه)، `EG_DATE`, `EG_NO_LINES`, `EG_LINE_*`, `EG_TAX_RATE`, `EG_SPECIAL_TAX` (ضريبة خاصة غير مدعومة)، `EG_REFERENCE_UUID` (الأصل بلا UUID من ETA)، `EG_REFERENCE_KIND`, `EG_CREDIT_REASON`, `EG_POS_SERIAL`, `EG_RECEIVER_ID/NAME/ADDRESS`, `EG_BUYER_REQUIRED` (إجمالي 150000 جنيه فأكثر يحتاج هوية واسم المشتري). أكواد الإرسال: `EG_SIGNER_MISSING`, `EG_SIGNER_UNAVAILABLE` (خدمة التوقيع غير متاحة: تبقى الوثيقة `pending` وتُعاد)، `EG_DUPLICATE_SUBMISSION`. للأردن `JO_*`، وللسعودية `SA_*`.

## 9) سلوك مهم للواجهة
- التفعيل ثم أول بيع: الوثيقة تظهر خلال دقائق بالأكثر (المهمة كل 30 ثانية + كنس كل 10 دقائق للمبيعات الفائتة).
- `pending` + `next_attempt_at` = إعادة محاولة تلقائية قادمة (تأخير يتضاعف 60 ث ... حتى 6 ساعات، وحد أقصى 8 محاولات افتراضياً ثم `failed`).
- مصر: `submitted` طبيعية دقائق (ETA تستلم ثم تتحقق)، ثم `accepted`/`rejected` بالاستعلام التلقائي.
- بعد تغيير بيانات الإعدادات لا تُعاد بناء الوثائق القديمة تلقائياً: استخدم `resubmit`.

## 10) غير مبني بعد (لا تبني واجهة له)
- **تفعيل أو إرسال** لـ DE, ES, PT, IT, FR, TR, AE, CN (الحفظ فقط، والتفعيل 422). لا مزود وسيط معتمد مربوط بعد (فرنسا PA، إيطاليا SDI، تركيا وسيط، الإمارات Peppol ASP، الصين Leqi).
- ألمانيا: لا TSE ولا XRechnung. البرتغال: لا ATCUD/SAF-T. إسبانيا: لا Verifactu. إيطاليا: لا جهاز RT.
- مصر: لا ربط أصناف بأكواد EGS/GS1 لكل صنف (كود عام واحد)، لا إشعار مدين من المسارات (فقط إشعار الدائن)، لا طلب تقديم متأخر لإيصال تجاوز 24 ساعة، لا إلغاء لفاتورة مقبولة (يُصحَّح بإشعار دائن)، لا عملات غير الجنيه.
- السعودية: وحدة EGS واحدة للدولة (مش لكل فرع)، لا تجديد شهادة الإنتاج.
- لا مسارات حذف أو تعديل لوثيقة، ولا شاشة لعرض الـ XML/JSON منسّقاً (النص الخام فقط).
- مصر على ETA الحقيقي وSA الحقيقي غير مجرّبة بعد (جُرّب الوضع التجريبي mock فقط)؛ أول ربط حي يحتاج الشهادات من المالك.
