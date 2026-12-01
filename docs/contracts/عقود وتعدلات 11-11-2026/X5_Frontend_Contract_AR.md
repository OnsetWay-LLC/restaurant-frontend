# عقد الواجهة X5 - ضريبة خاصة وطباعة الإيصالات 72 مم

## التغييرات الكاسرة (BREAKING)
لا يوجد. كل التغييرات إضافية.

## 1) طباعة موحدة (إضافي)
كل المسارات GET وتتطلب التوكن. معاملات الاستعلام: `paper=72mm|a4` (الافتراضي 72mm)، `lang=ar|en`، `format=html|pdf|json`، `autoprint=true`، `preview=true` (بدون تسجيل نسخة)، `download=true`.

| المسار تحت /receipts | الصلاحية |
|---|---|
| pos/invoices/:id | pos.invoice.view |
| pos/refunds/:id | pos.invoice.view |
| sales/invoices/:id | sal.invoice.view |
| sales/credit-notes/:id | sal.credit_note.view |
| sales/receipt-vouchers/:id | sal.receipt_voucher.view |
| purchasing/requests/:id | pur.request.view |
| purchasing/orders/:id | pur.order.view |
| purchasing/goods-receipts/:id | pur.receipt.view |
| purchasing/invoices/:id | pur.invoice.view |
| purchasing/returns/:id | pur.return.view |
| settings (GET) | rcp.settings.view |
| settings (PUT) | rcp.settings.manage |

- الرؤوس: `X-Receipt-Engine`، `X-Receipt-Paper`، `X-Receipt-Copy`.
- إعادة الطباعة (النسخة رقم 1 فأكثر) في POS تتطلب `pos.invoice.reprint` وتظهر علامة "نسخة" على الإيصال.
- `format=json` يعيد النموذج: header, info[], lines[] (name, quantity, unit_price, line_total, discount, special{quantity,per_unit,amount}), totals[] (key,label,value,kind), payments[], qr, footer, copy_no.
- مفاتيح totals بالترتيب: items_qty، discount، net، service_charge، special_tax، taxable، sales_tax، rounding، grand_total.
- الأرقام المطبوعة تساوي المخزنة (snapshot / tax_calculation_log) لأقرب 3 منازل. سطر التقريب هو الباقي فقط.
- إعدادات الطباعة: default_paper, show_qr, show_cashier, show_printed_at, show_tax_number, show_branch_name, thanks_text_ar, thanks_text_en, footer_note.
- المشتريات: بدون ضريبة خاصة ولا خدمة. الطلب بلا أسعار.

## 2) حقول جديدة في الاستجابات (إضافي)
- حساب الضريبة: `totals.special_tax`، `totals.taxable_amount`، في كل سطر `special_tax_group_code`، `special_tax_amount`، `taxable_amount`، وفي breakdown نوع جديد `special_tax`.
- pos_invoices: `special_tax`. المرتجعات: `special_tax_amount` للترويسة والسطر.
- فواتير المبيعات: `special_tax_amount` و `line_special_tax_amount` و `special_tax_group_code`. إشعارات الدائن: `special_tax_amount` و `line_special_tax_amount`.
- `tax_amount` في ترويسة المبيعات ما زال شاملاً (ضريبة المبيعات + الخاصة).

## 3) قواعد الحساب
الخاضع = الصافي بعد الخصم + الضريبة الخاصة (+ الخدمة إن كانت خاضعة). الضريبة = الخاضع × النسبة. الخاصة: لكل وحدة (specific) أو نسبة (ad_valorem). تُحتسب في المبيعات فقط.
مثال: 60 صافي + 44 خاصة = 104 خاضع، 16% = 16.640، المطلوب 120.640.

## 4) رموز الأخطاء
SPECIAL_TAX_EXCEEDS_PRICE (422)، TAX_CONFIG_MISSING مع special_tax_rate (422)، RECEIPT_SETTINGS_EMPTY، POS_INVOICE_NOT_FOUND، POS_REFUND_NOT_FOUND، SAL_INVOICE_NOT_FOUND، SAL_CREDIT_NOTE_NOT_FOUND، SAL_VOUCHER_NOT_FOUND (404)، PERMISSION_DENIED (403).

## 5) مؤجل
إشعار المدين للمشتريات، تذييل الصفحة X3 على الإيصالات، تقريب 3 منازل للدينار (سؤال مفتوح)، عرض الضريبة الخاصة منفصلة في دفتر الضريبة والإقرار الضريبي.
