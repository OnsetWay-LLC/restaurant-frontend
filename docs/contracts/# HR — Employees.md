# HR — Employees (ملف الموظف) Contract

**Project:** Onset Way Restaurant
**API Version:** `/api/v1`
**الإصدار:** v1.0
**التاريخ:** 2026-09-30
**المتطلبات:** FR-HRM-001 (ملف الموظف)، FR-HRM-005 (طريقة الحضور)، FR-HRM-017 (التحقق من IBAN)
**مرتبط بـ:** HR Positions Contract (`/hr/positions`، `/hr/org-chart`)

---

# 0. قبل ما تبلشي

- **الموظف ≠ المستخدم.**
  - الموظف (`hr_employees`) هو ملف HR: الاسم، والرقم الوطني، والراتب، والفرع…
  - المستخدم (`/security/users`) هو حساب دخول للنظام.
  - أغلب الموظفين (طبّاخ، جرسون…) **ما إلهم حساب**. ما في أي ربط إجباري بين الشاشتين.
- **كود الموظف بينولّد تلقائياً:** `EMP-00001`، `EMP-00002`… ما بينبعت بالـbody وما بيتعدّل.
- **التواريخ** (`hire_date`، `termination_date`، `date_of_birth`) بتيجي وبتروح كنص `YYYY-MM-DD` بس، بدون وقت. اعرضيها زي ما هي، **بدون** تحويل timezone.
- **المبالغ** (`base_salary`) بترجع كنص فيه 4 خانات عشرية، مثلاً `"450.0000"`.

---

# 1. الصلاحيات

| الصلاحية             | لإيش                             |
| -------------------- | -------------------------------- |
| `hr.employee.view`   | القائمة وعرض موظف                |
| `hr.employee.create` | إنشاء موظف                       |
| `hr.employee.update` | تعديل موظف، الحالة، طريقة الحضور |

- معطاة للـOWNER افتراضياً.
- **الصلاحيات حسب الفرع (Branch scope):**
  - اليوزر اللي صلاحيته على **المطعم كله** بيشوف كل الموظفين.
  - اليوزر اللي صلاحيته على **فرع معيّن** بيشوف موظفين فرعه بس، والقائمة بتتفلتر تلقائياً.
  - إذا طلب موظف أو فرع برّا نطاقه → `403 SCOPE_OUT_OF_BOUNDS`.

---

# 2. شكل الموظف (Employee object)

```json
{
  "id": "424f279c-d357-420d-a21c-25eb86112af3",
  "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
  "employee_code": "EMP-00002",
  "full_name": "Ahmad Saleh",
  "national_id": "9901012345",
  "date_of_birth": null,
  "gender": null,
  "nationality": null,
  "hire_date": "2026-09-01",
  "termination_date": null,
  "employment_status": "active",
  "position_id": "79d06bd2-a137-42b0-80b6-41554da046f8",
  "attendance_method": "pin",
  "social_security_enrolled": true,
  "bank_name": "Arab Bank",
  "bank_iban": "JO94CBJO0010000000000131000302",
  "base_salary": "450.0000",
  "currency_code": "JOD",
  "photo_url": null,
  "created_by": "USER_UUID",
  "updated_by": null,
  "created_at": "2026-09-30T12:23:49.215Z",
  "updated_at": null
}
```

| الحقل                      | القيم                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| `employment_status`        | `active` (على رأس عمله)، `on_leave` (إجازة)، `suspended` (موقوف)، `terminated` (منتهية خدمته) |
| `attendance_method`        | `biometric` (بصمة)، `pin` (رمز)، `geofenced_mobile` (موبايل بموقع جغرافي)، أو `null`          |
| `social_security_enrolled` | مشترك بالضمان الاجتماعي. **الافتراضي `true`** إذا ما انبعت                                    |
| `currency_code`            | إذا ما انبعت، **بياخد عملة الفرع** تلقائياً                                                   |
| `bank_iban`                | بيتحفظ بأحرف كبيرة وبدون مسافات                                                               |

---

# 3. إنشاء موظف

## POST `/hr/employees`

```json
{
  "full_name": "Ahmad Saleh",
  "national_id": "9901012345",
  "hire_date": "2026-09-01",
  "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
  "position_id": "79d06bd2-a137-42b0-80b6-41554da046f8",
  "attendance_method": "pin",
  "social_security_enrolled": true,
  "bank_name": "Arab Bank",
  "bank_iban": "JO94 CBJO 0010 0000 0000 0131 0003 02",
  "base_salary": 450
}
```

| الحقل                      | النوع        | إجباري | القواعد                                       |
| -------------------------- | ------------ | ------ | --------------------------------------------- |
| `full_name`                | string       | ✅     | حتى 200 حرف                                   |
| `national_id`              | string       | ✅     | حتى 50 حرف، **فريد**                          |
| `hire_date`                | `YYYY-MM-DD` | ✅     | تاريخ التعيين                                 |
| `branch_id`                | UUID         | ✅     | فرع **فعّال** من `GET /organization/branches` |
| `position_id`              | UUID         | —      | وظيفة **فعّالة** من `GET /hr/positions`       |
| `date_of_birth`            | `YYYY-MM-DD` | —      |                                               |
| `gender`                   | string       | —      | حتى 10 أحرف                                   |
| `nationality`              | string       | —      | حتى 50 حرف                                    |
| `attendance_method`        | enum         | —      | `biometric` / `pin` / `geofenced_mobile`      |
| `social_security_enrolled` | boolean      | —      | افتراضي `true`                                |
| `bank_name`                | string       | —      | حتى 100 حرف                                   |
| `bank_iban`                | string       | —      | **IBAN صحيح** (مسموح مسافات، بتنشال)          |
| `base_salary`              | number       | —      | ≥ 0، حتى 4 خانات عشرية. افتراضي 0             |
| `currency_code`            | string       | —      | 3 أحرف (`JOD`). افتراضي عملة الفرع            |
| `photo_url`                | URL          | —      | رابط صورة                                     |

⚠️ ما تبعتي `employee_code` ولا `termination_date` ولا `employment_status` بالإنشاء. الموظف الجديد دايماً `active`، وأي حقل مش بالجدول بيرجّع `400`.

Response `201 Created`: الموظف كامل (§2).

Errors:

| HTTP | Code                    | المعنى                                              | نص مقترح                                |
| ---- | ----------------------- | --------------------------------------------------- | --------------------------------------- |
| 400  | —                       | حقل ناقص أو غلط (مثلاً `bank_iban must be an IBAN`) | رسائل التحقق                            |
| 403  | `SCOPE_OUT_OF_BOUNDS`   | الفرع برّا صلاحيات اليوزر                           | "لا تملك صلاحية على هذا الفرع"          |
| 409  | `DUPLICATE_NATIONAL_ID` | الرقم الوطني مستعمل                                 | "الرقم الوطني مسجّل لموظف آخر"          |
| 422  | `BRANCH_NOT_FOUND`      | الفرع مش موجود أو موقوف                             | "الفرع غير موجود أو غير فعّال"          |
| 422  | `POSITION_NOT_FOUND`    | الوظيفة مش موجودة أو موقوفة                         | "المسمى الوظيفي غير موجود أو غير فعّال" |

---

# 4. قائمة الموظفين

## GET `/hr/employees`

| Param               | النوع     | الافتراضي | المعنى                                             |
| ------------------- | --------- | --------- | -------------------------------------------------- |
| `page`              | int ≥ 1   | `1`       |                                                    |
| `limit`             | int 1–100 | `20`      |                                                    |
| `search`            | string    | —         | بحث جزئي بالاسم أو كود الموظف أو الرقم الوطني      |
| `branch_id`         | UUID      | —         | موظفين فرع معيّن                                   |
| `employment_status` | enum      | —         | `active` / `on_leave` / `suspended` / `terminated` |
| `position_id`       | UUID      | —         | موظفين وظيفة معيّنة                                |

Response `200 OK` (شكل **مختصر** للقائمة):

```json
{
  "items": [
    {
      "id": "424f279c-d357-420d-a21c-25eb86112af3",
      "employee_code": "EMP-00002",
      "full_name": "Ahmad Saleh",
      "branch_id": "801fb07c-d9c5-4426-8398-d8ec074d8106",
      "position_id": "79d06bd2-a137-42b0-80b6-41554da046f8",
      "position_title": "Chef",
      "employment_status": "active",
      "hire_date": "2026-09-01"
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 20
}
```

- `position_title` = `null` إذا ما إله وظيفة.
- للتفاصيل الكاملة (الراتب، والبنك…) استعملي `GET /hr/employees/:id`.
- `branch_id` برّا الصلاحيات → `403 SCOPE_OUT_OF_BOUNDS`.

---

# 5. موظف واحد

## GET `/hr/employees/:id`

Response `200 OK`: الموظف كامل (§2).

| HTTP | Code                                             |
| ---- | ------------------------------------------------ |
| 400  | الـid مش UUID                                    |
| 403  | `SCOPE_OUT_OF_BOUNDS` (موظف بفرع برّا الصلاحيات) |
| 404  | `EMPLOYEE_NOT_FOUND`                             |

---

# 6. تعديل موظف

## PATCH `/hr/employees/:id`

ابعتي **بس الحقول اللي تغيّرت**. كل حقول §3 مسموحة (ما عدا `employee_code`)، وفوقها:

| الحقل               | القواعد                                              |
| ------------------- | ---------------------------------------------------- |
| `employment_status` | `active` / `on_leave` / `suspended` / `terminated`   |
| `termination_date`  | `YYYY-MM-DD`، بس مع `terminated`                     |
| `position_id`       | ابعتي `null` عشان تشيلي الوظيفة                      |
| `branch_id`         | نقل لفرع ثاني: لازم صلاحية على **الفرع الجديد** كمان |

مثال:

```json
{ "base_salary": 500 }
```

Response `200 OK`: الموظف كامل بعد التعديل.

## إنهاء الخدمة

```json
{ "employment_status": "terminated", "termination_date": "2026-09-30" }
```

- `terminated` **لازم** معه `termination_date`.
- `termination_date` ما بيكون **قبل** `hire_date`.
- لما ترجّعيه لأي حالة ثانية (`active` مثلاً)، `termination_date` بيرجع `null` تلقائياً.
- `termination_date` لحاله على موظف مش `terminated` بيرجّع خطأ.

**اقتراح للشاشة:** زر "إنهاء الخدمة" بيفتح نافذة فيها تاريخ إجباري، بدل ما يكون dropdown عادي للحالة.

Errors:

| HTTP | Code                                      | المعنى                                | نص مقترح                                               |
| ---- | ----------------------------------------- | ------------------------------------- | ------------------------------------------------------ |
| 400  | —                                         | حقل غلط                               | رسائل التحقق                                           |
| 403  | `SCOPE_OUT_OF_BOUNDS`                     | الموظف أو الفرع الجديد برّا الصلاحيات |                                                        |
| 404  | `EMPLOYEE_NOT_FOUND`                      |                                       |                                                        |
| 409  | `DUPLICATE_NATIONAL_ID`                   |                                       | "الرقم الوطني مسجّل لموظف آخر"                         |
| 422  | `NOTHING_TO_UPDATE`                       | body فاضي                             | "لا توجد تغييرات للحفظ"                                |
| 422  | `TERMINATION_DATE_REQUIRED`               | `terminated` بدون تاريخ               | "يجب إدخال تاريخ إنهاء الخدمة"                         |
| 422  | `INVALID_TERMINATION_DATE`                | التاريخ قبل التعيين                   | "تاريخ إنهاء الخدمة لا يمكن أن يكون قبل تاريخ التعيين" |
| 422  | `TERMINATION_DATE_NOT_ALLOWED`            | تاريخ إنهاء لموظف مش `terminated`     | "تاريخ إنهاء الخدمة مسموح فقط عند إنهاء الخدمة"        |
| 422  | `BRANCH_NOT_FOUND` / `POSITION_NOT_FOUND` |                                       |                                                        |

---

# 7. طريقة الحضور

## PATCH `/hr/employees/:id/attendance-method`

الصلاحية: `hr.employee.update`.

```json
{ "attendance_method": "biometric" }
```

| القيمة             | العرض المقترح                   |
| ------------------ | ------------------------------- |
| `biometric`        | بصمة                            |
| `pin`              | رمز PIN                         |
| `geofenced_mobile` | تطبيق الموبايل (ضمن موقع الفرع) |

Response `200 OK`: الموظف كامل.
Errors: `400` قيمة غلط، `403 SCOPE_OUT_OF_BOUNDS`، `404 EMPLOYEE_NOT_FOUND`.

> نفس الحقل بينبعت كمان بـ`PATCH /hr/employees/:id`. هاد الـendpoint موجود كإجراء سريع لشاشة الحضور.

---

# 8. الشاشات المقترحة

```text
HR
└── Employees                          GET  /hr/employees?page=&search=&branch_id=&employment_status=
     ├── فلاتر: الفرع / الحالة / الوظيفة  (GET /organization/branches ، GET /hr/positions)
     ├── موظف جديد                       POST /hr/employees
     └── Employee Profile                GET  /hr/employees/:id
          ├── تعديل البيانات              PATCH /hr/employees/:id
          ├── إنهاء الخدمة / تغيير الحالة  PATCH /hr/employees/:id  { employment_status, termination_date }
          └── طريقة الحضور               PATCH /hr/employees/:id/attendance-method
```

| الزر                              | الصلاحية             |
| --------------------------------- | -------------------- |
| عرض القائمة والملف                | `hr.employee.view`   |
| موظف جديد                         | `hr.employee.create` |
| تعديل / إنهاء خدمة / طريقة الحضور | `hr.employee.update` |

---

# 9. قيد التطوير (رح توصلك بإضافة)

```text
عقود الموظفين                FR-HRM-003
الإجراءات التأديبية          FR-HRM-009
مكوّنات الراتب               FR-HRM-010
نسب الضمان الاجتماعي         FR-HRM-011 / 020
مرفقات ووثائق الموظف         لاحقاً
```
