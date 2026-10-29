# كونتراكت الفرونت الكامل — موديول المشتريات والموردين (PUR) — v1.0

**التاريخ:** 2026-10-28 · **يحلّ مكان** `PUR_Contract_AR.md` (لم يُرسل للفرونت، هذا هو المرجع الوحيد).
**Base:** `/purchasing/...` · كل المبالغ والكميات **نصوص** بـ 4 خانات عشرية · القوائم `{items,total,page,limit}` · الأخطاء `{code,message,...}` · التواريخ `YYYY-MM-DD`.
**قبل الاستخدام (للباك):** `knex migrate:latest` (`20261027100000_create_pur_core` + `20261028130000_pur_invoice_credits` + **`20261028170000_pur_srs_completion`**) ثم `knex seed:run` (آخرها **`046_purchasing_srs_permissions`**).
**إعداد جديد في `.env`:** `FRONTEND_RFQ_BASE_URL` = رابط صفحة ردّ المورد في الفرونت (بدون `/` بالنهاية)، الرابط المرسل بالإيميل = `<FRONTEND_RFQ_BASE_URL>/<token>`. بدونه الإيميل بيفشل (`email_status='failed'`) والـRFQ بينرسل عادي.

---

## 0-أ) أنواع القيم في الطلبات (جُرّبت فعلياً — مهم)

- **مبالغ الدفع** (`/purchasing/payments`, `/invoices/:id/payments`, `allocate`): نصوص `"10.0000"` (أرقام JSON ترجع 400).
- **المرتجع غير المرتبط، إشعار الخصم اليدوي، التكلفة الإضافية، أصناف المورد، الإعدادات، طلب/تحويل الشراء، الاستلام**: **أرقام JSON** (`qty:1, unit_cost:3, amount:10`). المخرجات دائماً نصوص بـ 4 خانات.
- الأحداث المحاسبية الآلية الجديدة بالـAPI: كل مستند مرحّل بيرجّع `journal_entry_id` (حيثما انطبق).
- تعامل الفرونت مع الحسابات: **كل فرع إله دفتر وحسابات نقدية خاصة فيه**؛ حساب الصندوق/البنك بالدفع لازم يكون من دفتر نفس فرع الفاتورة (`422 INVALID_CASH_ACCOUNT`).
- تحويل طلب لأمر وإنشاء أمر لمستودع **أب** (بدون فرع) بياخد فرع المقر الرئيسي تلقائياً.
- الاستلام لصنف بتتبع دفعات: `batch_no` + `expiry_date` + `location_id` (أو رف افتراضي) إلزامية قبل الترحيل (`BATCH_INFO_REQUIRED`, `LOCATION_REQUIRED`).
- اعتماد المستند الذي أنشأه المستخدم نفسه ممنوع بمحرك الموافقات (`403 SELF_APPROVAL_FORBIDDEN`) إلا إذا الإعداد المحاسبي `allow_self_approval` شغّال (المرتجع غير المرتبط يتبعه).

## 0) قرارات حاكمة (من الفريق)

1. **ما في قيد فرق سعر** (`price variance`): السعر بيندخل مرة وحدة (الأمر ← الاستلام)، وبند الفاتورة المرتبط باستلام بياخد سعر الاستلام.
2. **كل سطر شراء بحمل `tax_group_code`** (المعفى والصفري = مجموعة معفاة). الاستثناء الوحيد: سطر أمر شراء **مسودة** بدون سعر (من طلب شراء) — يقبل بدون مجموعة لحد الإرسال للاعتماد، وبعدها `422 TAX_GROUP_REQUIRED`.
3. **تجاوز المورد لحدّ الاستحقاق (ENTITLEMENT_EXCEEDED): غير مطبّق** (قرار).
4. **المستندات المرحّلة ما بتنحذف** (BR-PUR-09): الإلغاء/العكس فقط.

---

## 1) جدول مطابقة أسماء الـSRS ↔ النظام الحالي

| في الـSRS                         | في النظام (استعمل هاد)                                                                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pur.statement.reconcile`         | `pur.statement.view` (عرض) + `pur.statement.manage` (رفع/مطابقة/إغلاق)                                                                                                                              |
| `pur_supplier_item`               | `pur_supplier_items` ← `/purchasing/suppliers/:supplierId/items`                                                                                                                                    |
| `grn` / `grn_id`                  | استلام `goods-receipts` / `receipt_id`                                                                                                                                                              |
| `pur_po_approval_policy`          | محرك الموافقات الموحّد `/approvals/policies` (نوع `pur_order`)                                                                                                                                      |
| إشعار الخصم (Debit Note)          | `/purchasing/debit-notes`                                                                                                                                                                           |
| `PO-…-R1` (أمر معدّل)             | `POST /purchasing/purchase-orders/:id/actions/revise` ← رقم `<PO>-R1`                                                                                                                               |
| `not_awarded` (RFQ)               | `award_status` على سطر عرض السعر: `pending / awarded / not_awarded`                                                                                                                                 |
| `rejected_qty` + سبب              | `qty_rejected` + `reject_reason_code` (جدول أكواد: `GET goods-receipts/reject-reasons`)                                                                                                             |
| `hold_until_inspection`           | `qc_status` على الاستلام (`not_required / pending / passed / failed`) + إعداد `qc_required`                                                                                                         |
| `PUR_PO_NUMBER…`                  | الترقيم المتسلسل بلا فجوات (جُرّب فعلياً): `PR-000001` `RFQ-000001` `PO-000001` (والتعديل `PO-000001-R1`) `GRN-000001` `PINV-000001` `PRT-000001` `PDN-000001` `PLC-000001` · سند الصرف `PV-000001` |
| `pending_review`                  | `match_status` لبند كشف المورد                                                                                                                                                                      |
| فرق الأسعار / `PRICE_VARIANCE`    | **ملغى** (القرار 0.1)                                                                                                                                                                               |
| `ENTITLEMENT_EXCEEDED`            | **غير مطبّق** (القرار 0.3)                                                                                                                                                                          |
| ملاحظة الأرقام: صفحة الدفع `PAY…` | سند صرف مالي `acc.cash-voucher` (مخصّص على فواتير)                                                                                                                                                  |

---

## 2) الحالات

| المستند                | الحالات                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| طلب شراء               | draft → pending_approval → approved → **partially_converted** → converted · cancelled                                                               |
| RFQ                    | draft → sent → quoted → **partially_awarded** → awarded · cancelled                                                                                 |
| أمر شراء               | draft → pending_approval → approved → sent → partially_received → received → invoiced · closed · cancelled · **superseded** (استُبدل بتعديل)        |
| استلام                 | draft → posted → reversed · cancelled                                                                                                               |
| فحص الجودة `qc_status` | not_required · pending · passed · failed                                                                                                            |
| فاتورة                 | draft / blocked → pending_approval → posted → reversed · cancelled (+ `payment_status`: unpaid/partially_paid/paid/overdue)                         |
| مرتجع                  | draft → (pending_approval → approved) → posted · cancelled. المرتجع **المرتبط باستلام** `draft→posted`؛ **غير المرتبط** بيمرّ بالاعتماد حسب الإعداد |
| إشعار خصم              | draft → posted → cancelled (نوع `return` بيتولّد مرحّل تلقائياً)                                                                                    |
| تكلفة إضافية           | draft → posted → reversed                                                                                                                           |
| كشف مورد خارجي         | imported → matched → closed                                                                                                                         |

`match_status` للفاتورة: not_checked, matched, within_tolerance, blocked, overridden, no_order.
حالة إيميل المورّد بالـRFQ: not_sent, sent, failed, viewed, responded.

---

## 3) الموافقات والأحداث والإشعارات

- موافقات: أنواع `pur_request`, `pur_order`, `pur_invoice` بالشاشة الموحّدة `/approvals/policies|inbox` والتوقيع `POST /approvals/documents/{type}/{id}/approve|reject`. (عتبات المبالغ المتعددة المستويات لكل فرع = سياسات الموافقات.)
- المرتجع غير المرتبط: بيعتمد بـ `POST /returns/:id/actions/approve|reject` بصلاحية `pur.return.approve` (مش بمحرك الموافقات).
- أحداث كل مستند (`events[]` بالتفاصيل): أنواع جديدة `debit_note`, `landed_cost`.
- إشعارات (NTF): `pur.approval_needed`، `pur.document_status`، `pur.invoice_blocked` (نفس الجمل القديمة) — `params.document_type` صار يشمل `debit_note | landed_cost`.

---

## 4) الإعدادات — `GET /purchasing/settings` · `PUT /purchasing/settings` (`pur.settings.view/configure`)

| الحقل                                                           | النوع/الافتراضي | المعنى                                                            |
| --------------------------------------------------------------- | --------------- | ----------------------------------------------------------------- |
| price_tolerance_pct / qty_tolerance_pct                         | %               | تسامح مطابقة الفاتورة                                             |
| **tolerance_amount**                                            | مبلغ، 0         | تسامح بالمبلغ المطلق (يقبل لو الفرق ≤ المبلغ **أو** ≤ النسبة)     |
| over_receipt_pct                                                | %               | تسامح الاستلام الزائد                                             |
| **over_receipt_requires_approval**                              | bool، true      | تجاوز التسامح بيحتاج اعتماد (وإلا بيرفض `OVER_RECEIPT`)           |
| **unlinked_return_requires_approval**                           | bool، true      | مرتجع بدون استلام مرجعي بيحتاج اعتماد                             |
| **award_justification_threshold**                               | مبلغ            | ترسية أعلى من العرض الأرخص بأكتر من هالمبلغ تحتاج `justification` |
| **rfq_link_valid_days**                                         | 14              | صلاحية رابط ردّ المورد                                            |
| **qc_required**                                                 | bool، false     | كل استلام جديد بيطلع `qc_status='pending'` ولازم فحص قبل الترحيل  |
| block_unmatched_invoice, require_po, default_payment_terms_days |                 | كما كانت                                                          |

---

## 5) الموردون (FR-PUR-001/002/003)

### الملف والعقود — `/purchasing/suppliers` (كما كان: `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`)

المورد **المحظور (`blacklisted`)** ممنوع عليه RFQ وPO: `422 SUPPLIER_BLACKLISTED`؛ تغيير حالته بصلاحية `pur.supplier.update` فقط.

### جهات الاتصال

`GET/POST /purchasing/suppliers/:supplierId/contacts` · `DELETE …/contacts/:id`
POST: `{name, job_title?, phone?, email?, is_primary?}` (إيميل الـRFQ بيُؤخذ من المورد ثم الجهة الأساسية).

### أصناف المورد والأسعار المتفق عليها (BR-PUR-01)

- `GET /purchasing/suppliers/:supplierId/items` · `POST` · `PATCH …/items/:id` · `DELETE …/items/:id`
- POST: `{item_id, uom_id, supplier_item_code?, agreed_price?, currency_code?, tax_group_code?, min_order_qty?, lead_time_days?, is_preferred?, valid_from?, valid_to?, notes?}` — الصنف+الوحدة فريد للمورد (`409 SUPPLIER_ITEM_EXISTS`).
- `GET /purchasing/supplier-items/lookup?supplier_id&item_id&uom_id&qty?&date?` → `{supplier_item_id, agreed_price, tax_group_code, min_order_qty, lead_time_days, below_min_order_qty}` (للتعبئة التلقائية بنموذج الأمر).
- `GET /purchasing/supplier-items/by-item/:itemId` → الموردون المتاحون لصنف (المفضّل أول).
- **أثر على أمر الشراء:** سطر بدون `unit_price`/`tax_group_code` بيتعبّى من السعر المتفق عليه. تعديل السعر يدوياً مسموح. بالإرسال للاعتماد: كمية أقل من الحد الأدنى = `422 BELOW_MIN_ORDER_QTY`.

### تقييم أداء المورد (BR-PUR-15)

- `GET /purchasing/suppliers-scoring?from&to` (كل الموردين) · `GET /purchasing/suppliers/:supplierId/score?from&to` — `pur.report.view`.
- الاستجابة لكل مورد: `{supplier_id, supplier_name, receipts, on_time_pct, reject_pct, price_adherence_pct, return_pct, score, grade}`؛ الأوزان: التزام بالموعد 40 · الجودة 30 · التزام بالسعر 20 · المرتجعات 10 (المحور الناقص بياخذ وزنه للباقي)؛ `grade`: A ≥ 90 · B ≥ 75 · C ≥ 60 · D.
- يُحسب **عند الطلب** من بيانات الاستلام (ما في لقطة دورية مخزّنة — انظر §15).

---

## 6) طلبات الشراء (FR-PUR-016 / BR-PUR-12) — `/purchasing/purchase-requests`

`GET /` · `GET /:id` · `POST /` · `PATCH /:id` · `POST /:id/actions/submit|cancel` · `POST /from-reorder-alert/:alertId` (كما كان).
**تحويل (جزئي/كامل):** `POST /:id/actions/convert`

```json
{
  "supplier_id": "uuid",
  "warehouse_id?": "uuid",
  "expected_date?": "YYYY-MM-DD",
  "payment_terms_days?": 30,
  "notes?": "",
  "lines?": [{ "request_line_id": "uuid", "qty": 5 }]
}
```

- بدون `lines`: بيتحوّل كل المتبقي. معها: فقط هالكميات (تحويل جزئي لمورد؛ والباقي لمورد آخر لاحقاً).
- كل سطر طلب فيه `qty_converted`؛ حالة الطلب `partially_converted` لحد ما يتحول كله → `converted`.
- أخطاء: `NOTHING_TO_CONVERT`, `CONVERT_QTY_EXCEEDS_OPEN`, `REQUEST_LINE_INVALID`. الإلغاء مسموح من `partially_converted` (المتبقي فقط).

## 7) طلب عروض الأسعار (FR-PUR-004/005 / BR-PUR-10) — `/purchasing/rfqs`

الأساسي كما كان (`GET /`, `GET /:id`, `GET /:id/comparison`, `POST /`, `PATCH /:id`, `POST /:id/quotes`, `POST /:id/award`, `POST /:id/actions/cancel`).

### الإرسال بالإيميل مع رابط ردّ (004)

- `POST /:id/actions/send` → يرسل الـRFQ **وبيبعت إيميل لكل مورد مدعو** برابط شخصي منتهي الصلاحية (`rfq_link_valid_days`)؛ فشل الإيميل ما بفشّل الإرسال، بس `email_status='failed'`.
- كل مورد بـ `suppliers[]` صار فيه: `email_to, email_status, sent_at, viewed_at, responded_at`.
- `POST /:id/suppliers/:supplierId/actions/resend` (إعادة إرسال + رابط جديد، والرابط القديم بيبطل).

### صفحة المورد العامة (بدون تسجيل دخول — التوكن هو الصلاحية)

- `GET /public/rfq-responses/:token` → `{restaurant_name, rfq_number, deadline, notes, open, supplier_name, lines[{rfq_line_id,line_no,item_name,item_sku,qty,uom_symbol,notes}], my_quote|null}` (أول فتح بيعلّم `viewed`).
- `POST /public/rfq-responses/:token` body: `{valid_until?, payment_terms_days?, notes?, lines:[{rfq_line_id, unit_price, tax_group_code, lead_time_days?}]}` → `{ok:true}`؛ الرد المتكرر بيستبدل العرض السابق. أخطاء: `404 RFQ_LINK_INVALID`، `422 RFQ_LINK_EXPIRED`، و`422 INVALID_RFQ_STATUS/INVALID_STATUS` إذا الـRFQ مو مفتوح. (الفرونت يبني هالصفحة على `FRONTEND_RFQ_BASE_URL`.)

### الترسية

- **كاملة:** `POST /:id/award` `{quote_id}` → أمر شراء مسودة (وبتنعلّم كل بنود العرض `awarded` وعروض المنافسين `not_awarded`).
- **لكل بند (BR-PUR-10):** `POST /:id/award-lines`

```json
{
  "awards": [{ "rfq_line_id": "uuid", "quote_id": "uuid" }],
  "not_awarded?": [{ "rfq_line_id": "uuid", "note": "سبب" }],
  "justification?": "إلزامي لو العرض الفائز أغلى من الأرخص بأكتر من award_justification_threshold"
}
```

→ بيعمل **أمر شراء مسودة لكل مورد فائز**، وبيقفل عروض المنافسين لنفس البند (`not_awarded`)، والـRFQ يصير `partially_awarded` أو `awarded`. البند المرسّى ما بينرسّى مرة ثانية (`LINE_ALREADY_DECIDED`). أخطاء: `AWARD_LINE_INVALID`, `AWARD_JUSTIFICATION_REQUIRED`, `NOTHING_TO_AWARD`, `QUOTE_EXPIRED`.

- `comparison` بيرجّع حالة الترسية لكل بند.

## 8) أوامر الشراء (FR-PUR-006/007 / BR-PUR-02/03/11) — `/purchasing/purchase-orders`

كما كان: `GET /`, `GET /:id`, `GET /:id/progress`, `POST /`, `PATCH /:id`, `POST /:id/actions/submit|send|cancel|close`.
**جديد:**

- بنود الأمر: `unit_price?` و`tax_group_code?` **اختياريين** (بيتعبّوا من السعر المتفق عليه، BR-PUR-01).
- حقول الأمر الجديدة: `revision_no, revision_of_id, superseded_by_id, revision_reason`.
- **تعديل بعد الاعتماد/الإرسال (BR-PUR-02):** `POST /:id/actions/revise` `{reason}` (`pur.order.revise`) — مسموح من `approved|sent` فقط وبدون استلام/فاتورة (`ORDER_HAS_RECEIPTS / ORDER_HAS_INVOICES`). بينشئ **أمر جديد مسودة** رقمه `<الأصل>-R1` (`-R2`…) بنفس البنود (بيعدّله الفرونت بـ `PATCH` ويقدّمه للاعتماد من جديد)، والقديم بيصير `superseded`. استجابته: الأمر الجديد.

## 9) الاستلام وفحص الجودة (FR-PUR-008/009 / BR-PUR-04/05) — `/purchasing/goods-receipts`

كما كان + جديد:

- بند الاستلام: `reject_reason_code` **إلزامي لما `qty_rejected>0`** (`REJECT_REASON_REQUIRED`, `REJECT_REASON_INVALID`).
- `GET /reject-reasons` → أكواد الرفض: `damaged, expired, wrong_item, quality, temperature, packaging, other`.
- **المرفوض ما بيدخل المخزون ولا بينقيّد** (BR-PUR-05) — ما في "مرتجع مقترح" تلقائي لأن البضاعة ما اتسجّلت أصلاً؛ بيظهر بتقرير أداء المورد.
- حقول الاستلام: `qc_status, inspected_by, inspected_at, qc_notes, over_receipt_approved_by/at, over_receipt_reason`.
- **فحص:** `POST /:id/actions/inspect` (`pur.receipt.qc`) `{lines?:[{line_id,qty_received,qty_rejected,reject_reason_code?,reject_reason?}], notes?}` — يعدّل مقبول/مرفوض لكل بند (الإجمالي لازم يبقى نفسه: `QC_TOTAL_CHANGED`) ويضع `qc_status`.
- لو `qc_required`: الترحيل قبل الفحص = `409 QC_REQUIRED`. تعديل البنود بيعيد الفحص والاعتماد من الصفر.
- **استلام زائد (BR-PUR-04):** فوق `over_receipt_pct`: إن `over_receipt_requires_approval` → `409 OVER_RECEIPT_APPROVAL_REQUIRED` لحد `POST /:id/actions/approve-over-receipt` `{reason}` (`pur.receipt.approve_over`)؛ وإلا `422 OVER_RECEIPT`.

## 10) فواتير الموردين (FR-PUR-010/011 / BR-PUR-06) — `/purchasing/invoices`

كما كان + جديد:

- **فاتورة لعدة أوامر:** بنود الفاتورة بتنربط باستلامات لأوامر مختلفة (نفس المورد/الفرع)؛ `order_id` القديم يظل (الأول)، والتفاصيل بـ `orders:[{order_id,po_number}]` بالعرض. `require_po` بيتحقق لكل البنود.
- **`declared_total`** (إجمالي الفاتورة الورقية، اختياري): المطابقة بتحسب `declared_total_diff`؛ فرق خارج التسامح (`tolerance_amount` أو `price_tolerance_pct`) = `blocked` (بنفس مسار `override-match`).
- تسامح السعر صار يقبل بالمبلغ المطلق كمان.
- الترحيل بلا مطابقة ناجحة ممنوع (`INVOICE_BLOCKED`) إلا بـ `override-match` `{reason}` (`pur.invoice.override_match`).

## 11) المرتجعات وإشعارات الخصم (FR-PUR-012 / BR-PUR-07) — `/purchasing/returns`, `/purchasing/debit-notes`

### مرتجع مرتبط باستلام (كما كان)

`POST /`, `POST /from-receipt/:receiptId`, `PATCH /:id`, `POST /:id/actions/post|cancel`. الترحيل: إخراج مخزون (مدين المورد/دائن المخزون) + عكس ضريبة المدخلات للجزء المفوتر + **إشعار خصم تلقائي (kind=return)** + تخفيض الذمة/الرصيد.

### مرتجع بدون استلام مرجعي (عيب مكتشف لاحقاً)

- `POST /unlinked` `{supplier_id, warehouse_id, invoice_id?, return_date, reason, reason_code?, notes?, lines:[{item_id,uom_id,qty,unit_cost,tax_group_code,batch_no?,reason?}]}` · `PATCH /:id/unlinked` (draft فقط).
- الدورة: `draft → submit → (pending_approval → approve|reject) → posted`. إذا `unlinked_return_requires_approval=false` بيروح approved مباشرة. `POST /:id/actions/submit` · `/approve {note?}` · `/reject {note}` (`pur.return.approve`) · `/post` · `/cancel`.
- `return_type`: `linked | unlinked`. استعمال `PATCH /:id` العادي على غير المرتبط = `422 USE_UNLINKED_ENDPOINT`.
- الدفعة (batch) المنصرفة حسب `batch_no` إذا انذكر؛ والقيد: مدين المورد / دائن المخزون (+ فرق التكلفة على حساب تسوية المخزون) / دائن ضريبة المدخلات.

### إشعارات الخصم — `/purchasing/debit-notes` (`pur.debitnote.view/create/post`)

`GET /` (فلاتر: supplier_id, status, kind, from, to) · `GET /:id` · `POST /` · `PATCH /:id` (draft) · `POST /:id/actions/post` · `POST /:id/actions/cancel` `{reason}`.

- **يدوي (`kind=manual`)**: `{supplier_id, branch_id, invoice_id?, note_date, reason, subtotal, tax_group_code, counter_account_id}` ← الترحيل: مدين حساب المورد / دائن `counter_account_id` + دائن ضريبة المدخلات؛ الرصيد بيتخصّص على الفاتورة المذكورة أو بيبقى رصيد دائن غير مخصّص. الإلغاء لمرحّل = عكس القيد وحذف التخصيصات.
- **`kind=return`**: ينشأ ويُرحَّل تلقائياً مع ترحيل المرتجع؛ ما بينلغى (`DEBIT_NOTE_OF_RETURN`).
- أخطاء: `DEBIT_NOTE_STATE`, `DEBIT_NOTE_INCOMPLETE`, `INVOICE_SUPPLIER_MISMATCH`.

## 12) التكاليف الإضافية Landed Cost (FR-PUR-013 / BR-PUR-08) — `/purchasing/landed-costs` (`pur.landedcost.view/create/post`)

`GET /` (status, receipt_id) · `GET /:id` (فيه `allocations[]` لكل سطر استلام) · `POST /` · `PATCH /:id` (draft) · `DELETE /:id` (draft فقط) · `POST /:id/actions/post` · `POST /:id/actions/reverse` `{reason}`.

```json
POST { "branch_id":"uuid", "receipt_ids":["uuid"], "cost_type":"freight|customs|insurance|handling|other",
  "description":"", "cost_date":"YYYY-MM-DD", "reference?":"", "supplier_id?":"uuid", "invoice_id?":"uuid",
  "counter_account_id":"uuid", "allocation_method":"value|qty", "amount":120.5 }
```

- الاستلامات لازم **مرحّلة** ومن نفس الفرع. التوزيع موزون حسب القيمة أو الكمية (الباقي من التقريب على أكبر بند).
- الترحيل: مدين المخزون (حصة المتبقي بالمخزون) + مدين تكلفة المبيعات (حصة المستهلك) / دائن `counter_account_id` (الحساب اللي سُجّلت عليه فاتورة الشحن — **بدون ضريبة وبدون ذمة** لتجنّب القيد المزدوج) ← بيرفع `moving_avg_cost` للصنف وتكلفة الدفعة. `reverse` بيعكس كل شي.
- **تقريب معلن:** الحصة المتبقية = min(المستلم, الرصيد الحالي)/المستلم.

## 13) الدفع (FR-PUR-014) — كما كان + Idempotency

`POST /purchasing/payments` · `POST /purchasing/invoices/:id/payments` · `POST /purchasing/invoices/:id/allocate` · `POST /purchasing/payments/:voucherId/void` · `GET /purchasing/payments`.

- **جديد:** الـ header **`Idempotency-Key`** (8–100 حرف، يولّده الفرونت UUID) على `POST payments` و`POST invoices/:id/payments`. نفس المفتاح+نفس الجسم = نفس الاستجابة المخزنة بدون دفع مكرر؛ نفس المفتاح بجسم مختلف = `409 IDEMPOTENCY_KEY_REUSED`؛ طلب شغال = `409 IDEMPOTENCY_IN_PROGRESS`؛ مفتاح قصير/طويل = `400 IDEMPOTENCY_KEY_INVALID`. بدون الـheader يشتغل عادي.
- أكواد كما كانت: `OVER_PAYMENT, INVOICE_NOT_POSTED, INVOICE_SUPPLIER_MISMATCH, DUPLICATE_ALLOCATION, MIXED_BRANCHES, VOUCHER_NOT_ALLOCATABLE, VOUCHER_REMAINDER_TOO_LOW`.

## 14) كشف حساب المورد ومطابقته (FR-PUR-015 / BR-PUR-14)

- **الكشف المُولَّد من النظام** (افتتاحي + حركات + ختامي): `GET /accounting/parties/supplier/:supplierId/statement` (موجود بالمحاسبة) — بيرجّع كشف فارغ برسالة بدل خطأ عند عدم وجود حركة.
- **الكشف الخارجي (رفع ومطابقة)** — `/purchasing/statements` (`pur.statement.view/manage`):
  - `POST /` `{supplier_id, statement_date, period_from?, period_to?, closing_balance, notes?, lines:[{line_date?, reference?, description?, kind:'invoice'|'payment'|'credit', amount>0}]}`. **الفرونت بيقرأ ملف PDF/Excel/CSV ويرسل الصفوف JSON** (الباك ما بحلّل الملفات). المطابقة بتشتغل تلقائياً.
  - `GET /` (supplier_id, status, page, limit) · `GET /:id` → `{…header, book_balance, difference, summary{total_lines,matched,pending_review,unmatched}, matched[], discrepancies[], missing_from_statement[]}`.
  - منطق المطابقة: مرجع+مبلغ مطابقين = `matched`؛ مرجع مطابق ومبلغ مختلف = `pending_review` (`diff_reason`: "Amount differs…")؛ بدون مرجع: مستند وحيد بنفس المبلغ والتاريخ (±3 أيام) = `pending_review` للتأكيد؛ غير موجود بالنظام = `pending_review` ("not recorded in the system"). المراجع: رقم فاتورة المورد/رقمنا · رقم سند الصرف · رقم إشعار الخصم/المرتجع.
  - `POST /:id/actions/match` (إعادة المطابقة؛ البنود المؤكدة يدوياً بتنحفظ) · `PATCH /:id/lines/:lineId` `{match_status:'matched'|'pending_review', note?, invoice_id?, payment_id?, return_id?, debit_note_id?}` (قرار يدوي + ملاحظة) · `POST /:id/actions/close` (كل بند مفتوح لازم إله ملاحظة، وإلا `422 STATEMENT_HAS_OPEN_LINES`).
  - `book_balance` = الفواتير المرحّلة − الدفعات − إشعارات الخصم حتى تاريخ الكشف (**من مستندات المشتريات فقط، بدون أرصدة افتتاحية/قيود يدوية**).

## 15) التقارير — `GET /purchasing/reports/...` (`pur.report.view`)

`open-orders` · `ap-aging` · `purchases-by-supplier` · `purchases-by-item` · `receipts-not-invoiced` · `supplier-performance` · `supplier-reconciliation` · `input-tax-ledger` (+ `price-variance` موجود لكن لا قيد له بعد القرار 0.1). فلاتر: from, to, as_of, supplier_id, branch_id, item_id, page, limit.

---

## 16) الصلاحيات

**قديمة:** `pur.request.view/create/approve/cancel` · `pur.rfq.view/manage` · `pur.order.view/create/approve/send/cancel/close` · `pur.receipt.view/create/post/reverse` · `pur.invoice.view/create/approve/post/reverse/override_match` · `pur.payment.create/void` · `pur.return.view/create/post` · `pur.report.view` · `pur.settings.view/configure` · `pur.supplier.*`.
**جديدة (seed 046):** `pur.order.revise` · `pur.receipt.qc` · `pur.receipt.approve_over` · `pur.return.approve` · `pur.debitnote.view/create/post` · `pur.landedcost.view/create/post` · `pur.statement.view/manage`.
توزيع الأدوار الافتراضي: المالك الكل · المدير العام/المدقق: العرض + اعتماد المرتجع/الاستلام الزائد · مسؤول المشتريات: تعديل الأوامر وكشوف الموردين · أمين المستودع: فحص الجودة · المحاسب/المدير المالي: إشعارات الخصم والتكاليف الإضافية والكشوف.

## 17) كتالوج الأخطاء الجديدة

`BELOW_MIN_ORDER_QTY, SUPPLIER_ITEM_EXISTS, SUPPLIER_ITEM_NOT_FOUND, QC_REQUIRED, QC_TOTAL_CHANGED, OVER_RECEIPT_APPROVAL_REQUIRED, OVER_RECEIPT, REJECT_REASON_REQUIRED, REJECT_REASON_INVALID, RECEIPT_NOT_POSTED, USE_UNLINKED_ENDPOINT, RETURN_STATE, APPROVAL_REQUIRED, APPROVAL_NOT_REQUIRED, DEBIT_NOTE_STATE, DEBIT_NOTE_OF_RETURN, DEBIT_NOTE_INCOMPLETE, DEBIT_NOTE_NOT_FOUND, LANDED_COST_STATE, LANDED_COST_NOT_FOUND, LANDED_COST_NOT_POSTED, AWARD_LINE_INVALID, AWARD_JUSTIFICATION_REQUIRED, LINE_ALREADY_DECIDED, NOTHING_TO_AWARD, RFQ_LINK_INVALID, RFQ_LINK_EXPIRED, CONVERT_QTY_EXCEEDS_OPEN, NOTHING_TO_CONVERT, REQUEST_LINE_INVALID, ORDER_HAS_RECEIPTS, ORDER_HAS_INVOICES, STATEMENT_NOT_FOUND, STATEMENT_LINE_NOT_FOUND, STATEMENT_HAS_OPEN_LINES, IDEMPOTENCY_KEY_INVALID, IDEMPOTENCY_KEY_REUSED, IDEMPOTENCY_IN_PROGRESS`.

---

## 18) ما هو مؤجّل أو مختلف — إفصاح كامل

| البند                                    | الحالة                                                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **BR-PUR-13 مستندات بعملة أجنبية**       | ⏸ **مؤجّل**. الأمر/الفاتورة بتخزّن `currency_code` فقط والترحيل بعملة الفرع؛ التحويل بسعر الصرف عند الترحيل غير مطبّق بعد. |
| ENTITLEMENT_EXCEEDED (حد استحقاق المورد) | ⛔ غير مطبّق بقرار الفريق                                                                                                  |
| قيد فرق السعر                            | ⛔ ملغى بقرار الفريق                                                                                                       |
| BR-PUR-15 تقييم دوري تلقائي              | 🟡 الحساب عند الطلب (`from/to`) — لا جدولة ولا لقطة مخزّنة                                                                 |
| BR-PUR-08 توزيع بالوزن                   | 🟡 القيمة والكمية فقط (لا وزن للأصناف)                                                                                     |
| Landed cost — حصة المستهلك               | 🟡 تقريب: min(مستلم, رصيد حالي)/مستلم                                                                                      |
| رفع كشف المورد PDF/Excel                 | 🟡 الباك يستقبل صفوف JSON؛ تحليل الملف بالفرونت                                                                            |
| `book_balance` للكشف                     | 🟡 من مستندات المشتريات فقط (بدون أرصدة افتتاحية)                                                                          |
| الاستلام المرفوض                         | بدون "مرتجع مقترح" (البضاعة ما دخلت المخزون أصلاً)                                                                         |
| الاختبار                                 | typecheck نظيف + اختبارات Jest للمنطق الصرف؛ **اختبار API الشامل على جهاز المطوّرة**                                       |

## 19) ترتيب العمل المقترح للفرونت

1. الإعدادات (§4) + أصناف المورد/الاتصال (§5) 2. الطلب/RFQ/الأمر (§6–8) مع صفحة المورد العامة 3. الاستلام + الفحص (§9) 4. الفاتورة + الدفع (§10, §13) 5. المرتجعات/الخصم/Landed (§11–12) 6. كشف المورد والتقارير (§14–15).
