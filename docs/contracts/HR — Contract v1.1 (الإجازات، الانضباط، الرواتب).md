# HR — Contract v1.1 (الإجازات، الانضباط، الرواتب)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**التاريخ:** 2026-10-06
**بيكمّل:** `HR_Attendance_Contract_v1.0_AR.md` (المراحل 0–2)
**المراحل بهالملف:** 3 الإجازات والمغادرات · 4 الغياب والتأخير والجزاءات والكشف الشهري · 5 الرواتب

> كل الـendpoints بهالملف **انعملها تست** على السيرفر. كل الطلبات بدها `Authorization: Bearer <token>`.
> الأرقام المالية والأيام العشرية بترجع `string` (`"700.0000"`, `"1.50"`). التواريخ `YYYY-MM-DD`، الشهر `YYYY-MM`، والأوقات timestamps بـUTC.
> شكل الخطأ دايماً: `{ "code": "...", "message": "...", ...تفاصيل }`. أخطاء الـvalidation (400) بترجع `message` كـarray.
> القوائم اللي فيها صفحات بترجع: `{ items: [...], total, page, limit }` (افتراضي `limit=50`، أقصى 100).
> البيانات بتنفلتر حسب فروع المستخدم. برا فروعه: `403 SCOPE_OUT_OF_BOUNDS`.

---

# 0. الفكرة باختصار

| الجزء                 | شو فيه                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **أنواع الإجازات**    | أنواع جاهزة + الأونر/HR بيضيف، كل نوع إله عدد أيام سنوي                                                               |
| **الأرصدة**           | الـHR بيوزّع الرصيد السنوي على الموظفين (واحد واحد أو للكل)                                                           |
| **طلب الإجازة**       | الموظف بيطلب ← **HR** بيوافق أول ← **مدير الفرع** بيعتمد                                                              |
| **المغادرات** (ساعات) | نفس المسار. آخر الشهر بتتحوّل لأيام بتنخصم من السنوية                                                                 |
| **تجاوز الرصيد**      | مسموح بموافقة خاصة، والزيادة بتصير **خصم من الراتب**                                                                  |
| **الغياب**            | يوم فيه وردية وما في بصمة = غياب، بينخصم يوم من السنوية، وإذا ما في رصيد خصم راتب                                     |
| **التأخير**           | سياسة درجات (3 إنذار، 5 نص يوم، 7 يوم) بتطلع جزاءات بتستنى اعتماد HR                                                  |
| **الجزاءات والحوافز** | مدير الفرع بيسجّل، الـHR بيعتمد                                                                                       |
| **الكشف الشهري**      | مدير الفرع بيعتمد ← الـHR بيعتمد = **الشهر بيتقفل**                                                                   |
| **الرواتب**           | مسيرة وحدة بالشهر من **الفرع الأم** لكل الفروع ← احتساب ← رفع ← اعتماد (شخص ثاني) ← قيد محاسبي + ملف بنك + قسيمة راتب |

---

# 1. الصلاحيات

### الإجازات والمغادرات

| الصلاحية                                                                          | OWNER | HR_MANAGER | BRANCH_MANAGER | باقي الموظفين\* | AUDITOR |
| --------------------------------------------------------------------------------- | :---: | :--------: | :------------: | :-------------: | :-----: |
| `att.leave_type.configure`                                                        |  ✅   |     ✅     |                |                 |         |
| `att.leave_entitlement.configure`                                                 |  ✅   |     ✅     |                |                 |         |
| `att.leave_ledger.view` (أرصدة وطلبات الكل)                                       |  ✅   |     ✅     |       ✅       |                 |   ✅    |
| `att.leave_request.create` (يطلب لحاله)                                           |  ✅   |     ✅     |       ✅       |       ✅        |         |
| `att.leave_request.hr_approve` (موافقة HR، طلب نيابة عن موظف، إلغاء إجازة معتمدة) |  ✅   |     ✅     |                |                 |         |
| `att.leave_request.approve` (اعتماد مدير الفرع)                                   |  ✅   |     ✅     |       ✅       |                 |         |
| `att.leave_request.approve_excess` (اعتماد تجاوز الرصيد)                          |  ✅   |     ✅     |       ✅       |                 |         |
| `att.short_leave.create`                                                          |  ✅   |     ✅     |       ✅       |       ✅        |         |
| `att.short_leave.retroactive` (مغادرة بتاريخ ماضي)                                |  ✅   |     ✅     |                |                 |         |
| `att.short_leave.hr_approve`                                                      |  ✅   |     ✅     |                |                 |         |
| `att.short_leave.approve`                                                         |  ✅   |     ✅     |       ✅       |                 |         |
| `att.short_leave_conversion.run`                                                  |  ✅   |     ✅     |                |                 |         |

### الانضباط والكشف الشهري

| الصلاحية                                          | OWNER | HR_MANAGER | BRANCH_MANAGER | AUDITOR |
| ------------------------------------------------- | :---: | :--------: | :------------: | :-----: |
| `att.absence.run`                                 |  ✅   |     ✅     |       ✅       |         |
| `att.absence.void` (عذر الغياب)                   |  ✅   |     ✅     |                |         |
| `att.lateness_policy.configure`                   |  ✅   |     ✅     |                |         |
| `att.lateness.evaluate`                           |  ✅   |     ✅     |       ✅       |         |
| `hr.disciplinary_action.view`                     |  ✅   |     ✅     |       ✅       |   ✅    |
| `hr.disciplinary_action.create`                   |  ✅   |     ✅     |       ✅       |         |
| `hr.disciplinary_action.approve`                  |  ✅   |     ✅     |                |         |
| `att.monthly_sheet.view`                          |  ✅   |     ✅     |       ✅       |   ✅    |
| `att.monthly_sheet.generate`                      |  ✅   |     ✅     |       ✅       |         |
| `att.monthly_sheet.approve` (مدير الفرع)          |  ✅   |     ✅     |       ✅       |         |
| `att.monthly_sheet.hr_approve` (HR — بيقفل الشهر) |  ✅   |     ✅     |                |         |

### الرواتب

| الصلاحية                                      | OWNER | HR_MANAGER | ACCOUNTANT | AUDITOR |
| --------------------------------------------- | :---: | :--------: | :--------: | :-----: |
| `hr.payroll.view`                             |  ✅   |     ✅     |     ✅     |   ✅    |
| `hr.payroll.create` (إنشاء، إلغاء)            |  ✅   |     ✅     |            |         |
| `hr.payroll.calculate` (احتساب، رفع للاعتماد) |  ✅   |     ✅     |            |         |
| `hr.payroll.approve` (اعتماد / إرجاع)         |  ✅   |            |     ✅     |         |
| `hr.payroll_settings.configure`               |  ✅   |     ✅     |            |         |
| `hr.statutory_config.configure` (نسب الضمان)  |  ✅   |     ✅     |            |         |
| `hr.bank_transfer.create` (ملف البنك)         |  ✅   |     ✅     |     ✅     |         |

\* CASHIER, WAITER, KITCHEN, STOREKEEPER, DRIVER, ACCOUNTANT.

> شاشات `me/...` (رصيدي، طلباتي، جزاءاتي، قسيمة راتبي) بتشتغل بس إذا المستخدم **مربوط بموظف**، غير هيك بترجع خطأ بكود `NOT_LINKED_TO_EMPLOYEE` (403، الإجازات والجزاءات) أو `EMPLOYEE_PROFILE_NOT_FOUND` (404، قسيمة الراتب).

---

# 2. أنواع الإجازات — `/attendance/leave-types`

### كائن النوع

```json
{
  "id": "uuid",
  "code": "ANNUAL",
  "name": "إجازة سنوية",
  "is_paid": true,
  "annual_days": "14.00",
  "max_consecutive_days": null,
  "allow_excess_as_deduction": true,
  "is_conversion_target": true,
  "counts_weekly_off": false,
  "is_system": true,
  "is_active": true,
  "sort_order": 10
}
```

| الحقل                       | المعنى                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `allow_excess_as_deduction` | بنقبل طلب أكثر من الرصيد والزيادة بتصير خصم راتب                                    |
| `is_conversion_target`      | النوع اللي بتنخصم منه المغادرات والغياب (السنوية). نوع واحد بس                      |
| `counts_weekly_off`         | بتنحسب أيام العطلة الأسبوعية ضمن الإجازة (أمومة، حج)                                |
| `is_system`                 | من الأنواع الجاهزة: `ANNUAL, SICK, EMERGENCY, BEREAVEMENT, MATERNITY, HAJJ, UNPAID` |

| Method | Path                                            | الصلاحية                   | ملاحظات                                             |
| ------ | ----------------------------------------------- | -------------------------- | --------------------------------------------------- |
| GET    | `/attendance/leave-types?include_inactive=true` | `att.leave_request.create` | array                                               |
| POST   | `/attendance/leave-types`                       | `att.leave_type.configure` | body تحت                                            |
| PATCH  | `/attendance/leave-types/:id`                   | `att.leave_type.configure` | أي حقل من تحت + `is_conversion_target`, `is_active` |

**POST body:** `name` (مطلوب)، `code?` (حروف/أرقام/\_ 2–30، إذا ما انبعت بيتولّد)، `is_paid?`, `annual_days?` (0–365)، `max_consecutive_days?`, `allow_excess_as_deduction?`, `counts_weekly_off?`, `sort_order?`

**أخطاء:** `409 LEAVE_TYPE_CODE_DUPLICATE` · `409 MULTIPLE_CONVERSION_TARGETS_NOT_ALLOWED` · `404 LEAVE_TYPE_NOT_FOUND` · `422 NOTHING_TO_UPDATE`

---

# 3. الأرصدة والسجل

| Method | Path                                                                 | الصلاحية                          | Body / Query                                            | Response                                          |
| ------ | -------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------- | ------------------------------------------------- |
| POST   | `/attendance/leave-entitlements`                                     | `att.leave_entitlement.configure` | `{ employee_id, leave_type_id, year, allocated_days? }` | الرصيد (`LeaveEntitlement`)                       |
| POST   | `/attendance/leave-entitlements/bulk`                                | `att.leave_entitlement.configure` | `{ leave_type_id, year, branch_id?, allocated_days? }`  | `{ created, allocated_days }`                     |
| PATCH  | `/attendance/leave-entitlements/:id`                                 | `att.leave_entitlement.configure` | `{ allocated_days, reason }`                            | الرصيد                                            |
| GET    | `/attendance/leave-balances?employee_id&year`                        | `att.leave_ledger.view`           |                                                         | `{ employee_id, year, balances: LeaveBalance[] }` |
| GET    | `/attendance/leave-ledger?employee_id&leave_type_id&year&page&limit` | `att.leave_ledger.view`           |                                                         | صفحات من `LedgerLine`                             |
| GET    | `/attendance/me/leave-balances?year`                                 | `att.leave_request.create`        |                                                         | نفس شكل الأرصدة                                   |
| GET    | `/attendance/me/leave-ledger?...`                                    | `att.leave_request.create`        |                                                         | صفحات                                             |

- إذا `allocated_days` ما انبعت، بياخد `annual_days` تبع النوع. الـbulk بيعطي بس للموظفين اللي **ما عندهم** رصيد لهالنوع والسنة.

```json
// LeaveBalance
{
  "leave_type_id": "uuid", "leave_type_code": "ANNUAL", "leave_type_name": "إجازة سنوية",
  "is_paid": true, "entitlement_id": "uuid", "year": 2026,
  "allocated_days": "14.00", "used_days": "3.00", "available_days": "11.00", "pending_days": "2.00"
}
// LedgerLine
{
  "id": "uuid", "leave_type_name": "إجازة سنوية", "year": 2026,
  "transaction_type": "consumption", "amount_days": "-2.00", "balance_after": "12.00",
  "reference_type": "leave_request", "reference_id": "uuid", "reason": null, "occurred_at": "..."
}
```

`transaction_type`: `allocation`, `manual_adjustment`, `consumption`, `excess_to_salary_deduction`, `unpaid_to_salary_deduction`, `conversion_consumption`, `conversion_to_salary_deduction`, `reversal`.

**أخطاء:** `409 ENTITLEMENT_ALREADY_ALLOCATED` · `422 BELOW_USED_DAYS` (ما بتقدري تنزّلي الرصيد تحت المستخدم) · `404 ENTITLEMENT_NOT_FOUND` · `422 EMPLOYEE_TERMINATED`

---

# 4. طلبات الإجازة — `/attendance/leave-requests`

### المسار

```
pending_hr ──(HR approve)──► pending_manager ──(manager approve)──► approved
     │                              │
     └──reject──► rejected ◄──reject┘          approved ──(HR cancel)──► cancelled
pending_* ──(الموظف cancel)──► cancelled
```

| Method | Path                                              | الصلاحية                       | Body / Query                                                      |
| ------ | ------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| POST   | `/attendance/leave-requests`                      | `att.leave_request.create`     | `{ leave_type_id, start_date, end_date, reason?, employee_id? }`  |
| GET    | `/attendance/me/leave-requests`                   | `att.leave_request.create`     | query تحت                                                         |
| GET    | `/attendance/leave-requests`                      | `att.leave_ledger.view`        | `branch_id, employee_id, status, date_from, date_to, page, limit` |
| GET    | `/attendance/leave-requests/:id`                  | `att.leave_ledger.view`        |                                                                   |
| POST   | `/attendance/leave-requests/:id/hr-decision`      | `att.leave_request.hr_approve` | `DecisionDto`                                                     |
| POST   | `/attendance/leave-requests/:id/manager-decision` | `att.leave_request.approve`    | `DecisionDto`                                                     |
| POST   | `/attendance/leave-requests/:id/cancel`           | `att.leave_request.create`     | —                                                                 |

- `employee_id` بالإنشاء: بس لصاحب `att.leave_request.hr_approve` (طلب نيابة عن موظف). بدونه = للمستخدم نفسه.
- **DecisionDto:** `{ "decision": "approve" | "reject", "reason"?: string (مطلوب مع reject), "confirm_excess_deduction"?: boolean }`
- الإلغاء: الموظف بيلغي طلبه وهو `pending_*`. الإجازة المعتمدة بيلغيها HR بس **قبل ما تبلش**، والرصيد بيرجع.

```json
// LeaveRequestView
{
  "id": "uuid",
  "employee_id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "branch_id": "uuid",
  "leave_type_id": "uuid",
  "leave_type_code": "SICK",
  "leave_type_name": "إجازة مرضية",
  "is_paid": true,
  "start_date": "2026-10-07",
  "end_date": "2026-10-11",
  "days_count": "5.00", // أيام العمل (بدون العطلة الأسبوعية إلا إذا counts_weekly_off)
  "covered_days": "3.00", // من الرصيد
  "excess_days": "2.00", // زيادة = خصم راتب
  "status": "approved",
  "reason": null,
  "rejection_reason": null,
  "hr_decided_by": "uuid",
  "hr_decided_at": "...",
  "manager_decided_by": "uuid",
  "manager_decided_at": "..."
}
```

### تجاوز الرصيد (مهم للواجهة)

1. إذا الطلب أكثر من الرصيد والنوع بيسمح، الطلب بينقبل وبيبيّن `excess_days`.
2. عند الاعتماد لازم المعتمد يبعت `"confirm_excess_deduction": true`، غير هيك `422 EXCESS_CONFIRMATION_REQUIRED` — اعرضي رسالة تأكيد "X أيام رح تنخصم من الراتب".
3. اعتماد التجاوز بده كمان صلاحية `att.leave_request.approve_excess` وإلا `403 EXCESS_APPROVAL_REQUIRES_ADDITIONAL_PERMISSION`.
4. الإجازة بدون راتب (`UNPAID`) كلها بتصير خصم راتب.

**أخطاء:** `422 INVALID_DATE_RANGE` · `422 LEAVE_CROSSES_YEAR` · `422 NO_WORKING_DAYS` · `409 LEAVE_DATE_OVERLAP` · `422 EXCEEDS_MAX_CONSECUTIVE_DAYS` · `422 EXCESS_NOT_ALLOWED` · `422 LEAVE_TYPE_INACTIVE` · `409 LEAVE_ALREADY_STARTED` · `409 PERIOD_LOCKED` (الشهر مقفول) · `409 INVALID_REQUEST_STATUS` · `404 LEAVE_REQUEST_NOT_FOUND`

---

# 5. المغادرات (ساعات) — `/attendance/short-leave-requests`

| Method | Path                                                    | الصلاحية                         | Body / Query                                                                      |
| ------ | ------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------- |
| POST   | `/attendance/short-leave-requests`                      | `att.short_leave.create`         | `{ request_date, start_time: "HH:MM", end_time: "HH:MM", reason?, employee_id? }` |
| GET    | `/attendance/me/short-leave-requests`                   | `att.short_leave.create`         | نفس query الإجازات                                                                |
| GET    | `/attendance/short-leave-requests`                      | `att.leave_ledger.view`          | نفس query الإجازات                                                                |
| POST   | `/attendance/short-leave-requests/:id/hr-decision`      | `att.short_leave.hr_approve`     | `DecisionDto`                                                                     |
| POST   | `/attendance/short-leave-requests/:id/manager-decision` | `att.short_leave.approve`        | `DecisionDto`                                                                     |
| POST   | `/attendance/short-leave-requests/:id/cancel`           | `att.short_leave.create`         | —                                                                                 |
| POST   | `/attendance/short-leave-conversion/run`                | `att.short_leave_conversion.run` | `{ branch_id, period: "YYYY-MM" }`                                                |

- نفس مسار الحالات تبع الإجازات. **بدون سقف** ساعات.
- تاريخ ماضي بده `att.short_leave.retroactive` وإلا `422 PAST_DATE_NOT_ALLOWED`.
- **التحويل آخر الشهر:** مجموع الدقائق ÷ ساعات يوم العمل = أيام بتنخصم من السنوية؛ إذا ما في رصيد بتصير خصم راتب؛ الكسور بتترحّل للشهر الجاي.

```json
// ShortLeaveRequestView
{ "id": "uuid", "employee_code": "EMP-00001", "employee_full_name": "Sara Nabil",
  "request_date": "2026-10-05", "start_time": "10:00", "end_time": "12:00", "minutes": 120,
  "status": "pending_hr", "converted_period": null }

// conversion/run response
{ "period": "2026-09",
  "processed": [{ "employee_id": "uuid", "requested_minutes": 600, "carried_in_minutes": 0, "day_minutes": 480,
                  "converted_days": 1, "deducted_from_leave_days": "1.00", "salary_deduction_days": "0.00",
                  "carried_out_minutes": 120 }],
  "skipped": [{ "employee_id": "uuid", "code": "..." }] }
```

**أخطاء:** `422 INVALID_TIME_RANGE` · `422 EXCEEDS_SHIFT_DURATION` · `409 SHORT_LEAVE_OVERLAP` · `409 INVALID_REQUEST_STATUS` · `422 PERIOD_NOT_ENDED` · `409 PERIOD_ALREADY_PROCESSED` · `422 NO_CONVERSION_TARGET` · `409 PERIOD_LOCKED`

---

# 6. الغياب — `/attendance/absences`

| Method | Path                            | الصلاحية           | Body / Query                                                              |
| ------ | ------------------------------- | ------------------ | ------------------------------------------------------------------------- |
| POST   | `/attendance/absences/run`      | `att.absence.run`  | `{ branch_id, date_from, date_to }`                                       |
| GET    | `/attendance/absences`          | `att.summary.view` | `branch_id, employee_id, date_from, date_to, include_voided, page, limit` |
| POST   | `/attendance/absences/:id/void` | `att.absence.void` | `{ reason }`                                                              |

- الغياب = يوم فيه وردية، ما في بصمة، ما في إجازة. **اليوم الحالي والمستقبل ما بينحسبوا.**
- بينخصم يوم من السنوية، وإذا ما في رصيد = خصم راتب يوم.
- الـvoid (عذر) بيرجّع اليوم للرصيد أو بيلغي الخصم.

```json
// run response
{ "created": 2, "voided": 0,
  "postponed": [{ "employee_id": "uuid", "work_date": "2026-10-06", "code": "..." }],
  "needs_review": [{ "employee_id": "uuid", "consecutive_days": 3 }] }
// AbsenceRecordView
{ "id": "uuid", "employee_code": "EMP-00001", "employee_full_name": "Sara Nabil", "work_date": "2026-10-01",
  "deducted_leave_days": "1.00", "salary_deduction_days": "0.00", "voided_at": null, "void_reason": null }
```

`needs_review` = غياب أيام متتالية، يستاهل متابعة HR.

**أخطاء:** `404 ABSENCE_NOT_FOUND` · `409 ABSENCE_ALREADY_VOIDED` · `409 DEDUCTION_ALREADY_APPLIED` (انخصم براتب معتمد) · `409 PERIOD_LOCKED`

---

# 7. التأخير

| Method | Path                            | الصلاحية                        | Body                                                                      |
| ------ | ------------------------------- | ------------------------------- | ------------------------------------------------------------------------- |
| GET    | `/attendance/lateness-policy`   | `att.lateness.evaluate`         |                                                                           |
| PUT    | `/attendance/lateness-policy`   | `att.lateness_policy.configure` | `{ tiers: [{ min_occurrences, penalty_type, penalty_days? }] }` (أقصى 10) |
| POST   | `/attendance/lateness/evaluate` | `att.lateness.evaluate`         | `{ branch_id, period: "YYYY-MM" }`                                        |

- `penalty_type`: `warning` · `written_warning` · `salary_deduction` (لازم `penalty_days`، وإلا `422 PENALTY_DAYS_REQUIRED`).
- الافتراضي: 3 مرات إنذار، 5 مرات نص يوم، 7 مرات يوم.
- الـevaluate بيعدّ أيام التأخير بالشهر وبيطلع **جزاء واحد** لكل موظف (أعلى درجة وصلها) بحالة `pending_approval`. إعادة التشغيل بتحدّث الجزاءات اللي لسا ما انعتمدت.

```json
// evaluate response
{
  "created": 1,
  "cancelled": 0,
  "employees": [{ "employee_id": "uuid", "late_days": 5 }]
}
```

**أخطاء:** `422 DUPLICATE_TIER` · `422 PERIOD_IN_FUTURE`

---

# 8. الجزاءات والحوافز — `/hr/disciplinary-actions`

| Method | Path                                    | الصلاحية                         | Body / Query                                                       |
| ------ | --------------------------------------- | -------------------------------- | ------------------------------------------------------------------ | -------------------- |
| POST   | `/hr/disciplinary-actions`              | `hr.disciplinary_action.create`  | `{ employee_id, category, reason, amount?, days?, period? }`       |
| GET    | `/hr/disciplinary-actions`              | `hr.disciplinary_action.view`    | `branch_id, employee_id, status, action_type, period, page, limit` |
| GET    | `/hr/disciplinary-actions/:id`          | `hr.disciplinary_action.view`    |                                                                    |
| POST   | `/hr/disciplinary-actions/:id/decision` | `hr.disciplinary_action.approve` | `{ decision: "approve"                                             | "reject", reason? }` |
| POST   | `/hr/disciplinary-actions/:id/cancel`   | `hr.disciplinary_action.create`  | —                                                                  |
| GET    | `/hr/me/disciplinary-actions`           | `att.check_in.create`            | نفس query                                                          |

| `category`        | `action_type` | المبلغ                                                 |
| ----------------- | ------------- | ------------------------------------------------------ |
| `warning`         | penalty       | ما في (`422 AMOUNT_NOT_ALLOWED`)                       |
| `written_warning` | penalty       | ما في                                                  |
| `deduction`       | penalty       | `amount` **أو** `days` (`422 AMOUNT_OR_DAYS_REQUIRED`) |
| `bonus`           | incentive     | `amount` **أو** `days`                                 |

- `period` = شهر الراتب اللي بينصرف/بينخصم فيه (افتراضي الشهر الحالي).
- `days` بالرواتب = `days × قيمة اليوم`.
- الحالات: `pending_approval` → `approved` / `rejected`، و `cancelled`.

```json
{
  "id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "action_type": "incentive",
  "category": "bonus",
  "reason": "مكافأة أداء",
  "amount": "50.0000",
  "days": null,
  "period_month": "2026-09-01",
  "source": "manual", // أو lateness_policy
  "lateness_tier_level": null,
  "lateness_count": null,
  "status": "approved",
  "decided_by": "uuid",
  "decided_at": "...",
  "rejection_reason": null
}
```

**أخطاء:** `403 CANNOT_ACT_ON_SELF` · `409 ALREADY_DECIDED` · `422 REASON_REQUIRED` · `404 DISCIPLINARY_ACTION_NOT_FOUND`

> ⚠️ **قيد النقاش:** حالياً النظام بيقبل جزاء/حافز على شهر **رواتبه معتمدة** (وما رح ينصرف). غالباً رح ينمنع — بنبلغك.

---

# 9. الكشف الشهري — `/attendance/monthly-sheets`

### المسار

```
generate ──► draft ──(manager-approve)──► manager_approved ──(hr-approve)──► approved 🔒
                 ▲                                │
                 └────────────(reject)────────────┘
```

**`approved` = الشهر مقفول للموظف:** أي تعديل على حضوره/إجازاته/إضافيه لهالشهر بيرجع `409 PERIOD_LOCKED`.

| Method | Path                                             | الصلاحية                       | Body / Query                                              |
| ------ | ------------------------------------------------ | ------------------------------ | --------------------------------------------------------- |
| POST   | `/attendance/monthly-sheets/generate`            | `att.monthly_sheet.generate`   | `{ branch_id, period }`                                   |
| GET    | `/attendance/monthly-sheets`                     | `att.monthly_sheet.view`       | `period` (مطلوب)، `branch_id?`, `employee_id?`, `status?` |
| GET    | `/attendance/monthly-sheets/:id`                 | `att.monthly_sheet.view`       |                                                           |
| POST   | `/attendance/monthly-sheets/:id/manager-approve` | `att.monthly_sheet.approve`    | —                                                         |
| POST   | `/attendance/monthly-sheets/:id/hr-approve`      | `att.monthly_sheet.hr_approve` | —                                                         |
| POST   | `/attendance/monthly-sheets/:id/reject`          | `att.monthly_sheet.hr_approve` | `{ reason }`                                              |

- الـgenerate بيحدّث الكشوف اللي مش معتمدة وبيترك المعتمدة: `{ period, generated, kept_approved }`.

```json
// MonthlySheetView (GET /:id بيرجع كمان days[] و pending)
{
  "id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "period_month": "2026-09-01",
  "status": "draft",
  "scheduled_days": 26,
  "worked_days": 24,
  "net_minutes": 11520,
  "late_days": 2,
  "late_minutes": 25,
  "early_leave_minutes": 0,
  "approved_overtime_minutes": 120,
  "approved_overtime_weighted_minutes": "180.00",
  "absence_days": 1,
  "paid_leave_days": "1.00",
  "unpaid_leave_days": "0.00",
  "short_leave_minutes": 0,
  "incomplete_days": 0,
  "manager_approved_by": null,
  "hr_approved_by": null,
  "rejection_reason": null,
  "days": [
    /* الملخصات اليومية — نفس شكل v1.0 */
  ],
  "pending": { "corrections": 0, "overtime": 0, "leaves": 0, "short_leaves": 0 }
}
```

**الاعتماد بيرفض إذا:** `422 PENDING_ITEMS_PRESENT` (في طلبات معلّقة — التفاصيل بـ`pending`) · `422 INCOMPLETE_DAYS_PRESENT` (أيام ناقصة بصمة) · `422 PERIOD_NOT_ENDED` · `409 INVALID_SHEET_STATUS` · `403 CANNOT_APPROVE_OWN_REQUEST`

---

# 10. الرواتب

## 10.1 الإعدادات — `/hr/payroll-settings`

| Method | Path                   | الصلاحية                        | Body                                           |
| ------ | ---------------------- | ------------------------------- | ---------------------------------------------- |
| GET    | `/hr/payroll-settings` | `hr.payroll.view`               |                                                |
| PUT    | `/hr/payroll-settings` | `hr.payroll_settings.configure` | `{ day_divisor?: 1–31, hours_per_day?: 1–24 }` |

```json
{
  "id": 1,
  "day_divisor": 30,
  "hours_per_day": "8.00",
  "updated_by": null,
  "updated_at": null
}
```

- **قيمة اليوم** = الراتب الأساسي ÷ `day_divisor` · **قيمة الساعة** = قيمة اليوم ÷ `hours_per_day`.
- ⏳ القيم الحالية (30 و8) مؤقتة لحد ما ينحسم القرار.

## 10.2 نسب الضمان الاجتماعي — `/hr/social-security-rates`

| Method | Path                        | الصلاحية                        | Body                                                       |
| ------ | --------------------------- | ------------------------------- | ---------------------------------------------------------- |
| GET    | `/hr/social-security-rates` | `hr.payroll.view`               |                                                            |
| POST   | `/hr/social-security-rates` | `hr.statutory_config.configure` | `{ effective_from, employee_rate, employer_rate, notes? }` |

```json
{ "current": { "id": "uuid", "effective_from": "2026-01-01", "employee_rate": "7.5000", "employer_rate": "14.2500", "notes": null },
  "history": [ ... ] }
```

- النسب **بالمية** (0–100). **ما في تعديل ولا حذف** — لتغيير النسبة ضيفي سطر بتاريخ سريان جديد. المسيرة بتاخد النسبة السارية بآخر يوم بالشهر.
- **أخطاء:** `409 EFFECTIVE_DATE_EXISTS`

## 10.3 مسيرات الرواتب — `/hr/payroll-runs`

### المسار

```
POST ──► draft ──calculate (مرات)──► draft ──submit──► pending_approval ──approve──► posted 🔒
           ▲                                                 │
           └─────────────────────reject {reason}─────────────┘
draft / pending_approval ──cancel──► cancelled
```

| Method | Path                                                     | الصلاحية                  | Body / Query            |
| ------ | -------------------------------------------------------- | ------------------------- | ----------------------- |
| POST   | `/hr/payroll-runs`                                       | `hr.payroll.create`       | `{ period: "YYYY-MM" }` |
| GET    | `/hr/payroll-runs?year&status`                           | `hr.payroll.view`         | array                   |
| GET    | `/hr/payroll-runs/:id`                                   | `hr.payroll.view`         |                         |
| GET    | `/hr/payroll-runs/:id/lines?branch_id&search&page&limit` | `hr.payroll.view`         | صفحات                   |
| POST   | `/hr/payroll-runs/:id/actions/calculate`                 | `hr.payroll.calculate`    | —                       |
| POST   | `/hr/payroll-runs/:id/actions/submit`                    | `hr.payroll.calculate`    | —                       |
| POST   | `/hr/payroll-runs/:id/actions/approve`                   | `hr.payroll.approve`      | —                       |
| POST   | `/hr/payroll-runs/:id/actions/reject`                    | `hr.payroll.approve`      | `{ reason }`            |
| POST   | `/hr/payroll-runs/:id/actions/cancel`                    | `hr.payroll.create`       | —                       |
| GET    | `/hr/payroll-runs/:id/bank-file`                         | `hr.bank_transfer.create` | **CSV download**        |
| GET    | `/hr/payroll-runs/:id/bank-file/summary`                 | `hr.bank_transfer.create` | JSON                    |

- مسيرة **وحدة بالشهر** بتنعمل بالفرع الأم وبتشمل **موظفي كل الفروع** اللي كانوا على رأس عملهم بالشهر.
- **الاعتماد لازم يكون من شخص غير اللي رفع المسيرة.**
- كل الـactions بترجع `200` مع المسيرة المحدّثة (الـcalculate بيرجع شكل خاص تحت).

```json
// PayrollRun
{
  "id": "uuid", "period_month": "2026-09-01", "branch_id": "uuid (الفرع الأم)", "status": "posted",
  "employee_count": 3, "currency_code": "JOD",
  "total_earnings": "1622.3333", "total_deductions": "23.3333", "total_gross": "1599.0000",
  "total_employee_ss": "112.3000", "total_employer_ss": "213.3700", "total_net": "1486.7000",
  "ss_employee_rate": "7.5000", "ss_employer_rate": "14.2500", "day_divisor": 30, "hours_per_day": "8.00",
  "journal_entry_id": "uuid",
  "calculated_at": "...", "calculated_by": "uuid", "submitted_at": "...", "submitted_by": "uuid",
  "approved_at": "...", "approved_by": "uuid", "rejection_reason": null,
  "cancelled_at": null, "cancelled_by": null, "created_by": "uuid", "created_at": "..."
}

// calculate response
{ "run": { ...PayrollRun },
  "lines_calculated": 3,
  "warnings": [ { "employee_id": "uuid", "employee_code": "EMP-00003", "code": "MISSING_BANK_IBAN" } ] }
```

### سطر الموظف (PayrollLine)

```json
{
  "id": "uuid",
  "payroll_run_id": "uuid",
  "employee_id": "uuid",
  "branch_id": "uuid (فرع الموظف)",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "payable_days": "30.00",
  "base_salary": "700.0000", // بعد التناسب إذا شهر جزئي
  "allowances_amount": "0.0000", // من العقد
  "overtime_amount": "0.0000", // الدقائق الموزونة المعتمدة ÷ 60 × قيمة الساعة
  "bonus_amount": "50.0000", // الحوافز المعتمدة
  "attendance_deduction_amount": "0.0000", // غياب / تجاوز رصيد / بدون راتب / مغادرات
  "penalty_amount": "23.3333", // الجزاءات المعتمدة
  "gross_pay": "726.6667",
  "social_security_base": "700.0000", // الأساسي بس — البدلات مش داخلة
  "employee_ss": "52.5000",
  "employer_ss": "99.7500",
  "net_pay": "674.1667",
  "day_value": "23.3333",
  "hour_value": "2.9167",
  "bank_name": "Arab Bank",
  "bank_iban": "JO94...",
  "warnings": [],
  "components": [
    {
      "code": "base_salary",
      "type": "earning",
      "label": "Base salary",
      "amount": "700.0000"
    },
    {
      "code": "bonus",
      "type": "earning",
      "label": "مكافأة أداء",
      "amount": "50.0000",
      "source_id": "uuid"
    },
    {
      "code": "penalty",
      "type": "deduction",
      "label": "خصم يوم",
      "amount": "23.3333",
      "days": "1.00",
      "source_id": "uuid"
    },
    {
      "code": "social_security_employee",
      "type": "deduction",
      "label": "Social security (employee)",
      "amount": "52.5000"
    },
    {
      "code": "social_security_employer",
      "type": "info",
      "label": "Social security (employer)",
      "amount": "99.7500"
    }
  ]
}
```

| `components[].code`        | النوع     | ملاحظة                                                                                            |
| -------------------------- | --------- | ------------------------------------------------------------------------------------------------- |
| `base_salary`              | earning   |                                                                                                   |
| `allowance`                | earning   | `label` = اسم البدل من العقد                                                                      |
| `overtime`                 | earning   |                                                                                                   |
| `bonus`                    | earning   |                                                                                                   |
| `attendance_deduction`     | deduction | `label`: Unauthorized absence / Leave above balance / Unpaid leave / Short leaves without balance |
| `penalty`                  | deduction |                                                                                                   |
| `social_security_employee` | deduction |                                                                                                   |
| `social_security_employer` | **info**  | على الشركة — **مش من راتب الموظف**، اعرضيه للمعلومة بس                                            |

### المعادلة

```
gross = الأساسي + البدلات + الإضافي + الحوافز − خصومات الحضور − الجزاءات
ss_base = الأساسي (إذا الموظف مشترك بالضمان، غير هيك 0)
employee_ss = ss_base × نسبة الموظف     employer_ss = ss_base × نسبة الشركة
net = gross − employee_ss
شهر جزئي (تعيين/إنهاء خدمة بنص الشهر): الأساسي والبدلات × (أيام الخدمة ÷ أيام الشهر)
```

### التحذيرات (`warnings`)

| الكود               | المعنى                            | بيمنع الرفع؟ |
| ------------------- | --------------------------------- | :----------: |
| `MISSING_BANK_IBAN` | ما في IBAN، ما رح يطلع بملف البنك |      لا      |
| `PARTIAL_MONTH`     | تعيين أو إنهاء خدمة خلال الشهر    |      لا      |
| `ZERO_BASE_SALARY`  | الراتب الأساسي صفر                |      لا      |
| `NEGATIVE_NET_PAY`  | الصافي بالسالب                    |    **اه**    |

### الأخطاء

| الكود                                          | HTTP | متى                                                                                                                                |
| ---------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `PAYROLL_RUN_EXISTS`                           | 409  | في مسيرة (مش ملغية) لنفس الشهر                                                                                                     |
| `HEAD_OFFICE_NOT_FOUND`                        | 422  | ما في فرع أم                                                                                                                       |
| `STATUTORY_CONFIG_MISSING`                     | 422  | ما في نسبة ضمان سارية                                                                                                              |
| `ATTENDANCE_NOT_APPROVED`                      | 422  | كشوف مش معتمدة — `employees: [{ employee_id, employee_code, full_name, branch_id, sheet_status }]` (`sheet_status` ممكن `missing`) |
| `PAYROLL_NOT_CALCULATED`                       | 422  | رفع قبل الاحتساب                                                                                                                   |
| `NEGATIVE_NET_PAY`                             | 422  | رفع وفي صافي سالب — `employees: [{ employee_id, employee_code, net_pay }]`                                                         |
| `INVALID_PAYROLL_STATUS`                       | 409  | الـaction مش مسموح بالحالة — `status`, `allowed_statuses`                                                                          |
| `CANNOT_APPROVE_OWN_SUBMISSION`                | 403  | نفس الشخص رفع وبده يعتمد                                                                                                           |
| `ACCOUNT_MAPPING_MISSING`                      | 422  | حسابات الرواتب مش مربوطة بالمحاسبة — `mapping_key`                                                                                 |
| `FISCAL_YEAR_NOT_CONFIGURED` / `PERIOD_CLOSED` | 422  | الفترة المحاسبية مسكّرة                                                                                                            |
| `PAYROLL_NOT_APPROVED`                         | 409  | ملف البنك قبل الاعتماد                                                                                                             |
| `PAYROLL_RUN_NOT_FOUND`                        | 404  |                                                                                                                                    |

### عند الاعتماد (posted)

- بينعمل **قيد محاسبي** نوعه `payroll` بتاريخ آخر يوم بالشهر، مقسوم حسب فرع كل موظف:

  | الحساب (mapping key)             | مدين                | دائن                 |
  | -------------------------------- | ------------------- | -------------------- |
  | `salaries_expense` (5301 رواتب)  | gross + ضمان الشركة |                      |
  | `social_security_payable` (2104) |                     | ضمان الموظف + الشركة |
  | `salaries_payable` (2103)        |                     | الصافي               |

- `journal_entry_id` بالمسيرة بيوصّل للقيد: `GET /accounting/journal-entries/:id`.
- خصومات الحضور بتتعلّم إنها انخصمت. المسيرة المعتمدة **ما بتتعدّل ولا بتنلغى**.

## 10.4 ملف البنك

**`GET /hr/payroll-runs/:id/bank-file`** — بيرجع ملف CSV (UTF-8 مع BOM، بيفتح بالإكسل والعربي سليم):

```
employee_code,full_name,bank_name,iban,amount,currency
"EMP-00002","Ahmad Saleh","Arab Bank","JO94CBJO0010000000000131000302","674.17","JOD"
```

Headers: `Content-Disposition: attachment; filename="payroll-2026-09.csv"` · `X-Payroll-Included` · `X-Payroll-Total` · `X-Payroll-Exceptions`

للتحميل من الواجهة استعملي `fetch` مع التوكن ← `response.blob()` ← رابط تحميل (مش `<a href>` مباشر لأنه بده Authorization).

**`GET /hr/payroll-runs/:id/bank-file/summary`** — اعرضيه قبل التحميل:

```json
{
  "filename": "payroll-2026-09.csv",
  "included": 1,
  "total_amount": "674.17",
  "exceptions": [
    {
      "employee_id": "uuid",
      "employee_code": "EMP-00003",
      "full_name": "Omar Test",
      "net_pay": "556.00"
    }
  ]
}
```

`exceptions` = موظفين بدون IBAN، لازم ينصرفلهم بطريقة ثانية.

## 10.5 قسيمة الراتب — `GET /hr/me/payslips?year=2026`

- لأي مستخدم مربوط بموظف (بدون صلاحية خاصة). بترجع **المسيرات المعتمدة بس**.
- Response: array من `PayrollLine` + `period_month`، الأحدث أول.
- **أخطاء:** `404 EMPLOYEE_PROFILE_NOT_FOUND`

---

# 11. الترتيب المقترح لشاشة الرواتب (آخر الشهر)

1. **الحضور:** شغّلي الغياب ← تقييم التأخير ← اعتماد الجزاءات ← تحويل المغادرات.
2. **الكشوف:** generate ← مدير الفرع يعتمد ← HR يعتمد (لكل الفروع).
3. **الرواتب:** إنشاء مسيرة ← احتساب ← مراجعة التحذيرات والسطور ← رفع.
4. **المحاسب:** اعتماد (أو إرجاع مع سبب) ← ملخص ملف البنك ← تحميل الملف.
5. **الموظف:** بيشوف قسيمته من "رواتبي".

> إذا الاحتساب رجّع `ATTENDANCE_NOT_APPROVED`، اعرضي القائمة مع زر يودّي على كشف كل موظف.
