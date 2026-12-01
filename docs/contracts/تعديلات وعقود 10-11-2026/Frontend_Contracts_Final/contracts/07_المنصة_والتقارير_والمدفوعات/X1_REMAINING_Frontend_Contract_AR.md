# ملحق عقد الواجهة - X1_REMAINING (2026-11-10)

الرمز: [إضافي] = لا يكسر الواجهة الحالية. [تغيير سلوك/BREAKING] = يحتاج تعديل في الواجهة.

## POS
1. `POST /pos/orders` [إضافي]: حقول جديدة اختيارية `acknowledge_table_hold` (boolean) و`reservation_id` (uuid، تتطلب `table_id` وإلا 422 `POS_RESERVATION_NEEDS_TABLE`). الاستجابة قد تحتوي `table_hold` (حجز قريب على الطاولة) و`customer_warning`.
2. [تغيير سلوك/BREAKING] وضع الطاولة `confirm`/`block` يعيد 409 `POS_TABLE_RESERVED` (الافتراضي `warn` لا يمنع). على الواجهة عرض تأكيد ثم إعادة الإرسال مع `acknowledge_table_hold:true`. أخطاء أخرى: `POS_RESERVATION_NOT_FOUND`, `POS_RESERVATION_NOT_ACTIVE`, `POS_RESERVATION_OTHER_TABLE`.
3. [تغيير سلوك/BREAKING] العميل المحظور (الافتراضي `block`): ربط العميل بالطلب (create/PATCH) والدفع بـ on_account/credit/cheque/wallet/loyalty_points يعيد 422 `POS_CUSTOMER_BLACKLISTED`. الاستثناء بصلاحية `pos.blacklist.override`.
4. `GET /pos/tables/floor` [إضافي]: حقل `reservation_hold` لكل طاولة.
5. `GET /public/qr/t/:token/session` [إضافي]: `reserved_soon`, `reserved_from` للطاولة الفارغة.
6. الإعدادات `PATCH /glue/settings` [إضافي]: `pos_table_hold_mode` (off|warn|confirm|block)، `pos_table_hold_minutes` (5..240)، `crm_blacklist_mode` (off|warn|block)، `journal_numbering_central`.

## CRM
7. `GET /crm/consent` [إضافي] صلاحية `crm.consent.view` (الكاشير).
8. `GET /customers/:customerId/audit` و`GET /crm/audit` [إضافي] صلاحية `crm.audit.view`، فلاتر وترقيم صفحات.
9. `PATCH /customers/:customerId/preferences/:preferenceId` [إضافي] صلاحية `crm.preference.manage`. أخطاء: `CRM_PREFERENCE_NOT_FOUND`, `CRM_PREFERENCE_DUPLICATE`, `CRM_SEVERITY_ONLY_ALLERGY`.
10. [تغيير سلوك/BREAKING] المحفظة: المبالغ تُعرض بخانات عملة المطعم (3 للدينار الأردني بدل 4) ويُضاف `currency_decimals`. الإدخال بأكثر من الخانات المسموحة يعيد 422 `CRM_WALLET_AMOUNT_PRECISION`.

## الإنتاج
11. `POST /recipes/production-orders/:id/pick-lines/:lineId/pick` [إضافي]: `batches:[{batch_id,qty}]`, `confirm_deviation`, `allow_expired`. صلاحية `prd.pick.override` (403 `PICK_OVERRIDE_NOT_ALLOWED`). أخطاء: `BATCH_NOT_FOUND`, `BATCH_BLOCKED`, `BATCH_EXPIRED`, `INSUFFICIENT_BATCH_STOCK`, `PICK_BATCH_DUPLICATE`, `PICK_BATCH_QTY_TOO_HIGH`, `PICK_DEVIATION_NOT_CONFIRMED`, `OVERRIDE_REASON_REQUIRED`. خطوط الطلب تعيد `override_batches` وغيرها. الاستجابة قد تحتوي `warnings`.
12. [تغيير سلوك] رقم سطر غير صحيح يعيد 404 قبل محاولة PIN.
13. عرض التوفر (auto-86) والحساسية [إضافي]: `recipe_names` (وللتوفر `menu_item_names`).

## Kiosk
14. [تغيير سلوك/BREAKING] `POST /pos/kiosk/orders/:id/card-result` بنتيجة approved على طلب ملغى كان 409 والآن 200 مع `refund_status` و`refund_note`.
15. `GET /pos/kiosk/orders` [إضافي]: فلتر `refund_status` (any|pending|refunded|manual_required|failed|resolved) وحقول `refund_status, refund_note, refund_attempts, late_approval_at`.
16. `POST /pos/kiosk/orders/:id/refund-retry` و`POST /pos/kiosk/orders/:id/refund-resolved {note}` [إضافي] صلاحية `pos.kiosk.manage`. أخطاء: `KIOSK_REFUND_NOT_RETRYABLE`, `KIOSK_REFUND_NOT_PENDING`.
17. `GET /glue/status` [إضافي]: `kiosk_refunds_open`, `tables_with_booking_next_4h`.

## المحاسبة
18. [تغيير سلوك/BREAKING] ترقيم القيود اليومية: الشكل الجديد `JE-2026-000346` بدل `JE-000346` (الافتراضي مفعّل). الواجهة يجب ألا تفترض الصيغة القديمة. للتراجع: `journal_numbering_central=false`.
19. قواعد الترحيل لتحويلات المخزون (`trf.transfer`) والرواتب متعددة الفروع [إضافي] - لا تغيير على الواجهة.

## ملاحظة
الصلاحيات الجديدة تحتاج إعادة تسجيل دخول بعد تشغيل seed 098.
