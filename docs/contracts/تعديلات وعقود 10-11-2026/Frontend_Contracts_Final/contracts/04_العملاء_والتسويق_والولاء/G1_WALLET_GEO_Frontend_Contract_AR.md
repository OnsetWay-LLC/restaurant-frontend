# عقد الواجهة - G1_WALLET_GEO (المحفظة الرقمية والتسويق الجغرافي)

الأساس: `/api/v1`. الأخطاء بصيغة `{code, message}` وأحياناً `errors[]` بحقول `message_en` و`message_ar`.
الحالة: لم يُبنَ المشروع ولم يُختبر مع أجهزة أو خدمات حقيقية (انظر NOTES.md قسم 10.8).

## 1. تغييرات على واجهات قائمة
| الواجهة | النوع | التفصيل |
|---|---|---|
| `PUT /marketing/geo/wallet/apple` و `/google` | **BREAKING** لمدخلات خاطئة | تتحقق الآن من PEM والمفتاح والشهادة والتطابق وانتهاء الصلاحية. الرفض 422 `GEO_WALLET_CONFIG_INVALID` مع `errors[]` (code, field, message_en, message_ar). الأكواد: GEO_PEM_INVALID, GEO_KEY_PASSPHRASE, GEO_KEY_CERT_MISMATCH, GEO_CERT_EXPIRED, GEO_PASS_TYPE_MISMATCH, GEO_TEAM_ID_MISMATCH, GEO_APPLE_PASS_TYPE_FORMAT, GEO_APPLE_TEAM_ID_FORMAT, GEO_GOOGLE_ISSUER_FORMAT, GEO_GOOGLE_SA_FORMAT, GEO_GOOGLE_KEY_TYPE |
| `GET /marketing/geo/wallet` | إضافي | حقول `secrets` (`{set, hint}` لكل سر، لا تُعاد القيمة أبداً) و`certificate` و`wwdr`. أرسل السر فقط عند تغييره؛ الفارغ/المقنّع يبقي المخزّن |
| `PATCH /marketing/geo/offers/:id` و `POST .../activate` | إضافي | الرد = العرض + `pass_sync` (`{apple_marked_for_update, google}` أو null) |
| `GET /public/geo/branches/:code` وصفحة QR | إضافي | `capabilities`: `wallet.apple`, `wallet.google` (real / mock / null) و`otp_deliverable` |
| `PATCH /marketing/geo/settings` | سلوك | تغيير pass_org_name / pass_description / pass_brand_color / pass_text_color يحدّث البطاقات الصادرة |
| `POST /marketing/geo/providers/test` | سلوك | يُسجَّل الآن في `GET /marketing/geo/test-sends` |
| حذف مشترك (erase) | سلوك | لم تعد صفوف البطاقات تُحذف، بل تُلغى (`voided`, السبب `erased`) |

## 2. صور البطاقة (صلاحية view للقراءة، manage للتعديل)
- `GET /marketing/geo/wallet/assets` -> قائمة logo / icon / strip (url, width, height, bytes).
- `PUT /marketing/geo/wallet/assets/:kind` (multipart، الحقل `file`، PNG فقط، حتى 1 ميغابايت). الأنواع: logo, icon, strip. الأحجام الموصى بها: icon 87x87، logo 320x100، strip 750x288. السيرفر لا يغيّر الحجم.
- `DELETE /marketing/geo/wallet/assets/:kind`.
- الأخطاء: GEO_ASSET_KIND_INVALID (400), GEO_ASSET_REQUIRED, GEO_ASSET_NOT_PNG, GEO_ASSET_SIZE_INVALID, IMAGE_TOO_LARGE (422، `max_bytes`), GEO_ASSET_NOT_FOUND (404).
- صور Google تتطلب `public_base_url` بروتوكول https.

## 3. فحص الجاهزية
- `GET /marketing/geo/wallet/readiness?live=true|false` (marketing.geo.manage) -> `{apple, google}`؛ لكل منهما `{enabled, ready, items:[{key,status,blocking,message_en,message_ar,detail}]}`. الحالات: pass / warn / fail / skip / info. `live=true` يجري اتصالاً فعلياً بـ Google.
- `GET /marketing/geo/readiness` (marketing.geo.view) -> مجموعات (feature, environment, messaging, wallet, flow)، `ready`، `level` (ready / ready_with_warnings / not_ready)، أعلام `ready_for_subscription / ready_for_wallet_passes / ready_for_paid_messages`، `next_steps`، و`explanation` (ar/en).

## 4. إدارة البطاقات (صلاحية جديدة `marketing.geo.passes`)
- `GET /marketing/geo/passes?platform=&status=&offer_id=&page=&limit=`
- `POST /marketing/geo/passes/:id/void` ، `POST /marketing/geo/passes/:id/reactivate`
- `POST /marketing/geo/passes/void` body `{offer_id?, subscriber_id?, platform?}` (واحد على الأقل وإلا 422 GEO_VOID_FILTER_REQUIRED)
- `POST /marketing/geo/passes/refresh?wait=true|false`
- حقول البطاقة: status (active / voided), void_reason (admin, offer_inactive, consent_withdrawn, erased, branch_inactive), google_sync_status (ok / skipped / failed / null), google_sync_error.
- الأخطاء: GEO_PASS_NOT_FOUND 404, GEO_PASS_CANNOT_REACTIVATE 409, GEO_OFFER_INACTIVE 409.

## 5. إعدادات الرسائل SMS وواتساب (صلاحية marketing.provider.manage)
- `GET /marketing/geo/messaging` -> ثلاثة مزودين (twilio_sms, twilio_whatsapp, meta_whatsapp): status (not_configured / incomplete / ready / active)، أسرار مقنّعة، `missing[]`، روابط webhook.
- `PUT /marketing/geo/messaging/:providerCode` body: الحقول + `activate?`. 422 GEO_MESSAGING_INVALID (`errors[]`) أو GEO_MESSAGING_INCOMPLETE (`missing[]`).
- `POST .../:providerCode/deactivate`
- `POST .../:providerCode/test` body `{to, text?}` -> نتيجة الإرسال؛ الحد 5 بالدقيقة.
- `GET /marketing/geo/test-sends` سجل الاختبارات (الرقم مقنّع).
- أخطاء: GEO_PROVIDER_UNKNOWN, GEO_PROVIDER_NOT_CONFIGURED (404).

## 6. تدفق صفحة QR للزبون (بدون JWT، برمز جلسة الطاولة)
`GET /public/qr/s/:session/geo` -> `POST .../geo/phone/request` -> `POST .../geo/phone/verify` -> `POST .../geo/subscribe` (يعيد `downloads`) -> `GET .../geo/wallet-links?offer_id=` (ترويسة `Authorization: Bearer geo_...`). البريد الإلكتروني: موافقة مسجلة فقط، لا يوجد إرسال بريد ولا تحقق.

## 7. خدمة Apple (لا تستدعيها الواجهة؛ للمرجع)
`/public/geo/pkws/v1/...` تستخدمها أجهزة iPhone فقط (تسجيل، قائمة التحديثات، آخر نسخة، سجل). التحديث بالسحب (pull) وليس بدفع APNs: يتحدث النص عند فتح البطاقة أو سحب الشاشة. يلزم https.

## 8. ملاحظة للمستخدم النهائي
ظهور البطاقة على شاشة القفل قرب المطعم قرار الهاتف نفسه؛ السيرفر لا يعرف الموقع. الإشعار الجغرافي من السيرفر ممكن فقط عبر تطبيق/PWA بإذن الموقع.

## 9. مؤجل / غير موجود
دفع APNs، تغيير حجم الصور، إدارة قوالب Twilio/Meta، إرسال بريد إلكتروني، استعادة البطاقات الملغاة بعد إعادة الموافقة، بطاقات صدرت قبل الترحيل لا تتحدث.
