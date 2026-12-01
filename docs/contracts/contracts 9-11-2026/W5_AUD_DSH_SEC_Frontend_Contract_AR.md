# عقد الفرونت — المنصة (سجل التدقيق الموحد، لوحة المؤشرات، أمان الحقول وفصل المهام، التقارير المعتمدة، تشفير النسخ الاحتياطي) — الإصدار 1.0

التاريخ: 2026-11-04 — الكود W5_AUD_DSH_SEC. كل المسارات تحت `/api/v1` وتحتاج Bearer ما عدا `GET /reports/verify/:code` (عام). الصلاحيات الجديدة تُزرع بالسيدر `073_platform_wave_permissions` وتحتاج تسجيل دخول جديد لتظهر في التوكن.

**التصنيف:** كل التغييرات على المسارات الموجودة **إضافية (additive)** ولا يوجد أي BREAKING. التفاصيل في القسم 7.

## 0) قواعد عامة
- الأخطاء: `{ code, message }` (400 تحقق، 403 صلاحية/قيد، 404، 409 تعارض، 422 قاعدة عمل، 429 تجاوز معدل).
- المبالغ نصوص بأربع خانات عشرية (`"123.4500"`). التواريخ `YYYY-MM-DD`.
- لا تعتمد على الفرونت لإخفاء الحقول: الإخفاء يتم من السيرفر.

## 1) سجل التدقيق الموحد (AUD)

### 1.1 البحث — `GET /audit/events` (صلاحية `sec.audit.view`)
Query اختيارية: `actor_user_id`, `module` (SEC, ACC, INV, HR, POS, APR, SYS, RPT, CRM, PUR), `action` (بداية النص، مثل `security.roles`), `entity_type`, `entity_id`, `branch_id`, `severity` (info|warning|critical), `q` (بحث نصي), `from`, `to`, `page`, `limit` (حتى 200).

```json
{ "items": [ {
  "id": "uuid", "occurred_at": "2026-11-04T08:10:00Z", "module": "SEC",
  "action": "security.roles.permissions.update", "entity_type": "roles", "entity_id": "uuid",
  "actor_user_id": "uuid", "actor_name": "Aisha", "branch_id": null,
  "severity": "warning", "source": "http",
  "before_data": { "permissions": [ { "code": "sec.user.view", "effect": "allow" } ] },
  "after_data":  { "permissions": [] },
  "details": { "method": "PUT", "route": "/security/roles/:p/permissions", "request": {},
               "permissions_added": [], "permissions_removed": ["sec.user.view:allow"] },
  "ip": "10.0.0.5" } ],
  "total": 1, "page": 1, "limit": 50 }
```
- القيم الحساسة (كلمات المرور، PIN، التوكنات، الرموز...) تظهر `"[redacted]"`.
- أسماء الأحداث: مقاطع المسار بدون المعرفات ثم `create|update|delete`، أو اسم الإجراء لمسارات `/actions/<name>` (مثل `accounting.journal-entries.approve`)، وللقراءات الحساسة `.read`.
- المناطق المغطاة: الأمان كله (`/security` ما عدا MFA)، دليل الحسابات/الربط/الدفاتر/الفترات/إعدادات المحاسبة/السنوات المالية/أسعار الصرف، أصناف المخزون/المستودعات/روابط التزويد/إعدادات المخزون، الموارد البشرية (`/hr`, `/employee-advances`)، POS (الأجهزة، الموافقات، التفويض، سياسة الخصم، إعدادات الفرع)، والموافقات `/approvals`.
- القراءات الحساسة المسجلة: تفاصيل الموظف، نهاية الخدمة، سطور الرواتب، تفاصيل العميل، تفاصيل المورد.

### 1.2 مسارات أخرى
| المسار | الصلاحية | ملاحظات |
|---|---|---|
| `GET /audit/events/:id` | `sec.audit.view` | 404 `AUDIT_EVENT_NOT_FOUND` |
| `GET /audit/events/export` | `sec.audit.view` | نفس الفلاتر، CSV حتى 10000 صف، يُسجَّل كحدث |
| `GET /audit/my-activity?from&to&page&limit` | أي مستخدم | أحداثي أنا فقط (FR-AUD-014) |
| `GET /audit/retention-policy` | `sec.audit.view` | `{ retention_days, log_sensitive_reads, extra_redact_keys, last_purge_at }` |
| `PUT /audit/retention-policy` | `sec.audit.configure` (المالك) | `{ retention_days (90..3650), log_sensitive_reads, extra_redact_keys[] }` |
- السجل للإضافة فقط (لا تعديل ولا حذف من قاعدة البيانات)؛ الحذف الوحيد هو مهمة الاحتفاظ التلقائية.
- لا يوجد في هذه الدفعة: تنبيهات الأنماط المشبوهة وتنبيه جهاز جديد (مؤجل).

## 2) لوحة المؤشرات (DSH)
كل المسارات GET. الصلاحية `dashboard.view` للمبيعات والطلبات والأصناف والدفع والمقارنة، و`dashboard.operations.view` لفرق الصندوق والمخزون المنخفض والموافقات المعلقة. النطاق حسب فروع المستخدم.

Query مشتركة (كلها اختيارية): `branch_id` (بدونه = كل فروعي)، `date` (يوم واحد)، `from` + `to` (فترة حتى 366 يوماً)، `limit`. بدون تاريخ = اليوم بتوقيت كل فرع. فرع خارج النطاق ← 403 `SCOPE_OUT_OF_BOUNDS`. 422 `DASHBOARD_RANGE_INVALID` / `DASHBOARD_RANGE_TOO_LONG`.

| المسار | محتوى الرد |
|---|---|
| `/dashboard/branches` | `{ branches:[{id,code,name,currency_code,timezone_code}], current_branch_id, all_branches_allowed }` لمبدل الفروع |
| `/dashboard/summary` | كل ما يلي في طلب واحد؛ أقسام العمليات `null` لمن لا يملك `dashboard.operations.view` |
| `/dashboard/sales` | `{ totals:[{currency_code,invoices,subtotal,discount_total,service_charge,sales_tax,tip_total,gross_sales,refunds_total,refunds_count,net_sales,avg_ticket}], by_day:[{currency_code,business_date,invoices,gross_sales}] }` |
| `/dashboard/orders` | `{ total, by_status:{}, by_type:{}, open_now }` |
| `/dashboard/top-items` | `[{item_id,name,currency_code,quantity,revenue}]` |
| `/dashboard/payments-mix` | `[{currency_code,method,payments,amount,share_percent}]` |
| `/dashboard/branch-comparison` | `[{branch_id,code,name,currency_code,invoices,gross_sales,avg_ticket,refunds_total,net_sales}]` مرتبة بالصافي |
| `/dashboard/cash-variance` | `{ totals:[{currency_code,sessions,flagged,net_variance,shortage,overage}], flagged_sessions:[...] }` |
| `/dashboard/low-stock` | `{ total, items:[{item_id,sku,name,branch_id,branch_name,current_qty,reorder_level,triggered_at}] }` |
| `/dashboard/pending-approvals` | `{ total, items:[{type: cash_movement|stock_transfer|payroll_run|journal_entry, count}] }` |

ملاحظات: المبالغ مجمعة **لكل عملة** (الفروع قد تختلف بالعملة) ولا تُجمع عملات مختلفة. القيود اليومية المعلقة تظهر في العرض الشامل فقط. لا يوجد بث مباشر: استعمل polling على `/summary`. مؤجل: ترتيب البطاقات لكل مستخدم، مؤشرات التكلفة.

## 3) أمان الحقول وفصل المهام وجدول الصلاحيات (SEC)

### 3.1 صلاحيات الحقول
- `GET /security/field-permissions/resources` ← الموارد القابلة للحماية: `hr.employee`, `hr.payroll`, `crm.customer`, `inv.item`, `pur.supplier`, `acc.account`, `pos.order`, `sec.user`.
- `GET /security/field-permissions?resource&role_id` (`sec.permission.view`) ← `[{id,resource,field_name,role_id,role_code,access,note}]`.
- `POST /security/field-permissions` (`sec.field_permission.configure`) ← `{ resource, field_name, role_id, access: "hidden"|"masked"|"read_only", note? }` ← 201. أخطاء: 409 `FIELD_PERMISSION_EXISTS`، 422 `FIELD_RESOURCE_UNKNOWN`، 422 `FIELD_RULE_OWNER_EXEMPT`.
- `PATCH /security/field-permissions/:id` `{ access?, note? }`، `DELETE /security/field-permissions/:id`.
- **التأثير على باقي الشاشات:** للدور الذي عليه قاعدة، الحقل `hidden` لا يصل في الرد أبداً (على أي عمق)، و`masked` يصل كـ `"****34"`، وأي كتابة لحقل `hidden|masked|read_only` تُرد بـ 403 `FIELD_NOT_WRITABLE` مع `fields:[...]`. تعامل مع غياب الحقل كحالة عادية. المالك (OWNER) مستثنى. التخزين المؤقت 30 ثانية.

### 3.2 فصل المهام (SoD)
- `GET /security/sod-rules` (`sec.permission.view`) ← `[{id,code,name,description,rule_type,permission_a,permission_b,action_a,action_b,mode,is_active}]`.
- `POST /security/sod-rules` (`sec.sod_rule.configure`):
  - نوع `permission_pair`: `{ code, name, rule_type, permission_a, permission_b, mode }` ← مستخدم أو دور واحد لا يجمع الصلاحيتين.
  - نوع `same_document`: `{ code, name, rule_type, action_a:"POST /accounting/journal-entries", action_b:"POST /accounting/journal-entries/:id/actions/approve", mode }` ← نفس المستخدم لا يقوم بالإجراءين على نفس المستند.
  - `mode`: `block` (يرفض) أو `warn` (يسجل فقط)، `is_active`.
- `PATCH /security/sod-rules/:id`، `DELETE /security/sod-rules/:id`. أخطاء: 409 `SOD_RULE_CODE_EXISTS`، 422 `SOD_RULE_INVALID`، 404 `SOD_RULE_NOT_FOUND`.
- القواعد الجاهزة (كلها معطلة افتراضياً): `JE_CREATE_APPROVE`, `PINV_CREATE_APPROVE`, `PINV_APPROVE_POST`.
- **خطأ جديد قد يظهر في أي شاشة تنفذ إجراء مشمولاً بقاعدة:** 403 `{ code:"SOD_VIOLATION", message, rule_code }`. اعرض الرسالة كما هي.
- `GET /security/sod-violations?rule_code&outcome&actor_user_id&page&limit` (`sec.audit.view`) ← `{items:[{rule_code,outcome:"blocked"|"warned",actor_user_id,target_user_id,entity_key,action,details,occurred_at}],total,page,limit}`.
- `GET /security/sod-conflicts` (`sec.audit.view`) ← المستخدمون الذين يملكون الآن الصلاحيتين المتعارضتين.

### 3.3 مصفوفة الدور × الصلاحية
`GET /security/role-matrix?format=json|csv|xlsx` (`sec.permission.view`). JSON: `{ roles:[{code,name}], rows:[{permission,name,module,grants:{ROLE_CODE:"allow"|"deny"}}] }`. csv/xlsx يُحمَّلان كملف (استعمل fetch + blob). الصلاحيات المباشرة فقط (الموروثة غير موسّعة).

## 4) التقارير المعتمدة (RPT)

### 4.1 إصدار تقرير معتمد
`GET /exports/<key>?certify=true` (+ نفس فلاتر التصدير، `format=xlsx|csv`, `lang=ar|en`) حيث `<key>` ∈ `trial-balance, income-statement, balance-sheet, cash-flow, equity-changes`. يحتاج صلاحية التقرير نفسه **و**`report.certified.issue`. أخطاء: 403 `CERTIFY_FORBIDDEN`، 422 `REPORT_NOT_CERTIFIABLE`.
ترويسات الرد (مكشوفة للمتصفح): `X-Report-Serial`, `X-Report-Verify-Code`, `X-Report-Verify-Url`, `X-Report-Qr-Payload`, `X-Report-Sha256`. ارسم الـ QR من `X-Report-Qr-Payload` وتذييل الطباعة من القالب. في ملف xlsx ورقة "Info" تحوي ترويسة المنشأة والعبارة والرقم التسلسلي والرمز والرابط والبصمة والتذييل.

### 4.2 القالب والسجل
| المسار | الصلاحية | ملاحظات |
|---|---|---|
| `GET /reports/certified-catalog` | `report.issued.view` | `[{key, export_url}]` |
| `GET /reports/template` | `report.issued.view` | `{org_name,org_name_ar,legal_name,tax_number,address,phone,header_note,footer_text,certification_phrase,certification_phrase_ar,verify_base_url}` |
| `PUT /reports/template` | `report.template.manage` | أي حقل من الأعلاه (جزئي). اضبط `verify_base_url` (مثل `https://app.example.com`) قبل الطباعة |
| `GET /reports/issued?report_key&status&from&to&page&limit` | `report.issued.view` | سجل التقارير الصادرة |
| `GET /reports/issued/:idOrSerial` | `report.issued.view` | الصف + `stamp` (كل بيانات الطباعة) |
| `POST /reports/issued/:idOrSerial/actions/revoke` | `report.issued.revoke` | `{ reason }` ← 422 `ISSUED_REPORT_ALREADY_REVOKED` |

### 4.3 التحقق العام (بدون تسجيل دخول)
`GET /reports/verify/:code?h=<أول 16..64 خانة من البصمة>` ← 200:
`{ valid, status:"valid"|"revoked", serial_no, report_key, title, title_ar, format, issued_at, params, branch_id, row_count, content_sha256, hash_match: true|false|null, org_name, revoked_at }`. 404 `{ valid:false, code:"REPORT_NOT_FOUND" }`، 429 `VERIFY_RATE_LIMITED` (60 طلب/دقيقة/IP). لا يظهر المُصدِر ولا الأرقام المالية. ابنِ صفحة عامة تستقبل `code` و`h` من رابط الـ QR.

## 5) النسخ الاحتياطي: التشفير وموافقة الشخص الثاني (DIO)
المالك فقط (`system.backup.manage`) إلا ما ذُكر.
- **التشفير:** `PUT /system/backup-settings` يقبل الآن `backup_encrypt` و`restore_requires_approval` (ويرجعهما `GET`). `POST /system/backups` يقبل `{ note?, encrypt? }`. عناصر القائمة والتفاصيل فيها `encrypted` و`key_id`، والملف المشفر ينتهي بـ `.dump.enc`. أخطاء: 422 `BACKUP_ENCRYPTION_KEY_MISSING`، `BACKUP_ENCRYPTION_FAILED`، وعند الاستعادة `RESTORE_KEY_MISSING`, `RESTORE_DECRYPT_FAILED`. المفتاح من إعدادات السيرفر `BACKUP_ENCRYPTION_KEY` (لا يمر عبر الـ API).
- **موافقة الاستعادة (عند تفعيل `restore_requires_approval`):**
  1. `POST /system/backups/:id/restore-requests` `{ reason }` ← 201 `{id,status:"pending",expires_at,...}`؛ 409 `RESTORE_REQUEST_EXISTS`.
  2. شخص آخر يملك `system.restore.approve` (المالك أو المدير العام): `GET /system/restore-requests?status=pending`، ثم `POST /system/restore-requests/:rid/actions/approve` أو `/reject` بـ `{ note? }`. نفس صاحب الطلب ← 403 `RESTORE_SELF_APPROVAL`. الموافقة صالحة ساعتين.
  3. `POST /system/backups/:id/actions/restore` بـ `{ confirm_phrase:"RESTORE", password, approval_request_id }`. أخطاء: 422 `RESTORE_APPROVAL_REQUIRED`, `RESTORE_APPROVAL_INVALID`. الطلب يُستهلك مرة واحدة (`executed`).
  4. `POST /system/restore-requests/:rid/actions/cancel` (صاحب الطلب).
  حالات الطلب: `pending, approved, rejected, executed, cancelled` (الانتهاء يظهر كـ `cancelled`).

## 6) الصلاحيات الجديدة (سيدر 073)
`sec.audit.configure` (OWNER)، `dashboard.view` (OWNER, GM, BRANCH_MANAGER, ACCOUNTANT, AUDITOR)، `dashboard.operations.view` (OWNER, GM, BRANCH_MANAGER, SHIFT_SUPERVISOR, AUDITOR)، `report.certified.issue` (OWNER, GM, ACCOUNTANT)، `report.issued.view` (OWNER, GM, ACCOUNTANT, AUDITOR)، `report.template.manage` (OWNER, GM)، `report.issued.revoke` (OWNER)، `system.restore.approve` (OWNER, GM).

## 7) تغييرات على مسارات موجودة (كلها additive)
- `GET/PUT /system/backup-settings`: حقلان جديدان في الرد/الطلب.
- `POST /system/backups`: حقل اختياري `encrypt`؛ الرد فيه `encrypted`, `key_id`.
- `POST /system/backups/:id/actions/restore`: حقل اختياري `approval_request_id` (إلزامي فقط إذا فُعّل الإعداد).
- `GET /exports/<key>`: معامل اختياري `certify`.
- `GET /system/audit-events` كما هو؛ صفوفه تنعكس أيضاً في `/audit/events` (module `SYS`).
- أي رد من مسارات الموارد الثمانية (3.1) قد يفتقد حقولاً أو يحمل قيماً مقنّعة **فقط** إذا أُنشئت قاعدة لدور المستخدم. أي إجراء مشمول بقاعدة فصل مهام مفعّلة قد يرجع 403 `SOD_VIOLATION`.

## 8) مؤجل / غير موجود
PDF حقيقي من السيرفر، محرك تقارير موحد `/reports/{code}/runs`، التقارير المجدولة، جدولة النسخ كل 6/12 ساعة، النسخ خارج الخادم، استعادة تجريبية دورية، ضوابط التصدير الكامل، تنبيهات التدقيق المشبوهة.
