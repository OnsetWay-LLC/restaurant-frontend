# عقد الواجهة - الموجة 6 (EIV / PRM / LOY / CRM / SAL / POS)

المسار الأساسي `/api/v1`. كل التغييرات على المسارات الحالية **إضافية (additive)** ما لم يُذكر **BREAKING**. المبالغ نصوص بأربع خانات عشرية.
الترحيل: `20261104150000_commerce_wave`، البذور: `074_commerce_wave_permissions`. بعد التشغيل يجب إعادة تسجيل الدخول لتظهر الصلاحيات الجديدة.

## 1) الفوترة الإلكترونية (EIV)

### 1.1 سياسة إعادة المحاولة والاحتفاظ - BR-EIV-05 / BR-EIV-11
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/einvoicing/policy` | `ein.settings.view` |
| PUT | `/einvoicing/policy` | `ein.settings.configure` |

PUT body (كل الحقول اختيارية): `backoff_base_seconds` (5..3600)، `backoff_max_seconds` (5..86400 وأكبر أو يساوي الأساس)، `retention_years` (1..50)، `retention_by_country` مثل `{"SA":6,"EG":null}` (null يحذف الاستثناء).
الرد: `{backoff_base_seconds, backoff_max_seconds, retention_years, retention_by_country, updated_at, updated_by, srs_defaults}`. الافتراضي 30 ثانية تتضاعف حتى 1800 ثانية (30 دقيقة)، 5 سنوات احتفاظ.
**تغيير سلوك (BREAKING للعرض فقط):** كان التأخير 60 ثانية حتى 6 ساعات؛ أصبح 30 ثانية حتى 30 دقيقة. عدّاد «المحاولة التالية» يقرأ `next_attempt_at` كما هو.
أخطاء: 422 `EIN_POLICY_INVALID`.

### 1.2 كتالوج أسباب الرفض - FR-EIV-013
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/einvoicing/rejection-reasons?country_code=&category=&q=` | `ein.document.view` |
| GET | `/einvoicing/rejection-reasons/unmapped` | `ein.rejection_catalog.manage` |
| POST | `/einvoicing/rejection-reasons` | `ein.rejection_catalog.manage` |
| PATCH | `/einvoicing/rejection-reasons/:id` | `ein.rejection_catalog.manage` |

POST body: `country_code` (حرفان كبيران)، `error_code`، `category` من `data_error | credential_error | sequence_error | schema_error | duplicate | rate_limit | provider_outage | unknown`، `message_ar`، `suggested_action_ar`، واختياريًا `message_en`، `suggested_action_en`، `is_retryable`. PATCH: أي من هذه + `is_active`.
أخطاء: 409 `EIN_REASON_EXISTS`، 404 `EIN_REASON_NOT_FOUND`.
`GET /einvoicing/rejection-reasons/unmapped` يعيد `{items:[{country_code, error_code, documents, last_seen_at}]}` (رموز لم تُصنَّف بعد).

**حقل جديد في المستند (additive)** في `GET /einvoicing/documents` (لكل عنصر) و `GET /einvoicing/documents/:id`:
```json
"rejection": {
  "raw_code": "INVALID_SELLER_TIN", "raw_message": "...", "known": true,
  "category": "credential_error",
  "message_ar": "...", "message_en": "...",
  "suggested_action_ar": "...", "suggested_action_en": "...",
  "is_retryable": false, "reason_id": "uuid"
}
```
`rejection = null` إذا لا يوجد `last_error_code`. إذا `known=false` فالتصنيف `unknown` والنصوص null: اعرض `raw_code` و `raw_message` كاملين مع شارة «غير مصنَّف». لا تعرض الرمز الخام وحده عندما `known=true`. التصنيف يُحسب عند القراءة فيشمل المستندات القديمة تلقائيًا.

### 1.3 الأرشفة والتصدير - FR-EIV-018
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/einvoicing/archive?branch_id=&country_code=&from=&to=&limit=&offset=` | `ein.archive.view` |
| GET | `/einvoicing/archive/exports` | `ein.archive.view` |
| GET | `/einvoicing/archive/export?from=&to=&branch_id=&country_code=&format=csv\|json&include_payloads=true\|false` | `ein.archive.export` |
| POST | `/einvoicing/archive/actions/run` body `{limit?}` | `ein.archive.manage` |
| POST | `/einvoicing/documents/:id/actions/archive` | `ein.archive.manage` |

* تُؤرشف المستندات المعتمدة (`accepted`) تلقائيًا خلال دقيقة تقريبًا. عنصر الأرشيف: `document_id, branch_id, country_code, local_number, uuid, source_type, document_kind, status, currency_code, total_amount, authority_reference, accepted_at, archived_at, archived_by, retention_until, content_sha256, retention_elapsed`.
* `GET .../archive/export` يعيد ملفًا (تنزيل): CSV (فهرس) أو JSON؛ `include_payloads=true` (JSON فقط) يضيف `signed_xml` و `authority_response` و `qr_payload`. الرأس `X-Archive-Documents` = عدد المستندات. `from` و `to` إلزاميان (تاريخ اعتماد).
* كل تصدير يُسجَّل في سجل التدقيق (المستخدم، الفترة، الفرع، العدد) ويظهر في `archive/exports` (`details`).
* **لا يوجد حذف** لأي مستند أو أرشيف. `retention_elapsed` معلومة فقط.
أخطاء: 422 `EIN_ARCHIVE_NOT_ELIGIBLE` (المستند غير معتمد)، 422 `EIN_ARCHIVE_RANGE_INVALID` (from بعد to، أو أكثر من 20000 مستند: قسّم الفترة)، 403 `SCOPE_OUT_OF_BOUNDS`.

## 2) الهدايا المجانية - FR-PRM-010 (POS)
**تغيير سلوك على `GET /pos/orders/:id` (additive في الشكل):** قد يحتوي `lines` على سطر هدية أضافه النظام تلقائيًا: `unit_price:"0.0000"`، `price_source:"promotion_gift"`، `notes:"Free gift - <CODE>"`. ليس لها خصم؛ السعر صفر فعليًا.
* الواجهة: اعرض شارة «هدية» عندما `price_source = 'promotion_gift'`. السطر يظهر في تذكرة المطبخ ويخصم المخزون عند الإرسال كأي سطر.
* إن حذف الكاشير سطر الهدية يدويًا فلا تعود لنفس الطلب. تُضاف الهدية/تُحذف تلقائيًا عند تغيّر السلة طالما لم يُرسل السطر للمطبخ (بعد الإرسال تبقى).
* لا مسارات جديدة. الهدية تخضع لـ `/orders/:orderId/promotion-applications` (تطبيق pending يحمل `free_item_value`).
* المحاسبة (للمعلومة): عند إصدار الفاتورة تنتقل تكلفة المخزون من تكلفة المبيعات إلى مصروف الترويج (`promotion_expense`)، وتُضاف ضريبة الهدية حسب `free_item_tax_policy` (`zero_rated_gift` بدون ضريبة، `tax_on_cost`، `tax_on_full_price`). فاتورة العميل لا تتغير. الإلغاء/الإرجاع الكامل يعكس القيد.
* غير مدعوم بعد: اختيار الهدية من العميل (`customer_choice`) يبقى تلميحًا فقط.

## 3) نقاط الولاء مضاعفة من العروض - FR-PRM-011
لا مسارات جديدة. عند إصدار الفاتورة: النقاط = صافي المبيعات × معدل الكسب × مضاعف الشريحة × **مضاعف العرض** (الأعلى إن تعدد) + نقاط العرض الإضافية (فقط إن كسبت الفاتورة نقاطًا). `points_earned` في رد الفاتورة يعكس ذلك. `meta` في حركة النقاط يحمل `promo_multiplier, promo_bonus_points, promo_codes`. ليس هناك سقف يومي لنقاط العروض بعد.

## 4) حساسية العملاء (CRM -> POS / المطبخ) - FR-CRM-005
* `GET /pos/orders/:id` -> حقل جديد `allergy_warnings: [{value, severity}]` (الأخطر أولًا؛ فارغ إن لم يكن للطلب عميل).
* `GET /pos/kitchen/tickets` (وبث SSE) -> لكل عنصر `has_allergy_warning: boolean` و `allergy_warnings: [{value, severity}]`. اعرض لافتة حمراء على التذكرة وعلى شاشة الكاشير.
* القيم نص حر من ملف العميل؛ لا مطابقة تلقائية مع مكونات الصنف.

## 5) المبيعات (SAL)
### 5.1 كشف الحساب
* `GET /sales/customers/:id/statement/export?format=csv|xlsx` (الصلاحية `sal.statement.export`): additive، `xlsx` ملف Excel. `format=pdf` غير مدعوم (400) - مؤجّل.
* `POST /sales/customers/:id/statement/send` body: `email?` + `format?: 'csv'|'xlsx'` + `date_from?, date_to?, currency_code?`. **تغيير سلوك (BREAKING للعرض):** البريد يُرسل فعلًا عبر SMTP، والرد `{status, email, provider}` أصبح `provider:"smtp"`، و `status` هو `sent` أو `failed`. عند عدم تهيئة SMTP يكون `failed` (والخطأ في `sal_statement_sends.error`). اعرض رسالة فشل ولا تفترض النجاح.
### 5.2 التقريب في إشعارات الدائن
مبالغ إشعار الدائن الجزئي (الصافي، رسوم الخدمة، الضريبة) تُقرَّب إلى خانات عملة الفاتورة (الدينار الأردني 3، معظم العملات 2) بدل 4. الإشعار الذي يكمل الفاتورة يأخذ المتبقي فيكون المجموع مطابقًا للفاتورة تمامًا. مثال فاتورة 7.000: إشعار النصف = `3.5000` (كان 3.5001). لا تغيير في المسارات أو الأخطاء. الإشعارات القديمة لا تتغير.

## 6) مؤجّل / غير منفَّذ
PDF لكشف الحساب (يحتاج مكتبة وخط عربي)؛ نسخة الأرشيف إلى تخزين كائنات S3 وقفل الكتابة، وطلب تصدير غير متزامن ورابط تنزيل مؤقت؛ إشعار فريق المنتج بالرموز غير المصنفة (متوفر كقائمة فقط)؛ سقف يومي لنقاط العروض؛ `customer_choice` للهدايا؛ مطابقة الحساسية مع مكونات الأصناف.
