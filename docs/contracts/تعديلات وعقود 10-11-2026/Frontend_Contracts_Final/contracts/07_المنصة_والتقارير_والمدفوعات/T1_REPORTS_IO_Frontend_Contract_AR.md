# عقد الواجهة: التقارير + التصدير/الاستيراد + PDF عربي (T1_REPORTS_IO)

البادئة `/api/v1`، كل الطلبات بـ `Authorization: Bearer`. الأخطاء بالشكل `{code, message}`. كل ما هنا **إضافي (additive)** ولا يوجد أي تغيير كاسر (BREAKING) إلا حيث ذُكر صراحة.

## 1. ملف PDF
- `POST /reports/output/report/:code` (و`/document` و`GET /export/:key`) بـ `format=pdf` يعطي الآن PDF حقيقي دائماً (عربي RTL مع حروف متصلة) حتى بدون Chromium على السيرفر، عبر محرك JavaScript داخلي. الهيدر `X-Report-Engine` يبيّن المحرك: `playwright | puppeteer | chromium | pure-js`.
- `GET /reports/output/capabilities`: `pdf_engine` فيه حقول جديدة (إضافية): `puppeteer_package`, `pure_js_available`, `font_source`. `pdf_engine.active` قد يكون `pure-js` (قيمة جديدة).
- الخطأ `503 PDF_ENGINE_UNAVAILABLE` يظهر فقط إن لم يوجد لا Chromium ولا خط عربي؛ الرسالة تشرح الحل. الواجهة تعرض الرسالة كما هي، أو تعيد الطلب بـ `allow_html_fallback=true` لفتح نسخة الطباعة.
- ملفات `html` تحمل الخط العربي مضمّناً (تُطبع بنفس الشكل على أي جهاز).

## 2. كتالوج التقارير (تغيير في السلوك، إضافي)
- `GET /reports/output/catalog`: كل التقارير من نوع `endpoint` صارت `output_mode: "run"` و`formats` = الخمس صيغ (كانت `document` و`[]`). الواجهة التي كانت تجلب JSON ثم `POST /document` تبقى تعمل؛ والأبسط الآن استدعاء `POST /reports/output/report/:code` مباشرة بجسم `{format, lang, orientation, params}`.
- `params` لتقارير `endpoint` = نفس معاملات الـ GET الأصلي (query)، وأي `:name` في المسار يُرسل داخل `params` (مثل `shiftId`, `partyType`). غياب معامل المسار: `400 MISSING_PATH_PARAM {param}`.
- الصلاحية والنطاق (الفروع) هي صلاحية الـ endpoint نفسه؛ رفضه يمرّ كما هو (403 `PERMISSION_DENIED` ...). `503 REPORT_BRIDGE_UNREACHABLE` خطأ إعداد سيرفر (REPORT_BRIDGE_BASE_URL).
- تقارير جديدة في الكتالوج (أكواد): `inv.hub_stock_balances` أرصدة المخزون، `inv.hub_movement_summary` ملخص حركة الأصناف، `inv.hub_item_card` كرت الصنف، `inv.hub_expiry` تقرير انتهاء الصلاحية، `inv.hub_batches` الدفعات (اللوطات)، `inv.hub_dead_stock` المواد الراكدة، `inv.hub_shortages` نواقص المخزون، `inv.hub_manual_adjustments` التسويات اليدوية، `inv.hub_count_variances` فروقات الجرد؛ و47 تقريراً آخر (قوائم مالية، دفتر ضريبة المبيعات، أصول ثابتة، مطابقة بنك، توصيل، ولاء، تسويق، QR، مرتجعات، تقييمات، مردود الإنتاج، ويدجتات اللوحة).
- `GET /reports/output/coverage` (report.print) جديد: `{total, by_kind, all_exportable, rows:[{code, kind, group, module, title, title_ar, permission, via, formats, can_run, endpoint}]}`. `via`: `engine | hub | bridge | custom`. استخدمه لبناء شاشة مركز التقارير؛ أظهر فقط `can_run=true`.

## 3. تقارير المخزون (JSON): `GET /inventory/report-hub/...`
كلها بنفس الغلاف: `{slug, title, title_ar, filters:[{label,label_en,value}], columns:[{key,label,label_en,type}], rows:[...], totals:{...}|null, row_count, generated_at}`. الكميات والمبالغ نصوص بأربع خانات عشرية.
| المسار | الصلاحية | المعاملات |
|---|---|---|
| `/stock-balances` | inv.balance.view | as_of?, warehouse_id?, branch_id?, search?, hide_zero? |
| `/movement-summary` | inv.movement.view | **from, to**, warehouse_id?, branch_id?, search?, hide_zero? |
| `/item-card` | inv.movement.view | **item_id**, from?, to?, warehouse_id? (رصيد جارٍ) |
| `/expiry` | inv.batch.view | days? (30), warehouse_id?, item_id?, search? |
| `/batches` | inv.batch.view | status? (blocked/expired), warehouse_id?, item_id?, search? |
| `/dead-stock` | inv.balance.view | days? (90), warehouse_id?, search? |
| `/shortages` | inv.reorder_alert.view | warehouse_id?, branch_id?, search? |
| `/manual-adjustments` | inv.movement.view | from?, to?, warehouse_id?, item_id? |
| `/count-variances` | inv.count.update | from?, to?, warehouse_id?, item_id?, status? |
الملفات (PDF/Word/Excel/CSV/HTML): `POST /reports/output/report/inv.hub_<slug>` (الشرطة السفلية بدل `-`). حد 20000 صف.

## 4. الاستيراد والتصدير (`GET /data-io/coverage`)
كيانات جديدة (قالب + تصدير + فحص تجريبي + تنفيذ، المسارات نفسها `GET /data-io/entities/:key/template`, `POST /data-io/entities/:key/import/validate`, `.../import/commit`):
`warehouse-locations`, `menu-item-modifier-groups`, `menu-item-barcodes`, `menu-item-tax-groups`, `tax-exemption-reasons`, `crm-vip-tiers`, `fixed-asset-categories`, `attendance-shift-templates`, **`opening-stock`** (أرصدة المخزون الافتتاحية: sku, warehouse_code, qty, unit_cost, uom_code?, batch_no?, expiry_date?, location_code?), **`journal-opening-balances`** (قيد الافتتاح: entry_date, account_code, book_branch_code?, debit, credit, description؛ الملف كله قيد افتتاح **مسودة** واحد ويجب أن يتوازن، يُرحَّل من شاشة القيود).
تصدير فقط مع سبب ظاهر في `import_blocked_reason`: `tax-rates`, `sales-price-agreements`.
ملاحظة: التنفيذ في `opening-stock` و`journal-opening-balances` صف بصف عبر خدمات الوحدات (وليس معاملة واحدة)، والتوازن لا يُفحص في الفحص التجريبي بل عند التنفيذ.

## 5. إعدادات السيرفر (للمطور / المشرف)
`REPORT_PDF_ENGINE` (auto|playwright|puppeteer|chromium|pure|html)، `CHROMIUM_PATH`، `REPORT_FONT_PATH`، `REPORT_FONT_PACKAGE`، `REPORT_BRIDGE_BASE_URL`. تثبيت: `npm i @fontsource/cairo` (مطلوب للخط العربي على سيرفر بلا خطوط)، واختيارياً `playwright-core` أو `puppeteer-core`. الخطوات التفصيلية لويندوز ولينكس في `src/modules/reports-registry/NOTES_T1.md`.
