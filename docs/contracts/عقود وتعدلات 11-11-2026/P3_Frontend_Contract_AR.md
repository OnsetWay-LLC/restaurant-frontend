# عقد الواجهة P3 - إصلاحات متفرقة (A1, B1, E1, G1)

كل التغييرات **additive** (حقول جديدة أو أكواد خطأ أدق) إلا ما كُتب BREAKING. المسارات تحت `/api/v1`.

## 1) مشتركة: Idempotency-Key (كل الموديولات) - سلوك جديد
- نفس المفتاح + نفس المسار + طلب مختلف (body/query) => **409** `{ "code": "IDEMPOTENCY_KEY_REUSED" }`. لازم الواجهة تولّد مفتاح جديد لكل عملية جديدة، وتعيد نفس المفتاح فقط لإعادة محاولة نفس الطلب.
- لو الطلب فشل بخطأ تحقق (400/422) وصلّحتو، بتقدر تعيد المفتاح نفسه.

## 2) A1
- `PUT /units-of-measure/items/:id/base-unit`: أخطاء جديدة 409 `BASE_UNIT_ALREADY_LINKED` (الوحدة مربوطة كوحدة بديلة، احذف الربط أولاً)، 422 `CATEGORY_MISMATCH`.
- `GET /audit/events` و`/audit/my-activity` و`/audit/events/export`: `from`/`to` تاريخ حقيقي وإلا **422** `INVALID_DATE` (كان 500).
- `/audit/events` صار يعرض أحداث الموديولات: `ORG` (أقسام، مطعم، فروع، مراكز تكلفة)، `UOM`، `NUM` (ترقيم المستندات)، `GLU`، `NTF` (إعلانات)، `SAL`، `DLV`، `PAY` (مدفوعات + connectors)، `MKT`، `DIR`، `GEO`، `MAP`. أضيفوها لفلتر الموديول.
- `PUT /document-numbering/settings/:docType?year=2026` body `{ "next_number": 50 }`: صار يطبق على عدّاد السنة المطلوبة فقط. مع `year` ممنوع `prefix`/`digits` (422 `YEAR_SCOPE_NEXT_NUMBER_ONLY`) لأنهم لكل السنوات. بدون `year` نفس السلوك القديم (السنة الحالية).
- `PUT /glue/branch-cost-centers/:branch`: فرع أو مركز تكلفة غير موجود => **404** `BRANCH_NOT_FOUND` / `COST_CENTER_NOT_FOUND` (كان 400).

## 3) B1
- `POST /transfers/recurring/:id/run`: بعد التشغيل `next_run_on` بينتقل للموعد التالي إذا كان الجدول مستحق اليوم؛ إذا موعده بالمستقبل ما بتغير.
- `POST /transfers/requests/:id/actions/submit` خطأ 409 `INSUFFICIENT_STOCK`: كل عنصر في `shortages[]` صار فيه `line_id` (أول سطر للصنف) و`line_ids[]` (كل سطور الصنف).
- عكس سند مخزون: القيد الأصلي صار `status: "reversed"` مع `reversed_by_entry_id`، وقيد العكس فيه `reverses_entry_id`. الواجهة تعرض الربط من شاشة القيود.

## 4) E1
- عكس دفعة إنتاج (`POST /recipes/production/:id/reverse`): أمر الإنتاج المرتبط بيظهر فيه `warnings: ["PRODUCTION_BATCH_REVERSED"]` وسطر في `history` بـ`action: "batch_reversed"`، وتقرير `yield-trend` ما بيحسبه. حالة الأمر تبقى `closed`.
- `POST /recipes/:id/allergens/actions/apply-to-menu`: بدون نسخة معتمدة => **409** `NO_APPROVED_VERSION` والحساسيات في الصنف ما بتتغير. (كان 201 ويمسحها).
- `GET /recipes/:id/cost`: `cost_per_unit` = الإجمالي ÷ `yield_qty` (نفس مقسوم الإنتاج). `output_qty` بالرد صار = `yield_qty`. **تغيير أرقام** للوصفات اللي `total_output_qty` فيها مختلف عن `yield_qty` (BREAKING من ناحية القيم فقط، الشكل نفسه).
- `POST /recipes/:id/versions/:v/ingredients` وإنشاء النسخة بمكونات: نفس المكوّن مرتين => 409 `DUPLICATE_INGREDIENT` (`inventory_item_id` بالرد). عدّلوا الكمية بدل الإضافة.
- `POST /recipes/production-orders/:id/start`: نقص مخزون => 409 `INSUFFICIENT_STOCK` مع `shortages[] { inventory_item_id, item_name, required_qty, on_hand, shortage }`.
- `GET /recipes/:id/availability`: `menu_item_name` و`menu_item_names` ما عادوا فاضيين.

## 5) G1
- تجديد/إنشاء عقد: `base_salary` للموظف بيتغير بتاريخ بداية العقد الجديد، مش وقت التجديد (للعقود المستقبلية). ما في تغيير بالرد.
- `POST /hr/payroll-runs/:id/actions/calculate`: رد جديد فيه `skipped[]` (`employee_id, employee_code, full_name, branch_id, sheet_status, reason: "ATTENDANCE_NOT_APPROVED"`). الموظف بدون كشف حضور معتمد ينتخطى وبيكمل الباقي؛ اعرضوا قائمة المتخطّين بتنبيه. إذا ولا موظف معتمد: 422 `ATTENDANCE_NOT_APPROVED` مثل قبل.
- فصل المهام (إلا إذا `allow_self_approval` شغّال في إعدادات المحاسبة): 403 `SAME_APPROVER_BOTH_STAGES` لما نفس المستخدم يعمل مرحلتي الاعتماد (كشف شهري، إجازة، سلفة). 403 `SELF_APPROVAL_NOT_ALLOWED` لما مُنشئ إجراء تأديبي يوافق عليه (الرفض مسموح).
- `POST /attendance/monthly-sheets/:id/manager-approve` و`/hr-approve`: body اختياري `{ "reason": "نص" }`. لو الكشف فيه أيام مجدولة وما في أيام عمل ولا إجازة معتمدة ولا غياب مسجل => 422 `ZERO_WORKED_DAYS_REASON_REQUIRED` (الواجهة تطلب السبب وتعيد الإرسال). السبب بيرجع بحقل `zero_work_reason`.
- `POST /attendance/short-leave-conversion/run`: بيعالج بس موظفي الفرع المطلوب.

## 6) المؤجل
عدم احتساب الحجز في صرف المخزون، سجل تاريخ الرواتب (salary history)، عكس قيد إغلاق أمر الإنتاج عند عكس الدفعة، مواقع أخرى من تقارير E2E ذات أولوية منخفضة.
