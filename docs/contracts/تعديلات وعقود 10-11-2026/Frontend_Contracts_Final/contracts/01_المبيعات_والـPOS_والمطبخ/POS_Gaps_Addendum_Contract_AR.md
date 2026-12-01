# عقد الفرونت — ملحق ثغرات الـ POS (إضافات وتعديلات) (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/pos/POS_GAPS_NOTES.md` والكنترولرز الفعلية (`orders/gaps.controllers.ts`، `orders/payments.controllers.ts`، `sessions/ses.controllers.ts`، `orders/dto/gaps.dto.ts`، `orders/dto/kitchen.dto.ts`). هذا الملحق **يكمل** عقود الـ POS الحالية ولا يلغي شيئاً منها. كل المسارات تحت `/api/v1`، Bearer مطلوب، والصلاحيات `scope: any`. أرمز للبنود الأصلية بالكود (B9, D1, E4...) كما بالـ NOTES.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422/409/403 لقواعد العمل بشكل `{ code, message }` (أحياناً مع حقول إضافية، مثل `reason` و`threshold`).
- **المبالغ:** كما بالـ POS (3 خانات للدينار). الأرقام بالطلب `number` ما لم يُذكر، وتواريخ الفلاتر `YYYY-MM-DD`.
- **الجدول الزمني للمهام اليومية** (كل 15 دقيقة، مرة بالتقويم لكل يوم): تنبيه الشيكات المستحقة وأرشفة المطبخ (انظر 9).
- نوعا إشعار جديدان بنظام الإشعارات يحتاجان جملة بالفرونت: `pos.cheque_bounced` (محاسبي/عاجل) و`pos.cheque_due` (محاسبي/إجراء).
- جميع بنود الأحداث على الطلب (`credit_limit_overridden`, `discount_applied`, `comp_applied`, `line_voided`, `payment_reversed`, `refund_created`) تحمل الآن `approval_channel` (`'pin' | 'remote' | null`؛ `null` = الفاعل وافق بصلاحيته).

## 1) التراجع السريع (B9)

| الطريقة | المسار | الصلاحية |
|---|---|---|
| POST | `/pos/orders/:id/actions/undo` | `pos.order.undo` (200، بدون جسم) |

يتراجع **عن آخر حدث فقط** إن كان `line_voided` أو `discount_applied` أو `comp_applied`، ونفّذه **نفس المستخدم** قبل **≤10 ثوانٍ**؛ وإلا 422 `POS_UNDO_NOT_ALLOWED`. يُضيف حدث `operation_undone` (الأصلي يبقى). تراجع الإلغاء يعيد خصم المخزون عبر نفس مسار الإرسال، لذا قد يرجع 409 `INSUFFICIENT_STOCK`. تراجع إلغاء جزئي يدمج الكمية ويعلّم السطر الملغى `removed`. **زر "تراجع" لازم يختفي بعد 10 ثوانٍ** (الخادم هو الحَكَم). ليس مغلَّفاً بـ idempotency.
الصلاحية ممنوحة: المالك، المدير العام، مدير الفرع، مشرف الوردية، الكاشير، الويتر.

## 2) ملاحظات المكالمات (B18) — إضافة فقط (append-only)

| الطريقة | المسار | الصلاحية | الجسم |
|---|---|---|---|
| POST | `/pos/orders/:id/notes` | `pos.order.update` | `{ text }` (1–1000) ← `{ items }` |
| GET | `/pos/orders/:id/notes` | `pos.order.view` | |

لا تعديل ولا حذف (مانع بقاعدة البيانات). يُسجَّل حدث `call_note_added`. كما أن `GET /pos/orders/:id` يرجع الآن `call_notes`.

## 3) تقسيم الفاتورة بالتساوي (D1)

| الطريقة | المسار | الصلاحية | الجسم |
|---|---|---|---|
| POST | `/pos/orders/:id/split-equal/actions/create` | `pos.order.update` | `{ parts }` عدد صحيح 2–50 (200) |
| GET | `/pos/orders/:id/split-equal/shares` | `pos.order.view` | |

ينشئ N حصة (`seat_no`, `amount`) بأكبر باقي بحيث يتطابق المجموع تماماً. إعادة الاستدعاء **تستبدل الحصص المفتوحة**؛ إذا دُفعت حصة → 409 `POS_SHARES_ALREADY_PAID`. `GET /pos/orders/:id` يرجع الآن `split_shares`.
**الدفع بحصة:** `POST /pos/orders/:id/payments` يقبل الحقل الجديد الاختياري **`share_id`**؛ المبلغ لازم يساوي مبلغ الحصة ±0.010 وإلا 422 `POS_SHARE_AMOUNT_MISMATCH`؛ وأخطاء `POS_SHARE_NOT_FOUND`, `POS_SHARE_NOT_OPEN`. دفع حصة لا يغلق الطلب بنفسه — قاعدة الدفع الكامل المعتادة هي التي تُصدر الفاتورة.
تنبيه: الحصص **لا تتجمد** عند تغيّر بنود الطلب؛ أعد إنشاءها قبل أول دفعة إن تغيّرت البنود.

## 4) الشيكات: موافقة، استحقاق، تقارير (E4–E6)

### 4.1 موافقة الشيك عند الدفع (E4) — تعديل
`POST /pos/orders/:id/payments` بطريقة شيك يتطلب الآن موافقة. بدونها: 422 `POS_CHEQUE_APPROVAL_REQUIRED` مع `{ reason: 'new_customer' | 'amount_over_threshold', threshold }`. تُحل بأحد أمرين: المستدعي يملك `pos.cheque.approve`، أو يرسل **`approver_pin`** (PIN أو رمز عن بُعد لشخص يملكها). عند النجاح يُسجَّل حدث `cheque_risk_approved`. "عميل جديد" = ليس له زيارة غير ملغاة سابقة بطلب مدفوع/مغلق غير الحالي؛ وشيك بلا عميل يُعتبر دائماً عميلاً جديداً. العتبة من `cheque_approval_threshold` (افتراضي 500.000).
الصلاحية `pos.cheque.approve`: المالك، المدير العام، مدير الفرع، مشرف الوردية.

### 4.2 الشيكات المستحقة والتقارير — جديد (كلها GET، صلاحية `pos.cheque.view`)
| المسار | المعاملات | ملاحظة |
|---|---|---|
| `/pos/cheques/due` | `branch_id?`, `days` (0–365، افتراضي 7), `overdue=true` | الشيكات المعلقة (`received/pending_deposit/deposited`) المستحقة خلال N يوم + المتأخرة؛ `overdue=true` = المتأخرة فقط. لكل عنصر `bucket: 'overdue' | 'due_soon'` |
| `/pos/cheques/reports` | `group` (إجباري: `status|due_date|customer|branch`), `branch_id?`, `from?`, `to?` | `from/to` يفلتران على تاريخ الاستحقاق |
| `/pos/cheques/bounced` | `branch_id?` | الشيكات المرتدة مع اسم العميل وحالة الدين |

> مسارات `due/reports/bounced` ثابتة وتأتي قبل `/pos/cheques/:id` في الكنترولر.

### 4.3 ارتداد الشيك — تعديل
`POST /pos/cheques/:id/actions/bounce` صار: ينشئ **دين عميل مفتوح** (`pos_customer_debts`، يُحتسب برصيد الائتمان)، ويضع العميل **في القائمة السوداء** (`is_blacklisted=true`، السبب `bounced cheque <no>`؛ فقط إن لم يكن محظوراً، ولا يُرفع الحظر تلقائياً)، ويرسل إشعار `pos.cheque_bounced` لحاملي `pos.cheque.manage` بالفرع. `replace` يغلق الدين `settled`، و`write-off` يغلقه `written_off`. كل ذلك فقط إذا الشيك مرتبط بـ `customer_id`. واجهة: أظهر تنبيه الحظر عند ربط العميل بطلب.

## 5) أرشيف المطبخ (B19)

| الطريقة | المسار | الصلاحية | المعاملات |
|---|---|---|---|
| GET | `/pos/kitchen/tickets/archive` | `pos.kitchen.view` | `branch_id` (إجباري)، `from`, `to`, `order_id`, `limit` (1–500) |

سجل تاريخي لتذاكر المطبخ. تُكتب لقطات عند: صيرورة السطر `ready` أو `served` أو الإلغاء، وبالمهمة اليومية: أسطر `sent/ready` أقدم من 30 يوماً تُؤرشف (`event=auto_archived`، `kitchen_archived_at`) وتخرج من `GET /pos/kitchen/tickets` النشط. لا حذف أبداً.

## 6) مؤشر مخاطر الموظف (B14)

| الطريقة | المسار | الصلاحية | المعاملات |
|---|---|---|---|
| GET | `/pos/employees/:userId/risk` | `pos.risk.view` | `branch_id` (إجباري) |

درجة 0–100 **استرشادية**، والاستجابة تتضمن حقل `formula` (الأوزان والحدود). الأوزان ثوابت بأعلى `orders/risk.service.ts`. الصلاحية للمالك والمدير العام ومدير الفرع.

## 7) بقشيش مشترك (B4) وإعدادات الفرع

| الطريقة | المسار | الصلاحية | المعاملات |
|---|---|---|---|
| GET | `/pos/tips/pool` | `pos.tips.view` | `branch_id` (إجباري)، `date_from`, `date_to` (`YYYY-MM-DD`)، `user_id?` (مقبول بالـ DTO) |

التوزيع بحسب الساعات من `att_daily_summaries.net_minutes` (المستخدمون المربوطون بـ `sec_users.employee_id`)؛ الأيام التي لا ملخص لها لا تُحتسب. ذو معنى عندما `tip_mode = shared_by_hours`. تقرير `GET /pos/tips` لكل موظف لم يتغير لكن يعرض الآن `tip_mode`.

### إعدادات الفرع — `GET/PUT /pos/branch-settings/:branchId` (تعديل)
حقول جديدة: `cheque_approval_threshold` (0–99,999,999، 3 خانات، افتراضي 500.000)، `cheque_alert_days` (0–60، افتراضي 3)، `tip_mode` (`individual|shared_by_hours`)، `qr_same_price` (افتراضي true).
**تغيير سلوك:** `sales_warehouse_id` لا يتغير إلا إذا أُرسل (سابقاً الحذف كان يعني null). وPUT صار يرجع **صف الإعدادات الكامل**.

## 8) طباعة تقرير Z (B15)

| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/work-periods/:shiftId/reports/z/print` | `ses.report.view` |

يرجع **HTML** (`Content-Type: text/html; charset=utf-8`) مستقل بالكامل وRTL للطباعة أو "حفظ كـ PDF" من المتصفح. ملاحظة: بادئة المسار `work-periods` وليس `shifts`. لا يوجد PDF من الخادم (لا مكتبة PDF). اجلبه بـ fetch مع التوكن ثم اعرضه بـ iframe/`window.print()` (لا يمكن فتحه برابط مباشر لأنه يحتاج Bearer).

## 9) تعديلات على الورديات والتقارير

- `POST /work-periods` (فتح الوردية): الاستجابة فيها الآن `warnings: string[]`؛ القيمة `['ATT_NO_CHECK_IN']` إذا لا يوجد تسجيل حضور (`check_in`) غير ملغى اليوم للمستخدم. **لا تمنع** الفتح — اعرضها كتنبيه فقط.
- تقرير X/Z، قسم `sales`: مفاتيح جديدة `orders_opened_this_shift`, `collected_this_shift`, `carried_over_orders { count, total }`, `collected_from_previous_shifts` (المفاتيح القديمة باقية). تقرير Z يحمل ما كان مفتوحاً وقت الإغلاق (مجمَّد باللقطة). لقطات تقارير الوردية صارت **غير قابلة للتعديل/الحذف** (trigger).
- `POST /pos/approvals/approve`: الاستجابة فيها `approval_channel: 'pin' | 'remote'`.
- حد الـ comp اليومي (B3) يُجمع الآن **لكل ويتر** (`pos_orders.responsible_user_id`) على تاريخ العمل للفرع، والحد المقارَن يبقى `comp_daily_limit` للمعتمِد.
- سياسات الخصم الافتراضية (B2) عند غياب الصفوف: كاشير 0 / comp 0، ويتر 10 / comp 0. الـ seed 064 يضيف صفوفاً افتراضية لكل فرع إن كان الجدول فارغاً: المالك/SYSTEM_ADMIN/المدير العام بلا حد، مدير الفرع 25/20، المشرف 10/15، الويتر 10/0، الكاشير 0/0.
- قائمة QR (B11): للقناة `qr_order` مع `qr_same_price=true` تُستبدل أسعار الصنف/الكومبو غير القادمة من `price_source = channel` بسعر dine_in (إلا إذا كان dine_in معطلاً بالفرع).

## 10) حماية المخزون السالب (C1)

`POST/PATCH inventory/items` (عند ضبط/تغيير `allow_negative_stock` إلى true) و`PUT inventory/settings` (`allow_negative_stock`) ترجع **403 `NEGATIVE_STOCK_OWNER_ONLY`** إلا إذا كان للمستخدم تعيين بدور `OWNER`. اخفِ/عطّل خيار "السماح بالمخزون السالب" لغير المالك وأظهر الرسالة عند الرفض.

## 11) الصلاحيات الجديدة (seed 064)

| الصلاحية | الأدوار |
|---|---|
| `pos.order.undo` | المالك، المدير العام، مدير الفرع، مشرف الوردية، الكاشير، الويتر |
| `pos.cheque.approve` | المالك، المدير العام، مدير الفرع، مشرف الوردية |
| `pos.risk.view` | المالك، المدير العام، مدير الفرع |

المستعملة سابقاً ولها مسارات جديدة: `pos.order.update`, `pos.order.view`, `pos.cheque.view`, `pos.cheque.manage`, `pos.kitchen.view`, `pos.tips.view`, `ses.report.view`.

## 12) المؤجل / غير مبني (من NOTES)

- **لم يُجمَّع الكود ولم يُشغَّل** (فحص صياغة فقط)؛ توقع إصلاحات build/lint.
- B15: لا PDF من الخادم، HTML للطباعة فقط.
- B9: تراجع الإلغاء قد يفشل بنقص المخزون؛ ولا idempotency للتراجع.
- E2: الدين المفتوح يُغلق فقط بـ `replace`/`write-off`؛ **سند قبض لاحق لا يخفّضه** (سندات القبض المحاسبية غير مربوطة به). شيك بلا `customer_id` لا يولّد دين ولا حظر.
- B4: الأيام بلا ملخص حضور محسوب لا تدخل التوزيع؛ يقرأ جداول الحضور مباشرة.
- B14: الدرجة استرشادية فقط.
- D1: الحصص غير مجمّدة، ودفع حصة لا يغلق الطلب وحده.
- **غير موصول بعد** (ليس من هذه الملاحظات بل من فحص الكود): دفع `loyalty_points` و`gift_card` على `POST /pos/orders/:id/payments` (انظر عقد LOY)، وتكامل العروض PRM وفحص الحساب الآجل SAL داخل الـ POS (انظر عقديهما).
