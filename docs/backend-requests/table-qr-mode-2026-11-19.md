# طلب للباك: «شو بيسمح QR الطاولة؟» — إعداد من صاحب المطعم لكل فرع (2026-11-19)

**الهدف:** صاحب المطعم بيقرّر لكل فرع شو بيقدر الزبون يعمل من QR الطاولة: يا بس ينادي النادل ويتفرّج عالمينو، يا كمان يطلب من المينو. وإذا اختار الطلب، بيقرّر إمتى: فورًا حتى لو الطاولة فاضية، أو بس بعد ما النادل يفتح الطاولة (متل هلأ).

**الواجهة جاهزة ومبنية:**
- لوحة المطعم: «إعدادات الطلب بالـQR» ← بطاقة «QR الطاولات» فيها سؤالين (راديو). إذا السيرفر رفض الحقلين (`should not exist`) الواجهة بتحفظ باقي الإعدادات وبتكتب «غير مربوط بعد».
- صفحة الزبون (`/qr/t/:token`) بتقرا `table_qr_mode` و`order_start` من رد الجلسة. إذا ما وصلوا بتشتغل متل هلأ.
- المحاكي بالتطوير (`ONSETWAY_DEV_MOCK_PAGER=1`، `tools/dev-mock/table-pager-mock.mjs`) بيقلّد كل اللي تحت فوق السيرفر الحقيقي، لحتى نجرّب قبل ما توصلوه.

## 1) الحقلين بإعدادات الـ QR (لكل فرع)
`GET /pos/qr/settings?branch_id=…` و`PUT /pos/qr/settings?branch_id=…` (نفس الـ DTO اللي فيه `qr_enabled`, `order_mode`…):

| الحقل | القيم | الافتراضي | المعنى |
|---|---|---|---|
| `table_qr_mode` | `menu_and_call` / `order` | `order` | `menu_and_call` = نداء النادل وكل خدماته (نداء، طلب خدمة، فاتورة…) + عرض المينو **بدون طلب**. `order` = كل هاد + الطلب من المينو |
| `order_start` | `after_waiter_opens` / `anytime` / `null` | `after_waiter_opens` | بس مع `order`: `anytime` = الزبون بيطلب حتى عطاولة فاضية. `after_waiter_opens` = متل هلأ (`can_order` بيضل `false` لحد ما النادل يفتح طلب عالطاولة) |

- الافتراضي = السلوك الحالي بالزبط، يعني الفروع الموجودة ما بيتغيّر عليها شي.
- **التحقق:** `table_qr_mode` لازم يكون من القيمتين، وإلا 400 `VALIDATION_ERROR`. `order_start` من القيمتين أو `null`.
- مع `menu_and_call`: `order_start` **ما إلو أي أثر** (بتقدروا تخزنوه متل ما هو، لحتى لو رجع الفرع لـ`order` يرجع آخر اختيار). بردود الزبون بيرجع `null`.
- `order_mode` (`assisted` / `direct`) بيضل متل ما هو، بس ما إلو معنى مع `menu_and_call`.
- الواجهة بتبعت الـ PUT **كامل** (كل الحقول، الطاولات والكشك) بكل حفظ، فخلّوا الحقلين يتخزّنوا عادي مع الباقي.

## 2) ردود الزبون
`GET /public/qr/t/:token/session` و`GET /public/qr/s/:session` بيرجعوا كمان:
```json
{
  "session_token": "…",
  "branch_id": "…",
  "table": { "id": "…", "code": "T4" },
  "can_order": true,
  "table_qr_mode": "order",
  "order_start": "anytime"
}
```

قواعد `can_order`:

| `table_qr_mode` | `order_start` | الطاولة | `can_order` |
|---|---|---|---|
| `menu_and_call` | (`null`) | أي حالة | `false` دايمًا |
| `order` | `anytime` | فاضية أو مفتوحة | `true` |
| `order` | `after_waiter_opens` | فاضية | `false` (متل هلأ) |
| `order` | `after_waiter_opens` | النادل فتحها | `true` |

(وطبعًا `qr_enabled: false` أو `hall_screen_only` بيضلّوا يغلبوا متل هلأ.)

شو بيشوف الزبون:
- **`menu_and_call`:** كل أزرار النادل متل هلأ، والمينو بيفتح للعرض بس (بلا سلة)، وتحت ملاحظة «هذه القائمة للعرض. لطلب أي شيء نادِ النادل» مع زر نداء. «تابع طلبك» ما بيطلع إلا إذا في طلبات قديمة.
- **`order` + `after_waiter_opens` عطاولة فاضية:** متل هلأ: «تستطيع الطلب بعد أن يفتح النادل طاولتك»، والواجهة بتسأل كل 10 ثواني.
- **`order` + `anytime`:** الطلب مفتوح فورًا.

## 3) `anytime` عطاولة فاضية — سلوك السيرفر
هلأ `POST /public/qr/s/:session/draft/items` و`/draft/submit` بيرجعوا 409 `QR_TABLE_NOT_OCCUPIED` عالطاولة الفاضية. مع `anytime`:
1. **اقبلوا** الأصناف والإرسال عالطاولة الفاضية (نفس التحقق: الصنف موجود، مش سعر مفتوح، الخيارات صح، حدود المسودة و`QR_TOO_MANY_PENDING`…).
2. المسودة المرسلة بتطلع للنادل بـ`GET /pos/qr/drafts?branch_id` **متل اليوم بالزبط** (نفس الشكل: `id`, `table_id`, `table_code`, `status: "submitted"`, `note`, `submitted_at`, `items[]`).
3. لما النادل يعمل **convert** (`POST /pos/qr/drafts/:id/convert {send_to_kitchen}`) والطاولة لسا فاضية:
   - افتحوا طلب **dine_in** عالطاولة (نفس منطق `POST /pos/orders`: الجهاز/الوردية المفتوحة بالفرع، والموظف اللي حوّل = المسؤول عن الطاولة)،
   - زيدوا الأسطر (الصنف، الكمية، الخيارات، الملاحظات)،
   - وإذا `send_to_kitchen: true` ابعتوها للمطبخ.
   - كل هاد بـ transaction وحدة: يا بينجح كلو يا ما بيصير شي، والمسودة بتضل `submitted` مع خطأ واضح (مثلاً `POS_NO_OPEN_SHIFT`, `POS_ITEM_UNAVAILABLE`).
   - إذا النادل كان فتح الطاولة بالنص، الأسطر بتنزاد عالطلب المفتوح متل اليوم.
4. **reject** متل اليوم (`reason` ← `reject_reason`).
5. بعد التحويل، البيجر (`docs/backend-requests/pager-order-ready-2026-11-19.md`) بيشتغل عادي: `accepted` ← `in_kitchen` ← `ready` ← `served`.
6. مع `order_mode: "direct"` + `anytime`: نفس الشي بس التحويل أوتوماتيك باسم `direct_user_id`.

## 4) الأخطاء
| الكود | HTTP | إمتى |
|---|---|---|
| `QR_ORDERING_DISABLED` | 403 | الزبون حاول يطلب (`draft/items`, `draft/submit`, تعديل/حذف سطر) والفرع `menu_and_call` |
| `QR_TABLE_NOT_OCCUPIED` | 409 | بس مع `after_waiter_opens` عطاولة فاضية (متل هلأ) |
| `VALIDATION_ERROR` | 400 | قيمة غلط لـ`table_qr_mode` / `order_start` بالـ PUT |

النداءات وطلب الخدمة والفاتورة والمينو **ما بيتأثروا** بـ`menu_and_call`.

## 5) السجل (audit)
- تغيير الإعداد: `pos.qr_settings.updated` مع `branch_id` وقبل/بعد للحقلين (`table_qr_mode`, `order_start`) والموظف.
- فتح الطاولة من مسودة (`anytime`): `pos.order.created` مع `source: "qr_draft"` و`draft_id`، ومين حوّل.
- رفض طلب بسبب `menu_and_call` ما بدو سجل (بيكفي عدّاد/لوغ عادي).

## 6) سيناريوهات القبول
**أ) `menu_and_call`:**
1. المالك بيختار «نداء النادل وعرض المنيو فقط» وبيحفظ ← `GET /pos/qr/settings` بيرجع `table_qr_mode: "menu_and_call"`.
2. الزبون بيمسح QR الطاولة ← الجلسة فيها `can_order: false`, `table_qr_mode: "menu_and_call"`, `order_start: null`.
3. المينو بيفتح بلا سلة؛ نداء النادل والفاتورة شغّالين.
4. أي `POST …/draft/items` ← 403 `QR_ORDERING_DISABLED`.

**ب) `order` + `after_waiter_opens` (الافتراضي):**
1. طاولة فاضية ← `can_order: false`، و`draft/items` ← 409 `QR_TABLE_NOT_OCCUPIED`.
2. النادل بيفتح الطاولة من الكاشير ← `can_order: true` بالسؤال الجاي، والزبون بيطلب وبيمشي البيجر.

**ج) `order` + `anytime`:**
1. طاولة فاضية ← `can_order: true`.
2. الزبون بيضيف صنفين وبيبعت ← 201، والمسودة بتطلع بـ`sent_drafts` (`submitted`) وبقائمة مسودات النادل.
3. النادل بيعمل convert مع `send_to_kitchen: true` ← الطاولة بتنفتح (طلب dine_in) بالصنفين وبيروحوا عالمطبخ؛ البيجر عند الزبون: `accepted` ← `in_kitchen` ← `ready` (رنّة) ← `served`.
4. ما في وردية مفتوحة بالفرع ← convert بيرجع `POS_NO_OPEN_SHIFT` والمسودة بتضل `submitted`.
5. النادل بيرفض بدل ما يحوّل ← `rejected` مع `reject_reason`، والزبون بيشوفها «انرفض».

## كيف المحاكي بيقلّد هالشي هلأ (للعلم بس)
- بيشيل الحقلين من الـ PUT قبل ما يبعته إلكم، وبيخزنهم بـ `tools/dev-mock/.pager-state.json`، وبيرجعهم بالـ GET.
- بيزيد الحقلين على ردود الجلسة وبيعدّل `can_order`.
- `menu_and_call`: بيرد هو 403 `QR_ORDERING_DISABLED`.
- `anytime` عطاولة فاضية: لما تردوا `QR_TABLE_NOT_OCCUPIED` بيحفظ المسودة عندو (`mock-…`)، بيفرجيها للزبون وللنادل، ولما النادل يحوّلها بيفتح الطلب الحقيقي بتسجيل دخول النادل نفسه: `GET /pos/tables/floor` ← `GET /work-periods?status=open` (أو `/pos/terminals`) ← `POST /pos/orders` ← `POST /pos/orders/:id/lines` ← `POST /pos/orders/:id/actions/send`. إذا فشلت خطوة بيرجع `MOCK_OPEN_TABLE_FAILED` مع `step` والمسودة بتضل.
- حدود المحاكي: مش transaction (إذا فشل سطر بالنص، الطلب بيكون انفتح وبيكمّل من وين وقف بالمحاولة الجاية)؛ أسماء الخيارات ما بتطلع بقائمة النادل؛ بيشتغل بس عبر الـ Gateway (:8080).
