# HR & Attendance — Contract v1.0

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**التاريخ:** 2026-10-06
**المتطلبات:** FR-HRM-001..004 (الموظف، الوثائق، العقود، الهيكل)، FR-ATT-001..009 (الحضور، الورديات، التصحيح، الإضافي)

> كل الـendpoints بهالملف **انعملها تست** على السيرفر. كل الطلبات بدها `Authorization: Bearer <token>`.
> الأرقام المالية بترجع `string` بـ4 منازل (`"700.0000"`). التواريخ `YYYY-MM-DD`، والأوقات timestamps بـUTC (`2026-10-05T05:00:00.000Z`) — اعرضيها بتوقيت الفرع.
> شكل الخطأ دايماً: `{ "code": "...", "message": "...", ...تفاصيل }`. أخطاء الـvalidation (400) بترجع `message` كـarray.

---

# 0. الفكرة باختصار

| الجزء        | شو فيه                                                                                |
| ------------ | ------------------------------------------------------------------------------------- |
| **الأقسام**  | شجرة أقسام، القسم للمطعم كله أو لفرع                                                  |
| **المسميات** | شجرة مسميات (مين بيتبع لمين) + المخطط التنظيمي                                        |
| **الموظفين** | ملف الموظف، إنهاء الخدمة، ربطه بمستخدم بالنظام                                        |
| **الوثائق**  | جواز، إقامة، تصريح عمل… مع ملف وتنبيه قبل الانتهاء                                    |
| **العقود**   | عقد فعّال واحد لكل موظف، تجديد، إنهاء، تنبيه قبل الانتهاء                             |
| **الحضور**   | البصمة من نظامنا (IP الفرع و/أو GPS)، الورديات، طلبات التصحيح، الملخص اليومي، الإضافي |

---

# 1. الصلاحيات

| الصلاحية                                     | OWNER | HR_MANAGER | BRANCH_MANAGER | باقي الموظفين\* |
| -------------------------------------------- | :---: | :--------: | :------------: | :-------------: |
| `org.department.view`                        |  ✅   |     ✅     |       ✅       |                 |
| `org.department.manage`                      |  ✅   |     ✅     |                |                 |
| `hr.position.view`                           |  ✅   |     ✅     |       ✅       |                 |
| `hr.position.create` / `hr.position.update`  |  ✅   |     ✅     |                |                 |
| `hr.employee.view`                           |  ✅   |     ✅     |       ✅       |                 |
| `hr.employee.create` / `hr.employee.update`  |  ✅   |     ✅     |                |                 |
| `hr.employee_document.view`                  |  ✅   |     ✅     |       ✅       |                 |
| `hr.employee_document.create` / `.update`    |  ✅   |     ✅     |                |                 |
| `hr.contract.view`                           |  ✅   |     ✅     |       ✅       |                 |
| `hr.contract.create` / `hr.contract.update`  |  ✅   |     ✅     |                |                 |
| `att.settings.configure`                     |  ✅   |     ✅     |                |                 |
| `att.shift_template.configure`               |  ✅   |     ✅     |       ✅       |                 |
| `att.shift.view` / `att.shift.assign`        |  ✅   |     ✅     |       ✅       |                 |
| `att.check_in.create` (يبصم لحاله)           |  ✅   |     ✅     |       ✅       |       ✅        |
| `att.correction.create` (يطلب تصحيح لحاله)   |  ✅   |     ✅     |       ✅       |       ✅        |
| `att.check_in.view`                          |  ✅   |     ✅     |       ✅       |                 |
| `att.correction.approve`                     |  ✅   |     ✅     |       ✅       |                 |
| `att.correction.override_window`             |  ✅   |     ✅     |                |                 |
| `att.summary.view` / `att.summary.recompute` |  ✅   |     ✅     |       ✅       |                 |
| `att.overtime.approve`                       |  ✅   |     ✅     |       ✅       |                 |

\* CASHIER, WAITER, KITCHEN, STOREKEEPER, DRIVER, ACCOUNTANT. (AUDITOR: عرض الورديات والبصمات والملخصات بس.)

> البيانات بتنفلتر حسب فروع المستخدم. إذا طلب حاجة برا فروعه: `403 SCOPE_OUT_OF_BOUNDS`.

---

# 2. الأقسام — `/org/departments`

### كائن القسم

```json
{
  "id": "uuid",
  "name": "المطبخ",
  "branch_id": "uuid | null",
  "parent_department_id": "uuid | null",
  "manager_employee_id": "uuid | null",
  "branch_name": "Main Head Office | null",
  "parent_department_name": "الإدارة العامة | null",
  "manager_employee_code": "EMP-00002 | null",
  "manager_full_name": "Ahmad Saleh | null",
  "created_at": "...",
  "updated_at": "... | null"
}
```

| Method | Path                                  | الصلاحية                | ملاحظات                                                                     |
| ------ | ------------------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| GET    | `/org/departments?branch_id=&search=` | `org.department.view`   | **array**. مع `branch_id`: أقسام الفرع + أقسام المطعم كله                   |
| GET    | `/org/departments/:id`                | `org.department.view`   |                                                                             |
| POST   | `/org/departments`                    | `org.department.manage` | `{ name, branch_id?, parent_department_id?, manager_employee_id? }` → `201` |
| PATCH  | `/org/departments/:id`                | `org.department.manage` | نفس الحقول، `null` بيمسح                                                    |

**القواعد:** بدون `branch_id` = قسم للمطعم كله. القسم الفرعي لازم بنفس فرع الأب (أو أبوه للمطعم كله). ما في حذف.

| الخطأ                                                                    | HTTP | متى                                  |
| ------------------------------------------------------------------------ | ---- | ------------------------------------ |
| `DEPARTMENT_NAME_DUPLICATE`                                              | 409  | نفس الاسم بنفس المستوى               |
| `PARENT_BRANCH_MISMATCH`                                                 | 422  | القسم الأب تابع لفرع تاني            |
| `CHILD_BRANCH_MISMATCH`                                                  | 422  | تغيير فرع قسم تحته أقسام من فرع تاني |
| `CIRCULAR_HIERARCHY`                                                     | 422  | القسم تحت حاله أو تحت قسم تابع إله   |
| `PARENT_DEPARTMENT_NOT_FOUND` / `BRANCH_NOT_FOUND` / `MANAGER_NOT_FOUND` | 422  |                                      |
| `DEPARTMENT_NOT_FOUND`                                                   | 404  |                                      |
| `NOTHING_TO_UPDATE`                                                      | 422  | PATCH فاضي                           |

---

# 3. المسميات الوظيفية — `/hr/positions`

### كائن المسمى

```json
{
  "id": "uuid",
  "title": "Branch Manager",
  "department_id": "uuid | null",
  "reports_to_position_id": "uuid | null",
  "grade_level": 2,
  "active": true,
  "created_by": "uuid",
  "updated_by": "uuid | null",
  "created_at": "...",
  "updated_at": "... | null"
}
```

| Method | Path                                 | الصلاحية             | ملاحظات                                                                                                                    |
| ------ | ------------------------------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/hr/positions`                      | `hr.position.create` | `{ title, department_id?, reports_to_position_id?, grade_level? }`                                                         |
| GET    | `/hr/positions?page=&limit=&search=` | `hr.position.view`   | `{ items, total, page, limit }`                                                                                            |
| GET    | `/hr/positions/:id`                  | `hr.position.view`   |                                                                                                                            |
| PATCH  | `/hr/positions/:id`                  | `hr.position.update` | `{ title?, department_id?, reports_to_position_id?, grade_level?, active? }` — `null` بيمسح                                |
| GET    | `/hr/org-chart?branch_id=`           | `hr.position.view`   | شجرة: `{ branch_id, roots: [ { id, title, department_id, grade_level, employees[], direct_reports_count, children[] } ] }` |

| الخطأ                       | HTTP | متى                                                                                 |
| --------------------------- | ---- | ----------------------------------------------------------------------------------- |
| `CIRCULAR_HIERARCHY`        | 422  | المسمى يتبع لحاله أو لمسمى تحته                                                     |
| `PARENT_POSITION_NOT_FOUND` | 422  | المسمى الأعلى مش موجود أو موقوف                                                     |
| `POSITION_IN_USE`           | 409  | إيقاف مسمى عليه موظفين أو تحته مسميات (بيرجع `active_employees`, `active_children`) |
| `DEPARTMENT_NOT_FOUND`      | 422  |                                                                                     |
| `POSITION_NOT_FOUND`        | 404  |                                                                                     |

---

# 4. الموظفين — `/hr/employees`

### كائن الموظف (`GET /hr/employees/:id`)

```json
{
  "id": "uuid",
  "employee_code": "EMP-00002",
  "full_name": "Ahmad Saleh",
  "national_id": "9901012345",
  "branch_id": "uuid",
  "position_id": "uuid | null",
  "hire_date": "2026-09-01",
  "termination_date": null,
  "employment_status": "active",
  "date_of_birth": null,
  "gender": null,
  "nationality": null,
  "attendance_method": "biometric | pin | geofenced_mobile | null",
  "social_security_enrolled": true,
  "bank_name": "Arab Bank",
  "bank_iban": "JO94CBJO...",
  "base_salary": "700.0000",
  "currency_code": "JOD",
  "photo_url": null,
  "user": {
    "id": "uuid",
    "username": "cashier2",
    "email": "...",
    "full_name": "...",
    "status": "active"
  },
  "created_by": "uuid",
  "updated_by": "uuid",
  "created_at": "...",
  "updated_at": "..."
}
```

> `user` = المستخدم المربوط بالموظف (`null` إذا ما في). `base_salary` بيتحدّث تلقائياً من العقد الفعّال.

| Method | Path                                                                            | الصلاحية             | ملاحظات                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/hr/employees`                                                                 | `hr.employee.create` | إجباري: `full_name, national_id, hire_date, branch_id`. اختياري: باقي الحقول. `currency_code` افتراضياً عملة الفرع. الكود بيتولد `EMP-00001` |
| GET    | `/hr/employees?page=&limit=&branch_id=&employment_status=&position_id=&search=` | `hr.employee.view`   | العنصر: `{ id, employee_code, full_name, branch_id, position_id, position_title, employment_status, hire_date }`                             |
| GET    | `/hr/employees/:id`                                                             | `hr.employee.view`   | مع `user`                                                                                                                                    |
| PATCH  | `/hr/employees/:id`                                                             | `hr.employee.update` | جزئي. **إنهاء الخدمة:** `{ "employment_status": "terminated", "termination_date": "2026-10-31" }` (ما في حذف)                                |
| PATCH  | `/hr/employees/:id/attendance-method`                                           | `hr.employee.update` | `{ attendance_method }`                                                                                                                      |
| PATCH  | `/hr/employees/:id/user`                                                        | `hr.employee.update` | `{ "user_id": "uuid" }` يربط، `{ "user_id": null }` يلغي الربط. **لازم الربط عشان الموظف يقدر يبصم**                                         |

`employment_status`: `active` · `on_leave` · `suspended` · `terminated`

| الخطأ                                                                                     | HTTP | متى                                             |
| ----------------------------------------------------------------------------------------- | ---- | ----------------------------------------------- |
| `DUPLICATE_NATIONAL_ID`                                                                   | 409  |                                                 |
| `TERMINATION_DATE_REQUIRED` / `INVALID_TERMINATION_DATE` / `TERMINATION_DATE_NOT_ALLOWED` | 422  |                                                 |
| `BRANCH_NOT_FOUND` / `POSITION_NOT_FOUND`                                                 | 422  |                                                 |
| `USER_ALREADY_LINKED`                                                                     | 409  | المستخدم مربوط بموظف تاني (بيرجع `employee_id`) |
| `USER_NOT_FOUND` / `EMPLOYEE_TERMINATED`                                                  | 422  |                                                 |
| `EMPLOYEE_NOT_FOUND`                                                                      | 404  |                                                 |

---

# 5. وثائق الموظف

### كائن الوثيقة

```json
{
  "id": "uuid",
  "employee_id": "uuid",
  "document_type": "passport",
  "document_number": "P123",
  "issue_date": "2025-12-10",
  "expiry_date": "2026-10-26",
  "notes": null,
  "has_file": true,
  "file_name": "جواز سارة.pdf",
  "file_mime": "application/pdf",
  "file_size": 14,
  "status": "active",
  "days_to_expiry": 20,
  "expiry_status": "warning",
  "created_by": "uuid",
  "updated_by": null,
  "created_at": "...",
  "updated_at": null
}
```

- `document_type`: `national_id` · `passport` · `residency` · `work_permit` · `health_certificate` · `driving_license` · `certificate` · `other`
- `expiry_status` (التنبيه): `valid` (أكتر من 30 يوم) · `warning` (30 يوم أو أقل) · `critical` (7 أيام أو أقل) · `expired` (خلصت) · `null` (بدون تاريخ انتهاء)

| Method | Path                                                                                 | الصلاحية                      | ملاحظات                                                                                                                |
| ------ | ------------------------------------------------------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| POST   | `/hr/employees/:id/documents`                                                        | `hr.employee_document.create` | **multipart/form-data**: `document_type`, `document_number?`, `issue_date?`, `expiry_date?`, `notes?`, `file?` → `201` |
| GET    | `/hr/employees/:id/documents?include_archived=false`                                 | `hr.employee_document.view`   | array، الأقرب انتهاءً أول                                                                                              |
| GET    | `/hr/documents/:id`                                                                  | `hr.employee_document.view`   |                                                                                                                        |
| GET    | `/hr/documents/:id/file`                                                             | `hr.employee_document.view`   | **الملف نفسه** (inline). لازم `fetch` مع التوكن وتعرضيه كـBlob — ما في رابط عام                                        |
| PATCH  | `/hr/documents/:id`                                                                  | `hr.employee_document.update` | JSON: `{ document_type?, document_number?, issue_date?, expiry_date?, notes? }` — `null` بيمسح                         |
| POST   | `/hr/documents/:id/file`                                                             | `hr.employee_document.update` | multipart `file` — بيضيف أو بيستبدل الملف                                                                              |
| POST   | `/hr/documents/:id/actions/archive`                                                  | `hr.employee_document.update` | بدل الحذف                                                                                                              |
| GET    | `/hr/documents/expiring?within_days=30&include_expired=true&branch_id=&page=&limit=` | `hr.employee_document.view`   | للوحة التنبيهات. العنصر فيه كمان `employee_code, employee_full_name, branch_id`                                        |

**الملفات:** PDF / JPG / PNG لحد **10MB** (النظام بيفحص محتوى الملف مش بس الامتداد).

| الخطأ                                       | HTTP      | متى                  |
| ------------------------------------------- | --------- | -------------------- |
| `FILE_TYPE_NOT_ALLOWED`                     | 422       | مش PDF/JPG/PNG       |
| `FILE_TOO_LARGE`                            | 422 / 413 | أكبر من 10MB         |
| `FILE_REQUIRED`                             | 422       | استبدال ملف بدون ملف |
| `FILE_NOT_FOUND`                            | 404       | الوثيقة ما إلها ملف  |
| `INVALID_DOCUMENT_DATES`                    | 422       | الانتهاء قبل الإصدار |
| `DOCUMENT_ARCHIVED`                         | 422       | تعديل وثيقة مؤرشفة   |
| `DOCUMENT_NOT_FOUND` / `EMPLOYEE_NOT_FOUND` | 404       |                      |

---

# 6. العقود

### كائن العقد

```json
{
  "id": "uuid",
  "employee_id": "uuid",
  "contract_type": "fixed_term",
  "start_date": "2026-11-05",
  "end_date": "2027-11-05",
  "base_salary": "520.0000",
  "currency_code": "JOD",
  "allowances": { "سكن": 50, "مواصلات": 25 },
  "allowances_total": "75.0000",
  "status": "active",
  "previous_contract_id": "uuid | null",
  "renewed_by_contract_id": "uuid | null",
  "termination_date": null,
  "termination_reason": null,
  "notes": null,
  "days_to_end": 395,
  "created_by": "uuid",
  "updated_by": null,
  "created_at": "...",
  "updated_at": null
}
```

- `contract_type`: `permanent` (بدون تاريخ نهاية) · `fixed_term` و`probation` (تاريخ النهاية إجباري) · `part_time` (اختياري)
- `status`: `active` · `expired` · `terminated`. العقد اللي خلص تاريخه بيصير `expired` تلقائياً.
- **عقد فعّال واحد بس** لكل موظف. راتب العقد الفعّال بينسخ لملف الموظف.

| Method | Path                                                            | الصلاحية             | ملاحظات                                                                                                                                                                                           |
| ------ | --------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/hr/employees/:id/contracts`                                   | `hr.contract.create` | `{ contract_type, start_date, end_date?, base_salary, allowances?, notes? }` → `201`. عقد قديم (نهايته فاتت) بينحفظ `expired`                                                                     |
| GET    | `/hr/employees/:id/contracts`                                   | `hr.contract.view`   | سجل العقود، الأحدث أول                                                                                                                                                                            |
| GET    | `/hr/contracts/:id`                                             | `hr.contract.view`   |                                                                                                                                                                                                   |
| POST   | `/hr/contracts/:id/renew`                                       | `hr.contract.update` | `{ start_date, end_date?, contract_type?, base_salary?, allowances?, notes? }` → `201` **العقد الجديد**. الناقص بينسخ من القديم. القديم بيصير `expired` (إذا ما إله نهاية بتصير `start_date - 1`) |
| POST   | `/hr/contracts/:id/actions/terminate`                           | `hr.contract.update` | `{ termination_date, reason }` — لازم ضمن مدة العقد                                                                                                                                               |
| GET    | `/hr/contracts/expiring?within_days=30&branch_id=&page=&limit=` | `hr.contract.view`   | الفعّالة اللي قربت تخلص + اللي خلصت وما تجددت. فيه `employee_code, employee_full_name, branch_id`                                                                                                 |

| الخطأ                                                                   | HTTP | متى                                                           |
| ----------------------------------------------------------------------- | ---- | ------------------------------------------------------------- |
| `ACTIVE_CONTRACT_EXISTS`                                                | 409  | في عقد فعّال — جدديه أو أنهيه                                 |
| `END_DATE_REQUIRED` / `END_DATE_NOT_ALLOWED` / `INVALID_CONTRACT_DATES` | 422  |                                                               |
| `START_BEFORE_HIRE_DATE`                                                | 422  |                                                               |
| `INVALID_ALLOWANCES`                                                    | 422  | لازم `{ "اسم": رقم ≥ 0 }`، لحد 20                             |
| `INVALID_RENEWAL_START`                                                 | 422  | التجديد لازم يبلش بعد نهاية القديم (بيرجع `must_start_after`) |
| `CONTRACT_ALREADY_RENEWED`                                              | 409  |                                                               |
| `CONTRACT_TERMINATED`                                                   | 422  | تجديد عقد منتهي                                               |
| `INVALID_CONTRACT_STATUS`                                               | 409  | إنهاء عقد مش فعّال                                            |
| `INVALID_TERMINATION_DATE`                                              | 422  |                                                               |
| `EMPLOYEE_TERMINATED`                                                   | 422  |                                                               |
| `CONTRACT_NOT_FOUND` / `EMPLOYEE_NOT_FOUND`                             | 404  |                                                               |

---

# 7. الحضور — إعدادات الفرع

`GET /attendance/branches/:branchId/settings` و `PUT` نفس المسار — `att.settings.configure`

```json
{
  "branch_id": "uuid",
  "configured": true,
  "check_in_mode": "ip_or_gps",
  "allowed_ips": ["212.34.10.5", "212.34.10.0/24"],
  "center_lat": "31.950000",
  "center_lng": "35.910000",
  "radius_meters": 100,
  "accuracy_margin_meters": 20,
  "late_grace_minutes": 10,
  "early_leave_grace_minutes": 5,
  "default_standard_minutes": 480,
  "weekly_off_days": [5],
  "overtime_min_threshold_minutes": 15,
  "normal_day_multiplier": "1.50",
  "weekly_off_multiplier": "2.00",
  "public_holiday_multiplier": "2.00",
  "updated_by": "uuid",
  "updated_at": "..."
}
```

- `PUT` جزئي: ابعتي الحقول اللي تغيرت بس. قبل أول حفظ `configured: false` والبصمة بالفرع ممنوعة.
- `check_in_mode`:

| القيمة       | البصمة بتنقبل إذا                                                |
| ------------ | ---------------------------------------------------------------- |
| `ip`         | الموظف على **نت الفرع** (الـIP ضمن `allowed_ips`)                |
| `gps`        | موقعه ضمن `radius_meters + accuracy_margin_meters` من مركز الفرع |
| `ip_or_gps`  | واحد منهم                                                        |
| `ip_and_gps` | الاتنين                                                          |

- `allowed_ips`: الـIP العام لنت الفرع أو نطاق CIDR. `weekly_off_days`: 0=الأحد … 5=الجمعة، 6=السبت.

| الخطأ                                                     | HTTP |
| --------------------------------------------------------- | ---- |
| `ALLOWED_IPS_REQUIRED` (الطريقة فيها ip وما في IPs)       | 422  |
| `GEOFENCE_CENTER_REQUIRED` / `GEOFENCE_CENTER_INCOMPLETE` | 422  |
| `INVALID_IP_ENTRY`                                        | 422  |
| `BRANCH_NOT_FOUND`                                        | 422  |

---

# 8. الورديات

### قالب الوردية — `/attendance/shift-templates`

```json
{
  "id": "uuid",
  "branch_id": "uuid",
  "name": "صباحي",
  "start_time": "08:00:00",
  "end_time": "16:00:00",
  "days_of_week": [0, 1, 2, 3, 4, 6],
  "standard_minutes": 450,
  "break_type": "unpaid",
  "break_max_minutes": 30,
  "late_grace_minutes": 10,
  "early_leave_grace_minutes": null,
  "is_active": true,
  "created_by": "uuid",
  "created_at": "...",
  "updated_at": null
}
```

| Method | Path                                                            | الصلاحية                       | ملاحظات                                                                                                                                                                         |
| ------ | --------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/attendance/shift-templates`                                   | `att.shift_template.configure` | `{ branch_id, name, start_time "HH:MM", end_time "HH:MM", days_of_week?, standard_minutes?, break_type?, break_max_minutes?, late_grace_minutes?, early_leave_grace_minutes? }` |
| GET    | `/attendance/shift-templates?branch_id=&include_inactive=false` | `att.shift.view`               | array                                                                                                                                                                           |
| GET    | `/attendance/shift-templates/:id`                               | `att.shift.view`               |                                                                                                                                                                                 |
| PATCH  | `/attendance/shift-templates/:id`                               | `att.shift_template.configure` | نفس الحقول + `is_active`. التعديل ما بيغيّر الورديات الموزعة من قبل                                                                                                             |

- `end_time` أصغر من `start_time` = **وردية ليلية** بتخلص تاني يوم.
- `standard_minutes` (ساعات الدوام المطلوبة): افتراضياً = طول الوردية − الاستراحة غير المدفوعة.
- `break_type`: `unpaid` (الاستراحة بتنخصم كلها) · `paid` (بينخصم بس اللي فوق `break_max_minutes`).
- فترة السماح بالقالب بتغلب فترة الفرع.

### توزيع الورديات — `/attendance/shift-assignments`

```json
{
  "id": "uuid",
  "employee_id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "branch_id": "uuid",
  "shift_template_id": "uuid",
  "shift_template_name": "صباحي",
  "work_date": "2026-10-05",
  "planned_start_at": "2026-10-05T05:00:00.000Z",
  "planned_end_at": "2026-10-05T13:00:00.000Z",
  "created_by": "uuid",
  "created_at": "..."
}
```

| Method | Path                                                                        | الصلاحية           | ملاحظات                                                                                                                                                     |
| ------ | --------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/attendance/shift-assignments`                                             | `att.shift.assign` | `{ employee_id, shift_template_id, work_date }` → `201`                                                                                                     |
| POST   | `/attendance/shift-assignments/bulk`                                        | `att.shift.assign` | `{ employee_ids[], shift_template_id, date_from, date_to }` (لحد 62 يوم، بالأيام اللي بالقالب) → `{ created, skipped: [{ employee_id, work_date, code }] }` |
| GET    | `/attendance/shift-assignments?branch_id=&employee_id=&date_from=&date_to=` | `att.shift.view`   | array (لحد 62 يوم) — للجدول الأسبوعي                                                                                                                        |
| DELETE | `/attendance/shift-assignments/:id`                                         | `att.shift.assign` | بس إذا ما عليها بصمات                                                                                                                                       |

| الخطأ                                              | HTTP | متى                       |
| -------------------------------------------------- | ---- | ------------------------- |
| `SHIFT_OVERLAP`                                    | 409  | وردية متداخلة لنفس الموظف |
| `TEMPLATE_BRANCH_MISMATCH`                         | 422  | الموظف مش من فرع القالب   |
| `EMPLOYEE_TERMINATED`                              | 422  |                           |
| `SHIFT_TEMPLATE_INACTIVE`                          | 422  |                           |
| `INVALID_SHIFT_TIMES` / `INVALID_STANDARD_MINUTES` | 422  |                           |
| `ASSIGNMENT_HAS_ATTENDANCE`                        | 409  | حذف وردية عليها بصمات     |
| `INVALID_DATE_RANGE` / `DATE_RANGE_TOO_LONG`       | 422  |                           |

---

# 9. البصمة (الموظف لحاله)

> لازم مستخدم الموظف يكون **مربوط بملفه** (`PATCH /hr/employees/:id/user`)، غير هيك `403 NOT_LINKED_TO_EMPLOYEE`.

### GET `/attendance/me/today` — `att.check_in.create`

شاشة البصمة:

```json
{
  "employee": {
    "id": "uuid",
    "employee_code": "EMP-00002",
    "full_name": "Ahmad Saleh",
    "branch_id": "uuid"
  },
  "work_date": "2026-10-06",
  "state": "in",
  "allowed": ["check_out", "break_start"],
  "check_in_mode": "ip_or_gps",
  "assignment": {
    /* وردية اليوم أو null */
  },
  "punches": [
    /* بصمات اليوم */
  ],
  "summary": {
    /* ملخص اليوم أو null */
  }
}
```

- `state`: `out` · `in` · `on_break` — اعرضي **بس الأزرار اللي بـ`allowed`**.
- إذا `check_in_mode` فيه `gps`، اطلبي الموقع من المتصفح قبل البصمة.

### POST `/attendance/check-ins` — `att.check_in.create`

```json
{
  "direction": "check_in",
  "geo_lat": 31.95,
  "geo_lng": 35.91,
  "geo_accuracy_meters": 15,
  "client_generated_id": "uuid يولّده الفرونت",
  "client_occurred_at": "2026-10-06T10:28:41Z"
}
```

- `direction`: `check_in` · `check_out` · `break_start` · `break_end`
- الترتيب: `out → check_in → (break_start → break_end)* → check_out`
- **الوقت المعتمد وقت السيرفر**. `client_generated_id` بيمنع التكرار إذا انبعت الطلب مرتين (بيرجع نفس البصمة).
- الوردية الليلية: الخروج بعد نص الليل بينحسب على يوم الدخول.

**الرد `201`:**

```json
{
  "check_in": {
    /* البصمة */
  },
  "state": "in",
  "summary": {
    /* ملخص اليوم */
  }
}
```

كائن البصمة: `id, employee_id, branch_id, work_date, shift_assignment_id, direction, method (self_service | correction), occurred_at, verified_by (ip | gps | ip_and_gps | correction), client_ip, geo_lat, geo_lng, distance_meters, voided_at, ...`

| الخطأ                       | HTTP | اعرضي للموظف                                                   |
| --------------------------- | ---- | -------------------------------------------------------------- |
| `NOT_LINKED_TO_EMPLOYEE`    | 403  | حسابك مش مربوط بملف موظف                                       |
| `EMPLOYEE_NOT_ACTIVE`       | 403  |                                                                |
| `ATTENDANCE_NOT_CONFIGURED` | 422  | إعدادات البصمة لفرعك مش جاهزة                                  |
| `OUTSIDE_BRANCH_NETWORK`    | 403  | لازم تكون على شبكة الفرع                                       |
| `LOCATION_REQUIRED`         | 422  | فعّل الموقع وجرب مرة تانية                                     |
| `OUTSIDE_GEOFENCE`          | 422  | إنت برا نطاق الفرع (بيرجع `distance_meters`, `allowed_meters`) |
| `INVALID_PUNCH_SEQUENCE`    | 409  | بيرجع `current_state` و`allowed`                               |
| `CLIENT_ID_IN_USE`          | 409  |                                                                |

### GET `/attendance/me/check-ins?date_from=&date_to=` — `att.check_in.create`

بصماتي (لحد 62 يوم)، **مع الملغية** (`voided_at` مش null = انلغت بتصحيح).

### GET `/attendance/check-ins?branch_id=&employee_id=&date_from=&date_to=` — `att.check_in.view`

بصمات الموظفين (للمدير/HR)، فيها `employee_code, employee_full_name`.

---

# 10. طلبات التصحيح

> البصمة **ما بتنعدّل مباشرة**. الموظف بيطلب تصحيح، ولما ينعتمد بتنضاف بصمة جديدة (`method: correction`) وبتنلغى القديمة إذا كان في وحدة.

### POST `/attendance/correction-requests` — `att.correction.create` (لحاله)

```json
{
  "work_date": "2026-10-05",
  "requested_direction": "check_out",
  "requested_time": "2026-10-05T18:30:00+03:00",
  "reason": "نسيت أبصم خروج",
  "check_in_id": "uuid (اختياري — البصمة الغلط اللي بدها تتبدل)"
}
```

- بدون `check_in_id` = إضافة بصمة ناقصة. معه = تبديل بصمة.
- لحد **7 أيام** بعد يوم العمل (إلا مع `att.correction.override_window`).

### كائن الطلب

```json
{
  "id": "uuid",
  "employee_id": "uuid",
  "employee_code": "EMP-00002",
  "employee_full_name": "Ahmad Saleh",
  "branch_id": "uuid",
  "check_in_id": null,
  "work_date": "2026-10-05",
  "requested_direction": "check_out",
  "requested_time": "2026-10-05T15:30:00.000Z",
  "reason": "...",
  "status": "pending_approval",
  "approver_id": null,
  "decided_at": null,
  "rejection_reason": null,
  "created_check_in_id": null,
  "created_by": "uuid",
  "created_at": "..."
}
```

`status`: `pending_approval` · `approved` · `rejected`

| Method | Path                                                                                               | الصلاحية                 |
| ------ | -------------------------------------------------------------------------------------------------- | ------------------------ |
| GET    | `/attendance/me/correction-requests?status=&date_from=&date_to=&page=&limit=`                      | `att.correction.create`  |
| GET    | `/attendance/correction-requests?branch_id=&employee_id=&status=&date_from=&date_to=&page=&limit=` | `att.correction.approve` |
| POST   | `/attendance/correction-requests/:id/approve`                                                      | `att.correction.approve` |
| POST   | `/attendance/correction-requests/:id/reject` — `{ "reason": "..." }` إجباري                        | `att.correction.approve` |

| الخطأ                        | HTTP | متى                                                        |
| ---------------------------- | ---- | ---------------------------------------------------------- |
| `CORRECTION_WINDOW_EXPIRED`  | 422  | أقدم من 7 أيام                                             |
| `INVALID_WORK_DATE`          | 422  | يوم بالمستقبل                                              |
| `INVALID_REQUESTED_TIME`     | 422  | الوقت مش بيوم العمل (أو صباح اليوم اللي بعده) أو بالمستقبل |
| `CHECK_IN_NOT_FOUND`         | 422  | البصمة مش للموظف أو مش بنفس اليوم                          |
| `CORRECTION_ALREADY_PENDING` | 409  |                                                            |
| `CANNOT_APPROVE_OWN_REQUEST` | 403  | ما حدا بيعتمد طلبه                                         |
| `ALREADY_DECIDED`            | 409  |                                                            |
| `CORRECTION_NOT_FOUND`       | 404  |                                                            |

---

# 11. الملخص اليومي والإضافي

### GET `/attendance/daily-summaries?branch_id=&employee_id=&date_from=&date_to=&status=&page=&limit=` — `att.summary.view`

```json
{
  "items": [
    {
      "employee_id": "uuid",
      "employee_code": "EMP-00002",
      "employee_full_name": "Ahmad Saleh",
      "branch_id": "uuid",
      "work_date": "2026-10-05",
      "shift_assignment_id": "uuid | null",
      "planned_start_at": "...",
      "planned_end_at": "...",
      "first_check_in_at": "2026-10-05T05:25:00.000Z",
      "last_check_out_at": "2026-10-05T15:30:00.000Z",
      "standard_minutes": 450,
      "worked_minutes": 605,
      "break_minutes": 40,
      "deducted_break_minutes": 40,
      "net_minutes": 565,
      "late_minutes": 25,
      "early_leave_minutes": 0,
      "overtime_minutes": 115,
      "day_type": "normal_day",
      "status": "computed",
      "flags": [],
      "computed_at": "..."
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 50
}
```

- كل الأرقام **بالدقائق**. الملخص بيتحدث تلقائياً بعد كل بصمة أو تصحيح.
- `late_minutes` / `early_leave_minutes`: بتنحسب بس إذا تعدّت فترة السماح (وبتنحسب كاملة).
- `day_type`: `normal_day` · `weekly_off` (يوم عطلة بدون وردية) · `public_holiday`
- `status`: `computed` أو `flagged_for_review` لما يكون في `flags`:
  - `absent` — عنده وردية وما بصم (بيظهر بس بعد ما يخلص اليوم)
  - `missing_check_out` — دخل وما طلع
  - `break_auto_closed` — استراحة ما تسكرت، تسكرت لحالها (أقصى 60 دقيقة)
  - `unpaired_punch` — بصمة بترتيب غلط (من تصحيح)

### POST `/attendance/daily-summaries/recompute` — `att.summary.recompute`

`{ branch_id, employee_id?, date_from, date_to }` (لحد 62 يوم) → `{ "recomputed": 14 }`. استعمليه آخر اليوم أو قبل كشف الحضور.

### الإضافي

إذا `net_minutes − standard_minutes` ≥ `overtime_min_threshold_minutes` بينعمل سجل إضافي **بستنى اعتماد**. إذا تغيّر الإضافي بعد الاعتماد (تصحيح) بيرجع `pending_approval`.

```json
{
  "id": "uuid",
  "employee_id": "uuid",
  "employee_code": "...",
  "employee_full_name": "...",
  "branch_id": "uuid",
  "work_date": "2026-10-05",
  "overtime_minutes": 115,
  "day_type": "normal_day",
  "multiplier": "1.50",
  "status": "approved",
  "approver_id": "uuid",
  "decided_at": "...",
  "rejection_reason": null
}
```

| Method | Path                                                                                            | الصلاحية               |
| ------ | ----------------------------------------------------------------------------------------------- | ---------------------- |
| GET    | `/attendance/overtime-records?branch_id=&employee_id=&status=&date_from=&date_to=&page=&limit=` | `att.overtime.approve` |
| POST   | `/attendance/overtime-records/:id/approve`                                                      | `att.overtime.approve` |
| POST   | `/attendance/overtime-records/:id/reject` — `{ "reason": "..." }`                               | `att.overtime.approve` |

أخطاء: `ALREADY_DECIDED` (409)، `CANNOT_APPROVE_OWN_REQUEST` (403)، `OVERTIME_NOT_FOUND` (404).

---

# 12. الشاشات المقترحة

1. **الهيكل التنظيمي:** شجرة الأقسام + شجرة المسميات (`/hr/org-chart`) مع الموظفين على كل مسمى.
2. **قائمة الموظفين + ملف الموظف** بتبويبات: البيانات · الوثائق (مع شارات `warning`/`critical`/`expired`) · العقود (السجل + تجديد/إنهاء) · الحضور · ربط المستخدم.
3. **لوحة التنبيهات:** `documents/expiring` + `contracts/expiring`.
4. **إعدادات الحضور للفرع:** الطريقة، الـIPs، الخريطة لتحديد المركز ونصف القطر، السماح، الساعات، العطلة، الإضافي.
5. **قوالب الورديات + جدول الورديات الأسبوعي** (توزيع فردي و bulk).
6. **شاشة البصمة للموظف** (`me/today`): زر حسب `allowed`، ورسائل الأخطاء بالجدول (9).
7. **طلبات التصحيح:** للموظف (طلباتي) وللمدير (اعتماد/رفض بسبب).
8. **الحضور اليومي:** جدول الملخصات مع فلتر `flagged_for_review`.
9. **اعتماد الإضافي.**

---

# 13. مؤجّل

| الشي                                               | ليش                          |
| -------------------------------------------------- | ---------------------------- |
| الإجازات والمغادرات                                | المرحلة 3 (الجاية)           |
| الجزاءات والحوافز، كشف الحضور الشهري               | المرحلة 4                    |
| الرواتب والضمان                                    | المرحلة 5                    |
| تنبيهات بالإيميل، العطل الرسمية (`public_holiday`) | بدها Scheduler وتقويم عطل    |
| أجهزة البصمة الخارجية                              | مش ضمن قرار البصمة من النظام |
