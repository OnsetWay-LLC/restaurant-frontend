12. التكاليف الإضافية (Landed Cost) — /purchasing/landed-costs (FR-PUR-013)

status ∈ draft|posted|reversed. cost_type ∈ freight|customs|insurance|handling|other. allocation_method ∈ value|qty.

الأشكال

عنصر القائمة:

json
{ "id":"lc1…","landed_cost_number":"LC-000002","status":"posted","cost_type":"freight","description":"شحن من العقبة",
"cost_date":"2026-11-01","allocation_method":"value","amount":"60.0000","branch_id":"d3f0…" }

التفصيل GET /:id (وكل الـ actions) = صف الجدول كامل + receipts + allocations (بدون events مع إنها بتتسجل بالجدول):

json
{
"id":"lc1…","landed_cost_number":"LC-000002","branch_id":"d3f0…","supplier_id":"c0a8…","invoice_id":null,
"counter_account_id":"a77…","cost_type":"freight","description":"شحن من العقبة","cost_date":"2026-11-01","reference":"BL-8812",
"allocation_method":"value","amount":"60.0000","status":"posted","journal_entry_id":"…",
"receipts":[ { "id":"88b1…","grn_number":"GRN-000031","receipt_date":"2026-10-30" } ],
"allocations":[ { "id":"…","receipt_line_id":"…","grn_number":"GRN-000031","line_no":1,"item_id":"91aa…","item_sku":"VEG-001","item_name":"Tomato",
"allocated_amount":"60.0000","to_inventory":"45.0000","to_expense":"15.0000" } ]
}

(الصف الكامل ممكن يحتوي أعمدة إضافية مثل created_at/posted_at/… — SELECT \*.) allocations فاضية للمسودة.

Method/Path الصلاحية Body / Query الرد
GET / pur.landedcost.view status, receipt_id uuid, page, limit (≤200, default 50) {items,total,page,limit}
GET /:id pur.landedcost.view التفصيل
POST / → 201 pur.landedcost.create branch_id ✔ · receipt_ids uuid[] (1+) ✔ · cost_type ✔ · description 3..300 ✔ · cost_date (IsDateString strict) ✔ · reference ≤100 · supplier_id · invoice_id · counter_account_id ✔ · allocation_method ✔ · amount number ≥0.0001 ✔ (بدون ضريبة) التفصيل (draft)
PATCH /:id pur.landedcost.create (مسودة) receipt_ids, cost_type, description, cost_date, reference, counter_account_id, allocation_method, amount — ما بتغيّر branch_id/supplier_id/invoice_id (400) التفصيل
DELETE /:id pur.landedcost.create (مسودة فقط) حذف فعلي مع أحداثه { "deleted": true }
POST /:id/actions/post → 200 pur.landedcost.post بدون body التفصيل (posted + allocations)
POST /:id/actions/reverse → 200 pur.landedcost.post {reason} ✔ 3..500 (من posted) التفصيل (reversed)

أخطاء: 404 LANDED_COST_NOT_FOUND · 409 LANDED_COST_STATE (التعديل/الحذف/الترحيل للمسودة، العكس للمرحّل) · 409 LANDED_COST_NOT_POSTED · 422 RECEIPT_NOT_ELIGIBLE (استلام مش posted أو من فرع ثاني) · 404 RECEIPT_NOT_FOUND · 404 SUPPLIER_NOT_FOUND · 422 ACCOUNT_NOT_FOUND · 422 NOTHING_TO_ALLOCATE.

13. كشوف حساب الموردين الخارجية — /purchasing/statements (FR-PUR-015)

الفرونت بيقرأ PDF/Excel/CSV ويبعت الصفوف؛ الباك بيخزّن ويطابق. status ∈ imported|matched|closed. match_status للسطر ∈ matched|pending_review|unmatched.

الأشكال

عنصر القائمة: صف الكشف + supplier_code, supplier_name, open_lines:

json
{ "id":"st1…","supplier_id":"c0a8…","statement_date":"2026-10-31","period_from":"2026-10-01","period_to":"2026-10-31",
"closing_balance":"1250.0000","book_balance":"1200.0000","status":"imported","notes":null,
"created_at":"2026-11-01T08:00:00.000Z","created_by":"9b2e…","supplier_code":"SUP-000012","supplier_name":"شركة الأفق","open_lines":2 }

التفصيل GET /:id (وكل الـ actions ترجعه):

json
{
"id":"st1…","supplier_id":"c0a8…","statement_date":"2026-10-31","period_from":"2026-10-01","period_to":"2026-10-31",
"closing_balance":"1250.0000","book_balance":"1200.0000","status":"matched","notes":null,"created_at":"…","created_by":"…",
"difference":"50.0000",
"summary":{ "total_lines":10,"matched":8,"pending_review":1,"unmatched":1 },
"matched":[ { "id":"…","statement_id":"st1…","line_no":1,"line_date":"2026-10-05","reference":"INV-7781","description":null,"kind":"invoice",
"amount":"156.6000","match_status":"matched","matched_invoice_id":"f10a…","matched_payment_id":null,
"matched_return_id":null,"matched_debit_note_id":null,"diff_reason":null,"note":null,"matched_by":null } ],
"discrepancies":[ { "…":"نفس شكل السطر، match_status = pending_review | unmatched، diff_reason ممكن يكون نص" } ],
"missing_from_statement":[ { "kind":"invoice","id":"…","reference":"INV-7790","amount":"80.0000","date":"2026-10-20" } ]
}

difference = closing_balance − book_balance (null إذا ما في book_balance). kind ∈ invoice|payment|credit.

Method/Path الصلاحية Body / Query الرد
GET / pur.statement.view supplier_id uuid, status, page, limit (بدون تحقق: بيقصّ إلى 200 وبيرجع 50/1 لو قيمة غلط) {items,total,page,limit}
GET /:id pur.statement.view التفصيل
POST / → 201 pur.statement.manage انظر تحت التفصيل (بعد مطابقة تلقائية)
POST /:id/actions/match → 200 pur.statement.manage بدون body التفصيل (إعادة مطابقة؛ المؤكد يدوياً بيبقى)
PATCH /:id/lines/:lineId pur.statement.manage انظر تحت التفصيل
POST /:id/actions/close → 200 pur.statement.manage بدون body التفصيل (closed)؛ لو مسكّر أصلاً بيرجعه بدون خطأ

Body الاستيراد POST /: supplier_id uuid ✔ · statement_date YYYY-MM-DD ✔ · period_from, period_to (YYYY-MM-DD) · closing_balance number ✔ (4 خانات، ممكن سالب) · notes ≤500 · lines ✔ 1..1000: line_date (YYYY-MM-DD) · reference ≤100 · description ≤300 · kind ✔ (invoice|payment|credit) · amount ✔ number 0.0001..999999999999 (موجب دايماً؛ kind بيحدد الاتجاه). Body مراجعة سطر PATCH: match_status ✔ (matched أو pending_review فقط) · note ≤300 · invoice_id / payment_id / return_id / debit_note_id (uuid، لربط السطر بمستند النظام). أخطاء: 404 SUPPLIER_NOT_FOUND · 404 STATEMENT_NOT_FOUND · 404 STATEMENT_LINE_NOT_FOUND · 422 INVALID_DATE · 422 INVALID_PERIOD (period_to قبل period_from) · 422 INVALID_STATUS (كشف مسكّر ما بيتعدل/ما بيتطابق) · 422 STATEMENT_HAS_OPEN_LINES (الإغلاق بيحتاج كل سطر مفتوح يكون إله note؛ الرد بيحتوي open_lines: number إضافة على code/message).

14. التقارير — /purchasing/reports/\* (كلها pur.report.view)

Query موحد (PurchaseReportQueryDto) — كل تقرير بيستعمل اللي بيناسبه، والباقي بيتجاهله (وبدون خطأ): from,to (YYYY-MM-DD، فترة) · as_of (YYYY-MM-DD، نقطة زمنية) · supplier_id · branch_id · item_id (كلها uuid) · only_late (boolean، بدون تأثير فعلي) · page (≥1) · limit (1..500، default 100). كل التقارير بتتقيّد بنطاق فروع المستخدم. المبالغ كنص 4 خانات.

14.1 GET open-orders — أوامر مفتوحة (لسا بضاعة أو فاتورة)

فلاتر: from,to (على order_date) · as_of (فقط لحساب days_late، مش فلتر على الحالة) · supplier_id · branch_id. صفحات.

json
{
"as_of": null,
"items":[ { "order_id":"5e7c…","po_number":"PO-000123","status":"partially_received","supplier_id":"c0a8…","supplier_name":"شركة الأفق","branch_id":"d3f0…",
"order_date":"2026-10-29","expected_date":"2026-11-02","ordered_value":"150.0000","remaining_qty":"8.0000",
"remaining_value":"60.0000","received_not_invoiced_value":"15.0000","days_late":3 } ],
"total":4,"page":1,"limit":100,
"totals":{ "remaining_value":"…","received_not_invoiced_value":"…","note":"Totals cover the returned page only." }
}

(ordered_value/remaining_value من qty × unit_price بدون ضريبة.)

14.2 GET ap-aging — أعمار الذمم

فلاتر: as_of · supplier_id · branch_id. بدون صفحات.

json
{
"as_of": null,
"suppliers":[ { "supplier_id":"c0a8…","supplier_name":"شركة الأفق","current":"0.0000","d1_30":"106.6000","d31_60":"0.0000","d61_90":"0.0000","d91_plus":"0.0000","total":"106.6000" } ],
"totals":{ "current":"…","d1_30":"…","d31_60":"…","d61_90":"…","d91_plus":"…","total":"…" },
"invoices":[ { "id":"f10a…","invoice_number":"PINV-000019","supplier_invoice_no":"INV-7781","invoice_date":"2026-10-31","due_date":"2026-11-30",
"total":"156.6000","paid_amount":"50.0000","balance":"106.6000","days_past_due":-29 } ],
"note":"Balances use the paid amount as of today (payments made after as_of are not rolled back)."
}

invoices موجود فقط إذا انبعت supplier_id (غير هيك الحقل غايب). days_past_due سالب = لسا ما استحقت.

14.3 GET purchases-by-supplier

فلاتر: from,to,supplier_id,branch_id. بدون صفحات (حتى لو بعتّ page/limit).

json
{ "from":"2026-10-01","to":"2026-10-31",
"items":[ { "supplier_id":"c0a8…","supplier_name":"شركة الأفق","invoice_count":4,"invoiced_net":"540.0000","invoiced_tax":"86.4000","invoiced_total":"626.4000",
"received_value":"560.0000","returned_value":"15.0000","net_received_value":"545.0000" } ],
"totals":{ "invoiced_net":"…","invoiced_tax":"…","invoiced_total":"…","received_value":"…","returned_value":"…","net_received_value":"…" } }
14.4 GET purchases-by-item

فلاتر: from,to,supplier_id,branch_id,item_id. صفحات.

json
{ "from":null,"to":null,
"items":[ { "item_id":"91aa…","item_sku":"VEG-001","item_name":"Tomato","uom_id":"3bd0…","qty_received":"120.0000","qty_returned":"2.0000",
"value":"900.0000","average_price":"7.5000","last_price":"7.6000","last_receipt_date":"2026-10-30" } ],
"total":12,"page":1,"limit":100 }

(مجمّع حسب الصنف+الوحدة؛ مبني على استلامات posted.)

14.5 GET price-variance — فروقات الأسعار (فاتورة مقابل تكلفة الاستلام)

فلاتر: from,to,supplier_id,branch_id,item_id. صفحات. موجب = دفعنا أكثر من تكلفة الاستلام.

json
{ "from":"2026-10-01","to":"2026-10-31",
"items":[ { "item_id":"91aa…","item_sku":"VEG-001","item_name":"Tomato","supplier_id":"c0a8…","supplier_name":"شركة الأفق",
"invoice_lines":"3","qty":"54.0000","average_received_cost":"7.5000","average_invoice_price":"7.7000","variance":"10.8000" } ],
"total":2,"page":1,"limit":100,
"totals":{ "variance":"10.8000","invoice_lines":3 } }

(invoice_lines بالعناصر = نص، وبـ totals = رقم — تفاوت بالكود، §18.)

14.6 GET receipts-not-invoiced

فلاتر: as_of,supplier_id,branch_id,item_id. صفحات.

json
{ "as_of":null,
"items":[ { "receipt_line_id":"…","receipt_id":"88b1…","grn_number":"GRN-000031","supplier_id":"c0a8…","supplier_name":"شركة الأفق",
"receipt_date":"2026-10-30","age_days":2,"item_id":"91aa…","item_sku":"VEG-001","item_name":"Tomato","uom_id":"3bd0…",
"qty_open":"2.0000","unit_cost":"7.5000","value":"15.0000" } ],
"total":5,"page":1,"limit":100,
"by_supplier":[ { "supplier_id":"c0a8…","supplier_name":"شركة الأفق","value":"15.0000","oldest_age_days":2 } ],
"totals":{ "value":"15.0000" } }

(by_supplier وـtotals على كل النتائج مش على الصفحة.)

14.7 GET supplier-performance

فلاتر: from,to,supplier_id,branch_id. بدون صفحات.

json
{ "from":"2026-10-01","to":"2026-10-31",
"items":[ { "supplier_id":"c0a8…","supplier_name":"شركة الأفق","orders":6,"ordered_value":"900.0000",
"receipts_with_expected_date":5,"on_time_pct":"80.00","fill_rate_pct":"96.50","rejected_pct":"1.20" } ] }

(on_time_pct/fill_rate_pct/rejected_pct ممكن null.)

14.8 GET supplier-reconciliation — دفتر الأستاذ مقابل دفتر المشتريات الفرعي

فلاتر: supplier_id,branch_id (ما بيستعمل from/to ولا as_of). بدون صفحات.

json
{ "items":[ { "supplier_id":"c0a8…","supplier_code":"SUP-000012","supplier_name":"شركة الأفق","gl_balance":"121.6000","open_invoices":"106.6000",
"received_not_invoiced":"15.0000","unallocated_payments":"0.0000","unapplied_credits":"0.0000",
"expected_balance":"121.6000","difference":"0.0000","matched":true } ],
"totals":{ "gl_balance":"…","expected_balance":"…","difference":"…" } }

المعادلة: expected = open_invoices + received_not_invoiced − unallocated_payments − unapplied_credits وdifference = gl_balance − expected.

14.9 GET input-tax-ledger — دفتر ضريبة المدخلات (داخلي، مش تقديم رسمي)

فلاتر: from,to,supplier_id,branch_id. صفحات على items.

json
{ "summary":[ { "tax_treatment":"standard","tax_group_code":"VAT16","tax_rate":"16.0000","net_amount":"540.0000","tax_amount":"86.4000" } ],
"totals":{ "net_amount":"540.0000","tax_amount":"86.4000" },
"items":[ { "document_type":"invoice","document_id":"f10a…","document_number":"PINV-000019","document_date":"2026-10-31","posted_at":"2026-10-31 10:00:00+00",
"journal_entry_id":"…","supplier_id":"c0a8…","supplier_name":"شركة الأفق","branch_id":"d3f0…","tax_group_code":"VAT16",
"tax_treatment":"standard","tax_rate":"16.0000","net_amount":"135.0000","tax_amount":"21.6000" } ],
"total":9,"page":1,"limit":100 }

document_type ∈ invoice | supplier_return؛ المرتجع بقيم سالبة. tax_treatment = standard|zero_rated|exempt|unknown (تقريباً — حسب مجموعة الضريبة). posted_at نص من الـ DB (::text) فالصيغة مش ISO (§18).

15. مصفوفة الصلاحيات (مختصر)
    الوحدة الصلاحيات
    الإعدادات pur.settings.view, pur.settings.configure (tenant)
    الموردين وأصنافهم pur.supplier.view, pur.supplier.create (tenant), pur.supplier.update (tenant)
    التقييم والتقارير pur.report.view
    طلبات الشراء pur.request.view, pur.request.create, pur.request.cancel, (pur.request.approve عبر المحرك)
    RFQ pur.rfq.view, pur.rfq.manage
    أوامر الشراء pur.order.view, pur.order.create, pur.order.send, pur.order.revise, pur.order.cancel, pur.order.close, (pur.order.approve عبر المحرك)
    الاستلام pur.receipt.view, pur.receipt.create, pur.receipt.post, pur.receipt.reverse, pur.receipt.qc, pur.receipt.approve_over
    الفواتير pur.invoice.view, pur.invoice.create, pur.invoice.post, pur.invoice.reverse, pur.invoice.override_match, (pur.invoice.approve عبر المحرك)
    المدفوعات pur.payment.create, pur.payment.void (القائمة GET /payments تحت pur.invoice.view)
    المرتجعات pur.return.view, pur.return.create, pur.return.post, pur.return.approve
    الإشعارات الدائنة pur.debitnote.view, pur.debitnote.create, pur.debitnote.post
    التكاليف الإضافية pur.landedcost.view, pur.landedcost.create, pur.landedcost.post
    كشوف الموردين pur.statement.view, pur.statement.manage
16. كتالوج الأخطاء (مع كود HTTP)

400: validation (شكل Nest) · NOTHING_TO_UPDATE. 403: PERMISSION_DENIED · SCOPE_OUT_OF_BOUNDS · BRANCH_SCOPE_REQUIRED · STATION_SCOPE_REQUIRED · SELF_APPROVAL_FORBIDDEN. 404: SUPPLIER_NOT_FOUND* · SUPPLIER_ITEM_NOT_FOUND · SUPPLIER_CONTACT_NOT_FOUND · PURCHASE_REQUEST_NOT_FOUND · REORDER_ALERT_NOT_FOUND · RFQ_NOT_FOUND · RFQ_LINK_INVALID · QUOTE_NOT_FOUND · PURCHASE_ORDER_NOT_FOUND · ORDER_NOT_FOUND · GOODS_RECEIPT_NOT_FOUND · PURCHASE_INVOICE_NOT_FOUND · SUPPLIER_PAYMENT_NOT_FOUND · RETURN_NOT_FOUND · DEBIT_NOTE_NOT_FOUND · LANDED_COST_NOT_FOUND · STATEMENT_NOT_FOUND · STATEMENT_LINE_NOT_FOUND · BRANCH_NOT_FOUND · WAREHOUSE_NOT_FOUND* · RECEIPT_NOT_FOUND. 409: SUPPLIER_ARCHIVED · SUPPLIER_TAX_NO_DUPLICATE · SUPPLIER_ITEM_EXISTS · ALERT_ALREADY_REQUESTED · REORDER_ALERT_RESOLVED · INVALID_REQUEST_STATUS · INVALID_RFQ_STATUS · LINE_ALREADY_DECIDED · INVALID_ORDER_STATUS · ORDER_HAS_RECEIPTS · ORDER_HAS_INVOICES · INVALID_RECEIPT_STATUS · RECEIPT_LINE_INVOICED · RECEIPT_LINE_RETURNED · INVALID_INVOICE_STATUS · INVOICE_BLOCKED · INVOICE_NOT_BLOCKED · INVOICE_HAS_PAYMENTS · INVOICE_HAS_RETURNS · DUPLICATE_SUPPLIER_INVOICE · QTY_EXCEEDS_RECEIVED · INVOICE_NOT_POSTED · OVER_PAYMENT · VOUCHER_VOIDED · VOUCHER_REMAINDER_TOO_LOW · RETURN_STATE · RETURN_NOT_DRAFT · USE_UNLINKED_ENDPOINT · DEBIT_NOTE_STATE · DEBIT_NOTE_CANCELLED · DEBIT_NOTE_OF_RETURN · LANDED_COST_STATE · LANDED_COST_NOT_POSTED · IDEMPOTENCY_IN_PROGRESS · RECEIPT_NOT_POSTED. 422: INVALID_REFERENCE · INVALID_VALIDITY_PERIOD · BLACKLIST_REASON_REQUIRED · SUPPLIER_NOT_ACTIVE · SUPPLIER_BLACKLISTED · SUPPLIER_REQUIRED · SUPPLIER_MISMATCH · SUPPLIER_NOT_INVITED · BRANCH_REQUIRED · WAREHOUSE_REQUIRED · WAREHOUSE_ARCHIVED · WAREHOUSE_NOT_ACTIVE · SYSTEM_WAREHOUSE_LOCKED · INVALID_DATE · INVALID_EXPECTED_DATE · INVALID_PERIOD · INVALID_STATUS · REQUEST_HAS_NO_LINES · REQUEST_LINE_INVALID · NOTHING_TO_CONVERT · CONVERT_QTY_EXCEEDS_OPEN · RFQ_HAS_NO_LINES · RFQ_HAS_NO_SUPPLIERS · RFQ_LINE_NOT_FOUND · DUPLICATE_RFQ_LINE · RFQ_LINK_EXPIRED · QUOTE_EXPIRED · QUOTE_INCOMPLETE · AWARD_LINE_INVALID · NOTHING_TO_AWARD · AWARD_JUSTIFICATION_REQUIRED · ORDER_HAS_NO_LINES · ORDER_PRICE_REQUIRED · INVALID_PRICE · INVALID_QTY · INVALID_QUANTITY · ITEM_NOT_FOUND_OR_INACTIVE · ITEM_NOT_FOUND · INCOMPATIBLE_UOM · BELOW_MIN_ORDER_QTY · TAX_GROUP_REQUIRED · TAX_GROUP_NOT_FOUND · TAX_RATE_MISSING · BRANCH_COUNTRY_UNDEFINED · ORDER_NOT_RECEIVABLE · ORDER_FULLY_RECEIVED · ORDER_LINE_REQUIRED · ORDER_LINE_NOT_FOUND · NOT_AN_ORDER_RECEIPT · PO_REQUIRED · EMPTY_RECEIPT_LINE · RECEIPT_LINE_INCOMPLETE · RECEIPT_HAS_NO_LINES · RECEIPT_LINE_NOT_FOUND · LOCATION_NOT_IN_WAREHOUSE · REJECT_REASON_REQUIRED · REJECT_REASON_INVALID · QC_REQUIRED · QC_TOTAL_CHANGED · OVER_RECEIPT · OVER_RECEIPT_APPROVAL_REQUIRED · INVOICE_HAS_NO_LINES · INVOICE_LINE_INCOMPLETE · RECEIPT_LINE_INVALID · INVALID_EXPENSE_ACCOUNT · ORDER_MISMATCH · BRANCH_MISMATCH · MIXED_BRANCHES · NOTHING_TO_INVOICE · APPROVAL_REQUIRED · APPROVAL_NOT_REQUIRED · DUPLICATE_ALLOCATION · INVOICE_SUPPLIER_MISMATCH · VOUCHER_NOT_ALLOCATABLE · DUPLICATE_RECEIPT_LINE · RETURN_HAS_NO_LINES · RETURN_QTY_EXCEEDS_RECEIVED · NOTHING_TO_RETURN · DEBIT_NOTE_INCOMPLETE · ACCOUNT_NOT_FOUND · RECEIPT_NOT_ELIGIBLE · NOTHING_TO_ALLOCATE · STATEMENT_HAS_OPEN_LINES · IDEMPOTENCY_KEY_INVALID · IDEMPOTENCY_KEY_REUSED. (\* بعض الأكواد بترجع بأكثر من حالة HTTP حسب الـ service: SUPPLIER_NOT_FOUND (404 أو 422 بوحدة الاستلام/المورد)، WAREHOUSE_NOT_FOUND (404 أو 422)، RECEIPT_NOT_FOUND (404 أو 422)، RECEIPT_NOT_POSTED (409 أو 422). اعتمد على code مش على الـ HTTP status.)

17. أجوبة أسئلة الفرونت

1. suppliers-scoring وsuppliers/:id/score — from/to؟

مطلوبين الاثنين (@IsDateString() بدون @IsOptional). بدونهم أو بصيغة غلط → 400 بشكل Nest القياسي (from must be a valid ISO 8601 date string)، ما في default ولا بيجيب كل الفترة.
الصيغة: YYYY-MM-DD (الموصى به؛ ISO كامل بيمر كمان).
الرد: مصفوفة عارية [...] (مش {items}). suppliers/:id/score بيرجع مصفوفة بعنصر واحد (أو []).

2. GET suppliers/:id/contacts و/items؟ كلاهما مصفوفة عارية، بدون {items,total,page,limit}. الأصناف: الفعّالة فقط إلا إذا ?include_inactive=true.

3. أسماء حقول صنف المورد: اسم الصنف = item_name، رمز/كود الوحدة = uom_code. ما في sku ولا uom_symbol بهالرد (supplier_item_code = كود المورد، مش SKU). ملاحظة: بـ POST/PATCH/by-item الرد صف خام بدون item_name/uom_code.

4. PATCH suppliers/:id/items/:id: نعم، null بيمسح: supplier_item_code, agreed_price, tax_group_code, lead_time_days, valid_from, valid_to, notes. ما بيقبل null: min_order_qty, is_preferred, is_active. item_id/uom_id/currency_code ما بيتغيّروا — إرسالهم = 400 (الحقل مش معرّف بالـ DTO + forbidNonWhitelisted).

5. PUT purchasing/settings: جزئي مقبول (بتبعت بس اللي بدك). body فاضي {} = لا تغيير ويرجع الإعدادات الحالية 200. null على أي حقل = خطأ DB (500) لأن الـ DTO بيقبل null بس السيرفس بيكتبه — ما تبعته.

6. approval بـ GET /:id: نعم لـ pur_request وpur_order وpur_invoice (نفس DocumentApprovalState بـ §0.8). مش موجود بـ RFQ, استلام, مرتجع, إشعار دائن, تكلفة إضافية, كشف.

7. goods-receipts/reject-reasons: مصفوفة كائنات {code, name_en, name_ar} (مرتبة بـ name_en، الفعّال فقط). مش نصوص.

8. السبب بالإلغاء/الإغلاق: نعم، reason مطلوب (string، 3..500) بـ: PR cancel · RFQ cancel · PO revise/cancel/close · استلام cancel/reverse · فاتورة cancel/reverse/override-match/reject · دفعة void · مرتجع cancel · إشعار دائن cancel · تكلفة إضافية reverse. استثناءات: approve-over-receipt (5..500)، مرتجع reject/approve يستعملوا note (reject مطلوب 3..500، approve اختياري)، فاتورة approve تستعمل note اختياري. بدون سبب: submit, send, post, match, statements close. تلقيم سبب أقصر من 3 أو أطول من 500 → 400.

9. تناقضات وملاحظات وباغات وجدتها (الكود مقابل التوثيق)

باغات مؤكدة بالكود

PATCH /invoices/:id بيطلب lines دايماً. UpdatePurchaseInvoiceDto.lines ناقصه @IsOptional() (باقي PATCH DTOs فيها). تعديل ملاحظة/تاريخ بدون lines → 400. الحل المقترح: إضافة @IsOptional(). حالياً ابعت الأسطر كاملة.
PUT /settings مع null: IsOptional بيمرّر null، والـ service بيفلتر undefined فقط → محاولة كتابة null على أعمدة NOT NULL → 500.
أي حقل اختياري بـ IsOptional بيقبل null حتى لو الـ DTO ما بيعلنه | null (مثل payment_terms_days, phone, notes بالإنشاء). السلوك مع null غير مضمون → الفرونت: احذف الحقل بدل ما تبعته null. (المسموح فعلياً بـ null موثّق بكل PATCH أعلاه.)
كشوف الموردين GET /statements: page/limit بدون IsInt/Min/Max (فقط @Type(Number)). limit>200 بيتقصّ بصمت (باقي القوائم بترجع 400)، وقيمة غلط بترجع default.

تفاوت بين الوحدات (مش باغ، لكن بيربك) 5. أنواع الأرقام بالطلب: مبلغ الدفعات وqty المرتجع المرتبط = string بـ regex، وكل الباقي JSON number (والمرتجع غير المرتبط qty number!). إرسال number لمبلغ الدفع = 400. 6. أشكال الرد غير المتماثلة: supplier-item (قائمة فيها الأسماء، POST/PATCH/by-item لا) · lookup بدون اتفاقية = body فاضي (مش null/{}) · events: 3 أشكال مختلفة (§0.7) · landed-cost بدون events · price-variance: invoice_lines نص بالعناصر ورقم بالـ totals. 7. حدود limit مختلفة: suppliers 100 · الباقي 200 · التقارير 500. وdefaults: 20/25/50/100. 8. التواريخ: DTOs كثيرة بتتحقق بـ regex فقط (2026-02-31 بيعدي الـ regex). فحص isValidDate بالخدمة موجود بـ PR/PO/RFQ/statements (422 INVALID_DATE)، وما لقيته بالاستلام/الفواتير/المرتجعات/الدفع (تاريخ مستحيل ممكن يوصل للـ DB كخطأ). بالمقابل debit-notes/landed-cost/receipt expiry_date بيستعملوا IsDateString{strict} (400). والـ supplier items valid_from/valid_to وscoring from/to بيقبلوا ISO كامل مش بس YYYY-MM-DD. 9. POST /invoices/:id/actions/approve|reject بدون @RequirePermission: التفويض الوحيد من محرك الموافقات (مش من pur.invoice.approve على الـ guard). أي مستخدم مسجّل بيوصل للـ endpoint والخدمة بترفض إذا مش مخوّل. 10. تعليق الكود يذكر GET /purchasing/reject-reasons والمسار الحقيقي /purchasing/goods-receipts/reject-reasons. 11. ReviewStatementLineDto.match_status بيقبل matched|pending_review فقط (ما بتقدر ترجّع سطر لـ unmatched يدوياً). وnote فاضي/محذوف بيحافظ على القديمة (ما في مسح). 12. CreateSupplierContactDto.name @IsString بدون @IsNotEmpty → اسم فاضي "" مقبول. 13. suppliers/:id/score لمورد مش موجود بيرجع [] مش 404. 14. ap-aging.invoices بيظهر فقط مع supplier_id. open-orders.as_of بيأثر فقط على days_late. supplier-reconciliation بيتجاهل from/to/as_of. 15. input-tax-ledger.items[].posted_at نص DB (::text) مش ISO-8601 — اعرضه بحذر. 16. التقرير open-orders.totals بتغطي الصفحة المرجعة بس (مكتوب بالـ note). 17. Idempotency-Key بس على إنشاء دفعة (POST /payments, POST /invoices/:id/payments)، مش على allocate ولا void.

فروقات عن v1.0 (صححتها هون)

OVER_RECEIPT_APPROVAL_REQUIRED: كان مكتوب 409 → الفعلي 422.
reject-reasons: كان "أكواد" → الفعلي كائنات {code,name_en,name_ar}.
أوامر الشراء: v1.0 ما ذكرت revise (موجودة، pur.order.revise، بترجع الأمر الجديد).
الموردين: DELETE بيرجع {deleted} أو {archived}.
v1.0 ما وثقت from/to الإلزامية لـ scoring ولا شكل lookup الفاضي.

نقاط غير مؤكدة (قلت صراحة)

شكل my_quote بالواجهة العامة لما ما في رد سابق (null أو غايب).
هل orders[] بيجي بكل صف بقائمة الفواتير.
بعض أخطاء السلسلة المحاسبية (قيود اليومية) بتجي من وحدة
