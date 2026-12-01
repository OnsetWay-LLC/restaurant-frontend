# عقد الواجهة: R1_RPT_DIO (الطباعة بالـ Letterhead، كتالوج التقارير، استيراد/تصدير الكيانات)

كل التغييرات **Additive** (لا يوجد BREAKING). المسارات القديمة (`/exports/*`, `/imports/*`, `/reports/certified-catalog|template|issued|verify`, `/system/backup*`) كما هي.
Prefix: `/api/v1`. الأخطاء: `{ "code": "...", "message": "..." }`. المبالغ نصوص بأربع خانات عشرية.

> ملاحظة: لا توجد مكتبة PDF في الخادم. الطباعة ترجع **HTML جاهز للطباعة** (A4، RTL، مستقل بدون موارد خارجية) والمتصفح يحوّله إلى PDF. عند تفعيل `REPORT_PDF_ENGINE=playwright` على الخادم يرجع PDF فعلي. افحص `Content-Type` للاستجابة وحقل الامتداد في اسم الملف، ولا تفترض PDF.

## 1. الصلاحيات الجديدة
`report.print`، `report.branding.manage` (tenant)، `sec.role_matrix.export` (tenant)، `dio.entity.view`، `dio.entity.configure` (tenant)، `dio.import.run`، `dio.export.create`، `dio.export.full.request`، `dio.export.full.approve`.

## 2. الكتالوج والفلاتر
- `GET /reports/catalog?search=&group=&module=` -> `{ common_filters, groups:[{group, reports:[CatalogItem]}], total }`. يعرض فقط ما يملك المستخدم صلاحيته.
- `CatalogItem`: `code, group, module, title, title_ar, description, description_ar, permission, kind (builder|export|endpoint), runnable, printable, execution (sync|auto|external), params[] {name,type,required,values?,description,description_ar}, run_url, endpoint, export_url`.
  - `runnable=false` (kind=endpoint): استدعِ `endpoint` مباشرة؛ للطباعة أرسل ما تعرضه إلى `POST /reports/print`.
- `GET /reports/filters/presets` -> اليوم، أمس، هذا الأسبوع، هذا الشهر، الشهر الماضي (`date_from/date_to`).
- مخطط الفلاتر المشترك: `date_from`, `date_to` (حتى 366 يوم)، `branch_id`، `channel`، `payment_method`، `as_of`.
- المجموعات: مبيعات، مخزون، موارد بشرية، مالية، إلخ (حقل `group`).

## 3. تشغيل التقارير
`POST /reports/:code/runs` body: `{ "params": {...}, "mode": "auto|sync|async", "lang": "ar|en" }`
- متزامن -> 200: `{ run_id, status:"completed", title, description, columns:[{key,label,type}], rows:[{...}], totals, note, filters, truncated }`.
- غير متزامن -> 202: `{ run_id, status:"queued", poll_url }`. التقارير الثقيلة (مدى أكبر من 62 يوم) تتحول تلقائيا مع `mode=auto`.
- `GET /reports/runs/:id` حالة (`queued|running|completed|failed|cancelled`, `progress_pct`, `error_code`). Polling كل 3-5 ثوان.
- `GET /reports/runs/:id/result?page=&limit=` (حتى اكتمال التشغيل) -> صفوف مقسمة.
- `GET /reports/runs/` قائمة تشغيلاتي؛ `POST /reports/runs/:id/actions/cancel` للمنتظر فقط.
- تقارير الكتالوج المتاحة (builder): `pos.sales_by_item, pos.sales_by_category, pos.sales_by_hour, pos.discounts, pos.payment_methods, pos.shift_handover, hr.headcount, hr.turnover, hr.leave_balance, hr.department_payroll, rcp.margin, inv.valuation, inv.aging, inv.consumption`، إضافة إلى كل تقارير التصدير (`export.<key>`).
- أخطاء: `INVALID_FILTER` (400)، `INVALID_RANGE` (400)، `RANGE_TOO_LARGE` (400)، `REPORT_NOT_FOUND` (404)، `REPORT_NOT_RUNNABLE` (422)، `RUN_NOT_FOUND` (404)، `RUN_NOT_READY` (422)، `RUN_NOT_CANCELLABLE` (422)، `PERMISSION_DENIED` (403).

## 4. الطباعة بالـ Letterhead
كلها ترجع الملف مباشرة (`Content-Disposition: inline`) مع ترويسات `X-Report-Export-Id`, `X-Report-Sha256`, `X-Report-Engine`.
- `POST /reports/:code/print` (نفس body التشغيل + `autoprint`, `orientation`).
- `GET /reports/runs/:id/print?autoprint=true&orientation=landscape`.
- `POST /reports/print` لأي قائمة تعرضها الشاشة: `{ title, description?, filters:[{label,value}], columns:[{key,label,type?,align?}], rows:[{...}], totals?, totals_label?, note?, lang?, orientation?, branch_id?, report_code?, autoprint? }`. أنواع الأعمدة: `text|integer|number|money|percent|date|datetime`.
- `GET /reports/export-print/:key?<فلاتر التصدير>&certify=true` يطبع تصدير (key من `/exports`) كتقرير. `certify=true` يصدر تقرير معتمد (صلاحية `report.certified.issue`، للتقارير القابلة للاعتماد فقط) ويعيد `X-Certified-Serial` و`X-Verify-Code`. QR يرسم من الواجهة: رابط التحقق `/api/v1/reports/verify/:code`.
- `GET /reports/exports?kind=&page=&limit=` سجل الطباعة (كل مستخدم يرى سجله، ومن يملك `report.issued.view` يرى الكل).
- الصفحة المطبوعة: الشعار + الاسم والعنوان والهاتف، خط فاصل، العنوان والوصف، سطر الفلاتر، جدول بحدود، صف إجمالي، ملاحظة، "طبع بواسطة/الوقت"، تذييل "تم إنشاء التقرير من النظام" و"© ONSET WAY 2026" (قابل للتعديل).

## 5. الهوية (Branding)
- `GET /reports/branding` (`report.print`) -> صف الشركة + صفوف الفروع.
- `PUT /reports/branding` (`report.branding.manage`): `{ branch_id? (null = الشركة), org_name, org_name_ar, address, address_ar, phone, email, tax_number, footer_note, copyright_text, accent_color (#RRGGBB), paper_size (A4|A5|Letter), show_printed_by, clear_logo }`. إعدادات الفرع تتغلب على الشركة.
- `POST /reports/branding/logo` multipart: `file` (png/jpg/webp، حتى 1MB)، `branch_id?`.

## 6. مصفوفة الأدوار
`GET /reports/role-matrix?format=xlsx|csv|html&lang=ar&autoprint=` (`sec.role_matrix.export`): أدوار كأعمدة وصلاحيات كصفوف (الممنوحة مباشرة فقط، بدون وراثة). يسجل في التدقيق.

## 7. كيانات البيانات (Data entities)
- `GET /data-io/entities?module=&kind=&include_inactive=` -> قائمة `[{key, title, title_ar, module, kind (master|transaction), engine (table|service), supports_export, supports_import, supports_upsert, is_sensitive, is_active, can_export, can_import, depends_on, natural_key, columns[]}]` (`dio.entity.view`).
- `PUT /data-io/entities/:key/active` `{is_active}` (`dio.entity.configure`).
- `GET /data-io/entities/:key/template?format=xlsx|csv` قالب فارغ مع صف مثال.
- استيراد: `POST /data-io/entities/:key/import/validate` و`/commit` (multipart): `file`, `sheet?`, `on_duplicate = insert_only|skip|upsert`, `all_or_nothing` (افتراضي true). الاستجابة: `{ entity, dry_run, committed, on_duplicate, all_or_nothing, total_rows, valid_rows, invalid_rows, inserted, updated, skipped, failed, ignored_columns, errors:[{row, column, message}], results[], file_sha256 }` (مستوردات الخدمة القديمة تعيد شكلها مع `atomic:false`). `validate` لا يكتب شيئا. مع `all_or_nothing=true` أي خطأ يلغي كل شيء (`IMPORT_ROLLED_BACK`).
  - أكواد: `IMPORT_VALIDATION_FAILED`, `IMPORT_REJECTED`, `IMPORT_ROLLED_BACK`, `IMPORT_NOT_SUPPORTED`, `UPSERT_NOT_SUPPORTED`, `DUPLICATE_EXISTS`, `ROW_PROTECTED`, `ENTITY_INACTIVE`, `ENTITY_NOT_FOUND`.
  - استيراد (وتصدير) الكيانات: menu-categories, menu-items, modifier-groups, modifier-options, table-sections, tables, departments, positions, leave-types, exchange-rates (إدراج فقط). تصدير فقط: chart-of-accounts, branches, warehouses, uom-units, promotions, gift-cards, stock-movements, pos-shifts, pos-payments, leave-ledger, leave-balances, recipes. inventory-items/suppliers/customers تستخدم المستورد القديم (`atomic:false`).
- `GET /data-io/imports?entity=&page=&limit=` سجل الاستيراد.

## 8. مهام التصدير والتصدير الكامل
- `POST /data-io/export-jobs` body: `{ entity_keys:[...], filters?, format (xlsx|csv), lang?, full_export?, reason?, password? }` -> 202 `{ id, status, is_full, ... }`.
  - يعتبر **كاملا** إذا `full_export=true` أو كيانين حساسين فأكثر أو 8 كيانات فأكثر: يحتاج `dio.export.full.request` + `reason` (10 أحرف+) + `password` المستخدم؛ الحالة `pending_approval`.
  - غير الكامل: صلاحية `dio.export.create`، يجهز فورا (`ready`).
- `GET /data-io/export-jobs`, `GET /data-io/export-jobs/:id`.
- `POST /data-io/export-jobs/:id/actions/approve|reject` `{note?}` (`dio.export.full.approve`، مستخدم آخر غير الطالب) و`/actions/cancel` (الطالب).
- `GET /data-io/export-jobs/:id/download` للطالب فقط: مرة واحدة، صالح ساعتين بعد الموافقة، الملف عليه علامة مائية، ترويسة `X-Export-Sha256`.
- أكواد: `FULL_EXPORT_REASON_REQUIRED`, `FULL_EXPORT_REQUIRES_ELEVATED_PERMISSION`, `PASSWORD_INVALID`, `MFA_REQUIRED`, `EXPORT_SELF_APPROVAL`, `EXPORT_NOT_READY`, `EXPORT_DOWNLOAD_LIMIT`, `EXPORT_JOB_NOT_FOUND`, `EXPORT_JOB_NOT_PENDING`, `EXPORT_JOB_NOT_CANCELLABLE`, `EXPORT_FILE_MISSING`, `EXPORT_FAILED`, `EXPORT_FORMAT_INVALID`.

## 9. جدولة النسخ الاحتياطي
`GET /system/backup-schedule` و`PUT` (`system.backup.manage`، المالك): `{ backup_enabled?, interval_hours (6|12|24), backup_hour? }`.

## 10. غير منفذ / تنبيهات
- لا PDF فعلي افتراضيا (HTML للطباعة).
- طباعة التصدير متعدد الأوراق تطبع الورقة الأولى فقط.
- لا مفضلة ولا جدولة تقارير ولا منشئ تقارير حر.
- دليل الحسابات والوصفات تصدير فقط (لا استيراد).
- قيمة المخزون `inv.valuation` بالتكلفة المتوسطة الحالية.
- لم يتم تشغيل الكود على بيئة حقيقية بعد (راجع خطة الاختبار `briefs/R1_RPT_DIO_TESTPLAN.md`).
