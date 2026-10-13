# عقد الواجهة — خدمة الموظف الذاتية (HR Self-Service)

**النسخة:** 1.0 — 2026-10-13
**Base URL:** `/api/v1` — كل الطلبات بـ `Authorization: Bearer <access_token>`

---

## 1. الفكرة باختصار

- أي **يوزر مربوط بموظف فعّال** بيقدر يخدم **حاله** بدون ما يكون إله أي role أو permission:
  بصمة، تصحيح بصمة، إجازة، مغادرة، تبديل شفت، سلفة، وكل شاشات `/me/...`.
- **الطلب عن موظف تاني** (لما تبعتي `employee_id` لموظف غيره) بضل بده الـ permission زي قبل.
- **الموافقات** (مدير / HR / محاسب) ما تغيّرت — بدها صلاحياتها زي ما هي.
- ما في أي تغيير على شكل الـ request أو الـ response — بس قواعد الوصول وأكواد أخطاء جديدة.

### معنى "مربوط بموظف فعّال"

- اليوزر مربوط بملف موظف (`PATCH /hr/employees/:id/user`).
- حالة الموظف مش `terminated` ولا `suspended` (الحالات `active` و `on_leave` مسموحة).

> ملاحظة: البصمة نفسها (قاعدة بزنس قديمة) بتضل للموظف `active` بس.

### الصلاحيات الستة صار معناها "عن موظف تاني"

| Permission                 | معناها الآن                                     |
| -------------------------- | ----------------------------------------------- |
| `att.check_in.create`      | (البصمة دايماً للشخص نفسه — ما في بصمة عن غيرك) |
| `att.correction.create`    | (التصحيح دايماً للشخص نفسه)                     |
| `att.leave_request.create` | تقديم/إلغاء إجازة **عن موظف تاني**              |
| `att.short_leave.create`   | تقديم مغادرة **عن موظف تاني**                   |
| `hr.shift_swap.create`     | (التبديل دايماً من الموظف نفسه)                 |
| `hr.advance.create`        | تقديم/إلغاء سلفة **عن موظف تاني**               |

> فالفرونت **ما لازم يخفي** شاشات الخدمة الذاتية بناءً على هاي الصلاحيات. المعيار: هل اليوزر مربوط بموظف؟ (`/attendance/me/today` بيرجع 200 ولا `EMPLOYEE_NOT_LINKED`).
> أما حقل "اختيار موظف" بفورم الإجازة/المغادرة/السلفة → بيظهر بس للي عنده الصلاحية.

---

## 2. أكواد الأخطاء الجديدة

| HTTP | code                  | متى                                                                 | شو يعمل الفرونت                                                         |
| ---- | --------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 403  | `EMPLOYEE_NOT_LINKED` | اليوزر مش مربوط بملف موظف                                           | اخفي/عطّل شاشات "خدماتي" واعرض "حسابك غير مربوط بملف موظف، راجع الـ HR" |
| 403  | `EMPLOYEE_INACTIVE`   | الموظف `terminated` أو `suspended` (بيرجع كمان `employment_status`) | اعرض "ملفك الوظيفي غير فعّال"                                           |
| 403  | `PERMISSION_DENIED`   | طلب عن موظف تاني بدون الصلاحية، أو endpoint موافقات                 | زي اليوم                                                                |

مثال:

```json
{
  "statusCode": 403,
  "code": "EMPLOYEE_INACTIVE",
  "message": "Your employee file is not active.",
  "employment_status": "suspended"
}
```

> الأكواد القديمة `NOT_LINKED_TO_EMPLOYEE` / `EMPLOYEE_NOT_ACTIVE` ممكن تضل تطلع بحالات نادرة (مثلاً يوزر عنده الصلاحية وبيلغي طلب) — عامليهم نفس معاملة الجديدين.

---

## 3. الـ Endpoints

الرموز: **ذاتي** = بدون صلاحية للموظف المربوط · **عن غيره** = بدها الصلاحية

### 3.1 البصمة والدوام

| Method | Path                                                 | القاعدة  |
| ------ | ---------------------------------------------------- | -------- |
| POST   | `/attendance/check-ins`                              | ذاتي فقط |
| GET    | `/attendance/me/today`                               | ذاتي     |
| GET    | `/attendance/me/check-ins?date_from&date_to`         | ذاتي     |
| GET    | `/attendance/me/shift-assignments?date_from&date_to` | ذاتي     |
| GET    | `/attendance/me/monthly-sheets?period=YYYY-MM`       | ذاتي     |
| GET    | `/hr/me/disciplinary-actions`                        | ذاتي     |

### 3.2 تصحيح البصمة

| Method | Path                                 | القاعدة  |
| ------ | ------------------------------------ | -------- |
| POST   | `/attendance/correction-requests`    | ذاتي فقط |
| GET    | `/attendance/me/correction-requests` | ذاتي     |

### 3.3 الإجازات

| Method | Path                                    | القاعدة                                                                                                                               |
| ------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/attendance/leave-types`               | ذاتي (أو بالصلاحية) — لقائمة الأنواع بالفورم                                                                                          |
| GET    | `/attendance/me/leave-balances?year`    | ذاتي                                                                                                                                  |
| GET    | `/attendance/me/leave-ledger`           | ذاتي                                                                                                                                  |
| POST   | `/attendance/leave-requests`            | بدون `employee_id` أو بـ `employee_id` تبعه → ذاتي. لموظف تاني → `att.leave_request.create` (+ `att.leave_request.hr_approve` زي قبل) |
| GET    | `/attendance/me/leave-requests`         | ذاتي                                                                                                                                  |
| POST   | `/attendance/leave-requests/:id/cancel` | الموظف يلغي طلبه. إلغاء طلب غيره → صلاحية HR (`NOT_ALLOWED_FOR_OTHERS` غير هيك)                                                       |

### 3.4 المغادرات

| Method | Path                                          | القاعدة                                                           |
| ------ | --------------------------------------------- | ----------------------------------------------------------------- |
| POST   | `/attendance/short-leave-requests`            | ذاتي / لموظف تاني → `att.short_leave.create` (+ قواعد HR القديمة) |
| GET    | `/attendance/me/short-leave-requests`         | ذاتي                                                              |
| POST   | `/attendance/short-leave-requests/:id/cancel` | صاحب الطلب فقط                                                    |

### 3.5 تبديل الشفتات

| Method | Path                                                     | القاعدة                                                                            |
| ------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| POST   | `/hr/shift-swap-requests`                                | ذاتي فقط (الطالب = اليوزر الحالي)                                                  |
| GET    | `/hr/shift-swap-requests/candidates?shift_assignment_id` | ذاتي                                                                               |
| GET    | `/hr/me/shift-swap-requests`                             | ذاتي                                                                               |
| POST   | `/hr/shift-swap-requests/:id/actions/approve-peer`       | الزميل المطلوب فقط                                                                 |
| POST   | `/hr/shift-swap-requests/:id/actions/reject`             | الزميل (بمرحلة موافقة الزميل) أو المدير بـ `hr.shift_swap.approve` (بمرحلة المدير) |
| POST   | `/hr/shift-swap-requests/:id/actions/cancel`             | صاحب الطلب فقط                                                                     |

### 3.6 السلف

| Method | Path                                             | القاعدة                                                           |
| ------ | ------------------------------------------------ | ----------------------------------------------------------------- |
| POST   | `/employee-advances/requests`                    | ذاتي / لموظف تاني → `hr.advance.create` (+ صلاحية مدير/HR زي قبل) |
| GET    | `/employee-advances/me/requests`                 | ذاتي                                                              |
| POST   | `/employee-advances/requests/:id/actions/cancel` | صاحب الطلب (قبل الموافقة النهائية) أو HR                          |

### 3.7 قسيمة الراتب (موجودة من قبل)

| GET | `/hr/me/payslips?year` | ذاتي |
| --- | ---------------------- | ---- |

### ما تغيّر (بدها صلاحياتها زي قبل)

كل الموافقات والقوائم العامة: `hr-decision`, `manager-decision`, `correction-requests/:id/approve|reject`, `approve-manager`, `manager-approve`, `hr-approve`, `disburse`, `GET /attendance/leave-requests`, `GET /employee-advances/requests` ... إلخ.

---

## 4. سلوك مقترح بالفرونت

1. بعد اللوجين: نادي `GET /attendance/me/today`.
   - 200 → اعرض قسم "خدماتي" (بصمة، إجازاتي، مغادراتي، تبديل شفت، سلفي، قسائم راتبي).
   - `EMPLOYEE_NOT_LINKED` → اخفي القسم.
   - `EMPLOYEE_INACTIVE` → اعرض رسالة ملف غير فعّال.
2. فورم الإجازة/المغادرة/السلفة: حقل "الموظف" بيظهر بس إذا عند اليوزر الصلاحية المقابلة. بدونه ابعتي الطلب **بدون** `employee_id`.
3. أزرار الموافقة تضل مربوطة بصلاحيات الموافقة زي اليوم.

---

## 5. نتائج التست (2026-10-13)

يوزر تجريبي `test.selfservice` مربوط بموظف EMP-00005 **بدون أي role**:

| السيناريو                                                                                                                                          | النتيجة                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| كل شاشات `/me/...` (today, check-ins, shifts, corrections, balances, leaves, short leaves, swaps, advances, monthly sheet, disciplinary, payslips) | 200 ✅                                                    |
| بصمة دخول                                                                                                                                          | 201 ✅                                                    |
| تصحيح بصمة / إجازة / مغادرة / سلفة لنفسه (بدون أو مع `employee_id` تبعه)                                                                           | 201 ✅                                                    |
| إلغاء طلباته (إجازة، مغادرة، سلفة)                                                                                                                 | 200 ✅                                                    |
| إجازة / مغادرة / سلفة عن موظفة تانية                                                                                                               | 403 `PERMISSION_DENIED` ✅                                |
| إلغاء إجازة موظف تاني                                                                                                                              | 403 `NOT_ALLOWED_FOR_OTHERS` ✅                           |
| موافقات (HR decision, correction approve, advance approve)                                                                                         | 403 `PERMISSION_DENIED` ✅                                |
| قائمة كل الإجازات `GET /attendance/leave-requests`                                                                                                 | 403 `PERMISSION_DENIED` ✅                                |
| الموظف `suspended`                                                                                                                                 | 403 `EMPLOYEE_INACTIVE` ✅ ورجع يشتغل بعد إرجاعه `active` |
| الأونر غير المربوط على `/me/today`                                                                                                                 | 403 `EMPLOYEE_NOT_LINKED` ✅                              |
| الأونر يقدّم ويلغي إجازة/مغادرة/سلفة عن موظف                                                                                                       | 201 / 200 ✅ (زي قبل)                                     |
