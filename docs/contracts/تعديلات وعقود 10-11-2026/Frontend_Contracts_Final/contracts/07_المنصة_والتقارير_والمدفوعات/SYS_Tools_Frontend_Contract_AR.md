# عقد الفرونت — أدوات النظام: التقارير القابلة للتحميل، الاستيراد/التصدير، النسخ الاحتياطي والاستعادة (الإصدار 1.0)

التاريخ: 2026-11-01 — موديول جديد `system-tools` لا يغيّر أي مسار موجود. كل المسارات تحت `/api/v1`، والـ Bearer مطلوب، وما في صلاحية ثابتة على `/exports` و`/imports` (الصلاحية تتغير حسب `:key` وتُفحص داخل الخدمة)، لكن الكتالوج يرجع فقط ما يقدر المستخدم يستعمله.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code, message }` أو `{ code:'VALIDATION_FAILED', errors:[...] }`، و422 لقواعد العمل `{ code, message }`، و403 `PERMISSION_DENIED` مع `required_permission`.
- **تحميل الملفات:** لا تستعمل رابط `<a href>` مباشر لأن الـ Bearer ما بينبعت. اعمل `fetch` بالترويسة ثم حوّل الرد إلى `blob` وحمّله. اسم الملف من `Content-Disposition` (استخدم `filename*=UTF-8''...` إن وُجد). الترويسات الإضافية (`X-Export-Rows`, `X-Export-Truncated`, `X-Backup-Sha256`) مكشوفة للمتصفح (CORS expose).
- **المبالغ في ملفات الإكسل** أرقام (3 خانات عرض)، وفي CSV نصوص كما هي بدون تقريب.
- **التواريخ:** `YYYY-MM-DD`. الأوقات في الإكسل بتوقيت المطعم (الأردن +3 افتراضياً).
- **صلاحية النسخ الاحتياطي** `system.backup.manage` للمالك (OWNER) فقط. لا تعرض قائمة "النسخ الاحتياطي" لغير المالك أصلاً.

## 1) التقارير والتصدير

### 1.1 كتالوج التقارير — `GET /exports`
يرجع فقط التقارير المسموحة للمستخدم:

```json
[
  { "key": "suppliers", "title": "Suppliers", "title_ar": "الموردون", "module": "purchasing",
    "permission": "pur.supplier.view", "formats": ["xlsx","csv"], "url": "/api/v1/exports/suppliers",
    "filters": [ { "name": "search", "type": "string", "description": "Code, name, phone or tax number." },
                 { "name": "status", "type": "enum", "description": "active | inactive | blacklisted." } ] }
]
```
استعمله لبناء صفحة "التقارير" (مجموعة حسب `module`، العنوان `title_ar`، ونموذج فلاتر من `filters`؛ `required:true` يعني الفلتر إجباري).

### 1.2 تحميل تقرير — `GET /exports/:key`
الاستعلام: `format=xlsx|csv` (الافتراضي `xlsx`)، `lang=en|ar` (عناوين الأعمدة بالعربي وورقة من اليمين لليسار)، وبعدها نفس فلاتر القائمة الأصلية. أي فلتر غير معروف يُتجاهل، وفلتر غير صالح يرجع 400 `EXPORT_FILTER_INVALID`. الاستجابة ملف:

- `Content-Type`: xlsx = `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`، csv = `text/csv; charset=utf-8` (فيه BOM فيفتح العربي صح بالإكسل).
- `X-Export-Rows`: عدد الصفوف. `X-Export-Truncated: true` يعني الملف **جزئي** (وصل للحد الأقصى `EXPORT_MAX_ROWS`، افتراضي 50,000): اعرض تنبيه "ضيّق الفلاتر".
- ملف xlsx: ورقة أو أكثر + ورقة أخيرة `Info` (اسم التقرير، وقت وصاحب التصدير، الفلاتر). ملف csv: الورقة الأولى فقط.
- نفس صلاحية القائمة ونفس نطاق الفروع: المستخدم ما بيشوف فرع خارج صلاحيته (فرع خارج النطاق = 403 `SCOPE_OUT_OF_BOUNDS`).

### 1.3 المفاتيح المتاحة (21)

| key | الصلاحية | الفلاتر الإضافية |
|---|---|---|
| `inventory-items` | `inv.item.view` | `search, status (active افتراضي | archived), branch_id` |
| `stock-balances` | `inv.balance.view` | `item_id, branch_id, warehouse_id` |
| `suppliers` | `pur.supplier.view` | `search, status` |
| `purchase-orders` | `pur.order.view` | `status, supplier_id, branch_id, warehouse_id, search, from, to, overdue` |
| `supplier-invoices` | `pur.invoice.view` | `status, supplier_id, match_status, payment_status, due_from, due_to, search` |
| `supplier-payments` | `pur.invoice.view` | `supplier_id, from, to` |
| `input-tax-ledger` | `pur.report.view` | `from, to, supplier_id, branch_id` (+ ورقة ملخص) |
| `customers` | `crm.customer.view` | `q, segment, blacklisted` |
| `pos-invoices` | `pos.invoice.view` | `branch_id` و`business_date` أو `from/to` (الافتراضي آخر 7 أيام، الأقصى 93 يوم) |
| `pos-refunds` | `pos.invoice.view` | نفس `pos-invoices` |
| `sales-invoices` | `sal.invoice.view` | `customer_id, branch_id, status, collection_status, from, to, q` |
| `employees` | `hr.employee.view` | `branch_id, employment_status, position_id, search` (بدون رقم وطني ولا راتب) |
| `payroll-runs` | `hr.payroll.view` | `year, status` |
| `journal-entries` | `acc.journal-entry.view` | `book_branch_id, status, entry_type, account_id, branch_id, from, to, search` |
| `trial-balance` | `acc.trial-balance.view` | `book_branch_id, from, to, branch_id, closing_mode, hide_zero` |
| `income-statement` | `acc.trial-balance.view` | `book_branch_id, from, to, branch_id, hide_zero` |
| `balance-sheet` | `acc.trial-balance.view` | `book_branch_id, as_of, branch_id, hide_zero` |
| `cash-flow` | `acc.trial-balance.view` | `from`, `to` **إجباريان** + `book_branch_id, branch_id, hide_zero` |
| `equity-changes` | `acc.trial-balance.view` | مثل `cash-flow` |
| `vat-return` | `acc.trial-balance.view` | مثل `cash-flow` |
| `output-tax-ledger` | `acc.trial-balance.view` | `from`, `to` **إجباريان** + `branch_id, book_branch_id` (+ ورقة ملخص) |

ملاحظات: القوائم اليومية للـ POS بتحدد 200 صف باليوم؛ إن وصل يوم لـ200 يجي `X-Export-Truncated: true`. القوائم المالية (دخل/ميزانية/تدفقات) بتجي بصفوف مسطحة: `section, line_type (account|group_total|section_total), group_*, account_*, amount` + ورقة `Summary`.

### 1.4 اقتراح الواجهة
زر "تصدير Excel / CSV" بجانب كل قائمة رئيسية يستدعي نفس الفلاتر المطبقة على الشاشة. صفحة "التقارير" تبني نفسها من `GET /exports`.

## 2) الاستيراد

### 2.1 الكتالوج — `GET /imports`
```json
[ { "key":"suppliers","title":"Suppliers","title_ar":"الموردون","module":"purchasing",
    "permission":"pur.supplier.create","template_url":"/api/v1/imports/suppliers/template","max_rows":2000,
    "columns":[ {"name":"name","required":true,"description":"Supplier name.","description_ar":"اسم المورد","example":"Al Noor Foods"} ] } ]
```
المتاح: `inventory-items` (`inv.item.configure`)، `suppliers` (`pur.supplier.create`)، `customers` (`crm.customer.create`).

### 2.2 القالب — `GET /imports/:key/template?format=xlsx|csv`
ملف رؤوس فقط (xlsx فيه ورقة `Instructions` فيها وصف كل عمود ومثال). المستخدم يعبّي الورقة الأولى ويرفعها.

### 2.3 فحص بدون حفظ — `POST /imports/:key/actions/validate`
`multipart/form-data`: الحقل `file` (xlsx أو csv، حتى 5MB، حتى 2000 صف)، وحقل اختياري `sheet` لاسم الورقة. الرد 200:

```json
{ "key":"suppliers","file_name":"suppliers.xlsx","total_rows":120,"valid_rows":117,"invalid_rows":3,
  "ignored_columns":["notes"],
  "errors":[ {"row":3,"column":"email","message":"email must be an email"},
             {"row":9,"column":null,"message":"Duplicate of row 4 in the same file."} ],
  "preview":[ {"name":"Al Noor Foods","phone":"0791234567"} ] }
```
`row` هو رقم الصف في الملف (الرأس = 1). اعرض الأخطاء بجدول ويقدر المستخدم يصلح الملف ويعيد الفحص.

### 2.4 الحفظ — `POST /imports/:key/actions/commit`
نفس الجسم + `skip_invalid` (`true|false`، الافتراضي false).
- فيه صف غير صالح وبدون `skip_invalid` → **422 `IMPORT_VALIDATION_FAILED`** ولا يُحفظ شي (الجسم فيه `report` نفس شكل الفحص).
- نجاح 200:
```json
{ "...": "نفس حقول الفحص", "created": 117, "failed": 1, "skipped": 2,
  "results":[ {"row":2,"status":"created","id":"…","code":null,"message":null},
              {"row":7,"status":"failed","id":null,"code":"ITEM_SKU_DUPLICATE","message":"An inventory item with this SKU already exists."},
              {"row":3,"status":"skipped","id":null,"code":"IMPORT_ROW_INVALID","message":"The row has validation errors."} ] }
```
**مهم للفرونت:** الحفظ **ليس معاملة واحدة**؛ كل صف يُنشأ عبر نفس خدمة الشاشة العادية (فتنطبق كل قواعد العمل)، وإن رفضت الخدمة صفاً (مثل SKU مكرر موجود بالقاعدة) يُسجل `failed` ويكمل الباقي. اعرض تقرير النتيجة بالكامل وخيار "تنزيل الصفوف الفاشلة".

### 2.5 أعمدة الملفات

| key | أعمدة (* إجباري) |
|---|---|
| `inventory-items` | `sku*, name*, base_uom_code*` (رمز وحدة موجودة مثل KG), `costing_method` (fifo|weighted_average), `accounting_class` (food|beverage|packaging), `allow_negative_stock` (true/false — للمالك فقط), `branch_code` |
| `suppliers` | `name*, tax_registration_no, phone, email, payment_terms_days (0..365), category` |
| `customers` | `phone*, name*, consent_given*` (true = العميل وافق على معالجة بياناته)، `consent_source` (pos|web|mobile|staff|import), `consent_version, email, dob (YYYY-MM-DD), gender (male|female|other), acquisition_source` |

أسماء الأعمدة غير حساسة لحالة الأحرف (`Base UOM Code` = `base_uom_code`). يقبل القيم المنطقية: `true/yes/1/نعم` و`false/no/0/لا`. أعمدة غير معروفة تُتجاهل وترجع بـ `ignored_columns`.

### 2.6 أخطاء الاستيراد (422 ما لم يُذكر)
`IMPORT_FILE_REQUIRED` (ما في ملف), `IMPORT_FILE_INVALID` (الملف تالف/غير xlsx), `IMPORT_FILE_EMPTY`, `IMPORT_COLUMNS_MISSING` (يرجع `missing:[...]`), `IMPORT_TOO_MANY_ROWS`, `IMPORT_VALIDATION_FAILED`، و404 `IMPORT_NOT_FOUND`، و413 إن زاد الملف عن 5MB.

## 3) النسخ الاحتياطي والاستعادة (المالك فقط)

صلاحية `system.backup.manage` (scope: tenant) لكل المسارات التالية.

### 3.1 إنشاء نسخة بضغطة زر — `POST /system/backups`
الجسم اختياري: `{ "note": "قبل التحديث" }`. ينتظر حتى انتهاء النسخ (قد ياخذ دقائق لقاعدة كبيرة: اعرض مؤشر انتظار ولا تعمل مهلة قصيرة). 201:
```json
{ "id":"…","kind":"manual","status":"completed","file_name":"rms-20261101-101500-ab12cd34.dump",
  "size_bytes":12582912,"sha256":"…","db_schema":"app","tool_version":"pg_dump (PostgreSQL) 16.4",
  "note":"قبل التحديث","created_by":"…","created_at":"…","finished_at":"…","restored_at":null,"file_exists":true }
```
أخطاء: 422 `BACKUP_TOOL_MISSING` (أدوات PostgreSQL غير مثبتة على السيرفر)، 422 `BACKUP_FAILED` (فيه `message` من الأداة)، 409 `BACKUP_BUSY` (نسخة أو استعادة شغالة).

### 3.2 القائمة والتفاصيل
- `GET /system/backups?page&limit&kind=manual|scheduled|pre_restore&status=running|completed|failed` → `{ items, total, page, limit }`.
- `GET /system/backups/:id`.
- `kind`: `manual` (يدوية)، `scheduled` (ليلية تلقائية)، `pre_restore` (احتياطية أُخذت تلقائياً قبل استعادة). `file_exists:false` تعني الملف انحذف من السيرفر.

### 3.3 التنزيل — `GET /system/backups/:id/download`
ملف `.dump` (stream) + ترويسة `X-Backup-Sha256`. نزّله بـ fetch/blob. 404 `BACKUP_FILE_MISSING`. نبّه المستخدم: الملف فيه بيانات كل العملاء والموظفين، يُحفظ بمكان آمن.

### 3.4 الحذف — `DELETE /system/backups/:id`
→ `{ "deleted": true }`. 409 `BACKUP_RUNNING` إن كانت لسا شغالة.

### 3.5 الاستعادة — `POST /system/backups/:id/actions/restore`
**عملية مدمّرة**: تستبدل كل بيانات المطعم بحالة النسخة. صمّم نافذة تأكيد بخطوتين:
1. اعرض تاريخ النسخة وحجمها، وتحذير أحمر: "كل البيانات بعد هذا التاريخ ستُفقد، وقد يتم تسجيل خروج الجميع".
2. حقل يكتب فيه المالك كلمة `RESTORE` + حقل كلمة مروره.

الجسم: `{ "confirm_phrase": "RESTORE", "password": "…" }`. النجاح 200:
```json
{ "restored": true, "backup_id": "…", "pre_restore_backup_id": "…", "restored_at": "…", "warnings": [] }
```
أخذ نسخة تلقائية `pre_restore` يتم قبل الاستعادة، ويمكن الرجوع لها. بعد النجاح: اطلب من المستخدم تسجيل الدخول من جديد وأعد تحميل التطبيق.

أخطاء (422): `RESTORE_CONFIRMATION_INVALID` (العبارة ليست RESTORE بالضبط)، `RESTORE_PASSWORD_INVALID`، **`RESTORE_DISABLED`** (الاستعادة مغلقة على السيرفر — الرد فيه `instructions[]` خطوات للمسؤول: تفعيل `ALLOW_RESTORE=true` وإعادة تشغيل الـ API ثم إعادة المحاولة؛ اعرضها كما هي)، `BACKUP_FILE_CORRUPT`، `RESTORE_FAILED` (ما تغيّرت البيانات لأنها معاملة واحدة، فيه `pre_restore_backup_id`)، وأيضاً 404 `BACKUP_FILE_MISSING` و409 `BACKUP_BUSY`.

### 3.6 النسخ الليلي التلقائي — `GET|PUT /system/backup-settings`
```json
{ "id":1,"backup_enabled":false,"backup_hour":3,"retention_days":30,"last_auto_backup_at":null,"updated_at":null,"updated_by":null }
```
PUT جسم جزئي: `backup_enabled` (bool)، `backup_hour` (0–23، بتوقيت السيرفر)، `retention_days` (1–3650). المهمة تفحص كل 10 دقائق. الاحتفاظ يحذف النسخ `scheduled` و`pre_restore` الأقدم من `retention_days` (النسخة اليدوية لا تُحذف تلقائياً، وآخر نسخة ناجحة لا تُحذف أبداً).

## 4) سجل التدقيق لهذه الأدوات — `GET /system/audit-events`
الصلاحية `system.audit.view` (مالك، مدير عام، مدقق). الاستعلام: `action` (بادئة مثل `backup.` أو `export.`), `actor_user_id`, `from`, `to`, `page`, `limit` (≤200). الرد `{ items:[{ id, occurred_at, actor_user_id, action, entity_type, entity_id, details, ip }], total, page, limit }`.
الأحداث: `export.download`, `import.validate`, `import.commit`, `backup.created`, `backup.failed`, `backup.downloaded`, `backup.deleted`, `backup.restore_denied`, `backup.restore_started`, `backup.restore_failed`, `backup.restored`, `backup.settings_changed`.

## 5) ملخص الصلاحيات

| الصلاحية | OWNER | GENERAL_MANAGER | AUDITOR | ملاحظة |
|---|---|---|---|---|
| `system.backup.manage` | ✓ | — | — | كل مسارات النسخ والاستعادة والإعدادات |
| `system.audit.view` | ✓ | ✓ | ✓ | سجل التدقيق |
| تصدير/استيراد | حسب صلاحية القائمة/الإنشاء الأصلية في كل موديول | | | لا صلاحيات جديدة |

## 6) ما لم يُنفّذ بعد (للعلم)
- استيراد لأسعار المنيو، وتصدير لحركات المخزون/الاستلامات/الحضور (يُضاف لاحقاً بنفس الآلية).
- الاستيراد ليس معاملة واحدة (انظر 2.4).
- لا حد لمحاولات كلمة المرور في الاستعادة؛ المحاولات الفاشلة تُسجل في التدقيق.
