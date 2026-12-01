# O1 - عقد الواجهة: أثر نوع العقد للفرع (contract_type)

الأنواع: `company_owned` (مملوك) / `franchise` (امتياز) / `managed_third_party` (مُدار من طرف ثالث).

## 1) تعديل نوع العقد: `PATCH /organization/branches/:id`
الحقول الجديدة (اختيارية): `confirm_contract_type_change` (boolean)، `contract_type_change_reason` (نص).
إذا كان للفرع قيود محاسبية مرحّلة ولازم تغيّر النوع، لازم ترسل الاثنين:
```json
{ "contract_type": "franchise", "confirm_contract_type_change": true, "contract_type_change_reason": "توقيع عقد امتياز" }
```
الأخطاء:
- 409 `CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION` (الحقول `from`,`to`): اعرض شاشة تأكيد واطلب السبب ثم أعد الإرسال.
- 409 `CONTRACT_LINKING_RULE_VIOLATED` (`parent_contract_type`,`child_contract_type`,`child_branch_id?`): التغيير يخالف قواعد الربط مع الفرع الأم أو الفروع التابعة.
يُسجَّل الحدث `branch_contract_type_changed` في سجل التدقيق.

## 2) قائمة الفروع: `GET /organization/branches?contract_type=franchise`
قيمة غير صحيحة => 422 `INVALID_CONTRACT_TYPE`.

## 3) القوائم الموحدة: `GET /accounting/reports/consolidated?ownership_scope=owned|all|franchise`
- الافتراضي `owned`: مملوك + مُدار؛ فروع الامتياز خارج التوحيد.
- `all`: الكل؛ `franchise`: فروع الامتياز فقط (مع حسابات 1108 الخاصة بها في الفرع الأم).
- حسابات الجاري 1108/2105 لفرع الامتياز **لا تُستبعد** (ذمة حقيقية مع صاحب الامتياز): `eliminated=false`.
- الرد: `ownership_scope`, و`entities[].contract_type` (اعرضه كعمود/وسم لكل فرع).
- نفس الحقل `ownership_scope` اختياري في `POST /organization/consolidation-runs` (الافتراضي `owned`؛ يُتجاهل إذا أرسلت `branch_ids`).

## 4) الفواتير والفاتورة الإلكترونية
- فرع امتياز بدون هوية ضريبية سارية بتاريخ المستند: 422 `TAX_IDENTITY_REQUIRED` عند إصدار فاتورة POS (الدفع)، ترحيل فاتورة مبيعات، ترحيل إشعار دائن، أو بناء الفاتورة الإلكترونية. وجّه المستخدم لشاشة الهويات الضريبية للفرع.
- حقل جديد `seller` في ردود فاتورة POS وفاتورة المبيعات والإشعار الدائن:
```json
"seller": { "legal_name": "شركة س للمطاعم", "tax_number": "123456789", "commercial_register": "98765", "contract_type": "franchise", "source": "branch_tax_identity" }
```
`source`: `branch_tax_identity` | `restaurant_profile` (فروع غير الامتياز بدون هوية) | `missing`. اطبع اسم الكيان القانوني والرقم الضريبي من `seller` في رأس الفاتورة.
- الإقرار الضريبي لفرع الامتياز: استخدم `book_branch_id=<الفرع>` (إقرار مستقل).

## ما لا يشمله
العمولات/رسوم الإدارة (وحدة FRN لاحقاً). نوع العقد لا يؤثر على المخزون أو الرواتب أو دليل الحسابات.
