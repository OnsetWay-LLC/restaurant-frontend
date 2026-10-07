# HR — Contract v1.2 (السلف، نهاية الخدمة، تبديل الورديات، تقييم الأداء + تعديلات الرواتب)

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**التاريخ:** 2026-10-07
**بيكمّل:** `HR_Attendance_Contract_v1.0_AR.md` (0–2) و `HR_Leaves_Discipline_Payroll_Contract_v1.1_AR.md` (3–5)

> كل الـendpoints بهالملف **انعملها تست** على السيرفر، إلا خصم أقساط السلف بمسيرة الرواتب (الكود جاهز، بينجرّب أول مسيرة لتشرين الأول).
> نفس قواعد العقود السابقة: `Authorization: Bearer <token>`، الأرقام المالية `string` بـ4 منازل، التواريخ `YYYY-MM-DD`، الشهر `YYYY-MM`، الخطأ `{ code, message, ...تفاصيل }`، القوائم `{ items, total, page, limit }`.

---

# 0. تعديلات على عقد v1.1 (مهم)

| الموضوع                         | قبل                            | هلأ                                                                         |
| ------------------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| أساس الضمان الاجتماعي           | الأساسي بس                     | **الأساسي + البدلات + الحوافز المتكررة**                                    |
| الحافز                          | —                              | حقل جديد `is_recurring` (للـ`bonus` بس). المتكرر بيدخل بالضمان              |
| جزاء/حافز على شهر رواتبه مسكّرة | كان بينقبل وما بينصرف          | **بيترحّل تلقائياً لأول شهر مفتوح**. الشهر الأصلي بـ`original_period_month` |
| سطر الراتب                      | —                              | حقل جديد `advance_deduction_amount` + component `advance_installment`       |
| المسيرة                         | —                              | حقل جديد `total_advance_deductions`                                         |
| الصافي                          | gross − ضمان الموظف            | gross − ضمان الموظف − **أقساط السلف**                                       |
| القيد المحاسبي                  | 3 أسطر                         | + سطر دائن `employee_advances` (1105 سلف موظفين) بقيمة الأقساط              |
| إعدادات الرواتب                 | `day_divisor`, `hours_per_day` | + إعدادات نهاية الخدمة `eos_*` (القسم 3)                                    |

### الجزاءات والحوافز — `POST /hr/disciplinary-actions`

```json
{
  "employee_id": "uuid",
  "category": "bonus",
  "reason": "حافز شهري",
  "amount": 40,
  "is_recurring": true,
  "period": "2026-10"
}
```

- `is_recurring` مع غير `bonus` ← `422 RECURRING_ONLY_FOR_BONUS`.
- الكائن بيرجع فيه: `is_recurring: boolean`, `original_period_month: "2026-09-01" | null`.
- "الشهر المسكّر" = مسيرة رواتبه `pending_approval` أو `posted`. الترحيل بيصير عند التسجيل، وعند الاعتماد إذا انسكّر الشهر بالنص، وكمان لجزاءات التأخير.
- 💡 بالواجهة: إذا `original_period_month` مش null اعرضي "انتقل من شهر X".

### سطر الراتب — components جديدة

| `code`                | النوع     | ملاحظة                                                                                      |
| --------------------- | --------- | ------------------------------------------------------------------------------------------- |
| `recurring_bonus`     | earning   | حافز متكرر (بيدخل بالضمان)                                                                  |
| `advance_installment` | deduction | قسط سلفة — `label`: `Advance ADV-000001 (installment 1, 2026-10)`، `source_id` = سطر الجدول |

### تحذير جديد بالاحتساب

| الكود                        | المعنى                                                         |
| ---------------------------- | -------------------------------------------------------------- |
| `ADVANCE_PARTIALLY_DEDUCTED` | الصافي ما كفّى القسط؛ انخصم المتوفر والباقي بينخصم الشهر الجاي |

---

# 1. الصلاحيات

### السلف

| الصلاحية                                  | OWNER | HR_MANAGER | BRANCH_MANAGER | ACCOUNTANT | باقي الموظفين\* | AUDITOR |
| ----------------------------------------- | :---: | :--------: | :------------: | :--------: | :-------------: | :-----: |
| `hr.advance.view`                         |  ✅   |     ✅     |       ✅       |     ✅     |                 |   ✅    |
| `hr.advance.create` (يطلب لحاله)          |  ✅   |     ✅     |       ✅       |     ✅     |       ✅        |         |
| `hr.advance.manager_approve`              |  ✅   |     ✅     |       ✅       |            |                 |         |
| `hr.advance.hr_approve` (+ خطة السداد)    |  ✅   |     ✅     |                |            |                 |         |
| `hr.advance.disburse` (الصرف)             |  ✅   |            |                |     ✅     |                 |         |
| `hr.advance.repayment.record` (سداد نقدي) |  ✅   |     ✅     |                |     ✅     |                 |         |

### تبديل الورديات والتقييم

| الصلاحية                              | OWNER | HR_MANAGER | BRANCH_MANAGER | باقي الموظفين\*\* | AUDITOR |
| ------------------------------------- | :---: | :--------: | :------------: | :---------------: | :-----: |
| `hr.shift_swap.create`                |  ✅   |     ✅     |       ✅       |        ✅         |         |
| `hr.shift_swap.approve` (مدير الفرع)  |  ✅   |     ✅     |       ✅       |                   |         |
| `hr.performance.configure` (المعايير) |  ✅   |     ✅     |                |                   |         |
| `hr.performance.review` (يكتب تقييم)  |  ✅   |     ✅     |       ✅       |                   |         |
| `hr.performance.view` (يشوف الكل)     |  ✅   |     ✅     |       ✅       |                   |   ✅    |

### نهاية الخدمة

`GET` الحساب بصلاحية `hr.payroll.view`؛ تعديل الإعدادات بـ`hr.payroll_settings.configure`.

\* CASHIER, WAITER, KITCHEN, STOREKEEPER, DRIVER. \*\* + SHIFT_SUPERVISOR, ACCOUNTANT.

> شاشات `me/...` بتشتغل بس إذا المستخدم **مربوط بموظف**، غير هيك `403 NOT_LINKED_TO_EMPLOYEE`.

---

# 2. السلف — `/employee-advances`

### المسار

```
pending_manager ─(مدير الفرع)→ pending_hr ─(HR + خطة السداد)→ approved
   ─(المحاسب يصرف)→ disbursed ─(أقساط الرواتب / سداد نقدي)→ settled
pending_manager / pending_hr ──reject {reason}──► rejected
pending_* (صاحب الطلب) / approved (HR) ──cancel──► cancelled
```

- **طلب مفتوح واحد** لكل موظف (pending\_\* أو approved) ← `409 ADVANCE_ALREADY_OPEN`.
- ما حدا بيوافق أو بيرفض أو بيصرف سلفته هو: `403 CANNOT_APPROVE_OWN_REQUEST`.

| Method | Path                                                      | الصلاحية                      | Body / Query                                                    |
| ------ | --------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------- |
| POST   | `/employee-advances/requests`                             | `hr.advance.create`           | `{ amount, reason, needed_by?, employee_id? }`                  |
| GET    | `/employee-advances/requests`                             | `hr.advance.view`             | `branch_id, employee_id, status, page, limit`                   |
| GET    | `/employee-advances/requests/:id`                         | `hr.advance.view`             | — (مع الجدول والحركات)                                          |
| GET    | `/employee-advances/me/requests`                          | `hr.advance.create`           | `status, page, limit` (مع الجدول والحركات)                      |
| POST   | `/employee-advances/requests/:id/actions/manager-approve` | `hr.advance.manager_approve`  | `{ note? }`                                                     |
| POST   | `/employee-advances/requests/:id/actions/hr-approve`      | `hr.advance.hr_approve`       | `{ plan_type, installments_count?, first_due_month?, note? }`   |
| POST   | `/employee-advances/requests/:id/actions/reject`          | (معتمد الخطوة الحالية)        | `{ reason }`                                                    |
| POST   | `/employee-advances/requests/:id/actions/cancel`          | `hr.advance.create`           | —                                                               |
| POST   | `/employee-advances/requests/:id/actions/disburse`        | `hr.advance.disburse`         | `{ account_id, reference? }`                                    |
| POST   | `/employee-advances/requests/:id/repayments`              | `hr.advance.repayment.record` | `{ amount, account_id, reference? }` + Header `Idempotency-Key` |

- `employee_id` بالإنشاء: لمدير الفرع أو الـHR (طلب نيابة عن موظف). بدونه = لنفسي. نيابة بدون صلاحية ← `403 NOT_ALLOWED_FOR_OTHERS`.
- كل الـactions بترجع `200` مع **التفاصيل الكاملة** (`AdvanceDetail`).

### خطة السداد (موافقة الـHR)

| `plan_type`      | الحقول                                          | الجدول                                                                                    |
| ---------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `installments`   | `installments_count` (1–60) + `first_due_month` | أقساط شهرية متساوية، **باقي التقريب على آخر قسط** (100 ÷ 3 = 33.3333 + 33.3333 + 33.3334) |
| `single_payment` | `first_due_month`                               | قسط واحد                                                                                  |
| `manual_cash`    | —                                               | ما في أقساط؛ بتنسدّ نقداً بس                                                              |

- `first_due_month` بالماضي ← `422 INVALID_FIRST_DUE_MONTH`.

### الصرف (المحاسب)

- `account_id` = حساب الصندوق أو البنك اللي طلعت منه المصاري (من شجرة الحسابات — `GET /accounting/accounts`).
- القيد: **مدين** 1105 سلف موظفين / **دائن** الحساب المختار. (`entry_type: "advance"`, `source_module: "ADV"`)
- إذا اختار حساب السلف نفسه ← `422 INVALID_PAYMENT_ACCOUNT`.
- إذا حساب السلف مش مربوط ← `422 ACCOUNT_MAPPING_MISSING` (`mapping_key: "employee_advances"`).

### السداد النقدي

- بيروح على أقدم الأقساط المفتوحة. القيد: **مدين** الصندوق/البنك / **دائن** 1105.
- ابعتي `Idempotency-Key` (UUID) بالـheader — نفس المفتاح مرتين بيتسجّل **مرة وحدة** (ضد الضغط المزدوج).
- أكبر من الرصيد ← `422 AMOUNT_EXCEEDS_BALANCE` (مع `remaining_balance`).
- لما الرصيد يصير صفر ← الحالة `settled` والأقساط الباقية `cancelled`.

### الخصم من الرواتب (تلقائي)

- المسيرة بتاخد كل قسط **مستحق لحد شهرها** (وأي باقي من أشهر قبل) للسلف المصروفة، الأقدم أول.
- **ما بتخلي الصافي سالب**: بتخصم المتوفر، والباقي بيضل على القسط وبينخصم الشهر الجاي (`ADVANCE_PARTIALLY_DEDUCTED`).
- القسط بيتعلّم مدفوع **بس لما المسيرة تنعتمد** — إعادة الاحتساب أو إلغاء المسيرة ما بيأثر.

```json
// AdvanceDetail
{
  "id": "uuid",
  "request_number": "ADV-000001",
  "employee_id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "branch_id": "uuid",
  "amount": "100.0000",
  "reason": "ظرف طارئ",
  "needed_by": null,
  "status": "disbursed",
  "plan_type": "installments",
  "installments_count": 3,
  "first_due_month": "2026-10-01",
  "remaining_balance": "60.0000",
  "manager_decided_by": "uuid",
  "manager_decided_at": "...",
  "manager_note": "موافق",
  "hr_decided_by": "uuid",
  "hr_decided_at": "...",
  "hr_note": null,
  "rejection_reason": null,
  "rejected_by": null,
  "cancelled_by": null,
  "cancelled_at": null,
  "disbursement_account_id": "uuid",
  "disbursement_reference": "صندوق الفرع",
  "disbursement_journal_entry_id": "uuid",
  "disbursed_by": "uuid",
  "disbursed_at": "...",
  "settled_at": null,
  "created_by": "uuid",
  "created_at": "...",
  "lines": [
    {
      "id": "uuid",
      "installment_number": 1,
      "due_month": "2026-10-01",
      "expected_amount": "33.3333",
      "paid_amount": "33.3333",
      "status": "paid",
      "payroll_run_id": null
    },
    {
      "id": "uuid",
      "installment_number": 2,
      "due_month": "2026-11-01",
      "expected_amount": "33.3333",
      "paid_amount": "6.6667",
      "status": "upcoming",
      "payroll_run_id": null
    },
    {
      "id": "uuid",
      "installment_number": 3,
      "due_month": "2026-12-01",
      "expected_amount": "33.3334",
      "paid_amount": "0.0000",
      "status": "upcoming",
      "payroll_run_id": null
    }
  ],
  "transactions": [
    {
      "id": "uuid",
      "line_id": null,
      "amount": "40.0000",
      "source": "manual_cash",
      "payroll_run_id": null,
      "account_id": "uuid",
      "reference": null,
      "journal_entry_id": "uuid",
      "recorded_by": "uuid",
      "created_at": "..."
    }
  ]
}
```

- `lines[].status`: `upcoming` · `paid` · `cancelled`. الباقي من القسط = `expected_amount − paid_amount`.
- `transactions[].source`: `payroll_deduction` · `manual_cash`.

**أخطاء:** `409 INVALID_ADVANCE_STATUS` (مع `status`, `allowed_statuses`) · `404 ADVANCE_NOT_FOUND` · `404 EMPLOYEE_NOT_FOUND` · `422 EMPLOYEE_TERMINATED` · `403 NOT_CURRENT_APPROVER` · `403 CANNOT_CANCEL`

---

# 3. مكافأة نهاية الخدمة (حساب بس)

> قرار المشروع: **ما في تسوية ولا اعتماد ولا قيد** — شاشة بتعرض المبلغ المستحق.

### الإعدادات — ضمن `GET/PUT /hr/payroll-settings`

| الحقل                      | القيم                                                     | الافتراضي     |
| -------------------------- | --------------------------------------------------------- | ------------- |
| `eos_basis`                | `base_salary` · `base_plus_allowances`                    | `base_salary` |
| `eos_days_per_year`        | 0–365                                                     | `30.00`       |
| `eos_min_service_months`   | 0–600 (أقل منه = 0)                                       | `12`          |
| `eos_prorate_partial_year` | `true` (السنة الناقصة بالتناسب) · `false` (سنين كاملة بس) | `true`        |

```
المبلغ = (الأساس ÷ day_divisor) × eos_days_per_year × السنوات
السنوات = أيام الخدمة ÷ 365  (أو الجزء الصحيح إذا prorate = false)
```

### `GET /hr/employees/:id/end-of-service?as_of=YYYY-MM-DD`

- `as_of` اختياري: افتراضي تاريخ إنهاء الخدمة، وإذا ما في = اليوم.

```json
{
  "employee_id": "uuid",
  "employee_code": "EMP-00003",
  "full_name": "Omar Test",
  "employment_status": "terminated",
  "hire_date": "2025-01-01",
  "end_date": "2026-10-06",
  "service_days": 644,
  "service_months": 21,
  "service_years": "1.7644",
  "counted_years": "1.7644",
  "basis": "base_salary",
  "base_salary": "520.0000",
  "allowances": "75.0000",
  "basis_amount": "520.0000",
  "day_value": "17.3333",
  "days_per_year": "30.00",
  "min_service_months": 12,
  "prorate_partial_year": true,
  "entitled": true,
  "amount": "917.4795",
  "currency_code": "JOD"
}
```

- `entitled: false` ← خدمته أقل من الحد الأدنى، و`amount: "0.0000"`.
- `allowances` = بدلات آخر عقد (حتى لو منتهي).
- **أخطاء:** `422 INVALID_END_DATE` (قبل التعيين) · `404 EMPLOYEE_NOT_FOUND`

---

# 4. تبديل الورديات — `/hr/shift-swap-requests`

### المسار

```
pending_target_approval ─(الزميل)→ pending_manager_approval ─(مدير الفرع)→ approved ✅ الورديات بتنتقل
        │                                  │
        └──reject (الزميل)──► rejected ◄──reject (المدير)
pending_* ──cancel (صاحب الطلب)──► cancelled
pending_* بدون رد 48 ساعة ──► expired
```

- **تغطية**: بدون `target_shift_assignment_id` ← الزميل بياخد ورديتي.
- **تبادل**: مع `target_shift_assignment_id` ← أنا باخد ورديته وهو بياخد ورديتي.

| Method | Path                                                  | الصلاحية                | Body / Query                                                                        |
| ------ | ----------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| POST   | `/hr/shift-swap-requests`                             | `hr.shift_swap.create`  | `{ shift_assignment_id, target_employee_id, target_shift_assignment_id?, reason? }` |
| GET    | `/hr/me/shift-swap-requests`                          | `hr.shift_swap.create`  | `status, page, limit` — طلباتي **والطلبات اللي جاية إلي**                           |
| GET    | `/hr/shift-swap-requests`                             | `hr.shift_swap.approve` | `branch_id, status, page, limit`                                                    |
| POST   | `/hr/shift-swap-requests/:id/actions/approve-peer`    | `hr.shift_swap.create`  | — (الزميل المطلوب بس)                                                               |
| POST   | `/hr/shift-swap-requests/:id/actions/approve-manager` | `hr.shift_swap.approve` | —                                                                                   |
| POST   | `/hr/shift-swap-requests/:id/actions/reject`          | `hr.shift_swap.create`  | `{ reason }`                                                                        |
| POST   | `/hr/shift-swap-requests/:id/actions/cancel`          | `hr.shift_swap.create`  | — (صاحب الطلب بس)                                                                   |

- `shift_assignment_id` من `GET /attendance/shift-assignments` أو جدولي.
- 💡 بشاشة "جدولي": اعرضي الطلبات اللي `target_employee_id` = أنا وحالتها `pending_target_approval` مع زر قبول/رفض.

```json
// ShiftSwapView
{
  "id": "uuid",
  "branch_id": "uuid",
  "status": "approved",
  "requester_employee_id": "uuid",
  "requester_code": "EMP-00002",
  "requester_name": "Ahmad Saleh",
  "requester_assignment_id": "uuid",
  "requester_work_date": "2026-10-15",
  "requester_start_at": "2026-10-15T05:00:00.000Z",
  "requester_end_at": "...",
  "requester_shift_name": "صباحي",
  "target_employee_id": "uuid",
  "target_code": "EMP-00001",
  "target_name": "Sara Nabil",
  "target_assignment_id": "uuid",
  "target_work_date": "2026-10-16",
  "target_start_at": "...",
  "target_end_at": "...",
  "target_shift_name": "صباحي",
  "reason": "موعد طبيب",
  "expires_at": "...",
  "target_decided_at": "...",
  "manager_decided_by": "uuid",
  "manager_decided_at": "...",
  "rejection_reason": null,
  "rejected_by": null,
  "created_at": "..."
}
```

`target_*` الخاصة بالوردية بتكون `null` بالتغطية.

**أخطاء:**
| الكود | HTTP | متى |
|---|---|---|
| `NOT_YOUR_SHIFT` | 403 | الوردية مش إلي |
| `TARGET_IS_REQUESTER` | 422 | اخترت حالي |
| `TARGET_NOT_ACTIVE` / `TARGET_OTHER_BRANCH` | 422 | الزميل منتهية خدمته / بفرع ثاني |
| `TARGET_SHIFT_MISMATCH` | 422 | وردية التبادل مش للزميل |
| `SAME_SHIFT_TIME` | 422 | الورديتين بنفس الوقت |
| `SHIFT_ALREADY_STARTED` | 422 | الوردية بلّشت |
| `SHIFT_HAS_PUNCHES` | 409 | في بصمة على الوردية |
| `SHIFT_CONFLICT` | 409 | الزميل (أو أنا بالتبادل) عنده وردية بنفس الوقت |
| `PERIOD_LOCKED` | 409 | كشف الشهر معتمد أو الرواتب مسكّرة |
| `SWAP_ALREADY_REQUESTED` | 409 | في طلب مفتوح لنفس الوردية |
| `SHIFT_CHANGED` | 409 | الورديات تغيّرت قبل اعتماد المدير |
| `NOT_THE_TARGET` / `NOT_YOUR_REQUEST` / `NOT_CURRENT_APPROVER` | 403 | مش صاحب الخطوة |
| `CANNOT_APPROVE_OWN_REQUEST` | 403 | المدير طرف بالتبديل |
| `INVALID_SWAP_STATUS` | 409 | الحالة ما بتسمح |

---

# 5. تقييم الأداء

### المسار

```
draft (المدير بيعدّل) ──submit──► submitted ──الموظف acknowledge──► acknowledged
```

- **ما بيأثر على الراتب أبداً** (BR-HRM-24).
- `overall_score` = متوسط موزون: Σ(علامة × وزن) ÷ Σ(أوزان)، منزلتين.

### المعايير — `/hr/review-criteria`

| Method | Path                                        | الصلاحية                   | Body / Query                                                         |
| ------ | ------------------------------------------- | -------------------------- | -------------------------------------------------------------------- |
| GET    | `/hr/review-criteria?include_inactive=true` | `hr.performance.review`    | array                                                                |
| POST   | `/hr/review-criteria`                       | `hr.performance.configure` | `{ name, description?, weight? (0.01–100, افتراضي 1), sort_order? }` |
| PATCH  | `/hr/review-criteria/:id`                   | `hr.performance.configure` | `{ name?, description?, weight?, is_active?, sort_order? }`          |

```json
{
  "id": "uuid",
  "name": "الالتزام بالدوام",
  "description": null,
  "weight": "2.00",
  "is_active": true,
  "sort_order": 1
}
```

### التقييمات — `/hr/performance-reviews`

| Method | Path                                         | الصلاحية                | Body / Query                                                                                     |
| ------ | -------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------ |
| POST   | `/hr/performance-reviews`                    | `hr.performance.review` | `{ employee_id, period_from, period_to, scores?, strengths?, improvements?, reviewer_comment? }` |
| PATCH  | `/hr/performance-reviews/:id`                | `hr.performance.review` | نفس الحقول (draft بس، كاتب التقييم بس)                                                           |
| POST   | `/hr/performance-reviews/:id/actions/submit` | `hr.performance.review` | —                                                                                                |
| GET    | `/hr/performance-reviews`                    | `hr.performance.view`   | `branch_id, employee_id, status, page, limit`                                                    |
| GET    | `/hr/performance-reviews/:id`                | `hr.performance.view`   | —                                                                                                |
| GET    | `/hr/me/performance-reviews`                 | (أي موظف مربوط)         | — المرسلة والمؤكدة بس                                                                            |
| POST   | `/hr/me/performance-reviews/:id/acknowledge` | (صاحب التقييم)          | `{ comment? }`                                                                                   |

- `scores`: `[{ criterion_id, score: 1–5, comment? }]` — بالتعديل بتستبدل كل العلامات.
- الإرسال بده **كل المعايير الفعّالة** مقيّمة.

```json
// PerformanceReviewDetail
{
  "id": "uuid",
  "employee_id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "branch_id": "uuid",
  "period_from": "2026-07-01",
  "period_to": "2026-09-30",
  "status": "acknowledged",
  "overall_score": "4.25",
  "strengths": "ملتزم",
  "improvements": "السرعة",
  "reviewer_comment": null,
  "employee_comment": "شكراً",
  "reviewer_user_id": "uuid",
  "reviewer_name": "...",
  "submitted_at": "...",
  "acknowledged_at": "...",
  "created_at": "...",
  "scores": [
    {
      "id": "uuid",
      "criterion_id": "uuid",
      "criterion_name": "الالتزام بالدوام",
      "weight": "2.00",
      "score": 5,
      "comment": null
    },
    {
      "id": "uuid",
      "criterion_id": "uuid",
      "criterion_name": "التعامل مع الزبائن",
      "weight": "1.00",
      "score": 3,
      "comment": null
    },
    {
      "id": "uuid",
      "criterion_id": "uuid",
      "criterion_name": "النظافة",
      "weight": "1.00",
      "score": 4,
      "comment": null
    }
  ]
}
```

- `criterion_name` و`weight` محفوظين وقت التقييم — تعديل المعيار بعدين ما بيغيّر التقييمات القديمة.

**أخطاء:** `422 MISSING_SCORES` (مع `missing: [{id, name}]`) · `422 INVALID_CRITERION` · `422 DUPLICATE_CRITERION` · `422 INVALID_DATE_RANGE` · `403 CANNOT_REVIEW_SELF` · `403 NOT_THE_REVIEWER` · `409 INVALID_REVIEW_STATUS` · `404 REVIEW_NOT_FOUND` · `404 CRITERION_NOT_FOUND` · `422 NOTHING_TO_UPDATE`

---

# 6. مؤجّل

- **البقشيش** (بده POS).
- إشعارات (للزميل بطلب التبديل، للمعتمد التالي بالسلف) — لسا ما في نظام إشعارات؛ الواجهة تعرض المعلّق من قوائم `me/...` والقوائم بفلتر `status`.
