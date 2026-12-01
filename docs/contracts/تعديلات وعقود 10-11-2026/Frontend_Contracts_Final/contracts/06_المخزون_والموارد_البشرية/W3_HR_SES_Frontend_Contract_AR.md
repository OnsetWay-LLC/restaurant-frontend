# عقد الواجهة — موجة W3 (سلف / بقشيش / إجازات / فترات تشغيلية)

القاعدة: `/api/v1`، الترويسة `Authorization: Bearer`، الأخطاء بالشكل `{ code, message, ... }`. المبالغ نصوص بأربع خانات عشرية.
الترحيل: `20261104120000_hr_ses_wave` — الصلاحيات: seed `071`.

**التغييرات على مسارات قائمة (كلها إضافية Additive، لا يوجد BREAKING):**
- `POST /employee-advances/requests` يقبل حقلًا اختياريًا جديدًا `override_reason` (10–500 حرفًا). ويُرجع الآن حقول الأهلية في الطلب: `eligibility_status` (`eligible|not_eligible|overridden|not_checked`)، `eligibility_reasons[]`، `eligibility_override_reason/by/at`.
- `POST /employee-advances/requests/:id/actions/hr-approve` يقبل `plan_type: "percent_salary"` مع `percent_of_salary` (0.01–100). الطلب يعرض حقلين جديدين: `percent_of_salary`, `percentage_base`.
- خطوط كشف الراتب (`components`) قد تحوي مكوّنًا جديدًا `code: "tips"` (نوع `earning`).
- `POST /attendance/leave-entitlements` و`/bulk`: عند عدم إرسال `allocated_days` يُحسب الرصيد تناسبيًا للموظف المعيَّن في نفس السنة، ويُضاف الرصيد المرحَّل من السنة السابقة إن كانت السياسة مفعّلة.
- أنواع الإجازة (`GET /attendance/leave-types`) تعرض `carry_over_enabled`, `carry_over_max_days`, `carry_over_expiry_months`. سطور دفتر الإجازات قد تحمل `transaction_type` = `carry_over` أو `carry_over_expiry`.
- أخطاء `423 SES_PERIOD_LOCKED` قد تظهر الآن على: فتح/إغلاق وردية، فتح جلسة صندوق، حركة نقدية (إنشاء/اعتماد/رفض)، العدّ، اعتماد الفرق — عندما يقع تاريخ العمل في فترة تشغيلية مقفلة.

---
## 1) سياسة السلف (FR-ADV-001/003)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/employee-advances/policies` | `hr.advance.view` |
| GET | `/employee-advances/policy?branch_id=` | `hr.advance.view` → `{ policy, effective }` |
| PUT | `/employee-advances/policy` | `hr.advance_policy.configure` |
| POST | `/employee-advances/eligibility-check` | الموظف لنفسه أو `hr.advance.*` للآخرين |

جسم PUT: `branch_id?` (بدونه = السياسة الافتراضية للمطعم)، `is_active`، `max_amount_type` (`none|fixed|percent_of_salary`)، `max_amount_value`، `min_service_months`، `max_concurrent`، `max_installments` (≤60)، `max_percent_of_salary`، `percentage_base` (`gross|net`)، `min_net_salary`، `max_deferrals` (افتراضي 2)، `enforcement` (`block|warn`).
الاستجابة: `{ policy, existing_over_limit }` — `existing_over_limit` = عدد السلف القائمة التي تفوق الحد الجديد (تنبيه فقط، لا تتأثر).
سياسة الفرع تتغلب على الافتراضية؛ `is_active:false` على فرع يعطّل الفحص فيه. بدون أي سياسة لا يوجد فحص.

`eligibility-check` جسمه `{ employee_id?, amount }` ويرجع `{ status, enforcement, reasons[], max_allowed_amount, policy_id }`؛ أسباب الرفض: `service_too_short`, `max_amount_exceeded`, `max_concurrent_exceeded`, `net_salary_below_minimum` (مع `suggested_installments`).

عند إنشاء طلب غير مؤهل وسياسة `block`: `422 ADVANCE_NOT_ELIGIBLE` (`reasons[]`, `max_allowed_amount`). لتجاوزه: أعد الإرسال مع `override_reason` — يتطلب `hr.advance.override_eligibility` وإلا `403 OVERRIDE_NOT_ALLOWED`. التجاوز يُسجَّل على الطلب. مع سياسة `warn` يُنشأ الطلب ويظهر `eligibility_status: "not_eligible"` لتنبيه المعتمِد.

## 2) خطة النسبة من الراتب (FR-ADV-006)
اعتماد HR: `plan_type:"percent_salary"`, `percent_of_salary`, `first_due_month` (YYYY-MM). يُولَّد جدول **متوقَّع** (نسبة × الراتب الأساسي). عند احتساب الراتب يُخصم القسط = النسبة × إجمالي (أو صافي حسب `percentage_base`) ذلك الشهر، وبحد أقصى الرصيد المتبقي؛ وبعد اعتماد المسير يُعاد بناء الأقساط اللاحقة من الرصيد. أخطاء: `PERCENT_EXCEEDS_POLICY`, `INSTALLMENTS_EXCEED_POLICY`, `PLAN_INVALID` (422).

## 3) لوحة المتابعة (FR-ADV-014)
- `GET /employee-advances/dashboard?branch_id&date_from&date_to` (`hr.advance.view`): `outstanding {advances, debtor_employees, total_balance}`, `by_status[]`, `overdue {installments, employees, amount}`, `due_this_month`.
- `GET /employee-advances/overdue?branch_id&page&limit`: عناصر `line_id, advance_id, request_number, employee_*, branch_id, installment_number, due_month, expected_amount, paid_amount, outstanding, months_overdue`. القسط متأخر إذا مرّ شهر استحقاقه دون خصم كامل (يُعرض بلون مميّز).
- `GET /employee-advances/me/summary` (الموظف): `open_advances, remaining_balance, next_installment`.

## 4) تعديل الخطة وتأجيل قسط (FR-ADV-010/011)
- `POST /employee-advances/requests/:id/actions/reschedule` — `hr.advance.repayment_plan.amend` — `{ plan_type: installments|single_payment|percent_salary, installments_count?, percent_of_salary?, first_due_month, reason }`. يطبَّق على الرصيد المتبقي فقط؛ لا يُمَس أي سطر خُصم منه شيء. الاستجابة = تفاصيل السلفة.
- `POST /employee-advances/requests/:id/lines/:lineId/actions/defer` — `hr.advance.installment.defer` — `{ months?: 1..6, reason }` يزيح القسط وما بعده. أخطاء: `409 INSTALLMENT_ALREADY_DEDUCTED`, `422 DEFERRAL_LIMIT_REACHED` (تجاوز السقف؛ اقترح التعديل الكامل), `409 INVALID_ADVANCE_STATUS` (يلزم `disbursed` ورصيد > 0), `422 EMPLOYEE_TERMINATED`, `403 CANNOT_APPROVE_OWN_REQUEST`.
- `GET /employee-advances/requests/:id/plan-changes` سجل التعديلات (قديم/جديد/سبب/مستخدم).
**مؤجَّل:** مسار «الموظف يطلب والمعتمِد يوافق» (التنفيذ مباشر من صاحب الصلاحية)، ومستوى الموافقة الإضافي للمبالغ المرتفعة (BR-ADV-05).

## 5) توزيع البقشيش ورسوم الخدمة (FR-HRM-018)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET / PUT | `/hr/tip-distribution-settings` | `hr.tip.view` / `hr.tip.manage` |
| POST | `/hr/tip-distributions/preview` | `hr.tip.view` |
| GET / POST | `/hr/tip-distributions` | `hr.tip.view` / `hr.tip.manage` |
| GET | `/hr/tip-distributions/:id` | `hr.tip.view` |
| POST | `/hr/tip-distributions/:id/actions/recalculate` ، `/cancel` | `hr.tip.manage` |
| POST | `/hr/tip-distributions/:id/actions/approve` | `hr.tip.approve` |

الإعدادات: `{ branch_id, method: equal|by_hours_worked|by_role_weight, include_service_charge, role_weights:[{position_id, weight_percent}] }` — مجموع الأوزان **100 بالضبط** وإلا `422 TIP_WEIGHTS_NOT_100`.
الإنشاء/المعاينة: `{ branch_id, period_start, period_end, payroll_month?(YYYY-MM), notes? }`. المصدر: بقشيش المدفوعات المكتملة + رسوم الخدمة في الفواتير الصادرة (POS)، والساعات من ملخصات الحضور. مجموع الحصص = المجموع الكلي تمامًا (فرق التقريب لأكبر حصة). الحالات: `draft → approved | cancelled`. بعد الاعتماد يُدرج مسير الشهر `payroll_month` الحصة كمكوّن `tips` منفصل (خارج أساس الضمان الاجتماعي)، وتُعلَّم الحصص `applied_at` عند اعتماد المسير.
أخطاء: `TIP_POOL_OVERLAP` (409), `TIP_POOL_EMPTY`, `TIP_NO_ELIGIBLE_EMPLOYEES`, `PAYROLL_ALREADY_POSTED` (409), `TIP_POOL_APPLIED` (409), `INVALID_TIP_POOL_STATUS` (409).
تنبيه الواجهة: `warnings` في التفاصيل تحوي `LEAVER_SHARE_NOT_IN_PAYROLL` للموظف المنتهية خدمته (يُسوَّى يدويًا).

## 6) ترحيل أرصدة الإجازات (FR-ATT-022) والتناسب (FR-ATT-018)
- `GET /attendance/leave-carry-over-policies` (`att.leave_ledger.view`).
- `PUT /attendance/leave-types/:id/carry-over-policy` (`att.leave_type.configure`) `{ carry_over_enabled, carry_over_max_days|null, carry_over_expiry_months(1..24, افتراضي 3) }`. الافتراضي: معطَّل.
- `GET /attendance/leave-rollover/carry-overs?year&employee_id`.
- `POST /attendance/leave-rollover/run` (`att.leave_entitlement.configure`) `{ year? }` → `{ year, carried_employees, carried_days, expired_records, expired_days }`. تعمل أيضًا تلقائيًا كل 6 ساعات.
القواعد: الرصيد المرحَّل يُضاف إلى `allocated_days` للسنة الجديدة ويُستهلك أولًا (FIFO)، وما لم يُستهلك منه ينتهي بعد المهلة (يُخصم بسطر `carry_over_expiry` سالب). التناسب: أيام النوع الافتراضية × (الأيام المتبقية من تاريخ التعيين حتى 31/12 ÷ أيام السنة) مقرَّبة لنصف يوم (1 تموز ≈ نصف الرصيد)؛ أي `allocated_days` صريح لا يُقسَّم.

## 7) الفترات التشغيلية (FR-SES-011/012/013)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET / POST | `/work-periods/periods` | `ses.period.view` / `ses.period.update` |
| GET | `/work-periods/periods/:id` ، `/:id/readiness` | `ses.period.view` |
| POST | `/work-periods/periods/:id/actions/close` | `ses.period.update` (+ `Idempotency-Key`) |
| POST | `/work-periods/periods/:id/actions/reopen` | `ses.period.approve` (+ `Idempotency-Key`) |
| GET | `/work-periods/locked-exceptions` | `ses.period.view` |
| POST | `/work-periods/locked-exceptions/:id/actions/resolve` | `ses.period.update` |

إنشاء: `{ branch_id? (بدونه = كل الفروع), period_type: daily|weekly|monthly, name?, start_date, end_date }`. الحالات: `open | closed | reopened`. شريط تقدّم الإقفال من `readiness`: `{ ready, unclosed_days[], unresolved_variances, period_ended }`.
أخطاء الإقفال (422): `SES_PERIOD_INCOMPLETE_DAYS`, `SES_VARIANCE_UNRESOLVED`, `SES_PERIOD_NOT_ENDED`, `SES_PERIOD_RANGE_OVERLAP`, `SES_PERIOD_RANGE_INVALID`؛ `409 SES_PERIOD_ALREADY_CLOSED / SES_PERIOD_NOT_CLOSED`.
إعادة الفتح: `{ reason }` ≥ 20 حرفًا؛ الاستجابة فيها `warnings[]` توضح أن فترة ACC **لا** تُفتح تلقائيًا.
**القفل:** أي كتابة SES بتاريخ داخل فترة مقفلة → **HTTP 423** `{ code: "SES_PERIOD_LOCKED", period: { id, name, start_date, end_date } }` — اعرض: «هذه الفترة مقفلة (اسم الفترة)، تواصل مع المحاسب». الكتابة القادمة من مزامنة أوفلاين (`client_generated_id`) تُنشئ مذكرة في `locked-exceptions` للمحاسب.
**مؤجَّل:** استدعاء إقفال الفترة المحاسبية في ACC تلقائيًا (حقل `acc_period_id` اختياري للربط فقط).

## 8) مطابقة التسويات الإلكترونية (FR-SES-014)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET / POST | `/work-periods/settlements` | `ses.settlement.view` / `.update` (+ `Idempotency-Key`) |
| GET | `/work-periods/settlements/:id` | `ses.settlement.view` |
| POST | `/work-periods/settlements/:id/actions/set-settled` | `ses.settlement.update` |
| POST | `/work-periods/settlements/:id/actions/match` | `ses.settlement.update` |

إنشاء: `{ branch_id, payment_method: card|wallet|bank_transfer, period_start, period_end, settled_amount?, fee_amount?, tolerance_amount?, bank_reference?, notes? }` → `expected_amount` = مجموع (المبلغ + البقشيش) للمدفوعات المكتملة. `set-settled`: `{ settled_amount, fee_amount?, bank_reference?, notes? }`. `variance_amount = settled − expected`، `unexplained_amount = variance + fee`. الحالات: `draft` (لا مبلغ تسوية) / `matched` / `partially_matched` / `disputed` (فرق غير مفسَّر فوق التسامح، الافتراضي 0.5). `match`: `{ pos_payment_id, bank_reference, bank_statement_line_id? }`؛ التفاصيل تعرض `matches[]` و`unmatched_payments[]`. أخطاء: `SES_SETTLEMENT_NO_PAYMENTS`, `SES_SETTLEMENT_PAYMENT_NOT_IN_BATCH` (422), `SES_SETTLEMENT_ALREADY_MATCHED` (409).
**مؤجَّل:** استيراد كشف الحساب البنكي (وحدة BNK غير موجودة)، تصدير الدفعة، خصم المرتجعات من المتوقَّع.

## الصلاحيات الجديدة
`hr.advance_policy.configure`, `hr.advance.override_eligibility`, `hr.advance.repayment_plan.amend`, `hr.advance.installment.defer`, `hr.tip.view`, `hr.tip.manage`, `hr.tip.approve`, `ses.period.view`, `ses.period.update`, `ses.period.approve`, `ses.settlement.view`, `ses.settlement.update`. (لا صلاحيات جديدة لجزء الإجازات.)
