# عقد الواجهة — موجة POS (W2_POS)
كل المسارات بعد `/api/v1`. كل التغييرات على المسارات القديمة **additive** (لا يوجد BREAKING). لا يتغير أي مسار أو صلاحية أو كود خطأ موجود.

## 1) تعديل خيارات (modifiers) سطر موجود — FR-POS-041
`PUT pos/orders/:id/lines/:lineId/modifiers` — الصلاحية `pos.order.update`.
الجسم: `{ modifiers: [{group_id, option_id}], reason?, approver_pin?, approver_user_id? }` (المصفوفة تستبدل الخيارات كلها، فارغة = بدون خيارات).
- سطر غير مُرسل للمطبخ: يُعدَّل مباشرة.
- سطر مُرسل (`kitchen_status=sent`): يلزم `reason` (3 أحرف+) وصلاحية `pos.void.apply`، وموافقة مدير: إما المستخدم نفسه يملك `pos.void.approve` أو يرسل `approver_pin` (PIN أو كود بعيد). وإلا `403 VOID_APPROVAL_REQUIRED`.
- سطر جاهز/مقدّم: `409 POS_LINE_NOT_EDITABLE` (الطعام صُنع؛ استخدم void ثم أضف من جديد).
- الرد: تفاصيل الطلب + `modifiers_edit {sent_line, approved_by, stock:'unchanged', before[], after[]}`. المخزون لا يتغير (الخيارات لا تملك وصفة).
- أخطاء: `POS_MODIFIER_INVALID|DUPLICATE|COUNT` (422)، `POS_REASON_REQUIRED` (422)، `POS_ORDER_HAS_PAYMENTS` (409).
- التعديل على سطر مُرسل ينشئ إشعار تأكيد للمطبخ (قسم 5).

## 2) استبدال صنف (Swap) — FR-POS-045
`POST pos/orders/:id/lines/:lineId/actions/swap` — `pos.order.update` (+ نفس قواعد الموافقة للسطر المُرسل).
الجسم: `{ item_id, quantity?, modifiers?, open_price?, reason, reason_code?, disposition?: 'returned'|'waste', approver_pin?, approver_user_id? }`.
- غير مُرسل: السطر القديم يصبح `removed` ويُنشأ سطر جديد.
- مُرسل: القديم يصبح `voided`؛ الافتراضي `returned` (مخزون يعود) إذا كان `sent`، و`waste` إذا كان `ready`. `returned` على سطر جاهز → `422 POS_VOID_RETURN_NOT_ALLOWED`. مقدَّم → `409 POS_SWAP_NOT_ALLOWED`. نفس الصنف → `422 POS_SWAP_SAME_ITEM`.
- السطر الجديد **غير مُرسل**؛ استدعِ `actions/send`. الرد: الطلب + `swap {old_line_id, new_line_id, sent_line, disposition, approved_by}`.

## 3) تكرار سطر / نسخ طلب سابق — FR-POS-049
- `POST pos/orders/:id/lines/:lineId/actions/duplicate` `{quantity?}` → سطر جديد غير مُرسل بنفس الخيارات والملاحظة والـcourse (يُسعَّر من القائمة الحالية). الرد فيه `duplicate.new_line_id`.
- `POST pos/orders/:id/actions/copy-from/:srcId` `{include_notes?}` → ينسخ أسطر طلب آخر من نفس الفرع (طلبك أو `pos.order.view_all`). الرد فيه `copy {copied, skipped[{name,code}]}`. أخطاء: `POS_COPY_SAME_ORDER|OTHER_BRANCH|NOTHING` (422)، `POS_ORDER_NOT_YOURS` (403).

## 4) Void: هدر مقابل إرجاع مخزون — FR-POS-054
`POST pos/orders/:id/lines/:lineId/actions/void` أُضيف حقل اختياري `disposition: 'returned'|'waste'`.
بدونه السلوك القديم: `not_prepared` = يعود المخزون، أي سبب آخر = هدر. الآن يُخزَّن في السطر (`void_disposition`) وفي حدث التتبع (`disposition`)، والهدر يُسجَّل بتكلفته.
تقرير الهدر: `GET pos/waste-log?branch_id&from&to` (صلاحية جديدة `pos.waste.view`) → `{items, total_cost, by_reason[]}`.
ملاحظة: لا قيد محاسبي إضافي (التكلفة خرجت من المخزون عند الإرسال)؛ إعادة تصنيفها لحساب هدر مؤجلة.

## 5) تأكيد المطبخ للتغييرات بعد الإرسال + التصعيد — FR-POS-060
أي void أو تعديل خيارات أو swap لسطر `sent/ready` ينشئ إشعارًا `pending` للمحطة.
- `GET pos/kitchen/acks?branch_id&station_id&status=open|pending|escalated|acknowledged&limit` (`pos.kitchen.view`) → `{items[{id, order_id, daily_no, table_code, line_name, change_type: void|modifiers|swap, summary, details, status, seconds_waiting, created_at, escalated_at}], escalate_after_seconds}`.
- `POST pos/kitchen/acks/:id/actions/acknowledge` و`POST pos/kitchen/acks/actions/acknowledge {ids[]}` (`pos.kitchen.update`). تكرار → `409 POS_ACK_ALREADY` (في الدفعة يذهب للـ`skipped`).
- بث حي SSE: `GET pos/stream/kitchen-acks?branch_id&station_id` — حدث `kitchen_acks` بنفس صيغة القائمة (يتجدد عند التغيير، فحص كل ثانيتين). أرسل الـBearer في الـheader.
- التصعيد: بدون تأكيد بعد المهلة (افتراضي 120 ثانية) تصبح `escalated` ويصل إشعار نوعه `pos.kitchen_change_unacked` (بارامترات: order_no, summary, seconds) لحاملي `pos.void.approve` في الفرع. **الواجهة تحتاج جملة لهذا النوع.** المهلة: `GET/PUT pos/kitchen/ack-settings/:branchId` `{ack_escalate_seconds: 10..3600}` (`pos.settings.manage`).

## 6) إرسال جزئي حسب الكورس + تأجيل وإطلاق مؤقت — FR-POS-056 / 057
- `POST pos/orders/:id/actions/send` أُضيف `course?` (1..9): يرسل هذا الكورس فقط. الأسطر المؤجلة (held) لا تُرسل في الإرسال العادي، ويرسلها `line_ids` أو `course`.
- `POST …/lines/:lineId/actions/hold` `{fire_at? (ISO) | minutes? (1..720)}` (بدون وقت = إطلاق يدوي). `…/actions/release` يلغي التأجيل. `…/actions/fire` يرسل السطر الآن.
- `POST pos/orders/:id/actions/hold-course` `{course, fire_at?|minutes?}`، `…/actions/fire-course` `{course}`.
- `GET pos/kitchen/held?branch_id` → أسطر مؤجلة مع `fire_at`, `seconds_left`, `fire_error`.
- الإطلاق الآلي: خدمة خلفية كل 15 ثانية ترسل الأسطر التي حان وقتها بصلاحيات من أجّلها. إن فشل (مثل نقص مخزون) يُلغى المؤقت ويُكتب `fire_error` ويبقى السطر مؤجلًا للإطلاق اليدوي.
- حقول جديدة في أسطر الطلب: `held, fire_at, held_by, fire_error, void_disposition`.
- أخطاء: `POS_HOLD_TIME_AMBIGUOUS|INVALID` (422)، `POS_LINE_SENT` (409)، `POS_LINE_NOT_HELD` (409)، `POS_NOTHING_TO_HOLD` (422).

## 7) كتالوج الملاحظات السريعة — FR-POS-044
`GET pos/quick-notes?branch_id&include_inactive` (`pos.order.create`) → ملاحظات الفرع + العامة. إدارة: `POST pos/quick-notes {branch_id?, text, sort_order?}`، `PATCH pos/quick-notes/:id {text?, sort_order?, is_active?}`، `DELETE pos/quick-notes/:id` (صلاحية جديدة `pos.quicknote.manage`). مكرر → `409 POS_QUICK_NOTE_EXISTS`. الملاحظة تُرسل بعدها كنص عادي في `notes` للسطر.

## 8) المفضلة والأكثر مبيعًا والأخيرة — FR-POS-036
`GET pos/menu/favorites?branch_id&channel&limit&days` (`pos.order.create`) → `{channel, pinned[], best_sellers[] (+sold_quantity), recent[], window_days}`؛ العناصر بنفس شكل عنصر `branch-menu` (المتاحة الآن فقط). تثبيت: `POST pos/menu/favorites {branch_id,item_id}`؛ إلغاء: `DELETE pos/menu/favorites/:itemId?branch_id`. المفضلة لكل مستخدم، والأكثر مبيعًا تلقائي من الطلبات المدفوعة/المغلقة، والأخيرة لما أضافه المستخدم في 14 يومًا.

## 9) كود سريع PLU — FR-POS-035
`GET pos/menu/plu/:code?branch_id&channel` → `{code, item}` أو `404 POS_PLU_NOT_FOUND` (غير حساس لحالة الأحرف). إدارة: `GET pos/plu-codes?branch_id`، `PUT pos/plu-codes {branch_id,item_id,code (حروف/أرقام 1..12)}`، `DELETE pos/plu-codes/:id` (صلاحية جديدة `pos.plu.manage`). تكرار الكود → `409 POS_PLU_TAKEN`. كود واحد لكل صنف في الفرع. (البحث بالباركود `menu/items/lookup` كما هو.)

## الصلاحيات الجديدة (seed 070)
`pos.quicknote.manage` و`pos.plu.manage` و`pos.waste.view` — OWNER وGENERAL_MANAGER وBRANCH_MANAGER (والمشرف: quicknote وwaste).

## مؤجل / غير مشمول
تصعيد المحاسبة للهدر، تأكيد المطبخ لتغيير الكمية/الملاحظة (غير ممكنة بعد الإرسال أصلًا)، FR-POS-038/055.
