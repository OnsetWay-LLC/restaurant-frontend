# عقد الفرونت - P2 (تصليحات المحاسبة / الضرايب / التوصيل / المبيعات / المشتريات / المخزون)

التاريخ: 2026-11-11. Base: `/api/v1`. كل التغييرات تضيفية (additive) إلا اللي مكتوب BREAKING. يلزم تشغيل migration `20261111110000` و seed `102`.

## تغييرات سلوك لازم الفرونت يعرفها

| الشي | النوع | التفصيل |
|---|---|---|
| مبلغ أكبر من `999999999999.9999` | BREAKING (كان 500 أو يقبل) | يرجع `422 {code:"AMOUNT_OUT_OF_RANGE", message, max}`. ينطبق على قيود اليومية (لكل سطر، ومجموع القيد <= 99,999,999,999,999.9999)، سندات القبض/الصرف النقدي، تكلفة/خردة/متحصلات الأصول الثابتة، سندات قبض/صرف المبيعات. الفرونت: حط `max` على حقول المبلغ، واعرض رسالة الخطأ. أي رقم أكبر من 1e14 بيرجع نفس الكود (بدل 500). |
| تاريخ استلام البضاعة بالمستقبل | BREAKING | `POST/PATCH /purchasing/goods-receipts` و `actions/post` بيرجعوا `422 RECEIPT_DATE_IN_FUTURE {receipt_date, today}`. الإعداد الجديد `allow_future_receipt_date` (boolean، افتراضي false) في `GET/PATCH /purchasing/settings`. |
| ترحيل مسودة استلام تاريخها بالمستقبل | BREAKING | نفس الكود فوق عند `post`. |
| صرف مخزون محجوز (سند صرف `direction=out`) | BREAKING | `POST /inventory/vouchers/:id/actions/post` (وموافقة آخر مستوى) بترجع `409 INSUFFICIENT_AVAILABLE_STOCK {line_no, available_qty, requested_qty, reserved_qty, on_hand_qty}` إذا الصرف بينزّل الرصيد تحت المحجوز. المستخدم اللي معه صلاحية `inv.reservation.override` (OWNER, GENERAL_MANAGER, INVENTORY_MANAGER) بيتجاوز. |
| تأكيد اقتراح مرتجع لاستلام معكوس | BREAKING | `422 RETURN_SUGGESTION_RECEIPT_NOT_POSTED`. وعند عكس استلام، اقتراحاته المسودة بتصير `dismissed` تلقائيا. |
| فاتورة مورد: سعر سطر البضاعة | تضيفي | إذا بعتّ `unit_price` لسطر فيه `receipt_line_id` بيُعتمد (كان يتجاهل). الفرق بيطلع في `price_variance` وبيتفحص بالـ tolerance (ممكن `409 INVOICE_BLOCKED` أو override). إذا ما بعتّ `unit_price` = سعر الاستلام مثل قبل. الفاتورة بعملة أجنبية: سعر سطر البضاعة بعملة الدفتر. |
| `PATCH /purchasing/invoices/:id` | تضيفي | `lines` صارت اختيارية: تعديل الهيدر (`notes`, `declared_total`, `due_date`...) بدون إعادة إرسال السطور. تغيير `currency_code/exchange_rate` لسا بدو `lines`. |
| `409 INVOICE_BLOCKED` | تضيفي | حقل جديد `declared_total_diff` (الفرق بين الإجمالي المصرّح والمحسوب) حتى لو `match_results` فاضية. |
| رصيد الفاتورة المعكوسة | تصحيح | `balance = "0.0000"` للفاتورة `status=reversed`. |

## Endpoints جديدة

### عكس مرتجع مورد (مرحّل)
`POST /purchasing/returns/:id/actions/reverse` - صلاحية `pur.return.post` - body `{ "reason": "نص 3-500 حرف" }`
- يعمل: يرجّع المخزون، يعكس قيد ضريبة المدخلات، يحرر `qty_returned` على سطور الاستلام، يشيل الأرصدة الدائنة المطبقة على الفواتير (`credited_amount`)، يلغي إشعار الخصم الخاص بالمرتجع، والحالة تصير `reversed`.
- 200: نفس شكل `GET /purchasing/returns/:id` مع `status:"reversed"`.
- أخطاء: `404 RETURN_NOT_FOUND`، `409 RETURN_NOT_POSTED` (مش مرحّل/معكوس مسبقا)، أخطاء المخزون/الفترة المقفلة من القيد.
- حالة جديدة `reversed` في قائمة حالات المرتجعات (فلتر `status=reversed` مقبول). زر "عكس" يظهر فقط للحالة `posted`.

## تقارير: صفوف جديدة

- `GET /accounting/tax-ledger/output`: `document_type` ممكن يكون `dlv_platform_order` (طلب منصة توصيل). `party_name` = اسم المزود، `document_number` = رقم الطلب الخارجي. الضريبة تدخل في الجداول الملخصة والحدود (boxes) والتسوية مع الـ GL. الفرونت: أضف تسمية لهذا النوع في فلتر/جدول "نوع المستند".
- `GET /purchasing/reports/input-tax-ledger`: `document_type` ممكن يكون `debit_note` (إشعار خصم يدوي مرحّل؛ مبالغه بالسالب). مرتجعات المورد تظهر كما قبل.

مثال صف:
```json
{ "document_type": "debit_note", "document_number": "PDN-000005", "document_date": "2026-11-05",
  "tax_group_code": "STD16", "tax_treatment": "standard", "tax_rate": "16.0000",
  "net_amount": "-20.0000", "tax_amount": "-3.2000" }
```

## إقرارات ضريبية: الإقرار الـ superseded
`GET /accounting/tax-returns/:id` (+ `/output`, `/export`, `/diff`) للإقرار بحالة `superseded` بيرجع أرقامه المعتمدة (snapshot) وليس أرقام حيّة. `GET /accounting/tax-returns/:id/diff` بيعرض الفروقات الحقيقية (`changes[]`, `net_payable.delta`). ما في تغيير بالشكل.

## المبيعات: فاتورة من أمر بيع
- المستندات (`/sales/documents`) صارت ترجع `tax_channel` (القناة اللي انحسبت فيها المجاميع). فاتورة `create-invoice` من أمر/إذن تسليم بتورث نفس القناة، فبتحافظ على رسوم الخدمة والضريبة (13.20 بدل 12.00).
- مستندات قديمة (قبل التحديث) `tax_channel = null` وبتتصرف مثل قبل (قناة الإعدادات).
- `PATCH /sales/documents/:id` بـ `lines` بدون `tax_channel` بيحافظ على قناة المستند.

## التوصيل
`POST /delivery/orders/:id/actions/transition {"to":"delivered"}` لطلب COD بيرجع 200 (كان 500) وبينشئ حركة `collected` في نقد السائق. لا تغيير بالشكل.

## الأصول الثابتة
- `POST /accounting/fixed-assets/depreciation-runs` (و `dry_run`) صار يستهلك الأصل بحالة `disposal_pending` حتى الشهر اللي قبل شهر الاستبعاد. بعدها `disposals/:id/actions/approve` بينجح بدون إلغاء الاستبعاد. حالة الأصل تضل `disposal_pending`.

## ملاحظات ما تم (مؤجل)
- طلبات المنصات بعد التسليم ما إلها صف عكسي في دفتر الضريبة (ما في عكس لقيد الإيراد بالنظام حاليا).
- إشعار الخصم اليدوي لسا ما بيأثر على مراجعة مدخلات الإقرار الضريبي (`tax-input-reviews`)، بس بتقرير المشتريات.
- حجز المخزون بيُحترم فقط بسندات الصرف (مش POS ولا التحويلات).
