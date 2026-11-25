# طلب للباك: «رابط Google Maps» بفورم الفرع — نحوّل الرابط لخط عرض وخط طول (2026-11-23)

**الهدف:** بفورم «إضافة فرع / تعديل فرع» (`/apps/restaurant/organization/branches`) صاحب المطعم بيلصق رابط Google Maps، وخانتين «خط العرض» و«خط الطول» بيتعبّوا لحالهم (وبيضل يقدر يعدّلهم بإيده). نفس الحقل حطّيناه كمان بـ«إعدادات الحضور ← موقع الفرع» وبـ«التسويق الجغرافي ← نطاق الفرع».

**الواجهة جاهزة ومبنية:**
- المكوّن `MapLinkField` (`packages/ui/src/composites/map-link-field/`) بيقرا **لحاله وبدون أي طلب للسيرفر**: الرابط الكامل، كود الـ iframe، أو «31.9185, 35.8900».
- بس **الرابط المختصر** (`maps.app.goo.gl/…` و`goo.gl/maps/…`) ما بيقدر المتصفح يلحقه (CORS)، فبيبعتو للسيرفر عالـ endpoint اللي تحت.
- إذا الـ endpoint مش موجود (404) أو ما ردّ، الحقل بيقول «تعذّر الوصول إلى هذا الرابط الآن. أدخل خط العرض وخط الطول يدويًا» والفورم بيشتغل عادي.
- المحاكي بالتطوير (`ONSETWAY_DEV_MOCK_PAGER=1`، `tools/dev-mock/map-link.mjs`) بيعمل نفس اللي تحت بالزبط، لحتى نجرّب قبل ما توصلوه.

## 1) الـ endpoint
`POST /api/v1/geo/resolve-map-link`

```json
{ "url": "https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8" }
```

**200:**
```json
{
  "latitude": 31.918573,
  "longitude": 35.892656,
  "resolved_url": "https://www.google.com/maps/place/Shawerma+3A+SAJ+Alyasmeen/@31.9185776,35.8900813,17z/data=!3m1!4b1!4m6!3m5!1s0x151ca1a06d9e597d:0x1b6790cb2b6b6c93!8m2!3d31.9185731!4d35.8926562!16s%2Fg%2F11y9b5khsn"
}
```
- الأرقام `number` مدوّرة لـ 6 خانات عشرية.
- `resolved_url` = آخر رابط وصلناله (للتأكيد والـ log). إذا رجعتوه بدون الأرقام الواجهة بتحاول تقراه هي، بس الأحسن ترجعوا الأرقام دايمًا.
- `url` ممكن يكون كمان رابط كامل أو iframe كامل (الواجهة ما بتبعتهم، بس حلو إذا السيرفر بيفهمهم: بيقراهم بدون ولا طلب لبرّا).

**الصلاحية:** أي وحدة من `org.branch.create` (tenant) أو `org.branch.update` (branch) — نفس صلاحيات إنشاء وتعديل الفرع. ولأنو الحقل صار كمان بإعدادات الحضور وبالتسويق الجغرافي، اقتراحنا تقبلوا كمان `att.settings.configure` و`marketing.geo.manage` (أو ببساطة: أي مستخدم مسجّل دخول بالـ tenant، لأنو الـ endpoint ما بيلمس ولا داتا). بدون الصلاحية: 403 والواجهة بتطلب إدخال يدوي.

**Rate limit:** اقتراح 30 طلب بالدقيقة لكل مستخدم (429 عادي).

## 2) قواعد الأمان (SSRF) — مهمة
السيرفر هون بيعمل طلبات لبرّا بالنيابة عن المستخدم، فلازم:
1. **قائمة مسموحة للـ hosts، بكل hop** (مش بس أول رابط):
   - `maps.app.goo.gl`
   - `goo.gl` (بس المسار بيبلّش بـ `/maps`)
   - `google.com`، `www.google.com`، `maps.google.com`
   - دومينات Google للدول: `google.<cc>`، `google.co.<cc>`، `google.com.<cc>` (مع أو بدون `www.` / `maps.`) — مثلًا `www.google.jo`، `www.google.com.sa`، `www.google.co.uk`
   - `consent.google.com` (صفحة الموافقة بأوروبا؛ بتحمل الرابط الحقيقي بـ `?continue=`)
   - أي host تاني (أو redirect لبرّا القائمة) ← وقفوا فورًا بـ 422 `MAP_LINK_INVALID`.
2. **مقارنة الـ host بالزبط** بعد ما تفكّوا الـ URL (مش `contains`): `google.com.evil.com` و`mygoogle.com` ممنوعين.
3. **بس `https`** (و`http` بنحوّلو لـ `https`)، بلا port غير 443، بلا user:pass بالرابط.
4. **امنعوا العناوين الداخلية** بعد الـ DNS: `127.0.0.0/8`، `10/8`، `172.16/12`، `192.168/16`، `169.254/16`، `::1`، `fc00::/7`… حتى لو الـ host بالقائمة (DNS rebinding).
5. **الـ redirects يدويًا** hop ورا hop (`redirect: manual`)، **أقصى 5 hops**، وكل hop بيتفحص بالقواعد فوق.
6. **مهلة 5 ثواني** للعملية كلها؛ وحد للجسم (مثلًا أول 2 MB بس) إذا اضطرّيتوا تقروا الصفحة.
7. ما في cookies ولا headers من المستخدم بتنبعت لـ Google. User-Agent عادي.
8. طول `url` أقصى 4000 حرف.

## 3) كيف تقروا الأرقام من الرابط (بالترتيب)
1. دبوس المكان `!3d<lat>!4d<lng>` (إذا في أكتر من واحد: الأخير) — **أهم من مركز الشاشة `@`**.
2. رابط الـ embed (`/maps/embed?pb=…`): `!2d<lng>!3d<lat>` (انتبهوا: `2d` = خط الطول، `3d` = خط العرض).
3. باراميترات: `q`، `query`، `ll`، `destination`، `daddr`، `center` إذا قيمتها «lat,lng».
4. `/dir/…`: آخر محطة إذا كانت أرقام؛ إذا اسم مكان ← 422 `MAP_LINK_NO_COORDINATES` (ما منعرف أي طرف هو الفرع، ولا بناخد مركز الشاشة).
5. مقطع بالمسار شكلو «lat,lng» (مثلًا `/place/31.9,35.8`).
6. مركز الشاشة `/@<lat>,<lng>,<zoom>z`.
7. إذا آخر صفحة 200 بدون redirect: دوّروا بالـ HTML عن `!3d…!4d…`، بعدين `@lat,lng,…z`، بعدين `[null,null,lat,lng]`.

ودايمًا: خط العرض بين −90 و90، خط الطول بين −180 و180، وإلا ما في أرقام.

## 4) الأخطاء
| الحالة | الكود | HTTP |
|---|---|---|
| `url` فاضي أو مش string | `VALIDATION_ERROR` (`errors.url`) | 400 |
| مش رابط Google Maps، أو redirect طلع برّا القائمة، أو Google ردّ 404 | `MAP_LINK_INVALID` | 422 |
| رابط Google Maps صحيح بس ما فيه موقع (بحث، اسم مكان بس، اتجاهات لاسم) | `MAP_LINK_NO_COORDINATES` | 422 |
| Google ما ردّ / مهلة / أكتر من 5 hops / 5xx | `MAP_LINK_UNREACHABLE` | 502 |

الواجهة بتعرض: `MAP_LINK_INVALID` ← «هذا ليس رابط Google Maps…»، `MAP_LINK_NO_COORDINATES` ← «لا يحتوي هذا الرابط على موقع. افتح المكان نفسه في Google Maps وشاركه من جديد»، وأي شي تاني ← «تعذّر الوصول… أدخل الأرقام يدويًا».

## 5) أمثلة
**رابط مختصر (هاد اللي جرّبناه فعليًا 2026-11-23):**
`https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8` ← hop واحد 302 لـ `https://www.google.com/maps/place/Shawerma+3A+SAJ+Alyasmeen/@31.9185776,35.8900813,17z/data=…!3d31.9185731!4d35.8926562…`
← `{ "latitude": 31.918573, "longitude": 35.892656 }` (الدبوس، مش مركز الشاشة `31.918578, 35.890081`).

**iframe (الواجهة بتقراه لحالها):**
```html
<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3384.1!2d35.89008127622664!3d31.91857762735919!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1" width="600" height="450"></iframe>
```
← `{ "latitude": 31.918578, "longitude": 35.890081 }`

**رفض:** `{ "url": "https://evil.com/maps/@31.9,35.8,17z" }` ← 422 `MAP_LINK_INVALID`. و`maps.app.goo.gl/x` اللي بيعمل redirect لـ `http://127.0.0.1/…` ← 422 `MAP_LINK_INVALID` بدون ما نلحقو.

## 6) اختياري: `map_url` عالفرع
هلأ الواجهة **ما بتبعت الرابط** للفرع، بس الأرقام (`latitude`/`longitude` الموجودين، DLV §1). إذا بدكم تحفظوه:
- `map_url: string | null` (أقصى 2000 حرف) بـ `POST /organization/branches` و`PATCH /organization/branches/:id` وبردود الفرع.
- السيرفر بيخزّنو متل ما هو (بلا ما يلحقو)، والفاضي ← `null`. ما بيأثّر عالأرقام.
- فايدتو: زر «افتح بالخريطة» بقائمة الفروع وللزبون. بلّغونا إذا ضفتوه لحتى نوصله.

## 7) شو بيعمل المحاكي بالتطوير
- `tools/dev-mock/map-link.mjs` (تستات: `map-link.test.mjs`)، مربوط بـ `tools/dev-mock/table-pager-mock.mjs` (route محلي، بس مع `ONSETWAY_DEV_MOCK_PAGER=1`؛ بدو restart للـ gateway).
- نفس القائمة المسموحة، 5 hops، 5 ثواني، نفس ترتيب القراية والأكواد (`MAP_LINK_UNREACHABLE` ← 502).
- اللي ما بيعملو: فحص العناوين الداخلية بعد الـ DNS، الـ rate limit، والصلاحيات (أي حدا بيوصل). هدول عليكم.
