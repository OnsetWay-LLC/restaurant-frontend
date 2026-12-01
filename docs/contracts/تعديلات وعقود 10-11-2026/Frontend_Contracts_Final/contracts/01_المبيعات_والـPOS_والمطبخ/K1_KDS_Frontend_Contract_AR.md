# عقد واجهة K1_KDS — شاشة المطبخ (تذاكر، كورسات، Bump/Recall، Rush، طباعة المطبخ)

التغيير **additive**: مسارات `/pos/kitchen/*` تعمل كما هي (لا BREAKING). شاشة المطبخ الجديدة تستخدم `/api/v1/kds/*`.
كل المسارات تحتاج `Authorization: Bearer` وتخضع لنطاق الفرع. الأخطاء بصيغة `{code,message}`.

## المفاهيم
- التذكرة = (طلب، محطة، دفعة إرسال). تُبنى تلقائيًا خلال ≤3 ثوانٍ من إرسال الطلب من POS.
- حالة البند: `queued | cooking | ready | bumped | void_requested | voided` (مستقلة عن حالة الطلب).
- ألوان العدّاد: `timer_level` = green (<70%) / yellow (≥70%) / red (≥100%) من `target_prep_seconds` اعتبارًا من `fired_at`. الحقول الجاهزة: `elapsed_seconds`, `percent`.
- الكورسات: الكورس الأول يُطلق فورًا، والبقية `held` ولا تظهر في التذاكر (`held_items` عدد المخفي) حتى الإطلاق اليدوي أو التلقائي بعد اكتمال (Bump) الكورس السابق + `auto_fire_delay_seconds`.
- لا يوجد Bump All (قرار B20): كل إجراء على بند واحد.
- كل إجراء يقبل `client_generated_id` (8–64 حرفًا) لمنع التكرار؛ التكرار يُقبل بصمت (200).

## المسارات
| الطريقة والمسار | الصلاحية | الجسم / الاستعلام | الاستجابة |
|---|---|---|---|
| GET `/kds/tickets` | kds.ticket.view | `branch_id`, `station_id?`, `include_closed?=true` | `{items:[Ticket], server_time}` مرتبة: priority تنازليًا ثم fired_at تصاعديًا |
| GET `/kds/stream` (SSE) | kds.ticket.view | نفس الاستعلام | حدث `kds` عند تغيّر `items` فقط |
| GET `/kds/tickets/:id` | kds.ticket.view | | Ticket |
| POST `/kds/tickets/:id/priority` | kds.ticket.prioritize | `{priority:0|1|2}` (2=Rush) | Ticket |
| POST `/kds/tickets/:id/move` | kds.ticket.prioritize | `{station_id}` | Ticket |
| POST `/kds/tickets/:id/reprint` | kds.print.reprint | `{printer_id?}` | `{job_id,parent_job_id,status}` (201) |
| GET `/kds/events` | kds.ticket.view | `branch_id, ticket_id?, item_id?, limit?` | سجل الأحداث (`kds_bump_event`) |
| GET `/kds/overview` | kds.ticket.view | `branch_id` | حمل المحطات (active_tickets, overdue_tickets, load_ratio, rush_mode) + `suggestions` للتوزيع البشري |
| POST `/kds/items/:id/start` | kds.ticket.start | `{client_generated_id?}` | `{item,ticket_id,ticket_closed}` |
| POST `/kds/items/:id/ready` | kds.ticket.bump | نفسه | + `pos_synced` |
| POST `/kds/items/:id/bump` | kds.ticket.bump | نفسه | + `pos_synced` |
| POST `/kds/items/:id/recall` | kds.ticket.bump (بعد النافذة: kds.ticket.recall) | نفسه | يعيد الحالة السابقة مع الحفاظ على started_at |
| POST `/kds/items/:id/void-request` | kds.ticket.start | `{reason}` | بند cooking فقط |
| POST `/kds/items/:id/void-confirm` / `void-reject` | kds.ticket.void-confirm | `{client_generated_id?}` | confirm يعيد `pos_action_required` |
| POST `/kds/items/:id/report-86` | kds.item.report-86 | `{reason_code: out_of_stock|ingredient_missing|equipment_failure|quality_issue|other, note?}` | `{menu_item_id, already_reported}` |
| POST `/kds/items/:id/report-waste` | kds.item.report-waste | `{reason_code: spoiled|burnt|dropped|wrong_prep|customer_return|other, qty?, note?}` | `{action_id, after_prep, downstream_status:"pending_qlt"}` |
| GET `/kds/orders/:orderId/courses` | kds.ticket.view | | الكورسات وحالتها |
| POST `/kds/orders/:orderId/courses/:course/fire` | kds.course.fire | | `{course, already_fired, early_fire?}` |
| POST `/kds/orders/:orderId/courses/:course/hold` | kds.course.fire | | يُسمح فقط لكورس مُطلق لم يبدأ أي بند فيه |
| GET/PUT `/kds/settings` | view / kds.station.configure | `branch_id, default_target_prep_seconds, warn_pct, critical_pct, rush_threshold, rush_exit_pct, recall_window_seconds, course_auto_hold, auto_fire_delay_seconds` | الإعدادات (الافتراضي 600/70/100/12/70/60/true/0) |
| GET `/kds/station-settings` | kds.ticket.view | `branch_id` | محطات + القيم الفعلية |
| PUT `/kds/stations/:id/settings` | kds.station.configure | `target_prep_seconds, warn_pct, critical_pct, rush_threshold, printer_id, fallback_printer_id` (null = العودة للافتراضي) | |
| POST `/kds/stations/:id/rush` | kds.station.configure | `{active}` | Rush يدوي يبقى حتى الإلغاء |
| GET/POST/PATCH `/kds/printers`, POST `/kds/printers/:id/test` | kds.print.view / kds.printer.manage | `branch_id,name,provider_key?=mock,address?,device_id?` | |
| GET `/kds/print-jobs` | kds.print.view | `branch_id,status?,ticket_id?` | status: queued/printed/failed/rerouted |
| POST `/kds/print-jobs/:id/reprint` | kds.print.reprint | `{printer_id?}` | |
| POST `/kds/print-jobs/process` | kds.printer.manage | | تشغيل العامل فورًا |

Ticket: `id, order_id, daily_no, order_type, table_code, station_id, station_name, priority, is_rush_ticket, status, fired_at, target_prep_seconds, elapsed_seconds, percent, timer_level, station_rush_mode, held_items, has_allergy_warning, allergy_warnings, items[{id,line_id,name,quantity,course,status,fire_status,notes,modifiers,started_at,ready_at,bumped_at,recall_count,void_origin,void_reason,recallable_until}]`.

## أكواد الأخطاء
404: KDS_TICKET_NOT_FOUND, KDS_ITEM_NOT_FOUND, KDS_COURSE_NOT_FOUND, KDS_STATION_NOT_FOUND, KDS_PRINTER_NOT_FOUND, KDS_PRINT_JOB_NOT_FOUND.
409: KDS_ITEM_STATE, KDS_ITEM_NOT_BUMPED, KDS_ITEM_VOID_REQUESTED, RECALL_WINDOW_EXPIRED (اطلب من رئيس المطبخ), COURSE_ALREADY_COMPLETED, KDS_COURSE_STARTED, KDS_VOID_ALREADY_APPLIED, ITEM_ALREADY_COMPLETED, KDS_TICKET_MERGE_CONFLICT.
422: KDS_COURSE_HELD, KDS_NOT_STARTED, KDS_THRESHOLDS_INVALID, KDS_PRINTER_INVALID, KDS_PRINTER_SAME, KDS_NO_PRINTER, KDS_PRINTER_EXISTS, KDS_PRINTER_PROVIDER_UNKNOWN, KDS_STATION_INVALID, KDS_QTY_INVALID. 403: PERMISSION_DENIED.

## الصلاحيات الجديدة
kds.ticket.view/start/bump/recall/prioritize/void-confirm، kds.course.fire، kds.station.configure، kds.printer.manage، kds.print.view/reprint، kds.item.report-86/report-waste.

## ملاحظات للواجهة
- العدّاد يُحدَّث محليًا كل ثانية من `fired_at`؛ لا حاجة لاستدعاء الخادم.
- Rush: `station_rush_mode` يبسّط العرض؛ التنبيه الصوتي من الواجهة عند التحول.
- الطباعة تُنشأ تلقائيًا لمحطة لها طابعة؛ بعد 3 فشل تُحوَّل للطابعة الاحتياطية، وإن لم توجد تبقى `failed` والتذكرة ظاهرة على الشاشة. السائق الفعلي للطابعة (غير mock) مؤجَّل.

## مؤجَّل
وضع عدم الاتصال (KDS-008)، شارة "معدّل" لتغيير الملاحظة بعد الإرسال، حركة مخزون الهدر (بانتظار سجل الهدر QLT)، إشعار push عند فشل الطباعة، Bump All (مستبعد بقرار B20).
