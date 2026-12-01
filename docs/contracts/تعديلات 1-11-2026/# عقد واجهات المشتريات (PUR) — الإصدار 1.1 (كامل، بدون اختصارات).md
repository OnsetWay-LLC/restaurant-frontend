# عقد واجهات المشتريات (PUR) — الإصدار 1.1 (كامل، بدون اختصارات)

> **المصدر:** مستخرج من الكود الفعلي (`src/modules/purchasing/**`، الـ DTOs، الـ services/repositories، الـ migrations) بتاريخ 2026-11-01. يحل محل v1.0.
> **الفرق عن v1.0:** كل endpoint مكتوب كامل (الصلاحية، الـ body، الـ query، الرد، الـ events، الأخطاء). ما في أي إحالة على نسخة سابقة.
> **قاعدة:** ما في شي بهالعقد مخترع. اللي ما لقيته مؤكد بالكود حاطه تحت وسم **(غير مؤكد)** أو بقسم الملاحظات (§18).

Base URL: `/api/v1` — كل المسارات تحت `/api/v1/purchasing/...` إلا اللي مكتوب غير هيك (`/public/rfq-responses/...`).

---

## 0) قواعد عامة (تنطبق على كل شي)

### 0.1 أنواع القيم بالرد

| النوع                         | الشكل بالـ JSON                                                    | مثال                                     |
| ----------------------------- | ------------------------------------------------------------------ | ---------------------------------------- |
| uuid                          | string                                                             | `"3f6b1c2e-8d44-4c1a-9a57-5b2f0e7a1c10"` |
| تاريخ (date)                  | string `YYYY-MM-DD` (يرجع نص مش `Date`)                            | `"2026-10-29"`                           |
| وقت (timestamptz)             | string ISO-8601 UTC                                                | `"2026-10-29T08:15:42.118Z"`             |
| مبلغ / كمية / نسبة            | **string** بـ 4 خانات عشرية (النسب المئوية بتقارير الأداء 2 خانات) | `"125.5000"`, `"10.0000"`, `"98.50"`     |
| عدّادات / أيام / أرقام الأسطر | number                                                             | `3`, `30`                                |
| boolean                       | boolean                                                            | `true`                                   |
| null                          | `null` صريح (الحقل بيجي دايماً، ما بينحذف)                         | `null`                                   |

> لا تحسب بـ JS Number على المبالغ. استعمل decimal library أو اعرضها كنص.

### 0.2 أنواع القيم بالطلب (Request) — **مهم، فيه تفاوت**

| الحالة                                                      | النوع المقبول                                                                                         | وين                                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| معظم الـ DTOs (كميات، أسعار، مبالغ)                         | **JSON number** بحد أقصى 4 خانات عشرية (`IsNumber{maxDecimalPlaces:4}`)                               | PR/RFQ/PO/receipt/invoice/debit-note/landed-cost/statement/unlinked-return/supplier-items/settings    |
| **المدفوعات** `amount`                                      | **string فقط** يطابق `^\d{1,14}(\.\d{1,4})?$` ، مثال `"125.5000"` أو `"125"`. إذا بعتّ number → `400` | `POST /payments` (allocations[].amount)، `POST /invoices/:id/payments`، `POST /invoices/:id/allocate` |
| **المرتجع المرتبط** `lines[].qty`                           | **string فقط** بنفس الـ regex                                                                         | `POST /returns`، `PATCH /returns/:id`                                                                 |
| حقول `@Type(()=>Number)` (أرقام من query، `declared_total`) | number أو نص رقمي                                                                                     | query: `page, limit`، body: `declared_total`                                                          |

### 0.3 الـ ValidationPipe العام

`{ whitelist: true, forbidNonWhitelisted: true, transform: true }`

- أي حقل مش معرّف بالـ DTO → `400` (مثلاً تبعت `item_id` بـ PATCH supplier item).
- رسالة الخطأ بالشكل القياسي لـ Nest:

```json
{
  "statusCode": 400,
  "message": [
    "qty must not be less than 0.0001",
    "lines must contain at least 1 elements"
  ],
  "error": "Bad Request"
}
```

- الأخطاء المخصصة من الـ services (الأغلبية الساحقة):

```json
{ "code": "OVER_PAYMENT", "message": "…", "statusCode": 409 }
```

(بعضها بيضيف حقول إضافية مثل `open_lines`). **ما في exception filter عام** — الشكل بيجي كما رمته الـ service.

- `IsOptional()` بـ class-validator بيقبل `null` و`undefined` معاً. يعني `null` على حقل مش معرّف `| null` ممكن يعدّي الـ validation (انظر §18).

### 0.4 التصفح (Pagination) — الشكل الموحد

```json
{ "items": [ … ], "total": 57, "page": 1, "limit": 50 }
```

| الـ endpoint                                                                 | default limit | max limit                   | تجاوز الحد |
| ---------------------------------------------------------------------------- | ------------- | --------------------------- | ---------- |
| suppliers                                                                    | 20            | 100                         | 400        |
| purchase-requests, rfqs, purchase-orders, returns, debit-notes, landed-costs | 50            | 200                         | 400        |
| goods-receipts, invoices, payments                                           | 25            | 200                         | 400        |
| statements                                                                   | 50            | 200 (بيقصّ بصمت، ما في 400) | يقصّ       |
| reports (اللي فيها paging)                                                   | 100           | 500                         | 400        |

`page` ≥ 1، default 1.
**ملاحظة:** `suppliers/:id/items` و`suppliers/:id/contacts` و`supplier-items/by-item` و`suppliers-scoring` و`goods-receipts/reject-reasons` = **مصفوفة عارية `[...]` بدون** `{items,total}`.

### 0.5 أكواد HTTP

- `POST` الإنشاء = `201`. `POST .../actions/*` = `200` (جدول الاستثناءات تحت). `GET/PATCH/PUT/DELETE` = `200`.
- `POST` بـ `201`: كل الإنشاءات (`POST /`)، `from-receipt`، `from-order`، `from-reorder-alert`، `POST /payments`، `POST /invoices/:id/payments`، `POST /suppliers/:id/items|contacts`، `POST /statements`، `POST /returns/unlinked`.
- `POST` بـ `200`: كل `actions/*`، `rfqs/:id/quotes`، `rfqs/:id/award`، `rfqs/:id/award-lines`، `rfqs/:id/suppliers/:sid/actions/resend`، `payments/:voucherId/void`، `invoices/:id/allocate`، `POST /public/rfq-responses/:token`.
- `401` توكن غلط/ناقص. `403`:

```json
{
  "statusCode": 403,
  "code": "PERMISSION_DENIED",
  "message": "Permission 'pur.order.create' is required.",
  "required_permission": "pur.order.create"
}
```

أو `{"code":"SCOPE_OUT_OF_BOUNDS","message":"This resource is outside your branch scope."}` (المستند بفرع برا نطاق المستخدم)، أو `BRANCH_SCOPE_REQUIRED`.

- `:id` اللي مش UUID → `400` (`ParseUUIDPipe`).
- القوائم بتتفلتر بصمت حسب نطاق فروع المستخدم؛ الـ GET بالـ id لمستند برا النطاق = `403 SCOPE_OUT_OF_BOUNDS`.

### 0.6 الصلاحيات (scope)

`scope:'any'` = أي مستخدم عنده الصلاحية على أي فرع بنطاقه. `scope:'tenant'` = الصلاحية لازم تكون على مستوى المالك/الأب (مش فرع). قيم الصلاحية مذكورة بكل endpoint.

### 0.7 شكل الـ event (عنصر `events[]`)

يرجع بمستندات: request, rfq, order, receipt, invoice (بـ `GET /:id` والـ actions). **`DocumentEventRow`:**

```json
{
  "id": "a1d0…",
  "document_type": "order",
  "document_id": "5e7c…",
  "event": "submitted",
  "from_status": "draft",
  "to_status": "pending_approval",
  "note": null,
  "actor_user_id": "9b2e…",
  "actor_name": "Ahmad Khalil",
  "created_at": "2026-10-29T08:15:42.118Z"
}
```

- مرتبة تصاعدياً (الأقدم أولاً). `from_status/to_status/note/actor_*` ممكن `null`.
- قيم `event` الموجودة بالكود: `created, updated, submitted, approved, rejected, sent, quote_recorded, awarded, cancelled, closed, superseded, status_changed, posted, reversed, matched, match_overridden, inspected, over_receipt_approved, payment_allocated, payment_voided, created_from_return`.
- `document_type` ∈ `request | rfq | order | receipt | invoice | return | debit_note | landed_cost`.
- **استثناءات الشكل:** المرتجعات (`ReturnEventView`: بدون `document_type/document_id`، فيه `actor_name`)، الإشعارات الدائنة (`debit_notes`: صفوف خام من الجدول — فيها `document_type/document_id` **بدون** `actor_name`)، والتكاليف الإضافية (`landed-costs`: **ما في events بالرد أبداً**). التفاصيل بأقسامها.

### 0.8 شكل الـ `approval` (`DocumentApprovalState`)

يرجع بـ `GET /:id` لـ **purchase-requests و purchase-orders و invoices فقط** (وبكل action بيرجع نفس الـ view):

```json
{
  "mode": "policy",
  "requires_approval": true,
  "round_no": 1,
  "total_levels": 2,
  "current_level": 1,
  "levels": [
    {
      "level_no": 1,
      "name": "Purchasing manager",
      "role_codes": ["purchasing_manager"],
      "users": [
        { "id": "…", "username": "mkhalid", "full_name": "Mohammad Khalid" }
      ],
      "status": "current",
      "signature": null
    },
    {
      "level_no": 2,
      "name": "Finance",
      "role_codes": ["finance_manager"],
      "users": [],
      "status": "waiting",
      "signature": null
    }
  ],
  "history": [
    {
      "id": "…",
      "document_type": "pur_order",
      "document_id": "…",
      "document_number": "PO-000123",
      "branch_id": "…",
      "round_no": 1,
      "level_no": 1,
      "total_levels": 2,
      "level_name": "Purchasing manager",
      "decision": "approved",
      "is_final": false,
      "reason": null,
      "matched_by": "role",
      "matched_role_code": "purchasing_manager",
      "actor_user_id": "…",
      "actor_username": "mkhalid",
      "actor_full_name": "Mohammad Khalid",
      "actor_email": null,
      "actor_role_codes": ["purchasing_manager"],
      "session_id": null,
      "device_id": null,
      "ip_address": "10.0.0.5",
      "created_at": "2026-10-29T09:02:11.000Z"
    }
  ]
}
```

- `mode` ∈ `policy | none | permission`. `levels[].status` ∈ `signed | current | waiting`. `signature` = صف history للتوقيع أو `null`.
- التوقيع للطلب/الأمر/الفاتورة:
  - الطلب والأمر: **فقط** عبر `POST /api/v1/approvals/documents/{pur_request|pur_order}/{id}/approve|reject` (ما في approve/reject داخل `/purchasing` لهدول).
  - الفاتورة: عبر نفس الـ endpoint الموحد **أو** `POST /purchasing/invoices/:id/actions/approve|reject` (§9).
- اعتماد المستند اللي أنشأته بنفسك ممنوع من محرك الموافقات (`403 SELF_APPROVAL_FORBIDDEN`) إلا إذا الإعداد المحاسبي `allow_self_approval` مفعل.

### 0.9 Body الموحد للإلغاء/الإغلاق (`PurchaseReasonDto`)

```json
{ "reason": "المورد ما عاد يورد هالصنف" }
```

`reason`: string، **مطلوب**، طول 3 إلى 500. (استثناءات مذكورة بأقسامها: الإيصالات تقبل نفس الشكل، الإعتماد الزائد 5..500، إلخ.)

---

## 1) الإعدادات — `/purchasing/settings`

| Method/Path                | الصلاحية                          | ملاحظة                                          |
| -------------------------- | --------------------------------- | ----------------------------------------------- |
| `GET /purchasing/settings` | `pur.settings.view` (tenant)      | يرجع الصف الوحيد                                |
| `PUT /purchasing/settings` | `pur.settings.configure` (tenant) | **جزئي (PATCH-like)**: بتبعت بس اللي بدك تغيّره |

**Body (`PUT`) — كل الحقول اختيارية:**
| الحقل | النوع | القيود |
|---|---|---|
| price_tolerance_pct | number | 0..100، خانتين عشريتين |
| qty_tolerance_pct | number | 0..100، خانتين |
| over_receipt_pct | number | 0..100، خانتين |
| block_unmatched_invoice | boolean | |
| require_po | boolean | |
| default_payment_terms_days | integer | 0..365 |
| tolerance_amount | number | ≥ 0، 4 خانات |
| over_receipt_requires_approval | boolean | |
| unlinked_return_requires_approval | boolean | |
| award_justification_threshold | number | ≥ 0، 4 خانات (0 = مطفي) |
| rfq_link_valid_days | integer | 1..90 |
| qc_required | boolean | |

- body فاضي `{}` = لا شي بيتغير، بيرجع الإعدادات الحالية `200` (ما في 400).
- `null` لأي حقل: بيعدّي الـ validation لكن بينكتب على عمود NOT NULL → خطأ DB (`500`). **لا تبعت null.** (§18)

**الرد (`GET` و`PUT`):**

```json
{
  "price_tolerance_pct": "2.00",
  "qty_tolerance_pct": "5.00",
  "over_receipt_pct": "10.00",
  "block_unmatched_invoice": true,
  "require_po": false,
  "default_payment_terms_days": 30,
  "tolerance_amount": "5.0000",
  "over_receipt_requires_approval": true,
  "unlinked_return_requires_approval": true,
  "award_justification_threshold": "1000.0000",
  "rfq_link_valid_days": 14,
  "qc_required": false,
  "updated_at": "2026-10-28T10:00:00.000Z",
  "updated_by": "9b2e…"
}
```

(النسب `numeric(…,2)` والمبالغ 4 خانات كنص؛ `updated_at/updated_by` ممكن `null` إذا ما اتعدلت أبداً.)
**أخطاء:** فقط 400 (validation) و403.

---

## 2) الموردين — `/purchasing/suppliers`

### الشكل `SupplierView`

```json
{
  "id": "c0a8…",
  "code": "SUP-000012",
  "name": "شركة الأفق للخضار",
  "tax_registration_no": "123456789",
  "phone": "0791234567",
  "email": "sales@ofoq.example",
  "payment_terms_days": 30,
  "category": "vegetables",
  "status": "active",
  "blacklist_reason": null,
  "payable_account_id": "7d21…",
  "payable_account_code": "2101-012",
  "payable_account_name": "Payable - الأفق للخضار",
  "archived_at": null,
  "created_at": "2026-10-01T07:00:00.000Z",
  "created_by": "9b2e…",
  "updated_at": null,
  "updated_by": null
}
```

`status` ∈ `active | inactive | blacklisted`.

### 2.1 `GET /purchasing/suppliers` — `pur.supplier.view` (any)

Query: `page` (int ≥1) · `limit` (int 1..100، default 20) · `search` (string ≤100: كود/اسم/هاتف/رقم ضريبي) · `status` (`active|inactive|blacklisted`).
الرد: `{items: SupplierView[], total, page, limit}`. **المؤرشفين (`archived_at != null`) ما بيطلعوا بالقائمة.**

### 2.2 `GET /purchasing/suppliers/:id` — `pur.supplier.view` (any)

الرد `SupplierView`. أخطاء: `404 SUPPLIER_NOT_FOUND`.

### 2.3 `POST /purchasing/suppliers` — `pur.supplier.create` (tenant) → `201`

| الحقل               | النوع   | مطلوب | قيود             |
| ------------------- | ------- | ----- | ---------------- |
| name                | string  | نعم   | غير فاضي، ≤200   |
| tax_registration_no | string  | لا    | ≤50              |
| phone               | string  | لا    | ≤30              |
| email               | string  | لا    | إيميل صحيح، ≤150 |
| payment_terms_days  | integer | لا    | 0..365           |
| category            | string  | لا    | ≤50              |

الكود `code` بيتولد تلقائياً. بيتم إنشاء حساب الدائنين (payable account) تلقائياً. الرد `SupplierView`.
أخطاء: `409 SUPPLIER_TAX_NO_DUPLICATE` (رقم ضريبي مكرر).

### 2.4 `PATCH /purchasing/suppliers/:id` — `pur.supplier.update` (tenant)

كل الحقول اختيارية؛ **النصوص الاختيارية بتقبل `null` للمسح**.
| الحقل | النوع | قيود / ملاحظة |
|---|---|---|
| name | string | غير فاضي، ≤200 (ما بيقبل null) |
| tax_registration_no | string \| null | ≤50 |
| phone | string \| null | ≤30 |
| email | string \| null | إيميل، ≤150 |
| payment_terms_days | integer | 0..365 |
| category | string \| null | ≤50 |
| status | `active\|inactive\|blacklisted` | |
| blacklist_reason | string | ≤500؛ **مطلوب إذا status=blacklisted** (إلا إذا كان محفوظ سابقاً). بيتمسح تلقائياً لما يتغير الـ status عن blacklisted |

أخطاء: `404 SUPPLIER_NOT_FOUND` · `409 SUPPLIER_ARCHIVED` (مورد مؤرشف) · `422 BLACKLIST_REASON_REQUIRED` · `400 NOTHING_TO_UPDATE` (body فاضي) · `409 SUPPLIER_TAX_NO_DUPLICATE`.

> المورد blacklisted بيُرفض بالاستلام (`SUPPLIER_BLACKLISTED`) وبأوامر الشراء.

### 2.5 `DELETE /purchasing/suppliers/:id` — `pur.supplier.update` (tenant)

الرد واحد من:

```json
{ "deleted": true }
```

(ما انستخدم أبداً → انحذف مع حسابه وروابطه) أو

```json
{ "archived": true }
```

(عليه استلامات/سندات → أُرشف: `status=inactive`، `archived_at` معبّى، بيختفي من القوائم، وانشالت روابط التوريد). تكرار الحذف لمؤرشف يرجع `{archived:true}`. خطأ: `404 SUPPLIER_NOT_FOUND`.

---

## 3) أصناف المورد، الجهات، التقييم، البحث — `/purchasing`

### الأشكال

**SupplierItem (من القائمة `GET suppliers/:id/items`)** = صف الجدول + `item_name` + `uom_code`:

```json
{
  "id": "e4f1…",
  "supplier_id": "c0a8…",
  "item_id": "91aa…",
  "uom_id": "3bd0…",
  "supplier_item_code": "TOM-5KG",
  "agreed_price": "7.5000",
  "currency_code": "JOD",
  "tax_group_code": "VAT16",
  "min_order_qty": "10.0000",
  "lead_time_days": 2,
  "is_preferred": true,
  "valid_from": "2026-10-01",
  "valid_to": null,
  "is_active": true,
  "notes": null,
  "item_name": "Tomato",
  "uom_code": "KG"
}
```

> **أسماء الحقول:** اسم الصنف = `item_name`. وحدة القياس = `uom_code` (كود الوحدة). **ما في** `sku`/`item_sku`/`item_code` ولا `uom_symbol` بهذا الـ endpoint. `supplier_item_code` هو كود المورد نفسه للصنف (مش SKU عندنا). إذا بدك SKU/رمز الوحدة اجلبهم من وحدة الأصناف (inventory).
> **أحجام الرد تختلف:** `POST`/`PATCH` ترجع الصف الخام (`SELECT *`) **بدون** `item_name/uom_code`. `by-item` يرجع الصف الخام أيضاً (بدون أسماء).

### 3.1 `GET /purchasing/suppliers/:supplierId/items` — `pur.supplier.view`

Query: `include_inactive=true` (النص `"true"` فقط؛ أي قيمة ثانية = false). الافتراضي: الفعّالة فقط. مرتبة بـ `item_name` تصاعدي.
الرد: **مصفوفة** `SupplierItem[]` (بدون pagination).

### 3.2 `POST /purchasing/suppliers/:supplierId/items` — `pur.supplier.update` (tenant) → `201`

| الحقل                 | النوع   | مطلوب | قيود                                                      |
| --------------------- | ------- | ----- | --------------------------------------------------------- |
| item_id               | uuid    | نعم   |                                                           |
| uom_id                | uuid    | نعم   |                                                           |
| supplier_item_code    | string  | لا    | ≤100                                                      |
| agreed_price          | number  | لا    | ≥0، 4 خانات، بدون ضريبة                                   |
| currency_code         | string  | لا    | بالضبط 3 حروف (بيتحول UPPERCASE)                          |
| tax_group_code        | string  | لا    | ≤40 (بيتحول UPPERCASE)                                    |
| min_order_qty         | number  | لا    | ≥0، 4 خانات                                               |
| lead_time_days        | integer | لا    | ≥0                                                        |
| is_preferred          | boolean | لا    | true = بيشيل التفضيل عن غيره لنفس الصنف/وحدة (حسب الخدمة) |
| valid_from / valid_to | string  | لا    | `IsDateString` (يقبل `YYYY-MM-DD` أو ISO كامل)            |
| notes                 | string  | لا    | ≤500                                                      |

الرد: الصف الخام (`SupplierItem` بدون `item_name/uom_code`). أخطاء: `404 SUPPLIER_NOT_FOUND` · `409 SUPPLIER_ITEM_EXISTS` (فيه سعر فعّال لنفس المورد+الصنف+الوحدة) · `422 INVALID_REFERENCE` (صنف/وحدة مش موجودة) · `422 INVALID_VALIDITY_PERIOD` (valid_to قبل valid_from).

### 3.3 `PATCH /purchasing/suppliers/:supplierId/items/:id` — `pur.supplier.update` (tenant)

| الحقل                 | النوع       | يقبل null للمسح؟ |
| --------------------- | ----------- | ---------------- |
| supplier_item_code    | string ≤100 | **نعم**          |
| agreed_price          | number ≥0   | **نعم**          |
| tax_group_code        | string ≤40  | **نعم**          |
| min_order_qty         | number ≥0   | لا (استعمل 0)    |
| lead_time_days        | integer ≥0  | **نعم**          |
| is_preferred          | boolean     | لا               |
| valid_from / valid_to | date string | **نعم**          |
| is_active             | boolean     | لا               |
| notes                 | string ≤500 | **نعم**          |

- **`item_id` و`uom_id` و`currency_code` ما بيتغيّروا** — إذا بعتّهم → `400` (`property item_id should not exist`). لتغيير الوحدة/الصنف: عطّل السطر وأنشئ جديد.
  الرد: الصف الخام. أخطاء: `404 SUPPLIER_ITEM_NOT_FOUND` · `409 SUPPLIER_ITEM_EXISTS` · `422 INVALID_VALIDITY_PERIOD`.

### 3.4 `DELETE /purchasing/suppliers/:supplierId/items/:id` — `pur.supplier.update` (tenant)

تعطيل ناعم (`is_active=false`). الرد `{ "deactivated": true }`. خطأ `404 SUPPLIER_ITEM_NOT_FOUND`.

### 3.5 `GET /purchasing/supplier-items/lookup` — `pur.supplier.view`

Query (كلها `GET`): `supplier_id` uuid **مطلوب** · `item_id` uuid **مطلوب** · `uom_id` uuid **مطلوب** · `qty` number ≥0 (اختياري) · `date` (اختياري، default اليوم).
الرد لما فيه اتفاقية سارية:

```json
{
  "supplier_item_id": "e4f1…",
  "agreed_price": "7.5000",
  "tax_group_code": "VAT16",
  "min_order_qty": "10.0000",
  "lead_time_days": 2,
  "below_min_order_qty": false
}
```

`below_min_order_qty` = `qty < min_order_qty` وبيكون `false` إذا ما بعتّ `qty`.
**لما ما في اتفاقية سارية: بيرجع `200` بـ body فاضي تماماً (مش `{}` ومش `null`)** — تعامل معه كـ "ما في سعر متفق".

### 3.6 `GET /purchasing/supplier-items/by-item/:itemId` — `pur.supplier.view`

مصفوفة `SupplierItem[]` (صف خام بدون أسماء)، الفعّالة فقط، مرتبة: المفضّل أولاً ثم الأرخص `agreed_price`. بدون pagination.

### 3.7 الجهات (Contacts)

**Contact:**

```json
{
  "id": "b7c2…",
  "supplier_id": "c0a8…",
  "name": "Sami Haddad",
  "job_title": "Sales rep",
  "phone": "0797654321",
  "email": "sami@ofoq.example",
  "is_primary": true,
  "created_at": "2026-10-02T09:00:00.000Z",
  "created_by": "9b2e…"
}
```

- `GET /purchasing/suppliers/:supplierId/contacts` — `pur.supplier.view`: **مصفوفة** `Contact[]` (الرئيسي أولاً ثم بالاسم). ما في `{items,total}`. ما في فحص إذا المورد موجود (مورد مش موجود = `[]`).
- `POST /purchasing/suppliers/:supplierId/contacts` — `pur.supplier.update` (tenant) → `201`. Body: `name` string **مطلوب** ≤150 (ملاحظة: بيقبل نص فاضي، §18) · `job_title` ≤100 · `phone` ≤40 · `email` إيميل ≤200 · `is_primary` boolean (true بيشيل الرئيسية عن غيره). الرد: `Contact`. خطأ: `404 SUPPLIER_NOT_FOUND`.
- `DELETE /purchasing/suppliers/:supplierId/contacts/:id` — `pur.supplier.update` (tenant): حذف فعلي. الرد `{ "deleted": true }`. خطأ `404 SUPPLIER_CONTACT_NOT_FOUND`. (ما في PATCH للجهات.)

### 3.8 التقييم (Scoring) — FR-PUR-003

| Method/Path                                               | الصلاحية          |
| --------------------------------------------------------- | ----------------- |
| `GET /purchasing/suppliers-scoring?from&to[&supplier_id]` | `pur.report.view` |
| `GET /purchasing/suppliers/:supplierId/score?from&to`     | `pur.report.view` |

- `from` و`to`: **مطلوبين** (`@IsDateString`). الصيغة الموصى بها `YYYY-MM-DD` (ISO كامل مقبول كمان). أي واحد ناقص أو مش صحيح → `400` بشكل Nest القياسي (`from must be a valid ISO 8601 date string`).
- `supplier_id` (uuid) اختياري **فقط** بـ `suppliers-scoring` (فلتر). بـ `suppliers/:id/score` الـ id من المسار.
- **الرد دايماً مصفوفة عارية** (مش `{items}`). `suppliers/:id/score` برضو مصفوفة **بعنصر واحد** (أو `[]` إذا المورد ما إله بيانات/مش موجود — ما في 404).
- الأوزان: التزام بالموعد 40 · الجودة 30 · السعر 20 · المرتجعات 10. لو نسبة ما إلها بيانات (`null`) بتنشال وبيتعاد توزيع الباقي. الدرجة: ≥90 A، ≥75 B، ≥60 C، غير هيك D.

```json
[
  {
    "supplier_id": "c0a8…",
    "supplier_name": "شركة الأفق للخضار",
    "period_from": "2026-10-01",
    "period_to": "2026-10-31",
    "receipts": 12,
    "on_time_pct": "91.67",
    "reject_pct": "1.20",
    "price_adherence_pct": "100.00",
    "return_pct": "0.50",
    "score": "93.40",
    "grade": "A"
  }
]
```

`on_time_pct/reject_pct/price_adherence_pct/return_pct/score/grade` = `null` إذا ما في بيانات كافية.

---

## 4) طلبات الشراء — `/purchasing/purchase-requests`

حالات: `draft → pending_approval → approved → partially_converted → converted` · `cancelled`.

### الأشكال

**PurchaseRequestListItem:**

```json
{
  "id": "6a1e…",
  "request_number": "PR-000045",
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "status": "approved",
  "source": "manual",
  "reorder_alert_id": null,
  "needed_by": "2026-11-03",
  "notes": "طلب أسبوعي",
  "converted_order_id": null,
  "submitted_at": "2026-10-29T08:00:00.000Z",
  "submitted_by": "9b2e…",
  "approved_at": "2026-10-29T09:00:00.000Z",
  "rejected_reason": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "created_at": "2026-10-29T07:50:00.000Z",
  "created_by": "9b2e…",
  "updated_at": null,
  "updated_by": null,
  "branch_name": "Main",
  "warehouse_name": "Main Store",
  "created_by_name": "Ahmad Khalil",
  "converted_order_number": null,
  "line_count": 3
}
```

**PurchaseRequestView (`GET /:id` وكل الـ actions)** = ListItem + :

```json
{
  "lines": [
    {
      "id": "…",
      "request_id": "6a1e…",
      "line_no": 1,
      "item_id": "91aa…",
      "qty": "20.0000",
      "qty_converted": "0.0000",
      "uom_id": "3bd0…",
      "notes": null,
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG",
      "uom_symbol": "kg"
    }
  ],
  "approval": { "…": "انظر §0.8" },
  "events": [{ "…": "انظر §0.7" }]
}
```

### 4.1 `GET /` — `pur.request.view`

Query: `status` (أحد الحالات) · `branch_id` uuid · `source` (`manual|reorder_alert`) · `search` (string) · `from`,`to` (`YYYY-MM-DD`) · `page` · `limit` (≤200، default 50). الرد `{items: ListItem[], total, page, limit}`.

### 4.2 `POST /from-reorder-alert/:alertId` — `pur.request.create` → `201`

بدون body. بينشئ مسودة من تنبيه إعادة الطلب. الرد `PurchaseRequestView`. أخطاء: `404 REORDER_ALERT_NOT_FOUND` · `409 ALERT_ALREADY_REQUESTED` · `409 REORDER_ALERT_RESOLVED`.

### 4.3 `GET /:id` — `pur.request.view` → `PurchaseRequestView`. خطأ `404 PURCHASE_REQUEST_NOT_FOUND`.

### 4.4 `POST /` — `pur.request.create` → `201`

| الحقل           | النوع  | مطلوب                             | قيود                 |
| --------------- | ------ | --------------------------------- | -------------------- |
| warehouse_id    | uuid   | واحد من (warehouse_id, branch_id) | الفرع بيتبع المستودع |
| branch_id       | uuid   | واحد من (warehouse_id, branch_id) |                      |
| needed_by       | string | لا                                | `YYYY-MM-DD`         |
| notes           | string | لا                                | ≤500                 |
| lines           | array  | نعم                               | 1..300               |
| lines[].item_id | uuid   | نعم                               |                      |
| lines[].qty     | number | نعم                               | ≥0.0001، 4 خانات     |
| lines[].uom_id  | uuid   | نعم                               |                      |
| lines[].notes   | string | لا                                | ≤500                 |

الرد `PurchaseRequestView` (حالة draft). أخطاء: `422 BRANCH_REQUIRED` / `422 WAREHOUSE_REQUIRED` · `404 BRANCH_NOT_FOUND` · `422 INVALID_DATE` · `422 REQUEST_LINE_INVALID`.

### 4.5 `PATCH /:id` — `pur.request.create` (مسودة فقط)

`warehouse_id` uuid · `needed_by` string\|null · `notes` string\|null (≤500) · `lines` (1..300) **بتستبدل كل الأسطر**. الرد `PurchaseRequestView`. أخطاء: `409 INVALID_REQUEST_STATUS` · `422 INVALID_DATE` · `422 REQUEST_LINE_INVALID`.

### 4.6 `POST /:id/actions/submit` — `pur.request.create` → `200`

بدون body. `draft → pending_approval` (لما ما في سياسة موافقة بتروح لـ pending_approval برضو). أخطاء: `409 INVALID_REQUEST_STATUS` · `422 REQUEST_HAS_NO_LINES`. الرد `PurchaseRequestView`.

### 4.7 `POST /:id/actions/cancel` — `pur.request.cancel` → `200`

Body `{reason}` **مطلوب** (3..500). مسموح من: draft, pending_approval, approved, partially_converted. خطأ `409 INVALID_REQUEST_STATUS`. الرد `PurchaseRequestView`.

### 4.8 `POST /:id/actions/convert` — `pur.order.create` → `200`

بيحوّل الطلب المعتمد لـ **أمر شراء مسودة**. مسموح من approved / partially_converted.
| الحقل | النوع | مطلوب | قيود |
|---|---|---|---|
| supplier_id | uuid | نعم | |
| lines | array | لا | إذا انحذف: كل المتبقي. 1+ عنصر |
| lines[].request_line_id | uuid | نعم | |
| lines[].qty | number | نعم | ≥0.0001، ≤ المتبقي بالسطر |
| warehouse_id | uuid | لا | default مستودع الطلب |
| expected_date | string | لا | `YYYY-MM-DD` |
| payment_terms_days | integer | لا | 0..365 |
| notes | string | لا | ≤500 |

الرد:

```json
{
  "request": { "…": "PurchaseRequestView" },
  "order_id": "5e7c…",
  "po_number": "PO-000123"
}
```

أخطاء: `409 INVALID_REQUEST_STATUS` · `422 NOTHING_TO_CONVERT` · `422 CONVERT_QTY_EXCEEDS_OPEN` · `422 WAREHOUSE_REQUIRED` · `422 SUPPLIER_NOT_ACTIVE|SUPPLIER_BLACKLISTED` · `404 SUPPLIER_NOT_FOUND`.

---

## 5) طلبات عروض الأسعار — `/purchasing/rfqs`

حالات: `draft → sent → quoted → partially_awarded → awarded` · `cancelled`.

### الأشكال

**RfqListItem:** حقول الصف + أسماء + عدّادات:

```json
{
  "id": "2c4d…",
  "rfq_number": "RFQ-000008",
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "status": "quoted",
  "deadline": "2026-11-05",
  "source_request_id": null,
  "notes": null,
  "awarded_quote_id": null,
  "awarded_order_id": null,
  "sent_at": "2026-10-29T08:30:00.000Z",
  "awarded_at": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "created_at": "2026-10-29T08:00:00.000Z",
  "created_by": "9b2e…",
  "updated_at": null,
  "updated_by": null,
  "branch_name": "Main",
  "warehouse_name": "Main Store",
  "awarded_order_number": null,
  "supplier_count": 3,
  "quote_count": 2
}
```

**RfqView (`GET /:id` وأغلب الـ actions)** = ListItem + :

```json
{
  "suppliers": [
    {
      "supplier_id": "c0a8…",
      "code": "SUP-000012",
      "name": "شركة الأفق",
      "has_quote": true,
      "email_to": "sales@ofoq.example",
      "email_status": "responded",
      "sent_at": "2026-10-29T08:30:00.000Z",
      "viewed_at": "2026-10-29T09:10:00.000Z",
      "responded_at": "2026-10-29T09:20:00.000Z"
    }
  ],
  "lines": [
    {
      "id": "…",
      "rfq_id": "2c4d…",
      "line_no": 1,
      "item_id": "91aa…",
      "qty": "20.0000",
      "uom_id": "3bd0…",
      "notes": null,
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG",
      "uom_symbol": "kg"
    }
  ],
  "quotes": [
    {
      "id": "q1…",
      "rfq_id": "2c4d…",
      "supplier_id": "c0a8…",
      "supplier_name": "شركة الأفق",
      "valid_until": "2026-11-10",
      "payment_terms_days": 30,
      "notes": null,
      "subtotal": "150.0000",
      "received_at": "2026-10-29T09:20:00.000Z",
      "lines": [
        {
          "id": "ql1…",
          "rfq_line_id": "…",
          "unit_price": "7.5000",
          "tax_group_code": "VAT16",
          "lead_time_days": 2,
          "award_status": "pending",
          "award_note": null,
          "awarded_order_id": null
        }
      ]
    }
  ],
  "events": [{ "…": "انظر §0.7" }]
}
```

`email_status` ∈ `not_sent|sent|failed|viewed|responded`. `award_status` ∈ `pending|awarded|not_awarded`. **RfqView ما فيه `approval`.**

### 5.1 `GET /` — `pur.rfq.view`

Query: `status` · `branch_id` · `search` · `page` · `limit` (≤200, default 50). الرد `{items: RfqListItem[], total, page, limit}`.

### 5.2 `GET /:id` — `pur.rfq.view` → `RfqView`. خطأ `404 RFQ_NOT_FOUND`.

### 5.3 `GET /:id/comparison` — `pur.rfq.view`

```json
{
  "rfq_id": "2c4d…",
  "rfq_number": "RFQ-000008",
  "status": "quoted",
  "lines": [
    {
      "rfq_line_id": "…",
      "line_no": 1,
      "item_id": "91aa…",
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG",
      "qty": "20.0000",
      "offers": [
        {
          "supplier_id": "c0a8…",
          "unit_price": "7.5000",
          "line_net": "150.0000",
          "tax_group_code": "VAT16",
          "lead_time_days": 2,
          "is_lowest": true
        }
      ],
      "lowest_supplier_id": "c0a8…"
    }
  ],
  "suppliers": [
    {
      "supplier_id": "c0a8…",
      "quote_id": "q1…",
      "supplier_name": "شركة الأفق",
      "valid_until": "2026-11-10",
      "payment_terms_days": 30,
      "subtotal": "150.0000",
      "lines_quoted": 1,
      "covers_all_lines": true,
      "expired": false
    }
  ],
  "recommended_quote_id": "q1…"
}
```

### 5.4 `POST /` — `pur.rfq.manage` → `201`

| الحقل             | النوع  | مطلوب | قيود                 |
| ----------------- | ------ | ----- | -------------------- |
| warehouse_id      | uuid   | نعم   | الفرع بيتبع المستودع |
| deadline          | string | لا    | `YYYY-MM-DD`         |
| source_request_id | uuid   | لا    |                      |
| notes             | string | لا    | ≤500                 |
| supplier_ids      | uuid[] | نعم   | 1..30، بدون تكرار    |
| lines             | array  | نعم   | 1..300               |
| lines[].item_id   | uuid   | نعم   |                      |
| lines[].qty       | number | نعم   | ≥0.0001              |
| lines[].uom_id    | uuid   | نعم   |                      |
| lines[].notes     | string | لا    | ≤500                 |

الرد `RfqView` (draft). أخطاء: `404 PURCHASE_REQUEST_NOT_FOUND` · `422 INVALID_DATE` · `422 DUPLICATE_RFQ_LINE` · `422 SUPPLIER_NOT_ACTIVE` · `404 WAREHOUSE_NOT_FOUND` (نفس الأكواد العامة للمستودع).

### 5.5 `PATCH /:id` — `pur.rfq.manage` (مسودة فقط)

`warehouse_id` · `deadline` string\|null · `notes` string\|null · `supplier_ids` (1..30) · `lines` (1..300) — القوائم بتستبدل كاملة. أخطاء: `409 INVALID_RFQ_STATUS` · `422 INVALID_DATE` · `422 DUPLICATE_RFQ_LINE`. الرد `RfqView`.

### 5.6 `POST /:id/actions/send` — `pur.rfq.manage` → `200`

بدون body. `draft → sent` وبيرسل إيميل لكل مورد برابط شخصي (صلاحيته `rfq_link_valid_days`). الرد `RfqView` (مع `email_status` المحدّث). أخطاء: `409 INVALID_RFQ_STATUS` · `422 RFQ_HAS_NO_LINES` · `422 RFQ_HAS_NO_SUPPLIERS`.

### 5.7 `POST /:id/suppliers/:supplierId/actions/resend` — `pur.rfq.manage` → `200`

بدون body. إعادة إرسال الإيميل + رابط جديد لمورد واحد. الرد `RfqView`. أخطاء: `404 RFQ_NOT_FOUND` · `422 SUPPLIER_NOT_INVITED` · `409 INVALID_RFQ_STATUS` (غير sent/quoted).

### 5.8 `POST /:id/quotes` — `pur.rfq.manage` → `200` (تسجيل عرض يدوياً)

الحالة المسموحة: sent / quoted. إرسالها مرة ثانية لنفس المورد **بتستبدل** العرض السابق.
| الحقل | النوع | مطلوب | قيود |
|---|---|---|---|
| supplier_id | uuid | نعم | لازم مدعو |
| valid_until | string | لا | `YYYY-MM-DD` |
| payment_terms_days | integer | لا | 0..365 |
| notes | string | لا | ≤500 |
| lines | array | نعم | 1..300 |
| lines[].rfq_line_id | uuid | نعم | |
| lines[].unit_price | number | نعم | ≥0، 4 خانات، سعر وحدة الطلب بدون ضريبة |
| lines[].tax_group_code | string | **نعم** | غير فاضي ≤40 (استعمل مجموعة الإعفاء إذا ما في ضريبة) |
| lines[].lead_time_days | integer | لا | 0..365 |

الرد `RfqView` (الحالة بتصير `quoted`). أخطاء: `409 INVALID_RFQ_STATUS` · `422 SUPPLIER_NOT_INVITED` · `422 RFQ_LINE_NOT_FOUND` · `422 INVALID_DATE` · `422 TAX_GROUP_NOT_FOUND`.

### 5.9 `POST /:id/award` — `pur.rfq.manage` → `200`

Body `{ "quote_id": "uuid" }` (مطلوب). حالة quoted فقط. العرض الفائز بيصير **أمر شراء مسودة**.
الرد:

```json
{ "rfq": { "…": "RfqView" }, "order_id": "5e7c…", "po_number": "PO-000124" }
```

أخطاء: `409 INVALID_RFQ_STATUS` · `404 QUOTE_NOT_FOUND` · `422 QUOTE_EXPIRED` · `422 QUOTE_INCOMPLETE` (ما بيغطي كل الأسطر) · `422 AWARD_JUSTIFICATION_REQUIRED`.

### 5.10 `POST /:id/award-lines` — `pur.rfq.manage` → `200` (ترسية بالسطر)

Body (كل شي اختياري، لكن لازم واحد على الأقل):

```json
{
  "awards": [{ "rfq_line_id": "…", "quote_id": "…" }],
  "not_awarded": [{ "rfq_line_id": "…", "note": "السعر مرتفع" }],
  "justification": "المورد الوحيد اللي بيورد بالكمية المطلوبة"
}
```

- `awards[]`: `rfq_line_id` uuid, `quote_id` uuid (العرض الفائز لهالسطر).
- `not_awarded[]`: `rfq_line_id` uuid, `note` string **مطلوب** ≤500.
- `justification`: string ≤1000 — **مطلوب فعلياً** إذا مجموع المرسّى فوق `award_justification_threshold`.
- أمر شراء مسودة لكل مورد. الأسطر اللي ما انذكرت بتبقى مفتوحة. الحالة: quoted / partially_awarded.
  الرد:

```json
{
  "rfq": { "…": "RfqView" },
  "orders": [
    { "order_id": "5e7c…", "po_number": "PO-000125", "supplier_id": "c0a8…" }
  ]
}
```

أخطاء: `409 INVALID_RFQ_STATUS` · `404 QUOTE_NOT_FOUND` · `422 AWARD_LINE_INVALID` · `409 LINE_ALREADY_DECIDED` · `422 NOTHING_TO_AWARD` · `422 QUOTE_EXPIRED` · `422 AWARD_JUSTIFICATION_REQUIRED`.

### 5.11 `POST /:id/actions/cancel` — `pur.rfq.manage` → `200`

Body `{reason}` (3..500) **مطلوب**. من: draft, sent, quoted. الرد `RfqView`. خطأ `409 INVALID_RFQ_STATUS`.

### 5.12 الواجهة العامة للمورد (بدون JWT) — `/public/rfq-responses/:token`

التوكن = بيانات الاعتماد (مخزّن كـ sha256، وله انتهاء). ما في صلاحيات.

- `GET /public/rfq-responses/:token` → `200`. أول فتح بيغيّر `email_status` من sent لـ viewed.

```json
{
  "restaurant_name": "مطعم الديرة",
  "rfq_number": "RFQ-000008",
  "deadline": "2026-11-05",
  "notes": null,
  "open": true,
  "supplier_name": "شركة الأفق للخضار",
  "lines": [
    {
      "rfq_line_id": "…",
      "line_no": 1,
      "item_name": "Tomato",
      "item_sku": "VEG-001",
      "qty": "20.0000",
      "uom_symbol": "kg",
      "notes": null
    }
  ],
  "my_quote": {
    "valid_until": "2026-11-10",
    "payment_terms_days": 30,
    "notes": null,
    "lines": [
      {
        "rfq_line_id": "…",
        "unit_price": "7.5000",
        "tax_group_code": "VAT16",
        "lead_time_days": 2
      }
    ]
  }
}
```

`open` = الحالة sent أو quoted. `my_quote` = `null`(أو غير موجود) لو ما رد قبل (**ملاحظة: شكل الحالة الفارغة غير مؤكد 100%**).

- `POST /public/rfq-responses/:token` → `200` `{ "ok": true }`. Body `PublicRfqQuoteDto`: `valid_until` (YYYY-MM-DD) · `payment_terms_days` (0..365) · `notes` (≤500) · `lines[]` (1..300) بنفس حقول 5.8 (`rfq_line_id`, `unit_price`, `tax_group_code` **مطلوب**, `lead_time_days`). **ما في supplier_id** (بيتحدد من التوكن؛ بعتّه = `400`).
  أخطاء الاثنين: `404 RFQ_LINK_INVALID` · `422 RFQ_LINK_EXPIRED` · (للـ POST) `409 INVALID_RFQ_STATUS` · `422 INVALID_DATE` · `422 RFQ_LINE_NOT_FOUND`.

---

## 6) أوامر الشراء — `/purchasing/purchase-orders`

حالات: `draft → pending_approval → approved → sent → partially_received → received → invoiced` · `closed` · `cancelled` · `superseded`.

### الأشكال

**PurchaseOrderListItem:**

```json
{
  "id": "5e7c…",
  "po_number": "PO-000123",
  "supplier_id": "c0a8…",
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "status": "sent",
  "order_date": "2026-10-29",
  "expected_date": "2026-11-02",
  "payment_terms_days": 30,
  "currency_code": "JOD",
  "subtotal": "150.0000",
  "tax_total": "24.0000",
  "total": "174.0000",
  "source_request_id": "6a1e…",
  "source_rfq_id": null,
  "revision_no": 0,
  "revision_of_id": null,
  "superseded_by_id": null,
  "revision_reason": null,
  "supplier_reference": "SO-7781",
  "notes": null,
  "submitted_at": "2026-10-29T08:15:42.118Z",
  "submitted_by": "9b2e…",
  "approved_at": "2026-10-29T09:00:00.000Z",
  "rejected_reason": null,
  "sent_at": "2026-10-29T09:30:00.000Z",
  "sent_by": "9b2e…",
  "closed_at": null,
  "closed_by": null,
  "close_reason": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "created_at": "2026-10-29T08:00:00.000Z",
  "created_by": "9b2e…",
  "updated_at": null,
  "updated_by": null,
  "supplier_code": "SUP-000012",
  "supplier_name": "شركة الأفق للخضار",
  "branch_name": "Main",
  "warehouse_name": "Main Store"
}
```

**PurchaseOrderView (`GET /:id` وكل الـ actions)** = ListItem + :

```json
{
  "lines": [
    {
      "id": "…",
      "order_id": "5e7c…",
      "line_no": 1,
      "item_id": "91aa…",
      "uom_id": "3bd0…",
      "qty_ordered": "20.0000",
      "qty_received": "0.0000",
      "qty_invoiced": "0.0000",
      "unit_price": "7.5000",
      "tax_group_code": "VAT16",
      "tax_rate": "16.0000",
      "net_amount": "150.0000",
      "tax_amount": "24.0000",
      "line_total": "174.0000",
      "notes": null,
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG",
      "uom_symbol": "kg"
    }
  ],
  "approval": { "…": "§0.8" },
  "events": [{ "…": "§0.7" }]
}
```

### 6.1 `GET /` — `pur.order.view`

Query: `status` · `supplier_id` · `branch_id` · `warehouse_id` · `search` (رقم الأمر/كود أو اسم المورد/مرجع المورد) · `from`,`to` (على `order_date`، `YYYY-MM-DD`) · `overdue` (boolean: `true`/`false`، متأخرة عن expected_date) · `page` · `limit` (≤200, default 50). الرد `{items: PurchaseOrderListItem[], total, page, limit}`.

### 6.2 `GET /:id` — `pur.order.view` → `PurchaseOrderView`. خطأ `404 PURCHASE_ORDER_NOT_FOUND`.

### 6.3 `GET /:id/progress` — `pur.order.view`

```json
{
  "order_id": "5e7c…",
  "po_number": "PO-000123",
  "status": "partially_received",
  "lines": [
    {
      "line_no": 1,
      "line_id": "…",
      "item_id": "91aa…",
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_id": "3bd0…",
      "uom_code": "KG",
      "qty_ordered": "20.0000",
      "qty_received": "12.0000",
      "qty_invoiced": "10.0000",
      "qty_remaining_to_receive": "8.0000",
      "qty_received_not_invoiced": "2.0000",
      "percent_received": "60.00"
    }
  ],
  "totals": {
    "qty_ordered": "20.0000",
    "qty_received": "12.0000",
    "qty_invoiced": "10.0000",
    "percent_received": "60.00"
  }
}
```

### 6.4 `POST /` — `pur.order.create` → `201`

| الحقل                  | النوع   | مطلوب       | قيود                                                                                          |
| ---------------------- | ------- | ----------- | --------------------------------------------------------------------------------------------- |
| supplier_id            | uuid    | نعم         |                                                                                               |
| warehouse_id           | uuid    | نعم         | الفرع بيتبع المستودع                                                                          |
| order_date             | string  | لا          | `YYYY-MM-DD` (default اليوم)                                                                  |
| expected_date          | string  | لا          | `YYYY-MM-DD`، ≥ order_date                                                                    |
| payment_terms_days     | integer | لا          | 0..365 (default: المورد ثم الإعدادات)                                                         |
| supplier_reference     | string  | لا          | ≤100                                                                                          |
| notes                  | string  | لا          | ≤500                                                                                          |
| lines                  | array   | نعم         | 1..300                                                                                        |
| lines[].item_id        | uuid    | نعم         |                                                                                               |
| lines[].uom_id         | uuid    | نعم         |                                                                                               |
| lines[].qty            | number  | نعم         | ≥0.0001                                                                                       |
| lines[].unit_price     | number  | لا          | ≥0، 4 خانات. إذا انحذف: السعر المتفق عليه للمورد (BR-PUR-01)                                  |
| lines[].tax_group_code | string  | لا بالمسودة | ≤40، غير فاضي إذا انبعت. **مطلوب عند submit**. إذا انحذف بياخذ مجموعة صنف المورد المتفق عليها |
| lines[].notes          | string  | لا          | ≤500                                                                                          |

الرد `PurchaseOrderView` (draft). أخطاء: `404 SUPPLIER_NOT_FOUND` · `422 SUPPLIER_NOT_ACTIVE` · `422 SUPPLIER_BLACKLISTED` · `422 WAREHOUSE_*` (`WAREHOUSE_ARCHIVED|WAREHOUSE_NOT_ACTIVE|SYSTEM_WAREHOUSE_LOCKED`) / `404 WAREHOUSE_NOT_FOUND` · `422 ITEM_NOT_FOUND_OR_INACTIVE` · `422 INCOMPATIBLE_UOM` · `422 INVALID_QTY` · `422 INVALID_PRICE` · `422 INVALID_DATE` · `422 INVALID_EXPECTED_DATE` · `422 BELOW_MIN_ORDER_QTY` · `422 TAX_GROUP_NOT_FOUND`.

### 6.5 `PATCH /:id` — `pur.order.create` (مسودة فقط)

`supplier_id`, `warehouse_id`, `order_date`, `payment_terms_days`, `lines` (بتستبدل كاملة، نفس قيود 6.4). **`expected_date`, `supplier_reference`, `notes` بتقبل `null` للمسح.** الرد `PurchaseOrderView`. أخطاء: `409 INVALID_ORDER_STATUS` + أخطاء 6.4.

### 6.6 `POST /:id/actions/submit` — `pur.order.create` → `200`

بدون body. `draft → pending_approval`. أخطاء: `409 INVALID_ORDER_STATUS` · `422 ORDER_HAS_NO_LINES` · `422 ORDER_PRICE_REQUIRED` (سطر بدون سعر) · `422 TAX_GROUP_REQUIRED`. الرد `PurchaseOrderView`.

> الاعتماد/الرفض: `POST /approvals/documents/pur_order/:id/approve|reject` (بعد الاعتماد النهائي الحالة `approved`؛ الرفض بيرجّع `draft` ويعبّي `rejected_reason`).

### 6.7 `POST /:id/actions/send` — `pur.order.send` → `200`

بدون body. `approved → sent`. أخطاء: `409 INVALID_ORDER_STATUS`. الرد `PurchaseOrderView`.

### 6.8 `POST /:id/actions/revise` — `pur.order.revise` → `200`

Body `{reason}` **مطلوب** (3..500). من approved / sent فقط. بينشئ **نسخة جديدة مسودة** رقمها `<PO>-R<n>`، والأمر القديم بيصير `superseded`. **الرد = الأمر الجديد** (مسودة، `revision_no` أكبر، `revision_of_id` = القديم). أخطاء: `409 INVALID_ORDER_STATUS` · `409 ORDER_HAS_RECEIPTS` · `409 ORDER_HAS_INVOICES`.

### 6.9 `POST /:id/actions/cancel` — `pur.order.cancel` → `200`

Body `{reason}` **مطلوب** (3..500). من draft / pending_approval / approved / sent. أخطاء: `409 INVALID_ORDER_STATUS` · `409 ORDER_HAS_RECEIPTS` (استعمل close) · `409 ORDER_HAS_INVOICES`. الرد `PurchaseOrderView`.

### 6.10 `POST /:id/actions/close` — `pur.order.close` → `200`

Body `{reason}` **مطلوب** (3..500). من partially_received / received (قبول نقص التسليم). خطأ `409 INVALID_ORDER_STATUS`. الرد `PurchaseOrderView`.

---

## 7) استلام البضاعة — `/purchasing/goods-receipts`

حالات: `draft → posted → reversed` · `cancelled`. `qc_status` ∈ `not_required|pending|passed|partial|rejected`.

### الأشكال

**GoodsReceiptView (عنصر القائمة):** الصف + `supplier_code, supplier_name, warehouse_name, order_number, total_cost`:

```json
{
  "id": "88b1…",
  "grn_number": "GRN-000031",
  "order_id": "5e7c…",
  "supplier_id": "c0a8…",
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "status": "posted",
  "receipt_date": "2026-10-30",
  "delivery_note_no": "DN-5521",
  "notes": null,
  "posted_at": "2026-10-30T10:00:00.000Z",
  "posted_by": "9b2e…",
  "reversed_at": null,
  "reversed_by": null,
  "reverse_reason": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "qc_status": "passed",
  "inspected_by": "9b2e…",
  "inspected_at": "2026-10-30T09:50:00.000Z",
  "qc_notes": null,
  "over_receipt_approved_by": null,
  "over_receipt_approved_at": null,
  "over_receipt_reason": null,
  "created_at": "2026-10-30T09:30:00.000Z",
  "created_by": "9b2e…",
  "updated_at": null,
  "updated_by": null,
  "supplier_code": "SUP-000012",
  "supplier_name": "شركة الأفق للخضار",
  "warehouse_name": "Main Store",
  "order_number": "PO-000123",
  "total_cost": "135.0000"
}
```

**GoodsReceiptDetail (`GET /:id` وكل الـ actions)** = View + :

```json
{
  "lines": [
    {
      "id": "…",
      "receipt_id": "88b1…",
      "line_no": 1,
      "order_line_id": "…",
      "item_id": "91aa…",
      "uom_id": "3bd0…",
      "qty_received": "18.0000",
      "qty_rejected": "2.0000",
      "unit_cost": "7.5000",
      "tax_group_code": "VAT16",
      "tax_rate": "16.0000",
      "batch_no": "B-2210",
      "expiry_date": "2026-11-10",
      "location_id": null,
      "reject_reason": "ذبلان",
      "reject_reason_code": "quality",
      "qty_returned": "0.0000",
      "qty_invoiced": "0.0000",
      "movement_group_id": "…",
      "total_cost": "135.0000",
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG"
    }
  ],
  "events": [{ "…": "§0.7" }]
}
```

**ما في `approval` بالاستلام.**

### 7.1 `GET /` — `pur.receipt.view`

Query: `status` · `supplier_id` · `order_id` · `warehouse_id` · `from`,`to` (YYYY-MM-DD على receipt_date) · `search` (رقم الاستلام/مذكرة التسليم/اسم المورد) · `page` · `limit` (≤200, default 25). الرد `{items: GoodsReceiptView[], total, page, limit}`.

### 7.2 `GET /reject-reasons` — `pur.receipt.view`

**مصفوفة كائنات** (مش نصوص)، الفعّالة فقط، مرتبة بـ `name_en`:

```json
[
  { "code": "damaged", "name_en": "Damaged", "name_ar": "تالف" },
  {
    "code": "expired",
    "name_en": "Expired / short shelf life",
    "name_ar": "منتهي الصلاحية / صلاحية قصيرة"
  },
  { "code": "other", "name_en": "Other", "name_ar": "أخرى" },
  {
    "code": "packaging",
    "name_en": "Packaging defect",
    "name_ar": "عيب في التغليف"
  },
  {
    "code": "quality",
    "name_en": "Failed quality spec",
    "name_ar": "لا يطابق مواصفات الجودة"
  },
  {
    "code": "temperature",
    "name_en": "Temperature breach",
    "name_ar": "مخالفة درجة الحرارة"
  },
  { "code": "wrong_item", "name_en": "Wrong item", "name_ar": "صنف خاطئ" }
]
```

المسار الفعلي `/purchasing/goods-receipts/reject-reasons` (مش `/purchasing/reject-reasons` بعكس تعليق الكود).

### 7.3 `POST /` — `pur.receipt.create` → `201`

| الحقل            | النوع  | مطلوب               | قيود                                                               |
| ---------------- | ------ | ------------------- | ------------------------------------------------------------------ |
| order_id         | uuid   | لا                  | إذا انبعت: المورد والمستودع من الأمر، وكل سطر لازم `order_line_id` |
| supplier_id      | uuid   | مطلوب بدون order_id |                                                                    |
| warehouse_id     | uuid   | مطلوب بدون order_id |                                                                    |
| receipt_date     | string | **نعم**             | `YYYY-MM-DD`                                                       |
| delivery_note_no | string | لا                  | ≤100                                                               |
| notes            | string | لا                  | ≤500                                                               |
| lines            | array  | نعم                 | 1+ (بدون حد أقصى معرّف)                                            |

**سطر الاستلام `lines[]`:**
| الحقل | النوع | مطلوب | قيود |
|---|---|---|---|
| order_line_id | uuid | مطلوب مع order_id | |
| item_id | uuid | مطلوب بالاستلام الحر | |
| uom_id | uuid | مطلوب بالاستلام الحر | |
| qty_received | number | **نعم** | 0..999999999999، 4 خانات (المقبول، بيدخل المخزون) |
| qty_rejected | number | لا | 0..999999999999 (المرفوض، ما بيدخل المخزون). إذا >0 لازم `reject_reason_code` |
| unit_cost | number | مطلوب بالاستلام الحر | ≥0 بدون ضريبة. مع الأمر: من سطر الأمر |
| tax_group_code | string | لا | ≤40 |
| batch_no | string | لا | غير فاضي ≤100 |
| expiry_date | string | لا | `IsDateString{strict:true}` |
| location_id | uuid | لا | لازم داخل المستودع |
| reject_reason | string | لا | ≤500 (وصف حر) |
| reject_reason_code | string | مطلوب إذا qty_rejected>0 | ≤40، من `reject-reasons` |

الرد `GoodsReceiptDetail` (draft). أخطاء: `404 ORDER_NOT_FOUND` · `422 ORDER_NOT_RECEIVABLE` · `422 ORDER_FULLY_RECEIVED` · `422 ORDER_LINE_REQUIRED` · `422 ORDER_LINE_NOT_FOUND` · `422 SUPPLIER_REQUIRED` · `422 WAREHOUSE_REQUIRED` · `422 SUPPLIER_MISMATCH` · `422 SUPPLIER_NOT_ACTIVE` · `422 PO_REQUIRED` (إعداد `require_po`) · `422 EMPTY_RECEIPT_LINE` · `422 RECEIPT_LINE_INCOMPLETE` · `422 REJECT_REASON_REQUIRED` · `422 REJECT_REASON_INVALID` · `422 LOCATION_NOT_IN_WAREHOUSE` · `422 TAX_GROUP_NOT_FOUND` · `422 OVER_RECEIPT` / `422 OVER_RECEIPT_APPROVAL_REQUIRED` (انظر 7.10).

### 7.4 `POST /from-order/:orderId` — `pur.receipt.create` → `201`

Body كله اختياري: `receipt_date` (YYYY-MM-DD) · `warehouse_id` uuid · `delivery_note_no` ≤100 · `notes` ≤500. بيعبّي مسودة بالكميات المتبقية على الأمر. الرد `GoodsReceiptDetail`. أخطاء: `404 ORDER_NOT_FOUND` · `422 ORDER_NOT_RECEIVABLE` · `422 ORDER_FULLY_RECEIVED`.

### 7.5 `GET /:id` — `pur.receipt.view` → `GoodsReceiptDetail`. خطأ `404 GOODS_RECEIPT_NOT_FOUND`.

### 7.6 `PATCH /:id` — `pur.receipt.create` (مسودة فقط)

`warehouse_id`, `receipt_date`, `delivery_note_no`, `notes` (كلها اختيارية)، `lines` (1+ بتستبدل كاملة، نفس قيود 7.3). الأمر والمورد ما بيتغيّروا. أخطاء: `409 INVALID_RECEIPT_STATUS` + أخطاء 7.3. الرد `GoodsReceiptDetail`.

### 7.7 `POST /:id/actions/post` — `pur.receipt.post` → `200`

بدون body. `draft → posted`: بيحرّك المخزون ويقيّد المحاسبة. أخطاء: `409 INVALID_RECEIPT_STATUS` · `422 RECEIPT_HAS_NO_LINES` · `422 QC_REQUIRED` (إعداد `qc_required` وما انفحص) · `422 OVER_RECEIPT_APPROVAL_REQUIRED` · `422 OVER_RECEIPT` · `422 SUPPLIER_NOT_ACTIVE`. الرد `GoodsReceiptDetail`.

### 7.8 `POST /:id/actions/cancel` — `pur.receipt.create` → `200`

Body `{reason}` **مطلوب** (3..500). من draft فقط. خطأ `409 INVALID_RECEIPT_STATUS`. الرد `GoodsReceiptDetail`.

### 7.9 `POST /:id/actions/reverse` — `pur.receipt.reverse` → `200`

Body `{reason}` **مطلوب** (3..500). من posted فقط. أخطاء: `409 INVALID_RECEIPT_STATUS` · `409 RECEIPT_LINE_INVOICED` · `409 RECEIPT_LINE_RETURNED`. الرد `GoodsReceiptDetail`.

### 7.10 `POST /:id/actions/inspect` — `pur.receipt.qc` → `200` (FR-PUR-009)

مسودة فقط. الفاحص بيحرّك كمية بين المقبول والمرفوض (مجموع السطر ما بيتغير).

```json
{
  "lines": [
    {
      "line_id": "…",
      "qty_received": 17,
      "qty_rejected": 3,
      "reject_reason_code": "quality",
      "reject_reason": "ذبلان"
    }
  ],
  "notes": "فحص الجودة تم"
}
```

`lines[]` اختياري: `line_id` uuid, `qty_received` number ≥0, `qty_rejected` number ≥0 (الاثنين مطلوبين لكل سطر), `reject_reason_code` ≤40, `reject_reason` ≤500. `notes` ≤500. أخطاء: `409 INVALID_RECEIPT_STATUS` · `422 QC_TOTAL_CHANGED` · `422 RECEIPT_LINE_NOT_FOUND` · `422 REJECT_REASON_REQUIRED|REJECT_REASON_INVALID`. بيحدّث `qc_status/inspected_by/inspected_at`. الرد `GoodsReceiptDetail`.

### 7.11 `POST /:id/actions/approve-over-receipt` — `pur.receipt.approve_over` → `200` (FR-PUR-008)

Body `{ "reason": "…" }` **مطلوب**، طول **5..500** (أطول حد أدنى من باقي الأسباب). مسودة بأمر شراء فقط. خطأ `422 NOT_AN_ORDER_RECEIPT` · `409 INVALID_RECEIPT_STATUS`. الرد `GoodsReceiptDetail` (`over_receipt_approved_by/at/reason` معبّاة).

> الاستلام الزائد: الكمية فوق `ordered × (1 + over_receipt_pct/100)`. إذا `over_receipt_requires_approval=true` → `422 OVER_RECEIPT_APPROVAL_REQUIRED` لحد اعتماد استثنائي؛ غير هيك → `422 OVER_RECEIPT`.

---

## 8) فواتير الموردين — `/purchasing/invoices`

حالات: `draft`/`blocked` → `pending_approval` → `posted` → `reversed` · `cancelled`.
`match_status` ∈ `not_checked|matched|within_tolerance|blocked|overridden|no_order`.
`payment_status` (محسوبة) ∈ `unpaid|partially_paid|paid|overdue`.

### الأشكال

**PurchaseInvoiceView (عنصر القائمة):**

```json
{
  "id": "f10a…",
  "invoice_number": "PINV-000019",
  "supplier_id": "c0a8…",
  "supplier_invoice_no": "INV-7781",
  "branch_id": "d3f0…",
  "order_id": "5e7c…",
  "invoice_date": "2026-10-31",
  "due_date": "2026-11-30",
  "status": "posted",
  "match_status": "matched",
  "override_reason": null,
  "override_by": null,
  "subtotal": "135.0000",
  "tax_total": "21.6000",
  "total": "156.6000",
  "price_variance_total": "0.0000",
  "declared_total": "156.6000",
  "declared_total_diff": "0.0000",
  "orders": [{ "id": "5e7c…", "po_number": "PO-000123" }],
  "paid_amount": "50.0000",
  "credited_amount": "0.0000",
  "notes": null,
  "journal_entry_id": "…",
  "submitted_at": "…",
  "submitted_by": "…",
  "rejected_reason": null,
  "posted_at": "…",
  "posted_by": "…",
  "reversed_at": null,
  "reversed_by": null,
  "reverse_reason": null,
  "cancelled_at": null,
  "cancelled_by": null,
  "cancel_reason": null,
  "created_at": "…",
  "created_by": "…",
  "updated_at": null,
  "updated_by": null,
  "supplier_code": "SUP-000012",
  "supplier_name": "شركة الأفق للخضار",
  "order_number": "PO-000123",
  "balance": "106.6000",
  "payment_status": "partially_paid"
}
```

(`orders` ممكن غير موجود بالقائمة؛ **غير مؤكد** وجوده بكل صف.)
**PurchaseInvoiceDetail (`GET /:id` وكل الـ actions)** = View + :

```json
{
  "lines": [
    {
      "id": "…",
      "invoice_id": "f10a…",
      "line_no": 1,
      "receipt_line_id": "…",
      "order_line_id": "…",
      "item_id": "91aa…",
      "expense_account_id": null,
      "description": null,
      "uom_id": "3bd0…",
      "qty": "18.0000",
      "unit_price": "7.5000",
      "tax_group_code": "VAT16",
      "tax_rate": "16.0000",
      "net_amount": "135.0000",
      "tax_amount": "21.6000",
      "line_total": "156.6000",
      "received_unit_cost": "7.5000",
      "price_variance": "0.0000",
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_code": "KG",
      "expense_account_code": null,
      "expense_account_name": null,
      "receipt_number": "GRN-000031"
    }
  ],
  "match_results": [
    {
      "id": "…",
      "invoice_line_id": "…",
      "line_no": 1,
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "order_line_id": "…",
      "receipt_line_id": "…",
      "qty_ordered": "20.0000",
      "qty_received": "18.0000",
      "qty_invoiced_before": "0.0000",
      "qty_invoice": "18.0000",
      "order_price": "7.5000",
      "receipt_cost": "7.5000",
      "invoice_price": "7.5000",
      "qty_variance": "0.0000",
      "price_variance_pct": "0.00",
      "status": "matched",
      "message": null,
      "checked_at": "2026-10-31T10:00:00.000Z"
    }
  ],
  "payments": [
    {
      "id": "…",
      "cash_voucher_id": "…",
      "voucher_number": "CPV-000204",
      "voucher_date": "2026-11-01",
      "amount": "50.0000",
      "voided": false,
      "voided_at": null,
      "created_at": "2026-11-01T08:00:00.000Z"
    }
  ],
  "approval": { "…": "§0.8" },
  "events": [{ "…": "§0.7" }]
}
```

`match_results[].status` ∈ `matched|within_tolerance|blocked`.

### 8.1 `GET /` — `pur.invoice.view`

Query: `status` · `supplier_id` · `match_status` · `payment_status` · `due_from`,`due_to` (YYYY-MM-DD) · `search` (رقم داخلي/رقم فاتورة المورد/اسم المورد) · `page` · `limit` (≤200, default 25). الرد `{items: PurchaseInvoiceView[], total, page, limit}`.

### 8.2 `POST /` — `pur.invoice.create` → `201`

| الحقل                      | النوع  | مطلوب       | قيود                                                                         |
| -------------------------- | ------ | ----------- | ---------------------------------------------------------------------------- |
| supplier_id                | uuid   | نعم         |                                                                              |
| supplier_invoice_no        | string | نعم         | غير فاضي ≤100                                                                |
| invoice_date               | string | نعم         | `YYYY-MM-DD`                                                                 |
| due_date                   | string | لا          | default: invoice_date + شروط الدفع                                           |
| order_id                   | uuid   | لا          |                                                                              |
| branch_id                  | uuid   | لا          | default فرع الاستلامات وإلا الأم                                             |
| notes                      | string | لا          | ≤500                                                                         |
| declared_total             | number | لا          | ≥0، الإجمالي المطبوع بفاتورة المورد (بيتحقق مقابل الأسطر؛ number أو نص رقمي) |
| lines                      | array  | نعم         | 1+                                                                           |
| lines[].receipt_line_id    | uuid   | لبضاعة      | سطر استلام posted لنفس المورد                                                |
| lines[].expense_account_id | uuid   | لخدمة/مصروف | + `description`                                                              |
| lines[].description        | string | لا          | ≤300                                                                         |
| lines[].qty                | number | نعم         | 0.0001..999999999999                                                         |
| lines[].unit_price         | number | لا          | ≥0 بدون ضريبة؛ default تكلفة الاستلام للبضاعة                                |
| lines[].tax_group_code     | string | لا          | ≤40؛ default مجموعة سطر الاستلام                                             |

الرد `PurchaseInvoiceDetail` (draft). أخطاء: `404 SUPPLIER_NOT_FOUND` · `422 SUPPLIER_NOT_ACTIVE` · `409 DUPLICATE_SUPPLIER_INVOICE` · `422 PO_REQUIRED` · `422 INVOICE_LINE_INCOMPLETE` · `422 RECEIPT_LINE_INVALID` · `422 INVALID_EXPENSE_ACCOUNT` · `409 QTY_EXCEEDS_RECEIVED` · `422 ORDER_MISMATCH` · `422 BRANCH_MISMATCH` · `422 MIXED_BRANCHES` · `422 TAX_GROUP_NOT_FOUND`.

### 8.3 `POST /from-receipt/:receiptId` · 8.4 `POST /from-order/:orderId` — `pur.invoice.create` → `201`

Body: `supplier_invoice_no` (string **مطلوب** غير فاضي ≤100) · `invoice_date` (**مطلوب** YYYY-MM-DD) · `due_date` (اختياري) · `notes` (≤500). الأسطر = الكميات المستلمة وما اتفوترت بعد. الرد `PurchaseInvoiceDetail`. أخطاء: `404 ORDER_NOT_FOUND|RECEIPT_NOT_FOUND` (حسب المصدر) · `409 RECEIPT_NOT_POSTED` · `422 NOTHING_TO_INVOICE` · `409 DUPLICATE_SUPPLIER_INVOICE`.

### 8.5 `GET /:id` — `pur.invoice.view` → `PurchaseInvoiceDetail`. خطأ `404 PURCHASE_INVOICE_NOT_FOUND`.

### 8.6 `PATCH /:id` — `pur.invoice.create` (draft/blocked)

`supplier_invoice_no`, `invoice_date`, `due_date`, `notes`, `declared_total`, `lines`. المورد ما بيتغير.

> **تحذير (باغ مؤكد):** `lines` معرّف بالـ DTO بدون `@IsOptional()` → أي `PATCH` بدون `lines` (1+ عنصر) بيرجع `400`. فعلياً لازم تبعت `lines` دايماً حتى لو بدك تعدّل الملاحظات بس. (§18)
> أخطاء: `409 INVALID_INVOICE_STATUS` + أخطاء 8.2. الرد `PurchaseInvoiceDetail`.

### 8.7 `GET /:id/match` — `pur.invoice.view`

```json
{
  "match_status": "within_tolerance",
  "results": [{ "…": "نفس match_results أعلاه" }]
}
```

### 8.8 `POST /:id/actions/match` — `pur.invoice.create` → `200`

بدون body. بيعيد المطابقة الثلاثية (أمر/استلام/فاتورة) مع التسامحات. من draft/blocked. بيرجّع `PurchaseInvoiceDetail` (الحالة ممكن تصير `blocked` إذا `block_unmatched_invoice`). خطأ `409 INVALID_INVOICE_STATUS`.

### 8.9 `POST /:id/actions/override-match` — `pur.invoice.override_match` → `200`

Body `{reason}` **مطلوب** (3..500). من blocked/draft. أخطاء: `409 INVOICE_NOT_BLOCKED` · `409 INVALID_INVOICE_STATUS`. `match_status → overridden`. الرد `PurchaseInvoiceDetail`.

### 8.10 `POST /:id/actions/submit` — `pur.invoice.create` → `200`

بدون body. `draft → pending_approval` (إذا في سياسة موافقات). أخطاء: `409 INVALID_INVOICE_STATUS` · `409 INVOICE_BLOCKED` · `422 INVOICE_HAS_NO_LINES` · `422 APPROVAL_NOT_REQUIRED` (ما في سياسة: استعمل post مباشرة). الرد `PurchaseInvoiceDetail`.

### 8.11 `POST /:id/actions/approve` — **بدون `@RequirePermission`** (التفويض من محرك الموافقات) → `200`

Body `{ "note": "…" }` اختياري ≤500. من `pending_approval`. التوقيع الأخير بيرحّل الفاتورة (`posted`). نفس أثر `POST /approvals/documents/pur_invoice/:id/approve`. الرد `PurchaseInvoiceDetail`. أخطاء: `409 INVALID_INVOICE_STATUS` + `403 SELF_APPROVAL_FORBIDDEN` + أخطاء محرك الموافقات.

### 8.12 `POST /:id/actions/reject` — **بدون `@RequirePermission`** → `200`

Body `{reason}` **مطلوب** (3..500). من pending_approval؛ بيرجع `draft` ويعبي `rejected_reason`. الرد `PurchaseInvoiceDetail`.

### 8.13 `POST /:id/actions/post` — `pur.invoice.post` → `200`

بدون body. `draft → posted` مباشرة (لما ما في سياسة). **إذا في سياسة موافقات → `422 APPROVAL_REQUIRED`** (استعمل submit). بينشئ قيد يومية. أخطاء: `409 INVALID_INVOICE_STATUS` · `409 INVOICE_BLOCKED` · `422 APPROVAL_REQUIRED` · `422 INVOICE_HAS_NO_LINES` · `409 QTY_EXCEEDS_RECEIVED` · `422 SUPPLIER_NOT_ACTIVE`. الرد `PurchaseInvoiceDetail`.

### 8.14 `POST /:id/actions/cancel` — `pur.invoice.create` → `200`

Body `{reason}` **مطلوب** (3..500). من draft/blocked. الرد `PurchaseInvoiceDetail`.

### 8.15 `POST /:id/actions/reverse` — `pur.invoice.reverse` → `200`

Body `{reason}` **مطلوب** (3..500). من posted. أخطاء: `409 INVOICE_HAS_PAYMENTS` (فك التخصيص/إلغاء الدفع أولاً) · `409 INVOICE_HAS_RETURNS` · `409 INVALID_INVOICE_STATUS`. الرد `PurchaseInvoiceDetail`.

---

## 9) المدفوعات — `/purchasing` (FR-PUR-014)

`Idempotency-Key` (header، اختياري) على `POST /payments` و`POST /invoices/:id/payments` **فقط**: 8..100 حرف (يفضّل UUID). نفس المفتاح + نفس الـ body = بيرجع نتيجة المرة الأولى بدون دفع مرتين. نفس المفتاح + body مختلف → `422 IDEMPOTENCY_KEY_REUSED`. طلب سابق لسا شغّال → `409 IDEMPOTENCY_IN_PROGRESS`. مفتاح قصير/طويل → `422 IDEMPOTENCY_KEY_INVALID`. الطلب الفاشل بيمسح المفتاح (بتقدر تعيد). (الـ scope محسوب لكل مستخدم.)

### الشكل `SupplierPaymentView`

```json
{
  "voucher_id": "v1…",
  "voucher_number": "CPV-000204",
  "voucher_date": "2026-11-01",
  "book_branch_id": "d3f0…",
  "supplier_id": "c0a8…",
  "supplier_name": "شركة الأفق للخضار",
  "amount": "100.0000",
  "allocated_amount": "100.0000",
  "unallocated_amount": "0.0000",
  "payment_method": "bank_transfer",
  "reference": "TRX-4471",
  "status": "posted",
  "allocations": [
    {
      "id": "…",
      "invoice_id": "f10a…",
      "invoice_number": "PINV-000019",
      "supplier_invoice_no": "INV-7781",
      "amount": "100.0000",
      "voided": false
    }
  ]
}
```

`status` ∈ `posted|voided`. `payment_method` ∈ `cash|bank_transfer|cheque|card|wallet` (أو null).

### 9.1 `GET /purchasing/payments` — `pur.invoice.view`

Query: `supplier_id` · `from`,`to` (YYYY-MM-DD على voucher_date) · `page` · `limit` (≤200, default 25). الرد `{items: SupplierPaymentView[], total, page, limit}`.

### 9.2 `POST /purchasing/payments` — `pur.payment.create` → `201`

| الحقل                    | النوع      | مطلوب | قيود                           |
| ------------------------ | ---------- | ----- | ------------------------------ | ------------- | ------ | ---- | ------- |
| supplier_id              | uuid       | نعم   |                                |
| cash_account_id          | uuid       | نعم   |                                |
| voucher_date             | string     | نعم   | `YYYY-MM-DD`                   |
| payment_method           | string     | لا    | `cash                          | bank_transfer | cheque | card | wallet` |
| reference                | string     | لا    | ≤100                           |
| allocations              | array      | نعم   | 1..200                         |
| allocations[].invoice_id | uuid       | نعم   |                                |
| allocations[].amount     | **string** | نعم   | `^\d{1,14}(\.\d{1,4})?$` وموجب |

الرد `SupplierPaymentView`. أخطاء: `404 SUPPLIER_NOT_FOUND` · `404 PURCHASE_INVOICE_NOT_FOUND` · `409 INVOICE_NOT_POSTED` · `422 INVOICE_SUPPLIER_MISMATCH` · `422 DUPLICATE_ALLOCATION` · `409 OVER_PAYMENT` · `422 MIXED_BRANCHES` + أخطاء Idempotency.

### 9.3 `POST /purchasing/invoices/:id/payments` — `pur.payment.create` → `201`

اختصار فاتورة واحدة. Body: `cash_account_id` uuid **نعم** · `voucher_date` YYYY-MM-DD **نعم** · `amount` **string** **نعم** · `payment_method` · `reference` ≤100. الرد `SupplierPaymentView`. نفس أخطاء 9.2.

### 9.4 `POST /purchasing/invoices/:id/allocate` — `pur.payment.create` → `200`

تخصيص سند دفع موجود (دفعة مقدمة/غير مخصصة) على الفاتورة. Body: `cash_voucher_id` uuid **نعم** · `amount` **string** **نعم**. (بدون Idempotency.) الرد `SupplierPaymentView`. أخطاء: `404 PURCHASE_INVOICE_NOT_FOUND` · `404 SUPPLIER_PAYMENT_NOT_FOUND` · `409 INVOICE_NOT_POSTED` · `422 VOUCHER_NOT_ALLOCATABLE` · `409 VOUCHER_VOIDED` · `409 VOUCHER_REMAINDER_TOO_LOW` · `409 OVER_PAYMENT` · `422 INVOICE_SUPPLIER_MISMATCH`.

### 9.5 `POST /purchasing/payments/:voucherId/void` — `pur.payment.void` → `200`

Body `{reason}` **مطلوب** (3..500). الرد `SupplierPaymentView` (`status:"voided"`). خطأ `404 SUPPLIER_PAYMENT_NOT_FOUND`. (`events` على الفاتورة: `payment_voided`.)

---

## 10) المرتجعات — `/purchasing/returns`

حالات: `draft → (pending_approval → approved) → posted` · `cancelled`. `return_type` ∈ `linked|unlinked`.

- **مرتجع مرتبط باستلام:** `draft → posted` مباشرة.
- **غير مرتبط:** `draft → submit → pending_approval → approve → approved → post`. إذا `unlinked_return_requires_approval=false` بيروح `approved` مباشرة عند submit. الرفض بيرجع `draft`.

### الأشكال

**SupplierReturnListRow:**

```json
{
  "id": "r1…",
  "return_number": "PRT-000007",
  "status": "posted",
  "supplier_id": "c0a8…",
  "supplier_name": "شركة الأفق",
  "receipt_id": "88b1…",
  "receipt_number": "GRN-000031",
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "return_date": "2026-11-01",
  "reason": "بضاعة تالفة",
  "subtotal": "15.0000",
  "tax_total": "2.4000",
  "total": "17.4000",
  "return_type": "linked",
  "created_at": "2026-11-01T08:00:00.000Z"
}
```

**SupplierReturnView (`GET /:id` وكل الـ actions):**

```json
{
  "id": "r1…",
  "return_number": "PRT-000007",
  "status": "posted",
  "supplier_id": "c0a8…",
  "supplier_name": "شركة الأفق",
  "receipt_id": "88b1…",
  "receipt_number": "GRN-000031",
  "invoice_id": null,
  "branch_id": "d3f0…",
  "warehouse_id": "5c9a…",
  "return_date": "2026-11-01",
  "reason": "بضاعة تالفة",
  "notes": null,
  "subtotal": "15.0000",
  "tax_total": "2.4000",
  "total": "17.4000",
  "return_type": "linked",
  "reason_code": null,
  "approved_by": null,
  "approved_at": null,
  "approval_note": null,
  "tax_journal_entry_id": null,
  "posted_at": "2026-11-01T09:00:00.000Z",
  "posted_by": "9b2e…",
  "cancelled_at": null,
  "cancel_reason": null,
  "created_at": "2026-11-01T08:00:00.000Z",
  "created_by": "9b2e…",
  "lines": [
    {
      "id": "…",
      "line_no": 1,
      "receipt_line_id": "…",
      "item_id": "91aa…",
      "item_sku": "VEG-001",
      "item_name": "Tomato",
      "uom_id": "3bd0…",
      "qty": "2.0000",
      "unit_cost": "7.5000",
      "tax_group_code": "VAT16",
      "tax_rate": "16.0000",
      "net_amount": "15.0000",
      "tax_amount": "2.4000",
      "reason": null,
      "batch_no": "B-2210",
      "movement_group_id": "…"
    }
  ],
  "events": [
    {
      "id": "…",
      "event": "posted",
      "from_status": "draft",
      "to_status": "posted",
      "note": null,
      "actor_user_id": "9b2e…",
      "actor_name": "Ahmad Khalil",
      "created_at": "2026-11-01T09:00:00.000Z"
    }
  ]
}
```

> الـ events هون بدون `document_type/document_id`. **ما في `approval` object** (المرتجع بيستعمل أزرار approve/reject الخاصة فيه، مش المحرك الموحد). عند إنشاء المرتجع المرتبط وترحيله بينشأ إشعار دائن تلقائي (`kind:'return'`).

### 10.1 `GET /` — `pur.return.view`

Query: `status` · `supplier_id` · `receipt_id` · `branch_id` · `from`,`to` · `search` (رقم المرتجع) · `page` · `limit` (≤200, default 50). الرد `{items: SupplierReturnListRow[], total, page, limit}`.

### 10.2 `GET /:id` — `pur.return.view` → `SupplierReturnView`. خطأ `404 RETURN_NOT_FOUND`.

### 10.3 `POST /` — `pur.return.create` → `201` (مرتبط باستلام)

| الحقل                   | النوع      | مطلوب | قيود                                        |
| ----------------------- | ---------- | ----- | ------------------------------------------- |
| receipt_id              | uuid       | نعم   | استلام posted                               |
| invoice_id              | uuid       | لا    | للمعلومة                                    |
| return_date             | string     | نعم   | `YYYY-MM-DD`                                |
| reason                  | string     | نعم   | 3..500                                      |
| notes                   | string     | لا    | ≤500                                        |
| lines                   | array      | نعم   | 1+                                          |
| lines[].receipt_line_id | uuid       | نعم   |                                             |
| lines[].qty             | **string** | نعم   | `^\d{1,14}(\.\d{1,4})?$` بوحدة سطر الاستلام |
| lines[].reason          | string     | لا    | ≤500                                        |

الرد `SupplierReturnView` (draft). أخطاء: `404 RECEIPT_NOT_FOUND` · `422 RECEIPT_NOT_POSTED` · `422 RECEIPT_LINE_NOT_FOUND` · `422 DUPLICATE_RECEIPT_LINE` · `422 INVALID_QUANTITY` · `422 RETURN_QTY_EXCEEDS_RECEIVED` · `422 INVOICE_SUPPLIER_MISMATCH`.

### 10.4 `POST /from-receipt/:receiptId` — `pur.return.create` → `201`

Body: `return_date` YYYY-MM-DD **نعم** · `reason` 3..500 **نعم** · `notes` ≤500. بيعبّي كل الأسطر القابلة للإرجاع. أخطاء: `404 RECEIPT_NOT_FOUND` · `422 RECEIPT_NOT_POSTED` · `422 NOTHING_TO_RETURN`. الرد `SupplierReturnView`.

### 10.5 `PATCH /:id` — `pur.return.create` (مسودة، مرتبط)

`invoice_id`, `return_date`, `reason` (3..500), `notes`, `lines` (1+ بتستبدل، `qty` كنص). خطأ `409 RETURN_NOT_DRAFT` · `409 USE_UNLINKED_ENDPOINT` (إذا المرتجع unlinked). الرد `SupplierReturnView`.

### 10.6 `POST /unlinked` — `pur.return.create` → `201` (FR-PUR-012 / BR-PUR-07)

| الحقل                  | النوع      | مطلوب   | قيود                               |
| ---------------------- | ---------- | ------- | ---------------------------------- |
| supplier_id            | uuid       | نعم     |                                    |
| warehouse_id           | uuid       | نعم     |                                    |
| invoice_id             | uuid       | لا      |                                    |
| return_date            | string     | نعم     | YYYY-MM-DD                         |
| reason                 | string     | نعم     | **5..500**                         |
| reason_code            | string     | لا      | ≤40                                |
| notes                  | string     | لا      | ≤500                               |
| lines                  | array      | نعم     | 1+                                 |
| lines[].item_id        | uuid       | نعم     |                                    |
| lines[].uom_id         | uuid       | نعم     |                                    |
| lines[].qty            | **number** | نعم     | ≥0.0001 (هون number — عكس المرتبط) |
| lines[].unit_cost      | number     | نعم     | ≥0 بدون ضريبة                      |
| lines[].tax_group_code | string     | **نعم** | ≤40                                |
| lines[].batch_no       | string     | لا      | ≤100                               |
| lines[].reason         | string     | لا      | ≤500                               |

الرد `SupplierReturnView` (`return_type:"unlinked"`, `receipt_id:null`). أخطاء: `404 SUPPLIER_NOT_FOUND` · `404 WAREHOUSE_NOT_FOUND` · `422 ITEM_NOT_FOUND` · `422 INVALID_QUANTITY` · `422 INVOICE_SUPPLIER_MISMATCH`.

### 10.7 `PATCH /:id/unlinked` — `pur.return.create` (مسودة، unlinked)

`invoice_id` uuid\|null · `return_date` · `reason` (5..500) · `reason_code` · `notes` · `lines` (1+، نفس قيود 10.6). خطأ `409 RETURN_NOT_DRAFT`. الرد `SupplierReturnView`.

### 10.8 `POST /:id/actions/submit` — `pur.return.create` → `200`

بدون body. `draft → pending_approval` (أو `approved` إذا الإعداد مطفي). أخطاء: `409 RETURN_NOT_DRAFT` · `422 RETURN_HAS_NO_LINES`. الرد `SupplierReturnView`.

### 10.9 `POST /:id/actions/approve` — `pur.return.approve` → `200`

Body `{ "note": "…" }` اختياري ≤500. من pending_approval → approved. خطأ `409 RETURN_STATE`. الرد `SupplierReturnView`.

### 10.10 `POST /:id/actions/reject` — `pur.return.approve` → `200`

Body `{ "note": "…" }` **مطلوب** 3..500. من pending_approval → draft. خطأ `409 RETURN_STATE`. الرد `SupplierReturnView`.

### 10.11 `POST /:id/actions/post` — `pur.return.post` → `200`

بدون body. المرتبط: من draft. غير المرتبط: من approved. بيطلّع المخزون ويقيّد المحاسبة والضريبة وبيولّد إشعار دائن. أخطاء: `409 RETURN_STATE` / `409 RETURN_NOT_DRAFT` · `422 RETURN_HAS_NO_LINES` · `422 RETURN_QTY_EXCEEDS_RECEIVED`. الرد `SupplierReturnView`.

### 10.12 `POST /:id/actions/cancel` — `pur.return.create` → `200`

Body `{reason}` **مطلوب** (3..500). من draft (والمرحلة قبل الاعتماد). خطأ `409 RETURN_STATE`. الرد `SupplierReturnView`.

---

## 11) إشعارات دائنة المورد — `/purchasing/debit-notes` (FR-PUR-012)

`kind` ∈ `return` (تلقائي لما يتم ترحيل مرتجع، ما بيتعدل) | `manual`. `status` ∈ `draft|posted|cancelled`.

### الأشكال

**عنصر القائمة:**

```json
{
  "id": "d9…",
  "debit_note_number": "DN-000003",
  "kind": "manual",
  "status": "posted",
  "supplier_id": "c0a8…",
  "supplier_name": "شركة الأفق",
  "branch_id": "d3f0…",
  "return_id": null,
  "return_number": null,
  "invoice_id": "f10a…",
  "note_date": "2026-11-01",
  "reason": "تصحيح سعر",
  "subtotal": "10.0000",
  "tax_total": "1.6000",
  "total": "11.6000"
}
```

**التفصيل `GET /:id`** = صف الجدول كامل + `events` (خام):

```json
{
  "id": "d9…",
  "debit_note_number": "DN-000003",
  "supplier_id": "c0a8…",
  "branch_id": "d3f0…",
  "return_id": null,
  "invoice_id": "f10a…",
  "kind": "manual",
  "status": "posted",
  "note_date": "2026-11-01",
  "reason": "تصحيح سعر",
  "subtotal": "10.0000",
  "tax_total": "1.6000",
  "total": "11.6000",
  "tax_group_code": "VAT16",
  "tax_rate": "16.0000",
  "counter_account_id": "a77…",
  "journal_entry_id": "…",
  "posted_at": "2026-11-01T09:00:00.000Z",
  "cancelled_at": null,
  "cancel_reason": null,
  "created_at": "2026-11-01T08:00:00.000Z",
  "events": [
    {
      "id": "…",
      "document_type": "debit_note",
      "document_id": "d9…",
      "event": "posted",
      "from_status": "draft",
      "to_status": "posted",
      "note": null,
      "actor_user_id": "9b2e…",
      "created_at": "…"
    }
  ]
}
```

> events هون صفوف خام: **بدون `actor_name`**.

| Method/Path                      | الصلاحية               | Body / Query                                                                                                                                                                                                              | الرد                                           |
| -------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------- | -------------------------- |
| `GET /`                          | `pur.debitnote.view`   | query: `supplier_id`, `status` (`draft                                                                                                                                                                                    | posted                                         | cancelled`), `kind` (`return | manual`), `from`,`to`(IsDateString),`page`, `limit` (≤200, default 50) | `{items,total,page,limit}` |
| `GET /:id`                       | `pur.debitnote.view`   |                                                                                                                                                                                                                           | التفصيل + events                               |
| `POST /` → 201                   | `pur.debitnote.create` | `supplier_id` uuid ✔ · `branch_id` uuid ✔ · `invoice_id` uuid · `note_date` (IsDateString strict) ✔ · `reason` 3..500 ✔ · `subtotal` number ≥0.0001 ✔ (بدون ضريبة) · `tax_group_code` ≤40 ✔ · `counter_account_id` uuid ✔ | التفصيل (draft)                                |
| `PATCH /:id`                     | `pur.debitnote.create` | `invoice_id` uuid\|null · `note_date` · `reason` 3..500 · `subtotal` ≥0.0001 · `tax_group_code` · `counter_account_id`                                                                                                    | التفصيل                                        |
| `POST /:id/actions/post` → 200   | `pur.debitnote.post`   | بدون body                                                                                                                                                                                                                 | التفصيل (posted + قيد)                         |
| `POST /:id/actions/cancel` → 200 | `pur.debitnote.post`   | `{reason}` ✔ 3..500                                                                                                                                                                                                       | التفصيل (cancelled؛ لو كان posted بيتعكس قيده) |

أخطاء: `404 DEBIT_NOTE_NOT_FOUND` · `404 SUPPLIER_NOT_FOUND` · `422 INVOICE_SUPPLIER_MISMATCH` · `409 DEBIT_NOTE_OF_RETURN` (ما بتقدر تعدّل/ترحّل إشعار مرتجع يدوياً) · `409 DEBIT_NOTE_STATE` (التعديل/الترحيل للمسودة فقط) · `409 DEBIT_NOTE_CANCELLED` · `422 DEBIT_NOTE_INCOMPLETE` · `422 TAX_GROUP_NOT_FOUND` · `422 ACCOUNT_NOT_FOUND`.

---

## 12) التكاليف الإضافية (Landed Cost) — `/purchasing/lan
