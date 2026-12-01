# عقد الفرونت — إضافة دفتر ضريبة المخرجات (المبيعات) وإكمال جانب المبيعات بالإقرار الضريبي (الإصدار 1.0)

التاريخ: 2026-11-01 — يُكمل `ACC_TaxReturn_Contract_AR.md` ولا يلغي أي شي منه (كل التغييرات إضافية). كل المسارات تحت `/api/v1`، والـ Bearer مطلوب، والصلاحية `acc.trial-balance.view` (`scope: any`) لكل المسارات هنا، ولا صلاحيات جديدة.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق بشكل `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422 لقواعد العمل بشكل `{ code, message }`.
- **المبالغ:** نصوص (string) بأربع خانات عشرية، مثل `"16.0000"`. المرتجعات وإشعارات الدائن والإلغاء **سالبة**.
- **التقرير داخلي** وليس تقديماً رسمياً لدائرة الضريبة.
- **النسب (rates)** تأتي من المستندات نفسها (إعدادات الضريبة عند المالك)، الفرونت لا يفترض 16% أبداً: اعرض ما يرجع.

## 1) دفتر ضريبة المخرجات — `GET /accounting/tax-ledger/output`

الاستعلام: `from`, `to` (إجباريان `YYYY-MM-DD`)، `branch_id?`, `book_branch_id?` (الافتراضي دفتر الفرع الأم)، `format?=json|csv`، `page?`, `page_size?` (الافتراضي 100، الأقصى 500؛ يخص قائمة المستندات فقط).

الاستجابة (JSON):

```json
{
  "book_branch_id": "…", "branch_id": null, "from": "2026-11-01", "to": "2026-11-30",
  "summary": [
    { "tax_treatment": "standard", "tax_group_code": "STD", "tax_rate": "16.0000",
      "taxable_base": "1000.0000", "zero_rated_amount": "0.0000", "exempt_amount": "0.0000",
      "unknown_amount": "0.0000", "tax_amount": "160.0000", "net_amount": "1000.0000",
      "lines": 40, "documents": 31 }
  ],
  "by_rate": [ { "rate": "16.0000", "taxable_base": "1000.0000", "tax_amount": "160.0000" } ],
  "totals": { "taxable_base", "zero_rated_amount", "exempt_amount", "unknown_amount", "tax_amount", "net_amount" },
  "by_document_type": [ { "document_type": "pos_invoice", "documents": 31, "net_amount", "tax_amount" } ],
  "reconciliation": { … },
  "documents": { "items": [ … ], "total": 57, "page": 1, "page_size": 100 }
}
```

- `tax_treatment` (بعد التصنيف): `standard | zero_rated | exempt | unknown`. **zero_rated** يشمل البنود المعفاة بقرار إعفاء فاتورة (بتروح لخانة 7). **unknown** = بند بلا مجموعة ضريبية (لازم تُصلح).
- `taxable_base` للبنود standard فقط؛ `zero_rated_amount` / `exempt_amount` / `unknown_amount` لكل نوع. اعرض الأعمدة الأربعة + `tax_amount`.
- `document_type`: `pos_invoice | pos_refund | sal_invoice | sal_credit_note | sal_void`. فاتورة المبيعات الملغاة تظهر مرتين: الفاتورة بالموجب والإلغاء `sal_void` بالسالب (بتاريخ قيد العكس).
- التاريخ المعتمد هو **تاريخ القيد المحاسبي** (نفس تاريخ دفتر الأستاذ).

### عنصر المستند `documents.items[]` (drill-down)

`document_type, document_id, document_number, document_date, journal_entry_id, branch_id, party_name, net_amount, tax_amount, gl_tax, rounding, lines[]`.
- `gl_tax`: ضريبة المخرجات في قيد المستند بدفتر الأستاذ (null إذا ما لقينا قيد)، و`rounding = gl_tax − tax_amount` (تقريب الفاتورة، فلسات).
- `lines[]`: `tax_group_code, tax_treatment, tax_rate, taxable_base, zero_rated_amount, exempt_amount, unknown_amount, tax_amount, net_amount, exempted_by_decision`.
- للانتقال للمستند: POS من `/pos/...` و SAL من `/sales/invoices/:id` أو `/sales/credit-notes/:id` حسب النوع، ولقيد اليومية `journal_entry_id`.

### كتلة المطابقة `reconciliation`

| الحقل | المعنى |
|---|---|
| `status` | `reconciled` \| `differences` \| `accounts_not_mapped` |
| `ledger_report_tax` | مجموع ضريبة التقرير |
| `gl_output_vat` | رصيد حركة ضريبة المخرجات بدفتر الأستاذ (دائن − مدين، بدون دفعات الدائرة) |
| `difference` | `gl_output_vat − ledger_report_tax` |
| `documents_rounding` | جزء الفرق من تقريب الفواتير (طبيعي) |
| `other_gl_movements` | جزء الفرق من قيود على حساب الضريبة لا تخص أي مستند هنا (قيود يدوية…) — يحتاج تفسير المحاسب |
| `documents_without_gl` | مستندات بلا قيد |
| `gl_by_source[]` | `{source_module, entry_type, amount}` لمعرفة مصدر `other_gl_movements` |
| `gl_net_sales`, `ledger_report_net` | للعلم فقط |

اعرض شارة خضراء عند `reconciled` وصفراء عند `differences` مع جدول `gl_by_source`، وتنبيه عند `accounts_not_mapped`.

### التصدير

`format=csv` يرجع ملف `text/csv; charset=utf-8` مع BOM (يفتح بالعربي في Excel)، الترويسات `Content-Disposition` (اسم الملف) و`X-Export-Rows`. الأعمدة: `section, document_type, document_number, document_date, party, tax_group_code, tax_treatment, tax_rate, taxable_base, zero_rated_amount, exempt_amount, unknown_amount, tax_amount, gl_tax, rounding, note`، والأقسام `SUMMARY`, `SUMMARY_TOTAL`, `DOCUMENT`, `RECONCILIATION`. الـ CSV غير مقسّم لصفحات. لتحميله بالفرونت استخدم fetch مع الـ Bearer ثم Blob (لا يصلح رابط مباشر بدون ترويسة).

## 2) الإقرار الضريبي JO_GST — التغييرات (إضافية)

`GET tax-returns/preview` و`GET tax-returns/:id` و`PUT tax-returns/draft` نفس الأشكال السابقة، مع:

1. **خانات المبيعات حسب النسبة** `6.16 / 6.10 / 6.4 / 6.x` تُحسب تلقائياً من المستندات: `source: "documents"` (بدل `ledger`/`needs_input`). كل خانة فيها حقل جديد اختياري `rates: [{rate, value, tax}]` بالنسب الفعلية خلفها (الخانة `6.x` قد تحوي أكثر من نسبة، مثلاً 2% و5%) — اعرضها تحت الخانة.
2. **الخانة 7** (مبيعات بنسبة صفر + المعفاة بقرار) و**الخانة 10** (معفاة) تُعبّأ تلقائياً `source: "documents"`. الخانات **8** (صادرات) و**9** و**11** تبقى يدوية `needs_input`.
3. **التعديل اليدوي ممكن:** إدخال أي من `6.16/6.10/6.4/6.x` يحوّل التوزيع كله ليدوي (كما قبل)، وإدخال `7` أو `10` يستبدل تلك الخانة فقط. تُرسل كالعادة بـ `manual_inputs`.
4. حقل جديد اختياري `computed.output_ledger`:
   `{ documents, by_rate[{rate,value,tax}], zero_rated, exempt, unknown{value,tax,lines}, tax_on_non_taxable, report_tax, gl_output_vat, difference, documents_rounding, other_gl_movements, reconciliation_status }` (يُحفظ في اللقطة عند الاعتماد؛ الإقرارات المعتمدة سابقاً لا تحتويه).
5. تحذيرات جديدة (`computed.warnings[].code`):

| الكود | المعنى | يمنع الاعتماد؟ |
|---|---|---|
| `SALES_BY_RATE_FROM_LEDGER` | التوزيع من دفتر المخرجات (علامة معلوماتية) | لا |
| `OUTPUT_VAT_RECONCILIATION` | مطابقة دفتر المخرجات مع الأستاذ (تفاصيل) | لا |
| `OUTPUT_TAX_LEDGER_DIFFERS_FROM_GL` | فرق غير التقريب مع الأستاذ | لا (راجع القيود) |
| `SALES_RATE_NOT_CONFIGURED` | نسبة ليست من النسب المعتمدة عند المالك بنهاية الفترة | لا |
| `SALES_OTHER_RATES_IN_COLUMN_X` | نسب غير 16/10/4 في عمود "أخرى" | لا |
| `ZERO_RATED_MAY_INCLUDE_EXPORTS` | الخانة 7 قد تحوي صادرات، افصلها يدوياً بـ 7 و8 | لا |
| `SALES_LINES_WITHOUT_TAX_GROUP` | بنود بلا مجموعة ضريبية خارج الخانات | **نعم** (`complete=false`) |
| `SALES_TAX_ON_NON_TAXABLE_LINES` | ضريبة على بنود معفاة/صفرية | لا |
| `OUTPUT_LEDGER_EMPTY` | الأستاذ فيه مبيعات لكن لا مستندات؛ التوزيع مستنتج | لا |

## 3) تصدير الإقرار — `GET /accounting/tax-returns/:id/export?format=csv`

CSV (UTF-8 + BOM) بالأعمدة `section, key, label, value, value_source, tax, tax_source, note` وأقسام: `HEADER` (النموذج، الفترة، الحالة، `complete`، `net_payable`، الهاش، رقم التقديم)، `BOX` (كل خانة ومصدر أرقامها)، `BOX_RATE` (نسب خانات المبيعات)، `OUTPUT_LEDGER` (إجماليات الدفتر الداعمة والمطابقة)، `WARNING`. المسودة تُحسب لحظة التصدير، والمعتمدة تُصدَّر من لقطتها. أخطاء: 404 `TAX_RETURN_NOT_FOUND`، 400 لـ `format` غير `csv` أو معرف غير صالح.

## 4) ملاحظات للفرونت

- شاشة جديدة "دفتر ضريبة المخرجات": فلاتر الفترة والفرع والدفتر، جدول الملخص، كتلة المطابقة، قائمة المستندات مع توسيع البنود، وزر تصدير CSV.
- بالإقرار: اعرض مصدر الخانة (`documents` = من المستندات) وزر "تعديل يدوي"، وقائمة `rates` تحت خانات المبيعات.
- التحقق من أرقام الخانات 7–11 و19 مع بوابة الدائرة قبل التقديم (ملاحظة سابقة لم تتغير).
