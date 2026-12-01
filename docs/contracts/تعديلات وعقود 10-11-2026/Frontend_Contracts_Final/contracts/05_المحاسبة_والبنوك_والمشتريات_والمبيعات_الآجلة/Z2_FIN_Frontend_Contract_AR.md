# عقد الواجهة — Z2_FIN (الفجوات المالية)

القاعدة: `/api/v1` — الترويسة `Authorization: Bearer <token>` — الأخطاء بالشكل `{statusCode, code, message, ...}`.
الأرقام المالية نصوص بأربع خانات عشرية. الوسم **BREAKING** = تغيير سلوك موجود يجب على الواجهة التعامل معه. الباقي إضافي.
ملاحظة: لم يُشغَّل أي شيء من هذا على خادم فعلي بعد؛ التحقق في briefs/Z2_FIN_TESTPLAN.md.

## 1) التحويل البنكي بعملتين (فرق العملة)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| POST | `/banking/transfers/actions/preview-fx` | `bnk.transfer.view` |
- الطلب: نفس جسم إنشاء التحويل `{from_bank_account_id|from_gl_account_id, to_bank_account_id|to_gl_account_id, amount, transfer_date, exchange_rate?}`.
- الرد 200: `{cross_currency, from_currency, to_currency, base_currency, amount, exchange_rate, to_amount, from_ledger_rate, to_ledger_rate, base_from, base_to, fx_gain_loss, kind: none|gain|loss|unknown, is_stale, message}`. لا يحفظ شيئاً. `kind=unknown` يعني لا يوجد سعر صرف في الدفتر لإحدى العملتين.
- `GET /banking/transfers` و`GET /banking/transfers/:id` يعيدان حقولاً جديدة: `fx_base_currency, fx_from_rate, fx_to_rate, fx_base_from, fx_base_to, fx_gain_loss, fx_is_stale`.
- اعتماد التحويل (`POST /banking/transfers/:id/actions/approve`) بعملتين كان يفشل بخطأ عدم توازن القيد؛ الآن يُرحَّل بنجاح مع سطر ربح/خسارة فروقات عملة.
- أخطاء: 422 عند غياب سعر الصرف.
- اقتراح واجهة: زر "معاينة" قبل الإرسال يعرض الربح/الخسارة.

## 2) ارتداد الشيك يعيد فتح الفاتورة
`POST /cheques/:id/actions/bounce` — صلاحية `chq.check.bounce`
- الطلب: `{reason_code, note?, reopen_invoices?: boolean}`؛ الافتراضي `reopen_invoices=true` (سلوك جديد). `false` = السلوك القديم (إبقاء الالتزام معلقاً).
- الرد: عرض الشيك السابق + `reopened_invoices: [{allocation_id, invoice_id, invoice_number, amount}]` + `reopen_mode: reopen|park` + `lifecycle_next_step` = `replace_cheque` عند إعادة الفتح.
- الأثر: تنخفض `paid_amount` للفاتورة وتعود حالة الدفع (غير مدفوعة/جزئية)، قيد عكسي بكامل مبلغ الشيك، حدث `payment_bounced` على الفاتورة.
- `POST /cheques/:id/actions/replace`: عند استبدال شيك مرتد بإعادة فتح يُرحَّل قيد سداد جديد ويُعاد تخصيص الفواتير المفتوحة تلقائياً. الرد يحوي `repay_entry_id`.
- أخطاء جديدة: 422 `CHQ_BOUNCE_FX_PAYMENT` (دفعة بعملة أجنبية تحتاج عكساً يدوياً)، 409 `CHQ_VOUCHER_VOIDED`.
- سندات الدفع `GET /purchasing/payments`: حقل جديد `bounced_amount` على السند، وحقل `bounced` على كل تخصيص ملغى بسبب الارتداد. `unallocated_amount` لا يشمل المبلغ المرتد (لا يمكن إعادة تخصيصه).
- جهة العميل: لا تغيير في الواجهة (استرداد فاتورة العميل عند ارتداد شيك المقبوضات موجود مسبقاً في مبيعات/نقاط البيع).

## 3) تنبيهات الشيكات بالبريد
- `GET /cheques/alerts` — عناصر السجل تضيف: `channels` ("in_app,email"), `notification_id`, `email_status` (`queued|not_configured|no_recipients|failed|null`), `email_error`, `email_delivery` (مثال `{"sent":2,"failed":1}` بحسب الإرسال الفعلي).
- `POST /cheques/alerts/actions/run` — الرد يضيف: `failed, email_queued, email_not_configured, email_no_recipients`.
- إعداد `PUT /cheques/alert-config` بقناة البريد فقط صار فعلياً (لم يعد يُسجَّل `skipped_no_channel`).
- يلزم تشغيل قناة البريد من الإعدادات (القسم 7) وضبط SMTP في الخادم؛ وإلا تظهر `email_status=not_configured` بدل ادعاء الإرسال.

## 4) الإقفال الهرمي للفترات (BR-ORG-13/14/15)
الصلاحيات: `org.period.view` (عرض)، `org.period.close` (إقفال)، `org.period.reopen` (إعادة فتح: المالك/المدير العام/المدير المالي فقط). صلاحيات الفرع تُفحص لكل فرع؛ صف المكتب الرئيسي (المجموعة) يحتاج صلاحية على مستوى المطعم.
| الطريقة | المسار | الجسم/الاستعلام |
|---|---|---|
| GET | `/organization/accounting-periods` | `?fiscal_year&period_id&branch_id&status=open|closed|reopened` — مع `period_id` تُنشأ الصفوف تلقائياً |
| GET | `/organization/accounting-periods/tree?period_id=` | شجرة الفروع كما كانت في آخر يوم من الفترة |
| GET | `/organization/accounting-periods/:id` | صف إقفال واحد |
| GET | `/organization/accounting-periods/:id/adjustments` | قيود نافذة إعادة الفتح |
| POST | `/organization/accounting-periods/:id/actions/close` | `{note?, override_pending?}` |
| POST | `/organization/accounting-periods/:id/actions/reopen` | `{reason, expected_close_date (YYYY-MM-DD), cascade?}` |
- صف الإقفال: `{id, period_id, fiscal_year, period_number, start_date, end_date, period_status, branch_id, branch_code, branch_name, is_head_office, status, closed_at, closed_by, close_note, pending_overridden, reopened_at, reopened_by, reopen_reason, reopen_expected_close_date, reopen_count, window_no, overdue}`.
- عقدة الشجرة تضيف: `parent_branch_id, open_children, can_close, children[]` (استخدم `can_close` لتفعيل الزر).
- الترتيب: الفرع الأبن يُقفل أولاً ثم الأب والمكتب الرئيسي أخيراً؛ إقفال المكتب الرئيسي = إقفال الفترة المحاسبية للشركة.
- أخطاء الإقفال: 422 `PERIOD_NOT_ENDED`، 409 `PERIOD_CHILDREN_NOT_CLOSED` (مع `children[]`)، 422 `PERIOD_HAS_PENDING_ENTRIES` (مع `entries[]`؛ تجاوز بـ `override_pending`)، 409 `PERIOD_BRANCH_ALREADY_CLOSED`، 409 `PERIOD_ALREADY_CLOSED`، 403 `PERMISSION_DENIED`.
- أخطاء إعادة الفتح: 409 `PERIOD_NOT_CLOSED`، 409 `PERIOD_PARENT_CLOSED` (مع `parents[]`؛ أرسل `cascade=true` لفتح الآباء)، 422 `REOPEN_DATE_INVALID` (التاريخ بين اليوم وحد `period_reopen_max_days`)، 422 `REOPEN_REASON_REQUIRED`، وقد تظهر 409 `PERIOD_LOCKED` من نافذة السماح المحاسبية عند فتح فترة الشركة.
- تقرير التسويات: `{closure_id, windows:[{window_no, from, to, entries[], total}], open_window_entries[]}` — القيود المنشأة أثناء نافذة إعادة الفتح.
- الترحيل في فرع مُقفل يعيد 409 `PERIOD_CLOSED` مع `branch_id` (أي شاشة ترحيل/قيد يجب أن تعرض الرسالة).
- إعدادات `GET/PATCH /organization/settings`: حقلان جديدان `hierarchical_close_enforced` (boolean، الافتراضي true) و`period_reopen_max_days` (1–365، الافتراضي 14).
- إشعارات جديدة: `org.period.branch_closed`, `org.period.reopened`, `org.period.reopen_overdue`.
- **BREAKING:** `POST /accounting/periods/:id/actions/close` يعيد 409 `PERIOD_BRANCHES_NOT_CLOSED` مع `branches[]` ما لم تُقفل كل الفروع (أو تُعطَّل `hierarchical_close_enforced`). ويُسجَّل إقفال/فتح الفترة هناك أيضاً في صف المكتب الرئيسي.

## 5) Idempotency-Key على دفعات الموردين (BREAKING)
- `POST /purchasing/payments` و`POST /purchasing/invoices/:id/payments`: الترويسة `Idempotency-Key` إلزامية (8–100 حرفاً، يُنصح UUID) — كما كانت: 400 `IDEMPOTENCY_KEY_REQUIRED`.
- `POST /purchasing/payments/:voucherId/void` و`POST /purchasing/invoices/:id/allocate`: الترويسة اختيارية (جديد).
- الرد يحمل الترويسة `Idempotency-Replayed: true|false`. التكرار بنفس المفتاح والجسم يعيد الرد الأول نفسه دون تنفيذ جديد (يجب على الواجهة تعريض هذه الترويسة عبر CORS إن لزم).
- **BREAKING:** نفس المفتاح مع جسم مختلف صار 409 `IDEMPOTENCY_KEY_REUSED` (كان 422). طلب قيد التنفيذ بنفس المفتاح: 409 `IDEMPOTENCY_IN_PROGRESS` (أعد المحاولة بعد ثانيتين). الطلب الفاشل يحرر المفتاح. صلاحية المفتاح 7 أيام.
- توليد المفتاح: مفتاح جديد لكل "نية دفع" (عند فتح النموذج) ويُعاد استخدامه عند النقر المزدوج/إعادة المحاولة بعد انقطاع الشبكة، لا لكل نقرة.

## 6) إرسال كشف الحساب بالبريد (BREAKING)
`POST /sales/customers/:id/statement/send` — `sal.statement.export` — الجسم `{email?, format?, date_from?, date_to?}` كما كان.
- نجاح: 200 `{status:"sent", email, provider}`.
- **BREAKING:** الفشل لم يعد 200 مع `status:"failed"`. الآن:
  - 503 إذا كانت خدمة البريد غير مضبوطة، أو 502 إذا فشل التسليم، بالجسم `{code:"SAL_STATEMENT_EMAIL_FAILED", reason_code:"EMAIL_SERVICE_NOT_CONFIGURED"|"EMAIL_DELIVERY_FAILED"|..., message, detail, email, provider, send_id}`.
  - يبقى سجل المحاولة (status failed) في سجل الإرسال.
  - 422 `SAL_STATEMENT_NO_EMAIL` كما كان.

## 7) قنوات الإشعار: البريد و Push (FCM / APNs)
صلاحية الإعدادات `ntf.settings.configure` (على مستوى المطعم). كل قناة معطلة حتى تُضبط وتُفعَّل.
| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/notifications/channels` | `[ {channel: email|fcm|apns, is_enabled, configured, ready, config, secret_set, secret_masked, missing[], last_test_at, last_test_ok, last_test_error, updated_at} ]` |
| PUT | `/notifications/channels/:channel` | `{is_enabled?, config?, secret?}` |
| POST | `/notifications/channels/:channel/test` | `{token?, platform?, to?, dry_run?}` ← `{channel, ok, mode, detail, error}` |
| GET | `/notifications/deliveries` | `?status=pending|sent|failed|skipped|dead&channel=email|push&user_id&page&limit` ← `{items, total, page, limit, counts}` |
| POST | `/notifications/deliveries/actions/process` | تشغيل العامل الآن |
| POST | `/notifications/deliveries/:id/actions/retry` | إعادة محاولة |
| GET | `/notifications/devices` | أجهزة المستخدم الحالي (تسجيل الدخول فقط) |
| POST | `/notifications/devices` | `{platform: android|ios|web, token, provider?: fcm|apns, app_id?, device_label?}` |
| DELETE | `/notifications/devices/:id` | حذف جهاز المستخدم |
- إعداد FCM: `config={project_id}` و`secret` = نص JSON لحساب الخدمة. APNs: `config={team_id,key_id,bundle_id,environment:"production"|"sandbox"}` و`secret` = المفتاح `.p8`. البريد: لا إعداد (SMTP في بيئة الخادم)؛ يُفعَّل فقط.
- السر يُخزَّن مشفراً ولا يعود في أي رد (`secret_set` و`secret_masked` فقط).
- أخطاء: 503 `NTF_SECRET_KEY_MISSING` (مفتاح التشفير غير مضبوط في الخادم)، 422 `NTF_CHANNEL_INCOMPLETE` (تفعيل قناة ناقصة، مع `missing[]`)، 404 قناة غير معروفة.
- `GET /notifications/preferences` يضيف لكل فئة `available: {email, push}`؛ و`PUT /notifications/preferences` يحفظ تفضيلات البريد/Push فعلاً (كانت تُجبر على false). أخفِ مفتاح القناة عندما `available.<قناة>=false`.
- حالات التسليم: `pending` في الطابور، `sent`، `failed` (ستُعاد: 1/5/30/120/360 دقيقة)، `dead` (بعد 5 محاولات)، `skipped` مع `last_error` = `NO_EMAIL` أو `NO_DEVICE` أو `CHANNEL_NOT_CONFIGURED`. لا تُعرض أبداً كمرسلة.
- التطبيقات الأصلية: سجّل رمز الجهاز بعد الدخول وأرسل `DELETE` عند تسجيل الخروج. الرموز غير الصالحة تُعطَّل تلقائياً.
- إشعارات الزبون عبر القنوات المباشرة (DRC) تبقى بسلوك تجريبي (تسجيل فقط) إلى أن تُضبط FCM/APNs ثم تُرسَل فعلياً.

## ما لم يُنفَّذ / قيود
- لا فحص لسنة مالية مغلقة رسمياً عند إعادة فتح فرع (يبقى الترحيل ممنوعاً بإقفال السنة).
- ارتداد شيك دُفع بعملة أجنبية يحتاج عكساً يدوياً.
- فقدان الاستجابة بعد اعتماد الدفعة وقبل تخزين رد المفتاح يترك المفتاح "قيد التنفيذ" حتى انتهاء صلاحيته؛ تحقق من قائمة السندات قبل استخدام مفتاح جديد.
- لم يُجرَّب مزودا FCM/APNs على خوادم حقيقية.
