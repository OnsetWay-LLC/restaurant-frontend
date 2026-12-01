# عقد الواجهة — T2_TAX_RETURN (الإقرار الضريبي الداخلي: قوالب بيانات ومتعدد الدول)

القاعدة: `/api/v1/accounting` — الترويسة `Authorization: Bearer <token>` — الأخطاء بالشكل `{statusCode, code, message, ...}`.
الأرقام المالية نصوص بأربع خانات عشرية. الوسم **BREAKING** = تغيير سلوك موجود يجب على الواجهة التعامل معه، والباقي إضافي.
**هذا العقد يحل محل الأقسام ذات الصلة من `ACC_TaxReturn_Contract_AR.md`** (المسارات القديمة باقية كما هي).
ملاحظة: لم يُشغَّل أي شيء على خادم فعلي بعد؛ خطة الاختبار في `briefs/T2_TAX_RETURN_TESTPLAN.md`. الإقرار **داخلي** ولا يُرسل لأي جهة: كل رد يحمل `official_filing:false` و`notice`.

## 0) فكرة التغيير
الإقرار صار **بيانات لا كود**: قالب (Template) لكل دولة/ضريبة يحدد الخانات ومصدر كل خانة ومعادلاتها وقاعدة الاستحقاق. القوالب المرفقة: `JO_GST` (النموذج الرسمي CED:PR15.F12، ٣٦ خانة)، `JO_SPECIAL` (النموذج الرسمي F22، ١٥ خانة)، `GENERIC_VAT` (مسودة لأي دولة، ZZ). `form` في كل المسارات القديمة صار **رمز قالب** (كان JO_GST/JO_SPECIAL فقط).
مصدر كل خانة يظهر في `value.source / tax.source`: `ledger | documents | prior_return | manual | defaulted | formula | needs_input`. `needs_input` صارت نادرة (فقط لما لا توجد بيانات في النظام أصلاً، مثل مبلغ الاسترداد المطلوب).
**المحاسب يجب أن يقارن الخانات مع بوابة الدائرة قبل التقديم:** ترقيم الخانات ٨–١٣ و١٩ لم يمكن تأكيده من نص الملف الرسمي (تحقق جزئي)؛ كل خانة تحمل `verification`: `official_text` (نص رسمي) | `sample_return` (حسب نموذج الفريق) | `user` (من إعداد المستخدم). اعرض هذا الوسم بجانب الخانة. القالب قابل للنسخ والتعديل إذا اختلف الترقيم.

## 1) الصلاحيات الجديدة (seed 100)
`acc.tax-template.view|manage` (القوالب والأنظمة الضريبية والنسب)، `acc.tax-customs.view|manage` (البيانات الجمركية)، `acc.tax-adjustment.manage` (التسويات)، `acc.tax-setup.manage` (تصنيف المجموعات الضريبية والضريبة الخاصة)، `acc.tax-lock.release` (فك قفل الفترة). القراءة العامة للإقرار تبقى `acc.trial-balance.view`، والإعداد `acc.period.update`، والاعتماد `acc.period.approve`. عمليات تغيير القوالب والإعداد وفك القفل تتطلب دوراً على مستوى المطعم كله (وإلا 403 `SCOPE_OUT_OF_BOUNDS`).

## 2) الإقرار نفسه (مسارات قديمة، سلوك محدّث)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/tax-returns/preview?form&from&to&book_branch_id&branch_id` | `acc.trial-balance.view` |
| GET | `/tax-returns?book_branch_id&form_code&status` · `/tax-returns/:id` | `acc.trial-balance.view` |
| PUT | `/tax-returns/draft` `{form, from, to, book_branch_id?, branch_id?, manual_inputs}` | `acc.period.update` |
| POST | `/tax-returns/:id/actions/approve` | `acc.period.approve` |
| POST | `/tax-returns/:id/actions/amend` | `acc.period.update` |
| POST | `/tax-returns/:id/actions/record-filing` `{reference}` | `acc.period.update` |
| POST | `/tax-returns/:id/actions/record-payment` `{amount, paid_on, reference?}` | `acc.period.update` — جديد |
| POST | `/tax-returns/:id/actions/refresh-template` | `acc.period.update` — جديد (مسودة فقط) |
| PUT | `/tax-input-reviews` `{items:[{document_type: invoice\|supplier_return\|customs_declaration, document_id, status, reason?}]}` | `acc.period.update` |
| GET | `/tax-input-reviews/pending?from&to` | `acc.trial-balance.view` |
- الرد الموحد: `{return, computed, due_date_estimate, due_date, template:{code,version,name_ar,name_en,official_form_code,country_code}, payment, late_penalty, official_filing:false, notice}` (الحقول `due_date, template, payment, late_penalty` **جديدة**).
- `computed`: `{form_code, boxes[], net_payable, complete, warnings[], missing[], template, output_ledger?}`. كل خانة: `{key, label, label_ar, label_en, official_no, verification, section, memo?, value?:{amount,source}, tax?:{amount,source}, required_source?, rates?[]}` (الحقول بعد `label` **جديدة**؛ للإقرارات المعتمدة قبل هذه النسخة قد تغيب).
- `payment` (للمعتمد فقط): `{state: unpaid|partial|paid|refund_due|nothing_due, net_payable, paid_amount, remaining, paid_on, payment_reference}`. `late_penalty` تقدير فقط: `{days_late, weeks_late, amount, rate_per_week, source}` (٤ بالألف عن كل أسبوع أو جزء منه حسب قاعدة القالب)، لا يُرحَّل أي قيد.
- `manual_inputs`: مفاتيحها خانات القالب. خانة غير موجودة 400 `UNKNOWN_BOX`، رقم غير صالح 400 `INVALID_AMOUNT`.
- **BREAKING** — خانات كانت `needs_input` صارت تُحسب من النظام (المبيعات المعفاة/الصفرية/الصادرات/غير الخاضعة، الاستيراد والجمارك، التسويات، الرصيد الدائن المرحّل). نتيجة ذلك `complete` يصير `true` في حالات كانت تُمنع من الاعتماد سابقاً. اعرض `warnings` بوضوح.
- **BREAKING** — الاعتماد يُنشئ **قفلاً** على الفترة (القسم 8)؛ الحفظ على فترة متقاطعة مع إقرار آخر 409 `TAX_PERIOD_OVERLAPS_RETURN`، وعلى فترة مقفلة 409 `TAX_PERIOD_LOCKED`. التعديل (amend) مستثنى من قفل الإقرار الذي يعدّله.
- **BREAKING** — `PUT /tax-input-reviews` على مستند تاريخه داخل فترة مقفلة 409 `TAX_PERIOD_LOCKED`.
- الاعتماد: 422 `TAX_RETURN_INCOMPLETE` مع `missing[]` و`warnings[]` عند وجود خانة بلا مصدر أو فحص مانع في القالب. الاعتماد بنفس منشئ المسودة 403 `SELF_APPROVAL_NOT_ALLOWED` ما لم يسمح الإعداد.
- تحذير `TEMPLATE_NEWER_AVAILABLE` في مسودة مرتبطة بنسخة قالب أقدم: اعرض زر "تحديث القالب" (`refresh-template`). الإقرار المعتمد يحتفظ بنسخة القالب التي حُسب بها.
- `record-payment`: 409 `TAX_RETURN_NOT_APPROVED`، 409 `NOTHING_TO_PAY`، 422 `PAYMENT_EXCEEDS_DUE`، 422 `INVALID_DATE` (تاريخ مستقبلي). المبالغ تتراكم.
- `pending` يضم الآن إقرارات جمركية بانتظار القرار (`document_type: customs_declaration`).

## 3) الإخراج الرسمي: PDF / Excel / Word / CSV / معاينة
`GET /tax-returns/:id/output` — صلاحية `acc.trial-balance.view`
- استعلام: `format=pdf|xlsx|docx|csv|html` (الافتراضي pdf)، `lang=ar|en`، `detail=form|full` (الكامل يضيف أوراق: التنبيهات، المبيعات حسب النسبة، التسوية مع الدفتر)، `orientation`، `autoprint=true`، `allow_html_fallback=true`.
- الرد: الملف مباشرة (`Content-Disposition`)، ترويسات `X-Report-Export-Id, X-Report-Sha256, X-Report-Engine, X-Report-Format`. يسجَّل حدث `exported` في سجل الإقرار.
- المحتوى: ترويسة المنشأة (R1)، النموذج والفترة والاستحقاق والحالة، الخانات مجمّعة بالأقسام برقمها الرسمي ومصدرها، صافي الضريبة المستحقة/المستردة في صف المجموع، بصمة الاعتماد، وعبارة أنه إقرار داخلي. التخطيط جدول الترويسة العام وليس نسخة طبق الأصل لشكل النموذج الحكومي.
- الأخطاء: 422 `FORMAT_DISABLED`، 503 `PDF_ENGINE_UNAVAILABLE` (مع `allow_html_fallback`). `GET /tax-returns/:id/export` (CSV القديم) باقٍ.

## 4) الاستحقاقات، سجل التدقيق، سلسلة التعديل، التسوية
| الطريقة | المسار | الناتج |
|---|---|---|
| GET | `/tax-filing/calendar?year&template_code&book_branch_id?` | `{template, year, period_months, anchored_on, periods:[{from,to,due_date,state: not_started\|draft\|approved\|filed\|paid\|superseded, return_id, net_payable, days_to_due, overdue, late_penalty}]}`؛ الفترات على تاريخ بداية الفترة في إعداد المالك؛ 422 `TAX_PERIOD_NOT_CONFIGURED` إن لم تُحدد مدة الفترة |
| GET | `/tax-returns/:id/events` | `{items:[{event, actor, occurred_at, details}]}` — created, draft_saved, template_refreshed, approved, superseded, amendment_started, filing_recorded, payment_recorded, lock_released, exported |
| GET | `/tax-returns/:id/chain` | سلسلة الإقرار الأصلي ثم تعديلاته `{items:[{id, return_type, status, amends_id, net_payable, snapshot_hash, filing_reference}]}` |
| GET | `/tax-returns/:id/diff?against=` | الفروق بين الإقرار وما يعدّله (أو `against`): `{changes:[{box,label_en,label_ar,column,before,after,delta}], net_payable:{before,after,delta}}`؛ 422 `NO_COMPARISON_TARGET` |
| GET | `/tax-filing/reconciliation?form&from&to&book_branch_id?&branch_id?` | `{template, period, rows:[{key: output_tax\|input_tax\|net_sales\|net_for_period, label_ar, label_en, ledger, return, difference, status: matched\|differs, note_en}], output_ledger, basis: snapshot\|live, complete, warnings}` |
- التسوية للإقرار المعتمد تقارن **لقطة الإقرار** بدفتر الأستاذ الآن (`basis=snapshot`) فيظهر أي تغيير بعد التقديم. الفرق ليس خطأً بحد ذاته: الملاحظة `note_en` تقول أين يُبحث (تقريب فواتير، مستندات غير مراجعة، قيود يدوية على حساب الضريبة).

## 5) القوالب والأنظمة الضريبية (دول متعددة)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/tax-template-catalog` | view — مصادر البيانات (٢٦)، الدوال، أنواع الخلايا |
| GET / POST | `/tax-regimes` (`?country_code&tax_kind`) | view / manage — جسم الإنشاء `{code, country_code, tax_kind: vat\|gst\|sales_tax\|special\|withholding\|other, name_ar, name_en, tax_name_ar, tax_name_en, authority_ar?, authority_en?, notes?}` |
| GET / PATCH | `/tax-regimes/:id` | view / manage |
| POST | `/tax-regimes/:id/rates` `{code, name_ar, name_en, treatment: standard\|reduced\|zero_rated\|exempt\|special, rate_value, effective_from, effective_to?, source?}` | manage — النسبة المفتوحة السابقة بنفس الرمز تنتهي قبل تاريخ البداية بيوم |
| DELETE | `/tax-regimes/:id/rates/:rateId` | manage |
| GET | `/tax-templates?status&country_code&code` · `/tax-templates/:id` | view — `:id` يعيد `{template, issues}` |
| GET | `/tax-templates/available?branch_id&on` | `acc.trial-balance.view` — النماذج المتاحة للفرع: تعيين الفرع ثم تعيين الدولة ثم كل القوالب الفعالة لدولة الفرع (`via`) |
| POST | `/tax-templates` | manage — مسودة نسخة ١ |
| PUT | `/tax-templates/:id` | manage — مسودة فقط |
| DELETE | `/tax-templates/:id` | manage — مسودة غير مستخدمة |
| POST | `/tax-templates/:id/actions/clone` `{new_code?, name_ar?, name_en?, country_code?}` | manage — بدون `new_code` = نسخة مسودة جديدة من نفس الرمز؛ معه = قالب جديد (كل خاناته `verification=user`) |
| POST | `/tax-templates/actions/validate` (جسم قالب) · `/tax-templates/:id/actions/validate` | view — `{valid, issues:[{severity: error\|warning, code, box?, message}]}` دون حفظ |
| POST | `/tax-templates/:id/actions/preview` `{from, to, book_branch_id?, branch_id?, manual_inputs?, sample_facts?}` | view — يشغّل القالب على دفاتر الفترة (لا يحفظ) أو على `sample_facts` مخترعة لاختبار المعادلات؛ الرد `{mode: books\|sample, issues, result:{boxes, net_payable, complete, warnings, missing}, facts}` |
| POST | `/tax-templates/:id/actions/activate` · `/archive` | manage — التفعيل يؤرشف النسخة الفعالة السابقة |
| GET / POST / DELETE | `/tax-template-assignments` (`{template_code, country_code?, branch_id?, effective_from, effective_to?, note?}`) | view / manage |
- جسم القالب: `{regime_code?, country_code, tax_kind, name_ar, name_en, official_form_code?, period_months (1,2,3,4,6,12 أو null), due_date_rule:{type: end_of_month_after\|days_after_period_end\|months_after_same_day, months?, days?}, penalty_rule?:{rate_per_week, max_fraction?, source?}, net_payable_expr, carry_box?, checks:[{code, expr, message_ar, message_en, blocking}], boxes:[{key, section: sales\|purchases\|totals\|adjustments, sort_order?, label_ar, label_en, memo?, official_no?, verification?, value?: CellSpec, tax?: CellSpec, manual_group?, help_ar?, help_en?}]}`.
- `CellSpec`: `{kind: data\|formula\|manual\|prior\|constant, source?, params?:{rates?: [16]\|"other"\|"all", target?: inventory\|asset\|expense}, expr?, prior_box?, prior_col?, prior_fallback?: gl_opening_credit\|zero, constant?, default?, required_source?, allow_override?}`.
- لغة المعادلات (آمنة، بدون eval): `V("خانة")` قيمة، `T("خانة")` ضريبة، `SUMV(...)`، `SUMT(...)`، `MAX MIN ABS ROUND(x, n) IF(c, a, b) POS NEG`، والعمليات `+ - * / && || ! < <= > >= == !=`. حد ٢٠٠٠ حرف. أخطاء الصياغة تظهر في `issues` برمز مثل `UNEXPECTED_TOKEN`, `UNKNOWN_REFERENCE`, `CIRCULAR_REFERENCE`, `UNKNOWN_SOURCE`, `RATE_CLAIMED_TWICE`.
- أخطاء: 422 `TEMPLATE_INVALID` (مع `issues`)، 409 `TEMPLATE_NOT_DRAFT / TEMPLATE_CODE_EXISTS / DRAFT_EXISTS / TEMPLATE_IN_USE / TEMPLATE_ARCHIVED`، 404 `TEMPLATE_NOT_FOUND / TEMPLATE_NOT_ACTIVE`، 422 `EVALUATION_FAILED / SAMPLE_FACTS_INVALID`، 409 `REGIME_CODE_EXISTS / RATE_ALREADY_EXISTS`، 422 `REGIME_NOT_FOUND`.
- اقتراح واجهة: محرر قالب بجدول خانات + زر "تحقق" + زر "تجربة" (معاينة على فترة) ثم "تفعيل"؛ قائمة "النماذج المتاحة للفرع" عند فتح إقرار جديد.

## 6) السجل الجمركي (الخانات 3 و4 و5 وخانات الاستيراد في الضريبة الخاصة)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/tax-customs?book_branch_id&from&to&status&declaration_type&q` | `acc.tax-customs.view` |
| GET | `/tax-customs/:id` | `{declaration, lines[], review:{status,reason}, totals}` |
| POST / PUT | `/tax-customs` · `/tax-customs/:id` (مسودة فقط) | `acc.tax-customs.manage` |
| DELETE | `/tax-customs/:id` (مسودة) | manage |
| POST | `/tax-customs/:id/actions/post` · `/void` `{reason}` | manage |
- الجسم: `{declaration_no, declaration_type: import\|imported_service\|export, declaration_date, branch_id?, customs_center?, supplier_name?, supplier_country?, currency_code?, foreign_amount?, exchange_rate?, tax_deferred?, deferral_decision_ref?, deferred_until?, pur_invoice_id?, notes?, lines:[{description?, hs_code?, treatment: standard\|zero_rated\|exempt, tax_group_code?, tax_rate?, value, duty_amount?, tax_amount?, special_group_id?, special_tax_amount?, target?: inventory\|asset\|expense}]}`. إن غابت `tax_amount` في سطر خاضع تُحسب `value × tax_rate`.
- الإقرار لا يخصم ضريبة الجمارك قبل قرار المحاسب: `PUT /tax-input-reviews` بـ `document_type=customs_declaration` و`eligible`. قبله: تحذير `CUSTOMS_DOCUMENTS_NOT_REVIEWED` ويُمنع الاعتماد. الاستيراد المؤجل (`tax_deferred`) يظهر في خانة المؤجل ولا يُخصم (`IMPORTS_TAX_DEFERRED_NOT_DEDUCTED`). التصدير مجرد إثبات (`EXPORT_CUSTOMS_DECLARATIONS`) وخانة الصادرات تؤخذ من المبيعات.
- أخطاء: 409 `CUSTOMS_NO_EXISTS / CUSTOMS_NOT_DRAFT / CUSTOMS_NOT_POSTED`، 422 `CUSTOMS_TAX_REQUIRED / CUSTOMS_TAX_ON_NON_TAXABLE / DEFERRAL_ONLY_FOR_IMPORTS / SPECIAL_GROUP_REQUIRED / SPECIAL_GROUP_NOT_FOUND`، 409 `TAX_PERIOD_LOCKED`.
- السجل لا يُنشئ قيداً محاسبياً ولا فاتورة مشتريات؛ هو مصدر الإقرار فقط.

## 7) التسويات، تصنيف المجموعات الضريبية، الضريبة الخاصة
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET / POST | `/tax-adjustments` `{template_code, direction: in_favour_registrant\|in_favour_department, adjustment_date, amount, reason, reference?, book_branch_id?, branch_id?}` | `trial-balance.view` / `acc.tax-adjustment.manage` |
| POST | `/tax-adjustments/:id/actions/void` `{reason}` | adjustment.manage |
| GET / PUT | `/tax-setup/return-classes` `{items:[{tax_group_code, return_class: standard\|zero_rated\|export\|non_taxable\|exempt\|null, note?}]}` | view / `acc.tax-setup.manage` — `null` يحذف التصنيف؛ 422 `CLASS_CONTRADICTS_TREATMENT` لمجموعة خاضعة تُصنَّف غير خاضعة |
| GET / POST | `/tax-setup/special-groups` `{code, name_ar, name_en, calc_method: ad_valorem\|specific, unit?, rate_value, effective_from, country_code?, reference?}` | view / setup.manage |
| GET / PATCH | `/tax-setup/special-groups/:id` | view / setup.manage |
| POST | `/tax-setup/special-groups/:id/rates` `{rate_value, effective_from, reference?}` | setup.manage |
| GET | `/tax-setup/special-tags?scope=menu_item\|inventory_item&special_group_id&state=tagged\|untagged&q&page&page_size` | view |
| PUT | `/tax-setup/special-tags` `{scope, item_ids[], special_group_id\|null}` | setup.manage — وسم جماعي؛ `null` يزيل الوسم |
| GET / PUT | `/tax-setup/settings` `{enforce_period_lock}` | view / setup.manage |
- التسويات: ما كان يُدخَل يدوياً في الخانتين ١٢/١٣ صار من هذا السجل (تُجمع الحركات الفعالة للفترة). الحركة الملغاة تبقى للتدقيق.
- تصنيف المجموعات: يحدد أين تذهب مبيعات المجموعة (صفري / صادرات / خارج النطاق / معفى). مجموعة بلا تصنيف تُعرض بمعاملتها؛ يظهر `ZERO_RATED_MAY_INCLUDE_EXPORTS` ما لم يُصنَّف شيء كصادرات. سطور بلا مجموعة ضريبية تُستبعد (`SALES_LINES_WITHOUT_TAX_GROUP`).
- الضريبة الخاصة على المشتريات والمبيعات **تقديرية**: نسبة المجموعة × القيمة (أو المبلغ × الكمية للنوعية) ويُعلَّم ذلك بـ `SPECIAL_TAX_ESTIMATED_FROM_RATES`؛ للمستوردات يُؤخذ المبلغ المدوّن بالبيان الجمركي.

## 8) قفل الفترة بعد الاعتماد
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/tax-filing/locks?book_branch_id?&state=active\|released\|all` | `{items:[{id,template_code,period_from,period_to,return_id,locked_at,released_at,release_reason}], enforced}` |
| GET | `/tax-filing/locks/check?date&book_branch_id?` | `{locked, locks[]}` |
| POST | `/tax-filing/locks/:id/actions/release` `{reason}` | `acc.tax-lock.release` |
- يُنشأ القفل عند الاعتماد ويتحرر عند اعتماد إقرار معدِّل أو بفك صريح (409 `LOCK_ALREADY_RELEASED`). يمنع: إقراراً ثانياً على نفس الأيام، وإضافة/تعديل/إلغاء بيان جمركي، وتسوية، وقرار مراجعة مستند داخل الفترة (409 `TAX_PERIOD_LOCKED` مع `locks[]`). فك القفل لا يغيّر الإقرار المعتمد.
- **غير مفعّل على ترحيل القيود اليومية**: الترحيل في فترة إقرار معتمد ما زال ممكناً (انظر القائمة المؤجلة). استخدم `locks/check` لإظهار تنبيه في الواجهة.
- إيقاف القفل كلياً: `PUT /tax-setup/settings {"enforce_period_lock": false}`.

## 9) قائمة المؤجل / الحدود المعروفة
1. ترقيم الخانات ٨–١٣ و١٩ من نموذج F12 غير مؤكد من النص الرسمي (انظر الصفحة 0)؛ التأكد من البوابة قبل التقديم.
2. قفل الفترة غير مربوط بترحيل القيود (`FiscalService.assertDatePostable`)؛ الدالة `TaxPeriodLockService.assertDateOpen` جاهزة لوحدات أخرى.
3. السجل الجمركي لا يرحّل قيوداً ولا ينشئ فاتورة مشتريات.
4. الضريبة الخاصة للمشتريات والمبيعات تقديرية من نسب المجموعات؛ لا تحويل وحدات للكمية.
5. غرامة التأخير تقدير للعرض فقط، والسداد يُسجَّل يدوياً (بلا ربط بسندات الصرف).
6. لا مهام مجدولة: الاستحقاق والتأخر يُحسبان عند القراءة.
7. تخطيط ملف الإخراج هو جدول الترويسة العام (N3/R1) وليس نسخة من شكل النموذج الحكومي.
8. لم يُجرَّب البناء والـlint وتشغيل الخادم الحقيقي في هذه الجلسة (التفصيل في `src/modules/accounting/tax-engine/NOTES.md`).
