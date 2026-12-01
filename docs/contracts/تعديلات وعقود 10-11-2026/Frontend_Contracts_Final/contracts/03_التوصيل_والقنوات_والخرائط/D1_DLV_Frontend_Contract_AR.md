# عقد الواجهة: D1_DLV — عمليات التوصيل والتسوية مع المنصات

Base: `/api/v1/delivery`. الترقيم: `?page&limit`. كل التغييرات **ADDITIVE** (لا يوجد BREAKING). مسار الـ webhook عام (بدون JWT) ومحمي بتوقيع HMAC. المبالغ سلاسل رقمية بأربع خانات. الأخطاء: `{statusCode, code, message, details?}`.

## 1. الصلاحيات (seed 080)
delivery.order.view/create/manage, delivery.address.change_late, delivery.promise.adjust, delivery.status.force, delivery.retry.override, delivery.dispatch.view/assign, delivery.float.issue, delivery.settlement.view/manage/approve_variance, delivery.provider_order.view/manage/price_override, delivery.statement.view/import, delivery.recon.view/manage, delivery.dispute.manage/approve, delivery.cycle.view/post/close, delivery.tax_invoice.manage, delivery.report.view, delivery.ops.configure.

## 2. طلبات التوصيل الداخلية
| الطريقة والمسار | الصلاحية | ملاحظة |
|---|---|---|
| POST orders | order.create | هيدر `Idempotency-Key`. الجسم: branch_id, pos_order_id?, customer_id?, address_id أو address{line1,area,lat,lng}, recipient_name, recipient_phone, subtotal, discount_total, payment_mode (cod_cash/prepaid/...), source |
| GET orders / orders/board / orders/:id | order.view | فلاتر: status, branch_id, driver_id, from, to |
| POST orders/:id/actions/transition {to, reason?, occurred_at?, latitude?, longitude?, cash_collected?} | order.manage | آلة الحالات: new, confirmed, preparing, ready_for_dispatch, assigned, picked_up, out_for_delivery, delivered, failed_delivery, returned, cancelled |
| POST orders/:id/actions/force-status | status.force | |
| POST orders/:id/actions/fail {reason_code, note?} / decide {decision: retry/return_to_store/cancel} / cancel {reason} | order.manage | |
| POST orders/:id/actions/adjust-promise {add_minutes, reason} | promise.adjust | يحفظ original_promised_at |
| PATCH orders/:id/address | order.manage | بعد الخروج للتوصيل يتطلب address.change_late |
الاستجابة: كائن الطلب (id, order_no, status, promised_at, original_promised_at, delivery_fee, cash_to_collect, sla_status, driver, attempts, history).

## 3. الإرسال (Dispatch)
GET dispatch/board, dispatch/suggestions?branch_id (تجميع بحسب القرب والنافذة الزمنية), dispatch/orders/:id/candidates (dispatch.view). POST dispatch/assign {order_id, driver_id}, POST dispatch/trips {driver_id, order_ids[]}, POST dispatch/orders/:id/unassign (dispatch.assign). POST dispatch/orders/:id/reject {reason} (order.manage).

## 4. عهدة السائق والتسوية اليومية
POST driver-cash/float {driver_id, branch_id, amount}, POST driver-cash/handover (float.issue / settlement.manage). GET driver-cash/drivers/:id/position?branch_id. POST driver-cash/settlements {driver_id, branch_id, handed_over, reason?} مع Idempotency-Key. GET driver-cash/settlements, /:id. POST /:id/actions/reverse {reason}. يُنشأ قيد يومية واحد لكل تسوية (journal_entry_id).

## 5. طلبات المنصات
* POST webhooks/:providerId (عام): هيدرات `X-Signature` (HMAC-SHA256 hex للجسم الخام) و`X-Event-Id`. الاستجابة 200 `{duplicate: bool, event_id}`.
* GET webhook-events, POST webhook-events/:id/actions/retry.
* POST platform-orders (إدخال يدوي: provider_id, branch_id, provider_order_id, collection_mode, placed_at, lines[{external_code, quantity, unit_price?}], promo_code?), GET platform-orders, GET platform-orders/:id.
* POST platform-orders/:id/actions/accept {prep_minutes?, force_unmapped?} / reject {reason, note?} / status {to} / cancel {party, reason} / post-revenue.
الاستجابة تتضمن commission_amount, commission_tax, promo_share, expected_net_payout, stock_effect, revenue_je_id, revenue_post_error.

## 6. كشوف المنصة والمطابقة
* GET/POST statement-templates {provider_id, name, column_map, is_default}.
* POST statements/import {provider_id, branch_id, period_from, period_to, csv_text, declared_payout?, template_id?}، POST statements/manual، GET statements, /:id, /:id/lines, /:id/summary، POST /:id/actions/void, /:id/actions/reconcile.
* GET recon/summary, recon/items?type&status. POST recon/items/:id/actions/resolve {resolution, note} / escalate.
* GET/POST disputes، POST disputes/:id/actions/progress {to}, /decide {decision} (موافقة ثانية، لا موافقة ذاتية).
أنواع الفروقات: commission_variance, missing_in_statement, missing_in_system, amount_mismatch, tax_variance, promo_variance, post_delivery_cancel وغيرها (DIFF_TAXONOMY).

## 7. الدورات والدفعات والتقارير
GET cycles, cycles/:id, /preview, /three-way, /checklist. POST cycles/:id/actions/post, reverse, classify-residual, close. GET/POST payouts {provider_id, amount, bank_statement_line_id?}، POST payouts/:id/allocations {allocations[{cycle_id, amount}]}، POST allocations/:id/actions/void. التقارير: GET reports/aging?as_of، reports/sla، reports/platform-performance (report.view). الإعدادات: GET/PUT ops-settings، holidays، providers/:id/tax-roles، GET tax-invoices، POST tax-invoices/:id/actions/result.

## 8. رموز الأخطاء
422: DLV_INVALID_TRANSITION, DLV_ADDRESS_OUT_OF_ZONE, DLV_BELOW_MIN_ORDER, DLV_PHONE_INVALID, DLV_DRIVER_AT_CAPACITY, DLV_MAX_ATTEMPTS_REACHED, DLV_VARIANCE_EXCEEDS_TOLERANCE, DLV_UNMAPPED_ITEMS, DLV_PRICE_OVERRIDE_FORBIDDEN, DLV_REJECT_NOTE_REQUIRED, DLV_STATEMENT_UNBALANCED, DLV_CYCLE_HAS_OPEN_ITEMS, DLV_CYCLE_HAS_OPEN_DISPUTES, DLV_ALLOCATION_EXCEEDS_PAYOUT. 
409: DLV_ALREADY_ASSIGNED, DLV_PLATFORM_ORDER_EXISTS, DLV_STATEMENT_DUPLICATE, DLV_CYCLE_LOCKED_PERIOD, DLV_TAX_ROLE_RETROACTIVE, DLV_ORDER_VERSION_CONFLICT. 
403: DLV_TERMINAL_STATE, DLV_ADDRESS_LOCKED, DLV_SELF_APPROVAL. 401: DLV_WEBHOOK_BAD_SIGNATURE.

## 9. ملاحظات للواجهة
* التتبع الحي: لا SSE هنا؛ الأحداث تصدر عبر `DlvEventsService.events$` وتستهلكها وحدة الخرائط (D2_MAP).
* رفع الكشف يتم كنص CSV داخل JSON (حد 1 ميغابايت).
* الحالات الطرفية لا تقبل التغيير؛ التصحيح بقيود عكسية، لا حذف.

## 10. المؤجل
* تفعيل rawBody في main.ts (ضروري لدقة التوقيع). 
* محولات منصات حقيقية (الحالي: صيغة generic) والاتصال الصادر للمنصة (قبول/رفض/إلغاء: منفذ يسجل فقط).
* الفوترة الإلكترونية لطلبات المنصات (منفذ pending حتى ربط einvoicing).
* إرجاع المخزون واسترداد الطلب المدفوع مسبقا عند return_to_store.
* الموافقات عبر محرك approvals (حاليا موافقة ثنائية خاصة).
* دفع المبالغ المستحقة للمنصة (صافي سالب) وملفات XLSX/PDF.
* بنود ORG (FR-ORG-005..022) لم تُنفذ.
* لم يُشغَّل build/lint ولا اختبار على PostgreSQL.
