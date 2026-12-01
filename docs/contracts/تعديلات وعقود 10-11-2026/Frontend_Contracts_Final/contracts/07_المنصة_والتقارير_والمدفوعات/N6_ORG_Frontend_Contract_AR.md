# عقد الواجهة - N6_ORG: حوكمة المنظمة (إضافي فقط، لا تغييرات كاسرة)

القاعدة: كل المسارات تحت `/organization`، المصادقة Bearer، والمبالغ نصوص بأربع خانات عشرية (`"100.0000"`)، والتواريخ `YYYY-MM-DD`. الأخطاء بالشكل `{ code, message }` مع رمز HTTP المذكور.

## 1. طلبات الحسابات الفرعية
- `POST /account-requests` (org.account_request.create): `requesting_branch_id, proposed_parent_account_id, proposed_name_ar, proposed_name_en?, proposed_normal_balance?, proposed_statement?, purpose`.
- `GET /account-requests?status&branch_id&limit&offset`، `GET /:id` (org.account_request.view).
- `POST /:id/actions/approve` `{confirm_similar?, notes?}` (org.account_request.approve). خطأ `SIMILAR_ACCOUNT_EXISTS` 409 عند وجود حساب مشابه.
- `POST /:id/actions/reject` `{reason}` - السبب إلزامي (`REJECTION_REASON_REQUIRED` 422).
- `POST /:id/actions/cancel`.
- الحالات: pending_approval, approving, approved, rejected, cancelled.

## 2. السياسات الموروثة
- `POST /policies` `{policy_key, policy_type: number|percent|money|boolean|string|json, value, description?, effective_from?}` (org.policy.configure).
- `PATCH /policies/:id` `{value, effective_from?, description?, reason?}` ينشئ نسخة جديدة. `GET /policies/:id/versions`.
- `GET /policies/:key/resolve?branch_id&at` القيمة الفعلية للفرع بعد الوراثة والتجاوز. `GET /policies/:key/history`، `/:key/timeline?branch_id`.
- التجاوزات: `POST /policies/:id/overrides` `{branch_id, override_value, reason, effective_from, expires_at?, include_descendants?}` (org.policy.override.request)؛ `GET /policies/:id/overrides`؛ `POST /policies/:id/overrides/:overrideId/actions/{approve|reject|end|extend}` (org.policy.override.approve). `reject` يتطلب `reason`، و`extend` يتطلب `expires_at`.
- التدقيق: `GET /policies/audit?from&to&branch_id&key`، `GET /policies/audit/export`.
- أخطاء: POLICY_KEY_EXISTS, POLICY_NOT_FOUND, POLICY_VALUE_INVALID, OVERRIDE_REASON_REQUIRED, POLICY_OVERRIDE_CONFLICT.

## 3. مراكز التكلفة (يقرؤها N7)
- `POST /cost-centers` `{branch_id, parent_cost_center_id?, code, name_ar, name_en?, description?}` (org.cost_center.manage).
- `GET /cost-centers?branch_id&status&tree=true`، `GET/PATCH/DELETE /cost-centers/:id`. الحذف لمركز مستخدم: `COST_CENTER_IN_USE` 409. أقصى عمق 8 مستويات.

## 4. الأبعاد
- `GET/POST /dimensions` `{code, name_ar, name_en?, description?}`؛ `GET/PATCH/DELETE /dimensions/:id`.
- `POST /dimensions/:id/values` `{parent_value_id?, code, name_ar, name_en?}`؛ `PATCH/DELETE /dimensions/:id/values/:valueId`.
- `PUT /dimension-tags` `{entity_type, entity_id, value_ids[]}`؛ `GET /dimension-tags?entity_type&entity_id`.
- تجاوز حد الأبعاد: `ENTITLEMENT_EXCEEDED` 403.

## 5. المعاملات بين الفروع
- ترويسة `Idempotency-Key` إلزامية. `POST /intercompany-transactions` `{from_branch_id, to_branch_id, amount, currency_code?, transaction_type: inventory_transfer|cash_transfer|shared_service, from_account_id, to_account_id, entry_date?, description?}` (org.intercompany.create).
- نفس المفتاح مع محتوى مختلف: `IDEMPOTENCY_KEY_REUSED` 409. فشل الترحيل: `INTERCOMPANY_POSTING_FAILED` 422 (الحالة failed ويمكن `actions/retry`). اختلاف العملة: `INTERCOMPANY_CURRENCY_MISMATCH` 422.
- `GET /intercompany-transactions?branch_id&status&from&to`، `GET /:id`، `POST /:id/actions/reverse` `{reason}`.
- المطابقة: `POST /intercompany-reconciliations/actions/run` (Idempotency-Key) `{period_start, period_end, branch_ids?}`؛ `GET /intercompany-reconciliations`، `GET /:id`، `POST /:id/actions/resolve` `{reason, adjustment_entry_id?}`.

## 6. القوائم الموحدة
- `POST /consolidation-runs` `{period_start, period_end, mode: draft|posted, branch_ids?, root_branch_id?, confirm_new_version?, notes?}` (org.consolidation.generate).
- `GET /consolidation-runs`، `GET /consolidation-runs/:id`، `GET /consolidation-runs/:id/statements`، `GET /consolidation-runs/:id/export?format=csv|json`، `GET /elimination-entries`.
- أخطاء: PERIOD_NOT_CLOSED 409، CONSOLIDATION_ALREADY_POSTED 409 (أعد الطلب مع `confirm_new_version:true` لإنشاء نسخة جديدة).
- الأرصدة النقدية والمخزنية تظهر كصفوف `balance_memo` غير مطبقة. فرق الترجمة 0.0000. لا تصدير PDF/Excel حالياً.

## 7. تفعيل الفروع
- `POST /activations` `{branch_id, module_code, activated_from, activated_to?, notes?}`، `POST /activations/bulk` `{branch_ids[], module_codes[], activated_from, activated_to?}`، `GET /activations?branch_id&module_code&status`، `PATCH /activations/:id`، `POST /activations/:id/actions/revoke`.
- `GET /posting-guard/check?branch_id&module_code&date` يعيد السماح من عدمه. الإنفاذ معطل افتراضياً (`enforce_activation=false` في الإعدادات). عند تفعيله: `MODULE_NOT_ACTIVE` 403 و`PERIOD_CLOSED` 409. التداخل: `ACTIVATION_OVERLAP` 409.

## 8. إعادة هيكلة التسلسل
- `POST /branches/:id/actions/restructure` `{new_parent_branch_id, effective_date, reason?}` (org.branch.restructure). التاريخ اليوم = تطبيق فوري، مستقبلي = مجدول.
- `GET /branches/:id/hierarchy-history`، `POST /branches/:id/hierarchy-history/:historyId/actions/cancel`، `GET /hierarchy?as_of`.
- `GET/PUT /contract-linking-rules` `{rules:[{parent_contract_type, child_contract_type, is_allowed}]}`.
- أخطاء: HEAD_OFFICE_CANNOT_BE_MOVED, HIERARCHY_CYCLE 409, CONTRACT_LINK_NOT_ALLOWED, RESTRUCTURE_ALREADY_SCHEDULED.

## 9. الهويات الضريبية
- `GET/POST /branches/:id/tax-identities` `{legal_name, tax_registration_no, commercial_registration_no?, country_code, valid_from, valid_to?}`، `PATCH /branches/:id/tax-identities/:identityId` `{legal_name?, valid_to?}`، `GET /branches/:id/tax-identities/active?date`، `GET /tax-identities/expiring?days`.
- أخطاء: TAX_IDENTITY_OVERLAP 409, NO_ACTIVE_TAX_IDENTITY 422. صيغ الأرقام الضريبية افتراضات قابلة للتعديل.

## 10. الإعدادات
`GET/PATCH /settings`: account_request_sla_hours, activation_notice_days, enforce_activation, ic_auto_reconcile, ic_reconcile_day, ic_variance_tolerance, tax_identity_notice_days, max_dimensions.

## الإشعارات الجديدة
org.account_request.pending|escalated|decided، org.policy_override.pending|decided، org.activation.expiring|expired، org.tax_identity.expiring، org.intercompany.variance.

## مؤجل
إغلاق الفترات الهرمي (BR-ORG-13)، تصدير PDF/Excel للقوائم الموحدة، تحويل العملات في المعاملات بين الفروع.
