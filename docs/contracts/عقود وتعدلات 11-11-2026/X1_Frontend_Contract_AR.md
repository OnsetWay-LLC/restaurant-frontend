# عقد الفرونت — تصدير بيانات فرع كاملة من الإدارة العامة (Branch Export) — الإصدار 1.0

التاريخ: 2026-11-11 — الكود X1. كل المسارات تحت `/api/v1` وتحتاج Bearer. الصلاحية الجديدة `sys.branch_export.run` (نطاق **tenant** فقط) تُزرع بالسيدر `104_x1_branch_export_permissions` للأدوار: `OWNER`, `GENERAL_MANAGER`, `CFO`. تحتاج تسجيل دخول جديد لتظهر في التوكن.

**التصنيف:** كله **إضافي (additive)**؛ لا تغيير على أي مسار موجود، لا BREAKING.

## 0) الفكرة
من الإدارة العامة، بضغطة واحدة، يُصدَّر **كل ما يخص فرعاً واحداً** (مستودعات ومخزون، موظفون ورواتب وحضور، طلبات POS ومدفوعات وفواتير، مشتريات، توصيل، قيود دفتر الفرع، ضرائب، إعدادات، مستخدمون بنطاق الفرع، سجل التدقيق...) حتى يمكن استرجاعه في Postgres لو أُرشف الفرع أو المستودع ولم يعد يمكن الوصول إليه. المهمة تعمل بالخلفية (async) على لقطة قاعدة بيانات واحدة متسقة.

## 1) الأخطاء
`{ code, message }`: 400 تحقق من الحقول، 403 صلاحية (حتى لو كان المستخدم يملك الصلاحية على فرع فقط)، 404، 409 `BRANCH_EXPORT_BUSY`، 422 قاعدة عمل.

## 2) المسارات
| المسار | الصلاحية | الوصف |
|---|---|---|
| `POST /system/branch-exports` | `sys.branch_export.run` (tenant) | يبدأ مهمة تصدير. يرد **202** بالمهمة بحالة `queued` |
| `GET /system/branch-exports` | نفسها | قائمة المهام، `page`, `limit` (حتى 100), `status`, `branch_id` |
| `GET /system/branch-exports/:id` | نفسها | تفاصيل المهمة + `progress` أثناء التنفيذ + `manifest` بعد الاكتمال |
| `GET /system/branch-exports/:id/download?format=xlsx\|csv\|dat` | نفسها | تحميل ملف. `format` إجباري إذا للمهمة أكثر من ملف |

### 2.1 إنشاء مهمة — `POST /system/branch-exports`
```json
{
  "branch_id": "uuid",
  "formats": ["xlsx", "csv", "dat"],
  "include_archived": true,
  "include_reference_rows": true,
  "date_from": "2026-01-01",
  "date_to": "2026-12-31",
  "note": "نسخة قبل أرشفة الفرع"
}
```
- `branch_id` و`formats` (1 إلى 3 قيم غير مكررة) إجباريان. الباقي اختياري.
- `include_archived` (الافتراضي `true`): تضمين الصفوف المؤرشفة/المحذوفة (مستودع مؤرشف، `status=archived`، `deleted_at`...). `false` يخفيها هي وما تحتها.
- `include_reference_rows` (الافتراضي `true`): تضمين الصفوف **خارج الفرع** التي تشير إليها بيانات الفرع (مستخدمو الإدارة العامة في `created_by`، الأصناف، الوحدات، الفرع الأم، ملف المطعم...) حتى تُحمَّل الملفات في قاعدة فارغة. تُوضع بمجلد `reference/`.
- `date_from` / `date_to` (`YYYY-MM-DD`): تُطبَّق فقط على الجداول التي لها تاريخ عمل (طلبات، قيود، سندات، حركات...) وما تحتها (البنود). بيانات الأساس (مستودعات، موظفون، أصناف...) تُصدَّر كاملة دائماً.
- الأخطاء: 404 `BRANCH_NOT_FOUND`، 409 `BRANCH_EXPORT_BUSY` (مهمة واحدة فقط في الوقت)، 422 `BRANCH_EXPORT_DATE_INVALID`, 422 `BRANCH_EXPORT_DATE_RANGE`.

### 2.2 شكل المهمة
```json
{
  "id": "uuid", "branch_id": "uuid", "branch_code": "AMM", "branch_name": "عمّان",
  "formats": ["xlsx","csv","dat"], "include_archived": true, "include_reference_rows": true,
  "date_from": null, "date_to": null, "note": null,
  "status": "queued | running | completed | failed | expired",
  "progress": { "phase": "tables", "table": "pos_orders", "done": 40, "total": 120, "rows": 53211 },
  "requested_by": "uuid", "requested_by_name": "Aisha", "requested_at": "…", "started_at": "…", "finished_at": "…",
  "files": [ { "format": "dat", "file_name": "branch-AMM-2026-11-11-dat.zip", "size_bytes": 123456, "sha256": "…" } ],
  "table_count": 118, "row_count": "53211", "reference_row_count": "412",
  "warnings": [ "…" ],
  "download_count": 0, "expires_at": "…", "error_code": null, "error_message": null,
  "manifest": { }
}
```
- `progress.phase`: `schema | keys | references | tables | packing`، يكون `null` عند الاكتمال. اعرض شريط تقدم بـ `done/total`. استعلم كل 2-3 ثوانٍ.
- `row_count` و`reference_row_count` نصوص (bigint).
- `manifest` يظهر فقط في `GET :id` بعد الاكتمال: `branch`, `options`, `totals`, `tables[]` (اسم الجدول، المجموعة `branch|reference`، العنوان العربي، عدد الصفوف، الأعمدة، الأعمدة المحجوبة، بصمة sha256 لكل ملف)، `empty_tables`, `excluded_tables`, `late_foreign_keys`, `last_migration`, `checksum`.
- `warnings` نصوص للعرض (مثلاً: أعمدة سرية استُبدلت، مفاتيح أجنبية مؤجلة).
- المهمة تنتهي صلاحيتها (`expired`) بعد 72 ساعة (قابلة للضبط) ويُحذف الملف.
- زر التحميل: `GET :id/download?format=…` يرجع الملف مباشرة (ليس JSON) مع ترويسة `X-Content-SHA256`. أخطاء: 422 `BRANCH_EXPORT_NOT_READY`, 422 `BRANCH_EXPORT_FORMAT_REQUIRED`, 404 `BRANCH_EXPORT_FORMAT_NOT_FOUND`, 422 `BRANCH_EXPORT_FILE_MISSING`.

## 3) محتوى الملفات
- **xlsx**: مصنف واحد، ورقة لكل جدول (عنوان عربي إن وُجد وإلا اسم الجدول)، صف عناوين مثبت، أول ورقة «الفهرس - Index» (جدول/ورقة/عدد الصفوف). الجدول الأكبر من 1,048,575 صفاً يكمل في ورقة `<العنوان> 2`. صفوف المرجع بأوراق `مرجع - …`. الخلايا تُقصّ عند 32,000 حرف (الملفان الآخران كاملان).
- **csv (ZIP)**: ملف لكل جدول `csv/<table>.csv` (UTF-8 مع BOM، فارغ = NULL، `""` = نص فارغ)، `csv/reference/…`، `manifest.json`، `README.txt`.
- **dat (ZIP)**: ملفات بصيغة `COPY` الخاصة بـ Postgres (`data/NNN_<table>.dat` و`reference/NNN_<table>.dat`)، `load.sql`، `load_safe.sql`، `manifest.json`، `README.txt`. شرح التحميل داخل الـ README وفي القسم 4.
- **ما لا يُصدَّر**: كلمات المرور، رموز الدخول والجلسات، أسرار MFA، مفاتيح/بيانات اعتماد المزودين، رموز الـ OTP. الأعمدة السرية تصبح `NULL` أو علامة `!R:…`، وجداول الجلسات/المحاولات/الطوابير مستثناة كلياً. بعد الاسترجاع يجب إعادة تعيين كلمات المرور وإدخال مفاتيح المزودين.

## 4) نص مقترح لشاشة «كيف أُحمّل الملفات»
```
1) شغّل ترحيلات التطبيق على قاعدة Postgres (نفس إصدار manifest.last_migration) — لا يُنشأ أي جدول من الملفات.
2) فك ضغط ملف dat وافتح الطرفية داخل المجلد.
3) قاعدة فارغة:            psql -v ON_ERROR_STOP=1 -d <db> -f load.sql
   قاعدة فيها البيانات المشتركة (نسخة عن الأصل): psql -v ON_ERROR_STOP=1 -d <db> -f load_safe.sql   (يتخطى الصفوف الموجودة)
4) كل سكربت يعمل بعملية واحدة: إن فشل لا يُحمَّل شيء. يحتاج مالك الجداول (أو -v no_fk_checks=1 كسوبر يوزر).
```

## 5) ملاحظات للفرونت
- الشاشة للإدارة العامة فقط؛ أخفِ الزر لمن لا يملك `sys.branch_export.run` بنطاق tenant (السيرفر يرفض 403 عموماً).
- مهمة واحدة فقط في الوقت: عند 409 `BRANCH_EXPORT_BUSY` اعرض المهمة الجارية (من القائمة بحالة `queued|running`).
- لا ترفع/تستورد هذه الملفات عبر شاشة الاستيراد؛ التحميل مقصود ليتم من قبل مسؤول قاعدة البيانات بـ `psql`.
- الأحداث تُسجَّل في سجل التدقيق (الوحدة SYS): `branch_export.requested|completed|failed|downloaded`.

## 6) المؤجل / غير موجود
- لا استيراد تلقائي من الواجهة (التحميل يدوي بـ psql عمداً).
- لا يُضمَّن ما هو تحت صفوف المرجع (أبناء مستخدمي الإدارة العامة مثلاً)؛ فقط الصفوف التي تشير إليها بيانات الفرع.
- الاختبار الحي على قاعدة البيانات الحقيقية (قرابة 640 جدولاً) لم يُنفّذ بعد؛ خطة الاختبار في `briefs/X1_TESTPLAN.md`.
