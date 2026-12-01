# عقد الواجهة - R2_REPORT_COVERAGE: تغطية تقارير مركز التقارير + ترقيم المستندات

التاريخ: 2026-11-09. المسار الأساسي لكل الطرق: `/api/v1`. كل التغييرات **إضافية (additive)** ولا يوجد أي تغيير كاسر (BREAKING) على الطرق الحالية.
جدول التغطية الكامل لكل شاشة في الصور: `src/modules/accounting/REPORT_COVERAGE.md` وحيّاً على `GET /accounting/report-hub/coverage`.

## 1. صيغ التصدير (لكل مسارات `/export`)
`format=pdf|xlsx|docx|csv|html` (الافتراضي xlsx)، `lang=ar|en` (الافتراضي ar)، `orientation=portrait|landscape`، `autoprint=true`، `allow_html_fallback=true`.
الملف يُرجع مباشرة (Blob) مع رأس الشركة، والترويسات: `Content-Disposition`، `X-Report-Export-Id`، `X-Report-Sha256`، `X-Report-Engine`، `X-Report-Format`.
إذا لم يكن في السيرفر محرك PDF: 503 `PDF_ENGINE_UNAVAILABLE` (أعد الطلب مع `allow_html_fallback=true` أو `format=html`). صيغة معطلة من الإعدادات: 422 `FORMAT_DISABLED`. صيغة غير معروفة: 400 `INVALID_FORMAT`.
المبالغ نصوص بأربع خانات عشرية (`"12.5000"`).

## 2. شاشة المحاسبة والدفتر العام
| البطاقة | JSON | ملف | الصلاحية | الحالة |
|---|---|---|---|---|
| دفتر اليومية | `GET /accounting/journal-entries` | `GET /accounting/report-hub/export/journal` | acc.journal-entry.view | موجود، أُضيف التصدير |
| ميزان المراجعة | `GET /accounting/trial-balance` | `.../export/trial_balance` | acc.trial-balance.view | موجود، أُضيف التصدير |
| الدفتر العام | `GET /accounting/general-ledger` | `.../export/general_ledger` | acc.general-ledger.view | موجود |
| كشف حساب | `GET /accounting/general-ledger/:accountId` | `.../export/account_statement?account_id=` | acc.general-ledger.view | موجود |
| قائمة الدخل | `GET /accounting/reports/income-statement` | `.../export/income_statement` | acc.trial-balance.view | موجود، أُضيف التصدير |
| قائمة المركز المالي | `GET /accounting/reports/balance-sheet` | `.../export/balance_sheet` | acc.trial-balance.view | موجود، أُضيف التصدير |
| قائمة التدفقات النقدية | `GET /accounting/reports/cash-flow` | `.../export/cash_flow` | acc.trial-balance.view | موجود، أُضيف التصدير |
| قائمة التغير في حقوق الملكية | `GET /accounting/reports/equity-changes` | `.../export/equity_changes` | acc.trial-balance.view | موجود، أُضيف التصدير |
| قائمة الدخل لكل مركز كلفة | `GET /accounting/cost-centers/report` | `GET /accounting/cost-centers/report/export` (CSV) | acc.cost_center.report | بناه N7_ACC، لم يُلمس |
| ميزان المراجعة بالمستويات | `GET /accounting/report-hub/trial-balance-by-level` | `.../trial-balance-by-level/export` | acc.trial-balance.view | **جديد** |
| مقارنة سنة بسنة | `GET /accounting/report-hub/year-over-year` | `.../year-over-year/export` | acc.trial-balance.view | **جديد** |
| ميزان ما بعد الإقفال | `GET /accounting/report-hub/post-closing-trial-balance` | `.../post-closing-trial-balance/export` | acc.trial-balance.view | **جديد** |

مسار الملف العام: `GET /accounting/report-hub/export/:key` بصلاحية `report.print` + صلاحية التقرير نفسه، و`key` واحد من: `journal, trial_balance, general_ledger, account_statement, income_statement, balance_sheet, cash_flow, equity_changes, trial_balance_levels, year_over_year, post_closing_trial_balance, sales_tax, declaration_summary`. مفتاح غير معروف: 404 `REPORT_NOT_FOUND`.
معاملات الملف للتقارير الحالية هي نفس معاملات JSON الخاص بها (`from, to, as_of, book_branch_id, branch_id, closing_mode, hide_zero`، ولدفتر اليومية أيضاً `status, entry_type, account_id, search`). `cash_flow` و`equity_changes` تتطلبان `from` و`to` (422 `PERIOD_REQUIRED`)، و`account_statement` يتطلب `account_id` (422 `ACCOUNT_REQUIRED`).

### 2.1 ميزان المراجعة بالمستويات
`GET /accounting/report-hub/trial-balance-by-level?from&to&depth=1..4&book_branch_id&branch_id&closing_mode&hide_zero`
- `depth` الافتراضي 2، وإذا كان أكبر من أعمق مستوى في الدليل يُقصّ إليه (`max_level`). قيمة خارج 1..4: 400.
- الاستجابة: `{ book_branch_id, branch_id, from, to, depth, max_level, rows[], totals{opening_debit..closing_credit}, shown_rows_closing_debit, shown_rows_closing_credit, is_balanced, difference }`.
- الصف: `{ account_id, code, name, level, parent_account_id, account_type, normal_balance, has_children, collapsed, opening_debit, opening_credit, period_debit, period_credit, closing_debit, closing_credit }`. الحساب الأب = مجموع أبنائه. `collapsed=true` يعني أن له أبناء مخفيين بسبب العمق (اعرض سهماً للتوسيع وأعد الطلب بعمق أكبر).
- `totals` دائماً للدفتر كاملاً. `shown_rows_closing_*` يجب أن يساويه.

### 2.2 مقارنة سنة بسنة
`GET /accounting/report-hub/year-over-year?from&to&depth&hide_zero&book_branch_id&branch_id&closing_mode` (`from` و`to` إلزاميان: 422 `PERIOD_REQUIRED`).
- `prior_period` = نفس التواريخ قبل سنة (29 شباط تصبح 28 شباط). إذا كان `to` في المستقبل يُقصّ إلى اليوم.
- الصف: `{ account_id, code, name, level, parent_account_id, account_type, normal_balance, basis, current, prior, change, change_pct }`. `basis=period` لحسابات الدخل (حركة الفترة)، `basis=closing` لحسابات الميزانية (الرصيد الختامي)، بالاتجاه الطبيعي للحساب. `change_pct` تكون `null` عندما تكون السنة السابقة صفراً.
- `net_result: { current, prior, change, change_pct }` صافي النتيجة (إيرادات - مصروفات).

### 2.3 ميزان ما بعد الإقفال
`GET /accounting/report-hub/post-closing-trial-balance?as_of&hide_zero&book_branch_id&branch_id`
- `as_of` الافتراضي آخر يوم من السنة المالية السابقة. إذا لم يُضبط شهر بداية السنة المالية: 422 `FISCAL_YEAR_NOT_CONFIGURED`.
- الاستجابة: `{ as_of, fiscal_year, year_closed, rows[{account_id, code, name, level, parent_account_id, account_type, normal_balance, is_postable, debit, credit}], total_debit, total_credit, difference, is_balanced, pnl_remaining, warnings[] }`.
- حسابات الميزانية فقط. إذا `difference != 0` فالسنة غير مقفلة: تحذير `YEAR_NOT_CLOSED` (اعرضه بشكل بارز كما في وصف البطاقة) و`pnl_remaining` هو رصيد الإيرادات والمصروفات غير المقفل. تحذير `NO_CLOSE_RECORD`: متوازن لكن لا يوجد إقفال معتمد.

## 3. شاشة تقارير الضريبة
| البطاقة | JSON | ملف | الصلاحية |
|---|---|---|---|
| ضريبة المبيعات | `GET /accounting/report-hub/tax/sales-tax?from&to&book_branch_id&branch_id` | `.../tax/sales-tax/export` | acc.trial-balance.view |
| ملخص الإقرار | `GET /accounting/report-hub/tax/declaration-summary?from&to&form=JO_GST|JO_SPECIAL&book_branch_id&branch_id` | `.../tax/declaration-summary/export` | acc.trial-balance.view |
- `from` و`to` إلزاميان (422 `PERIOD_REQUIRED`).
- ضريبة المبيعات: `{ summary[], by_rate[], totals, by_document_type[], reconciliation{status,...}, documents_total, rows[], truncated }`. الصف: `{ document_type, document_number, document_date, party_name, tax_group_code, treatment, tax_rate, taxable_base, zero_rated_amount, exempt_amount, tax_amount, net_amount }` (سطر لكل بند مستند، المردودات بالسالب). `reconciliation.status`: `reconciled | differences | accounts_not_mapped`. المصدر نفسه `GET /accounting/tax-ledger/output` (لم يتغير).
- ملخص الإقرار: `{ form, from, to, computed{boxes[], net_payable, complete, warnings[]}, due_date_estimate, official_filing:false, notice, return_id, return_status }`. إقرار داخلي وليس تقديماً رسمياً. المصدر نفسه `GET /accounting/tax-returns/preview`.

## 4. شاشة تقارير الذمم (الزبائن)
مسارات موحدة: `GET /sales/report-hub` (قائمة التقارير المسموحة للمستخدم)، `GET /sales/report-hub/:slug` (JSON)، `GET /sales/report-hub/:slug/export` (ملف). صلاحية المسار `report.print` وصلاحية كل تقرير `sal.*` ونطاق الفروع مطبقان من تعريف التقرير. معاملات غير معروفة: 400 `INVALID_FILTER`.
استجابة JSON: `{ slug, code, doc{ title, filters[], columns[{key,label,type}], rows[], totals, note }, branchId, params }`.

| البطاقة | slug | المرشحات | الصلاحية |
|---|---|---|---|
| أرصدة الزبائن | `customer-balances` | customer_id, currency_code, branch_id | sal.statement.view |
| أعمار الديون | `aging` | customer_id, currency_code, branch_id (بتاريخ اليوم؛ لتاريخ آخر `GET /sales/reports/aging?as_of=`) | sal.aging.view |
| الفواتير المفتوحة | `open-invoices` | customer_id, currency_code, min_days_overdue, date_from, date_to, branch_id | sal.invoice.view |
| سندات القبض | `receipt-vouchers` | customer_id, status, payment_method, date_from, date_to, branch_id | sal.receipt_voucher.view |
| دليل الزبائن | `customer-cards` | status, name | sal.customer.view |
| محفظة الشيكات | `cheque-portfolio` | status, source(sales_receipt\|pos), currency_code, date_from, date_to (تاريخ الاستحقاق), branch_id | sal.receipt_voucher.view |
| الزبائن الراكدون | `dormant-customers` | min_days | sal.report.view |
| كشف حساب زبون | موجود: `GET /sales/customers/:id/statement` و`/statement/export?format=csv\|xlsx` | | sal.statement.view |

الأعمدة الأساسية: أرصدة الزبائن (customer_no, customer_name, currency_code, invoiced, paid, credited, written_off, open_invoices, unapplied_credit, net_balance, last_invoice_date, last_receipt_date). الصافي = الفواتير المفتوحة - السندات والإشعارات غير المطبقة. المجاميع تجمع صفوف العملات كما هي، فرشّح بـ `currency_code` عند تعدد العملات.
نفس التقارير تظهر في كتالوج التقارير (`GET /reports/catalog`) بالأكواد `sal.rv_customer_balances`, `sal.rv_receivables_aging`, `sal.rv_open_invoices`, `sal.rv_receipt_vouchers`, `sal.rv_customer_cards`, `sal.rv_cheque_portfolio`, `sal.rv_dormant_customers` وتُنفَّذ أيضاً عبر `POST /reports/output/report/:code`.
التقارير الخمسة الجديدة في المحاسبة والضريبة تظهر في الكتالوج بنوع `endpoint` (للاكتشاف فقط، `runnable=false`).

## 5. إعدادات ترقيم المستندات
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/document-numbering/settings?year=` | doc.numbering.view |
| GET | `/document-numbering/settings/:docType?year=` | doc.numbering.view |
| GET | `/document-numbering/settings/:docType/history` | doc.numbering.view |
| PUT | `/document-numbering/settings/:docType` | doc.numbering.manage |

عنصر القائمة: `{ doc_type, label_ar, label_en, prefix, digits, reset_frequency(yearly|never), year, last_number, used, next_number, next_preview, wired, counter_sources[], legacy_not_yearly, updated_at }`.
- أنواع المستندات (17): `inv_in` IN سند إدخال، `inv_out` OUT سند إخراج، `inv_transfer` TR تحويل بين مستودعات، `inv_count` SC جرد، `sal_quote` QT عرض سعر، `sal_order` SO طلب بيع، `sal_contract` CT عقد، `sal_invoice` INV فاتورة، `sal_receipt` RC سند قبض، `sal_credit_note` CN إشعار دائن، `sal_delivery_note` DN، `sal_payment` PV، `pur_request` PR، `pur_order` PO، `pur_receipt` GRN، `pur_invoice` PINV، `acc_journal` JE.
- "آخر رقم في سنة 2026" = `last_number` مع `year`؛ `used=false` تعني "لم يُستخدم أي رقم في سنة 2026 بعد" و`next_preview` مثل `IN-2026-000005`.
- حقل "الرقم التالي" = `next_number`، حقل "عدد الخانات" = `digits` (3 إلى 10)، حقل "البادئة" = `prefix` (1 إلى 6 أحرف إنجليزية كبيرة أو أرقام، يحوّلها الخادم إلى كبيرة).
- الحفظ: `PUT` بجسم يحتوي فقط ما تغيّر `{ "prefix"?, "digits"?, "next_number"? }` ويعيد العنصر المحدّث.
- أخطاء الحفظ: 422 `NEXT_NUMBER_BELOW_USED` (يحمل `last_used` و`minimum`: لا يمكن النزول عن رقم مستخدم)، 422 `DIGITS_TOO_SMALL`، 422 `NUMBER_TOO_LARGE_FOR_DIGITS`، 409 `PREFIX_TAKEN`، 422 `NOTHING_TO_CHANGE`، 404 `DOC_TYPE_NOT_FOUND`، 400 للتحقق من الشكل.
- نص الشاشة "يُحجز الرقم عند اعتماد المستند لا أثناء كونه مسودة": هذا سلوك المستندات عند ربطها بالمولّد، وليس شرطاً يفرضه هذا الـ API.

### ما هو فعّال الآن وما هو مؤجل (مهم للواجهة)
- فعّال الآن: عرض آخر رقم حقيقي (يقرأ عدادات المبيعات والمخازن الحالية)، وتعيين **الرقم التالي** يرفع عدادات فواتير/إشعارات/عروض/طلبات/عقود/سندات قبض المبيعات وسندات الإدخال والإخراج فعلياً.
- مؤجل: **البادئة وعدد الخانات** تطبَّق على المستندات الصادرة عبر `DocumentNumberingService.next` فقط. وحدات المبيعات والمخازن والمشتريات ما زالت تبني أرقامها بنفسها، لذلك `wired=false` لكل الأنواع حالياً. اعرض للمستخدم بجانب البادئة والخانات تنبيهاً "يسري بعد ربط الوحدة" عندما `wired=false`، ولا تعرض `next_preview` على أنه مضمون الشكل إلا عندما `wired=true`.

## 6. رموز الأخطاء الجديدة
`PERIOD_REQUIRED, ACCOUNT_REQUIRED, FISCAL_YEAR_NOT_CONFIGURED, REPORT_NOT_FOUND, INVALID_FORMAT, INVALID_FILTER, NEXT_NUMBER_BELOW_USED, DIGITS_TOO_SMALL, NUMBER_TOO_LARGE_FOR_DIGITS, PREFIX_TAKEN, NOTHING_TO_CHANGE, DOC_TYPE_NOT_FOUND, NUMBER_OVERFLOW` (الأخير يظهر عند إصدار مستند عبر المولّد). أخطاء الصلاحية والنطاق القياسية: 403 `PERMISSION_DENIED` و`SCOPE_OUT_OF_BOUNDS`.
صلاحيات جديدة: `doc.numbering.view` (OWNER, GENERAL_MANAGER, CFO, ACCOUNTANT, HQ_ACCOUNTANT, AUDITOR) و`doc.numbering.manage` (OWNER, GENERAL_MANAGER, CFO). مسارات التصدير العامة تحتاج `report.print` الموجودة أصلاً.

## 7. مؤجل / حدود معروفة
- كشف حساب زبون لم يُعد بناؤه (موجود)؛ PDF/Word له عبر `POST /reports/output/document`.
- أعمار الديون في مركز التقارير بتاريخ اليوم (حسب توقيت قاعدة البيانات).
- ربط الوحدات بمولّد الترقيم (انظر القسم 5).
- التقارير الجديدة لا تدعم التشغيل غير المتزامن (async)؛ حدود التصدير: دفتر اليومية 10000 قيد، كشف الحساب 10000 سطر، ضريبة المبيعات 20000 مستند.
