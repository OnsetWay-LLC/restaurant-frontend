# عقد الفرونت — ملحق فجوات المشتريات (PUR Gaps Addendum 1.0)

التاريخ: 2026-11-03 — يُكمل `PUR_Contract_v1.1_AR.md` ولا يلغيه. فيه **فقط** الجديد والمتغيّر. كل المسارات تحت `/api/v1/purchasing`. أسماء المسارات والصلاحيات القديمة ما تغيّرت (قرار: ما نحوّل لأسماء الـSRS).

> **تنبيه:** هاي التعديلات انكتبت بدون إمكانية تشغيل/كومبايل. ما انجرّبت على سيرفر فعلي. اختبرها بخطة `briefs/PUR_GAPS_TESTPLAN.md` قبل ما تبني عليها.

## 0) قواعد عامة

- الأخطاء: 400 للتحقق، 409 للتعارض، 422 لقواعد العمل، بشكل `{ code, message, ... }`.
- الميغريشن `20261103150000_purchasing_gaps` والسيد `066_purchasing_gap_permissions` لازم يشتغلوا قبل أي استدعاء.

## 1) تغيير يكسر الفرونت (Breaking)

**`Idempotency-Key` صار إجباري** على `POST /payments` و`POST /invoices/:id/payments`.
- بدون الهيدر: `400 IDEMPOTENCY_KEY_REQUIRED`. القيمة 8..100 حرف (UUID مفضّل).
- نفس المفتاح + نفس الجسم = نفس نتيجة المرة الأولى بدون دفعة مكررة. نفس المفتاح + جسم مختلف = `422 IDEMPOTENCY_KEY_REUSED`. الطلب لسا شغّال = `409 IDEMPOTENCY_IN_PROGRESS`.
- `allocate` و`void` بدون مفتاح (مثل قبل).

## 2) أصناف المورد (FR-PUR-002) — تغييرات

| التغيير | التفصيل |
|---|---|
| تعدد فترات الاتفاقية | صار مسموح أكثر من اتفاقية فعّالة لنفس (مورد، صنف، وحدة) **بشرط ما تتداخل التواريخ**. التداخل = `409 SUPPLIER_ITEM_OVERLAP` مع `conflicting_id, valid_from, valid_to`. الكود القديم `SUPPLIER_ITEM_EXISTS` ما عاد بينرجع. تاريخ فاضي = مفتوح. |
| `GET /supplier-items/lookup` | الرد صار فيه `expired` (boolean)، `valid_from`، `valid_to`. إذا ما في اتفاقية سارية بس في اتفاقية منتهية: بيرجع آخر منتهية مع `expired:true` (اعرض "السعر منتهي الصلاحية" واطلب تأكيد). بدون أي اتفاقية: body فاضي (مثل قبل). |
| `GET /supplier-items/expiring?days=30` | **جديد.** صلاحية `pur.supplieritem.alerts`. اتفاقيات بتنتهي خلال `days` (1..365، الافتراضي 30). عناصر: `id, supplier_id, supplier_name, item_id, item_name, uom_id, agreed_price, valid_to, days_left`. |
| تنبيه يومي | job بيرسل إشعار (نوع `pur.document_status`، `params.event = "agreement_expiring"`) لأصحاب `pur.supplieritem.alerts` عن اتفاقيات تنتهي خلال 14 يوم. |

## 3) أمر الشراء — تغييرات

- **سطر الأمر** (`POST/PATCH /purchase-orders`): حقل جديد اختياري `confirm_expired_price: boolean`.
  - سطر بدون `unit_price` + اتفاقية المورد منتهية ⇒ `422 AGREED_PRICE_EXPIRED` (`line_no, agreed_price, valid_to`). أعد الإرسال بـ`confirm_expired_price:true` لاستخدام السعر القديم.
  - (التحويل من طلب شراء `source_request_id` ما بيرمي هالخطأ: السعر بيضل 0 ويتطلب إدخال يدوي قبل الإرسال.)
- **الرد (سطور الأمر)** فيها أعمدة جديدة: `supplier_item_id`, `agreed_price`, `price_diff` (السعر الفعلي − المتفق عليه), `price_source` (`agreed | agreed_expired | manual`). null إذا ما في اتفاقية.
- **`POST /purchase-orders/:id/actions/submit`**: صار بيقبل body اختياري `{ "confirm_below_moq": true }`. بدونه، كمية أقل من MOQ = `422 BELOW_MIN_ORDER_QTY` (نفس الكود، الرسالة بتذكر الحقل). مع التأكيد بيعدّي. (المطلوب بالـSRS تحذير مع إمكانية المتابعة.)

## 4) فحص الجودة واقتراح المرتجع (FR-PUR-009)

عند **ترحيل** الاستلام (`POST /goods-receipts/:id/actions/post`) إذا في كمية مرفوضة، بيتفتح تلقائياً **اقتراح مرتجع** واحد بحالة `draft` (واحد لكل استلام). الاقتراح مش مستند مرتجع: الكمية المرفوضة أصلاً ما دخلت المخزون فما في خصم مخزون ولا قيد.

مسارات جديدة `/return-suggestions`:

| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/return-suggestions?status=&supplier_id=&receipt_id=&page=&limit=` | `pur.returnsuggestion.view` |
| GET | `/return-suggestions/:id` | `pur.returnsuggestion.view` |
| POST | `/return-suggestions/:id/actions/confirm` body `{note?}` | `pur.returnsuggestion.manage` |
| POST | `/return-suggestions/:id/actions/dismiss` body `{note?}` | `pur.returnsuggestion.manage` |

الرد: `id, receipt_id, grn_number, supplier_id, supplier_name, branch_id, status (draft|confirmed|dismissed), decision_note, decided_at, decided_by, created_at, total_qty, lines[]` (الأسطر بس بـ`GET :id`): `receipt_line_id, item_id, item_name, uom_id, qty, unit_cost, reject_reason_code, reject_reason`. خطأ: `404 RETURN_SUGGESTION_NOT_FOUND`، `409 RETURN_SUGGESTION_DECIDED`.
اسم صلاحية الفحص ضل `pur.receipt.qc` (مش `pur.grn.qc_reject`).

## 5) التكاليف الإضافية (FR-PUR-013)

- `allocation_method` صار `value | qty | weight`. مع `weight`: `422 ITEM_WEIGHT_MISSING` (`item_ids[]`) إذا وزن أي صنف بالاستلامات مش معرّف.
- مسارات جديدة `/item-weights`:
  - `GET /item-weights?item_id=` — `pur.landedcost.view`
  - `PUT /item-weights/:itemId` body `{ weight_per_base_unit }` (كغ لوحدة القياس الأساسية، حتى 6 خانات) — `pur.itemweight.manage`
  - `DELETE /item-weights/:itemId` — `pur.itemweight.manage`
- التوزيع بالوزن = كمية الأساس × وزن الوحدة. الباقي (فرق التقريب) على أكبر سطر. تحديث التكلفة = متوسط الحركة للصنف + تكلفة الدفعة (ما في جدول `inv_cost_layer` بهالنظام).

## 6) العملات الأجنبية للفاتورة والدفع (BR-PUR-13)

**فاتورة المورد** (`POST /invoices`، و`PATCH /invoices/:id` مع `lines`):
- حقول جديدة اختيارية: `currency_code` (3 حروف)، `exchange_rate` (حتى 8 خانات؛ 1 وحدة عملة الفاتورة = X من عملة الدفتر/الفرع). بدون `exchange_rate` بياخد سعر جدول FX بتاريخ الفاتورة.
- أسعار **سطور الخدمات/المصاريف** و`declared_total` بتنكتب بعملة الفاتورة، والنظام بيحوّلها **مرة وحدة** لعملة الدفتر. سطور البضاعة بتاخد تكلفة الاستلام (بعملة الدفتر) زي قبل.
- بعدين الترحيل المحاسبي بيحوّل عملة الدفتر لعملة المطعم بسعر وقت الترحيل (آلية ACC الموجودة).
- الرد فيه: `currency_code, exchange_rate, exchange_rate_date, exchange_rate_stale, original_declared_total`. كل المبالغ (`total`, `subtotal`...) **بعملة الدفتر**.
- أخطاء: `422 FX_RATE_MISSING` (`from_currency, to_currency, date`)، `422 FX_REQUIRES_LINES` (تغيير العملة/السعر بـPATCH بدون `lines`).
- ملاحظة: عملة أمر الشراء ضلت عملة الفرع (ما انبنى أمر بعملة أجنبية).

**دفعة لفاتورة بعملة أجنبية** (`POST /payments`, `POST /invoices/:id/payments`):
- حقل جديد اختياري `settlement_rate` (نص، حتى 8 خانات). بدونه بياخد سعر FX بتاريخ السند؛ إذا مش موجود `422 FX_RATE_MISSING`.
- المبالغ بالتخصيص بتضل بعملة الدفتر (رصيد الفاتورة). الفرق المتحقق (ربح/خسارة) بيتسجل بقيد منفصل على `fx_gain_loss` وبينعكس عند `void`.
- أخطاء: `422 MIXED_CURRENCIES` (فواتير بعملات مختلفة أو أجنبية+محلية بدفعة وحدة)، `422 SETTLEMENT_RATE_NOT_APPLICABLE` (settlement_rate لفاتورة محلية)، `422 FX_ALLOCATE_UNSUPPORTED` (`/invoices/:id/allocate` لفاتورة أجنبية).
- تخصيصات الدفعة (`allocations[]`) فيها حقول جديدة: `settlement_rate, cash_paid, fx_diff` (null للمحلية).

## 7) تقييم الموردين المخزّن (FR-PUR-003 / BR-PUR-15)

الحساب القديم `GET /suppliers-scoring` و`/suppliers/:id/score` ما تغيّر. الجديد:

| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/supplier-scores?supplier_id=&period_to=&limit=` | `pur.score.view` |
| POST | `/supplier-scores/recalculate` body `{from?, to?}` (الاثنين معاً، وإلا الشهر الماضي) | `pur.score.recalculate` |
| POST | `/supplier-scores/:id/override` body `{score 0..100, reason (5..500)}` | `pur.score.override` |
| DELETE | `/supplier-scores/:id/override` | `pur.score.override` |

عنصر: `id, supplier_id, supplier_name, period_from, period_to, receipts, on_time_pct, reject_pct, price_adherence_pct, return_pct, computed_score, grade, override_score, override_reason, override_by, override_at, final_score (= override أو computed), alerted_at`. الأرقام نصوص. job شهري تلقائي + إشعار (`event:"score_low"`) إذا `final_score` < 60.
أخطاء: `404 SUPPLIER_SCORE_NOT_FOUND`.

## 8) RFQ

حالة مورد جديدة `email_status = "no_response"`: job يومي بيحوّل `sent|viewed` إلى `no_response` لما ينتهي رابط الرد (أو بعد 7 أيام) بدون رد. لو المورد فتح الرابط بعدها بيرجع `viewed`. أضفها لأي `switch` بالواجهة.

## 9) الصلاحيات الجديدة (seed 066)

`pur.score.view`, `pur.score.recalculate`, `pur.score.override`, `pur.returnsuggestion.view`, `pur.returnsuggestion.manage`, `pur.supplieritem.alerts`, `pur.itemweight.manage`. مدير عام/مالك: الكل. مدير فرع: العرض + `returnsuggestion.manage`. مسؤول مشتريات: العرض + `returnsuggestion.manage` + `score.recalculate` + `itemweight.manage`. محاسب: عرض التقييم والاقتراحات. تغيير `score.override` للمالك/المدير العام فقط.

## 10) غير مبني (صراحةً)

- **BR-PUR-03:** حدود اعتماد أمر الشراء حسب المبلغ لكل فرع (`pur_po_approval_policy`). محرك الموافقات فيه مستويات متسلسلة بس ما فيه شرط مبلغ.
- **FR-PUR-001:** اسم عربي/إنجليزي منفصل للمورد، عملة افتراضية، مرفقات (سجل تجاري/عقد).
- **FR-PUR-015:** رفع كشف خارجي PDF/Excel وقراءته (الأسطر بتنرسل JSON).
- **FR-PUR-004:** عدّاد إعادة الإرسال.
- أمر شراء بعملة أجنبية (عملة الأمر = عملة الفرع).
- أسماء الـSRS للمسارات والصلاحيات (aliases) — ما انضافت.
- المرتجع من اقتراح الرفض مش مستند مرتجع/إشعار خصم؛ أي مرتجع لبضاعة دخلت المخزون بينعمل بالمستندات العادية.
- عتبات الـjobs (14 يوم تنبيه الاتفاقيات، 60 درجة التقييم، 7 أيام RFQ) ثوابت بالكود مش إعدادات.
