# عقد الموافقات القابلة للإعداد (APR) — v1.0

التاريخ: 2026-10-26 · قرار الأونر: كل سند إدخال أو إخراج، وكل تحويل وجرد، يمر على موافقة يحددها الأونر من السيت اب. التوقيع هو كبسة "موافقة" نفسها، بدون PIN أو كلمة سر.

## 1. المفاهيم

| المصطلح         | المعنى                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| `document_type` | `inv_voucher` (سند إدخال أو إخراج) · `trf_transfer` (تحويل) · `inv_stock_count` (جرد)                               |
| Policy          | إعداد لنوع مستند، أو لنوع سند محدد (`voucher_type_id`). لو ما في policy للنوع المحدد، بيتطبق الإعداد العام للسندات. |
| Level           | مستوى موافقة (1 إلى 5) بالترتيب. كل مستوى فيه `role_codes` و/أو `user_ids`. أي حد من هدول بيقدر يوقّع المستوى.      |
| Round           | الجولة. كل رفض بيبدأ جولة جديدة، والتواقيع القديمة بتضل بالسجل.                                                     |

### أوضاع العمل (`approval.mode`)

| mode         | متى                                  | السلوك                                                                                                                                                                              |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `policy`     | في policy و `requires_approval=true` | إرسال، ثم المستويات بالترتيب. آخر مستوى بيحرك المخزون والقيد.                                                                                                                       |
| `none`       | الأونر حط `requires_approval=false`  | السند يترحّل مباشرة. التحويل بيصير `approved` لحاله عند الإرسال. الجرد يعتمد مباشرة.                                                                                                |
| `permission` | ما في policy أصلًا                   | السلوك القديم: مستوى واحد حسب صلاحية الموديول. التحويل: `trf.transfer_request.approve/reject` على فرع المصدر. الجرد: `inv.count.approve`. السند: ترحيل مباشر بـ `inv.voucher.post`. |

### قواعد التوقيع

- **الدور يطابق** إذا عند المستخدم assignment بالدور بنطاق `tenant`، أو بنطاق `branch` على نفس فرع المستند. للتحويل الفرع هو فرع المصدر.
- **المستخدم المحدد** بالاسم يطابق دائمًا.
- **صاحب المستند** (`created_by` / `submitted_by`) ما بيوقّع على مستنده → `403 SELF_APPROVAL_FORBIDDEN`. بوضع `permission` القاعدة هاي بتنطبق على التحويل بس، زي قبل.
- **نفس الشخص** ما بيوقّع مستويين بنفس الجولة → `403 ALREADY_SIGNED`.
- **مش من موقّعي المستوى الحالي** → `403 NOT_AN_APPROVER {level_no, level_name, role_codes, user_ids}`.
- **التوقيع المحفوظ** بجدول `apr_decisions`، وهو append-only: ممنوع تعديله أو حذفه بـ trigger. بيحفظ:
  - المستخدم: id، username، full_name، email، وكل أدواره.
  - طريقة المطابقة: `matched_by` (`user|role|permission`) و `matched_role_code`.
  - المستند: الجولة، المستوى، `total_levels`، `is_final`، والسبب أو الملاحظة.
  - الجلسة: session_id، device_id، ip_address، والوقت.

## 2. إعداد الأونر

الصلاحيات:

- `apr.policy.configure`: الأونر.
- `apr.policy.view`: الأونر، المدير العام، المدقق.

| Method | Route                                | الوصف                                                                                        |
| ------ | ------------------------------------ | -------------------------------------------------------------------------------------------- |
| GET    | `/approvals/policies?document_type=` | قائمة الإعدادات مع المستويات وأسماء المستخدمين                                               |
| GET    | `/approvals/policies/:id`            | إعداد واحد                                                                                   |
| PUT    | `/approvals/policies`                | إنشاء أو استبدال (upsert حسب `document_type` + `voucher_type_id`). المستويات بتنستبدل كاملة. |
| DELETE | `/approvals/policies/:id`            | حذف الإعداد، وبيرجع النوع للسلوك القديم (204)                                                |

Body الـ PUT:

```json
{
  "document_type": "inv_voucher",
  "voucher_type_id": null,
  "requires_approval": true,
  "notes": "اختياري",
  "levels": [
    { "name": "مدير الفرع", "role_codes": ["BRANCH_MANAGER"], "user_ids": [] },
    { "name": "المالية", "role_codes": ["CFO"], "user_ids": ["<uuid>"] }
  ]
}
```

أخطاء الـ PUT:

| الكود                                 | السبب                                      |
| ------------------------------------- | ------------------------------------------ |
| `422 APPROVAL_LEVELS_REQUIRED`        | `requires_approval=true` بدون مستويات      |
| `422 APPROVAL_LEVEL_EMPTY {level_no}` | مستوى بدون أدوار ولا مستخدمين              |
| `422 UNKNOWN_ROLE {roles}`            | دور غير موجود أو غير فعّال                 |
| `422 UNKNOWN_USER {user_ids}`         | مستخدم غير موجود أو غير فعّال              |
| `422 VOUCHER_TYPE_ONLY_FOR_VOUCHERS`  | `voucher_type_id` مع نوع مستند غير السندات |
| `404 VOUCHER_TYPE_NOT_FOUND`          | نوع السند غير موجود                        |
| `400`                                 | أكثر من 5 مستويات                          |

> إذا الأونر عدّل الإعداد ومستندات مستنية، المستوى الحالي بينحسب من الإعداد الجديد. وإذا لغى الإعداد، المستندات المستنية بتنوقّع بصلاحية الموديول.

## 3. التوقيع

| Method | Route                                    | الوصف                                                                                                                                                              |
| ------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/approvals/inbox`                       | المستندات المستنية توقيع المستخدم الحالي: `document_type`، `document_id`، `document_number`، الفرع، مين أنشأ ومين أرسل، `level_no` و `total_levels` و `level_name` |
| POST   | `/approvals/documents/:type/:id/approve` | body `{ "note"?: string }` → بيرجع تفاصيل المستند                                                                                                                  |
| POST   | `/approvals/documents/:type/:id/reject`  | body `{ "reason": string }` (إجباري) → بيرجع تفاصيل المستند                                                                                                        |
| GET    | `/approvals/documents/:type/:id/history` | سجل التواقيع (`apr.policy.view`، tenant)                                                                                                                           |

نوع غير معروف → `400 UNKNOWN_DOCUMENT_TYPE`. ما في صلاحية على الراوت نفسه، لأن الـ policy هي اللي بتحدد مين بيوقّع.

نفس الأكشنز موجودة كمان على راوتات كل موديول:

- **السندات:**
  - `POST /inventory/vouchers/:id/actions/submit` (`inv.voucher.create`)
  - `.../approve`، `.../reject`
- **التحويل:** `POST /transfers/requests/:id/actions/approve|reject`. انشالت منهم صلاحية الراوت، وصار الفحص جوّا الخدمة.
- **الجرد:**
  - `POST /inventory/stock-counts/:id/actions/submit` (`inv.count.update`)
  - `.../approve`، `.../reject`

## 4. الحالات

### السند

`draft → pending_approval → posted`. الرفض بيرجّعه `draft`، والإلغاء مسموح من `draft` أو `pending_approval`.

- **`policy`:**
  - `actions/post` → `422 APPROVAL_REQUIRED`.
  - آخر موافقة بترحّل السند: المخزون والقيد، و `posted_by` = آخر موقّع.
- **`none` / `permission`:** `actions/submit` → `422 APPROVAL_NOT_REQUIRED`، والـ post زي قبل.
- **أعمدة جديدة:** `submitted_at/by`، `rejected_at/by`، `rejection_reason`.

### التحويل

`draft → pending_approval → approved → ...` (باقي المراحل زي ما هي).

- **الموافقات:** كل مستوى غير أخير بيسجّل event `approval_signed` ("Level n of N")، وبيبلّغ موقّعي المستوى اللي بعده. آخر مستوى بيحوّل الحالة لـ `approved`.
- **`none`:** الإرسال بيحوّله `approved` مباشرة، مع event `approved` وملاحظة.

### الجرد

`open → pending_approval → posted`. الرفض بيرجّعه `open` والبنود بتصير قابلة للتعديل.

- **`policy`:**
  - لازم إرسال، وكل البنود معدودة، غير هيك → `COUNT_LINES_NOT_COUNTED`.
  - approve على جرد `open` → `409 INVALID_COUNT_STATUS`.
- **بدون policy:** approve على `open` مباشرة (زي قبل)، وبينحفظ التوقيع.
- **قيد الجرد الواحد:** بيضل في جرد واحد فعّال لكل مستودع (`open` أو `pending_approval`)، والمستودع بيضل مجمّد لحد الترحيل أو الإلغاء.

### تفاصيل أي مستند

صار فيها الحقل `approval`:

```json
{
  "mode": "policy",
  "requires_approval": true,
  "round_no": 1,
  "total_levels": 2,
  "current_level": 2,
  "levels": [
    {
      "level_no": 1,
      "name": "...",
      "role_codes": [],
      "users": [],
      "status": "signed",
      "signature": { "...": "..." }
    },
    {
      "level_no": 2,
      "name": "...",
      "role_codes": [],
      "users": [],
      "status": "current",
      "signature": null
    }
  ],
  "history": ["كل التواقيع بكل الجولات"]
}
```

## 5. الإشعارات

- **عند الإرسال وبعد كل مستوى:** بيتبلّغ موقّعو المستوى الحالي بالاسم: `inventory.voucher_pending`، `transfer.pending_approval`، `inventory.count_pending`.
- **أنواع جديدة لازم الفرونت يضيف جملها:**
  - `inventory.voucher_rejected` (my_requests) — params: `voucher_number`، `reason`
  - `inventory.count_rejected` (my_requests) — params: `count_number`، `reason`

## 6. الداتابيس

- **Migration:** `20261026090000_apr_approvals`
  - جداول جديدة: `apr_policies`، `apr_policy_levels`، `apr_decisions` (مع trigger يمنع التعديل والحذف).
  - تعديلات على `inv_vouchers` و `inv_stock_counts`.
- **Seed:** `042b_approval_permissions`، وتم تحديث `043_system_roles` (المدير العام والمدقق صار عندهم `apr.policy.view`).

## 7. خارج النطاق (آخر المشروع)

- سجل الـ Audit الكامل لكل العمليات.
- تقارير التواقيع للتنزيل.
