# عقد الواجهة — الإشعارات: أحداث HR والحضور (N-2)

**النسخة:** 1.0 — 2026-10-14 · مكمّل لـ `Notifications_Contract_N1_AR.md` (نفس الـ endpoints ونفس شكل الإشعار)

هاد الملف بيوضح **كل نوع صار يتولّد**: لمين بيوصل، والـ `params` اللي بتيجي معه، وشو الـ `entity` لفتح الشاشة الصح.

**قواعد عامة:**

- كل إشعارات "بانتظار موافقتك" (`priority: action`) **بتنحسم عند الكل** أول ما حدا ياخد القرار، أو لما الطلب ينلغى.
- إشعارات الموافقة **بتتجمّع لكل فرع خلال ساعة** (`group.count`).
- ما في إشعار للشخص اللي عمل الحدث نفسه.
- المبالغ نص بخانتين + `currency_code`. التواريخ `YYYY-MM-DD`. الأوقات `HH:MM`.

---

## 1. الإجازات (من N-1)

| type                                | لمين                                     | params                                           | entity.kind     |
| ----------------------------------- | ---------------------------------------- | ------------------------------------------------ | --------------- |
| `leave.pending_hr`                  | `att.leave_request.hr_approve` على الفرع | `employee_name, leave_type_name, from, to, days` | `leave_request` |
| `leave.pending_manager`             | `att.leave_request.approve`              | نفسها + `is_excess`                              | `leave_request` |
| `leave.approved` / `leave.rejected` | الموظف                                   | نفسها + `reason`                                 | `leave_request` |
| `leave.converted_to_deduction`      | الموظف                                   | نفسها + `excess_days`                            | `leave_request` |

## 2. المغادرات

| type                                 | لمين                                                                           | params                                                     | entity.kind           |
| ------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------- | --------------------- |
| `short_leave.pending`                | خطوة HR: `att.short_leave.hr_approve` · خطوة المدير: `att.short_leave.approve` | `employee_name, date, start, end, step` (`hr` / `manager`) | `short_leave_request` |
| `short_leave.approved` / `.rejected` | الموظف                                                                         | `employee_name, date, start, end, reason`                  | `short_leave_request` |

## 3. تصحيح البصمة

| type                                | لمين                     | params                                | entity.kind          |
| ----------------------------------- | ------------------------ | ------------------------------------- | -------------------- |
| `correction.pending`                | `att.correction.approve` | `employee_name, work_date, direction` | `correction_request` |
| `correction.approved` / `.rejected` | الموظف                   | `work_date, direction, reason`        | `correction_request` |

## 4. الساعات الإضافية

| type               | لمين                   | params                         | entity.kind       |
| ------------------ | ---------------------- | ------------------------------ | ----------------- |
| `overtime.pending` | `att.overtime.approve` | `employee_name, date, minutes` | `overtime_record` |

بيتولّد لما يومية الموظف تنحسب وفيها إضافي. بينحسم بالموافقة/الرفض أو إذا الإضافي انشال.

## 5. تبديل الشفتات

| type                                        | لمين                    | params                                                                   | entity.kind  |
| ------------------------------------------- | ----------------------- | ------------------------------------------------------------------------ | ------------ |
| `swap.requested_to_me`                      | الزميل                  | `requester_name, target_name, kind` (`cover` / `exchange`), `shift_date` | `shift_swap` |
| `swap.peer_accepted` / `swap.peer_rejected` | الطالب                  | نفسها + `reason`                                                         | `shift_swap` |
| `swap.pending_manager`                      | `hr.shift_swap.approve` | نفسها                                                                    | `shift_swap` |
| `swap.approved` / `swap.rejected`           | الطرفين                 | نفسها + `reason`                                                         | `shift_swap` |
| `swap.cancelled`                            | الزميل                  | نفسها                                                                    | `shift_swap` |

## 6. السلف

| type                              | لمين                         | params                                                 | entity.kind                      |
| --------------------------------- | ---------------------------- | ------------------------------------------------------ | -------------------------------- |
| `advance.pending_manager`         | `hr.advance.manager_approve` | `employee_name, request_number, amount, currency_code` | `advance` (`label` = رقم السلفة) |
| `advance.pending_hr`              | `hr.advance.hr_approve`      | نفسها                                                  | `advance`                        |
| `advance.pending_disbursement`    | `hr.advance.disburse`        | نفسها                                                  | `advance`                        |
| `advance.approved` / `.disbursed` | الموظف                       | نفسها                                                  | `advance`                        |
| `advance.rejected`                | الموظف                       | نفسها + `reason`                                       | `advance`                        |

## 7. العقوبات والحوافز

| type                                                        | لمين                                                        | params                                          | entity.kind           |
| ----------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| `discipline.pending`                                        | `hr.disciplinary_action.approve` (يدوي أو من سياسة التأخير) | `employee_name, category, period`               | `disciplinary_action` |
| `discipline.penalty_applied` / `discipline.incentive_added` | الموظف (بعد الاعتماد)                                       | `category, amount, days, currency_code, period` | `disciplinary_action` |

`category`: `warning, written_warning, deduction, bonus` (أو تصنيف سياسة التأخير).

## 8. الحضور

| type                             | لمين                                                                               | params                             | entity.kind                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| `attendance.absence_recorded`    | الموظف                                                                             | `date`                             | `absence`                                                                           |
| `attendance.shift_assigned`      | الموظف (بتتجمّع لكل موظف)                                                          | `date, start, end, shift_name`     | `shift_assignment`                                                                  |
| `attendance.monthly_sheet_ready` | الموظف (بعد اعتماد HR)                                                             | `period` (`YYYY-MM`)               | `monthly_sheet`                                                                     |
| `monthly_sheet.pending`          | خطوة المدير: `att.monthly_sheet.approve` · خطوة HR: `att.monthly_sheet.hr_approve` | `period, branch_name, count, step` | `monthly_sheet_batch` (`id` = `branch:period:step` — افتحي قائمة كشوف الفرع والشهر) |

> إشعار المدراء للكشوف بينحسم لما **آخر** كشف بالفرع والشهر يتوافق عليه، وبعدها بيوصل للـ HR.

## 9. الرواتب

| type                       | لمين                           | params                                             | entity.kind                    |
| -------------------------- | ------------------------------ | -------------------------------------------------- | ------------------------------ |
| `payroll.pending_approval` | `hr.payroll.approve`           | `period, employee_count, total_net, currency_code` | `payroll_run`                  |
| `payroll.approved`         | `hr.payroll.view`              | نفسها                                              | `payroll_run`                  |
| `payroll.returned`         | اللي قدّم المسيّرة             | نفسها + `reason`                                   | `payroll_run`                  |
| `payroll.payslip_ready`    | كل موظف بالمسيّرة (**إلزامي**) | `period, net, currency_code`                       | `payroll_run` — افتحي "قسائمي" |

## 10. التقييمات

| type                          | لمين    | params                                  | entity.kind          |
| ----------------------------- | ------- | --------------------------------------- | -------------------- |
| `performance.review_received` | الموظف  | `period_from, period_to, reviewer_name` | `performance_review` |
| `performance.acknowledged`    | المقيّم | `employee_name, has_comment`            | `performance_review` |

`review_received` بينحسم لما الموظف يعترف بالتقييم.

---

## لسا مش مفعّلة (بالكتالوج، بتيجي لاحقاً)

- `advance.installment_deducted` (بده الرصيد الباقي).
- كل المهام المجدولة: `attendance.shift_starting`, `attendance.missing_checkout`, `attendance.absent_today`, `attendance.late_today`, `documents.*`, `hr.probation_ending`, `approvals.overdue_digest` → **N-5**.
- المخزون والتحويلات والمحاسبة والأمان → **N-3**.

---

## نتائج التست (2026-10-14)

| السيناريو                                                                                                                     | النتيجة                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| مغادرة: HR ← مدير ← "انقبلت" للموظف، والإشعارات انحسمت                                                                        | ✅                                                                          |
| تصحيح بصمة: انرفض ← الموظف وصله السبب                                                                                         | ✅                                                                          |
| سلفة: مدير ← HR ← "انقبلت" (60.00 JOD، ADV-000010) ← الإلغاء حسم "بانتظار الصرف"؛ والرفض وصل مع السبب                         | ✅                                                                          |
| تبديل شفت: الطلب والإلغاء (الإشعارات للزميل)                                                                                  | ✅                                                                          |
| خصم 5.00 ومكافأة 10.00 ← الموظف وصله `penalty_applied` و `incentive_added`                                                    | ✅                                                                          |
| تعيين شفت ← `attendance.shift_assigned` (08:00–16:00، صباحي)                                                                  | ✅                                                                          |
| تقييم: تقديم ← الموظف وصله؛ اعترف بتعليق ← المقيّم وصله `performance.acknowledged` (`has_comment: true`)، وإشعار الموظف انحسم | ✅                                                                          |
| الكشوف الشهرية، الرواتب، الغياب، الإضافي                                                                                      | مكتوبين ومربوطين، **لسا ما انجربوا بالتست** (بدهم شهر مسكّر ومسيّرة محسوبة) |
