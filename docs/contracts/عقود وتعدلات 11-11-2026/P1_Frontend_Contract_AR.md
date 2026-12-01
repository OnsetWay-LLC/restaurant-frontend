# عقد الفرونت - P1 (إصلاحات POS) - 2026-11-11

كل التغييرات **additive** (حقول جديدة / أكواد خطأ جديدة بدل 500) إلا ما هو مذكور BREAKING.

## 1) الدفع والإغلاق مع أسطر غير مرسلة (B1)
- `POST /pos/orders/:id/payments`: إذا في أسطر لسا ما انبعتت للمطبخ، النظام بيرسلها تلقائي قبل الدفع (نفس `actions/send`: خصم مخزون + قيد COGS).
  - لو فشل الإرسال: `409 INSUFFICIENT_STOCK` (نفس شكل الخطأ تبع send) **وما بتنسجل أي دفعة**، والطلب بيضل مفتوح.
  - الفرونت: اعرض نفس رسالة المخزون، ولا تفترض إنو الدفعة تمت.
- `POST /pos/orders/:id/actions/close`: جديد `422 POS_UNSENT_LINES` إذا بقي سطر pending.

## 2) الخصم اليدوي (B2)
`POST /pos/orders/:id/discounts`
| الحالة | الاستجابة |
|---|---|
| kind=percent و value>100 | 422 `POS_DISCOUNT_PERCENT_INVALID` (كان 500) |
| kind=amount و value > قيمة الأسطر المخصوم عليها | 422 `POS_DISCOUNT_EXCEEDS_TOTAL` + `max_amount` (كان 403 موافقة) |
اعمل تحقق مسبق بالواجهة، والباكند هو المرجع.

## 3) دمج الطلبات ونقل الأسطر (B3)
`actions/merge` و `actions/move-lines` ما عاد يرفضوا بسبب عرض تلقائي (promotion / VIP)؛ العروض بتنحسب من جديد على الطلبين. الرفض `422 POS_LINE_HAS_DISCOUNT` بضل فقط لما يكون على السطر **خصم يدوي أو ضيافة**. بعد الاستدعاء اعمل refresh للطلبين (المبالغ ممكن تتغير).

## 4) الدفع بنقاط الولاء (B4)
phone_last4 غلط => `422 LOY_IDENTITY_FAILED` مع `attempts_left` (كان 500). بعد 3 محاولات غلط: `422 LOY_ORDER_BLOCKED`. (نفس سلوك الـ PIN.)

## 5) المرتجع إلى الوسيلة الأصلية (B5)
`POST /pos/orders/:id/returns` مع `refund_to:'original'`:
- الطلب المدفوع بأكثر من وسيلة بيرجع كل جزء لوسيلته (نقد بس لحد المدفوع نقدا، النقاط بترجع لرصيد الزبون، بطاقة الهدية بترجع، البطاقة بتنعكس على مزود الدفع).
- التوزيع **تناسبي** حسب المتاح لكل وسيلة.
- نتيجة جديدة بالرد (إضافة): 
```json
{
  "refund_method": "split",
  "refund_to": "original",
  "split_refunds": [
    {"id":"...","refund_no":"RF-HO001-2026-000005","method":"loyalty_points","amount":"2.683"},
    {"id":"...","refund_no":"RF-HO001-2026-000006","method":"cash","amount":"8.657"}
  ],
  "tender_restore": {"method":"loyalty_points","restored_points":...}
}
```
- كائن المرتجع الرئيسي (الحقول الأخرى بالرد) هو أول مرتجع. إذا الطلب مدفوع بوسيلة وحدة: `split_refunds` فيه عنصر واحد و`refund_method` = اسم الوسيلة (زي قبل).
- كل وسيلة = سجل مرتجع (وإشعار دائن إلكتروني) مستقل؛ كلهم بعملية وحدة (يا كلهم يا ولا واحد).
- أخطاء: `422 POS_REFUND_TENDER_EXCEEDED` (المبلغ أكثر من المتاح بالوسائل الأصلية)، `422 RET_NO_ORIGINAL_PAYMENT`.
- فحص الدرج `RET_DRAWER_INSUFFICIENT` صار على الجزء النقدي فقط.
- `client_generated_id` بيمنع التكرار (الرد يرجع المرتجعات الموجودة).

## 6) مرتجع نقدي بدون دفع نقدي (B6)
`POST /pos/orders/:id/refunds` (method=cash) أو `/returns` (refund_to=cash): إذا الطلب ما اندفع نقدا (ولا شيك) => `422 POS_REFUND_NO_CASH_PAYMENT`. الفرونت: عطّل خيار النقد إذا الطلب بدون دفعة نقدية.

## 7) ربط تسليم النقد بإيداع بنكي (B7)
`POST /work-periods/cash-handovers/:id/actions/link-deposit`: `422 SES_BANK_DEPOSIT_NOT_FOUND` إذا الإيداع غير موجود، `422 SES_BANK_DEPOSIT_VOIDED` إذا ملغى.

## 8) ثانوي
رسالة `POS_MODIFIER_INVALID` صارت: "does not belong to this item or is not active" (نفس الكود).

## Migration
`20261111100000_p1_pos_fixes` (توسيع عمود `loy_redeem_attempts.method`). لازم تتشغّل قبل الاختبار.

## مش مشمول
تحسينات ثانوية بالتقرير (القائمة السوداء عند الربط، تخطي حالات KDS، سطر شحن المحفظة في X/Z، تقريب الخدمة بالضريبة).
