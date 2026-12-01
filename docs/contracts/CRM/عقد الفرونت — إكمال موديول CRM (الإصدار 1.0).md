# عقد الفرونت — إكمال موديول CRM (الإصدار 1.0)

التاريخ: 2026-11-01 — يُكمل CRM-1 (العملاء، الحساسية، VIP، الزيارات) ولا يلغي أي شي منه. كل المسارات تحت `/api/v1`، والـ Bearer مطلوب، والصلاحيات `scope: any` ما لم يُذكر غير ذلك.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق بشكل `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، و422 لقواعد العمل بشكل `{ code, message }`.
- **المبالغ في المحفظة:** نصوص (string) بحد أقصى 4 خانات عشرية، مثل `"50.000"`. أرقام المبالغ في الاستجابة نصوص أيضاً.
- **العميل المدموج** (`merged_into` غير فارغ) لا يظهر في `GET /customers` ولا `lookup`.
- **العميل المجهول** (بعد المسح): الاسم `Anonymized customer` والهاتف `ANON-xxxxxxxx`.

## 1) العملاء — التعديلات على الموجود

- حقل جديد في العميل: `churn_risk_score` (0–100 أو null)، `health_orders_90d`، `health_spend_90d`، `merged_into`.
- `segment_code` صار يقبل: `new | active | regular | at_risk | churned`.
- `consent_version` إذا ما انبعت بالإنشاء ياخد النسخة الحالية من إعدادات CRM.
- **تغيير الهاتف** (`PATCH /customers/:id` بهاتف مختلف) يتطلب الصلاحية `crm.customer.change-phone` (مدير فرع وفوق)، وإلا 403 `CRM_PHONE_CHANGE_FORBIDDEN`. القديم والجديد يُسجلان بسجل التدقيق.

## 2) العناوين — `customers/:customerId/addresses`

| الطريقة | المسار        | الصلاحية             |
| ------- | ------------- | -------------------- |
| GET     | `/`           | `crm.address.view`   |
| POST    | `/`           | `crm.address.manage` |
| PATCH   | `/:addressId` | `crm.address.manage` |
| DELETE  | `/:addressId` | `crm.address.manage` |

الجسم عند الإنشاء: `line1` (إجباري), `label, line2, city, area, building, notes, latitude, longitude, is_default`. أول عنوان يصير افتراضي تلقائياً، وتعيين عنوان افتراضي يلغي الباقي. أخطاء: `CRM_ADDRESS_NOT_FOUND`.

## 3) الملاحظات — `customers/:customerId/notes`

GET/POST/PATCH `/:noteId`/DELETE `/:noteId` — صلاحيات `crm.note.view|manage`.
الجسم: `body` (إجباري), `visibility` (`all` | `managers`)، `is_pinned`.
ملاحظات `managers` لا تظهر إلا لمن عنده `crm.note.manage`، وغيره يرجع له `CRM_NOTE_MANAGERS_ONLY` عند المحاولة المباشرة. المثبّتة أولاً بالقائمة.

## 4) المناسبات

- `GET customers/:customerId/occasions` — `crm.occasion.view`
- `POST customers/:customerId/occasions` — `crm.occasion.manage`: `occasion_type` (`birthday|anniversary|other`), `month` 1–12, `day` 1–31, `year?`, `label?`. تاريخ غير منطقي → `CRM_OCCASION_DATE_INVALID`.
- `DELETE customers/:customerId/occasions/:occasionId`
- `GET crm/occasions/upcoming?days=30&occasion_type=` — القادمة خلال N يوم بتوقيت المطعم.

## 5) المحفظة — `customers/:customerId/wallet`

| الطريقة | المسار                     | ملاحظة                                                                           |
| ------- | -------------------------- | -------------------------------------------------------------------------------- |
| GET     | `/`                        | `{ balance, funding_by_branch:[{branch_id, branch_name, balance}], updated_at }` |
| GET     | `/transactions?page&limit` | سجل الحركات (append-only)                                                        |
| POST    | `/topups`                  | شحن — `crm.wallet.topup`                                                         |
| POST    | `/adjustments`             | تسوية — `crm.wallet.adjust` (محاسب/CFO/مالك)                                     |

**الشحن:** `{ amount, method: cash|card|bank_transfer, branch_id, terminal_id?, reference? }`.

- `cash` يتطلب `terminal_id` وجلسة صندوق مفتوحة، وإلا `CRM_WALLET_TERMINAL_REQUIRED` أو `POS_NO_OPEN_SHIFT`. المبلغ النقدي يدخل في المتوقع بالصندوق.
- `reference` اختياري (رقم العملية للبطاقة/التحويل) ويُخزَّن مع الحركة.
- الترويسة **`Idempotency-Key`** إجبارية (8–100 حرف)، وإعادة نفس المفتاح بنفس المبلغ ترجع نفس النتيجة، وبمبلغ مختلف `IDEMPOTENCY_KEY_REUSED`.

**التسوية:** `{ amount, direction: in|out, branch_id, reason }` + `Idempotency-Key`. `out` أكبر من الرصيد → `CRM_WALLET_INSUFFICIENT`.

**أنواع الحركة:** `topup, spend, refund, adjust_in, adjust_out, reversal`. `amount` سالب للصرف. كل حركة فيها `balance_after`, `branch_id`, `funding` (من أي فرع جاءت الأموال).

**المحاسبة (للعلم):** الشحن يقيد مدين وسيلة الدفع / دائن `customer_deposits` بدفتر فرع الشحن. الصرف من فرع آخر يُسوّى بين الفرعين تلقائياً عبر الفرع الأم.

### الربط مع الـ POS

- الدفع بالمحفظة: `POST /pos/orders/:id/payments` بـ `method: "credit"` (ما يحتاج `reference`). الطلب لازم يكون عليه عميل، وإلا `POS_CUSTOMER_REQUIRED`. الرصيد غير كافٍ → `CRM_WALLET_INSUFFICIENT`.
- عكس دفعة المحفظة (`.../payments/:paymentId/actions/reverse`) يرجّع الرصيد تلقائياً (حركة `reversal`).
- استرجاع إلى المحفظة: `POST /pos/orders/:id/refunds` بـ `method: "credit"` يضيف حركة `refund`.

## 6) خصم VIP التلقائي (في الـ POS)

لا واجهة إضافية. عند ربط عميل VIP بالطلب يظهر في `discounts[]` بند `source: "vip_auto"` تلقائياً حسب سياسة الفئة، ويختفي عند فصل العميل.

- لا يحتاج موافقة مدير.
- إن كانت السياسة `stackable=false` ينسحب أمام أي خصم آخر على الطلب ويرجع عند إزالته.
- نسبة مع سقف (`max_discount_amount`) تتحول لمبلغ ثابت عند بلوغ السقف.
- `scope: matched_categories` يُعامل حالياً كخصم على كامل الطلب.
- يتجمد بعد أول دفعة.

## 7) الإحصائيات والصحة

- بعد كل فاتورة مدفوعة: زيارة واحدة لكل طلب، `lifetime_orders/lifetime_spend` يزيدان، وتُقيَّم فئة VIP (ترقية فورية، وخفض بعد فترة السماح).
- بعد كل استرجاع: `lifetime_spend` ينقص ويُسجل بالتدقيق.
- **مهمة يومية** تحسب `segment_code` و`churn_risk_score` (50% حداثة + 30% هبوط التكرار + 20% هبوط الإنفاق) وتقيّم VIP للجميع. عتبات الأيام من الإعدادات (§10).
- يدوياً: `POST crm/health/actions/recalculate` (صلاحية `crm.segment.manage`) — بدون جسم، ويرجع `{ customers_updated, vip_customers_checked }`.

## 8) الشرائح اليدوية — `crm/segments`

- `GET /` · `GET /:id` · `POST /` · `PATCH /:id` · `DELETE /:id` · `GET /:id/members?page&limit`
- `POST /preview` بالجسم `{ rules }` يرجع `{ count, sample[10] }` بدون حفظ.
- `rules` (كلها اختيارية وتُجمع بـ AND): `min_spend, max_spend, min_visits, max_visits, branch_id, last_order_older_than_days, last_order_within_days, health[], vip_tier_ids[], has_allergy`.
- الاسم مكرر → `CRM_SEGMENT_NAME_EXISTS`. حفظ الشريحة يخزن `last_count`.
- صلاحيات: `crm.segment.view` للقراءة والمعاينة، `crm.segment.manage` للتعديل.

## 9) الخصوصية

### طلبات DSAR — `crm/dsar`

`GET /?status&customer_id&page&limit` · `POST /` `{ customer_id, request_type: access|rectify|erase|portability, details? }` · `GET /:id` · `POST /:id/actions/start` · `POST /:id/actions/complete` · `POST /:id/actions/reject {reason}`.

- المهلة 30 يوم من `requested_at` (الحقل `due_at`).
- `complete` لنوع `access/portability` يرجع حزمة البيانات (عميل، عناوين، تفضيلات، ملاحظات، مناسبات، زيارات، محفظة، حركاتها، الطلبات).
- `rectify`: جسم `complete` `{ fields: { name?, email?, dob? } }` وإلا `CRM_DSAR_FIELDS_REQUIRED`.
- `erase`: يجهّل العميل. يُمنع إن كان له رصيد محفظة أو طلب مفتوح → `CRM_ERASE_BLOCKED`.
- الحالة الخاطئة → `CRM_DSAR_STATE`.

### الاحتفاظ — `crm/retention` (`crm.privacy.manage`)

- `GET /candidates?limit` عملاء غير نشطين بعد `retention_months` وبدون رصيد.
- `POST /actions/anonymize` `{ customer_ids?: [] }` (بدونها = كل المرشحين، حتى 200) يرجع `{ anonymized, skipped[] }`.
- مهمة شهرية تلقائية إذا `auto_anonymize` مفعّل.

## 10) الإعدادات — `crm/settings`

`GET` (`crm.settings.view`) و`PUT` (`crm.settings.configure`) بجسم جزئي: `retention_months` (1–240)، `auto_anonymize`، `consent_version`، `consent_text`، `health_active_days`، `health_regular_days`، `health_at_risk_days` (لازم active < regular < at_risk وإلا `CRM_HEALTH_THRESHOLDS_INVALID`). القيم الافتراضية: 36 شهر، 30/60/90 يوم، `consent_version: "v1"`.

## 11) دمج المكررين

`POST customers/:customerId/actions/merge` (`crm.customer.merge`) — الجسم `{ duplicate_id, reason }`؛ `:customerId` هو **الأساسي** الذي يبقى.
ينقل الطلبات والفواتير والدفعات والشيكات والاسترجاعات والزيارات والملاحظات والمناسبات وطلبات DSAR وإعفاءات الضريبة، وعناوين غير افتراضية، ويدمج التفضيلات، ويأخذ الأعلى من حد الائتمان وفئة VIP، ويحوّل رصيد المحفظة بحركات `adjust_out/adjust_in`. المكرر يُعلَّم `merged_into`. أخطاء: `CRM_MERGE_SAME_CUSTOMER`, `CRM_MERGE_NOT_ALLOWED`, `CRM_CUSTOMER_NOT_FOUND`.

## 12) الصلاحيات الجديدة

`crm.address.view/manage`, `crm.note.view/manage`, `crm.occasion.view/manage`, `crm.wallet.view/topup/adjust`, `crm.segment.view/manage`, `crm.dsar.view/manage`, `crm.privacy.manage`, `crm.settings.view/configure`, `crm.customer.merge`, `crm.customer.change-phone`.
المالك لكل شي؛ المدير العام لكلها ما عدا `wallet.adjust`؛ المحاسب/CFO للعرض + `wallet.adjust`؛ الكاشير والويتر مجموعات جزئية؛ المدقق للعرض.

## 13) تنبيه القائمة السوداء

العميل `is_blacklisted` يرجع بالـ lookup وبـ `GET /customers/:id` مع `blacklist_reason`؛ على الفرونت إظهار تنبيه عند ربطه بالطلب (الحظر نفسه قرار الكاشير). تنبيه الحساسية موجود من CRM-1.

## 14) المؤجل (خارج هذا الإصدار)

الولاء/النقاط (LOY)، الحملات (MKT)، ربط المبيعات (SAL)، العروض (PRM)، وتطبيق `scope: matched_categories` فعلياً.
