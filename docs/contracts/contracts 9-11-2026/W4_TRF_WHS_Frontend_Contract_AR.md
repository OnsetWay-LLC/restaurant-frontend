# عقد الواجهة — W4_TRF_WHS (التحويلات · المستودعات · المخزون)

كل المسارات تحت `/api/v1`. الأخطاء بصيغة `{ code, message, ... }`. الأرقام المالية نصوص بأربع خانات عشرية. كل ما يلي **إضافي (additive)** إلا إذا ذُكر غير ذلك — لا يوجد أي تغيير BREAKING.

## 1. تغييرات على مسارات موجودة (additive)

| المسار | التغيير |
|---|---|
| `PUT /approvals/policies` | كل مستوى في `levels[]` يقبل اختيارياً `min_amount` و`max_amount` (رقم حتى 3 خانات). المستوى يُطبَّق على المستند عندما `min_amount <= القيمة < max_amount`. بدون حدود = يُطبَّق دائماً. الخطأ `422 APPROVAL_LEVEL_RANGE_INVALID` إذا min >= max. |
| `GET /approvals/policies` | كل مستوى يعيد `min_amount` / `max_amount` (نص أو null). |
| تفاصيل/قائمة التحويل (`/transfers/requests…`) | حقلان جديدان: `estimated_value` (نص، قيمة الطلب المقدّرة وقت التقديم، null قبله) و`parent_approval_roles` (مصفوفة أو null). |
| `approval.levels` في تفاصيل التحويل و`/approvals/inbox` | تعكس سلسلة الاعتماد **الفعلية** لهذا الطلب: مستويات السياسة المناسبة للقيمة + مستوى «اعتماد الفرع الأم» إن وُجد (اسمه `Parent branch approval`). عدد المستويات قد يختلف بين طلب وآخر. |
| `POST /transfers/requests/:id/actions/submit` | قد تكون النتيجة `pending_approval` حتى لو كانت السياسة «بدون اعتماد»، إذا كان التحويل بين فرعين وقاعدة اعتماد الفرع الأم مفعّلة. |

أخطاء المخزون الجديدة على `POST /inventory/movements` وسندات التحويل والجرد: `403 WAREHOUSE_ACCESS_DENIED` و`422 ITEM_NOT_ALLOWED_IN_WAREHOUSE`. وقد يصبح الرصيد السالب مرفوضاً (`409 INSUFFICIENT_STOCK`) إذا منعه المستودع.

## 2. إعدادات التحويل (FR-TRF-004/005/016)

- `GET /transfers/settings` — `trf.settings.view` (tenant)
- `PATCH /transfers/settings` — `trf.settings.configure` (tenant)

```json
{
  "require_parent_approval": false,
  "parent_approval_role_codes": ["BRANCH_MANAGER"],
  "escalation_enabled": true,
  "approval_remind_after_hours": 24,
  "approval_escalate_after_hours": 48,
  "variance_escalate_after_hours": 72,
  "variance_escalate_2_after_hours": 168,
  "variance_bearer": "source",
  "recurring_enabled": true,
  "suggestions_enabled": true
}
```
القيم الافتراضية كما أعلاه (قاعدة الفرع الأم **مغلقة** افتراضياً). `variance_bearer`: `source | destination | split`. أخطاء: `ESCALATION_HOURS_INVALID`، `UNKNOWN_ROLE`.

شاشة مقترحة: «إعدادات التحويل» (مفتاح تفعيل اعتماد الفرع الأم + الأدوار، مهل التصعيد، من يتحمل الفروقات). شاشة تحديد حدود المستويات تُضاف لشاشة سياسات الاعتماد الحالية (حقلا من/إلى بالدينار).

## 3. التصعيد والفروقات العالقة (FR-TRF-016)

- `GET /transfers/pending-variances?branch_id=` — `trf.pending_variance.view` (any)
- `POST /transfers/escalations/run` — `trf.settings.configure` (تشغيل يدوي، يعيد العدّادات)

صف الاستجابة:
```json
{ "kind": "variance|approval", "transfer_id": "", "transfer_number": "", "source_branch_id": "", "destination_branch_id": "", "status": "in_transit", "pending_since": "", "age_hours": 80, "pending_qty": "3.0000", "escalation_level": 1, "is_critical": false }
```
`is_critical=true` (المستوى 2) = «متأخر جداً» بتمييز بصري. `kind=approval` يظهر فقط بعد أول تصعيد. المهمة تعمل كل 15 دقيقة تلقائياً. الإشعارات تستخدم **الأنواع الحالية** (`transfer.pending_approval` و`transfer.variance_to_classify`) والنص التوضيحي في `params.reason` (مثل «Waiting 30h» / «Very late: unclassified for 170h») — لا نوع إشعار جديد. صلاحية `trf.escalation.receive` تستلم تصعيد المستوى الثاني (المدير العام).

## 4. سياسة التسعير وDue-To / Due-From (FR-TRF-017/018/019)

- `GET /transfers/pricing-policy` — `trf.pricing_policy.view`
- `PUT /transfers/pricing-policy` — `trf.pricing_policy.configure`
  `{ "pricing_method": "actual_cost|markup_percent", "markup_percent": 10, "source_branch_id"?: "", "destination_branch_id"?: "" }`
  بدون الفرعين = السياسة العامة؛ بالفرعين معاً = استثناء لزوج فروع (يتغلّب على العامة). لا سياسة = بالتكلفة الفعلية. الأخطاء: `MARKUP_REQUIRED`، `PRICING_SCOPE_INVALID`، `BRANCH_NOT_FOUND`. التغيير يسري على التحويلات الجديدة فقط.
- `DELETE /transfers/pricing-policy/:id` → 204
- `GET /transfers/intercompany?status=open|settled&branch_id=` — `trf.intercompany.view` → `{ items[], balances[] }`

صف `items`: `transfer_number, voucher_number, due_from_branch_(id|name)` (الفرع المصدر: مستحق له) و`due_to_branch_(id|name)` (الفرع الوجهة: مستحق عليه)، `pricing_method, markup_percent, cost_value, transfer_value, returned_value, written_off_cost, written_off_borne_by_source, net_due, status, settled_at`. `balances`: مجموع المفتوح لكل زوج فروع.
- `POST /transfers/intercompany/:id/settle` `{ "note"?: "" }` → 204 — `trf.intercompany.settle`.

ملاحظة: هذا دفتر مساعد/تقرير. القيد المحاسبي بين الدفاتر ما زال بالتكلفة عبر الحسابات الجارية الحالية؛ ترحيل هامش سعر التحويل محاسبياً **مؤجّل** (يحتاج مفتاح ربط من ACC).

## 5. التحويلات المتكررة (FR-TRF-025)

- `GET /transfers/recurring` — `trf.recurring.view`
- `POST /transfers/recurring` → 201 — `trf.recurring.manage`
  `{ "name": "", "template_id": "", "frequency": "daily|weekly|monthly", "weekday": 1, "day_of_month": 5, "start_on": "YYYY-MM-DD", "end_on"?: "", "auto_submit"?: false }` (`weekday` 0=الأحد…6 للأسبوعي إلزامي؛ `day_of_month` 1..28 للشهري إلزامي)
- `PATCH /transfers/recurring/:id` (name, frequency, weekday, day_of_month, next_run_on, end_on, auto_submit, is_active)
- `DELETE /transfers/recurring/:id` → 204
- `POST /transfers/recurring/:id/run` → `{ recurring_id, transfer_id, transfer_number, submitted, error }`

الصف: `name, template_name, frequency, weekday, day_of_month, next_run_on, end_on, auto_submit, is_active, last_run_at, last_transfer_id, last_error`. كل تشغيل ينشئ مسودة تحويل عادية (وتُقدَّم تلقائياً إن `auto_submit`) فتمر بفحص التوافر والاعتماد المعتاد. الأخطاء: `TEMPLATE_NOT_FOUND`، `WEEKDAY_REQUIRED`، `DAY_OF_MONTH_REQUIRED`، `START_IN_THE_PAST`، `END_BEFORE_START`، `RECURRING_NOT_FOUND`.

## 6. اقتراحات التحويل من حدود إعادة الطلب (FR-TRF-028)

- `GET /transfers/suggestions?status=open|converted|dismissed|expired` — `trf.suggestion.view`
- `POST /transfers/suggestions/generate` → `{ created, expired }` — `trf.suggestion.manage` (المهمة تعمل تلقائياً أيضاً)
- `POST /transfers/suggestions/convert` `{ "suggestion_ids": [] }` → 201 `{ transfers: [{ id, transfer_number, lines }] }` (مسودة لكل زوج مصدر/وجهة؛ الصلاحية + نطاق الفرع كإنشاء طلب تحويل)
- `POST /transfers/suggestions/:id/dismiss` → 204

الصف: `item_sku, item_name, source_warehouse_name, destination_warehouse_name, suggested_qty, source_available_qty, status, transfer_id`. تنتهي صلاحية الاقتراح تلقائياً عند إغلاق تنبيه إعادة الطلب. أخطاء: `SUGGESTION_NOT_OPEN`، `SUGGESTION_NOT_FOUND`.

## 7. الحجز والمتاح للوعد (FR-INV-010)

- `POST /inventory/reservations` → 201 — `inv.reservation.create` (scope any)
  `{ "item_id", "warehouse_id", "qty", "uom_id"?, "source_type", "source_ref_id"?, "notes"?, "expires_at"? }`
- `GET /inventory/reservations?item_id&warehouse_id&status&source_type&source_ref_id` — `inv.reservation.view` (حتى 500)
- `GET /inventory/reservations/:id`
- `POST /inventory/reservations/:id/release` و`/consume` `{ "qty"?: }` — `inv.reservation.manage` (بدون qty = كل المتبقي)
- `GET /inventory/available-to-promise?item_id&warehouse_id?` → صفوف `{ warehouse_id, warehouse_name, on_hand_qty, reserved_qty, transfer_reserved_qty, available_qty }`

الحجز **لا يحرّك مخزوناً**؛ هو احتجاز فقط (الكميات بالوحدة الأساسية). الحالات: `active | consumed | released | expired`. الأخطاء: `409 INSUFFICIENT_AVAILABLE_STOCK` (مع `available_qty`)، `409 RESERVATION_ALREADY_EXISTS`، `409 RESERVATION_NOT_ACTIVE`، `422 QTY_EXCEEDS_RESERVED`، `422 EXPIRY_IN_THE_PAST`، `422 INCOMPATIBLE_UOM`، `422 WAREHOUSE_NOT_RESERVABLE`، `404 RESERVATION_NOT_FOUND`.

## 8. قواعد المستودع (FR-WHS-003/004/005/006 · BR-WHS-12)

الصلاحيات تُفحص على فرع المستودع (مستودع المطعم الرئيسي يحتاج صلاحية على مستوى المطعم).

- `GET /inventory/warehouses/:id/rules` (`inv.warehouse.view`) و`PATCH …/rules` (`inv.warehouse.rules.manage`):
  `{ temp_min, temp_max, max_capacity, capacity_unit_id, allowed_items_mode: "off|warn|strict", allow_negative_stock }`
  درجتا الحرارة معاً أو لا شيء ومعنى `min < max`؛ `max_capacity` يتطلب `capacity_unit_id`. أخطاء: `TEMPERATURE_RANGE_INVALID`، `TEMPERATURE_RANGE_INCOMPLETE`، `CAPACITY_UNIT_REQUIRED`، `UNIT_NOT_FOUND`، `ALLOWED_ITEMS_EMPTY`، `SYSTEM_WAREHOUSE_LOCKED`، `WAREHOUSE_ARCHIVED`.
- الأصناف المسموحة: `GET/PUT /inventory/warehouses/:id/allowed-items` (`PUT { item_ids: [] }` يستبدل القائمة) و`DELETE …/allowed-items/:itemId` → 204. في وضع `strict` يُرفض **إدخال** صنف خارج القائمة (`422 ITEM_NOT_ALLOWED_IN_WAREHOUSE`)؛ `warn` يسجّل في السيرفر فقط؛ `off` افتراضي. عكس الحركات غير ممنوع.
- الإشغال: `GET /inventory/warehouses/:id/occupancy` → `{ max_capacity, capacity_unit_id, occupied, occupancy_percent, status: "ok|warning|full|not_configured", items_counted, items_not_convertible }` (warning عند 80%، full عند 100%؛ للعرض فقط ولا يمنع الاستلام).
- صلاحيات الوصول: `GET/POST /inventory/warehouses/:id/access-grants` (`inv.warehouse.access.view|manage`) `{ user_id, access_level: "view|operate", expires_at? }` — يعيد القائمة بعد الإضافة؛ `DELETE …/access-grants/:grantId` → 204. **المستودع الذي له منحة واحدة صالحة على الأقل يصبح مقيّداً**: فقط أصحاب `operate` يرحّلون عليه حركات يدوية/تحويل/جرد (`403 WAREHOUSE_ACCESS_DENIED`)؛ حركات نقطة البيع والمشتريات والإنتاج لا تتأثر. لا استثناء للمالك (يمنح نفسه).
- `allow_negative_stock=false` على المستودع يمنع الرصيد السالب حتى لو سمح به الصنف والإعداد العام (القيمة الافتراضية true = لا تغيير).

## 9. الصلاحيات الجديدة (seed 072)

`trf.settings.view|configure` · `trf.pending_variance.view` · `trf.escalation.receive` · `trf.pricing_policy.view|configure` · `trf.intercompany.view|settle` · `trf.recurring.view|manage` · `trf.suggestion.view|manage` · `inv.reservation.view|create|manage` · `inv.warehouse.rules.manage` · `inv.warehouse.access.view|manage`.
OWNER وGENERAL_MANAGER: الكل. BRANCH_MANAGER وINVENTORY_MANAGER: قواعد المستودع والاقتراحات والحجز والفروقات العالقة (INVENTORY_MANAGER يدير التكرار أيضاً). STOREKEEPER: عرض الاقتراحات/الفروقات والحجز. CFO وHQ_ACCOUNTANT: التسعير وتسوية Due-To/Due-From. ACCOUNTANT/AUDITOR: عرض.

## 10. مؤجَّل / غير مبني

- ترحيل هامش سعر التحويل وتسوية «خطأ العدّ» محاسبياً (يحتاج مفتاح ربط في ACC).
- حجز المخزون لا يُقرأ بعد من فحص التوافر عند تقديم التحويل ولا من نقطة البيع؛ يلزم ربط وحدة الإنتاج (PRD) باستدعاء reserve/consume.
- حساسات الحرارة، ومسح الباركود، وSSE لحظي — خارج النطاق.
