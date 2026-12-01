# عقد الواجهة - وحدة الخرائط والتتبع (MAP) - D2_MAP

كل المسارات تحت `/api/v1`. كل الإضافات additive: لا تغيير BREAKING على أي مسار موجود. الأخطاء بصيغة `{code, message}`.
المزود الافتراضي `mock` يعمل بدون شبكة (إحداثيات تقديرية بخط مستقيم x1.3). لا توجد بلاطات خريطة من الخلفية؛ الواجهة تعرض خريطتها وتستعمل `tile-config`.

## 1) الإعدادات والمزوّد (Control)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | /map/provider-config | map.provider.view |
| PATCH | /map/provider-config | map.provider.manage |
| POST | /map/provider-config/test-connection `{provider}` | map.provider.manage |
| GET | /map/provider-health | map.provider.view |
| POST | /map/provider-health/:code/reset | map.provider.manage |
| GET | /map/fallback-status | map.geocode.use |
| GET | /map/tile-config | map.geocode.use |
| GET/PATCH | /map/settings | map.provider.view / manage |
| GET/PATCH | /map/retention-policy | map.provider.view / map.retention.manage |
| POST | /map/retention/run | map.retention.manage |

حقول PATCH provider-config: primary_provider، fallback_provider (أو null)، geocode_daily_quota، routing_daily_quota (0 = بلا حد)، geocode_cache_days، country_default، detour_factor، avg_speed_kmh.
حقول settings: ping_interval_seconds (5-60)، stale_after_seconds، require_driver_consent، tracking_link_ttl_minutes، tracking_link_max_hours، pod_default_policy، otp_ttl_minutes، otp_length.
`fallback-status` يُستطلع كل 30 ث: عند `map_less:true` اعرض إدخال العنوان نصيًا بدل الخريطة (FR-MAP-017)، العمليات لا تتوقف.

## 2) الترميز الجغرافي (صلاحية map.geocode.use)
- `GET /map/geocode?q=&country=&limit=` -> `{query, results:[{label,lat,lng,city,area,country,confidence}], source:'cache'|'provider'|'cache_partial', provider, limited}`. `limited:true` = نتائج من التخزين المؤقت فقط بسبب الحصة/العطل (اعرض "نتائج محدودة"). نتيجة فارغة: اعرض "تحديد يدويًا" أو "نص فقط".
- `GET /map/reverse-geocode?lat=&lng=` -> `{result, source, provider}`.
- التخزين المؤقت 30 يومًا (قابل للتعديل).
- `GET /map/addresses/:id/check` -> `{address_id, geocodable, lat, lng}` لعنوان زبون CRM.
- `POST /map/addresses/:id/reconcile-geocode {force?}` (map.address.geocode) يرمّز نص العنوان ويحفظ الإحداثيات في عنوان CRM. عنوان بلا إحداثيات لا يُقبل في طلب توصيل: خطأ 422 `MAP_ADDRESS_NOT_GEOCODABLE`.

## 3) المسافة والمسار
- `POST /map/distance-matrix {origin:{lat,lng}, destinations:[{lat,lng}] (حتى 25), travel_mode: driving|bicycling|walking}` -> `{rows:[{destination,distance_m,distance_km,duration_s,duration_min}], estimated, provider}`. `estimated:true` = تقدير بخط مستقيم لأن المزودين غير متاحين.
- `POST /map/routes/optimize {origin, stops:[{ref,lat,lng,service_minutes}] (1-25), return_to_origin, fixed_order, travel_mode, start_at, trip_id}` -> ترتيب مقترح إرشادي (advisory:true) مع `stops[].eta_at` و`total_distance_m` و`total_duration_s`. `fixed_order:true` لإعادة حساب الأوقات المتبقية بدون إعادة ترتيب. `GET /map/routes/:tripId` آخر مسار محفوظ.
- أخطاء: MAP_INVALID_COORDINATES، MAP_NO_STOPS، MAP_TOO_MANY_STOPS، MAP_PROVIDER_UNAVAILABLE (503)، MAP_QUOTA_EXCEEDED (429).

## 4) تتبع السائق
- `POST /map/driver-locations` (map.tracking.report): `{driver_id, client_generated_id (8-100), lat, lng, heading?, speed_kmh?, accuracy_m?, recorded_at?, delivery_order_id?}` -> 201 `{id, duplicate, recorded_at}`. تطبيق السائق يرسل كل 10-15 ث (القيمة من settings.ping_interval_seconds) فقط أثناء الوردية. إعادة نفس client_generated_id آمنة (`duplicate:true`).
- `POST /map/driver-locations/batch {pings:[...حتى 200]}` -> `{accepted, duplicates, rejected:[{index,code}]}` للنبضات المؤجلة.
- `GET /map/driver-locations/latest?branch_id=&driver_id=` (map.tracking.view) -> مصفوفة `{driver_id, driver_name, lat, lng, heading, speed_kmh, recorded_at, age_seconds, stale}`; `stale` بعد 95 ث.
- `GET /map/driver-locations/history?driver_id=&from=&to=` (حد أقصى 7 أيام) -> نقاط + المسافة + `summarized_days` للأيام الأقدم من 90 يومًا (مسار مبسّط).
- **SSE** `GET /map/driver-locations/live?branch_id=&driver_id=` مع ترويسة Authorization (استعمل fetch-event-source لأن EventSource لا يرسل ترويسات). أحداث: `location` (أول دفعة snapshot:true ثم لحظية)، `ping` كل 25 ث.
- أخطاء: MAP_DRIVER_NOT_ON_SHIFT، MAP_CONSENT_REQUIRED، DLV_DRIVER_NOT_FOUND.
- الموافقة: `GET/POST /map/consents`، `DELETE /map/consents/:id` (سحب = تسجيل revoked_at، لا حذف) بصلاحية map.consent.manage.
- الاحتفاظ: النبضات 90 يومًا ثم تُلخّص وتُحذف الإحداثيات الدقيقة (مهمة يومية).

## 5) رابط تتبع الزبون
Staff (map.tracking_link.manage):
- `POST /map/tracking-links {delivery_order_id, branch_id, driver_id?, order_ref?, status?, dest_lat?, dest_lng?}` -> `{token, path:'/track/<token>', api_path, url, status, expires_at, ends_at}` (نفس الرابط عند التكرار).
- `GET|PATCH /map/tracking-links/:deliveryOrderId`، `POST .../close {status: delivered|cancelled|failed|returned}`.
عام بدون JWT:
- `GET /public/map/track/:token` -> `{order_ref, status, status_label, finished, driver:{first_name, vehicle_type, location:{lat,lng,heading,updated_at,stale}|null}|null, destination, eta:{minutes,distance_km}|null, link_expires_at}`. لا يظهر معرّف السائق ولا هاتفه ولا سائقون آخرون.
- `GET /public/map/track/:token/stream` (SSE، حدث `tracking` عند كل تغيير؛ يُغلق عند انتهاء الطلب أو الرابط، وحدث `{expired:true}` عند الانتهاء).
- الرابط ينتهي بعد ساعة من delivered/cancelled (قابلة للتعديل). أخطاء: 404 MAP_TRACKING_LINK_NOT_FOUND، 410 MAP_TRACKING_LINK_EXPIRED («انتهت صلاحية رابط التتبّع»)، 429 MAP_RATE_LIMITED.
- صفحة الزبون على `MAP_PUBLIC_BASE_URL/track/<token>`.

## 6) إثبات التسليم
- سياسة الفرع: `GET /map/pod-policies/:branchId` (map.pod.view)، `PUT` (map.pod.manage) `{policy: any|photo|signature|otp|none}`؛ الافتراضي `any`.
- رفع: `POST /map/delivery-proofs` (map.pod.capture) multipart: delivery_order_id، branch_id، kind (photo|signature)، file (PNG/JPG/WEBP حتى 5MB)، driver_id?، recipient_name?، lat?، lng?، وترويسة `Idempotency-Key`. -> 201 ProofView `{id, kind, file_path_api, captured_at ...}`.
- OTP: `POST /map/delivery-proofs/otp/issue {delivery_order_id, branch_id, phone}` (يُرسل عبر مزود الرسائل؛ الافتراضي يسجّل فقط)، `POST .../otp/verify {delivery_order_id, code}` ينشئ دليل kind=otp. 5 محاولات خاطئة تقفل.
- قراءة: `GET /map/delivery-proofs/:deliveryOrderId` قائمة، `GET .../:deliveryOrderId/status?branch_id=` -> `{policy, satisfied, evidence}`، `GET .../file/:proofId` الصورة (مع Authorization، لا رابط عام).
- أخطاء: MAP_POD_REQUIRED (تُرمى من وحدة التوصيل عند محاولة delivered بلا دليل)، MAP_POD_FILE_REQUIRED، MAP_POD_FILE_TYPE، MAP_POD_FILE_TOO_LARGE، IMAGE_TOO_LARGE، MAP_OTP_INVALID، MAP_OTP_EXPIRED، MAP_OTP_LOCKED، MAP_OTP_NOT_ISSUED.

## 7) مؤجل / غير مشمول
- مزودو خرائط حقيقيون (Google/Mapbox/OSRM): الواجهة جاهزة، المحوّلات تُضاف عند تزويد مفاتيح API.
- جيوفنس ومناطق: موجودة في `POST /delivery/zones/resolve`.
- BR-MAP-11/12 وFR-MAP-016 (متعدد المستأجرين/خزنة/استضافة ذاتية) خارج النطاق.
- ربط طلب التوصيل (إنشاء الرابط، منع delivered بلا دليل) تقوم به وحدة D1_DLV/القائد، وليس من الواجهة.
