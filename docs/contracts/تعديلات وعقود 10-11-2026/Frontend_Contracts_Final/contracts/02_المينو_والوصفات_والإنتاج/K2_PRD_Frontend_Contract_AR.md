# عقد الواجهة — K2_PRD أوامر الإنتاج (FR-PRD-001..013)

البادئة: `/api/v1`. كل المسارات تحتاج JWT. الأخطاء بصيغة `{code,message}`. المبالغ نصوص بـ 4 منازل.
التغييرات على المسارات الحالية: **additive** فقط. `POST /recipes/production` يعمل كما هو. الاستثناء الوحيد: الحقل `yield_pct` في استجابات `recipes/production` صار 4 منازل (مثال `"100.0000"`) بدل منزلتين.

## دورة الحياة
`planned` → (start) `in_progress` → (commit: خصم المخزون وإنشاء دفعة الناتج) → (close) `closed` → (reopen) `in_progress`. الإلغاء `cancelled` قبل الـ commit فقط.
الحقل `committed_at` يميّز in_progress قبل/بعد الصرف. بعد commit لا يوجد إلغاء: استخدم `POST /recipes/production/:batchId/reverse` الحالي.

## المسارات
| الطريقة | المسار | الصلاحية |
|---|---|---|
| GET | `/recipes/production-orders?status&recipe_id&branch_id&from&to&page&limit` | prd.order.view |
| POST | `/recipes/production-orders` (ترويسة Idempotency-Key اختيارية) | prd.order.create |
| GET | `/recipes/production-orders/:id` (تفاصيل كاملة) | prd.order.view |
| POST | `/:id/start` يبني قائمة الصرف (pick_lines) مع اقتراح FEFO | prd.order.create |
| POST | `/:id/pick-lines/:lineId/pick` | prd.order.create |
| POST | `/:id/commit` (الخطوة المنفصلة التي تخصم المخزون) | prd.order.create |
| POST / DELETE | `/:id/spoilage` ، `/:id/spoilage/:spoilageId` | prd.spoilage.record |
| POST | `/:id/close` | prd.order.close |
| POST | `/:id/reopen` | prd.order.reopen |
| POST | `/:id/cancel` | prd.order.create |
| POST / DELETE | `/:id/transfers` ، `/:id/transfers/:transferId` ربط بتحويل توزيع | prd.order.create |
| GET / POST | `/recipes/production-reworks` ، GET `/:id` | prd.order.view / prd.rework.create |
| POST | `/recipes/production-reworks/:id/approve` و `/reject` | prd.rework.approve |
| GET | `/recipes/production-config/reasons?include_inactive` ، `/tolerances` ، `/settings` | prd.order.view |
| POST | `/recipes/production-config/reasons` (upsert بالكود) ، `/tolerances` (upsert) ، `/settings` | prd.config.manage |
| DELETE | `/recipes/production-config/tolerances/:id` | prd.config.manage |
| GET | `/recipes/production-reports/yield-trend?group_by=recipe|chef|station&period=day|week|month&branch_id&recipe_id&from&to` | prd.report.view |

## الأجسام
- إنشاء: `{recipe_id, warehouse_id, planned_qty, source_type?: "kitchen"|"central_kitchen", station?, notes?}`
- pick: `{picked_qty?, picked_by?: userId, override_note?}` (picked_by الافتراضي هو المستخدم الحالي؛ PIN غير مبني).
- commit: `{actual_qty, expiry_date, location_id?, allow_unpicked?: bool, notes?}` (allow_unpicked يحتاج notes).
- spoilage: `{reason_id, batch_id?, inventory_item_id?, qty, notes?}` — الدفعة يجب أن تكون ضمن ما استهلكه الأمر؛ المورّد يُستنتج تلقائياً.
- close: `{reason_id?, variance_note?}`. reopen/cancel: `{reason}` (3 أحرف فأكثر).
- rework: `{order_id?, warehouse_id, source_item_id, target_item_id, source_qty, target_qty, expiry_date, location_id?, reason}`؛ فوق العتبة => `pending_approval`.
- tolerance: `{scope_type: recipe|category|branch|tenant, scope_ref?, category_key?, tolerance_pct}` (category_key = نوع الوصفة مثل prep).
- settings: `{branch_id?, rework_approval_threshold}`.

## الاستجابة (OrderDetail)
`status, planned_qty, planned_output_base_qty, actual_qty, actual_output_base_qty, variance_qty, variance_pct (4 منازل), yield_pct, tolerance_pct_snapshot, tolerance_source (recipe|category|branch|tenant|system), within_tolerance, variance_reason_id, financial_impact, rework_recovered, net_financial_impact, journal_status (posted|pending_gl_mapping|null), journal_entry_id, reopen_count, pick_lines[], spoilage[] (batch, supplier, amount), history[], transfers[], reworks[], warnings[]`.
التحذيرات: `VARIANCE_REASON_REQUIRED`, `JOURNAL_PENDING_GL_MAPPING`, `LINKED_TRANSFERS_EXIST`.
قبل الإغلاق تظهر قيمة الانحراف والتسامح الحاليين؛ عند الإغلاق تُثبَّت لقطة التسامح ولا تتغير بتعديل السياسة لاحقاً.

## رموز الأخطاء
404: PRODUCTION_ORDER_NOT_FOUND, PICK_LINE_NOT_FOUND, SPOILAGE_NOT_FOUND, REWORK_NOT_FOUND, TRANSFER_NOT_FOUND, TOLERANCE_NOT_FOUND.
409: INVALID_ORDER_STATE, PICK_LIST_INCOMPLETE, VARIANCE_REASON_REQUIRED, BATCH_LINK_REQUIRED, REWORK_NOT_PENDING, ENTRY_ALREADY_REVERSED.
422: VARIANCE_REASON_INVALID, BATCH_NOT_CONSUMED_BY_ORDER, ITEM_NOT_CONSUMED_BY_ORDER, SPOILAGE_QTY_EXCEEDS_CONSUMED, PICKED_BY_NOT_FOUND, REASON_REQUIRED, REWORK_SAME_ITEM, TRANSFER_WAREHOUSE_MISMATCH, SCOPE_REF_REQUIRED, CATEGORY_KEY_REQUIRED, ACTUAL_OUTPUT_MISSING، وأخطاء الوصفة/المخزون الحالية (RECIPE_NOT_ACTIVE, NOT_PREP_RECIPE, INSUFFICIENT_STOCK...).

## أسباب الانحراف الافتراضية
MATERIAL_SPOILED (يتطلب دفعة)، OPERATOR_ERROR، MEASURE_ERROR، EQUIPMENT_FAULT، OTHER. القيد المحاسبي: مدين حساب الهدر/تسوية المخزون حسب فئة السبب، دائن مخزون الأغذية؛ بلا ربط حسابات => `pending_gl_mapping` والإغلاق لا يتعطل.

## المؤجل
الإنتاج دون اتصال (FR-PRD-014)، تأكيد PIN عند الصرف، تجاوز الدفعة يدوياً أثناء الصرف (الـ commit دائماً FEFO)، تعديل الناتج الفعلي بعد commit (استخدم reverse ثم أمر جديد).
