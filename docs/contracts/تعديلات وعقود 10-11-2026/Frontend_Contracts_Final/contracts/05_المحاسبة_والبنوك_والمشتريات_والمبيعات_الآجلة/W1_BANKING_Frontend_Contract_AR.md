# عقد الواجهة - البنوك (BNK) والشيكات الصادرة (CHQ)

كل المسارات تحت `/api/v1`. الأخطاء بصيغة `{ "code": "...", "message": "..." }` (+ حقول إضافية). المبالغ نصوص بأربع خانات عشرية. التواريخ `YYYY-MM-DD`. الترقيم: `?page=1&limit=50` والرد `{ items, total, page, limit }`.
**التغييرات على المسارات الموجودة: لا يوجد (إضافة فقط - additive).** وحدة جديدة كليًا.
الهيدر `Idempotency-Key` (من 8 إلى 100 حرف) إلزامي حيث يُذكر، وإعادة الإرسال بنفس المفتاح تُرجع نفس النتيجة بلا قيد ثانٍ؛ غيابه = `400 IDEMPOTENCY_KEY_INVALID`، واستعماله لعملية مختلفة = `409 IDEMPOTENCY_KEY_REUSED`.

## 1. الصلاحيات
BNK: `bnk.bank_account.view|configure`, `bnk.deposit.view|create|approve|void|void_approve`, `bnk.statement_import.view|create`, `bnk.reconciliation.view|create|approve`, `bnk.unmatched_item.view|update|approve`, `bnk.reconciliation_report.view|export|approve|reopen`.
CHQ: `chq.cheque-book.view|create|cancel`, `chq.check.view|create|clear|cancel|stop-payment`.
النطاق: الحساب البنكي يتبع دفتر (فرع) حساب الأستاذ المرتبط به، وتُطبَّق قواعد دفاتر المحاسبة نفسها (محاسب الفرع يرى دفتر فرعه فقط).

## 2. الحسابات البنكية (FR-BNK-001)
- `GET /banking/bank-accounts` (`is_active=true|false`) · `GET /banking/bank-accounts/:id` · `GET /banking/bank-accounts/:id/reconciliation-status`.
- `POST /banking/bank-accounts`: `bank_name`, `account_number`, `currency_code`, `gl_account_id` (حساب أصل قابل للترحيل ونشط) + اختياري `account_name`, `iban`, `swift_bic`, `fee_account_id` (مصروف رسوم)، `interest_account_id` (إيراد فوائد)، `cheques_payable_account_id` (التزام "شيكات مؤجلة الدفع" - مطلوب لإصدار شيكات مؤجلة).
- `PATCH /banking/bank-accounts/:id` (لا يمكن تغيير حساب الأستاذ ولا العملة).
- `POST /banking/bank-accounts/:id/actions/deactivate` جسم `{confirm_pending_items?, reason?}`: إن وُجدت بنود معلّقة يرجع `409 BNK_PENDING_ITEMS` مع `pending_items`، وتُعاد المحاولة بـ `confirm_pending_items = العدد`.
- الرد يحتوي: `gl_account_code`, `gl_account_name`, `pending_items`, `reconciled_through`.
- الأخطاء: `400 BNK_IBAN_INVALID`(field=iban)، `409 BNK_BANK_ACCOUNT_DUPLICATE`, `409 BNK_GL_ACCOUNT_ALREADY_LINKED`, `422 BNK_ACCOUNT_NOT_POSTABLE`, `422 BNK_ACCOUNT_TYPE_MISMATCH`, `422 BNK_ACCOUNT_OTHER_BOOK`, `409 BNK_BANK_ACCOUNT_INACTIVE`.

### بوابات الدفع (FR-BNK-002)
`GET|POST /banking/gateway-accounts`, `PATCH /banking/gateway-accounts/:id`: `gateway_code` (a-z0-9_)، `name`, `bank_account_id`, `payment_method_code?`, `statement_keyword?` (كلمة تظهر في وصف الكشف), `settlement_days?` (0-30، الافتراضي 3 = نافذة المطابقة). القناة النشطة تُربط بحساب بنكي نشط واحد (`409 BNK_GATEWAY_ALREADY_MAPPED`).

## 3. الإيداعات النقدية (FR-BNK-003)
- `POST /banking/cash-deposits` (**Idempotency-Key**): `bank_account_id`, `deposit_date`, `receipt_no`, `source_type`:
  - `cash_session`: `sessions: [{cash_session_id, amount}]` (جلسات مغلقة ومعدودة؛ الحد = المبلغ المعدود - ما أُودع سابقًا)
  - `treasury`: `source_account_id` (صندوق نقدي) + `amount` (الحد = رصيد الحساب).
  الحالة الأولى `draft`. الأخطاء: `422 BNK_DEPOSIT_EXCEEDS_SESSION|BNK_DEPOSIT_EXCEEDS_TREASURY`, `422 BNK_SESSION_NOT_CLOSED|BNK_SESSION_NOT_COUNTED`, `409 BNK_RECEIPT_DUPLICATE`, `400 BNK_CURRENCY_MISMATCH`, `409 BNK_BANK_ACCOUNT_INACTIVE`, `409 BNK_RECONCILED_RANGE_LOCKED`، وخطأ الفترة المحاسبية المقفلة من خدمة الترحيل.
- `POST .../:id/actions/approve` → `posted` + `journal_entry_id` (مدين البنك / دائن صندوق الكاشير أو الصندوق المختار). إعادة الاستدعاء آمنة.
- الإلغاء: `POST .../:id/actions/void` `{reason}`: المسودة تُلغى فورًا؛ المرحَّل يسجَّل **طلب إلغاء** (`void_requested_by`). ثم `POST .../:id/actions/void-approve` من مستخدم **آخر** (`403 BNK_VOID_SELF_APPROVAL` لنفس المستخدم) فيُنشأ قيد عكسي (`void_entry_id`) وتصبح الحالة `voided`. `POST .../:id/actions/void-reject` يسحب الطلب. `409 BNK_DEPOSIT_MATCHED` إن كان مطابقًا لسطر كشف. (المعتمِد يحتاج أيضًا `acc.journal-entry.void`.)
- `GET /banking/cash-deposits` (`bank_account_id`, `status`, `from`, `to`) و `GET /banking/cash-deposits/:id` (فيه `sources`).

## 4. استيراد الكشف (FR-BNK-005)
- `POST /banking/statement-imports` (multipart/form-data): حقل `file` (حتى 5MB) + `bank_account_id` + `file_format?` (`csv|mt940`، يُكتشف تلقائيًا).
  - CSV: عنوان بالسطر الأول، أعمدة: `date`, `description`, `reference`, `amount` أو `debit`+`credit`, `balance` (اختياري). الفاصل `, ; tab`. التاريخ `YYYY-MM-DD` أو `DD/MM/YYYY`. الإيداع موجب والسحب سالب.
  - MT940 مبسّط: `:20: :25: :60F: :61: :86: :62F:`.
  - الرد: سجل الاستيراد (`status`: `completed` أو `completed_with_warnings` مع `warnings`)، `period_start/end`, `opening_balance`, `closing_balance`, `line_count`, `lines_preview`.
  - الأخطاء: `400 BNK_STATEMENT_INVALID`, `400 BNK_STATEMENT_FILE_REQUIRED`, `400 BNK_CURRENCY_MISMATCH`, `409 BNK_STATEMENT_DUPLICATE` (+`previous_import_id`) عند تداخل المدة أو نفس الملف.
- `GET /banking/statement-imports`, `GET .../:id`, `GET .../:id/lines?match_status=&page=&limit=` (الرد `{items,page,limit}`), `POST .../:id/actions/void` (`409 BNK_STATEMENT_IN_USE` إن وُجدت سطور مطابقة).

## 5. المطابقة (FR-BNK-006)
- `POST /banking/statement-imports/:id/actions/auto-match` `{threshold?: 50..100 (85), window_days?}` → `{processed, matched, suggested, ambiguous, unmatched}`. المطابقة على حركات الحساب البنكي في دفتر الأستاذ (إيداعات، مقاصة شيكات، سندات، تسويات). التشغيل المتكرر لا يكرر شيئًا.
- `GET /banking/reconciliation-matches` (`bank_account_id`, `match_status=confirmed|suggested|cancelled`) - العنصر: `match_method` (`auto_exact|auto_fuzzy|manual|adjustment`), `confidence_score`, `status`, بيانات سطر الكشف والقيد.
- `GET /banking/reconciliation-matches/candidates/:statementLineId` مرشحون بنفس المبلغ مع `score`.
- `POST /banking/reconciliation-matches` `{statement_line_id, journal_line_id}` مطابقة يدوية (`422 BNK_AMOUNT_MISMATCH` إن اختلف المبلغ).
- `POST .../:id/actions/confirm` تثبيت مطابقة `suggested` (أقل من العتبة) · `POST .../:id/actions/unmatch` `{reason}`.
- حالة السطر: `unmatched | matched | partially_matched` (الأخيرة = مقترحة بانتظار التأكيد).

## 6. البنود غير المطابقة (FR-BNK-007)
- `GET /banking/unmatched-items` (`bank_account_id`, `item_type`, `resolution_status`) قائمة عمل بسطور الكشف غير المطابقة (`item_id` فارغ = غير مصنّف) مع `age_days`.
- `POST /banking/unmatched-items` `{statement_line_id, item_type, counter_account_id?, notes?}` تصنيف؛ `PATCH /banking/unmatched-items/:id` تعديل التصنيف. الأنواع: `bank_fee` (سحب), `interest` (إيداع), `unidentified_deposit`, `timing_difference`, `error` (لا قيد).
- `POST .../:id/actions/post-journal` (**Idempotency-Key**) طلب الترحيل (للرسوم والفوائد فقط: `422 BNK_ITEM_NOT_POSTABLE`)، ثم `POST .../:id/actions/approve` (صلاحية `bnk.unmatched_item.approve`) ينشئ القيد **بلا ضريبة**: رسوم = مدين المصروف/دائن البنك، فائدة = مدين البنك/دائن الإيراد، ويصبح السطر `matched` والبند `resolved`. الحساب المقابل = `counter_account_id` أو الافتراضي في الحساب البنكي (`422 BNK_COUNTER_ACCOUNT_REQUIRED`). `422 BNK_ITEM_SIGN_MISMATCH`.

## 7. تقرير التسوية وقفل الفترة (FR-BNK-008 / FR-ACC-020)
- `POST /banking/reconciliation-reports` `{bank_account_id, period_start, period_end}` → `draft` فيه `statement_ending_balance`, `book_ending_balance`, `adjusted_bank_balance`, `adjusted_book_balance`, `variance_amount`, `items.items[]` (`deposit_in_transit | outstanding_payment | unrecorded_bank_item`) و`items.warnings`. إن وُجد تقرير معتمَد لنفس الفترة يُعاد هو. `422 BNK_NO_STATEMENT`.
- `GET /banking/reconciliation-reports` / `:id` / `:id/export` (CSV؛ المسودة بعلامة "DRAFT - NOT APPROVED"؛ PDF غير مبني).
- `POST .../:id/actions/approve` يتطلب الفرق صفرًا (`422 BNK_RECON_VARIANCE` مع البنود) وانتهاء الفترة (`422 BNK_PERIOD_NOT_ENDED`)؛ عند الاعتماد يُقفل النطاق: `reconciled_through = period_end` وأي حركة على حساب البنك بتاريخ ≤ هذا التاريخ ترفض (`409 BNK_RECONCILED_RANGE_LOCKED` من هذه الوحدة؛ ومن وحدات أخرى (سندات/دفعات موردين) يظهر خطأ قاعدة بيانات يبدأ بـ `BNK_RECONCILED_RANGE_LOCKED` حتى يُربط بـ 423 مركزيًا).
- `POST .../:id/actions/reopen` `{reason}` (صلاحية `bnk.reconciliation_report.reopen`) يفتح النطاق من جديد؛ الأحدث أولًا (`409 BNK_REOPEN_LATER_FIRST`).

## 8. دفاتر الشيكات (FR-CHQ-001)
- `POST /cheques/books` (**Idempotency-Key**) `{bank_account_id, name?, series_start_no, series_end_no, notes?}` → `current_no = series_start_no`, `status: active`. أخطاء: `422 CHQ_INVALID_RANGE`, `422 CHQ_BOOK_RANGE_OVERLAP`.
- `GET /cheques/books` (`bank_account_id`, `status`) · `GET /cheques/books/:id` · `PATCH /cheques/books/:id` (`name`, `notes` فقط) · `POST /cheques/books/:id/actions/cancel` `{reason}` (الشيكات المصدرة لا تتأثر).
- الدفتر يصبح `exhausted` عند استهلاك آخر رقم (`422 CHQ_BOOK_EXHAUSTED`)، والرقم لا يُعاد استعماله أبدًا.

## 9. الشيكات الصادرة (FR-CHQ-002 / 003 / 008)
شرط الإصدار: دفعة مورد (Purchasing) مرحّلة من نوع `payment` بطريقة `cheque` ومدفوعة من حساب الأستاذ نفسه المرتبط بالحساب البنكي للدفتر.
- `POST /cheques` (**Idempotency-Key**) `{cheque_book_id, payment_voucher_id, amount, issue_date, due_date, currency_code?, invoice_id?}` → رقم الشيك يُحجز آليًا، الحالة `pending`، `is_post_dated = due_date > issue_date`. المؤجَّل: قيد عند الإصدار مدين البنك/دائن "شيكات مؤجلة الدفع" (`issue_entry_id`). الأخطاء: `422 CHQ_DUE_BEFORE_ISSUE`, `422 CHQ_CURRENCY_MISMATCH`, `422 CHQ_EXCEEDS_PAYMENT`, `422 CHQ_VOUCHER_ACCOUNT_MISMATCH`, `409 CHQ_VOUCHER_VOIDED`, `422 CHQ_SUPPLIER_INACTIVE`, `422 CHQ_PAYABLE_ACCOUNT_REQUIRED`, `422 CHQ_INVOICE_NOT_IN_PAYMENT`, `422 CHQ_BOOK_CANCELLED`, `404 CHQ_PAYMENT_NOT_FOUND`.
- `GET /cheques` (`bank_account_id`, `supplier_id`, `status`, `due_from`, `due_to`) · `GET /cheques/:id` (فيه `history`, `supplier_name`, `next_step`). حقلا `issue_date` و`due_date` منفصلان دائمًا.
- `PATCH /cheques/:id/due-date` `{due_date}` للشيك `pending` فقط (مع بقاء التصنيف مؤجل/فوري: `422 CHQ_POST_DATED_CHANGE`) ويُسجَّل في التاريخ.
- `POST /cheques/:id/actions/clear` `{cleared_on}` → `cleared` وللمؤجَّل قيد مدين "شيكات مؤجلة الدفع"/دائن البنك.
- `POST /cheques/:id/actions/cancel` `{reason}` و `POST /cheques/:id/actions/stop-payment` `{reason, bank_reference_no?}` (الأخير يتطلب `chq.check.stop-payment`): الحالة `cancelled` (مع `stop_payment_reason` عند الإيقاف)، ويُعكس قيد الإصدار للمؤجَّل. الرد يحمل `next_step: "void_supplier_payment"` = على الواجهة توجيه المستخدم لإلغاء دفعة المورد من Purchasing (`POST /purchasing/payments/:voucherId/void`) كي تعود الفاتورة غير مسددة. `409 CHQ_ALREADY_CLEARED`, `409 CHQ_INVALID_TRANSITION`.
- التسلسل: `pending → cleared | cancelled` فقط.

## 10. غير مبني (مؤجل)
تحويلات بين الحسابات (FR-BNK-004)، قائمة تحقق الإقفال البنكية (BNK-009/010)، OFX/CAMT/سحب API، ملف PDF للتقرير (CSV فقط)، تنبيهات استحقاق الشيكات والشيكات المرتجعة/الاستبدال (CHQ-004..007/009/010)، مؤشر ارتجاع المورد، سجل التدقيق المركزي (يُستعمل جدول `bnk_events`).
