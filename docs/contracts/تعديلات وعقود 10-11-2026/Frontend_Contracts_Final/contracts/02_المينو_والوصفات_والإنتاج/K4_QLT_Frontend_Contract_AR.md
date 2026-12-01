# عقد واجهة وحدة الجودة (QLT) — K4_QLT

الأساس: `/api/v1/quality/...` — كل المسارات تحتاج `Authorization: Bearer`. الأخطاء بالشكل `{code, message}`. الكل **إضافي (additive)**؛ لا تغيير BREAKING على أي مسار قائم. الاستثناء الوحيد المطلوب من الواجهة: عرض 5 أنواع إشعارات جديدة (انظر القسم 12).
التواريخ التشغيلية بتوقيت الفرع (`branches.timezone_code`). المبالغ نصوص بأربع خانات عشرية.

## 1) الإعدادات
- `GET /quality/settings` (qlt.settings.view) / `PUT` (qlt.settings.configure): `variance_review_threshold_pct, waste_repeat_count, waste_repeat_days, complaint_pattern_count, complaint_pattern_days, compliance_alert_threshold, compliance_alert_window, compliance_default_tolerance_pct, haccp_overdue_grace_minutes`.

## 2) الهدر (FR-QLT-002)
- `GET /quality/waste-reasons?active_only=true` (qlt.waste_reason.view) — `{id, code, name_ar, name_en, stages[], is_active, sort_order}`. الأسباب الافتراضية: spoilage, expired, prep_error, overproduction, dropped_broken, customer_return, other.
- `POST /quality/waste-reasons`، `PUT /quality/waste-reasons/:id` (qlt.waste_reason.configure). المراحل: receiving, storage, prep, cooking, service, expiry.
- `GET/PUT /quality/waste-policy` (view/configure): `PUT {branch_id?, approval_threshold}` — بدون branch_id = الافتراضي لكل الفروع.
- `POST /quality/waste-logs` (qlt.waste_log.create):
  `{branch_id, warehouse_id, batch_id, stage, reason_code, qty, location_id?, production_order_id?, production_ref_type?('rcp_production'|'prd_order'), notes?, client_generated_id?}`
  - **القيمة لا تُرسل أبدًا** (400 إن أُرسلت): تُحسب `qty × تكلفة الدفعة`. الكمية بوحدة الأساس للصنف.
  - الاستجابة: السجل مع `unit_cost, cost_value, status` (`approved` أو `pending_approval` إذا تجاوزت القيمة حد الفرع؛ لا يُخصم المخزون حتى الاعتماد).
  - `client_generated_id` (8–64 حرف) يجعل الإعادة (offline/KDS) آمنة: نفس الاستجابة بلا تكرار.
  - أخطاء: 422 `VALIDATION_ERROR` (سبب خارج القائمة / مرحلة غير مسموحة للسبب)، 422 `INSUFFICIENT_BATCH_QTY` (`qty_in_batch`)، 404 `BATCH_NOT_FOUND`.
- `GET /quality/waste-logs?branch_id&status&stage&reason_code&item_id&batch_id&from&to&limit&offset` → `{items, total, by_reason, total_value}` (by_reason للمعتمد فقط). `GET /quality/waste-logs/:id`.
- `POST /quality/waste-logs/:id/actions/approve` (qlt.waste_log.approve) بدون body؛ `.../reject` و `.../void` (qlt.waste_log.void) بـ `{reason}`.
  - 403 `SEGREGATION_OF_DUTIES_VIOLATION` إذا كان المعتمِد هو المنشئ والقاعدة مفعّلة. عند الاستثناء يظهر `self_approved: true` (أبرزوه في التقارير).
  - 409 `WASTE_NOT_PENDING` / `WASTE_NOT_APPROVED`. الحذف `DELETE` → 409 `WASTE_LOG_CANNOT_BE_DELETED` (العكس فقط عبر void وقيد معاكس للمخزون).

## 3) HACCP (FR-QLT-007)
- القوالب: `GET/POST /quality/haccp/templates`، `PUT .../:id` `{branch_id, name, interval_minutes(5..10080)}`.
- نقاط التحكم: `GET/POST /quality/haccp/control-points`، `PUT .../:id`: `{branch_id, template_id?, code, name, kind(fridge|freezer|oven|chiller|hot_hold|other), min_temp?, max_temp?, interval_minutes?}` — حد واحد على الأقل. الإنشاء/التعديل يحتاج qlt.haccp.configure، القراءة qlt.haccp_check.view.
- `POST /quality/haccp/temperature-logs` (qlt.haccp_check.create): `{control_point_id, reading, notes?, source?('manual'|'sensor'), corrects_log_id?, client_generated_id?}` → `status: normal | breach`. القراءة الحرجة تُنشئ تنبيه `critical` تلقائيًا.
- `GET /quality/haccp/temperature-logs?branch_id&control_point_id&status&from&to&limit&offset` مرتبة زمنيًا؛ `&format=csv` يعيد `{format, total, csv}` للتصدير الرقابي (اسم المنفّذ ونقطة التحكم).
- التعديل/الحذف (`PUT|PATCH|DELETE /temperature-logs/:id`) → 409 `READING_IMMUTABLE`؛ التصحيح بقراءة جديدة مع `corrects_log_id`.
- تنبيه `haccp_overdue` (warning) تلقائي عند تأخر الفحص عن الجدول + مهلة السماح.

## 4) التتبع (FR-QLT-005) — qlt.traceability.view
- `GET /quality/trace/batches/:id/forward?depth=1..5` → `{batch, state('consumed'|'not_consumed'), has_more, orders[], productions[], other_uses[]}`؛ `orders[]`: `order_id, branch_id, business_date, daily_no, line_id, item_name, qty, depth`. الفروع خارج نطاق المستخدم تُستبعد.
- `GET /quality/trace/orders/:id/backward?line_id&depth` → `sources[]` فيها `batch{batch_no, expiry_date, item_name, supplier_name}`.

## 5) الحجز والاستدعاء (FR-QLT-006)
- `POST /quality/batch-holds {batch_id, reason}` (qlt.batch_hold.create) — يمنع الدفعة فورًا من الصرف/الإنتاج (حالة الدفعة blocked). 409 `HOLD_ALREADY_ACTIVE`.
- `GET /quality/batch-holds?status&kind&batch_id`، `GET /:id`، `GET /:id/affected-orders`.
- `POST /:id/actions/release {note}` (qlt.batch_hold.release) للحجز فقط؛ للاستدعاء 409 `RECALL_MUST_BE_CLOSED`. `POST /:id/actions/escalate` (qlt.batch_hold.escalate) يحوّل إلى `recall` ويبني قائمة الطلبات المتأثرة من التتبع الأمامي ويرفع تنبيه critical. `POST /:id/actions/close {reason}` (qlt.batch_hold.close) — تبقى الدفعة محجوبة. `DELETE` → 409 `HOLD_CANNOT_BE_DELETED`.
- `GET /quality/batch-holds/menu-items/:menuItemId/check?branch_id=` → `{on_hold, code:'ITEM_ON_HOLD'|null, holds[]}` — للـ POS. **مؤجل**: ربط POS ليرفض البيع تلقائيًا بـ `409 ITEM_ON_HOLD` (يتم من الباك إند عند الربط؛ حتى ذلك الحين الواجهة تستدعي هذا المسار قبل الإضافة).

## 6) وجبات الموظفين والضيافة والمجاملات (FR-QLT-009)
- `POST /quality/staff-meals` (qlt.staff_meal.create): `{branch_id, kind('staff_meal'|'hospitality'|'complimentary'), employee_id (إلزامي للوجبة), order_id?, complaint_id?, warehouse_id, item_id, qty, notes?, client_generated_id?}`.
  - ضمن الحدود → `approved` ويُخصم المخزون FEFO وتُحسب `cost_value` من التكلفة الفعلية. تجاوز الحد اليومي (عدد) أو الشهري (قيمة) → `pending_approval` مع `pending_reason` (`daily_limit|monthly_limit`) دون خصم.
  - موظف غير فعّال → 422 `VALIDATION_ERROR`.
- `GET /quality/staff-meals?branch_id&kind&status&employee_id&from&to`، `GET /:id`، `GET /quality/staff-meals/report?month=YYYY-MM&branch_id` (حسب النوع والمسجِّل).
- `POST /:id/actions/approve` | `reject {reason}` (qlt.staff_meal.approve، نفس قاعدة الفصل) | `void {reason}` (qlt.staff_meal.void).
- `GET /quality/staff-meal-limits`، `PUT` (qlt.staff_meal_limit.configure): `{kind, employee_id?, daily_max_count, monthly_max_value}`.

## 7) الشكاوى والمرتجعات (FR-QLT-010)
- `POST /quality/complaints` (qlt.complaint.create): `{branch_id, kind?('complaint'|'return'), order_id?, order_line_id?, menu_item_id?, customer_id?, category(foreign_object|undercooked|cold|short_quantity|suspected_poisoning|other), severity(info|warning|critical), description}`. الصنف والزبون يُستنتجان من السطر/الطلب. `critical` يرفع تنبيهًا فوريًا. 5 شكاوى على نفس الصنف خلال 7 أيام (قابل للضبط) → تنبيه `complaint_pattern`.
- `GET /quality/complaints?branch_id&status&severity&menu_item_id&from&to`، `GET /:id`، `GET /:id/trace` (تتبع خلفي للطلب/السطر).
- `POST /:id/actions/investigate`، `POST /:id/actions/close {resolution_note?, compensation?{warehouse_id,item_id,qty}}` (qlt.complaint.resolve).
  - الحرجة بدون `resolution_note` → 422 `VALIDATION_ERROR` برسالة «يجب توثيق الإجراء التصحيحي قبل الإغلاق».
  - `compensation` ينشئ سجل مجاملة `complimentary` مرتبطًا بالشكوى (`compensation_meal_id`).

## 8) مؤشر الالتزام بالوصفة (FR-QLT-011)
- `POST /quality/recipe-compliance-checks` (qlt.recipe_compliance.create): `{branch_id, recipe_id, cook_employee_id?, check_type?, lines?[{inventory_item_id, actual_qty, expected_qty?, tolerance_qty?}], appearance_score?, steps_score?, notes?}` — واحد على الأقل من (lines, appearance_score, steps_score). يُثبَّت `recipe_version_id` الحالي وقت الفحص. الاستجابة تتضمن `score` (0..100) و `lines[].deviation_qty`.
- وصفة غير مكتملة/بلا مكونات → 422 `VALIDATION_ERROR` («الوصفة غير مكتملة للفحص»).
- `GET /quality/recipe-compliance-checks`، `GET /:id`، `GET /quality/recipe-compliance-index?branch_id&recipe_id&cook_employee_id&from&to` → `{checks, average_score, by_recipe_version[], by_cook[]}` (qlt.recipe_compliance.view).
- متوسط آخر N فحوصات (افتراضي 10) أقل من العتبة (80) → تنبيه `compliance_low`.

## 9) الانحراف اليومي ولوحة تخصيص التكلفة (FR-QLT-003/004)
- `GET /quality/variance?branch_id&date&status&limit&offset` (qlt.variance.view) → `{computed, open_orders, needs_review_count, items[]}`؛ كل صنف: `theoretical_qty, actual_qty, variance_qty, variance_pct, unit_cost, variance_value, documented_qty, unexplained_qty, unexplained_value, status('ok'|'needs_review')`. يُحسب ليلًا تلقائيًا لليوم السابق بتوقيت الفرع.
- `POST /quality/variance/actions/compute {branch_id, date}` (qlt.variance.compute) لإعادة الاحتساب. `open_orders > 0` تعني وجود طلبات مفتوحة وقت الاحتساب.
- `GET /quality/cost-allocation?branch_id&from&to` (qlt.cost_allocation.view، حتى 93 يومًا) → `{cogs, categories[{key,value,pct_of_cogs,drilldown{route,params}}], total_non_revenue, total_pct_of_cogs, insufficient_data, message_ar}`. المفاتيح: `waste, unexplained_variance, staff_meals, hospitality, complimentary, production_loss`. `insufficient_data=true` → اعرضوا «بيانات غير كافية لهذه الفترة» بدل النسب. الـ drilldown يفتح شاشة الهدر/الوجبات/الانحراف بنفس الفرع والفترة.
- `GET /quality/cost-allocation/compare?branch_ids=a,b&from&to` مقارنة فروع؛ أي فرع خارج النطاق → 403 `FORBIDDEN` للطلب كله.

## 10) الفصل بين المهام (FR-QLT-012)
- `GET /quality/segregation-rules` (qlt.segregation_rule.view): `waste_log, staff_meal, batch_hold` مفعّلة افتراضيًا، `complaint` معطّلة. الحقول: `is_enabled, exempt_branch_ids[], exemption_reason`.
- `PUT /quality/segregation-rules/:id {is_enabled?, exempt_branch_ids?, reason}` — السبب إلزامي عند التعطيل أو إضافة استثناء.
- `PUT /quality/segregation-rules/bulk {is_enabled:false, confirm:true, reason}` — تعطيل الكل يحتاج تأكيدًا صريحًا وسببًا (يُسجَّل في سجل التدقيق).
- التفعيل لا يؤثر بأثر رجعي على المعتمد؛ يُطبَّق على ما ما زال معلقًا فقط.

## 11) التنبيهات (FR-QLT-013)
- `GET /quality/alerts?status=open|acknowledged&severity&branch_id&event_type` (qlt.alert.view): مرتبة بالخطورة (critical > warning > info) ثم الأحدث. الحقول: `event_type, severity, title, message, entity_type, entity_id, status, escalation_level, escalated_at, acknowledged_by/at`.
- `POST /quality/alerts/:id/actions/acknowledge` (qlt.alert.acknowledge) يوقف التصعيد. 409 `ALERT_ALREADY_ACKNOWLEDGED`.
- `GET /quality/alerts/rules`، `PUT /quality/alerts/rules/:id {is_enabled?, severity?, escalate_after_minutes?}` (qlt.alert.configure). التنبيه الحرج غير المُقَرّ خلال 15 دقيقة (افتراضي) يُصعَّد لحاملي qlt.alert.configure ويبقى مفتوحًا. قاعدة معطّلة = لا تنبيه مع بقاء السجل الأصلي.
- أنواع الأحداث: temp_breach, haccp_overdue, waste_pending_approval, waste_repeated, receiving_reject_high, batch_hold, batch_recall, complaint_critical, complaint_pattern, compliance_low, variance_review, staff_meal_pending, supplier_poor.

## 12) الإشعارات (إضافة لمركز الإشعارات)
أنواع جديدة تحتاج جملة لكل لغة: `qlt.alert_critical` (urgent)، `qlt.alert_warning` (action)، `qlt.alert_info` (info) بـ `params{alert_id,event_type,title,message,escalated?}`، `qlt.approval_pending` (approvals) بـ `params{kind:'waste_log'|'staff_meal', ...}`، `qlt.approval_result` (my_requests) بـ `params{kind,result,reason?}`. كيان الإشعار: `qlt_alert` أو `qlt_waste_log` أو `qlt_staff_meal`.

## 13) الصلاحيات (qlt.*)
waste_reason.view/configure، waste_policy.view/configure، waste_log.view/create/approve/void، haccp.configure، haccp_check.view/create، traceability.view، batch_hold.view/create/release/escalate/close، staff_meal.view/create/approve/void، staff_meal_limit.configure، complaint.view/create/resolve، recipe_compliance.view/create، variance.view/compute، cost_allocation.view، segregation_rule.view/configure، alert.view/acknowledge/configure، settings.view/configure.
توزيع الأدوار: OWNER وGENERAL_MANAGER الكل؛ BRANCH_MANAGER الكل عدا (segregation_rule.configure، settings.configure، alert.configure، waste_policy.configure)؛ SHIFT_SUPERVISOR/KITCHEN/STOREKEEPER تسجيل وعرض؛ CASHIER وWAITER الشكاوى؛ ACCOUNTANT وAUDITOR عرض فقط.

## 14) مؤجل / غير مغطى
رفض POS التلقائي `ITEM_ON_HOLD` (يحتاج ربطًا من الفريق)، تنبيه رفض الاستلام >20% وتنبيه المورّد الضعيف من PUR (الخطاف جاهز)، وجبات الموظفين على أصناف المخزون (ليست أطباق القائمة)، جدولة الفحوصات المجدولة للالتزام، تكامل مستشعرات الحرارة (المصدر `sensor` مقبول فقط).
