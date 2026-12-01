# عقد الواجهة — خطة الإنتاج ودورة تعديل الوصفة (K3_PPL)

كل المسارات تحت `/api/v1`، تحتاج `Authorization: Bearer`. كل الإضافات **additive** (لا يوجد BREAKING: لم يتغيّر أي مسار قائم).
الأخطاء بالشكل `{ "code": "...", "message": "..." }` (+ حقول إضافية أحيانًا). الكميات نصوص بأربع خانات، التواريخ `YYYY-MM-DD`.

## 1. الصلاحيات
ppl.settings.view/configure، ppl.config.manage، ppl.plan.view/create/update/approve/freeze، ppl.requirement.manage، ppl.schedule.manage، ppl.prepsheet.view/issue، ppl.execution.manage، ppl.recipe_change.view/manage/approve_chef/approve_cfo/publish، **ppl.recipe.rollback**، ppl.clarity.view / ppl.clarity.view_branch، ppl.waste.attribute، ppl.action.manage، ppl.alert.view.
مدير المطبخ: كل شيء عدا موافقة المدير المالي. المدير المالي: approve_cfo فقط + عرض. الشيف: يقترح ويدخل التجارب والتقييم والتدريب.

## 2. الإعدادات `production-plans/config`
- `GET|PUT /settings` — حقول: cfo_cost_delta_threshold_pct (10)، sensory_pass_score (3.5 من 5)، monitoring_days (7-30، 14)، monitor_threshold_pct، monitor_critical_days (3)، strict_maker_checker، capacity_alert_pct (90)، deviation_note_pct (30)، readiness_min_pct، waste_repeat_count (3)، waste_repeat_days (14)، escalation_days (30)، yield_alert_pct، yield_alert_periods، prefer_transfer.
- `GET /item-params`، `PUT /item-params/:itemId` {batch_size, shelf_life_days, min_order_qty, lead_time_days}.
- `GET /recipe-params`، `PUT /recipe-params/:recipeId` {station_id, minutes_per_batch, batch_size, is_plannable}.
- `GET /station-capacity?branch_id`، `PUT /station-capacity` {branch_id, station_id, shift_template_id?, capacity_minutes}، `DELETE /station-capacity/:id`.

## 3. الخطط `production-plans`
- `GET /?branch_id&status&from&to` ، `POST /` {branch_id, plan_type: daily|weekly, period_start, auto_suggest?, notes?, lines?[{recipe_id, plan_date?, planned_qty, deviation_note?, note?}]}. الأسبوعية = سطر لكل يوم لكل صنف. الاقتراح من سجل الإنتاج لآخر 28 يومًا (لا تنبؤ ذكي).
- `GET /:id` يعيد الخطة + lines + warnings (RECIPE_UNAVAILABLE_LINES) ؛ كل سطر فيه recipe_unavailable.
- `POST /:id/lines`، `PATCH /:id/lines/:lineId` {planned_qty, deviation_note, note, station_id, shift_template_id}، `DELETE /:id/lines/:lineId`.
- `POST /:id/actions/approve` | `freeze` | `cancel` {reason} | `close` | `revise` (خطة تعديلية مرتبطة parent_plan_id).
- الحالات: draft → approved → frozen → closed، أو cancelled. `GET /:id/snapshots` لقطة الوصفات المجمّدة.
- أخطاء: 409 PLAN_ALREADY_EXISTS (existing_plan_id)، 409 PLAN_FROZEN (revise_endpoint)، 409 PLAN_NOT_DRAFT/PLAN_NOT_APPROVED/PLAN_NOT_FROZEN/PLAN_NOT_EDITABLE، 422 DEVIATION_NOTE_REQUIRED، 422 RECIPE_UNAVAILABLE، 422 VALIDATION_ERROR (خطوط بوصفة غير متاحة، line_ids)، 422 PLAN_EMPTY، 403 SELF_APPROVAL_FORBIDDEN (فقط عند strict_maker_checker).

## 4. الاحتياج والاقتراحات
- `POST /:id/requirements/calculate` (للخطة المجمّدة فقط) ثم `GET /:id/requirements` : item_id, item_name, kind (raw|intermediate), level, gross_qty, stock_qty, incoming_qty, net_qty, needed_date.
- `POST /:id/suggestions/generate` ثم `GET /:id/suggestions`: kind (transfer|purchase)، from_branch_id، supplier_id، shortage_qty، suggested_qty، order_by_date، flags (BATCH_ROUNDED, MOQ_APPLIED, SHELF_LIFE_CAPPED, MOQ_EXCEEDS_SHELF_LIFE, LEAD_TIME_RISK, NO_SUPPLIER)، status.
- `POST /:id/suggestions/:sid/dismiss` | `convert` {ref_type: purchase_order|purchase_request|transfer, ref_id}. التحويل يسجّل فقط رقم المستند الذي أنشأه المخطط (إنشاء أمر الشراء/التحويل الفعلي غير مربوط بعد).

## 5. الجدولة وأوراق التحضير
- `POST /:id/schedule` {confirm_overload?} → 409 CAPACITY_EXCEEDED (overloads[]) ثم إعادة الإرسال بـ confirm_overload=true. `GET /:id/schedule?date&station_id`. `PATCH /:id/schedule/:slotId` {station_id, shift_template_id, confirm_overload}.
- `GET /:id/bottlenecks?date`: load_minutes, capacity_minutes, util_pct, status (ok|warning|overloaded|no_capacity_defined), alternatives[].
- `POST /:id/prep-sheets/generate`، `GET /:id/prep-sheets?date&station_id` (items[] لكل ورقة)، `POST /:id/prep-sheets/:sheetId/issue`. بعد إعادة الجدولة تتغيّر revision ويصبح changed_after_issue=true للأوراق المصدَرة.

## 6. التنفيذ والخطة مقابل الفعلي
- `POST /:id/lines/:lineId/links` {source_type: rcp_batch|prd_order|manual, source_id?, actual_qty?}، `PATCH /:id/links/:linkId` {actual_qty (manual فقط), variance_cause, variance_note}، `DELETE /:id/links/:linkId`، `POST /:id/actions/sync-actuals`.
- `GET /:id/plan-vs-actual?date`: لكل سطر planned_qty, actual_qty (مجموع كل الأوامر), fulfillment_pct, state (not_started|partial|fulfilled|over), links[]، وإجماليات الخطة.
- أخطاء: 422 LINK_MISMATCH، 409 LINK_EXISTS، 422 SOURCE_ID_REQUIRED.

## 7. دورة تعديل الوصفة `production-plans/recipe-change-proposals`
الحالات: draft → cost_evaluated → trial_documented → chef_review → (cfo_review) → approved → (scheduled) → published → rolled_back؛ أو rejected / cancelled.
- المقترح يربط وصفة بإصدار مسودة (draft) أنشأه الشيف من واجهة الوصفات.
- `POST /` {recipe_id, proposed_version_id, rationale, yield_impact_note?}؛ 409 CHANGE_CYCLE_IN_PROGRESS (existing_proposal_id). `GET /`, `GET /:id` (يشمل approvals, trial_batches, sensory_evaluations, training_sessions, training_gate, monitoring, rollbacks, propagations, warnings)، `PATCH /:id` (draft فقط)، `POST /:id/actions/cancel`.
- `GET /:id/cost-preview`، `POST /:id/actions/evaluate-cost`: cost_current, cost_proposed, delta_pct, cfo_required, margin_impact[] (نسبة تكلفة الطعام لكل قناة).
- `POST /:id/trial-batches` {batch_date?, quantity, yield_pct?, cost_total?, outcome: acceptable|needs_adjustment|failed, notes?}.
- `POST /:id/sensory-evaluations` {trial_batch_id, scores:{taste,texture,appearance,aroma,consistency} كل واحد 1..5, comments?} ← overall = المتوسط، passed إن بلغ sensory_pass_score؛ النجاح ينقل إلى chef_review. 409 TRIAL_REQUIRED، 409 ALREADY_EVALUATED.
- `POST /:id/approvals/chef` {decision: approved|rejected, note} ← ينقل إلى cfo_review إذا تجاوزت |delta_pct| العتبة وإلا approved. 409 SENSORY_NOT_PASSED.
- `POST /:id/approvals/cfo` {decision, note}. 409 CHEF_APPROVAL_REQUIRED. 403 SELF_APPROVAL_FORBIDDEN لمقدّم المقترح في المستويين. الرفض يتطلب note (422 REJECTION_NOTE_REQUIRED). `warnings` تتضمن COST_CHANGED_SINCE_QUALITY_APPROVAL إذا تغيّر الأثر.
- `GET|PUT /settings/cfo-threshold` {threshold_pct}.
- `POST /:id/training-sessions` {station_id?, session_date?, trainer_id?, attendee_count, readiness_pct, notes?}، `POST /:id/training-sessions/:sid/void` {reason} (لا حذف).
- `POST /:id/actions/publish` {effective_date?} + ترويسة اختيارية `Idempotency-Key`. شرط: جلسة تدريب لكل محطة متأثرة وإلا 422 TRAINING_REQUIRED (missing_station_ids)؛ الجاهزية دون readiness_min_pct تحذير غير مانع (warnings: TRAINING_READINESS_LOW). تاريخ ماضٍ → 422 VALIDATION_ERROR؛ تاريخ مستقبلي → scheduled وينشر تلقائيًا. النشر لا يغيّر أي سعر بيع. استدعاء ثانٍ يعيد نفس النتيجة.
- `POST /:id/actions/rollback` {reason} — صلاحية **ppl.recipe.rollback** فقط (403 غير ذلك). ينشئ إصدارًا جديدًا بمحتوى الإصدار السابق ويطبّقه على نسخ الفروع المرتبطة معًا أو لا شيء. 409 NOT_CURRENT_VERSION، 422 NO_PREVIOUS_VERSION، 409 RECIPE_HAS_OPEN_DRAFT.
- `GET /:id/monitoring` (أيام المراقبة والانحراف، status: active|critical|closed)، `POST /:id/monitoring/extend` {days} (حد أقصى 30 يومًا من النشر)، `POST /monitoring/evaluate`.

## 8. لوحة وضوح المطبخ `kitchen-clarity`
- `GET /dashboard?branch_id&station_id&date`: plans (fulfillment_pct), bottlenecks_today, open_alerts, open_actions{info,warning,critical}, overdue_unattributed_waste, waste_by_cause, recipes_in_monitoring, proposals_waiting. شيف المحطة (بدون ppl.clarity.view_branch) يرى محطته فقط؛ 403 STATION_REQUIRED / STATION_SCOPE_DENIED.
- `POST /waste-attributions` {branch_id, movement_id?, recipe_id?, station_id?, item_id?, root_cause: recipe_defect|execution_error|forecast_error|storage|supplier_quality|equipment|other, impact_value?, incident_at?, notes?}؛ التصحيح ينشئ سجلًا جديدًا ويضع superseded_by على القديم. `GET /waste-attributions?branch_id&recipe_id`. `GET /waste-attributions/unattributed?branch_id&overdue_only` (هدر بلا سبب؛ متأخر بعد 48 ساعة).
- `GET /alerts?branch_id&status`، `POST /alerts/:id/resolve` (204). أنواع: waste_repeat, yield_deviation, monitoring_critical, unfrozen_plan, publish_failed, improvement_escalated.
- `GET|POST /improvement-actions`، `PATCH /improvement-actions/:id` {title, description, status: open|in_progress|done|cancelled, owner_user_id, due_date}. بعد 30 يومًا بلا تحديث ترتفع الخطورة درجة (info→warning→critical) ويُنشأ تنبيه.

## 9. المؤجَّل
التنبؤ الذكي (PPL-001..003)؛ إنشاء أمر شراء/تحويل فعلي من الاقتراح؛ الإشعارات الفورية (حاليًا جدول التنبيهات ppl_alerts)؛ الربط الكامل مع أوامر الإنتاج (PRD) بعد جاهزية جداول K2؛ بوابة التدريب مطبّقة على مسار النشر هنا فقط وليس على اعتماد الوصفة المباشر في RCP.
