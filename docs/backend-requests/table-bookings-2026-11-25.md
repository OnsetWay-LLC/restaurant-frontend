# طلبات للباك: حجوزات الطاولات، رابط الحجز، والتأكيد بالاتصال وواتساب (C1 DRC §9) — 2026-11-25

## 1) أسماء الحقول بقائمة الحجوزات 🟢 (للتوثيق)
`GET /direct/reservations` بترجع `guest_name` و`guest_phone` و`table_id` و`table_code`، والعقد كان مكتوب فيه `name` و`phone`. الواجهة صارت تقرأ الاتنين.
**المطلوب:** حدّثوا العقد بالأسماء الحقيقية، وثبّتوها.

## 2) قواعد الحجز برد التوفّر 🟡 (شغّالة على الـ mock)
السيرفر بيطبّق الإعدادات، وجرّبناه: أول حجز، والفاصل، والمدة، والحد 12، و80%، و60 دقيقة، و30 يوم، كلهم صح. بس `GET /public/direct/reservations/availability` **ما بيقول** الحد الأقصى ولا عدد الأيام. فصفحة الحجز ما بتعرف توقف زر «+» عند 12، ولا تعرض 30 يوم.
**المطلوب:** يرجع بالرد `max_party_size` و`advance_days` و`min_notice_minutes`.
**الـ mock** (`tools/dev-mock/booking-rules.mjs`): بيتعلّمهم من شاشة الإعدادات وبيضيفهم للرد. والواجهة كمان بتقرأ `max_party_size` من خطأ `DRC_PARTY_TOO_LARGE`.

## 3) معنى `close_time` 🟢 (للتأكيد)
السيرفر بيعتبره **وقت إغلاق**: آخر موعد = `close_time − duration_minutes` على شبكة الفواصل (23:00 و90 دقيقة ← آخر موعد 21:30). الواجهة صارت تسمّيه «وقت الإغلاق»، وبتعرض تحته آخر موعد. أكّدوا إنه هاد هو القصد.

## 4) رسالة تأكيد الحجز على واتساب 🔴 (شغّالة على الـ mock)
- **المالك** (أو اللي معه `drc.settings.manage`) بيكتب رسالة التأكيد بإعدادات الحجز، أو بيختار من 4 رسائل جاهزة بالـ 9 لغات. الرسالة فيها حقول بتتعبّى لكل ضيف: `{name} {phone} {restaurant} {date} {time} {people} {code} {table}`. اسم المطعم بيجي من هوية المينو.
- **الفريق** (`drc.reservation.manage`، بلوحة الإدارة وبشاشة «الحجوزات» بنقطة البيع) بيكبس «واتساب» جنب الحجز، فبيفتح واتساب على جهازه والرسالة جاهزة (`wa.me`). **ما بيبعث السيرفر إشي.** وفي زر «اتصال» كمان.

**المطلوب:**
- `GET /direct/reservation-message?branch_id=` ← `{ template, language, updated_at }`، بصلاحية `drc.reservation.manage`.
- `PUT /direct/reservation-message?branch_id=` `{ template (حتى 1000 حرف), language }`، بصلاحية `drc.settings.manage`.
- أو بدلهم: حقلين `whatsapp_message` و`whatsapp_language` بـ `/direct/reservation-settings`. بس انتبهوا إنه القراءة لازم تكون مسموحة للويتر.
- **الـ mock:** نفس المسارين بـ `tools/dev-mock/booking-rules.mjs`.

## 5) شاشة الحجوزات بنقطة البيع 🟡
نقطة البيع بتقرأ `GET /direct/reservations?branch_id&date`. بالعقد هاي بتحتاج `drc.reservation.manage`، والكاشير ما عنده. فالكاشير اللي واقف على الباب بيشوف «لا تملك صلاحية».
**المطلوب:** إما الكاشير ياخد قراءة الحجوزات (صلاحية `drc.reservation.view` جديدة)، أو endpoint لنقطة البيع `GET /pos/reservations?date`.

## 6) لاحقًا (مش مبني)
- حالة «مؤكَّد» بعد ما الزبون يرد.
- «وصل» و«لم يحضر» من نقطة البيع.
- الإرسال التلقائي بواتساب (WhatsApp Business API).
