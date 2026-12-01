# عقد الفرونت: القنوات المباشرة (API الزبون العام) + نداء الخدمة من الطاولة + الحجوزات (C1_DRC)

**التاريخ:** 2026-11-05 · **كله additive:** ما انغيّر ولا انحذف أي مسار أو حقل أو كود خطأ موجود (المسارات القديمة `/public/qr/s/:session/...` و`/pos/qr/...` و`/menu/...` شغالة متل ما هي). التغيير الوحيد بقاعدة البيانات: عمود جديد اختياري `pos_orders.source_channel` (`web` | `app`).
**تنبيه:** الكود انكتب بدون build ولا تشغيل على قاعدة حيّة؛ سجّلوا أي اختلاف عند أول تجربة.
البادئة لكل المسارات: `/api/v1`. المبالغ نصوص بأربع خانات (`"12.5000"`). الأخطاء: `{ "statusCode", "code", "message", ...حقول إضافية }`.

---

## 1. الصلاحيات الجديدة (seed 082) — للموظفين فقط
| الكود | OWNER | GM | BRANCH_MANAGER | SHIFT_SUPERVISOR | CASHIER | WAITER | محاسبين/CFO/AUDITOR |
|---|---|---|---|---|---|---|---|
| `drc.settings.manage` | نعم | نعم | - | - | - | - | - |
| `drc.order.view` | نعم | نعم | نعم | نعم | نعم | - | نعم |
| `drc.order.manage` | نعم | نعم | نعم | نعم | - | - | - |
| `drc.reservation.manage` | نعم | نعم | نعم | نعم | - | نعم | - |

كتالوج نداء الخدمة وإعداداته: `pos.qr.manage`. شاشة الكاشير/الويتر: `pos.qr.serve`. التقارير: `pos.qr.report` (موجودة أصلاً). مسارات `/public/...` ما بدها JWT.

## 2. جلسة الزبون
الهيدر: `Authorization: Bearer drc_...` (توكن معتم، مش JWT). ثلاث مستويات: **مفتوح** (بدون توكن)، **جلسة** (ضيف أو زبون)، **زبون فقط** (الضيف بياخد `403 DRC_LOGIN_REQUIRED`).

| # | المسار | الجسم | الرد |
|---|---|---|---|
| 1 | `POST /public/direct/auth/guest` | `{channel?:"web"\|"app", device_id?}` | `201 {access_token, refresh_token:null, access_expires_at, kind:"guest"}` (صلاحية 12 ساعة) |
| 2 | `POST /public/direct/auth/otp/request` | `{phone, locale?:"ar"\|"en"}` | `200 {sent:true, expires_in_seconds:300, resend_after_seconds:60}` |
| 3 | `POST /public/direct/auth/otp/verify` | `{phone, code(6 أرقام), channel?, device_id?, name?, consent_given?, merge_guest_token?}` | `200 {access_token, refresh_token, access_expires_at, expires_at, kind:"customer", customer{id,name,phone,email}}` |
| 4 | `POST /public/direct/auth/refresh` | `{refresh_token}` | `200` زوج جديد (القديم بيبطل) |
| 5 | `POST /public/direct/auth/logout` | - | `200 {revoked:true}` |

- التوكن 30 دقيقة، الـrefresh 30 يوم بيتبدّل كل مرة. رقم جديد بدون حساب: أول `verify` بيرجع `422 DRC_REGISTRATION_REQUIRED {fields:["name","consent_given"]}` والكود بيضل صالح؛ أعيدوا الطلب مع `name` و`consent_given:true`.
- `merge_guest_token`: سلة الضيف المفتوحة بتنتقل لجلسة الزبون الجديدة.
- الأخطاء: `DRC_OTP_INVALID` 422، `DRC_OTP_LOCKED` 429 (5 محاولات غلط)، `DRC_RATE_LIMITED` 429 (3 طلبات كود لكل رقم كل 10 دقايق)، `DRC_CUSTOMER_BLOCKED` 403، `DRC_UNAUTHENTICATED` 401، `DRC_SESSION_EXPIRED` 401، `CRM_INVALID_PHONE` 422.
- غير مبني: الدخول الاجتماعي.

## 3. المينو العام والتغطية (مفتوح)
| # | المسار | ملاحظات |
|---|---|---|
| 6 | `GET /public/menu/:branch_code?channel=&q=&category_id=&exclude_allergens=milk,nuts&include_unavailable=false` | القناة الافتراضية `delivery`، والمسموح أي قناة من الست (مثلاً `qr_order`). الرد: `{restaurant_name, branch{id,code,name,currency_code,latitude,longitude,accepts{delivery,pickup,dine_in,scheduled},min_prep_minutes,payment{cod,cod_max_amount,online},guest_checkout}, branding, menu, seo, json_ld, allergen_disclosure{required,country_code,notice}}` |
| 7 | `GET /public/direct/branches` | الفروع اللي بتقبل طلبات أونلاين |
| 8 | `GET /public/direct/branches/nearest?latitude=&longitude=` | `{nearest, branches[]}` مرتبة بالمسافة |
| 9 | `GET /public/direct/coverage?latitude=&longitude=&order_amount?&branch_code?` | `{covered, branch{code,distance_m,delivery_fee,eta_minutes,min_order_amount,zone_name}, fallback{type:"pickup",branch}\|null, branches[]}` — إذا ما حدا بيوصّل: عرض الاستلام من أقرب فرع |
| 10 | `GET /public/direct/offers?branch_code?` | عروض شغالة بدون كوبون: `[{code,name_ar,name_en,description,promo_type,valid_from,valid_to}]` |

- `branding` = **النسخة المنشورة فقط** (نفس شكل `/menu/branding` لكن **بدون** `updated_by_name` و`published_by_name`) أو `null`.
- `menu` = نفس `GET /menu/branch-menu` (أسعار، توفر، مجموعات إضافات، `allergens`, `calories`, `badge_labels`, `builder`...).
- `seo` = `{ [entity_id]: { ar|en: {title,description,slug,keywords[],noindex} } }` للفرع والفئات والأصناف؛ `json_ld` = JSON-LD جاهز (Restaurant/Menu/MenuItem) والفرونت بس بيرسمه.
- الفرع غير مفعّل أونلاين: `404 DRC_ONLINE_DISABLED`. فرع مش موجود: `404 BRANCH_NOT_FOUND`.

## 4. السلة وعرض السعر (جلسة: ضيف أو زبون)
| # | المسار | الجسم |
|---|---|---|
| 11 | `GET /public/direct/cart` | - |
| 12 | `PUT /public/direct/cart` | `{branch_code?, order_type?:"delivery"\|"pickup"\|"dine_in", address_id?, address?{label?,line1,line2?,city?,area?,building?,notes?,latitude,longitude}, scheduled_for?(ISO\|null), coupon_code?(\|null), notes?}` |
| 13 | `DELETE /public/direct/cart` | يفضّي السلة |
| 14 | `POST /public/direct/cart/lines` | `{item_id, quantity, modifiers?:[{group_id,option_id}], notes?}` |
| 15 | `PATCH /public/direct/cart/lines/:lineId` | `{quantity?, notes?}` |
| 16 | `DELETE /public/direct/cart/lines/:lineId` | - |
| 17 | `POST /public/direct/cart/quote` | نفس `GET cart` |

كل ردود السلة: `{id, branch_code, order_type, address_id, address, scheduled_for, coupon_code, notes, quote}`. **الأسعار من السيرفر فقط، الفرونت ما بيبعت سعر.**
`quote`: `{branch, order_type, channel, currency_code, scheduled_for, lines[{line_id,item_id,name,names,quantity,unit_price,modifiers_total,line_total,modifiers[{group_id,option_id,name,price_delta}],notes,image_url,allergens[],available}], subtotal, discount_total, delivery_fee, delivery_fee_discount, total, applied_promotions[], coupon{code,valid,reason_code}, delivery{zone_id,zone_name,eta_minutes,min_order_amount,below_min_order,amount_missing}, needs_address, allergens[], payment_options{cod{available,reason,max_amount},online{available,reason}}, issues[], warnings[], quote_hash}`.
- `issues[]` (كل عنصر `{code,message,line_id?,item_id?,...}`) بتمنع الدفع: `DRC_ITEM_UNAVAILABLE`, `DRC_ITEM_NOT_SOLD`, `DRC_MODIFIER_COUNT|INVALID|DUPLICATE`, `DRC_ADDRESS_OUT_OF_ZONE`, `DRC_BELOW_MIN_ORDER`, `DRC_ORDER_TYPE_DISABLED`, `DRC_SCHEDULING_DISABLED`, `DRC_SCHEDULE_TOO_SOON`, `DRC_SCHEDULE_TOO_FAR`, `DRC_ONLINE_DISABLED`.
- أخطاء مباشرة: `DRC_BRANCH_REQUIRED` 422 (اختاروا الفرع أولاً)، `DRC_CART_FULL`, `DRC_CART_LINE_NOT_FOUND` 404, `DRC_ADDRESS_NOT_FOUND` 404, `DRC_LOGIN_REQUIRED` (address_id للضيف: ابعتوا `address` كامل).
- `payment_options.cod.reason`: `COD_CAP_EXCEEDED` (فوق سقف الفرع) | `COD_DISABLED` | `NO_BRANCH`.
- الضريبة مش مضافة بالعرض؛ الفاتورة الضريبية بتصدرها الكاشير/POS. الكومبو مش مدعوم بالطلب الأونلاين (أصناف فقط).

## 5. إتمام الطلب
`POST /public/direct/checkout` (جلسة)
```json
{ "payment_method":"cod|online", "payment_token":"(للأونلاين: توكن البوابة، مش رقم بطاقة)", "idempotency_key":"8-64 حرف إلزامي",
  "expected_total":12.5, "guest":{"name":"...","phone":"..."}, "allergen_ack":true, "notes":"..." }
```
- `201` طلب كامل: `{id, order_no, status, order_status, branch{code,name}, channel, order_type, scheduled_for, eta_minutes, currency_code, subtotal, discount_total, delivery_fee, total, coupon_code, payment_method, payment_status, delivery_address, notes, tracker_token, created_at, lines[], invoice}`.
- `status` للزبون: `awaiting_payment | received | accepted | preparing | ready | completed | cancelled | rejected | payment_failed`. `payment_status`: `cod_due | pending | paid | failed | refunded`.
- نفس `idempotency_key` = نفس الطلب (بدون تكرار). الضيف لازم `guest{name,phone}`.
- القناة (`web`/`app`) من جلسة الزبون وبتنكتب على طلب الـPOS (`source_channel`).
- أخطاء: `DRC_CART_EMPTY` 409, `DRC_CART_INVALID` 422 (`issues[]`), `DRC_ADDRESS_REQUIRED` 422, `DRC_PRICE_CHANGED` 409 (بيرجع `quote` جديد), `DRC_ALLERGEN_ACK_REQUIRED` 422 (`allergens[]`), `DRC_COD_CAP_EXCEEDED` 422 (`max_amount,total`), `DRC_COD_DISABLED`, `DRC_ONLINE_PAYMENT_DISABLED`, `DRC_PAYMENT_TOKEN_REQUIRED`, `DRC_PAYMENT_DECLINED` 422 (السلة بترجع مفتوحة), `DRC_GUEST_CONTACT_REQUIRED` 422, `DRC_LOGIN_REQUIRED` 403, `DRC_CUSTOMER_BLOCKED` 403.
- إذا الـPOS ما قدر يستلم الطلب (ما في وردية مفتوحة مثلاً) الزبون بيشوف `received` والطلب بيندفع للـPOS تلقائياً (job كل 30 ثانية) أو يدوياً من الموظف.
- بوابة الدفع الحالية **mock**: التوكن `tok_success` ينجح، `tok_declined` يرفض.

| # | المسار | ملاحظات |
|---|---|---|
| 18 | `GET /public/direct/orders/:id` (جلسة) | طلب الزبون أو طلب جلسة الضيف؛ غيره `404 DRC_ORDER_NOT_FOUND` |
| 19 | `POST /public/direct/orders/:id/cancel` (جلسة) `{reason?}` | بس قبل ما المطبخ يبدأ؛ بعدها `409 DRC_CANNOT_CANCEL`. المدفوع أونلاين بيتسترد |
| 20 | `GET /public/direct/orders/track/:token` (مفتوح) | `{order_no,status,order_type,scheduled_for,eta_minutes,branch,created_at,poll_after_seconds:15}` بدون بيانات شخصية أو دفع؛ اعملوا polling |

## 6. حساب الزبون (زبون فقط)
| # | المسار | الجسم/الرد |
|---|---|---|
| 21 | `GET /public/direct/me` · `PATCH` | `{name?,email?,dob?,gender?}` |
| 22 | `GET /public/direct/me/addresses` · `POST` | `{label?,line1,line2?,city?,area?,building?,notes?,latitude,longitude}` — **الإحداثيات إلزامية** (400 بدونها). أول عنوان بيصير افتراضي |
| 23 | `PATCH /me/addresses/:id` · `DELETE` · `POST /me/addresses/:id/default` | الحذف بينقل الافتراضي لأقدم عنوان |
| 24 | `GET /public/direct/me/orders?page&limit` | `{page,limit,total,items[]}` (بدون lines) |
| 25 | `POST /public/direct/me/orders/:id/reorder` | يعبّي السلة من الطلب القديم بأسعار وتوفر اليوم: `{reorder_report{added[],skipped[{item_id,reason}],price_changed[{item_id,name,old_price,new_price}]}, cart}` |
| 26 | `GET /public/direct/me/favorites?branch_code=` · `PUT /:itemId` · `DELETE /:itemId` | مع `branch_code`: `price`, `available`, `unavailable_reason` الحاليين |
| 27 | `GET /public/direct/me/loyalty` | `{points{balance,tier,expiring_soon,...}, wallet{balance}}` |
| 28 | `GET /public/direct/me/reservations` | حجوزات الزبون |
فاتورة الطلب: `invoice` داخل `GET orders/:id` (`null` لحد ما الـPOS يصدرها).

## 7. إعدادات الأونلاين (موظفين)
`GET|PUT /direct/settings?branch_id=` (`drc.settings.manage`). حقول PUT (كلها اختيارية): `online_enabled, accept_delivery, accept_pickup, accept_dine_in, accept_scheduled, min_prep_minutes, schedule_max_days, cod_enabled, cod_max_amount (null = بدون سقف), online_payment_enabled, guest_checkout_enabled, require_allergen_ack, allergen_notice{ar,en}, pos_terminal_id, pos_user_id, auto_send_to_kitchen`. الفرع بدون صف: **الأونلاين مطفي**.
SEO: `PUT /direct/seo/:type/:id` (`type` = branch|category|item) `{locale:"ar"|"en", title≤70, description≤170, slug, keywords[], noindex}`، `DELETE ...?locale=`.
الطلبات: `GET /direct/orders?branch_id&status&unlinked=true&page&limit` و`GET /direct/orders/:id` (`drc.order.view`، فيهم `pos_order_id, pos_error, pos_attempts, guest_name, guest_phone`)، `POST /direct/orders/:id/push` (إعادة الإرسال للـPOS) و`/cancel` و`/reject {reason?}` (`drc.order.manage`).

## 8. نداء الخدمة من الطاولة (QR) — additive
الزبون بيمسح QR الطاولة (نفس `GET /public/qr/t/:tableQrToken/session` الحالي) وبياخد `sessionToken`؛ **المسارات القديمة** `/public/qr/s/:t/requests` و`/menu` و`/draft/...` ما تغيّرت.

**الزبون (بدون JWT):**
| # | المسار | الجسم/الرد |
|---|---|---|
| 29 | `GET /public/qr/s/:t/service-catalog` | `{table{id,code}, allow_note, items[{id,code,names{ar,en},icon_key,group_key,default_qty,max_qty}]}` — يرسم لوحة "وش تحتاج؟" |
| 30 | `POST /public/qr/s/:t/service-calls` | `{device_id?, items?:[{catalog_id,quantity 1-99}], call_waiter?:bool, note?}` (لازم صنف أو `call_waiter`) → `201 {table, calls[], created[{request_id,type,repeated}]}` |
| 31 | `GET /public/qr/s/:t/service-calls` | النداءات المفتوحة للطاولة: `[{id,type,status,note,lines[{code,names,icon_key,quantity}],created_at,acknowledged_at,answered_by(الاسم الأول),response_seconds}]` |
| 32 | `DELETE /public/qr/s/:t/service-calls/:requestId` | إلغاء |
- ضغطة مكررة بتزيد الكمية على نفس النداء المفتوح (بحد `max_qty`) ولا بتفتح نداء ثاني. أخطاء: `DRC_SERVICE_EMPTY`, `DRC_SERVICE_ITEM_NOT_FOUND` 422, `QR_SESSION_EXPIRED` 401, `QR_RATE_LIMITED` 429.

**الإدارة (`pos.qr.manage`):**
`GET /direct/service-catalog?branch_id=` · `POST /direct/service-catalog {branch_id, code(a-z0-9_), names{ar,en}, icon_key?, group_key?, default_qty?, max_qty?, sort_order?, is_active?}` · `PATCH /direct/service-catalog/:id` · `DELETE /direct/service-catalog/:id` · `POST /direct/service-catalog/seed-defaults {branch_id}` (مناديل، كاسات، صحون، أدوات الطعام، مياه، دلة قهوة، براد شاي، تمر) · `GET|PUT /direct/service-settings?branch_id=` `{ring_interval_seconds(5-600, افتراضي 15), escalate_after_seconds(10-3600, افتراضي 60), max_rings(افتراضي 40), allow_note}`. أخطاء: `DRC_SERVICE_CODE_EXISTS` 409, `DRC_SERVICE_NAMES_INVALID`, `DRC_SERVICE_QTY_INVALID`.

**شاشة الـPOS/الويتر (`pos.qr.serve`):**
- `GET /pos/service-calls?branch_id=` وSSE `GET /pos/service-calls/stream?branch_id=` (JWT بهيدر Authorization متل `/pos/qr/stream`، أول حدث فوراً). كل حدث `{branch_id, ring_interval_seconds, calls[]}` وكل نداء: `{id, table_id, table_code (رقم الطاولة), section_name, type, note, status, ringing, ring_count, is_red, press_count, created_at, lines[{code,names,icon_key,quantity}], assigned_*, answered_by_id, answered_by, acknowledged_at, response_seconds}`.
- **الرنين:** `ringing:true` طول ما النداء `pending`. السيرفر بيزيد `ring_count` كل `ring_interval_seconds` فبيوصل حدث جديد؛ الفرونت بيشغّل الصوت/الإشعار عند كل **زيادة بـ`ring_count`** أو نداء جديد، وبيوقفه لما `status` يصير `acknowledged`. بعد `escalate_after_seconds` بيصير `is_red:true` (أحمر) وبيوصل إشعار للمدير (`request_escalated`) بـ`GET /pos/qr/notifications`. بعد `max_rings` السيرفر بيوقف التكرار.
- `POST /pos/service-calls/:id/acknowledge` و`/resolve` → `200 {id,table_code,status,lines[],answered_by_id,answered_by,acknowledged_at,resolved_at,response_seconds}` (بتسجّل مين رد وكم ثانية). نفس القيم بتنكتب لو استعملتوا `/pos/qr/requests/:id/acknowledge|resolve` القديمة.
- التقارير (`pos.qr.report`): `GET /pos/service-calls/history?branch_id&from&to&tz&page&limit` و`GET /pos/service-calls/report?branch_id&from&to&tz` → `{overall{total,answered,unanswered,escalated,avg_seconds,max_seconds,p90_seconds}, per_waiter[{user_id,name,answered,avg_seconds,max_seconds}], per_hour[{hour,calls,avg_seconds}], items_requested[{code,names,times,total_quantity}]}`. `tz` الافتراضي `Asia/Amman`.

## 9. الحجوزات (RSV — نسخة أولى)
- إعدادات (`drc.settings.manage`): `GET|PUT /direct/reservation-settings?branch_id=` `{enabled(افتراضي false), slot_minutes, duration_minutes, open_time "HH:MM", close_time, max_party_size, advance_days, min_notice_minutes, capacity_percent}`.
- `GET /public/direct/reservations/availability?branch_code&date=YYYY-MM-DD&party_size` (مفتوح) → `{slots:[{time,starts_at,seats_left,available}], capacity_seats,...}`.
- `POST /public/direct/reservations` (جلسة) `{branch_code, starts_at(من الـslots), party_size, name?, phone?, notes?}` → `201 {id,code,status:"booked",party_size,starts_at,ends_at,...}`. الزبون المسجّل بيستغني عن الاسم والهاتف.
- `POST /public/direct/reservations/:code/cancel` `{phone?, reason?}` (صاحب الحجز أو الضيف بنفس الهاتف).
- موظفين (`drc.reservation.manage`): `GET /direct/reservations?branch_id&date&status`, `POST /direct/reservations/:id/cancel`.
- أخطاء: `DRC_RESERVATIONS_DISABLED` 404, `DRC_PARTY_TOO_LARGE` 422, `DRC_SLOT_INVALID` 422, `DRC_SLOT_FULL` 409, `DRC_RESERVATION_NOT_FOUND` 404, `DRC_RESERVATION_NOT_CANCELLABLE` 409.
- الحجز بيحجز **مقاعد مش طاولة محددة**؛ توسعة نموذج الطاولات جاية لاحقاً من صاحبة المشروع.

## 10. مؤجَّل / غير مبني
الدخول الاجتماعي، إشعارات الدفع للزبون (FR-DRC-015)، ويب-هوك بوابة الدفع و3-D Secure، SMS حقيقي (mock يسجّل بالـlog فقط)، تسجيل الدفع/التحصيل بالـPOS والمحاسبة (الطلب بينشأ بالـPOS غير مدفوع)، خدمة التوصيل كسطر بالـPOS وتتبع السائق للزبون (D1/D2)، الكومبو بالطلب الأونلاين، ترقيم صفحات المينو العام، تقرير ربحية القناة المباشرة وحملات الانتقال من المنصات، تعيين طاولة للحجز. الجلسات بجدول `drc_sessions` (جدول جلسات الموظفين مربوط بـ`sec_users`).
