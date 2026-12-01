# عقد الفرونت: التسويق الجغرافي (N2_GEO_MKT) — موافقة عند مسح الـQR، بطاقة المحفظة، نبضة الموقع، رسائل SMS/WhatsApp، الإيقاف

**التاريخ:** 2026-11-09 · **كله additive:** ما انغيّر ولا انحذف أي مسار أو حقل أو كود خطأ موجود (مسارات `/marketing/*` و`/public/unsubscribe/*` و`/public/qr/s/:session/*` شغالة متل ما هي). مسارات جديدة فقط + جداول جديدة بادئتها `mkt_geo_`.
**تنبيه:** الكود انكتب بدون build ولا تشغيل على قاعدة حيّة ولا حساب حقيقي عند Twilio/Meta/Apple/Google؛ سجّلوا أي اختلاف عند أول تجربة (الخطة: `briefs/N2_GEO_MKT_TESTPLAN.md`).
البادئة لكل المسارات: `/api/v1`. الأخطاء: `{ "statusCode", "code", "message", ...حقول إضافية }`.

---

## 0. لازم الكل يعرف: شو بيشتغل وشو لأ
- **السيرفر ما بيقدر يعرف وين التلفون لحاله.** رقم التلفون ما بيعطي موقع. فمستحيل نرسل SMS "لأنه الزبون قريب" بدون أن جهاز الزبون هو اللي يبلّغ.
- الطرق الحقيقية (كلها مبنية):
  1. **بطاقة المحفظة (Apple Wallet / Google Wallet):** الزبون بينزّلها بعد موافقته؛ البطاقة فيها إحداثيات الفرع ونصف قطر، والتلفون نفسه بيطلعها على شاشة القفل لما يقترب. المطعم ما بيعرف موقع الزبون أبداً. مسافة الظهور بيحددها iOS/Google (غالباً بضع مئات أمتار، مش مضمونة).
  2. **نبضة الموقع من PWA/تطبيق:** التطبيق (بعد إذن الموقع والموافقة) بيرسل موقعه لـ`POST /public/geo/ping`؛ السيرفر بيرد بالعرض (والتطبيق بيعرضه) أو بيرسل WhatsApp/SMS إذا التطبيق ما بيعرضه بنفسه. الموقع المرسل مش موثّق (ممكن يتزوّر) فالسقف اليومي والـcooldown هم الحماية.
  3. **الحملات العادية (موجودة):** صار إلها مرسلين حقيقيين (Twilio, Meta) — مش مبنية على الموقع.
- كل شي **مطفّى افتراضياً**: `enabled=false`، كل فرع بدون سياج (fence) حتى يفعّله المدير، كل عرض غير مفعّل، ومزوّد الرسائل الافتراضي `log` (ما بيرسل شي حقيقي).

## 1. الصلاحيات (seed 085) — للموظفين فقط
| الكود | OWNER | GM | BRANCH_MANAGER | SHIFT_SUPERVISOR | محاسبين/CFO/AUDITOR |
|---|---|---|---|---|---|
| `marketing.geo.view` (إعدادات، أسوار، عروض، نصوص، تقارير) | نعم | نعم | نعم | نعم | نعم |
| `marketing.geo.manage` (تعديل كل ما سبق + المحفظة) | نعم | نعم | - | - | - |
| `marketing.geo.subscribers` (المشتركين: عرض/سحب موافقة/حذف) | نعم | نعم | نعم | - | - |
| `marketing.provider.manage` (موجودة أصلاً: مزودو الرسائل واختبار الإرسال) | نعم | - | - | - | - |

مسارات `/public/...` ما بدها JWT. جهاز المشترك بيعرّف حاله بـ`Authorization: Bearer geo_...` (توكن معتم بيرجع مرة وحدة عند الاشتراك؛ **خزّنوه بـlocalStorage/IndexedDB**؛ ما استخدمنا هيدر مخصص لأن الـCORS بيسمح فقط بـAuthorization/Content-Type).

## 2. تدفق صفحة الـQR (الشاشة اللي بيشوفها الزبون بعد المسح)
1. بعد `GET /public/qr/t/<tableQrToken>/session` (موجود) عندك `sessionToken`.
2. استدعي `GET /public/qr/s/:sessionToken/geo?locale=ar` (مع `Authorization: Bearer geo_...` إذا الجهاز مشترك من قبل):
```json
{ "enabled": true,
  "branch": { "code": "AMM1", "name": "...", "latitude": 31.9539, "longitude": 35.9106, "radius_m": 300, "phone": "...", "address": "...", "website": "..." },
  "offer": { "id": "...", "code": "WELCOME10", "title": "خصم 10%", "body": "...", "coupon_code": "WELCOME10", "link_url": null, "valid_to": null },
  "consent_texts": [ { "purpose": "marketing_sms", "version": 2, "text_ar": "...", "text_en": "..." } ],
  "phone_verification_required": true,
  "vcard_url": "/api/v1/public/geo/branches/AMM1/contact.vcf",
  "subscription": null }
```
   - إذا `404 GEO_BRANCH_NOT_FOUND` أو `enabled:false`: **لا تعرض البطاقة** (الفرع ما فعّل الميزة).
   - `offer` ممكن يكون `null` (ما في عرض ساري حالياً): بتضل تقدر تعرض "احفظ بطاقة المطعم".
3. اعرض بطاقة "احصل على عروضنا" فيها **خانات اختيار منفصلة وغير معبأة مسبقاً** (ممنوع تعبئتها تلقائياً): كل `purpose` بنصه الحرفي من `consent_texts` (حسب لغة الزبون) — `marketing_sms`، `marketing_whatsapp`، `location_offers`، `wallet_pass`، (`marketing_email`، `marketing_push` إذا بدكم)، و`data_processing` (مطلوبة إذا الزبون جديد).
4. إذا اختار SMS/WhatsApp: حقل رقم + زر "أرسل الرمز": `POST /public/geo/phone/request` ثم `POST /public/geo/phone/verify` → `proof`.
5. `POST /public/qr/s/:sessionToken/geo/subscribe` بالـbody (بند 3.4) → خزّن `device_token` (مرة وحدة)، واعرض `downloads`:
   - زر "احفظ جهة الاتصال" → `vcard_url` (ملف `.vcf`).
   - زر "أضف للمحفظة" → `apple_pass_url` (iPhone: افتحه بـSafari ملف `.pkpass`) أو `google_wallet_url` (Android: بيرجع JSON فيه `save_url` افتحه). الأزرار بتظهر فقط إذا الرابط مش `null` (يعني المحفظة مفعّلة من المدير ووافق الزبون على `wallet_pass`). الروابط صالحة 15 دقيقة؛ جدّدها بـ`GET /public/geo/me/wallet-links`.
6. **إذا `409 GEO_CONSENT_TEXT_CHANGED`:** اعرض النص الجديد (`current.text_ar/en`, `current.version`) واطلب الموافقة من جديد.
7. نفس الصفحة بدون QR (ملصق/موقع): `GET /public/geo/branches/:code` و`POST /public/geo/subscribe` (يزيد `branch_code` بالـbody).

## 3. مسارات الزبون (عامة)

### 3.1 القراءة
| # | المسار | الرد |
|---|---|---|
| 1 | `GET /public/geo/consent-texts` | `{items:[{purpose,version,text_ar,text_en}]}` — النصوص الحالية للأغراض السبعة |
| 2 | `GET /public/geo/branches/:code?locale=ar\|en` | نفس رد بند 2 (بدون QR) |
| 3 | `GET /public/geo/branches/:code/contact.vcf` | ملف vCard 3.0 (اسم المطعم + الفرع، هاتف، بريد، موقع، عنوان، `GEO`) |
| 4 | `GET /public/qr/s/:sessionToken/geo?locale=` | بند 2 |

### 3.2 التحقق من الرقم
| # | المسار | الجسم | الرد |
|---|---|---|---|
| 5 | `POST /public/geo/phone/request` | `{phone, channel?:"sms"\|"whatsapp", locale?}` | `200 {sent:true, expires_in_seconds:600, resend_after_seconds:60}` |
| 6 | `POST /public/geo/phone/verify` | `{phone, code(6 أرقام)}` | `200 {phone, proof, expires_in_seconds:900}` |

3 طلبات كود لكل رقم كل 10 دقايق (`429 GEO_RATE_LIMITED`)، 5 محاولات غلط ثم `429 GEO_CODE_LOCKED`. **ليش:** بدون إثبات ملكية الرقم أي حدا بيقدر "يوافق" عن رقم غيره. الرقم غير الموثّق ما بينربط بملف زبون وما بيجيه رسائل مدفوعة.

### 3.3 الاشتراك
| # | المسار | الجسم | الرد |
|---|---|---|---|
| 7 | `POST /public/qr/s/:sessionToken/geo/subscribe` | بند 3.4 (بدون `branch_code`) | بند 3.5 |
| 8 | `POST /public/geo/subscribe` | بند 3.4 + `branch_code` (إلزامي) | بند 3.5 |

**3.4 الجسم:**
```json
{ "consents": [ { "purpose": "data_processing", "version": 1 },
                { "purpose": "marketing_sms", "version": 2 },
                { "purpose": "location_offers", "version": 1 },
                { "purpose": "wallet_pass", "version": 1 } ],
  "name": "اسم الزبون (اختياري)", "phone": "0791234567", "phone_proof": "<proof>",
  "email": "x@y.com (اختياري)", "locale": "ar" }
```
- `purpose` ∈ `data_processing | marketing_sms | marketing_whatsapp | marketing_email | marketing_push | location_offers | wallet_pass`. لازم تبعت **version** النص اللي عرضته للزبون.
- كل غرض موافقة مستقلة: `location_offers` (إرسال الموقع للتنبيه)، `wallet_pass` (تنزيل البطاقة)، `marketing_*` (رسائل على القناة)، `data_processing` (حفظ الاسم والرقم — مطلوبة لإنشاء ملف زبون جديد).
- إذا الجهاز مشترك من قبل (أرسلت `Authorization: Bearer geo_...`) بيتحدّث نفس الاشتراك ولا بيرجع توكن جديد.

**3.5 الرد:**
```json
{ "subscriber_id": "...", "device_token": "geo_...", "phone_verified": true, "customer_linked": true,
  "consents": [ { "purpose": "marketing_sms", "granted": true, "text_version": 2, "recorded_at": "..." } ],
  "downloads": { "vcard_url": "/api/v1/public/geo/branches/AMM1/contact.vcf",
                 "apple_pass_url": "/api/v1/public/geo/wallet/apple/<ticket>" ,
                 "google_wallet_url": "/api/v1/public/geo/wallet/google/<ticket>",
                 "apple_mode": "real|mock|null", "google_mode": "real|mock|null", "expires_in_seconds": 900 } }
```
`device_token` يرجع **مرة وحدة** (`null` بالمرات التالية). `*_mode:"mock"` = بطاقة تجريبية غير موقعة (بيرفضها iPhone) — للاختبار فقط.

### 3.6 اشتراكي (Bearer)
| # | المسار | الجسم | الرد |
|---|---|---|---|
| 9 | `GET /public/geo/me` | - | `{subscriber_id, locale, phone_masked, phone_verified, email_masked, customer_linked, consents[]}` |
| 10 | `PATCH /public/geo/me/consents` | `{grant?:[{purpose,version}], withdraw?:[purpose]}` | نفس رد 9. منح SMS/WhatsApp بدون رقم موثّق → `422 GEO_PHONE_NOT_VERIFIED` |
| 11 | `DELETE /public/geo/me` | - | `{erased:true}` — حذف بياناتي (الاسم/الرقم/النبضات/الرسائل)، بتبقى سجلات الموافقة كدليل بدون بيانات شخصية؛ التوكن بيبطل |
| 12 | `GET /public/geo/me/wallet-links?offer_id=` | - | كائن `downloads` (بند 3.5) |

### 3.7 نبضة الموقع (PWA/تطبيق)
`POST /public/geo/ping` (Bearer)
```json
{ "latitude": 31.9540, "longitude": 35.9107, "accuracy_m": 20, "client_displays_offer": true }
```
الرد دائماً `200` (إلا الأخطاء بآخر هالبند):
```json
{ "result": "offer", "ping_id": "...", "retry_after_seconds": null,
  "branch": { "code": "AMM1", "name": "...", "distance_m": 15 },
  "offer": { "id": "...", "code": "WELCOME10", "title": "...", "body": "...", "coupon_code": "...", "link_url": null, "valid_to": null },
  "delivered": [ { "channel": "inline", "status": "returned", "error_code": null },
                 { "channel": "sms", "status": "delivered", "error_code": null } ] }
```
- `result` ∈ `offer` | `throttled` | `low_accuracy` | `outside_radius` | `quiet_hours` | `no_offer` | `cooldown` | `daily_cap`. فقط `offer` فيه `offer`؛ باقي الحالات اعرض شي أو لا شي (لا تعرض خطأ للزبون). `retry_after_seconds` لما يكون معروف.
- `client_displays_offer:true` = التطبيق راح يعرض العرض بنفسه (إشعار محلي) → السيرفر **ما بيرسل** WhatsApp/SMS. إذا `false` أو غير مرسل: السيرفر بيرسل رسالة واحدة (WhatsApp ثم SMS) بشرط وجود موافقة للقناة ورقم موثّق وعدم وجود حظر وضمن الحدود.
- **قواعد الفرونت:** لا تبعت نبضة إلا بعد موافقة `location_offers` وإذن موقع المتصفح؛ استخدم `navigator.geolocation` أو Geofencing بالتطبيق، وما تبعت أكثر من مرة كل دقيقة تقريباً (الحد الأدنى `min_ping_interval_seconds`). السيرفر ما بيخزن إحداثياتك، فقط المسافة والنتيجة.
- ملاحظة PWA: المتصفح ما بيسمح بمراقبة الموقع بالخلفية لموقع ويب عادي؛ التنبيه الفعلي "وأنا بعيد" يحتاج تطبيق (native/Capacitor) أو بطاقة المحفظة.

### 3.8 المحفظة وملف الإيقاف
| # | المسار | الرد |
|---|---|---|
| 13 | `GET /public/geo/wallet/apple/:ticket` | ملف `application/vnd.apple.pkpass` (Content-Disposition: attachment) |
| 14 | `GET /public/geo/wallet/google/:ticket` | `{save_url, mode}` — افتح `save_url` |
| 15 | `GET /public/geo/optout/:ticket` | حالة موافقاتي (نفس رد 9) — الرابط اللي بآخر كل رسالة |
| 16 | `POST /public/geo/optout/:ticket` | `{scope?:"all"\|"channels", channels?:["sms","whatsapp","email","push"]}` ← `{done:true, withdrawn:[...]}`؛ الافتراضي سحب الكل (الرسائل + الموقع + المحفظة) |

## 4. الإيقاف (STOP)
- الزبون بيرد على الرسالة بـ **STOP / إلغاء / ايقاف / END / QUIT**: بينسحب موافقته على هالقناة وبينضاف الرقم لقائمة المنع المشتركة مع الحملات (فوراً). **STOP ALL / إلغاء الكل** بتسحب كل شي. الرد **START** ما بيعيد الموافقة (لازم يمسح الـQR ويوافق بالنص الحالي).
- كل رسالة مرسلة من النبضة فيها سطر الإيقاف + رابط `.../geo/optout/{ticket}` (يظهر بصفحة بسيطة: زر "إيقاف كل الرسائل" أو اختيار قنوات).
- الحملات العادية: رابط `{{unsubscribe_url}}` القديم (`/public/unsubscribe/:token`) شغال متل ما هو.
- سحب الموافقة عند الموظف: `POST /marketing/geo/subscribers/:id/withdraw` أو `POST /marketing/consents` الموجود.

## 5. شاشات الإدارة (JWT)

### 5.1 الإعدادات والأسوار والنصوص
| # | المسار | الجسم / ملاحظات |
|---|---|---|
| 17 | `GET /marketing/geo/settings` | view |
| 18 | `PATCH /marketing/geo/settings` | manage — أي من: `enabled`, `default_radius_m`(50-5000), `min_accuracy_m`, `offer_cooldown_minutes`, `subscriber_cooldown_minutes`, `daily_cap_per_subscriber`, `daily_cap_paid_messages`, `min_ping_interval_seconds`, `paid_channel_order:["whatsapp","sms"]`, `require_phone_verification`, `respect_quiet_hours`, `ping_retention_days`, `public_base_url`, `optout_url_template`(فيه `{token}`), `wallet_mock_enabled`, `pass_org_name`, `pass_description`, `pass_brand_color`(#RRGGBB), `pass_text_color`, `pass_validity_days` |
| 19 | `GET /marketing/geo/fences` | `{items:[{branch_id,code,name,latitude,longitude,radius_m,is_active,phone,address,website,has_override_coordinates}], default_radius_m}` — كل الفروع الفعالة (الإحداثيات من الفرع إلا إذا انعدلت هون) |
| 20 | `PUT /marketing/geo/fences/:branchId` | manage — `{latitude?,longitude?(مع بعض), radius_m?, is_active?, phone?, address?, website?}`. تفعيل فرع بدون إحداثيات → `409 GEO_BRANCH_NO_COORDINATES` |
| 21 | `GET /marketing/geo/consent-texts?purpose=` | كل النسخ |
| 22 | `POST /marketing/geo/consent-texts` | manage — `{purpose, text_ar, text_en}` (≥20 حرف) → نسخة جديدة (version+1)؛ القديمة بتضل للإثبات. **النصوص الافتراضية لازم يراجعها محامي.** |

### 5.2 العروض
| # | المسار | ملاحظات |
|---|---|---|
| 23 | `GET /marketing/geo/offers?active=true` | view |
| 24 | `POST /marketing/geo/offers` | manage — `{code(فريد), name, title_ar, title_en, body_ar, body_en (≤300), branch_id?, coupon_code?, link_url?, radius_m?, valid_from?, valid_to?, days_of_week?:[0-6 (0=الأحد)], time_from?, time_to? (HH:MM بتوقيت المطعم، الاثنين معاً), channels?:["inline","wallet","whatsapp","sms"], priority?(الأصغر أولاً), cooldown_minutes?, is_active?}` — يبدأ غير مفعّل |
| 25 | `GET /marketing/geo/offers/:id` | view |
| 26 | `PATCH /marketing/geo/offers/:id` | manage — نفس الحقول + `clear:["branch_id","coupon_code","link_url","radius_m","valid_from","valid_to","days_of_week","time_window","cooldown_minutes"]` لمسح حقل اختياري |
| 27 | `POST /marketing/geo/offers/:id/activate` | `{active:boolean}`؛ تفعيل عرض منتهي → `422 GEO_OFFER_EXPIRED` |
| 28 | `DELETE /marketing/geo/offers/:id` | فقط إذا ما انرسل ولا انصدر منه بطاقة، وإلا `409 GEO_OFFER_IN_USE` (عطّله بدل الحذف) |
| 29 | `POST /marketing/geo/simulate` | view — `{branch_id, distance_m}` ← `{in_range, radius_m, offers[]}` لتجربة شو بيطلع لشخص على هالمسافة (بدون كتابة) |

معنى `channels`: `inline` يرجع للتطبيق بالنبضة، `wallet` ممكن ينحط ببطاقة، `whatsapp`/`sms` رسالة مدفوعة. عرض `wallet` فقط ما بينرسل بنبضة. `radius_m` للعرض بيضيّق نصف قطر الفرع فقط.

### 5.3 المحفظة
| # | المسار | ملاحظات |
|---|---|---|
| 30 | `GET /marketing/geo/wallet` | `{items:[{kind:"apple"\|"google", is_enabled, configured, mode:"real"\|"mock"\|"off", settings, has_credentials}]}` |
| 31 | `PUT /marketing/geo/wallet/apple` | manage — `{is_enabled?, pass_type_id?, team_id?, certificate_pem?, private_key_pem?, key_passphrase?, wwdr_pem?}`؛ الأسرار بتنخزن مشفّرة ولا بترجع أبداً. التفعيل ناقص → `422 GEO_WALLET_CONFIG_INCOMPLETE`. بدون `MKT_SECRET_KEY` → `422 MKT_SECRET_KEY_MISSING` |
| 32 | `PUT /marketing/geo/wallet/google` | manage — `{is_enabled?, issuer_id?, service_account_email?, private_key_pem?, origins?:[]}` |
| 33 | `GET /marketing/geo/wallet/preview/apple?branch_id=&offer_id=` | ملف pkpass للمعاينة (تجريبي إذا غير مضبوط) |
| 34 | `GET /marketing/geo/wallet/preview/google?branch_id=&offer_id=` | `{kind,mode,save_url}` |

شو لازم يجهّز صاحب المطعم: حساب Apple Developer + Pass Type ID + شهادة ومفتاح PEM + شهادة WWDR؛ حساب Google Wallet issuer + service account. بدونها المحفظة مطفّاة (أو تجريبية إذا فعّلتم `wallet_mock_enabled`).

### 5.4 مزودو الرسائل
الإنشاء والتفعيل من المسارات الموجودة أصلاً `POST /marketing/providers` و`/:id/activate` (صلاحية `marketing.provider.manage`) بـ`provider_code` ∈ `twilio_sms | twilio_whatsapp | meta_whatsapp`، و`credentials` نص JSON. جديد:
| # | المسار | الرد |
|---|---|---|
| 35 | `GET /marketing/geo/providers` | `{adapters:[{provider_code,channel,credentials_example,sender_id,config_keys,webhooks}], registered_codes, active:[{channel,provider_code,is_log_provider,implemented,has_credentials,ready}]}` — اعرضها كمعالج إعداد |
| 36 | `POST /marketing/geo/providers/test` | `{channel:"sms"\|"whatsapp", to, text?}` ← `{requested_by, outcome:{ok,status,provider_code,provider_message_id,error_code,retryable,auth_error}}`؛ بيانات دخول خاطئة → `422 GEO_PROVIDER_AUTH` |

Webhooks لازم المدير يسجلها عند المزود: Twilio `.../public/geo/webhooks/twilio/sms|whatsapp/inbound` و`/status`؛ Meta `.../public/geo/webhooks/meta-whatsapp` (verify token نفسه المخزن). كلها بتتحقق من التوقيع (`401 INVALID_SIGNATURE`).

### 5.5 المشتركون والتقارير
| # | المسار | ملاحظات |
|---|---|---|
| 37 | `GET /marketing/geo/subscribers?q=&purpose=&page=&limit=` | `marketing.geo.subscribers` — الرقم مقنّع `+962****67` |
| 38 | `GET /marketing/geo/subscribers/:id` | + سجل الموافقات كامل (نسخة النص، المصدر، الوقت) |
| 39 | `POST /marketing/geo/subscribers/:id/withdraw` | `{reason (≥10 أحرف)}` — سحب كل الموافقات (عدا data_processing) |
| 40 | `DELETE /marketing/geo/subscribers/:id` | حذف بيانات المشترك (ملف الـCRM ما بينلمس — استخدموا DSAR تبع CRM) |
| 41 | `GET /marketing/geo/report?from=&to=&branch_id=&offer_id=` | view — `{subscribers{total,phone_verified,linked_to_customer,new_in_period,consents_granted{purpose:n},location_opt_in_rate,opt_outs_in_period_by_source}, pings{by_result,unique_subscribers}, offers[{offer_id,code,name,events,paid{sms,whatsapp},failed}], passes_issued{"apple:real":n,...}, estimated_message_cost}` (الافتراضي آخر 30 يوم) |
| 42 | `GET /marketing/geo/pings?from=&to=&branch_id=&offer_id=&result=&page=&limit=` | سجل النبضات (بدون إحداثيات: فقط المسافة والدقة والنتيجة) |
| 43 | `POST /marketing/geo/jobs/cleanup` | manage — تنظيف يدوي |

## 6. أكواد الأخطاء
`GEO_DISABLED` 403 · `GEO_LOCATION_CONSENT_REQUIRED` 403 · `GEO_TOKEN_INVALID` 401 · `GEO_RATE_LIMITED` 429 · `GEO_BRANCH_NOT_FOUND` 404 · `GEO_BRANCH_REQUIRED` 422 · `GEO_NO_CONSENT` 422 · `GEO_CONSENT_INVALID` 422 · `GEO_CONSENT_TEXT_CHANGED` 409 (`purpose`, `current{version,text_ar,text_en}`) · `GEO_PHONE_REQUIRED` 422 · `GEO_EMAIL_REQUIRED` 422 · `GEO_PHONE_NOT_VERIFIED` 422 · `GEO_DATA_CONSENT_REQUIRED` 422 · `GEO_CUSTOMER_BLOCKED` 403 · `GEO_CODE_INVALID` 422 · `GEO_CODE_LOCKED` 429 · `GEO_CODE_SEND_FAILED` 422 · `GEO_LINK_EXPIRED` 401 · `GEO_WALLET_CONSENT_REQUIRED` 401 · `GEO_WALLET_NOT_CONFIGURED` 503 · `GEO_WALLET_CONFIG_INCOMPLETE` 422 · `GEO_WALLET_KIND_INVALID` 400 · `GEO_OFFER_NOT_FOUND` 404 · `GEO_OFFER_CODE_EXISTS` 409 · `GEO_OFFER_DATES_INVALID` 422 · `GEO_OFFER_TIME_WINDOW_INVALID` 422 · `GEO_OFFER_EXPIRED` 422 · `GEO_OFFER_IN_USE` 409 · `GEO_COORDINATES_INCOMPLETE` 409 · `GEO_BRANCH_NO_COORDINATES` 409 · `GEO_SUBSCRIBER_NOT_FOUND` 404 · `GEO_PURPOSE_INVALID` 400 · `GEO_PROVIDER_AUTH` 422 · `GEO_PUBLIC_URL_MISSING` 503 · `GEO_RAW_BODY_UNAVAILABLE` 503 · `GEO_VERIFY_FAILED` 403 · `INVALID_SIGNATURE` 401 · `UNSUBSCRIBE_TOKEN_NOT_FOUND` 404 · `MKT_SECRET_KEY_MISSING` 422 · `CRM_INVALID_PHONE` 422 · وأخطاء QR الموجودة (`QR_SESSION_EXPIRED` 401).

## 7. additive أو BREAKING
- **كله additive.** ما في تغيير على أي مسار موجود. ملف جديد بالـbackend: وحدة `geo-marketing`؛ تعديلان بسطر واحد على ملفات مشتركة (`app.module.ts`: استيراد الوحدة، `main.ts`: `rawBody: true` للتحقق من توقيع Meta — بدون أثر على باقي المسارات).
- مزودو الرسائل الجدد بيظهروا بـ`known_providers` بالمسار الموجود `GET /marketing/providers`.

## 8. مؤجّل / غير مبني
1. بطاقات المحفظة ثابتة: ما في تحديث للبطاقة بعد إصدارها (بتنتهي بتاريخها) ولا إلغاء. الشعار أيقونة بلون العلامة (بدون رفع صورة).
2. الموقع من التطبيق غير موثّق (ممكن يتزوّر)؛ ما في تحقق جهاز. ما في تتبع بالخلفية لموقع ويب عادي.
3. رسائل الجيو ما بتخصم من رصيد المزود ولا من ميزانية الشهر؛ الحماية سقف يومي + تقدير تكلفة بالتقرير.
4. WhatsApp أول رسالة للزبون بتحتاج قالب (template) معتمد من Meta/Twilio؛ اعتماده خارج النظام.
5. البريد: الموافقة بتتسجل لكن الإيميل غير موثّق وما في مرسل بريد حقيقي؛ Web Push غير مرسل (الموافقة بس).
6. قياس الأثر: ما في ربط تلقائي بين عرض الجيو وفاتورة (استخدموا كوبون PRM بنفس الكود).
7. ما في صندوق ردود غير كلمات الإيقاف.
