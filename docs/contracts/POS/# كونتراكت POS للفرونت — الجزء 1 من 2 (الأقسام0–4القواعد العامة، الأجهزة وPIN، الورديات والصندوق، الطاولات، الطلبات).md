# كونتراكت POS للفرونت — الجزء 1 من 2 (الأقسام 0–4: القواعد العامة، الأجهزة وPIN، الورديات والصندوق، الطاولات، الطلبات)

> الجزء 2 فيه: المطبخ، الدفع والفواتير والشيكات، المرتجعات، النقل/الدمج/التقسيم، SSE، الـ flows، الـ enums، الصلاحيات، فهرس الـ endpoints.

# POS Frontend Integration Contract (AR)

> مصدر الحقيقة: الكود في `src/modules/pos` (controllers + DTOs + services) + seeds الصلاحيات `048..057` + migrations الـ POS/SES.
> أي شي مش مذكور هون = مش موجود بالكود. وين ما كنت مش متأكد كتبت "غير مؤكد".
> المصطلحات التقنية وأسماء الحقول والـ codes بالإنجليزي زي ما هي.

---

## 0. قواعد عامة (اقرأها قبل أي شي)

### 0.1 Base URL والـ Auth

| البند       | القيمة                                                                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base        | `/api/v1` (كل المسارات تحت بتبدأ فيه)                                                                                                                                |
| Auth        | `Authorization: Bearer <access_token>` على كل الـ endpoints **ما عدا** `POST /pos/auth/pin-login` و `POST /pos/auth/approve` (هدول بيستعملوا `X-Device-Token` + PIN) |
| JSON        | `Content-Type: application/json`                                                                                                                                     |
| Idempotency | `Idempotency-Key: <uuid>` (8–100 حرف) على الـ endpoints المذكورة بالجدول 0.4                                                                                         |
| Validation  | `whitelist + forbidNonWhitelisted + transform`: أي حقل زيادة بالـ body = `400`. الأرقام بالـ query بتتحول تلقائياً                                                   |

### 0.2 شكل الأخطاء

- أخطاء الـ business: JSON بالشكل `{ "code": "POS_...", "message": "...", ...حقول إضافية }` (بعض الأخطاء فيها حقول إضافية مهمة للـ UI، مذكورة بكل قسم).
- أخطاء الـ validation (DTO): الشكل الافتراضي لـ NestJS: `{ "statusCode": 400, "message": ["..."], "error": "Bad Request" }` (بدون `code`).
- القاعدة للفرونت: **اشتغل على HTTP status أولاً، وبعدين على `code` إذا موجود.**

| HTTP | المعنى بالـ POS                                                                               |
| ---- | --------------------------------------------------------------------------------------------- |
| 400  | DTO validation                                                                                |
| 401  | token/PIN/device token غلط (`INVALID_PIN`, `INVALID_DEVICE_TOKEN`, `INVALID_ACCESS_TOKEN`...) |
| 403  | ما في صلاحية، أو بدك موافقة مدير (`*_APPROVAL_REQUIRED`)                                      |
| 404  | مش موجود                                                                                      |
| 409  | الحالة ما بتسمح (state conflict)                                                              |
| 422  | قاعدة عمل / قيمة مش منطقية                                                                    |
| 423  | `ACCOUNT_LOCKED` (PIN) أو `ORDER_LOCKED` (قفل الطلب). فرّق بينهم بالـ `code`                  |

أخطاء عامة بتطلع من الـ guards على أي endpoint: `INVALID_ACCESS_TOKEN`, `ACCESS_TOKEN_REQUIRED`, `SEC_SESSION_REVOKED`, `USER_INACTIVE`, `AUTHORIZATION_CHANGED`, `INVALID_BRANCH_CONTEXT`, `MFA_REQUIRED`, `PERMISSION_DENIED`, `SCOPE_OUT_OF_BOUNDS` (فرع خارج نطاق المستخدم).

### 0.3 نطاق الفرع (branch scope)

كل الـ endpoints بتتحقق إن الفرع داخل نطاق المستخدم (من الـ JWT `allowed_branches`). عمليّاً: المستخدم بيشوف/بيعدّل بس فروعه. الصلاحيات (permissions) بتتفحص **على الفرع** تبع الـ terminal/الطلب، مش بس على الـ role.

### 0.4 Idempotency + `client_generated_id`

- **`Idempotency-Key` header** (نفس المفتاح + نفس الـ body = بيرجع نفس النتيجة الأولى؛ نفس المفتاح + body مختلف = `422 IDEMPOTENCY_KEY_REUSED`؛ المفتاح تحت المعالجة = `409 IDEMPOTENCY_IN_PROGRESS`؛ طول غلط = `422 IDEMPOTENCY_KEY_INVALID`). الطلب الفاشل بيحرر المفتاح وبتقدر تعيد.
- الـ endpoints اللي بتدعمه: فتح shift، فتح cash session، cash-movements، counts، variance approve، إغلاق shift، إغلاق اليوم، إنشاء handover، إنشاء order، إضافة line، send، void، payments، refunds.
- **`client_generated_id`** (≤64 حرف) حقل اختياري بالـ body لـ offline-first: shift، cash session، movement، count، order، payment، refund. إذا انبعت مرتين لنفس الـ terminal بيرجع الكيان الأول بدل ما يعمل نسخة ثانية.

### 0.5 المبالغ (ملخص، التفاصيل بقسم 13)

- كل الـ numeric القادمة من الـ DB بتجي **strings** (مثلاً `"12.5000"`). لا تستعمل float، استعمل Decimal.
- الإرسال: أرقام (number) بحد أقصى 3 خانات عشرية (بعض الحقول 4).
- الفاتورة/الدفع/الاسترجاع بتتطابق ضمن هامش **0.010**.
- مبلغ الفاتورة = `totals.grand_total` (مش `totals.rounded_amount`).

### 0.6 ملاحظات CORS / الـ client

- الـ server بيسمح بالـ headers: `Content-Type, Authorization, Idempotency-Key` فقط. **`X-Device-Token` مش بالقائمة**، يعني تطبيق **متصفح** ما رح يقدر يستدعي `pin-login`/`approve` (preflight بيفشل). تطبيق Desktop/Mobile native (Flutter) ما بتأثر فيه CORS. (**غير مؤكد** إذا في reverse proxy بيضيفه، لازم تتأكد مع الباك.)
- `DELETE` مع body موجود بـ endpoint واحد (`DELETE /pos/orders/:id/lines/:lineId` بـ `{reason}` اختياري). تأكد إن الـ HTTP client عندك بيبعت body مع DELETE.

---

## 1. Terminals و PIN Auth

### 1.1 المفاهيم

- الـ **terminal** = جهاز POS مسجل بفرع. بينعطى `device_token` سري **مرة وحدة بس** عند التسجيل/التدوير. الجهاز بيخزنه (secure storage).
- الـ **PIN login**: الكاشير بيدخل بـ PIN (4–8 أرقام) على terminal مسجل، والنتيجة access/refresh tokens عادية بس مربوطة بالـ terminal (الجلسة 12 ساعة).
- المستخدم اللي دوره بيتطلب MFA **ما بقدر** يدخل بـ PIN (`PIN_NOT_ALLOWED_FOR_ROLE`) بس بيقدر **يوافق** بالـ PIN (approver).
- الدخول بالـ PIN بيتطلب صلاحية `app.pos.access` على فرع الـ terminal. إذا ما عنده، الجواب بيكون `INVALID_PIN` (مقصود، ما بنفضح).
- Lock-out: 5 محاولات PIN غلط (آخر 5 دقايق) على الـ terminal (أو على المستخدم إذا انبعت `user_id`) = `423 ACCOUNT_LOCKED` لمدة 5 دقايق.
- قواعد الـ PIN عند الإنشاء: 4–8 أرقام، مش مكرر (1111)، مش تسلسل (1234/4321)، ومش مستخدم عند مستخدم ثاني بنفس الفرع.

### 1.2 Endpoints

#### `POST /pos/auth/pin-login` (public + `X-Device-Token`)

Header: `X-Device-Token: <token>`

| حقل       | نوع    | مطلوب | قيود                                                                         |
| --------- | ------ | ----- | ---------------------------------------------------------------------------- |
| `pin`     | string | نعم   | ≤20 (أي قيمة غلط = INVALID_PIN)                                              |
| `user_id` | uuid   | لا    | لو اختار المستخدم من lock screen: بيصير check واحد بدل بحث بكل مستخدمي الفرع |

Response 200:

```json
{ "access_token": "...", "refresh_token": "...", "expires_at": "ISO",
  "session_id": "uuid",
  "terminal": { "id", "terminal_code", "name", "branch_id" },
  "user": { "id", "full_name" } }
```

Errors: `401 INVALID_DEVICE_TOKEN` (جهاز مش مسجل أو revoked) · `401 INVALID_PIN` · `403 PIN_NOT_ALLOWED_FOR_ROLE` · `423 ACCOUNT_LOCKED` (`locked_until`, `retry_after_seconds`).
تجديد الـ token: عن طريق `POST /auth/refresh` بالـ refresh_token (خارج الـ POS module، **غير مؤكد** من سلوكه مع جلسات الـ PIN).

#### `POST /pos/auth/approve` (public + `X-Device-Token`): موافقة مدير بالـ PIN

| حقل          | نوع    | مطلوب | قيود                                                       |
| ------------ | ------ | ----- | ---------------------------------------------------------- |
| `pin`        | string | نعم   | ≤20 (PIN المدير **أو** remote code من 8 أرقام)             |
| `permission` | string | نعم   | regex `^[a-z0-9_.-]{3,100}$`، مثلاً `pos.discount.approve` |
| `user_id`    | uuid   | لا    |                                                            |

Response 200: `{ approver_user_id, approver_name, permission, approved_at }`
Errors: `422 POS_APPROVAL_PERMISSION_INVALID` · `401 INVALID_DEVICE_TOKEN` · `401 INVALID_PIN` · `403 APPROVER_NOT_AUTHORIZED` · `423 ACCOUNT_LOCKED`.

> **تحذير مهم:** `/approve` **ما بيرجع token/تفويض**. بس بيتحقق. العملية نفسها (discount/void/refund...) لازم تعيد إرسال `approver_pin` بنفسها وبتتحقق مرة ثانية.
> وإذا استعملت **remote code** بـ `/approve` كـ "pre-check" بيصير **consumed** (single-use) والعملية الفعلية رح تفشل. فلا تعمل pre-check للـ remote codes؛ ابعتهم مباشرة بالعملية.

#### `PUT /pos/auth/pin` (JWT فقط، بدون permission): المستخدم بيعيّن PIN لنفسه

Body: `{ pin: string (≤20), password: string (≤200) }` (كلمة السر الحالية إلزامية)
Response: `{ user_id, pin_changed_at }`
Errors: `401 INVALID_CREDENTIALS` · `422 PIN_INVALID_FORMAT` · `422 PIN_TOO_WEAK` · `422 PIN_NOT_UNIQUE_IN_BRANCH` · `404 USER_NOT_FOUND`.

#### `PUT /pos/users/:userId/pin`: مدير بيعيّن PIN لموظف

Permission: `pos.pin.manage` · Body: `{ pin: string (≤20) }` · Response: `{ user_id, pin_changed_at }`
Errors: نفس أخطاء الـ PIN فوق + `403 SCOPE_OUT_OF_BOUNDS` (الموظف خارج فروعك).

#### `DELETE /pos/users/:userId/pin`: مسح PIN موظف

Permission: `pos.pin.manage` · Response: `204` بدون body · Errors: `403 SCOPE_OUT_OF_BOUNDS`, `404 USER_NOT_FOUND`.

#### `GET /pos/terminals`

Permission: `pos.terminal.view` · Query: `branch_id?` (uuid), `status?` (`active|revoked`), `page?` (≥1), `limit?` (1–100، الافتراضي 50)
Response: `{ items: [Terminal + branch_name], total, page, limit }`
`Terminal`: `id, branch_id, terminal_code, name, status, token_rotated_at, last_seen_at, last_ip, revoked_at, revoked_reason, registered_by, created_at` (ما في `token_hash` أبداً).

#### `GET /pos/terminals/:id`

Permission: `pos.terminal.view` · Response: `Terminal` · `404 POS_TERMINAL_NOT_FOUND`.

#### `POST /pos/terminals`

Permission: `pos.terminal.manage` (بنطاق `branch_id` من الـ body)

| حقل             | نوع    | مطلوب | قيود                                                         |
| --------------- | ------ | ----- | ------------------------------------------------------------ |
| `branch_id`     | uuid   | نعم   |                                                              |
| `name`          | string | نعم   | 1–100                                                        |
| `terminal_code` | string | لا    | `^[A-Za-z0-9_-]{1,30}$`. إذا مش مبعوت بيتولد `T-01, T-02...` |

Response: `Terminal + device_token` (**بيطلع مرة وحدة، خزّنه**).
Errors: `422 BRANCH_NOT_FOUND` · `409 POS_TERMINAL_CODE_EXISTS`.

#### `POST /pos/terminals/:id/actions/rotate-token`

Permission: `pos.terminal.manage` · Response 200: `Terminal + device_token` الجديد (القديم بيبطل) · `409 POS_TERMINAL_REVOKED`.

#### `POST /pos/terminals/:id/actions/revoke`

Permission: `pos.terminal.manage` · Body: `{ reason: string 3–500 }` · Response 200: `Terminal` (status=`revoked`) + بتنلغى كل جلسات هالـ terminal المفتوحة · `409 POS_TERMINAL_REVOKED` (already).

### 1.3 Remote approval codes (موافقة عن بعد)

سيناريو: المدير مش جنب الكاشير، بيطلع code ويعطيه للكاشير (تلفون/واتساب)، والكاشير بيكتبه **بنفس حقل `approver_pin`** اللي بيطلب PIN.

#### `POST /pos/approvals/remote-codes`

Permission: `pos.remote-approval.issue`

| حقل          | نوع    | مطلوب | قيود                                                |
| ------------ | ------ | ----- | --------------------------------------------------- |
| `branch_id`  | uuid   | نعم   |                                                     |
| `permission` | string | نعم   | `^[a-z0-9_.-]{3,100}$` (مثلاً `pos.refund.approve`) |
| `minutes`    | int    | لا    | 1–30 (الافتراضي 5)                                  |
| `note`       | string | لا    | ≤200                                                |

Response (status 201 افتراضي لـ POST): `{ code: "12345678", permission, branch_id, expires_at }` (**الكود 8 أرقام، بيظهر مرة وحدة**).
قواعد: مرة وحدة فقط، مربوط بالفرع **وبنفس الـ permission** بالضبط، ينتهي بعد `minutes`، والمُصدِر لازم يظل عنده نفس الصلاحية وقت الاستعمال.
Errors: `403 PERMISSION_DENIED` (ما بتقدر تصدر code لصلاحية ما عندك إياها) · `403 SCOPE_OUT_OF_BOUNDS`.
الكود الغلط بيحسب محاولة فاشلة (نفس lock-out 5 محاولات).

**أي permission لأي عملية (للـ `approver_pin` و remote code):**

| العملية             | permission المطلوبة من الموافق |
| ------------------- | ------------------------------ |
| discount فوق سقفك   | `pos.discount.approve`         |
| comp                | `pos.comp.approve`             |
| void                | `pos.void.approve`             |
| refund              | `pos.refund.approve`           |
| reverse payment     | `pos.payment.reverse`          |
| on_account فوق الحد | `pos.credit.override`          |

---

## 2. Work periods: Shifts / Cash Sessions / Day Close / Handover / X-Z

### 2.1 المفاهيم

```
Business Day (فرع+تاريخ)
  └─ Shift (work period)  = وردية على terminal واحد  [open → closed]
       └─ Cash Session    = جلسة درج كاش بـ opening_float [open → closed | variance_flagged → reconciled]
```

- **ما في بيع بدون shift مفتوح + cash session مفتوح** على الـ terminal (`POS_NO_OPEN_SHIFT` / `POS_NO_OPEN_CASH_SESSION`).
- shift واحد مفتوح لكل terminal، cash session واحد مفتوح لكل terminal.
- `business_date` بتتحدد من وقت فتح الـ shift حسب timezone المطعم.
- **إغلاق cash session = إرسال العد الأعمى (blind count)** `POST .../counts`. ما في endpoint "close session" منفصل.
- بعد العد: إذا الفرق ≤ threshold → `closed`، غير هيك → `variance_flagged` ولازم مشرف يعمل approve قبل ما تغلق الـ shift.
- الكاشير بيعد "أعمى": `expected_amount` بيرجع `null` من `GET cash-sessions/:id` طالما الـ session مفتوحة إلا إذا عنده `ses.report.view`.
- الـ `expected_amount` = opening_float + cash_in − cash_out + (مدفوعات الكاش + tips الكاش) − (استرجاعات الكاش).

### 2.2 Policy (حدود الفرع)

#### `GET /work-periods/policy?branch_id=<uuid>`

Permission: `ses.shift.view` · Response: `{ branch_id, threshold_amount, payout_approval_threshold, large_cash_in_threshold, is_default }` (strings). الافتراضي إذا ما في سياسة: `2.0000 / 50.0000 / 500.0000` مع `is_default:true`.

#### `PUT /work-periods/policy`

Permission: `ses.policy.manage` (على `branch_id` من body)
Body: `{ branch_id: uuid, threshold_amount: number≥0, payout_approval_threshold: number≥0, large_cash_in_threshold: number≥0 }` (حتى 4 خانات). Response: نفس الـ GET · `422 BRANCH_NOT_FOUND`.
معنى الحقول: `threshold_amount` = فرق العد المسموح قبل ما يتعلّم flagged · `payout_approval_threshold` = أي cash_out أكبر منه بيحتاج موافقة · `large_cash_in_threshold` = cash_in ≥ منه بيتعلّم `flagged_for_review`.

### 2.3 Shifts

#### `POST /work-periods`: فتح shift

Permission: `ses.shift.create` · Idempotency: نعم
Body: `{ terminal_id: uuid (مطلوب), client_generated_id?: string ≤64 }`
Response (201): `Shift`: `id, branch_id, terminal_id, business_date (YYYY-MM-DD), status:"open", opened_by, opened_at, closed_by, closed_at, client_generated_id`
Errors: `422 SES_TERMINAL_INVALID` · `409 SES_BUSINESS_DAY_CLOSED` · `409 SES_SHIFT_ALREADY_OPEN` (بيرجع كمان `shift` المفتوح حالياً بالـ body، استعمله وكمّل عليه).

#### `GET /work-periods`

Permission: `ses.shift.view` · Query: `branch_id?`, `status?` (`open|closed`), `business_date?` (≤10 حرف), `page?`, `limit?` (1–100، افتراضي 50)
Response: `{ items: [Shift + terminal_code + terminal_name], total, page, limit }` (الأحدث أولاً).

#### `GET /work-periods/:shiftId`

Permission: `ses.shift.view` · Response: `Shift + cash_sessions: CashSession[]` · `404 SES_SHIFT_NOT_FOUND`.

#### `POST /work-periods/:shiftId/actions/close`: إغلاق shift + Z report

Permission: `ses.shift.update` · Idempotency: نعم · Body: لا يوجد.
Response 200: `{ shift, z_report: { id, sequence_no, generated_at, payload } }` (`sequence_no` = رقم Z الرسمي المتسلسل للفرع).
Errors: `404 SES_SHIFT_NOT_FOUND` · `409 SES_SHIFT_ALREADY_CLOSED` · `409 SES_SESSION_STILL_OPEN` (+`cash_session_id`) · `409 SES_VARIANCE_UNRESOLVED` (+`cash_session_ids`).

> الكود **ما بفحص** الطلبات المفتوحة (draft/in_kitchen...) عند إغلاق الـ shift. لازم الـ UI يمنع/يحذّر بنفسه (استعمل `GET /pos/orders?status=...`).

### 2.4 Cash sessions

#### `POST /work-periods/:shiftId/cash-sessions`: فتح درج

Permission: `ses.session.create` · Idempotency: نعم
Body: `{ opening_float: number 0–99,999,999 (مطلوب, ≤4 خانات), currency_code?: string طوله 3 بالضبط, client_generated_id? }`
`currency_code` لازم يطابق عملة المطعم وإلا خطأ (الأفضل ما تبعته).
Response (201): `CashSession`: `id, shift_id, branch_id, terminal_id, cashier_user_id, opening_float, currency_code, status:"open", opened_at, closed_at, client_generated_id`
Errors: `404 SES_SHIFT_NOT_FOUND` · `409 SES_SHIFT_ALREADY_CLOSED` · `422 SES_CURRENCY_MISMATCH` · `409 SES_SESSION_ALREADY_OPEN`.

#### `GET /work-periods/cash-sessions`

Permission: `ses.session.view` · Query: `shift_id?`, `branch_id?`, `status?` (`open|closed|variance_flagged|reconciled`)
Response: `{ items: CashSession[] }` (max 200، بدون pagination).

#### `GET /work-periods/cash-sessions/:sessionId`

Permission: `ses.session.view` · Response: `CashSession + expected_amount (string|null) + movements: CashMovement[]` · `404 SES_SESSION_NOT_FOUND`.
`CashMovement`: `id, cash_session_id, movement_type, amount, reason_code, reason_note, status, flagged_for_review, performed_by, performed_at, approved_by, approved_at, rejection_reason, client_generated_id`.

#### `POST /work-periods/cash-sessions/:sessionId/cash-movements`

Permission: `ses.cash-movement.create` · Idempotency: نعم

| حقل                   | نوع                   | مطلوب                   | قيود                                                                                                                        |
| --------------------- | --------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `movement_type`       | `cash_in`\|`cash_out` | نعم                     |                                                                                                                             |
| `amount`              | number                | نعم                     | >0، ≤99,999,999، ≤4 خانات                                                                                                   |
| `reason_code`         | string                | نعم                     | ≤30. cash_in: `float_top_up`, `custody_return`, `other` · cash_out: `supplies_purchase`, `safe_drop`, `tip_payout`, `other` |
| `reason_note`         | string                | لا (إلزامي إذا `other`) | ≤500                                                                                                                        |
| `client_generated_id` | string                | لا                      | ≤64                                                                                                                         |

Response (201): `CashMovement`.
قواعد: cash_in ≥ `large_cash_in_threshold` بيتعلّم `flagged_for_review:true`. cash_out > `payout_approval_threshold` بيصير `status:"pending_approval"` (ما بيأثر على الـ expected لين الموافقة)، وإلا `applied`.
Errors: `422 SES_REASON_INVALID` · `422 SES_REASON_NOTE_REQUIRED` · `409 SES_SESSION_CLOSED` · `422 SES_INSUFFICIENT_CASH` (cash_out أكبر من الموجود بالدرج) · `404 SES_SESSION_NOT_FOUND`.

#### `POST /work-periods/cash-movements/:id/actions/approve`

Permission: `ses.cash-movement.approve` · Body: لا يوجد · Response 200: `CashMovement` (status=`applied`).

#### `POST /work-periods/cash-movements/:id/actions/reject`

Permission: `ses.cash-movement.approve` · Body: `{ reason: string 3–500 }` · Response 200: `CashMovement` (status=`rejected`).
Errors (الاثنين): `404 SES_MOVEMENT_NOT_FOUND` · `409 SES_MOVEMENT_NOT_PENDING` · `403 SES_SELF_APPROVAL_FORBIDDEN` (لازم مستخدم **غير** اللي عمل الـ cash_out) · `409 SES_SESSION_CLOSED` · `422 SES_INSUFFICIENT_CASH` (عند approve).

#### `POST /work-periods/cash-sessions/:sessionId/counts`: العد الأعمى (= إغلاق الـ session)

Permission: `ses.count.create` · Idempotency: نعم
Body:

```json
{
  "denomination_breakdown": [
    { "denomination": 20, "count": 3 },
    { "denomination": 0.5, "count": 10 }
  ],
  "client_generated_id": "..."
}
```

| حقل                      | قيود                              |
| ------------------------ | --------------------------------- |
| `denomination_breakdown` | 1–50 عنصر                         |
| `denomination`           | number>0 (≤4 خانات)، **ما يتكرر** |
| `count`                  | int 0–1,000,000                   |

Response (201): `{ count: { id, cash_session_id, denomination_breakdown, counted_total, counted_by, counted_at }, variance: { id, cash_session_id, expected_amount, counted_amount, variance_amount, threshold_amount, variance_status, ... }, session_status: "closed" | "variance_flagged" }`
(`variance_amount` = counted − expected، موجب = زيادة، سالب = عجز.)
Errors: `409 SES_COUNT_ALREADY_CONFIRMED` (العد مرة وحدة، إعادة العد بدها مشرف، **ما في endpoint لها**) · `409 SES_SESSION_CLOSED` · `422 SES_DENOMINATION_DUPLICATE`.

#### `GET /work-periods/cash-sessions/:sessionId/variance`

Permission: `ses.session.view` · Response: `Variance` · `404 SES_VARIANCE_NOT_FOUND` (لسا ما انعد الدرج).

#### `POST /work-periods/cash-sessions/:sessionId/variance/actions/approve`

Permission: `ses.variance.approve` · Idempotency: نعم · Body: `{ resolution_note: string 3–1000 }`
Response 200: `Variance` (`variance_status:"approved"`) والـ session بتصير `reconciled`.
Errors: `409 SES_VARIANCE_NOT_FLAGGED`.

### 2.5 X / Z Reports

#### `GET /work-periods/:shiftId/reports/x`: تقرير X (غير رسمي، shift مفتوح فقط)

Permission: `ses.report.view` · Response: `{ report_type:"x", title, generated_at, ...payload }`
Errors: `409 SES_SHIFT_ALREADY_CLOSED` (فيها `report_path`، استعمل Z).

#### `GET /work-periods/:shiftId/reports/z`: تقرير Z (رسمي، بعد الإغلاق)

Permission: `ses.report.view` · Response: `{ report_type:"z", title, id, sequence_no, payload, generated_by, generated_at }` · `404 SES_REPORT_NOT_FOUND` (الـ shift لسا مفتوح).

`payload` (نفس الشكل لـ X و Z):

```json
{ "kind": "x|z", "shift_id", "branch_id", "terminal": {"terminal_code","name"}, "business_date",
  "opened_by","opened_at","closed_by","closed_at",
  "cash_sessions": [ { "cash_session_id","cashier_user_id","status","opening_float","cash_in_total","cash_out_total",
                       "pending_cash_out_count","expected_amount","counted_amount","variance_amount","variance_status","resolution_note" } ],
  "sales": { "orders_count", "by_payment_method":[{"method","count","amount","tips"}],
             "refunds_by_method":[{"method","count","amount"}],
             "grand_total","discounts_total","voids_total","tax_total" } }
```

ملاحظة: `title` بالـ X/Z نصه عربي من السيرفر.

### 2.6 Business day (End of Day)

#### `GET /work-periods/business-days`

Permission: `ses.report.view` · Query: `branch_id?`, `from?` (YYYY-MM-DD), `to?` · Response: `{ items: BusinessDay[] }` (max 200).
`BusinessDay`: `id, branch_id, business_date, status:"closed", total_shifts_included, total_net_sales, total_approved_variance, late_close, closed_by, closed_at`.

> `total_net_sales` حالياً دايماً `0` (الكود بيحط 0 ومش بيحسب مبيعات اليوم). **لا تعتمد عليه.** استعمل Z reports للمبيعات.

#### `POST /work-periods/business-days/actions/close`

Permission: `ses.business-day.update` · Idempotency: نعم
Body: `{ branch_id: uuid, business_date: "YYYY-MM-DD" }` · Response 200: `BusinessDay`
Errors: `422 BRANCH_NOT_FOUND` · `422 SES_BUSINESS_DATE_INVALID` (تاريخ مستقبلي/غلط) · `409 SES_BUSINESS_DAY_ALREADY_CLOSED` (+`business_day`) · `409 SES_SHIFT_STILL_OPEN` (+`open_shifts[]`) · `403 SES_LATE_CLOSE_REQUIRES_APPROVAL` (إغلاق يوم أقدم بعد يوم أحدث بدها `ses.business-day.approve`).
بعد الإغلاق: ما بينفتح shift جديد لنفس التاريخ (`SES_BUSINESS_DAY_CLOSED`).

### 2.7 Cash handover (تسليم الكاش للأمين)

#### `POST /work-periods/cash-handovers`

Permission: `ses.handover.create` · Idempotency: نعم

| حقل                 | نوع    | مطلوب                         | قيود                                                |
| ------------------- | ------ | ----------------------------- | --------------------------------------------------- |
| `cash_session_id`   | uuid   | واحد **بالضبط** من الاثنين    |                                                     |
| `business_day_id`   | uuid   |                               |                                                     |
| `received_by`       | uuid   | نعم                           | لازم مستخدم active غير المسلِّم                     |
| `amount`            | number | لا                            | 0–999,999,999، ≤4 خانات. الافتراضي = المبلغ المعدود |
| `difference_reason` | string | إلزامي إذا `amount` ≠ المعدود | 3–500                                               |

Response (201): `Handover`: `id, branch_id, cash_session_id, business_day_id, handed_by, received_by, counted_amount, amount, difference_reason, currency_code, handover_at, status:"pending_deposit", bank_deposit_id, deposited_at`
Errors: `422 SES_HANDOVER_SOURCE_INVALID` · `422 SES_HANDOVER_SAME_USER` · `422 SES_HANDOVER_RECEIVER_INVALID` · `404 SES_SESSION_NOT_FOUND` / `SES_BUSINESS_DAY_NOT_FOUND` · `409 SES_SESSION_NOT_CLOSED` · `409 SES_SESSION_NOT_COUNTED` · `409 SES_HANDOVER_ALREADY_EXISTS` · `422 SES_HANDOVER_REASON_REQUIRED` (+`counted_amount`).

#### `GET /work-periods/cash-handovers`

Permission: `ses.handover.view` · Query: `branch_id?`, `status?` (`pending_deposit|deposited`), `page?`, `limit?` (1–100) · Response: `{ items, total, page, limit }`.

#### `POST /work-periods/cash-handovers/:id/actions/link-deposit`

Permission: `ses.handover.create` · Body: `{ bank_deposit_id: uuid }` · Response 200: `Handover` (status=`deposited`) · `404 SES_HANDOVER_NOT_FOUND` · `409 SES_HANDOVER_ALREADY_DEPOSITED`.

---

## 3. Tables / Floor / Merge

- **المنيو للـ POS**: ما في endpoint منيو داخل الـ POS module. الفرونت بيجيب المنيو من module الـ menu: `GET /menu/branch-menu?branch_id=&channel=&include_unavailable=` (permission `mnu.item.view`). الـ `channel` لازم يساوي `order_type` تبع الطلب (القيم: `dine_in, takeaway, delivery, drive_thru, kiosk, qr_order`). السيرفر بيعيد التحقق من المنيو والسعر عند `addLine`. (شكل رد المنيو خارج هذا العقد.)

### 3.1 Floor

#### `GET /pos/tables/floor?branch_id=<uuid>&include_inactive=true|false`

Permission: `pos.table.view`
Response:

```json
{ "branch_id": "...",
  "sections": [ { "id","branch_id","name","sort_order","is_active",
     "tables": [ { "id","branch_id","section_id","code","seats","status","is_active","merged_into",
                   "order": { "table_id","id","daily_no","status","guests","responsible_user_id","created_at" } | null } ] } ] }
```

`order` = الطلب النشط (draft..served أو parked) على الطاولة.

#### `POST /pos/tables/sections`

Permission: `pos.table.manage` · Body: `{ branch_id: uuid, name: 1–100, sort_order?: int 0–9999 }` · Response: `Section` · `409 TBL_SECTION_EXISTS`.

#### `PATCH /pos/tables/sections/:id`

Permission: `pos.table.manage` · Body (كلها اختيارية): `{ name 1–100, sort_order 0–9999, is_active bool }` · `404 TBL_SECTION_NOT_FOUND` · `409 TBL_SECTION_EXISTS`.

#### `POST /pos/tables`

Permission: `pos.table.manage` · Body: `{ section_id: uuid, code: 1–20, seats?: int 1–100 (افتراضي 4) }` · Response: `Table` · `404 TBL_SECTION_NOT_FOUND` · `409 TBL_TABLE_EXISTS`.

#### `PATCH /pos/tables/:id`

Permission: `pos.table.manage` · Body (اختياري): `{ section_id, code 1–20, seats 1–100, is_active }`
Errors: `404 TBL_TABLE_NOT_FOUND` · `422 TBL_SECTION_OTHER_BRANCH` · `409 TBL_TABLE_HAS_ORDER` (تعطيل طاولة عليها طلب) · `409 TBL_TABLE_EXISTS`.

#### `PUT /pos/tables/:id/status`

Permission: `pos.table.view` (مش manage، مقصود، الكاشير بيعمل cleaning→available)
Body: `{ status: "available" | "cleaning" | "blocked" }` (حالة `occupied` بتتحكم فيها الطلبات، ما بتنبعت).
Response: `Table`.
Errors: `409 TBL_TABLE_HAS_ORDER` (في طلب نشط) · `409 TBL_TABLE_MERGED` (الطاولة عضو بمجموعة merged، افصلها أولاً).
لما تعمل `available` للطاولة الرئيسية بمجموعة merged بتتحرر الأعضاء تلقائياً.

### 3.2 Merge طاولات فاضية

#### `POST /pos/tables/merge`

Permission: `pos.order.create` · Body: `{ primary_table_id: uuid, table_ids: uuid[] (1–20) }`
Response 200: `{ primary: Table, members: Table[], total_seats }`
قواعد: كل الطاولات بنفس الفرع، active، `available`، مش merged، وبدون طلبات. الأعضاء بيصيروا `merged_into = primary` و `occupied`. الطاولة الرئيسية بتضل `available` (افتح الطلب عليها).
Errors: `422 TBL_MERGE_NEEDS_TWO` · `404 TBL_TABLE_NOT_FOUND` · `409 TBL_MERGE_NOT_EMPTY` (+`table_id` أحياناً).

#### `GET /pos/tables/:id/group`

Permission: `pos.table.view` · Response: `{ primary, members, total_seats }` · `404 TBL_TABLE_NOT_FOUND`.

#### `POST /pos/tables/:id/unmerge`

Permission: `pos.order.create` · Response 200: `{ primary, members: [], total_seats }` · `409 TBL_TABLE_HAS_ORDER`.

---

## 4. Orders / Lines / Lock / Discounts / Comps

### 4.1 المفاهيم الأساسية

- **Order Detail** (اللي بترجعه معظم الـ mutations و `GET /pos/orders/:id`):

```json
{ "id","branch_id","terminal_id","shift_id","cash_session_id","business_date","order_type","status","daily_no",
  "table_id","guests","customer_id","opened_by","responsible_user_id","currency_code","notes","client_generated_id",
  "locked_by","lock_expires_at","version","cancel_reason","closed_at","payable_total","paid_at","invoice_id","refunded_total",
  "parent_order_id","split_label","merged_into_order_id","created_at","updated_at",
  "table": { "id","code","seats" } | null,
  "locked_by_me": true|false,
  "lines": [ Line + { "modifiers": [ { "id","line_id","group_id","option_id","group_name","name","names","price_delta" } ] } ],
  "discounts": [ Discount (الـ active بس) ],
  "totals": { "currency_code","price_includes_tax","subtotal","service_charge","sales_tax","tip","grand_total",
              "rounded_amount","rounding_adjustment","breakdown":[...],
              "lines":[ { "line_no","net_amount","sales_tax_amount","line_total" } ] } | null,
  "totals_error": null | "<code>" }
```

- `lines` بتشمل **كل** الأسطر بما فيها `removed` و `voided`. **فلتر `status === "active"` عند العرض.**
- `Line`: `id, order_id, line_no, item_id, name, names, sku, quantity, unit_price, modifiers_total, price_source, tax_group_code, discount_amount, status (active|removed|voided), kitchen_status (pending|sent|ready|served), course, notes, sent_at, station_id, send_batch, ready_at, served_at, void_reason_code, void_approved_by, voided_from_line_id, created_by, removed_by, removed_at, remove_reason, created_at`.
- `totals` بيكون `null` لو ما في أسطر active، أو لو فشل حساب الضريبة (بيجي `totals_error` بكود الخطأ).
- `payable_total` ≠ null = **الفاتورة متجمدة** (أول دفعة ثبتت المبلغ).
- `version` بيزيد مع كل تعديل، لكن **ما في أي endpoint بيطلب `version`/`If-Match`**؛ الحماية من التعارض هي قفل الـ 30 ثانية فقط (4.3).

### 4.2 من بيشوف/بيعدّل أي طلب

- الكاشير/الويتر **بيشوف ويعدّل بس الطلبات اللي هو `responsible_user_id`** (`403 POS_ORDER_NOT_YOURS` غير هيك) إلا إذا عنده `pos.order.view_all`.
- `GET /pos/orders` بيرجع طلباتك + طلبات الفروع اللي عندك فيها `view_all`.
- transfer لويتر ثاني بيغيّر `responsible_user_id` (الأول بيفقد الوصول).

### 4.3 قفل الطلب (30 ثانية)

- الطلب الجديد بينقفل تلقائياً للمنشئ 30 ثانية. **كل تعديل ناجح** بيجدد القفل 30 ثانية.
- المستخدم الثاني اللي بيحاول يعدّل خلال القفل: `423 ORDER_LOCKED` + `{ locked_by, lock_expires_at }`. القراءة (GET) ما بتتأثر بالقفل.
- نمط الاستعمال: افتح شاشة الطلب → `POST /lock` → `heartbeat` كل ~10–15 ثانية طول ما الشاشة مفتوحة → `DELETE /lock` عند الخروج.
- أمور بتفك القفل تلقائياً: park، دفع كامل (invoice)، cancel، merge (للمصدر).

| Endpoint                              | Permission         | Response                                                        |
| ------------------------------------- | ------------------ | --------------------------------------------------------------- |
| `POST /pos/orders/:id/lock`           | `pos.order.update` | `{ order_id, locked_by, lock_expires_at }` · 423 `ORDER_LOCKED` |
| `POST /pos/orders/:id/lock/heartbeat` | `pos.order.update` | نفس lock (بس صاحب القفل بيمدّد، غيره 423)                       |
| `DELETE /pos/orders/:id/lock`         | `pos.order.update` | `{ order_id, released: true }` (بيفك القفل بس إذا إنت صاحبه)    |

### 4.4 حالات الرفض المشتركة لكل تعديل على طلب

كل endpoint بيعدّل الطلب (lines، discounts، confirm، park، resume، cancel، send، void، pay، transfer، move/merge/split...) ممكن يرجع:

| Code                     | HTTP | متى                                                                                                                      |
| ------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------ |
| `POS_ORDER_NOT_FOUND`    | 404  |                                                                                                                          |
| `PERMISSION_DENIED`      | 403  | ما عندك `pos.order.update` على فرع الطلب                                                                                 |
| `POS_ORDER_NOT_YOURS`    | 403  | الطلب لموظف ثاني وما عندك `view_all`                                                                                     |
| `ORDER_LOCKED`           | 423  | مقفول لمستخدم ثاني                                                                                                       |
| `POS_ORDER_NOT_EDITABLE` | 409  | حالة الطلب ما بتسمح بهالعملية                                                                                            |
| `POS_ORDER_HAS_PAYMENTS` | 409  | في دفعات: الفاتورة متجمدة، ما بينفع تعدل الأسطر/الخصومات/void/park... (الاستثناءات: send، transfer، pay، reverse، close) |

### 4.5 Endpoints الطلبات

#### `POST /pos/orders`: إنشاء طلب

Permission: `pos.order.create` · Idempotency: نعم

| حقل                   | نوع    | مطلوب | قيود                                                                         |
| --------------------- | ------ | ----- | ---------------------------------------------------------------------------- |
| `terminal_id`         | uuid   | نعم   | الـ terminal اللي بيشتغل عليه الكاشير (بنستعمل shift/session المفتوحين عليه) |
| `order_type`          | enum   | نعم   | `dine_in, takeaway, delivery, drive_thru, kiosk, qr_order` (شوف قسم 14)      |
| `table_id`            | uuid   | لا    | `dine_in` فقط                                                                |
| `guests`              | int    | لا    | 1–500                                                                        |
| `customer_id`         | uuid   | لا    |                                                                              |
| `notes`               | string | لا    | ≤500                                                                         |
| `client_generated_id` | string | لا    | ≤64                                                                          |

Response: Order Detail (status=`draft`, مقفول لك 30 ثانية، `daily_no` = رقم الطلب اليومي بالفرع).
Errors: `422 POS_TERMINAL_INVALID` · `403 PERMISSION_DENIED` · `422 POS_TABLE_ONLY_DINE_IN` · `409 POS_NO_OPEN_SHIFT` · `409 POS_NO_OPEN_CASH_SESSION` · `422 POS_TABLE_INVALID` · `409 POS_TABLE_NOT_AVAILABLE` (+ الحالة بالـ message) · `409 POS_TABLE_OCCUPIED` · `422 POS_CUSTOMER_NOT_FOUND`.
الطاولة بتصير `occupied`.

#### `GET /pos/orders`

Permission: `pos.order.view` · Query: `branch_id?`, `status?` (نص ≤20، **بدون تحقق من القيم**)، `table_id?`, `business_date?` (≤10 حرف، YYYY-MM-DD), `limit?` (1–200، افتراضي 50)
Response: `{ items: OrderRow[] }` (الأحدث أولاً، **بدون lines/totals**، بس حقول الطلب).

#### `GET /pos/orders/:id`

Permission: `pos.order.view` · Response: Order Detail.

#### `GET /pos/orders/:id/trail`: سجل التعديلات (audit trail)

Permission: `pos.order.view` · Response:
`{ order_id, integrity: { valid, events, broken_at_seq }, events: [ { id, order_id, seq, event_type, line_id, payload, reason, actor_user_id, prev_hash, hash, created_at } ] }`
(سلسلة hash للتحقق من عدم العبث.)

#### `PATCH /pos/orders/:id`

Permission: `pos.order.update` · Body (اختياري): `{ customer_id: uuid, guests: 1–500, notes: ≤500 }` · Response: Order Detail · `422 POS_CUSTOMER_NOT_FOUND`.

#### `POST /pos/orders/:id/lines`: إضافة بند

Permission: `pos.order.update` · Idempotency: نعم

| حقل          | نوع                       | مطلوب | قيود                                                |
| ------------ | ------------------------- | ----- | --------------------------------------------------- |
| `item_id`    | uuid                      | نعم   | من منيو الفرع/القناة                                |
| `quantity`   | number                    | نعم   | 0.001–9999، ≤3 خانات                                |
| `modifiers`  | `[{group_id, option_id}]` | لا    | ≤50                                                 |
| `open_price` | number                    | لا    | 0–99,999,999 (≤3 خانات)؛ **فقط** للأصناف open-price |
| `course`     | int                       | لا    | 1–9 (افتراضي 1)                                     |
| `notes`      | string                    | لا    | ≤300                                                |

Response: Order Detail. السعر والاسم بيجوا من السيرفر (لا تبعث سعر إلا للـ open-price).
Errors: `422 POS_ITEM_NOT_SOLD` · `422 POS_ITEM_UNAVAILABLE` (+`reason`) · `422 POS_OPEN_PRICE_REQUIRED` · `422 POS_OPEN_PRICE_RANGE` · `422 POS_ITEM_NO_PRICE` · `422 POS_PRICE_NOT_OPEN` (بعتّ `open_price` لصنف بسعر ثابت) · `422 POS_MODIFIER_INVALID` · `422 POS_MODIFIER_DUPLICATE` · `422 POS_MODIFIER_COUNT` (حد أدنى/أقصى لمجموعة الـ modifiers) + أخطاء 4.4.
بعد ما الطلب يكون in_kitchen/ready/served بتقدر تضيف أسطر جديدة (`kitchen_status:"pending"`) وتعمل send مرة ثانية (batch جديد).

#### `PATCH /pos/orders/:id/lines/:lineId`

Permission: `pos.order.update` · Body (اختياري): `{ quantity 0.001–9999 (≤3 خانات), course 1–9, notes ≤300 }` · Response: Order Detail
Errors: `404 POS_LINE_NOT_FOUND` · `409 POS_LINE_SENT` (انرسل للمطبخ، استعمل void بموافقة).

#### `DELETE /pos/orders/:id/lines/:lineId`

Permission: `pos.order.update` · Body (اختياري): `{ reason?: string 3–300 }` · Response: Order Detail (السطر `status:"removed"`)
Errors: نفس PATCH (`POS_LINE_NOT_FOUND`, `POS_LINE_SENT`).
لحذف سطر **مرسل**: استعمل void (قسم 5.2).

#### `POST /pos/orders/:id/actions/confirm`

Permission: `pos.order.update` · من `draft` فقط → `confirmed` · Response: Order Detail
Errors: `422 POS_ORDER_EMPTY` · `409 POS_ORDER_NOT_EDITABLE`.
(اختياري؛ بتقدر تعمل send أو دفع مباشرة من `draft`.)

#### `POST /pos/orders/:id/actions/park`

Permission: `pos.order.update` · Body (اختياري): `{ reason?: ≤300 }` · من أي حالة editable (draft..served) → `parked`. الطاولة بتضل محجوزة، والقفل بينفك. Response: Order Detail.

#### `POST /pos/orders/:id/actions/resume`

Permission: `pos.order.update` · من `parked` فقط → بيرجع للحالة السابقة (أو `draft`) · Response: Order Detail.

#### `POST /pos/orders/:id/actions/cancel`

Permission: `pos.order.update` · Body: `{ reason: ≤300 }` (**الـ reason إلزامي بالكود رغم إنه optional بالـ DTO**)
مسموح فقط من `draft | confirmed | parked`، وبشرط ما في أي سطر انرسل للمطبخ. بيحرر الطاولة. Response: Order Detail (status=`cancelled`).
Errors: `409 POS_ORDER_HAS_SENT_LINES` · `422 POS_REASON_REQUIRED`.

### 4.6 Discounts (B1/B2/B18)

قواعد:

- الخصم **قبل الضريبة** (بينعكس على `discount_amount` للأسطر).
- الخصومات بتتراكم (B18). النسبة المحسوبة للمقارنة بالسقف = مجموع خصومات manual/promotion على الأسطر المستهدفة ÷ قيمتها الأصلية.
- لكل دور سقف نسبة (`max_discount_percent`) وسقف comp يومي. الافتراضيات: `OWNER, SYSTEM_ADMIN, GENERAL_MANAGER` بلا حد · `BRANCH_MANAGER` 25% / comp 20 · `SHIFT_SUPERVISOR` 10% / comp 15 · **أي دور ثاني (كاشير/ويتر) = 0% يعني كل خصم بدّه PIN مدير** إلا إذا في صف سياسة (policy) بيعدّل هالشي.
- العملية كلها بـ transaction: إذا فشلت الموافقة ما بيبقى أي خصم.

#### `POST /pos/orders/:id/discounts`

Permission: `pos.discount.apply`

| حقل                | نوع                 | مطلوب | قيود                                                                                                    |
| ------------------ | ------------------- | ----- | ------------------------------------------------------------------------------------------------------- |
| `line_id`          | uuid                | لا    | بدونه = على الطلب كله                                                                                   |
| `kind`             | `percent`\|`amount` | نعم   |                                                                                                         |
| `value`            | number              | نعم   | 0.001–99,999,999 (≤3 خانات). **للـ percent لازم ≤100** (الـ DB بترفض غير هيك، فاعمل validation بالـ UI) |
| `reason_code`      | string              | لا    | `^[a-z0-9_]{2,30}$`                                                                                     |
| `reason`           | string              | لا    | ≤300                                                                                                    |
| `approver_pin`     | string              | لا    | ≤20 (PIN أو remote code)                                                                                |
| `approver_user_id` | uuid                | لا    | hint لتسريع التحقق                                                                                      |

Response: Order Detail.
Errors: `403 DISCOUNT_APPROVAL_REQUIRED` (+`discount_percent`, `your_limit_percent`) ← الـ UI بيطلب PIN مدير وبيعيد **نفس الطلب** مع `approver_pin` · `403 APPROVER_NOT_AUTHORIZED` · `401 INVALID_PIN` · `423 ACCOUNT_LOCKED` · `403 DISCOUNT_ABOVE_APPROVER_LIMIT` (+`approver_limit_percent`) · `404 POS_LINE_NOT_FOUND` · `422 POS_ORDER_EMPTY` + أخطاء 4.4.

#### `POST /pos/orders/:id/comps`: ضيافة (خصم 100%)

Permission: `pos.comp.apply`

| حقل                | نوع    | مطلوب | قيود                                                       |
| ------------------ | ------ | ----- | ---------------------------------------------------------- |
| `line_id`          | uuid   | لا    |                                                            |
| `reason_code`      | enum   | نعم   | `hospitality, staff_meal, quality_issue, promotion, other` |
| `reason`           | string | نعم   | 3–300                                                      |
| `approver_pin`     | string | لا    | ≤20                                                        |
| `approver_user_id` | uuid   | لا    |                                                            |

إذا عندك `pos.comp.approve` بتوافق على نفسك، غير هيك لازم `approver_pin`. الحد اليومي (بالمبلغ) بيتحسب على الموافق.
Errors: `403 COMP_APPROVAL_REQUIRED` · `422 COMP_DAILY_LIMIT_EXCEEDED` (+`daily_limit`, `already_given`, `this_comp`) · أخطاء الموافق (`INVALID_PIN`, `APPROVER_NOT_AUTHORIZED`).

#### `DELETE /pos/orders/:id/discounts/:discountId`

Permission: `pos.order.update` · بدون موافقة (إزالة الخصم بترفع الفاتورة) · Response: Order Detail · `404 POS_DISCOUNT_NOT_FOUND`.
`Discount`: `id, order_id, line_id, source (manual|promotion|vip_auto|comp), kind, value, amount, reason_code, reason, requested_by, approved_by, status (active|removed), created_at, removed_by, removed_at`.

#### سياسة الخصم (إدارة)

- `GET /pos/discount-policy?branch_id=` · `pos.discount.policy.manage` · Response: `{ defaults:[{role_code,max_discount_percent,comp_daily_limit}], note, items: PolicyRow[] }`
- `PUT /pos/discount-policy` · `pos.discount.policy.manage` · Body: `{ branch_id?: uuid (بدونه = عام)، role_code: ^[A-Z0-9_]{2,60}$، max_discount_percent?: 0–100 (≤2 خانات) | null (=بلا حد)، comp_daily_limit?: ≥0 (≤3 خانات) | null }` · Response: `PolicyRow` (صف السياسة).

---
