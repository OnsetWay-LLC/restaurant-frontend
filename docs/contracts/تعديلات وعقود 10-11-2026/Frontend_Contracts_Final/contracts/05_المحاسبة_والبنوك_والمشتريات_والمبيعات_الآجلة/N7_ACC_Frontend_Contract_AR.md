# عقد الواجهة - N7_ACC: الأصول الثابتة، قواعد الترحيل، مراكز التكلفة

تاريخ: 2026-11-09 | البادئة: `/api/v1/accounting` | كل المسارات محمية بـ JWT + صلاحيات | **كل التغييرات إضافية (additive)، لا يوجد أي BREAKING.** لم يتغير أي مسار أو رمز خطأ أو مفتاح ربط حسابات موجود.

القواعد العامة: المبالغ نصوص بأربع خانات عشرية (`"183.3333"`)، التواريخ `YYYY-MM-DD`، الشهور `YYYY-MM`. الأخطاء بالشكل `{ "code": "...", "message": "..." }` (422 قاعدة عمل، 409 تعارض، 403 صلاحية/نطاق، 404). حدود الفرع: دفاتر الفروع تُكتب من المحاسب المعيّن على الفرع أو المدير المالي (CFO)؛ المحاسب على مستوى المطعم يقرأ كل الدفاتر ويكتب في دفتر الأم فقط (قاعدة ACC-ENT القائمة، الخطأ `ACC_BOOK_READ_ONLY`).

## 1) الصلاحيات الجديدة
| الصلاحية | الاستخدام | الأدوار |
|---|---|---|
| `acc.fixed_asset.view` | عرض السجل والتقارير | المالك، المدير العام، CFO، المحاسبون، مدير الفرع، المدقق |
| `acc.fixed_asset.create` | تسجيل أصل | المالك، المدير العام، CFO، المحاسبون |
| `acc.fixed_asset.update` | تعديل، تعديل التكلفة، طلب/إلغاء استبعاد | نفسه |
| `acc.fixed_asset.approve` | اعتماد/رفض الاستبعاد (مدير مالي) | المالك، المدير العام، CFO فقط |
| `acc.fixed_asset.depreciate` | تشغيل الإهلاك وإعداداته | المالك، المدير العام، CFO، المحاسبون |
| `acc.fixed_asset.configure` | فئات الأصول وحساباتها | نفسه |
| `acc.posting-rules.view` / `.configure` | قواعد الترحيل | view: كل ما سبق + مدير الفرع + المدقق؛ configure: المالك، المدير العام، CFO، المحاسبون |
| `acc.cost_center.view` / `.manage` / `.tag` / `.report` | مراكز التكلفة | view و report للجميع المذكورين؛ manage و tag للمالك، المدير العام، CFO، المحاسبين |

## 2) الأصول الثابتة (`/accounting/fixed-assets`)
| الطريقة | المسار | الصلاحية | ملاحظات |
|---|---|---|---|
| GET | `/categories?book_branch_id=` | view | قائمة الفئات |
| POST | `/categories` | configure | `{book_branch_id, code, name_ar, name_en?, default_method?, default_life_months?, asset_account_id, accumulated_account_id, expense_account_id, gain_loss_account_id?}` -> 201 |
| PATCH | `/categories/:id` | configure | الحسابات تُقفل بعد أول إهلاك مرحَّل |
| GET / PATCH | `/settings` | view / depreciate | `{depreciation_job_enabled, detail_policy: "per_branch"\|"per_asset", job_day 1..28}` |
| GET | `/depreciation-runs` , `/depreciation-runs/:id` | view | سجل التشغيلات والقيود |
| POST | `/depreciation-runs` | depreciate | `{period_month:"2026-09", branch_id?, dry_run?}` -> 200. `dry_run:true` يعرض `preview` بلا ترحيل |
| GET | `/disposals?status=` | view | طلبات الاستبعاد |
| POST | `/disposals/:id/actions/approve` | approve | `{note?}` يرحّل القيد |
| POST | `/disposals/:id/actions/reject` | approve | `{note?}` |
| POST | `/disposals/:id/actions/cancel` | update | `{note?}` |
| GET | `/reports/register?as_of&branch_id&category_id` | view | التكلفة والمجمع والقيمة الدفترية + مجاميع |
| GET | `/reports/register/export` | view | CSV (UTF-8 مع BOM) |
| GET | `/reports/forecast?from_month&to_month&branch_id` | view | الإهلاك المخطط لكل شهر وفرع |
| GET | `/` | view | `?branch_id&category_id&status&q&page&limit` -> `{items,total,page,limit}` |
| POST | `/` | create | `{branch_id, category_id, name, acquisition_date, in_service_date?, acquisition_cost, salvage_value?, useful_life_months?, depreciation_method?, declining_factor?, cost_center_id?, serial_no?, reference?, description?, acquisition_posting?:{offset_account_id}}` -> 201 مع جدول الإهلاك كاملاً |
| GET | `/:id` | view | الأصل + `schedule` + `events` + `disposals` |
| PATCH | `/:id` | update | بيانات وصفية دائماً؛ التكلفة/الطريقة/العمر/التواريخ تُقفل بعد أول إهلاك أو قيد شراء |
| GET | `/:id/schedule` | view | صفوف الجدول (`planned`/`posted`) |
| POST | `/:id/actions/adjust-cost` | update | `{amount, offset_account_id, effective_date, reason}` زيادة تكلفة موثّقة (BR-ACC-08) |
| POST | `/:id/actions/dispose` | update | `{disposal_date, proceeds?, proceeds_account_id?, reason?}` -> 201 طلب `pending` |

حالات الأصل: `active` · `fully_depreciated` · `disposal_pending` · `disposed`. طريقة الإهلاك: `straight_line` أو `declining_balance` (المعامل الافتراضي 2). الإهلاك يبدأ في شهر `in_service_date` ويُرحَّل بتاريخ آخر يوم في الشهر.
الواجهات: شاشة سجل الأصول، نموذج الأصل (مع معاينة الجدول)، شاشة تشغيل الإهلاك (معاينة ثم تنفيذ)، شاشة طلبات الاستبعاد للمدير المالي. زر الاعتماد يظهر لمن يملك `acc.fixed_asset.approve` وليس هو طالب الاستبعاد.

أخطاء مهمة: 422 `FA_SALVAGE_TOO_HIGH` · `FA_CATEGORY_BOOK_MISMATCH` · `FA_ACCOUNT_WRONG_TYPE` · `FA_PERIOD_NOT_ENDED` (لا إهلاك لشهر لم ينتهِ) · `FA_UNPOSTED_DEPRECIATION` (مع `months`) · `FA_GAIN_LOSS_ACCOUNT_MISSING` · `FA_PROCEEDS_ACCOUNT_REQUIRED` · `FA_NO_REMAINING_LIFE`؛ 409 `FA_EDIT_LOCKED_AFTER_DEPRECIATION` (استخدم adjust-cost) · `FA_NOT_EDITABLE` · `FA_NOT_DISPOSABLE` · `FA_DISPOSAL_NOT_PENDING` · `FA_CATEGORY_CODE_DUPLICATE`؛ 403 `SELF_APPROVAL_NOT_ALLOWED`.
إعادة تشغيل الإهلاك لنفس الشهر آمنة: لا يُنشأ قيد مكرر (النتيجة `assets_count: 0`). مهمة خلفية تشغّل الشهر السابق تلقائياً من اليوم `job_day`.

## 3) قواعد الترحيل (`/accounting/posting-rules`)
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/?book_branch_id&event_key&active` | view |
| POST | `/` | configure |
| GET | `/events` | view (كتالوج الأحداث؛ `wired:false` تعني أن القاعدة لا تُطبَّق بعد على ذلك الحدث) |
| POST | `/preview` | view |
| GET / PATCH | `/:id` | view / configure |
| POST | `/:id/actions/activate` , `/actions/deactivate` | configure |

جسم الإنشاء: `{book_branch_id?, event_key, name, description?, condition_json?, composite_fields?, debit_lines:[...], credit_lines:[...], activate?}`؛ السطر: `{mapping_key | account_id, weight_pct, amount_field?, description?}` (`amount_field` الافتراضي `amount`). `condition_json`: `{"has_tip": true}` أو `{"order_type":["dine_in","takeaway"]}` أو `{"amount":{"gte":100}}`. `composite_fields`: `{"total":["sales","tip"]}`.
التحقق: مجموع أوزان المدين = مجموع أوزان الدائن لكل مبلغ أساسي، وإلا 422 `POSTING_RULE_UNBALANCED`. التفعيل يعطّل تلقائياً القاعدة الأقدم ذات الحدث والدفتر والشرط نفسه. قاعدة بلا `book_branch_id` تقبل `mapping_key` فقط. عند عدم وجود قاعدة مطابقة يبقى النظام على مفاتيح الربط الثابتة (fallback)، ولا تغيير على مفاتيح `account-mappings`.
واجهة: `PostingRulesPage` + منشئ قواعد + زر "معاينة" يستدعي `/preview` بمبالغ تجريبية.

## 4) مراكز التكلفة (`/accounting/cost-centers`)
| الطريقة | المسار | الصلاحية | ملاحظات |
|---|---|---|---|
| GET | `/?view=tree\|flat&status&branch_id` | view | شجرة أو قائمة |
| POST | `/` | manage | `{branch_id?, parent_id?, code, name_ar, name_en?}` -> 201، المستوى يُحسب تلقائياً |
| GET / PATCH | `/:id` | view / manage | `PATCH {name_ar?, name_en?, status?: "active"\|"inactive"}` - لا حذف أبداً، التعطيل فقط |
| GET | `/report?from&to&branch_id&cost_center_id&include_children&include_inactive&group_by` | report | `group_by=cost_center_account` لإضافة الحسابات |
| GET | `/report/export` | report | CSV بنفس المعاملات |
| GET | `/:id/lines?from&to&page&limit` | report | سطور القيود الموسومة (تشمل الفروع التابعة) |
| GET / PUT | `/defaults` | view / manage | `PUT {account_id, branch_id?, cost_center_id}` مركز افتراضي لكل حساب |
| POST | `/defaults/apply` | manage | `{from,to}` -> `{tagged_lines}` يوسم السطور غير الموسومة، آمن للتكرار |
| DELETE | `/defaults/:id` | manage | حذف إعداد افتراضي فقط |
| PUT | `/tags` | tag | `{entry_id, tags:[{line_no, cost_center_id|null, dimension_1?, dimension_2?, project_code?}]}` |
| GET | `/tags/:entryId` | view | وسوم سطور القيد |

التقرير: لكل مركز `direct_*` (مباشر) و `total_*` (مع الأبناء): إيراد = دائن - مدين للحسابات الإيرادية، مصروف = مدين - دائن للحسابات المصروفية، `net` = الإيراد - المصروف. `untagged` يجمع السطور بلا مركز، و `totals` يساوي صافي قائمة الدخل للفترة (قيود إقفال السنة مستثناة). الوسم لا يغيّر القيد المرحَّل: يُحفظ في جدول جانبي مع سجل تغييرات.
أخطاء: 409 `COST_CENTER_CODE_DUPLICATE` · `PERIOD_CLOSED` · `ENTRY_REVERSED`؛ 422 `COST_CENTER_INACTIVE` · `COST_CENTER_BRANCH_MISMATCH` · `LINE_NOT_FOUND`.

## 5) مؤجَّل / غير مشمول
- ربط قواعد الترحيل فعلياً بمسارات POS/المبيعات/السندات (سيُركَّب من الـ backend lead؛ حتى ذلك الحين `wired:false`).
- حقل مركز التكلفة داخل نماذج المشتريات والرواتب والمصروفات (يُوسم بالمهمة اليومية أو بالإعداد الافتراضي حتى ذلك الحين).
- القيود المتكررة (FR-ACC-010)، إهلاك جزئي لنصف الشهر، انخفاض القيمة وإعادة التقييم، نقل أصل بين فروع.
- جدول `acc_cost_centers` قد يُستبدل بجدول مراكز التكلفة الخاص بـ N6_ORG؛ عقد الواجهة أعلاه يبقى كما هو.
- التصدير: CSV فقط الآن؛ Excel/PDF/Word عبر مصدّرات R1/N3 من بيانات JSON نفسها.
