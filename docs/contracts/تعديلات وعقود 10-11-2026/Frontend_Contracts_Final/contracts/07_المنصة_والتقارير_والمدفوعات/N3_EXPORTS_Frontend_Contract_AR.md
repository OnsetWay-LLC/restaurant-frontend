# عقد الواجهة - N3_EXPORTS (تصدير التقارير واستيراد/تصدير البيانات)
كل المسارات تحت `/api/v1`. كل التغييرات: **additive** (لا يوجد BREAKING). الأخطاء بصيغة `{statusCode, code, message}`.

## 1) صيغ المخرجات (PDF / Excel / Word / CSV / HTML)
| المسار | الصلاحية | الوصف |
|---|---|---|
| GET `/reports/output/capabilities` | report.print | الصيغ المتاحة وحالة محرك PDF |
| GET `/reports/output/catalog` | report.print | كتالوج التقارير الكامل (builders + exports + custom) مع `formats` |
| GET/PUT `/reports/output/settings` | report.print / report.output.configure | الصيغ المفعّلة `enabled_formats` و`pdf_html_fallback` |
| POST `/reports/output/report/:code?format=` | report.print | تشغيل تقرير وتنزيله. الجسم: `{params?, lang?, orientation?}` |
| GET `/reports/output/run/:id?format=` | report.print | تنزيل تشغيل سابق (صاحب التشغيل فقط) |
| GET `/reports/output/export/:key?format=` | report.print | أي تصدير نظام (المرشحات نفسها كـ `/exports/:key`) |
| POST `/reports/output/document?format=` | report.print | طباعة قائمة الشاشة: `{title, columns, rows, totals?, note?}` |

استعلام: `format=pdf|xlsx|docx|csv|html`، `lang=ar|en`، `orientation=portrait|landscape`، `autoprint=true` (html فقط)، `allow_html_fallback=true`.
الاستجابة ملف ثنائي مع الرؤوس: `X-Report-Export-Id`, `X-Report-Sha256`, `X-Report-Engine`, `X-Report-Format`. CSV يحتوي الجدول الأول فقط؛ Excel يحتوي كل الأوراق + ورقة بيانات الترويسة.
أخطاء: `FORMAT_DISABLED` 422، `PDF_ENGINE_UNAVAILABLE` 503 (اعرض زر "فتح للطباعة" بـ format=html)، `RUN_NOT_FOUND` 404، `RUN_NOT_READY` 422.

## 2) تقارير مخصصة (لإضافة تقرير جديد بدون برمجة)
صلاحية `report.custom.manage` (tenant): POST `/reports/output/custom/validate`، POST/GET `/reports/output/custom`، GET/PUT `/reports/output/custom/:id`، POST `/reports/output/custom/:id/actions/activate|deactivate`.
التعريف: `code, title, title_ar, source` (مفتاح تصدير أو view باسم `rpt_v_*`)، `columns[]`، `filters[]`، `permission`، أعمدة التاريخ/الفرع. التقرير الفعّال يظهر تلقائيا في الكتالوج وبكل الصيغ.

## 3) تغطية الاستيراد والتصدير
GET `/data-io/coverage` (dio.entity.view) يعيد `{total, with_import, export_only, needs_decision, rows[]}`؛ كل صف: `key, template, export, validate, commit, upsert, available, import_blocked_reason{en,ar}`. استخدمه لإظهار/إخفاء أزرار القالب والاستيراد.
GET `/data-io/entities` صار يعيد الحقلين الإضافيين `available` و`import_blocked_reason` (additive).
الاستيراد (قالب ثم تحقق ثم اعتماد) كما في R1: `/data-io/entities/:key/template|validate|commit`.
كيانات جديدة بالاستيراد: users (كلمة المرور مؤقتة عشوائية، يلزم إعادة التعيين)، employees، uom-categories، uom-units، warehouses، branches، restaurant-profile، chart-of-accounts، recipes (عمود ingredients بصيغة `SKU:qty:UOM[:shrinkage];...`)، waste-reasons، menu-branch-prices، menu-channel-prices، cost-centers، accounting-cost-centers.
تصدير فقط (مع سبب): waste-records، الفواتير، القيود، الدفعات، الرواتب، fixed-assets، delivery-price-lists، tax-groups، bank-accounts، roles، sales-customers، pos-terminals، kitchen-stations، delivery-zones، delivery-drivers.
upsert غير مدعوم للمستوردات عبر الخدمات (422 `UPSERT_NOT_SUPPORTED`)، ومدعوم للكيانات الجدولية.

## مؤجل / ملاحظات
- تعارض جدولي مراكز التكلفة (org_cost_centers مقابل acc_cost_centers): كيانان منفصلان إلى أن يُحسم.
- تصدير الوصفات لا يحمل المكونات بعد.
- شاشات التقارير الفعلية ستُضاف من لقطات المالكة عبر التقارير المخصصة.
- يلزم خط عربي على الخادم وChromium لملفات PDF العربية.
