# عقد الفرونت — موديول المبيعات الآجلة للشركات SAL (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/sales` (الكنترولرز والـ DTOs الفعلية) و`NOTES.md`. كل المسارات تحت `/api/v1/sales/...`، والـ Bearer مطلوب، والصلاحيات `scope: any` مع تقييد بيانات المستند بفرع المستخدم. لا توجد مسارات عامة.

العلاقة مع CRM: CRM = أفراد (`crm_customers`)، SAL = شركات (`sal_customers`) مع ربط اختياري `linked_crm_customer_id`. "الحساب الآجل" (house account) = `house_account_enabled` على عميل SAL المربوط.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، 422 لقواعد العمل، 409 لتعارض الحالة، 403 `PERMISSION_DENIED | SCOPE_OUT_OF_BOUNDS | ENTITLEMENT_EXCEEDED`، بشكل `{ code, message }` (+ تفاصيل أحياناً).
- **المبالغ في الطلب = أرقام (number)** بحد أقصى 4 خانات عشرية (ليست نصوصاً كما بـ CRM)، مثل `"allocated_amount": 125.5`. **المبالغ في الاستجابة نصوص** بأربع خانات.
- **القوائم:** تُرجع `{ items, total, page, limit }` + ترويستي `X-Total-Count` و`X-Page-Count`. `page` ≥1، `limit` من 1 إلى 200 (الافتراضي 25).
- **`Idempotency-Key`** (8–100 حرف) **إجبارية** (400 `IDEMPOTENCY_KEY_INVALID` إذا غابت) على: `invoices/:id/actions/post`، `receipt-vouchers/:id/post`، `payment-vouchers/:id/post`، `credit-notes/:id/post`، `credit-notes/:id/apply`، `payment-allocations` (POST) و`payment-allocations/auto-match`، `documents/:id/create-invoice`، `contracts/:id/actions/generate-invoice`، `customers/:id/credit-holds/override`. نفس المفتاح بنفس المحتوى = نفس النتيجة؛ بمحتوى مختلف `IDEMPOTENCY_KEY_REUSED`؛ ما زال قيد التنفيذ `IDEMPOTENCY_IN_PROGRESS`. الطلب الفاشل يحرّر مفتاحه ويمكن إعادته.
- **`client_generated_id`** (8–100) حقل اختياري بإنشاء الفاتورة/السند/إشعار الدائن لمنع تكرار الإنشاء من الأجهزة.
- **الترقيم التسلسلي بلا فجوات:** `PREFIX-YYYY-000001` (`INV` فواتير، `CN` إشعارات دائن، `QT` عروض أسعار، `SO` أوامر، `DN` إشعارات تسليم، `CUS` عملاء، `SC` عقود؛ للعملاء والعقود بدون سنة).
- **العملة:** مستند العميل لازم يكون بعملة الفرع (`SAL_CURRENCY_MISMATCH`)؛ العملة الافتراضية للعميل `default_currency_code` (3 أحرف) وتُقفل لاحقاً (`SAL_CURRENCY_LOCKED`).
- **الإلغاء والعكس (void):** يحتاج `approved_by` = مستخدم **مختلف** عنده صلاحية `*.void_approve` المناسبة، والمنفّذ لازم عنده `acc.journal-entry.void` (المحاسبة). ينشئ سند عكس.
- **ضريبة:** تُحسب فقط عبر محرك الضريبة (القناة من الإعدادات `tax_channel`، ويمكن تجاوزها بالمستند). الفاتورة المرحّلة لا تُعدّل أبداً.

## 1) عملاء الشركات — `sales/customers`

| الطريقة | المسار                                                                 | الصلاحية                   | ملاحظة                         |
| ------- | ---------------------------------------------------------------------- | -------------------------- | ------------------------------ |
| GET     | `/sales/customers?q&status&customer_type&sales_rep_user_id&page&limit` | `sal.customer.view`        |                                |
| POST    | `/sales/customers`                                                     | `sal.customer.create`      |                                |
| GET     | `/sales/customers/:id`                                                 | `sal.customer.view`        |                                |
| PATCH   | `/sales/customers/:id`                                                 | `sal.customer.update`      |                                |
| GET     | `/sales/customers/:id/contacts`                                        | `sal.customer.view`        |                                |
| POST    | `/sales/customers/:id/contacts`                                        | `sal.customer.update`      |                                |
| PATCH   | `/sales/customers/:id/contacts/:contactId`                             | `sal.customer.update`      |                                |
| DELETE  | `/sales/customers/:id/contacts/:contactId`                             | `sal.customer.update`      | 204                            |
| GET     | `/sales/customers/:id/credit-status`                                   | `sal.customer.view`        | الحد، المستحق، التعرض، المتاح  |
| PATCH   | `/sales/customers/:id/credit-limit`                                    | `sal.credit_limit.manage`  |                                |
| GET     | `/sales/customers/:id/credit-holds`                                    | `sal.customer.view`        | الاستثناءات (override) الفعالة |
| POST    | `/sales/customers/:id/credit-holds/override`                           | `sal.credit_hold.override` | **Idempotency-Key**            |

**إنشاء عميل:** `customer_type` (`individual|company`)، `legal_name_ar` (1–200) إجبارية؛ `tax_registration_no` (≤40، **إجباري وفريد للشركة** `SAL_TAX_NUMBER_REQUIRED|DUPLICATE`)؛ اختياري: `legal_name_en, billing_address{}, shipping_address{}, payment_terms_days (0–365), default_currency_code, credit_limit (يحتاج sal.credit_limit.manage), credit_warning_threshold_pct (1–100), sales_rep_user_id, collector_user_id, linked_crm_customer_id, house_account_enabled, tax_exemption_id, contacts[≤20]`.
**تعديل:** نفس الحقول ما عدا `customer_type` و`credit_limit`، + `status` (`active|inactive|on_hold|blacklisted`)؛ `blacklist_reason` (≤500) إجباري عند `blacklisted` (`SAL_BLACKLIST_REASON_REQUIRED`)؛ `linked_crm_customer_id: null` يفصل الربط؛ `house_account_enabled` يتطلب ربط CRM (`SAL_HOUSE_ACCOUNT_NEEDS_CRM_LINK`, `SAL_CRM_ALREADY_LINKED`).
**جهة اتصال:** `full_name` (1–150) إجباري؛ `role, phone (≤30), email, is_primary`. الحذف لجهة مستعملة → `SAL_CONTACT_IN_USE`.
**حد الائتمان:** `{ credit_limit ≥0, credit_warning_threshold_pct? }`. حد واحد للعميل عبر كل الفروع. التعرض = مستحق SAL + فواتير بانتظار الموافقة/معتمدة + رصيد الآجل بالـ POS للعميل المربوط (بعملة العميل فقط).
**استثناء الائتمان:** `{ reason (10–500), max_amount? }` صالح لـ `override_valid_hours` ساعة (الإعدادات).
**حالات العميل:** `blacklisted | on_hold | inactive` تمنع البيع الآجل (`SAL_CUSTOMER_BLACKLISTED|ON_HOLD|INACTIVE`)؛ **السندات (قبض) تُقبل دائماً** حتى للقائمة السوداء/الإيقاف.

## 2) الفواتير — `sales/invoices`

الحالات: `draft → (pending_approval) → approved → posted`؛ `cancelled` (قبل الترحيل)؛ `reversed` (عكس بعد الترحيل). `collection_status`: `not_due | due_soon | overdue | in_collection | written_off | paid`. هذه الحقول (`paid_amount`, `credited_amount`, `collection_status`) تُحسب من الخادم فقط.

| الطريقة | المسار                                                                                | الصلاحية                | ملاحظة                                                                                                                                                          |
| ------- | ------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| GET     | `/sales/invoices?customer_id&branch_id&status&collection_status&from&to&q&page&limit` | `sal.invoice.view`      |                                                                                                                                                                 |
| POST    | `/sales/invoices`                                                                     | `sal.invoice.create`    | مسودة                                                                                                                                                           |
| GET     | `/sales/invoices/overdue?collector_id&customer_id&branch_id`                          | `sal.collection.manage` | المتأخرة                                                                                                                                                        |
| GET     | `/sales/invoices/:id`                                                                 | `sal.invoice.view`      |                                                                                                                                                                 |
| PATCH   | `/sales/invoices/:id`                                                                 | `sal.invoice.create`    | مسودة فقط (`SAL_INVOICE_NOT_EDITABLE`)                                                                                                                          |
| POST    | `/sales/invoices/:id/actions/submit`                                                  | `sal.invoice.create`    | إرسال للموافقة                                                                                                                                                  |
| POST    | `/sales/invoices/:id/actions/approve`                                                 | `sal.invoice.approve`   |                                                                                                                                                                 |
| POST    | `/sales/invoices/:id/actions/post`                                                    | `sal.invoice.post`      | **Idempotency-Key**؛ فحص الائتمان + قيد                                                                                                                         |
| POST    | `/sales/invoices/:id/actions/cancel`                                                  | `sal.invoice.cancel`    |                                                                                                                                                                 |
| POST    | `/sales/invoices/:id/actions/void`                                                    | `sal.invoice.void`      | `{ reason (5–500), approved_by (uuid) }`                                                                                                                        |
| POST    | `/sales/invoices/:id/actions/write-off`                                               | `sal.invoice.write_off` | `{ reason }` (**≥20 حرف** `SAL_WRITE_OFF_REASON_SHORT`، ≤500)                                                                                                   |
| GET     | `/sales/invoices/:id/collection-activities`                                           | `sal.collection.manage` |                                                                                                                                                                 |
| POST    | `/sales/invoices/:id/collection-activities`                                           | `sal.collection.manage` | `{ activity_type: call\|visit\|promise_to_pay, promised_pay_date?, note? ≤1000 }` — `promise_to_pay` يتطلب التاريخ ولا يكون بالماضي (`SAL_PROMISE_DATE_REQUIRED | PAST`) |

**إنشاء فاتورة:** `customer_id`, `branch_id`, `lines[1..500]` إجبارية؛ اختياري: `currency_code, invoice_date (YYYY-MM-DD), due_date_override_days (0–365), tax_channel (dine_in|takeaway|delivery|drive_thru|kiosk|qr_order), revenue_key (sales_food_dine_in|sales_food_takeaway|sales_food_delivery|sales_beverage_dine_in|sales_beverage_takeaway_delivery), tax_exemption_id, po_reference (≤100), notes (≤1000), credit_override_reason (10–500؛ لمن عنده sal.credit_hold.override), client_generated_id`.
**سطر (`DocLineDto`):** `qty` (>0) إجباري، و**إما** `item_id` **أو** `description` (≤300) (`SAL_LINE_NEEDS_ITEM_OR_DESCRIPTION`)؛ `unit_price` (فارغ = السعر الخاص للعميل ثم سعر الصنف `SAL_LINE_PRICE_REQUIRED`)، `discount_amount`، `tax_group_code` (لسطر نصي حر عندما الضريبة بحسب الصنف). خصم كبير → `SAL_DISCOUNT_TOO_LARGE` أو يتطلب موافقة (`price_discount_approval_pct`).
**الترحيل:** إن كان `invoice_approval_required` مفعلاً لازم تمر الفاتورة بـ submit/approve وإلا `SAL_APPROVAL_REQUIRED`. تجاوز الحد → 409 `CREDIT_LIMIT_EXCEEDED` مع `credit_limit, outstanding, exposure, requested, available`. القيد: مدين الذمم / دائن الإيراد + رسوم الخدمة + ضريبة المبيعات.
**الشطب (write-off):** يتطلب مفتاح `bad_debt_expense` غير مضاف بعد، فيرجع مؤقتاً لحساب بديل (انظر 14).

## 3) سندات القبض — `sales/receipt-vouchers`

| الطريقة | المسار                                                                                                   | الصلاحية                     | ملاحظة                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| GET     | `/sales/receipt-vouchers?customer_id&branch_id&status&payment_method&cheque_status&from&to&q&page&limit` | `sal.receipt_voucher.view`   |                                                                                                                   |
| GET     | `/sales/receipt-vouchers/:id`                                                                            | `sal.receipt_voucher.view`   |                                                                                                                   |
| POST    | `/sales/receipt-vouchers`                                                                                | `sal.receipt_voucher.create` |                                                                                                                   |
| PATCH   | `/sales/receipt-vouchers/:id`                                                                            | `sal.receipt_voucher.create` | مسودة فقط (`SAL_RECEIPT_NOT_EDITABLE`)                                                                            |
| POST    | `/sales/receipt-vouchers/:id/cancel`                                                                     | `sal.receipt_voucher.create` |                                                                                                                   |
| POST    | `/sales/receipt-vouchers/:id/post`                                                                       | `sal.receipt_voucher.post`   | **Idempotency-Key**                                                                                               |
| POST    | `/sales/receipt-vouchers/:id/void`                                                                       | `sal.receipt_voucher.void`   | `{ reason, approved_by }`                                                                                         |
| POST    | `/sales/receipt-vouchers/:id/cheque/:action`                                                             | `sal.cheque.manage`          | `:action` من: `schedule-deposit, deposit, clear, bounce, replace, write-off` وإلا 400 `SAL_CHEQUE_ACTION_UNKNOWN` |

**إنشاء:** `customer_id`, `branch_id`, `amount` (>0), `payment_method` (`cash|card|wallet|bank_transfer|cheque`) إجبارية؛ اختياري: `voucher_type_code (≤30)، voucher_date، currency_code، reference (≤100)، notes (≤500)، client_generated_id`، وللشيك `cheque_no (≤40)، cheque_bank (≤100)، cheque_drawer (≤150)، cheque_due_date` (مطلوبة للشيك `SAL_CHEQUE_DETAILS_REQUIRED`، ومنع التكرار `SAL_CHEQUE_DUPLICATE`).
**الترحيل مع التوزيع:** جسم `post`: `{ auto_allocate?: boolean, allocations?: [{invoice_id, amount}] (≤200) }` — `auto_allocate` يوزّع على الأقدم استحقاقاً. التوزيع يُسمح فقط لسندات نوع الذمم (AR).
**الشيك:** `received → pending_deposit → deposited → cleared | bounced → replaced | written_off`. جسم الإجراء: `{ note? ≤500, replaced_by_cheque_no? ≤40 }` (`bounce/write-off` يتطلبان `note` → `SAL_CHEQUE_NOTE_REQUIRED`؛ `replace` يتطلب `replaced_by_cheque_no` → `SAL_CHEQUE_REPLACEMENT_REQUIRED`). `clear`: مدين الصندوق / دائن شيكات تحت التحصيل؛ `bounce`: مدين الذمم، يصير السند `reversed` وتُلغى توزيعاته. أخطاء: `SAL_CHEQUE_STATUS_INVALID, SAL_CHEQUE_CLEARED, SAL_NOT_A_LIVE_CHEQUE`. شطب الشيك المرتد لا يشطب الدين — الشطب من الفاتورة.

## 4) سندات الصرف — `sales/payment-vouchers`

(استرداد / استرداد تأمين / تعويض)

| الطريقة | المسار                                           | الصلاحية                      | ملاحظة                                              |
| ------- | ------------------------------------------------ | ----------------------------- | --------------------------------------------------- |
| GET     | `/sales/payment-vouchers?...` (نفس مرشحات القبض) | `sal.payment_voucher.view`    |                                                     |
| GET     | `/sales/payment-vouchers/:id`                    | `sal.payment_voucher.view`    |                                                     |
| POST    | `/sales/payment-vouchers`                        | `sal.payment_voucher.create`  |                                                     |
| POST    | `/sales/payment-vouchers/:id/cancel`             | `sal.payment_voucher.create`  |                                                     |
| POST    | `/sales/payment-vouchers/:id/approve`            | `sal.payment_voucher.approve` | مستخدم مختلف عن المنشئ (`SAL_APPROVER_MUST_DIFFER`) |
| POST    | `/sales/payment-vouchers/:id/post`               | `sal.payment_voucher.post`    | **Idempotency-Key**                                 |
| POST    | `/sales/payment-vouchers/:id/void`               | `sal.payment_voucher.void`    | `{ reason, approved_by }`                           |

**إنشاء:** `customer_id`, `branch_id`, `amount` (>0), `payment_method`, `reason` (3–500) إجبارية؛ اختياري: `voucher_type_code, voucher_date, currency_code, reference, credit_note_id` (استرداد رصيد إشعار دائن مرحّل، `SAL_REFUND_EXCEEDS_CREDIT|DEPOSIT`)، `client_generated_id`.
**ملاحظة سلوك مهمة:** إذا المبلغ أكبر من `auto_approve_max_amount` لنوع السند فإن `post` يرجع **200** وينقل السند إلى `pending_approval` (وليس خطأ). عندها مستخدم آخر يعمل `approve` ثم `post` مرة ثانية.

### أنواع السندات — `sales/voucher-types`

| الطريقة | المسار                                                             | الصلاحية                     |
| ------- | ------------------------------------------------------------------ | ---------------------------- |
| GET     | `/sales/voucher-types?direction=receipt\|payment&active_only=true` | `sal.voucher_type.view`      |
| PUT     | `/sales/voucher-types`                                             | `sal.voucher_type.configure` |

`PUT` (upsert): `code` (`^[A-Z0-9_]{2,30}$`)، `name` (1–100)، `direction` (`receipt|payment`)، `numbering_prefix` (`^[A-Z0-9]{1,10}$`)، `reset_frequency` (`never|monthly|yearly`)، `auto_approve_max_amount` (≥0)، `counter_mapping_key` (`accounts_receivable|customer_deposits|discount_promotions`)، `is_active?`. أخطاء: `SAL_VOUCHER_TYPE_DIRECTION_LOCKED`, `SAL_VOUCHER_TYPE_IN_USE`, `SAL_VOUCHER_TYPE_INACTIVE|INVALID|NOT_FOUND`.

## 5) تخصيص الدفعات — `sales/payment-allocations`

| الطريقة | المسار                                                                                           | الصلاحية                        | ملاحظة                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| GET     | `/sales/payment-allocations?receipt_voucher_id&invoice_id&customer_id&include_voided&page&limit` | `sal.payment_allocation.view`   |                                                                                                   |
| POST    | `/sales/payment-allocations`                                                                     | `sal.payment_allocation.manage` | **Idempotency-Key**؛ `{ receipt_voucher_id, invoice_id, allocated_amount, client_generated_id? }` |
| POST    | `/sales/payment-allocations/auto-match`                                                          | `sal.payment_allocation.manage` | **Idempotency-Key**؛ `{ receipt_voucher_id, invoice_ids?[1..200] }` — الأقدم استحقاقاً أولاً      |
| DELETE  | `/sales/payment-allocations/:id`                                                                 | `sal.payment_allocation.manage` | الجسم `{ reason (5–500) }` (يلغي التوزيع)                                                         |

أخطاء: `SAL_ALLOCATION_EXCEEDS_VOUCHER_BALANCE|INVOICE_BALANCE`, `SAL_ALLOCATION_CUSTOMER_MISMATCH`, `SAL_ALLOCATION_CURRENCY_MISMATCH`, `SAL_ALLOCATION_AMOUNT_INVALID`, `SAL_ALLOCATION_NOT_FOUND`, `SAL_ALLOCATION_VOIDED`, `SAL_RECEIPT_NOT_ALLOCATABLE`, `SAL_RECEIPT_NOT_POSTED`, `SAL_INVOICE_NOT_POSTED`.

## 6) إشعارات الدائن — `sales/credit-notes`

| الطريقة | المسار                                                                             | الصلاحية                  | ملاحظة                                                                     |
| ------- | ---------------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| GET     | `/sales/credit-notes?customer_id&invoice_id&branch_id&status&from&to&q&page&limit` | `sal.credit_note.view`    |                                                                            |
| GET     | `/sales/credit-notes/:id`                                                          | `sal.credit_note.view`    |                                                                            |
| POST    | `/sales/credit-notes`                                                              | `sal.credit_note.create`  |                                                                            |
| POST    | `/sales/credit-notes/:id/cancel`                                                   | `sal.credit_note.create`  | مسودة                                                                      |
| POST    | `/sales/credit-notes/:id/post`                                                     | `sal.credit_note.approve` | **Idempotency-Key**                                                        |
| POST    | `/sales/credit-notes/:id/apply`                                                    | `sal.credit_note.approve` | **Idempotency-Key**؛ `{ invoice_id, amount }` — تحويل رصيد الإشعار لفاتورة |

**إنشاء:** `invoice_id`, `reason` (3–500), `lines[1..500]: [{ invoice_line_id, qty (>0) }]`، `credit_date?`, `client_generated_id?`. الكميات محدودة تراكمياً على كل سطر فاتورة (`SAL_CREDIT_LINE_*`, `SAL_CREDIT_EXCEEDS_INVOICE_BALANCE`)، والمبالغ بالتناسب، والإشعار الذي يغلق الفاتورة يمتص فرق التقريب. الترحيل: مدين الإيراد/رسوم الخدمة/الضريبة، دائن الذمم. الزائد عن رصيد الفاتورة = رصيد دائن للعميل (يُنقل بـ `apply` أو يُسترد بسند صرف `credit_note_id`).

## 7) المستندات (عرض سعر / أمر / تسليم) — `sales/documents`

امتداد خارج الـ SRS: تحمل ضريبة معاينة فقط ولا تقيّد محاسبياً ولا تحرّك مخزوناً. التحويل: عرض ← أمر ← إشعار تسليم ← فاتورة. تنتهي صلاحية العروض تلقائياً بمهمة.

| الطريقة | المسار                                                                        | الصلاحية                                                                                                        |
| ------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| GET     | `/sales/documents?doc_type&customer_id&branch_id&status&from&to&q&page&limit` | `sal.document.view`                                                                                             |
| GET     | `/sales/documents/:id`                                                        | `sal.document.view`                                                                                             |
| POST    | `/sales/documents`                                                            | `sal.document.manage`                                                                                           |
| PATCH   | `/sales/documents/:id`                                                        | `sal.document.manage`                                                                                           |
| POST    | `/sales/documents/:id/send` · `/accept` · `/reject` · `/confirm`              | `sal.document.manage`                                                                                           |
| POST    | `/sales/documents/:id/cancel`                                                 | `sal.document.manage` — `{ reason? ≤500 }`                                                                      |
| POST    | `/sales/documents/:id/convert-to-order`                                       | `sal.document.manage`                                                                                           |
| POST    | `/sales/documents/:id/create-delivery-note`                                   | `sal.document.manage` — `FromDocumentDto`                                                                       |
| POST    | `/sales/documents/:id/create-invoice`                                         | `sal.invoice.create` — **Idempotency-Key**، `FromDocumentDto + { revenue_key?, credit_override_reason? 3–500 }` |

**إنشاء:** `doc_type` (`quote|order`)، `customer_id`, `branch_id`, `lines[1..500]` (نفس سطر الفاتورة)؛ اختياري: `doc_date, valid_until (للعرض), delivery_date, delivery_address{}, po_reference, notes, tax_channel`. تعديل: نفس الحقول بدون النوع/العميل/الفرع. لا يُعدَّل بعد الإرسال/التأكيد (`SAL_DOCUMENT_NOT_EDITABLE`).
**تسليم/فوترة جزئية:** `FromDocumentDto`: `{ lines?: [{source_line_id, qty}], doc_date?, notes? }`؛ بدون `lines` = كل المتبقي. أخطاء: `SAL_DELIVERY_EXCEEDS_ORDER`, `SAL_INVOICE_EXCEEDS_DOCUMENT`, `SAL_NOTHING_LEFT`, `SAL_ORDER_NOT_DELIVERABLE`, `SAL_QUOTE_EXPIRED`, `SAL_QUOTE_NOT_ACCEPTED`, `SAL_QUOTE_VALIDITY_REQUIRED|INVALID`, `SAL_DOCUMENT_ALREADY_INVOICED|DELIVERED`, `SAL_DOCUMENT_STATUS_INVALID`, `SAL_DOCUMENT_TYPE_INVALID`, `SAL_LINE_NOT_ON_DOCUMENT`.

## 8) اتفاقيات الأسعار — `sales/price-agreements`

| الطريقة | المسار                                                          | الصلاحية                      | ملاحظة                                                          |
| ------- | --------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------- |
| POST    | `/sales/price-agreements`                                       | `sal.price_agreement.manage`  | `{ customer_id, item_id, agreed_price, valid_from, valid_to? }` |
| GET     | `/sales/price-agreements?customer_id&item_id&status&page&limit` | `sal.price_agreement.view`    | `status`: `active\|pending_approval\|expired\|cancelled`        |
| GET     | `/sales/price-agreements/resolve?customer_id&item_id&date?`     | `sal.price_agreement.view`    | السعر الفعّال                                                   |
| GET     | `/sales/customers/:id/price-agreements`                         | `sal.price_agreement.view`    |                                                                 |
| POST    | `/sales/price-agreements/:id/actions/approve`                   | `sal.price_agreement.approve` |                                                                 |
| POST    | `/sales/price-agreements/:id/actions/cancel`                    | `sal.price_agreement.manage`  |                                                                 |

أخطاء: `SAL_PRICE_AGREEMENT_OVERLAP|NOT_FOUND|STATUS_INVALID`, `SAL_PRICE_PERIOD_INVALID`.

## 9) العقود — `sales/contracts`

حالة العقد التشغيلي تُقرأ من CTR عبر بوابة؛ طالما لا يوجد جدول CTR تكون الحالة `unknown` ولازم المحاسب يمرر `ctr_verified: true`.

| الطريقة | المسار                                                                                  | الصلاحية              | ملاحظة                                                              |
| ------- | --------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------- |
| GET     | `/sales/contracts?customer_id&branch_id&status=active\|completed\|cancelled&page&limit` | `sal.contract.view`   |                                                                     |
| GET     | `/sales/contracts/:id`                                                                  | `sal.contract.view`   |                                                                     |
| POST    | `/sales/contracts`                                                                      | `sal.contract.create` |                                                                     |
| POST    | `/sales/contracts/:id/complete`                                                         | `sal.contract.create` |                                                                     |
| POST    | `/sales/contracts/:id/cancel`                                                           | `sal.contract.create` |                                                                     |
| POST    | `/sales/contracts/:id/actions/generate-invoice`                                         | `sal.invoice.create`  | **Idempotency-Key**؛ `{ billing_period? "YYYY-MM", milestone_id? }` |
| POST    | `/sales/contracts/:id/milestone-events`                                                 | `sal.invoice.create`  | `{ milestone_ref (≤100), event: completed\|blocked }`               |

**إنشاء:** `customer_id, branch_id, external_operational_contract_id, billing_schedule (one_time|milestone|monthly_recurring), start_date` إجبارية؛ اختياري: `ctr_verified, billing_description (≤300), billing_amount, billing_day (1–28)، tax_group_code, payment_terms_days, end_date, milestones[≤200]: [{milestone_ref, description, amount, due_date?}]`. أخطاء: `SAL_CTR_UNVERIFIED`, `SAL_CTR_CONTRACT_NOT_FOUND|NOT_SIGNED`, `SAL_CONTRACT_SCHEDULE_INVALID`, `SAL_CONTRACT_AMOUNT_MISSING`, `SAL_CONTRACT_DATES_INVALID`, `SAL_CONTRACT_PERIOD_BILLED|INVALID`, `SAL_CONTRACT_STATUS_INVALID`, `SAL_MILESTONE_BILLED|DUPLICATE|NOT_FOUND|REQUIRED`. مهمة شهرية تنشئ **مسودات** فواتير للعقود الشهرية.

## 10) كشف الحساب والتقارير

| الطريقة | المسار                                                                                               | الصلاحية               | ملاحظة                                                                                                              |
| ------- | ---------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| GET     | `/sales/customers/:id/statement?date_from&date_to&currency_code`                                     | `sal.statement.view`   | JSON، المدى ≤24 شهراً (`RPT_RANGE_TOO_LARGE`)                                                                       |
| GET     | `/sales/customers/:id/statement/export?format=csv&...`                                               | `sal.statement.export` | CSV (`text/csv; charset=utf-8` مع `Content-Disposition`)                                                            |
| POST    | `/sales/customers/:id/statement/send`                                                                | `sal.statement.export` | `{ email?, date_from?, date_to?, currency_code? }` — الافتراضي بريد جهة الاتصال الرئيسية (`SAL_STATEMENT_NO_EMAIL`) |
| GET     | `/sales/reports/aging?as_of&customer_id&branch_id&currency_code&collector_id&page&limit`             | `sal.aging.view`       | تقادم الذمم                                                                                                         |
| GET     | `/sales/reports/customer-analytics?date_from&date_to&compare_from&compare_to&branch_id&sales_rep_id` | `sal.report.view`      | `date_from/date_to` إجبارية                                                                                         |

أخطاء التقارير: `RPT_RANGE_INVALID`, `RPT_RANGE_TOO_LARGE`, `RPT_COMPARISON_OVERLAP`, `RPT_COMPARE_INCOMPLETE`.

## 11) التنبيهات والإعدادات

| الطريقة | المسار                                                                       | الصلاحية                 | ملاحظة                                         |
| ------- | ---------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------- |
| GET     | `/sales/alerts?open_only&customer_id&assigned_user_id&alert_type&page&limit` | `sal.alert.view`         | `open_only` افتراضياً true (أرسل `false` للكل) |
| POST    | `/sales/alerts/:id/resolve`                                                  | `sal.collection.manage`  |                                                |
| GET     | `/sales/settings`                                                            | `sal.settings.view`      |                                                |
| PATCH   | `/sales/settings`                                                            | `sal.settings.configure` | جزئي                                           |
| POST    | `/sales/settings/run-daily-jobs`                                             | `sal.settings.configure` | تشغيل المهام الآن                              |

أنواع التنبيه: تأخر سداد، تذكير وعد دفع، تحذير ائتمان، حجب فوترة عقد. (لا أنواع جديدة بوحدة الإشعارات.)
**الإعدادات:** `default_payment_terms_days (≤365)`, `credit_warning_threshold_pct (1–100)`, `due_soon_days (≤60)`, `invoice_approval_required`, `default_revenue_key`, `tax_channel`, `price_discount_approval_pct (≤100)`, `override_valid_hours (1–720)`, `max_active_customers`, `max_monthly_invoices` (حدود الخطة → `ENTITLEMENT_EXCEEDED`).
**المهام اليومية** (كل 15 دقيقة، مرة باليوم): تحديث حالات الفواتير، تنبيهات التأخر، تذكير الوعود، فوترة العقود، انتهاء العروض واتفاقيات الأسعار، تنظيف مفاتيح idempotency.

## 12) الربط مع الـ POS (الحساب الآجل)

> **غير مربوط بعد:** `SalHouseAccountService.checkOnAccountSale` موجود ومُصدَّر من `SalesModule`، لكن لا يوجد استدعاء له داخل `src/modules/pos` وقت كتابة العقد (بحث بالكود). حسب `NOTES.md` المطلوب إضافته بفرع الدفع "على الحساب" قبل `credit.limitOf(...)`. إلى أن يتم، يبقى الـ POS على فحص `pos_credit_limits` القديم.

- المتوقع بعد الربط: البيع الآجل بالـ POS لعميل CRM مربوط بعميل SAL بـ `house_account_enabled` يمرّ بنفس فحص الائتمان (409 `CREDIT_LIMIT_EXCEEDED` / `SAL_CUSTOMER_*`) والتسوية تبقى على سندات القبض (`party_type 'customer'`).

## 13) الصلاحيات (47)

`sal.customer.view/create/update`, `sal.credit_limit.manage`, `sal.credit_hold.override`, `sal.invoice.view/create/approve/post/cancel/void/void_approve/write_off`, `sal.collection.manage`, `sal.receipt_voucher.view/create/post/void/void_approve`, `sal.cheque.manage`, `sal.payment_voucher.view/create/approve/post/void/void_approve`, `sal.voucher_type.view/configure`, `sal.contract.view/create`, `sal.credit_note.view/create/approve`, `sal.statement.view/export`, `sal.aging.view`, `sal.payment_allocation.view/manage`, `sal.price_agreement.view/manage/approve`, `sal.report.view`, `sal.document.view/manage`, `sal.settings.view/configure`, `sal.alert.view`. بالإضافة لـ `acc.journal-entry.void` (من المحاسبة) للإلغاء/العكس.
التوزيع: المالك/المدير العام/CFO كلها؛ المحاسب والمحاسب الرئيسي كلها ما عدا (`credit_hold.override`، الثلاث `void_approve`، `invoice.write_off`، `voucher_type.configure`، `settings.configure`)؛ مدير الفرع مجموعة تشغيلية (عملاء، فواتير بدون void/write_off، قبض وشيكات، إنشاء سند صرف بدون موافقة/ترحيل، إشعارات دائن بدون ترحيل، مستندات، تحصيل)؛ المشرف والكاشير `sal.customer.view` فقط؛ المدقق كل `.view`.

## 14) المؤجل / غير مبني (من NOTES)

- **لم يُجمَّع ولم يُشغَّل الكود** (لا build/lint/API test) — توقع جولة إصلاحات.
- لا PDF ولا XLSX: كشف الحساب JSON وCSV فقط. إرسال الكشف بالبريد يمر عبر `LogStatementMailer` الافتراضي الذي **يسجل فقط** ولا يرسل فعلياً (يُحفظ بـ `sal_statement_sends`).
- الفاتورة الإلكترونية (JoFotara/ZATCA) وبوابة CTR: Stubs (`NoopEInvoiceGateway`، و`TableCtrContractGateway` يبحث عن `app.ctr_catering_contracts`).
- ربط الـ POS للحساب الآجل (انظر 12).
- مفتاح `bad_debt_expense` غير مضاف للمحاسبة؛ الشطب يعتمد مؤقتاً على `returns_after_shift`.
- التقادم استعلام حي (لا view مادي)؛ `as_of` يحرّك حدود الشرائح فقط ولا يعيد بناء أرصدة تاريخية.
- العكس (void) غير ذري: قيد العكس يُرحَّل أولاً ثم تُحدَّث صفوف SAL بمعاملة ثانية؛ فشل بينهما يحتاج إصلاحاً يدوياً.
- استهلاك إعفاء الضريبة قد يبقى مستهلكاً إذا فشلت معاملة SAL لاحقاً.
- مستند ← فاتورة وفوترة العقود/المراحل بمعاملات منفصلة (التقدم مشتق وإعادة المحاولة آمنة). عقد شهري فُوتر يدوياً قد يكرر تنبيهاً (مفلتر من التكرار).
- أهداف تخصيص إشعار الدائن فواتير فقط. استرداد (AR) بدون إشعار دائن يُحتسب على حد الائتمان.
