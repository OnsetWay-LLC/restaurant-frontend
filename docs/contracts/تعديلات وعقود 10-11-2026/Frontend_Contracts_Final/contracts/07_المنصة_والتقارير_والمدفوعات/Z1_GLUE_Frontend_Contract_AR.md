# عقد الواجهة - Z1_GLUE (الربط بين الوحدات)

الأساس: `/api/v1`. المصادقة: Bearer JWT. التغييرات مصنّفة: **[إضافي]** لا يكسر الواجهة الحالية، **[سلوك]** تغيير سلوك يجب إبلاغ الواجهة به. لا يوجد أي تغيير **BREAKING** في الحقول أو المسارات الحالية.

## 1) إعدادات الربط
### GET /glue/settings
الصلاحية: `glue.settings.view`. الرد:
```json
{ "numbering_central": true, "posting_rules_enabled": false, "auto_cost_center_tagging": true,
  "branch_cost_center_fallback": false, "cost_center_sync": true, "rating_sink_enabled": true,
  "drc_unpaid_auto_cancel": true, "drc_unpaid_timeout_minutes": 30, "updated_at": null }
```
### PATCH /glue/settings
الصلاحية: `glue.settings.manage`. الجسم: أي مجموعة من الحقول أعلاه. `drc_unpaid_timeout_minutes` عدد صحيح 5..1440. الأخطاء: 400 تحقق، 403 صلاحية. [إضافي]

### GET /glue/status
الصلاحية: `glue.settings.view`. الرد: `numbering.wired_types[]` (doc_type, wired)، `numbering.expected`، `enforce_activation`، `ratings_pending_sync`، `cost_center_drift`، `unpaid_drc_orders`، `reservations_without_table`، `rule_events[]`. القيمة -1 تعني أن الجدول غير موجود. [إضافي]

### GET /glue/module-codes
أكواد الوحدات المستخدمة في التفعيل: POS, SAL, PUR, INV, TRF, HRM, ACC, DRC (مع الاسم العربي والإنجليزي وما تحميه). [إضافي]

## 2) مراكز التكلفة
### POST /glue/cost-centers/resync
`glue.settings.manage`. يصلح عدم التطابق بين مراكز التكلفة في الهيكل التنظيمي (N6) والمحاسبة (N7). الرد `{ "repaired": 3 }`.
### GET /glue/branch-cost-centers
قائمة: `branch_id, branch_code, cost_center_id, cost_center_code, cost_center_name_ar, cost_center_name_en`.
### PUT /glue/branch-cost-centers/:branch_id
الجسم `{ "cost_center_id": "uuid" }`. الأخطاء: 400 `COST_CENTER_NOT_FOUND` / `BRANCH_NOT_FOUND`.
### DELETE /glue/branch-cost-centers/:branch_id
يزيل المركز الافتراضي للفرع. الرد `{ branch_id, cleared: true }`.
ملاحظة سلوك: إنشاء/تعديل مركز في N6 أو N7 ينعكس تلقائياً على الآخر (نفس المعرّف). عند تعارض الكود يضاف لاحقة `@كود_الفرع`. حذف مركز مستخدم في القيود يرجع `COST_CENTER_IN_USE`. [سلوك]

## 3) ترقيم المستندات المركزي [سلوك]
عند `numbering_central = true` (الافتراضي) تأخذ مستندات المبيعات والمخزون والتحويلات والمشتريات أرقامها من إعدادات الترقيم (`/document-numbering/settings`) لـ 16 نوعاً. قد يتغير شكل الرقم الظاهر (البادئة/الطول/إعادة التصفير). الأرقام متتابعة بلا فجوات. سندات المخزون التي لها `number_prefix` خاص تبقى بترقيمها. سندات المبيعات من نوع RECEIPT/REFUND تستخدم رقم السند المركزي. إيقاف المفتاح يعيد الترقيم القديم دون تعارض.

## 4) قواعد الترحيل [سلوك عند التفعيل]
`posting_rules_enabled = false` افتراضياً: لا تغيير. عند التفعيل تُجرَّب القواعد النشطة للأحداث `sal.invoice`، `pur.invoice` (فواتير بضاعة فقط)، `hr.payroll` (دفعة فرع أم واحد)، `cash_voucher.payment`، `cash_voucher.receipt`، وإذا لم تطابق قاعدة تُرحَّل القيود الثابتة كالسابق.

## 5) التفعيل (Activation) [سلوك عند التفعيل]
إذا كان `enforce_activation` مفعلاً في إعدادات المنظمة وكانت الوحدة غير مفعلة للفرع في التاريخ المعني: HTTP 403
```json
{ "code": "MODULE_NOT_ACTIVE", "message": "...", "module_code": "SAL" }
```
تُطبَّق على: فتح طلب POS، مستندات المبيعات، المشتريات، سندات المخزون والجرد، التحويلات، دورة الرواتب، القيد اليدوي، طلب/حجز القنوات المباشرة.

## 6) تقييمات المنصات
لا مسار جديد. تقييمات منصات التوصيل تُنقل تلقائياً إلى وحدة التقييمات (قناة = رمز المنصة، المرجع الخارجي = رقم طلب المنصة) كل 5 دقائق. `GET` الخاص بالتقييمات الحالي يعرض السجلات الجديدة. [إضافي]

## 7) الطلبات الأونلاين غير المدفوعة
### تفاصيل الطلب (موجود)
حقل جديد `payment_expires_at` (ISO أو null) في تفاصيل طلب القنوات المباشرة. [إضافي]
### POST /direct/orders/actions/expire-unpaid
الصلاحية `drc.order.manage` وتتطلب نطاق كل الفروع. الرد:
```json
{ "enabled": true, "timeout_minutes": 30, "checked": 4, "cancelled": 3,
  "skipped": [ { "order_id": "uuid", "order_no": "DRC-..", "reason": "..." } ] }
```
الأخطاء: 403 `ALL_BRANCHES_SCOPE_REQUIRED`. الإلغاء التلقائي يضع سبب "Payment timeout (auto)".

## 8) ربط الحجز بالطاولة
الصلاحية لكل المسارات: `drc.reservation.manage`.

- `PUT /direct/reservation-settings?branch_id=` (موجود): حقول جديدة `table_binding` (bool، افتراضي true)، `table_buffer_minutes` (0..120)، `no_show_grace_minutes` (0..240، 0 = لا عدم حضور تلقائي). [إضافي]
- التوفر العام: كل خانة تحتوي الآن `tables_left` (عدد الطاولات المناسبة الشاغرة) و`available` تتطلب وجود طاولة. [سلوك]
- إنشاء الحجز (عام): يختار أصغر طاولة تتسع للمجموعة. الأخطاء: 409 `DRC_NO_TABLE_AVAILABLE`. [سلوك]
- `GET /direct/reservations` (موجود): حقلان جديدان `table_id`, `table_code`. [إضافي]
- `GET /direct/reservations/floor?branch_id=&at=&horizon_minutes=` الرد:
```json
{ "branch_id": "", "at": "", "horizon_minutes": 120,
  "tables": [ { "table_id": "", "code": "T1", "seats": 4, "section": null, "table_status": "free",
                "state": "free|reserved_soon|reserved_now|seated", "reservation": null } ],
  "unassigned": [ ] }
```
- `POST /direct/reservations/:id/table` الجسم `{ "table_id": "uuid", "allow_undersized": false }` - ينقل الحجز لطاولة. الأخطاء: `DRC_TABLE_NOT_FOUND`, `DRC_TABLE_UNAVAILABLE`, `DRC_TABLE_TOO_SMALL`, `DRC_TABLE_BUSY`, `DRC_RESERVATION_NOT_EDITABLE`.
- `DELETE /direct/reservations/:id/table` - يحرر الطاولة.
- `POST /direct/reservations/:id/seat` الجسم اختياري `{ "table_id", "force": false }` - يجلس الضيوف (status = seated). الأخطاء: `DRC_TABLE_REQUIRED`, `DRC_TABLE_OCCUPIED` (الطاولة مشغولة في POS) ما لم `force`.
- `POST /direct/reservations/:id/no-show` ، `POST /direct/reservations/:id/complete` - يغلقان الحجز ويحرران الطاولة.
- `POST /direct/reservations/actions/auto-assign` الجسم `{ "branch_id" }` الرد `{ "assigned": 2, "still_unassigned": [ { "reservation_id", "code", "party_size", "starts_at" } ] }`.
- مهمة خلفية كل دقيقة: الحجز بحالة `booked` بعد `starts_at + no_show_grace_minutes` يصبح `no_show`. [سلوك]

كل الردود الخاصة بالحجز (`ReservationTableView`): `id, code, status, party_size, starts_at, ends_at, guest_name, guest_phone, notes, table_id, table_code, table_source (auto|staff), seated_at`.

## 9) الصلاحيات الجديدة
`glue.settings.view` (OWNER, GENERAL_MANAGER, CFO, ACCOUNTANT, HQ_ACCOUNTANT, AUDITOR) و`glue.settings.manage` (OWNER, GENERAL_MANAGER, CFO).
