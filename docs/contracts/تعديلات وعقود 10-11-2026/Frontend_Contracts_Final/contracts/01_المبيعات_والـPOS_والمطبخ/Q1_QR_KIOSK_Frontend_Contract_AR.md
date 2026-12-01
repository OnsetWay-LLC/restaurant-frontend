# عقد الفرونت: QR الطاولات الفاضية، المينو العام، والكشك (Q1 — الإصدار 1.0)

**التاريخ:** 2026-11-09
**بيكمّل:** `عقد الفرونت — طلب QR للطاولة ونداء الويتر وإشعار الجاهزية (1.0)`، وجواب `طلب الفرونت للباك: QR الطاولات، المينو العام، والكشك`.
**البادئة:** كل المسارات تحت `/api/v1`.
**الحالة:** الكود مكتوب ومفحوص بالـtype-check بس، **ما انشغّل على قاعدة بيانات** — شغّلوا migration `20261109190000_qr_kiosk_public` وseed `093` أول.

**التصنيف:** كل شي **إضافة (additive)** إلا اللي مكتوب عليه **BREAKING**.

---

## 0. الملخص

| # | الطلب | الحالة | النوع |
|---|---|---|---|
| 1 | نداء النادل والمينو على طاولة بدون طلب مفتوح + `can_order` | تم | additive |
| 2 | `restaurant_name` + `branding` (المنشورة) برد الجلسة والمينو والكشك | تم | additive |
| 3 | شكل عناصر قوائم الويتر (`requests` / `drafts` / `sheet`) | تم | `sheet` **BREAKING** (صار list عادي) |
| 4 | `bound` بالـsheet وبمسارات التوكن الأربعة | تم | additive |
| 5 | `GET /public/menu/:branchCode` + `?src=` | تم (المسار كان موجود، انضاف عليه) | additive |
| 6 | الكشك (جهاز، طلب، دفع بطاقة، دفع عند الكاشير) | تم | additive |
| 7 | خطافات الـPOS (تحرير الطاولة، الجاهزية) | موصولة أصلاً | — |

---

## 1. جلسة الطاولة الفاضية

### `GET /public/qr/t/:tableQrToken/session` (بدون توكن)

**قبل:** `409 QR_TABLE_NOT_OCCUPIED` إذا ما في طلب مفتوح.
**هلّق:** دايماً بترجع جلسة (إلا إذا التوكن مش مربوط: `404 QR_TABLE_NOT_FOUND`، أو الـQR مطفي: `403 QR_DISABLED`).

```json
{
  "session_token": "…",
  "table": { "code": "T4" },
  "branch_id": "uuid",
  "order_mode": "assisted",
  "allow_phone_entry": true,
  "can_order": false,
  "restaurant_name": "مطعم X",
  "branding": { "version": 3, "status": "published", "logo_url": "…", "logo_dark_url": null, "cover_url": null, "...": "إعدادات الهوية المنشورة" }
}
```

- `branding` = **النسخة المنشورة بس**، بدون `updated_by_name` و`published_by_name`. `null` إذا ما في هوية منشورة (استعملوا الشكل الافتراضي).
- `restaurant_name` ممكن يكون `null` إذا ما انعبّى ملف المطعم.

### شو بيشتغل وشو لا — على طاولة فاضية (`can_order: false`)

| المسار | طاولة فاضية | طاولة فيها طلب |
|---|---|---|
| `GET /public/qr/s/:s` (الحالة) | ✅ (`can_order:false`, `draft:null`) | ✅ (`can_order:true`) |
| `GET /public/qr/s/:s/menu` | ✅ | ✅ |
| `POST/GET/DELETE /public/qr/s/:s/requests…` (نداء النادل…) | ✅ | ✅ |
| `POST/PATCH/DELETE /public/qr/s/:s/draft/items…` | ❌ `409 QR_TABLE_NOT_OCCUPIED` | ✅ |
| `PUT …/draft/contact`، `POST …/draft/submit` | ❌ `409 QR_TABLE_NOT_OCCUPIED` | ✅ |

`GET /public/qr/s/:s` (الحالة) فيه كمان `can_order` و`restaurant_name` و`branding`. و`GET /public/qr/s/:s/menu` رده نفس المينو القديم + `restaurant_name` + `branding` بنفس المستوى (additive).

### متى بتصير `can_order: true`؟
أول ما الويتر يفتح طلب على الطاولة. **نفس `session_token` بيكمّل** (ما بينسكّر): الفرونت بس يعيد `GET /public/qr/s/:s` (أو الـscan) وبياخد `can_order:true`. طلبات الخدمة المفتوحة (نداء النادل) بتضل ظاهرة.

### سكّر الجلسة الفاضية
- بعد **ساعتين** بدون أي طلب من الضيف ← الجلسة بتنسكّر (`401 QR_SESSION_EXPIRED` على التوكن القديم؛ مسح جديد بيعطي جلسة جديدة). **نداء النادل المفتوح ما بينلغي**، بيضل ظاهر للويتر (بينلغي تلقائياً بعد 12 ساعة).
- لما الطلب ينفتح وبعدين ينقفل (دفع/إلغاء/نقل) ← الجلسة بتنسكّر مثل قبل (`401 QR_SESSION_EXPIRED`).

> نداء الخدمة (`/public/qr/s/:s/service-catalog`, `/service-calls`) وموافقات الـGEO على الـQR **صاروا كمان يشتغلوا على الطاولة الفاضية**.

---

## 2. قوائم الويتر (JWT، `pos.qr.serve`)

### `GET /pos/qr/requests?branch_id=&status=&mine=`
كل عنصر (الحقول القديمة كلها باقية + `assigned_to`):

```json
{ "id": "uuid", "table_id": "uuid", "table_code": "T4", "section_id": "uuid", "section_name": "التراس",
  "type": "call_waiter", "sub_type": null, "note": null, "status": "pending",
  "press_count": 2, "is_red": false, "created_at": "…", "since": "…",
  "assigned_to": "uuid|null", "assigned_user_id": "uuid|null", "assigned_name": "…|null" }
```

### `GET /pos/qr/drafts?branch_id=&status=&mine=`
كل مسودة (الحقول القديمة باقية + `items`):

```json
{ "id": "uuid", "table_id": "uuid", "table_code": "T4", "status": "submitted", "note": "…", "submitted_at": "…",
  "item_count": 2,
  "items": [
    { "id": "uuid", "item_id": "uuid", "item_name": "برغر", "item_names": { "ar": "برغر", "en": "Burger" },
      "quantity": "2.000", "notes": null, "device_id": "…", "unit_price": "4.5000", "modifiers_total": "0.5000",
      "modifiers": [ { "group_id": "uuid", "option_id": "uuid", "option_name": "جبنة", "group_name": "إضافات", "price_delta": "0.5000" } ] } ] }
```
نفس الأعضاء بـ`GET /pos/qr/drafts/:id` (additive: `item_name`, `item_names`, `option_name`).

### `GET /pos/qr/sheet?branch_id=` — **BREAKING (الشكل)**
**قبل:** `{ branch_id, base_url, tables: [...] }`. **هلّق: list عادي:**

```json
[ { "table_id": "uuid", "code": "T4", "table_code": "T4", "seats": 4, "section_id": "uuid", "section_name": "التراس",
    "token": "…|null", "qr_path": "/qr/t/…|null", "qr_url": "https://…/qr/t/…|null", "bound": true,
    "is_active": true, "regenerated_count": 0, "generated_at": "…" } ]
```
- طاولة بدون توكن: `token/qr_path/qr_url = null` و`bound=false`.
- `qr_url` بيحتاج متغيّر `QR_PUBLIC_BASE_URL` على السيرفر، وإلا `null` (استعملوا `qr_path`).

### `bound` (additive)
`bound: boolean` بالـsheet **وبرد المسارات الأربعة**: `POST /pos/qr/tables/:id/token`، `/token/regenerate`، `/token/bind`، `/token/unbind` (الرد فيه كمان `code`). `unbind` ← `bound:false` (والـscan بيرجع `404 QR_TABLE_NOT_FOUND`)، `bind` و`regenerate` ← `bound:true`.

---

## 3. المينو العام بدون طاولة

### `GET /public/menu/:branchCode` (بدون توكن)
**المسار كان موجود** (القناة العامة للطلب المباشر). انضاف عليه:

| باراميتر | شو |
|---|---|
| `channel=qr_order` | **ابعتوه** لمينو الـQR العام. بدونه الرد القديم (قناة delivery، وبيرجع `404 DRC_ONLINE_DISABLED` إذا الفرع ما بيستقبل طلبات أونلاين). |
| `src=door\|window\|social\|flyer\|table\|other` | مكان الـQR المطبوع للتقرير. بيعدّ الزيارة، وبيفعّل "عرض الـQR" (مينو القناة `qr_order` حتى لو الفرع ما بيستقبل أونلاين). قيمة ثانية ← `400`. |
| `q`, `category_id`, `exclude_allergens`, `include_unavailable` | قديمة، شغّالة. |

الرد:

```json
{ "branch_code": "AB01", "branch_name": "عبدون", "restaurant_name": "…",
  "branch": { "id": "uuid", "code": "AB01", "name": "عبدون", "currency_code": "JOD", "latitude": 0, "longitude": 0, "accepts": {…}, "payment": {…}, "min_prep_minutes": 30, "guest_checkout": true },
  "branding": { "...": "المنشورة فقط" } ,
  "menu": { "branch_id": "uuid", "channel": "qr_order", "currency_code": "JOD", "menu_languages": ["ar","en"], "menu_version": 12, "categories": […], "combos": […] },
  "seo": {…}, "json_ld": {…}, "allergen_disclosure": {…} }
```
- `{ menu, branding, restaurant_name }` موجودين بالمستوى الأول ← الفرونت جاهز بدون تغيير.
- فرع مش موجود أو مش فعّال/مؤرشف ← `404 BRANCH_NOT_FOUND`. `branding` = `null` إذا ما في منشورة.
- حدود المعدل: 120 طلب/دقيقة/IP.
- المينو بيحترم `channels` للصنف (صنف مش مفعّل لقناة `qr_order` ما بيظهر).

### تقرير الزيارات (JWT، `pos.qr.report`)
`GET /pos/qr/reports/menu-visits?branch_id=&from=YYYY-MM-DD&to=YYYY-MM-DD` (الافتراضي آخر 30 يوم):
```json
{ "branch_id": "uuid", "from": "…", "to": "…",
  "by_source": [ { "src": "door", "visits": 41 }, { "src": "table", "visits": 120 } ],
  "by_day": [ { "day": "2026-11-09", "src": "door", "visits": 12 } ] }
```
مسح QR الطاولة بيتعدّ تلقائياً كـ`src=table`. العدّاد "طلبات" مش "زوار فريدين".

---

## 4. الكشك

### 4.1 تسجيل الجهاز (مرة وحدة، من الإدارة)
`POST /pos/terminals` (نفس المسار) بجسم إضافي:
```json
{ "branch_id": "uuid", "name": "كشك 1", "kind": "kiosk" }
```
الرد فيه `device_token` **مرة وحدة بس** (اخزنوه بالكشك). `kind` الافتراضي `pos`، والقيم `pos | kiosk` (الرد وقائمة الأجهزة فيها `kind` و`card_device_ref`). جهاز `kiosk` **ما بيقدر يدخل بالـPIN** (`401 INVALID_DEVICE_TOKEN`).

**جواب سؤالكم:** اخترنا **توكن الجهاز** (`X-Device-Token`) وليس رابط `/kiosk/<token>`: التوكن سرّي، بيتلغي (revoke)، وله حد معدل خاص. رابط الكشك بيضل `/kiosk/<أي شي>` بالفرونت؛ الجهاز بيعرّف حاله بالـheader. الـheader مسموح بالـCORS.

### 4.2 المسارات (كلها بـ`X-Device-Token`، بدون JWT)

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/public/kiosk/setup` | إعدادات الشاشة |
| POST | `/public/kiosk/orders` | إنشاء الطلب (+ header اختياري `Idempotency-Key`) |
| GET | `/public/kiosk/orders/:id` | الحالة (الفرونت يسأل كل ثانية حتى دقيقتين) |
| POST | `/public/kiosk/orders/:id/cancel` | الزبون لغى قبل ما يدفع |
| POST | `/public/kiosk/orders/:id/retry-payment` | إعادة محاولة بعد رفض البطاقة (إضافة) |

**توكن غلط/ملغي:** `401 KIOSK_DEVICE_INVALID`. **حدود:** `setup` 30/د، إنشاء الطلب 20/د، القراءة 150/د، الباقي 30/د لكل كشك.

#### `GET /public/kiosk/setup`
```json
{ "branch_code": "AB01", "branch_name": "عبدون", "restaurant_name": "…", "branding": { … } ,
  "currency_code": "JOD", "terminal": { "id": "uuid", "code": "T-03", "name": "كشك 1" },
  "payments": ["card"], "card_available": true, "idle_seconds": 60,
  "menu": { "...": "branch-menu بقناة kiosk" } }
```
- `payments` = `kiosk_payments` من الإعدادات. `card_available:false` ← جهاز البطاقة مش جاهز (خبّروا الزبون/الموظف قبل ما يبدأ).
- `idle_seconds` = `kiosk_idle_seconds` (30–600).

#### `POST /public/kiosk/orders`
```json
{ "order_type": "dine_in", "name": "سامي", "payment": "card",
  "lines": [ { "item_id": "uuid", "quantity": 2, "modifiers": [ { "group_id": "uuid", "option_id": "uuid" } ] } ] }
```
- `order_type`: `dine_in | takeaway`. `name` اختياري (60 حرف). `payment`: `card | counter` (لازم يكون ضمن `payments`).
- الأسعار والتوفّر والتعديلات بتتحقق من الـPOS نفسه (نفس كودات الأخطاء).
- الرد `201`:
```json
{ "id": "uuid", "order_no": "17", "status": "awaiting_payment", "payment": "card", "order_type": "takeaway", "name": "سامي",
  "total": "9.5000", "currency_code": "JOD", "decline_reason": null, "attempts": 1, "can_retry": false,
  "created_at": "…", "tracker_token": "…|null" }
```
- **`total` هو المبلغ الحقيقي** (من الـPOS: ضريبة، خدمة، عروض). اعرضوه للزبون، مش مجموع السلة المحلي. ممكن يختلف إذا أسعار قناة `kiosk` غير أسعار `dine_in/takeaway`.
- `order_no` = رقم الطلب اليومي (نفس الرقم اللي بيطلع بشاشة الجاهزية). 
- `tracker_token`: رابط صفحة الحالة العامة `/o/<token>` (QR على الإيصال). ممكن `null` لحظياً.
- `Idempotency-Key` (حتى 64 حرف): إعادة نفس الطلب (انقطاع شبكة) بترجع نفس الطلب بدون ما تعمل طلب ثاني.

#### `GET /public/kiosk/orders/:id` — الحالات
| `status` | معناها | شو يعمل الكشك |
|---|---|---|
| `awaiting_payment` | بانتظار جهاز البطاقة (`payment:"card"`) أو بانتظار الكاشير (`payment:"counter"`) | "ادفع على الجهاز" / "ادفع عند الكاشير برقم `order_no`" |
| `confirmed` | انقبض المبلغ، والطلب راح للمطبخ (بالبطاقة)، أو الكاشير دفعه (counter) | اعرض `order_no` واطبع الإيصال |
| `payment_declined` | البطاقة انرفضت (`decline_reason`) | `can_retry:true` ← زر "حاول مرة ثانية" (`retry-payment`) أو "ادفع عند الكاشير" أو إلغاء |
| `cancelled` | انلغى (الزبون، الموظف، انتهت المهلة، أو انلغى بالـPOS) | رجّع للشاشة الرئيسية |

- مهلة البطاقة **5 دقايق** من بداية المحاولة، ومهلة الدفع عند الكاشير **30 دقيقة**؛ بعدها `cancelled`.
- أقصى محاولات البطاقة **3** (`attempts`).

#### `POST /public/kiosk/orders/:id/cancel`
الحالات `awaiting_payment` / `payment_declined` ← `cancelled` (بينلغي كمان طلب الـPOS وعملية البطاقة). مرة ثانية على طلب ملغي ← `200` نفس الرد. طلب `confirmed` ← `409 KIOSK_ORDER_NOT_CANCELLABLE`. (إذا لحظتها البطاقة انقبضت بيرجع نفس الـ409 والطلب بيكمل.)

#### `POST /public/kiosk/orders/:id/retry-payment`
جسم اختياري `{ "payment": "card" | "counter" }` (الافتراضي `card`). مسموح بس على `payment_declined` بطاقة. `counter` يحوّل الطلب لدفع عند الكاشير (إذا مفعّل). أخطاء: `409 KIOSK_ORDER_NOT_RETRYABLE`، `422 KIOSK_RETRY_LIMIT`، `409 KIOSK_PAYMENT_UNAVAILABLE`.

### 4.3 الأخطاء
| الكود | HTTP | متى |
|---|---|---|
| `KIOSK_DEVICE_INVALID` | 401 | توكن الجهاز غلط/ملغي/مش كشك |
| `KIOSK_CART_EMPTY` | 422 | `lines` فاضية أو ناقصة |
| `KIOSK_PAYMENT_METHOD_NOT_ALLOWED` | 422 | طريقة الدفع مش ضمن `payments` (الرد فيه `allowed`) |
| `KIOSK_PAYMENT_UNAVAILABLE` | 409 | جهاز البطاقة مش جاهز/مش متصل — **ما بينعمل طلب** |
| `KIOSK_NOT_CONFIGURED` | 409 | ما في موظف خدمة للكشك بالإعدادات |
| `KIOSK_ORDER_NOT_FOUND` | 404 | الطلب مش لهالكشك |
| `KIOSK_ORDER_NOT_CANCELLABLE` | 409 | الطلب انقبض/انرسل للمطبخ |
| `KIOSK_ORDER_NOT_RETRYABLE` / `KIOSK_RETRY_LIMIT` | 409 / 422 | |
| `KIOSK_ORDER_NO_TOTAL` | 409 | تعذّر حساب المجموع |
| `POS_ITEM_UNAVAILABLE`, `POS_ITEM_NOT_SOLD`, `POS_ITEM_NO_PRICE`, `POS_MODIFIER_*` | 422 | كودات الـPOS للأصناف، بدون تغيير |
| `POS_NO_OPEN_SHIFT`, `POS_NO_OPEN_CASH_SESSION` | 409 | ما في وردية/جلسة صندوق مفتوحة على جهاز الـPOS اللي بينعمل عليه طلب الكشك |
| `QR_RATE_LIMITED` | 429 | |

### 4.4 إعدادات الكشك — `PUT /pos/qr/settings?branch_id=` (JWT، `pos.qr.manage`)
حقول جديدة (كلها اختيارية)، وبترجع كمان بـ`GET`:

| الحقل | القيم | ملاحظة |
|---|---|---|
| `kiosk_payments` | `["card"]` أو `["card","counter"]` (أو `["counter"]`) | افتراضي `["card"]` |
| `kiosk_idle_seconds` | 30–600 | افتراضي 60 |
| `kiosk_user_id` | uuid أو `null` | موظف الخدمة اللي بينعمل باسمه الطلب (لازم صلاحيات `pos.order.create/update/view` و`pos.payment.create`). `null` ← موظف الطلبات الأونلاين، بعدين موظف الـdirect mode |
| `kiosk_pos_terminal_id` | uuid أو `null` | جهاز POS عادي عليه وردية وجلسة صندوق مفتوحة. `null` ← جهاز الطلبات الأونلاين |
| `kiosk_card_provider` | `disabled` (افتراضي) / `mock` (للتجارب فقط، ممنوع بالإنتاج) / `connector` | |
| `kiosk_card_connector_code` | كود الـconnector | مطلوب مع `connector` (`422 KIOSK_CARD_CONNECTOR_REQUIRED`) |

أخطاء: `422 KIOSK_USER_INVALID`، `422 KIOSK_TERMINAL_INVALID`.

### 4.5 شاشات الموظف (JWT)
| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/pos/kiosk/orders?branch_id=&status=&limit=` | `pos.kiosk.view` | طلبات الكشك (+ `pos_order_id`, `card_txn_ref`, `paid_at`, `kitchen_sent_at`, `payment_recorded_at`, `pos_error`) |
| POST | `/pos/kiosk/orders/:id/card-result` | `pos.kiosk.manage` | `{ "result":"approved\|declined", "txn_ref"?, "auth_code"?, "reason"? }` ← لوكيل جهاز البطاقة. `409 KIOSK_ORDER_NOT_AWAITING_PAYMENT` |
| POST | `/pos/kiosk/orders/:id/cancel` | `pos.kiosk.manage` | `{ "reason": "…" }` |
| GET | `/pos/kiosk/devices?branch_id=` | `pos.kiosk.view` | أجهزة الكشك |
| PUT | `/pos/kiosk/devices/:terminalId` | `pos.kiosk.manage` | `{ "card_device_ref": "READER-01" \| null }` |

الصلاحيات الجديدة: `pos.kiosk.view` و`pos.kiosk.manage` (OWNER/GM/BRANCH_MANAGER الاثنين؛ CASHIER/SHIFT_SUPERVISOR/المحاسبين/AUDITOR عرض بس).
**`pos_error` غير فاضي** على طلب `confirmed` = البطاقة انقبضت بس تسليم المطبخ/تسجيل الدفعة بالـPOS فشل (بيعيد المحاولة كل 10 ثواني، حتى 30 مرة) — أظهروه للمدير.

### 4.6 الربط بالـPOS
- الطلب بينعمل بالـPOS بـ`order_type` المختار و`source_channel = kiosk`، وبيطلع بشاشة الـPOS كأي طلب (ملاحظة `KIOSK <كود الكشك> | الاسم`).
- **بالبطاقة:** الطلب "confirmed" بالـPOS بدون ما يروح للمطبخ؛ لما الجهاز يوافق ← ينرسل للمطبخ وبتتسجّل دفعة `card` (فاتورة، مخزون، محاسبة بالمسار العادي).
- **عند الكاشير (`counter`):** الطلب بيظهر بالـPOS (ملاحظة `PAY AT COUNTER`) والكاشير بيرسله للمطبخ وبيقبض؛ الكشك بيتحوّل `confirmed` لما الطلب ينقبض.
- إشعار "جاهز": طلب الكشك (بدون طاولة) بيطلع على شاشة الجاهزية `/public/qr/board` وبيشتغل `/public/qr/o/<tracker_token>`.

### 4.7 جهاز البطاقة (المزود)
- **غير محدد المزود بعد.** الباك فيه طبقة مزوّدين: `disabled` (افتراضي)، `mock` (تجارب)، و`connector` (أي جهاز/بوابة لها HTTP API عبر الـconnectors؛ لازم ٣ endpoints فعّالة: `card_start`, `card_status`, `card_cancel`).
- المطلوب منكم/من المالك: **اسم المزود وتوثيق الـAPI** لنبني الربط الفعلي (أو نعمل mapping بالـconnector).
- الباك ما بيشوف رقم البطاقة أبداً: بيبعت المبلغ للجهاز والجهاز بيرد بالنتيجة.

---

## 5. الخطافات (البند 7)
كانت موصولة أصلاً بالـPOS (فحصنا مواضع الاستدعاء): تحرير الطاولة عند الدفع/الإلغاء/النقل/الدمج/التحرير اليدوي، وإنشاء المتتبّع عند التأكيد، وإشعار "جاهز" (بما فيه الـKDS). **ما في شي ناقص.** الجلسة بتنسكّر فوراً، وكل 5 دقائق في فحص شبكة أمان.

## 6. المؤجّل / غير مبني
1. ربط جهاز بطاقة فعلي (ينتظر اسم المزود).
2. استرداد تلقائي إذا انقبضت البطاقة بعد ما انلغى الطلب (حالة سباق نادرة) — بيحتاج استرداد يدوي من المزود.
3. بقشيش، نقاط ولاء، ربط عميل على الكشك.
4. طباعة إيصال من الباك (استعملوا `tracker_token` أو الطباعة من الـPOS).
5. مسح اللغات/الترجمة للأخطاء (الرسائل بالإنجليزي والكود هو المرجع).

## 7. نسخة العقد
**Q1 v1.0 — 2026-11-09.** ابعتوا لنا بعد الاختبار لنأكد، وبعدها بتشيلوا شارة "غير مربوط بعد" عن المينو العام والكشك.
