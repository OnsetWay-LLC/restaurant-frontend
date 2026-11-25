# طلب للباك: طابعة الكشك وتصميم الورقة لكل طابعة — إيصال واحد بيطلع لحاله بعد الدفع (2026-11-23)

**الهدف:** الكشك إلو طابعة إيصالات خاصة فيه. أول ما الطلب ينقبض (البطاقة وافقت، أو انطبعت تذكرة «ادفع عند الكاشير») بيطلع **إيصال واحد بس** لحاله، **بدون** نافذة الطباعة تبع المتصفح قدّام الزبون. الإيصال فيه رقم الطلب، QR التتبّع، الأصناف، المجموع، وقسم الدفع (نوع البطاقة + آخر 4 أرقام، رمز الموافقة، المرجع). جهاز البطاقة **ما** بيطبع إشي للزبون. والمالك بيختار لكل طابعة شو بيطلع على ورقتها (معالج «إعداد الطابعة» بالتطبيق الإداري).

**النطاق:** إيصال الكشك أولًا (الطلب كامل هون). وبنفس الكائن: تذكرة المطبخ (§8) وإيصال الكاشير (§9) وتقرير وملصق (التصميم بس، الطباعة من السيرفر لاحقًا).

**الواجهة جاهزة ومبنية:** المعالج بالتطبيق الإداري (الإعدادات ← الطابعات)، والكشك بالوضعين (السيرفر بيطبع / الكشك بيطبع)، والنموذج المشترك `packages/ui/src/composites/print-layout/print-layout.ts`. وكلها شغّالة هلأ بالتطوير عبر وضع تجريبي بالـGateway (§11).

## 1) ليش
- **هلأ:** الكشك بيطبع من المتصفح (`window.print()`). على كشك حقيقي لازم Chrome يشتغل بـ`--kiosk --kiosk-printing` وإلا بتطلع نافذة الطباعة قدّام الزبون، والطابعة لازم تكون موصولة على نفس جهاز الكشك. إذا الورق خلص أو الطابعة مطفية الكشك ما بيعرف، والزبون بيضل يستنى ورقة ما رح تطلع.
- **عقد K1:** في `/kds/printers` و`/kds/print-jobs` (طابور وإعادة محاولة وتحويل للاحتياطي) بس للمطبخ، والسائق الحقيقي للطابعة «مؤجّل» (`provider_key` دايمًا `mock`).
- **المطلوب:** السيرفر هو اللي بيطبع على طابعة الكشك (طابعة شبكة)، ويخبّر الكشك شو صار بالطباعة عشان يقول للزبون «خذ إيصالك» أو «تعذّرت الطباعة»، وكل طابعة إلها تصميم ورقة بيختاره المالك.

## 2) غرض جديد للطابعة: `kiosk_receipts`
`purpose` بـ`GET/POST/PATCH /kds/printers` بيصير واحد من:

| `purpose` | الورقة (`document`) | مين بيستعملها |
|---|---|---|
| `kiosk_receipts` **(جديد)** | `kiosk_receipt` | أجهزة الكشك (§4 التعيينات) |
| `customer_receipts` | `customer_receipt` | أجهزة الكاشير |
| `kitchen_tickets` | `kitchen_ticket` | محطات المطبخ (`/kds/stations/:id/settings → printer_id`) |
| `reports` | `report` | أي شاشة |
| `labels` | `label` | أي شاشة |

- الطابعة إلها غرض واحد. `is_default_for_purpose` بيضل متل ما هو (لكل فرع وغرض).
- **حقل جديد بالقراءة:** `layout_configured: boolean` على كل صف (هل في تصميم محفوظ للطابعة).
- `connection_type: network` لطابعة الكشك يعني السيرفر بيطبع (§6). `usb | bluetooth | system` يعني الطابعة موصولة على جهاز الكشك والكشك بيطبع من المتصفح (بس بالتصميم المحفوظ).

## 3) كائن التصميم (`layout`)
نفس الكائن لكل الأوراق، والفرونت بيبعته كامل دايمًا:

```json
{
  "version": 1,
  "document": "kiosk_receipt",
  "paper": "80mm",
  "auto_cut": true,
  "copies": 1,
  "order_number_size": "large",
  "language": "guest",
  "elements": {
    "logo": true,
    "restaurant_name": true,
    "branch_name": true,
    "address_phone": false,
    "tax_number": false,
    "order_number": true,
    "order_type": true,
    "customer_name": true,
    "date_time": true,
    "items": true,
    "modifiers": true,
    "unit_prices": false,
    "item_notes": true,
    "subtotal": false,
    "tax": true,
    "total": true,
    "payment_method": true,
    "card_details": true,
    "auth_code": true,
    "txn_ref": false,
    "tracking_qr": true,
    "einvoice_qr": true,
    "thanks_text": true,
    "footer_note": true
  },
  "texts": {
    "thanks": { "ar": "شكرًا لزيارتك، بالهنا والشفا!", "en": "Thank you, enjoy your meal!" },
    "note": { "ar": "الواي فاي: Halawin-Guest", "en": "Wi-Fi: Halawin-Guest" }
  }
}
```

- `version`: دايمًا `1` هلأ.
- `document`: لازم يطابق غرض الطابعة (الجدول بـ§2).
- `paper`: من الأوراق المسموحة للورقة (الجدول تحت). `80mm` بيطبع 72 مم فعليًا (576 نقطة على 203dpi)، و`58mm` بيطبع 48 مم (384 نقطة).
- `auto_cut`: قصّ الورق بالآخر (بس للأوراق اللي بتدعمه، غير هيك `false`).
- `copies`: 1–5.
- `order_number_size`: `large | normal` (بس للأوراق اللي إلها رقم كبير، غير هيك `large` وما إلو أثر).
- `language`: `"guest"` = لغة الزبون (اللغة اللي استعملها عالكشك، أو لغة الطلب)، أو كود لغة ثابت (`ar`، `en`، …).
- `elements`: مفتاح ← `true/false`. **المقفول** دايمًا `true` (السيرفر بيصلّحه لحاله، مش خطأ). المفاتيح الغريبة بتنشال.
- `texts`: `thanks` و/أو `note` حسب الورقة، لكل لغة نص حتى **120 حرف**. نص لغة الإيصال، وإذا مش موجود أول نص معبّى.

### مفاتيح كل ورقة
«مقفول» = ما بينطفى. «مقفول مع الفوترة» = `einvoice_qr` ما بينطفى طول ما الفرع بيصدر فواتير إلكترونية. «تنبيه» = مسموح يطفيه بس المعالج بيحذّر (بلا QR التتبّع ما في بيجر للزبون). القيمة بين قوسين = الافتراضي إذا مش `true`.

| الورقة | الأوراق | المجموعات والمفاتيح | رقم كبير | نصوص |
|---|---|---|---|---|
| `kiosk_receipt` | `80mm` (موصى)، `58mm` | **header:** `logo`، `restaurant_name`، `branch_name`، `address_phone` (false)، `tax_number` (false) · **order:** `order_number` **مقفول**، `order_type`، `customer_name`، `date_time` · **items:** `items`، `modifiers`، `unit_prices` (false)، `item_notes` · **totals:** `subtotal` (false)، `tax`، `total` **مقفول** · **payment:** `payment_method`، `card_details`، `auth_code`، `txn_ref` (false) · **codes:** `tracking_qr` تنبيه، `einvoice_qr` مقفول مع الفوترة · **footer:** `thanks_text`، `footer_note` (false) | نعم | `thanks`، `note` |
| `customer_receipt` | `80mm` (موصى)، `58mm`، `a4`، `a5` | **header:** نفس الكشك · **order:** `invoice_number` **مقفول**، `order_number`، `order_type`، `table`، `customer_name`، `cashier` (false)، `date_time` · **items:** نفس الكشك · **totals:** `subtotal`، `discount`، `service_charge`، `tax`، `total` **مقفول** · **payment:** `payment_method`، `card_details`، `change_due` · **codes:** `tracking_qr` تنبيه، `rating_qr` (false)، `einvoice_qr` مقفول مع الفوترة · **footer:** `thanks_text`، `footer_note` (false) | لا | `thanks`، `note` |
| `kitchen_ticket` | `80mm` (موصى)، `58mm` | **header:** `station_name`، `printed_at` · **order:** `order_number` **مقفول**، `order_type`، `table`، `guests` (false)، `server_name`، `customer_name` (false)، `order_note` · **items:** `items` **مقفول**، `modifiers`، `item_notes`، `course`، `seat` (false) | نعم | — |
| `report` | `a4` (موصى)، `a5`، `80mm` | **header:** `logo`، `restaurant_name`، `branch_name`، `printed_by`، `printed_at` · **footer:** `page_numbers`، `footer_note` (false) — بلا قصّ | لا | `note` |
| `label` | `58mm` (موصى)، `80mm` | **label:** `item_name` **مقفول**، `modifiers`، `order_number`، `customer_name`، `date_time` (false) | لا | — |

عنصر مفعّل بس ما في إلو بيانات (مثلًا `tax_number` والفرع ما إلو رقم ضريبي، `card_details` لطلب كاش) ما بيطلع ولا بيترك سطر فاضي.

## 4) الـendpoints الجديدة
كلها على طابعة موجودة (`404 KDS_PRINTER_NOT_FOUND` غير هيك) وبنفس فرع المستخدم.

| الطريقة | المسار | الصلاحية | البودي ← الرد |
|---|---|---|---|
| GET | `/kds/printers/:id/layout` | `kds.print.view` | ← `{ "layout": { … } }` أو `{ "layout": null }` (ما في تصميم: الطباعة بالشكل الافتراضي) |
| PUT | `/kds/printers/:id/layout` | `kds.printer.manage` | `{ "layout": { … } }` أو `{ "layout": null }` (رجوع للافتراضي) ← `{ "layout": <المحفوظ بعد التصليح> }` |
| GET | `/kds/printers/:id/assignments` | `kds.print.view` | ← `{ "kiosk_scope": "all", "kiosk_device_ids": [], "terminal_ids": [] }` (الافتراضي) |
| PUT | `/kds/printers/:id/assignments` | `kds.printer.manage` | نفس الشكل ← نفس الشكل |
| POST | `/kds/printers/:id/test-receipt` | `kds.printer.manage` | `{ "layout": { … } }` (التصميم اللي بالمعالج، حتى لو مش محفوظ) ← `{ "status": "printed" \| "failed", "job_id": "…", "code"?: "PRINTER_PAPER_OUT" }` |
| POST | `/kds/printers/:id/test` | `kds.printer.manage` | موجود — بس لازم يرجّع خطأ حقيقي إذا الطابعة ما ردّت (تحت) |

**التعيينات:**
- `kiosk_scope: "all"` = كل أكشاك الفرع بتطبع عليها. `"selected"` = بس `kiosk_device_ids` (لازم واحد عالأقل، أجهزة من نوع `kiosk` بنفس الفرع).
- `terminal_ids`: أجهزة الكاشير (لـ`customer_receipts`، §9). لطابعة مطبخ التعيين من المحطة متل هلأ.
- إذا كشك متعيّن على طابعتين `kiosk_receipts`: الأولوية لـ`selected`، بعدين `is_default_for_purpose`، بعدين الأحدث.

**الإيصال التجريبي:** بيطبع إيصال بأرقام وهمية (رقم `TEST`، صنفين، فيزا •••• 4242) بالتصميم المبعوث، على نفس الطابور (§6) بس **بيستنى النتيجة** (حتى ~5 ثواني) وبيرجّعها.

**أخطاء التحقق (422):**
- `PRINT_LAYOUT_INVALID` + `details` بالحقل: `document` ما بيطابق غرض الطابعة، `paper` مش مسموح للورقة، `copies` برّا 1–5، نص أطول من 120، `language` مش لغة مدعومة، `version` غلط.
- `PRINTER_ASSIGNMENT_INVALID`: `kiosk_scope` غلط، `selected` بدون أجهزة، جهاز مش كشك أو من فرع تاني، `terminal_ids` مش أجهزة كاشير.
- `PRINTER_UNREACHABLE`: الطابعة ما ردّت (اتصال TCP فشل/مهلة 5 ثواني).
- `PRINTER_PAPER_OUT`: الطابعة ردّت إنه الورق خلص (أو الغطا مفتوح).
- (موجودين) `KDS_PRINTER_PROVIDER_UNKNOWN`، `KDS_PRINTER_INVALID`.

## 5) `receipt` برد `GET /public/kiosk/setup`
حقل جديد. السيرفر بيحدّده **لكل جهاز كشك** من التعيينات (§4):

```json
{
  "receipt": {
    "mode": "server",
    "printer_name": "طابعة الكشك 1",
    "paper": "80mm",
    "layout": { "…": "كائن §3 كامل بعد التصليح" },
    "address": "عمّان، عبدون، شارع القاهرة",
    "phone": "+962 6 555 0101",
    "tax_number": "1234567"
  }
}
```

- `mode`: `"server"` إذا الطابعة `connection_type: network` (السيرفر بيطبع، §6) — الكشك **ما** بيفتح نافذة الطباعة أبدًا وبيعرض حالة الطباعة. `"device"` لأي نوع تاني — الكشك بيطبع من المتصفح بنفس التصميم.
- `layout`: التصميم المحفوظ، أو الافتراضي إذا `layout: null`.
- `address` / `phone` / `tax_number` (اختياريين): لعناصر `address_phone` و`tax_number`.
- `receipt: null` (ما في طابعة كشك متعيّنة) = الكشك بيطبع إيصاله الافتراضي من المتصفح متل هلأ.

## 6) مهمة الطباعة عند الدفع
**إمتى بتنعمل (مرة وحدة لكل طلب ونوع، `idempotent`):**
1. **`receipt`:** طلب كشك بالبطاقة صار `confirmed` (الجهاز وافق: المزود أو `card-result: approved`). الإيصال مكتوب عليه «مدفوع بالبطاقة» مع قسم الدفع (§7).
2. **`ticket`:** طلب كشك `payment: "counter"` انعمل (`awaiting_payment`)، أو `retry-payment { payment: "counter" }`. الورقة مكتوب عليها «ادفع عند الكاشير»، عليها الرقم والـQR.
3. طلب `counter` لما الكاشير يقبضه ← **ما في** ورقة تانية عالكشك (الزبون عند الكاشير، والكاشير بيطبع فاتورته).
4. بس لـ`mode: "server"`. بوضع `device` الكشك بيطبع لحاله.

**الطابور:** نفس طابور `/kds/print-jobs` (الحالات `queued | printed | failed | rerouted`) مع حقول جديدة: `document` (`kiosk_receipt`)، `kind` (`receipt | ticket | test_receipt`)، `kiosk_order_id`، `order_id`. الموظف بيشوفهم وبيعيد طباعتهم من نفس `GET /kds/print-jobs` و`POST /kds/print-jobs/:id/reprint`.

**السائق الحقيقي (مطلوب، هلأ `provider_key: mock`):** مزود جديد مثلًا `provider_key: "escpos_tcp"`:
- اتصال TCP خام على `address` (مثلًا `192.168.1.50:9100`، المنفذ الافتراضي 9100)، مهلة اتصال 5 ثواني.
- **العربي والصيني:** أغلب طابعات ESC/POS ما بتشبك الحروف العربية صح بالـcode pages. الرجاء ترسموا الإيصال كصورة (raster، `GS v 0`) بعرض 576 نقطة لـ80مم و384 لـ58مم، مع الشعار بالأبيض والأسود. الـQR يا native (`GS ( k`) يا جوّا الصورة.
- قصّ الورق بالآخر (`GS V 66 0`) إذا `auto_cut`، وعدد النسخ `copies`.
- قبل الطباعة اسألوا الحالة (`DLE EOT 4`): ورق خالص ← `failed` بـ`PRINTER_PAPER_OUT`، ما في رد ← `PRINTER_UNREACHABLE`.
- `mock` يضل للتجارب (بيعلّم `printed` لحاله).

**إعادة المحاولة:** 3 محاولات (بعد ~2 ثانية، 5، 10). إذا فشلت كلها ← `failed`. **ما في** تحويل لطابعة احتياطية لإيصال الكشك (الزبون واقف قدّام هالطابعة بالذات). بعد دقيقتين من الدفع ما في محاولات تلقائية (الزبون مشي)؛ الموظف بيقدر يعيد الطباعة.

**`receipt_print` بردود طلب الكشك** (`POST /public/kiosk/orders`، `GET /public/kiosk/orders/:id`، `cancel`، `retry-payment`) — بس إذا في مهمة للحالة الحالية:

```json
{
  "id": "…",
  "order_no": "18",
  "status": "confirmed",
  "payment": "card",
  "receipt_print": { "status": "queued", "printer_name": "طابعة الكشك 1", "error_code": null },
  "card_brand": "visa",
  "card_last4": "4242",
  "auth_code": "731905",
  "txn_ref": "TXN-5F2A91C0"
}
```

- `status`: `queued` (بالطابور أو عم يطبع) ← `printed` ← أو `failed` (`error_code`: `PRINTER_PAPER_OUT` / `PRINTER_UNREACHABLE`). `rerouted` ما بيصير هون.
- الكشك بيسأل كل 1.5 ثانية لحد 30 ثانية طول ما الحالة `queued` (حتى لو الطلب `confirmed`)، فالرد لازم يكون خفيف وسريع.
- على الشاشة: `queued` ← «جارٍ طباعة إيصالك…»، `printed` ← «خذ إيصالك من الطابعة»، `failed` (أو لسا `queued` بعد 30 ثانية) ← «تعذّرت طباعة الإيصال. صوّر الرمز أو اطلبه من الكاشير». العدّ للرجوع لشاشة البداية بيبلّش بس بعد `printed` / `failed`.
- اختياري ومنيح: `subtotal` و`tax_total` (نصوص بنفس شكل `total`) لعناصر `subtotal` و`tax`.

## 7) بيانات البطاقة من `card-result`
`POST /pos/kiosk/orders/:id/card-result` (Q1) بيقبل هلأ `txn_ref` و`auth_code`. ضيفوا:

```json
{ "result": "approved", "txn_ref": "TXN-5F2A91C0", "auth_code": "731905", "card_brand": "visa", "card_last4": "4242" }
```

- `card_brand`: `visa | mastercard | amex | mada | other` (أحرف صغيرة). `card_last4`: 4 أرقام بالزبط. **أبدًا** رقم البطاقة كامل.
- نفس الحقول من المزود الحقيقي (أو `connector`) لما يوصل.
- بتنحفظ على الدفعة، وبترجع بردود طلب الكشك (§6) لنفس جهاز الكشك بس، وبتنطبع بقسم `payment` (`card_details` = `VISA •••• 4242`، `auth_code`، `txn_ref`). وإيصال الكاشير بيستعملها لـ`card_details` كمان.

## 8) تذكرة المطبخ بتتبع تصميمها
مهام الطباعة اللي بتنعمل لحالها لمحطة إلها طابعة (K1) لازم ترسم الورقة حسب تصميم طابعة المحطة (`kitchen_ticket`): العناصر، `paper`، `order_number_size`، `copies`، `auto_cut`. بلا تصميم ← الشكل الحالي. والتحويل للاحتياطية بيطبع بتصميم الاحتياطية.

## 9) إيصال الكاشير: التصميم لكل طابعة مقابل `/receipts/settings`
**الاقتراح:** تصميم الطابعة (`customer_receipt`) **بيغلب** للطباعة على هالطابعة. `/receipts/settings` (X5) بيضل **الافتراضي**: لما الطابعة ما إلها تصميم (`layout_configured: false`)، السيرفر بيبني تصميمها منه:

| `/receipts/settings` | التصميم |
|---|---|
| `default_paper` (`72mm` ← `80mm`) | `paper` |
| `show_qr` | `tracking_qr` |
| `show_cashier` | `cashier` |
| `show_printed_at` | `date_time` |
| `show_tax_number` | `tax_number` |
| `show_branch_name` | `branch_name` |
| `thanks_text_ar` / `thanks_text_en` | `texts.thanks.ar` / `texts.thanks.en` |
| `footer_note` | `texts.note` + `footer_note: true` |

والكاشير بيعرف تصميمه من الطابعة المتعيّنة إلو (`terminal_ids`): المطلوب `receipt_layout` (نفس `receipt` بـ§5) برد جهاز الكاشير/الجلسة. الفرونت بيوصله بمرحلة لاحقة.

## 10) إظهار «إضافة طابعة» بشاشة المطبخ والكاشير
المالك بيقرّر لكل فرع إذا شاشة المطبخ (KDS) والكاشير (POS) بيقدروا يضيفوا طابعة من عندهم:

| الطريقة | المسار | الصلاحية | البودي ← الرد |
|---|---|---|---|
| GET | `/kds/printers/device-settings?branch_id=` | `kds.print.view` | ← `{ "allow_add_from_kds": true, "allow_add_from_pos": true }` (الافتراضي الاتنين `true`) |
| PUT | `/kds/printers/device-settings` | `kds.printer.manage` | `{ "branch_id": "…", "allow_add_from_kds": false, "allow_add_from_pos": true }` ← نفس شكل الـGET |

- **انتبهوا للمسار:** `device-settings` كلمة ثابتة، لازم تنطابق **قبل** `/kds/printers/:id` (مش id طابعة).
- بالـPUT الحقل اللي مش مبعوث بيضل على قيمته. خطأ التحقق: `422 PRINTER_DEVICE_SETTINGS_INVALID` (`branch_id` ناقص أو فرع مش إلك، قيمة مش `true/false`).
- `false` ← زر «إضافة طابعة» بيختفي من شاشة المطبخ / الكاشير. منيح لو السيرفر كمان بيرفض `POST /kds/printers` من جهاز KDS / POS إذا ممنوع (`403 PRINTER_ADD_NOT_ALLOWED`)، والإدارة دايمًا مسموحلها.
- زر «إضافة طابعة» بالـKDS والـPOS بيفتح **نفس معالج الإعداد** تبع الإدارة، بس الغرض محطوط سلفًا (`kitchen_tickets` من المطبخ، `customer_receipts` من الكاشير) والمحطة / جهاز الكاشير الحالي مختار سلفًا بالتعيين. يعني نفس الـendpoints (§4) بدون إشي جديد.

## 11) سيناريوهات القبول
**أ) السيرفر بيطبع — تمام**
1. المالك بيعمل طابعة «طابعة الكشك 1»: غرض `kiosk_receipts`، شبكة `192.168.1.50:9100`، 80مم، تصميم افتراضي، التعيين «كل الأكشاك» ← `GET /kds/printers` فيها `purpose: kiosk_receipts` و`layout_configured: true`.
2. «إيصال تجريبي» ← `{ status: "printed" }` والورقة بتطلع.
3. عالكشك `GET /public/kiosk/setup` ← `receipt.mode: "server"`.
4. طلب بالبطاقة، الجهاز بيوافق ← الرد `confirmed` + `receipt_print.status: "queued"` + `card_brand/card_last4/auth_code/txn_ref`. الكشك بيعرض الرقم والـQR و«جارٍ طباعة إيصالك…»، **بدون** نافذة طباعة.
5. خلال ثانيتين ← `printed`، الكشك: «خذ إيصالك من الطابعة» وبعدها العدّ. الورقة فيها `VISA •••• 4242` ورمز الموافقة.
6. طلب «ادفع عند الكاشير» ← ورقة `ticket` بتطلع لحالها مكتوب عليها «ادفع عند الكاشير». لما الكاشير يقبض ما بتطلع ورقة تانية عالكشك.

**ب) الورق خلص**
1. الطابعة بلا ورق، طلب بالبطاقة ← `queued` ← بعد المحاولات `failed` + `error_code: PRINTER_PAPER_OUT`.
2. الكشك: «تعذّرت طباعة الإيصال. صوّر الرمز أو اطلبه من الكاشير» والـQR ظاهر، وبعدها العدّ.
3. «اختبار» من الإعدادات ← `422 PRINTER_PAPER_OUT`.
4. الموظف بيحط ورق وبيعمل «إعادة طباعة» من `/kds/print-jobs` ← `printed`.

**ج) الكشك بيطبع (طابعة USB)**
1. طابعة `kiosk_receipts` بـ`connection_type: usb` ← `receipt.mode: "device"`.
2. بعد الدفع الكشك بيطبع من المتصفح بالتصميم، وما في `receipt_print` بالردود.

**د) ورق 58 مم**
1. التصميم `paper: "58mm"`، `order_number_size: "normal"` ← الإيصال (من السيرفر أو الكشك) بعرض 48 مم، الرقم أصغر، والـQR بيضل مقروء (40 مم عالأقل).

**هـ) بلا شعار**
1. `elements.logo: false` ← ما في شعار، وما في فراغ مكانه. اسم المطعم بيطلع إذا `restaurant_name: true`.

**و) بلا QR**
1. `elements.tracking_qr: false` ← المعالج بيحذّر، والإيصال بلا QR التتبّع. الشاشة بتضل تعرض الـQR (الطابعة بس اللي بتتبع التصميم).
2. فرع بيصدر فواتير إلكترونية + `einvoice_qr: false` ← السيرفر بيرجّعه `true` بعد الحفظ.

**ز) إضافة طابعة من الأجهزة**
1. المالك بيطفي «من المطبخ» ← `PUT /kds/printers/device-settings { branch_id, allow_add_from_kds: false }` ← `GET` بيرجّع `allow_add_from_kds: false`، `allow_add_from_pos: true`.
2. شاشة المطبخ ما فيها زر «إضافة طابعة»؛ الكاشير فيه، وبيفتح المعالج على `customer_receipts` وجهازه مختار.

## 12) الوضع التجريبي بالتطوير (للمعلومية)
بالـGateway (`ONSETWAY_DEV_MOCK_PAGER=1`، الملف `tools/dev-mock/kiosk-print-state.mjs`، موصول بـ`table-pager-mock.mjs`):
- **الغرض:** `POST/PATCH /kds/printers` مع `purpose: "kiosk_receipts"` بيتبعتلكم `customer_receipts` (لأنه السيرفر ما بيعرفه)، والـid بينحفظ عندنا، والردود (صف، قائمة، `{items}`، `{data}`) بترجع `kiosk_receipts` مع `layout_configured`.
- **التصميم والتعيينات والإيصال التجريبي:** بيتجاوبوا محليًا (التصميم بينحفظ متل ما إجا). `test` بيروح عندكم، إلا إذا الطابعة الوهمية «مطفية» أو «خلص الورق» ← `422 PRINTER_UNREACHABLE` / `PRINTER_PAPER_OUT` محليًا.
- **`/kds/printers/device-settings`:** بيتجاوب محليًا لكل فرع (الافتراضي الاتنين `true`) وما بيوصلكم أبدًا.
- **إعداد الكشك:** `receipt` من آخر طابعة كشك انحفظت وإلها تصميم (مش لكل جهاز متل المطلوب منكم). `server` إذا شبكة، غير هيك `device`.
- **طلبات الكشك:** بعد محاكي جهاز البطاقة (طلب مستنّي ما بيطلعله إيصال)، بيضيف `receipt_print` (مهمة وحدة لكل طلب ونوع: `queued` ← `printed` بعد ~2 ثانية، أو `failed` إذا الطابعة معطّلة). ولما المحاكي يوافق، `card_brand: visa`، `card_last4: 4242`، `auth_code` من 6 أرقام و`txn_ref` ثابتين للطلب.
- **صفحة `/__mock/print`:** قائمة المهام (الرقم، النوع، الطابعة، الحالة، الوقت)، زر «مطفية / خلص الورق / شغّالة»، و«أعد المحاولة» للمهمة الفاشلة. JSON على `/__mock/print/state`.
لما الحقول توصل منكم، الوضع التجريبي ما بيكتب فوق `receipt` اللي بتبعتوه، ومنطفّيه.

## 13) طابعة USB / بلوتوث: شو هو `device_id`؟ (لقيناها بالتجربة 2026-11-23)
**اللي صار على 8080:**
1. `PATCH /kds/printers/:id` مع `{ connection_type: "usb", device_id: "USB001" }` رجّع `400 VALIDATION_FAILED "device_id must be a UUID"`. يعني الحقل مش اسم الطابعة بويندوز.
2. بعتنا UUID لجهاز مسجّل بنفس الفرع، مرة كشك من `GET /pos/kiosk/devices` ومرة كاشير من `GET /pos/terminals`. الردّين كانوا **`500 Internal Server Error`**.
3. لما رجّعناها طابعة شبكة بدون `device_id`، الحفظ ما فيه مشكلة.

**المطلوب:**
- وضّحوا `device_id` لأي جدول بيأشّر. الفرونت هلأ بيعرض قائمة **بأجهزة الفرع المسجّلة (أكشاك + كاشير)** ويبعت الـ UUID تبع الجهاز اللي الطابعة موصولة فيه. هاد الجهاز هو اللي بيطبع من متصفحه.
- إذا الجدول غير هيك (مثلًا جهاز KDS أو جدول أجهزة تاني)، ابعتولنا الـ endpoint اللي بيرجّع القائمة.
- جهاز مش موجود أو من فرع تاني لازم يرجّع `422 PRINTER_DEVICE_INVALID`، **مش 500**.
- القبول: إنشاء وتعديل طابعة USB أو بلوتوث بـ `device_id` لكشك أو كاشير بالفرع بيرجّع 200/201، والقيمة بترجع بالـ GET.

## 14) QR الفوترة الإلكترونية على فاتورة الكشك (لقيناها بالتجربة 2026-11-24)
**الوضع هلأ:** الفوترة مفعّلة (الأردن، JoFotara، sandbox). فاتورة الكاشير بتطبع QR الفوترة من `invoice.einvoice` (EIN §6–§7)، بس فاتورة الكشك المدفوعة **ما فيها QR**، لأنه رد طلب الكشك ما فيه أي حقل للفوترة. ومعالج الطابعات بيعرض `einvoice_qr` «مقفول مع الفوترة» لفاتورة الكشك.

**المطلوب:** حقل `einvoice` على كل رد لطلب كشك **مدفوع** (`status: "confirmed"`)، بنفس شكل الكاشير بالزبط:
```json
"einvoice": { "enabled": true, "qr_payload": "<نص الـ QR>", "is_placeholder": true }
```
- **وين:** `GET /public/kiosk/orders/:id`، ورد الدفع، و`GET /pos/kiosk/orders`. وكمان ببيانات الطباعة اللي بيطبعها السيرفر بوضع `server` (§6)، لأنه الـ QR لازم ينطبع على نفس الورقة.
- **الفوترة مش مفعّلة لدولة الفرع** ← `{ "enabled": false }` أو بلا الحقل، والكشك ما بيطبع QR.
- **لسا ما وصل رد JoFotara** ← `is_placeholder: true` مع payload مؤقت. الكشك بيطبع الـ QR وتحته «E-INVOICE PENDING - not a valid tax QR» (متل §7 بالكاشير).
- **مقبولة** ← `is_placeholder: false` مع QR الجهة الضريبية. ومقبولة بدون payload ← ما في QR (ممنوع QR مخترع).
- **طلب الكشك بالكاش** (`payment: "counter"`): ما في QR على تذكرة الكشك. الفاتورة الإلكترونية بتنعمل لما الكاشير يقبض، و QR الفوترة بيطلع على إيصال الكاشير.
- **الوقت:** الكشك بيطبع أول ما ينجح الدفع، ما بيستنى. إذا ما كان في رد من JoFotara لسا، ابعتوا placeholder، وبعدين `GET /einvoicing/qr?source_type=kiosk_order&source_id=:id` بيرجّع آخر حالة لأي إعادة طباعة. احكولنا إذا `source_type` غير هيك.

**وكمان فاتورة الكاشير (أهم إشي):** الفوترة مفعّلة من 12/11/2026، بس صفحة «الفواتير الإلكترونية» (`GET /einvoicing/documents`) فاضية: **ولا مستند إلكتروني انعمل لأي بيع**. فـ `GET /pos/orders/:id/invoice` ما فيه `einvoice` صالح، والكاشير ما طبع QR فوترة ولا مرة. المطلوب: كل فاتورة كاشير بعد `enabled_at` لفرع دولته مفعّلة لازم يكون إلها مستند (EIN §4)، و`invoice.einvoice` يطلع على الفاتورة وعلى `POST /pos/invoices/:id/reprints`، و`GET /einvoicing/qr?source_type=pos_invoice&source_id=` يرجّع نفس الشي.

**بالـ mock هلأ (`tools/dev-mock/einvoice-state.mjs`):** بوابة التطوير بتعرف إذا الفوترة مفعّلة من ردود `GET /einvoicing/countries` و`GET/PUT /einvoicing/settings/:code` (المفتاح «إرسال الفواتير إلى الجهة الضريبية»). وطول ما هي مفعّلة بتحط `einvoice` تجريبي على: فاتورة الكاشير، وإعادة الطباعة، و`GET /einvoicing/qr`، وطلب الكشك المدفوع. الـ QR **دايمًا placeholder** (بيبلّش بـ `MOCK-EINVOICE`، وتحته «E-INVOICE PENDING»)، لأنه الـ mock ما بيوصل لـ JoFotara. أي QR حقيقي من السيرفر ما بينلمس. وإذا انطفت الفوترة: `{ "enabled": false }`.

**بالواجهة:** بمعالج الطابعات، `einvoice_qr` بيصير **إجباري** («تظهر دائمًا»، ما بينطفى) طول ما في دولة مفعّلة، وبيرجع اختياري لما تنطفي.

**القبول:**
1. فرع أردني والفوترة مفعّلة: طلب كشك بالبطاقة مدفوع ← الرد فيه `einvoice.enabled: true` مع payload.
2. الفوترة مطفية: الرد بلا `einvoice` أو فيه `enabled: false`.
3. طلب كشك بالكاش قبل القبض: بلا `einvoice`. بعد ما يقبضه الكاشير: الفاتورة بتاعته فيها `einvoice` متل أي فاتورة كاشير.

## برّا النطاق هلأ
- طباعة التقارير والملصقات من السيرفر (التصميم بينحفظ بس).
- زر «اطبع مرة تانية» على الكشك بوضع `server` (مخفي هلأ؛ إذا بدكم: `POST /public/kiosk/orders/:id/reprint-receipt` مرة وحدة لكل طلب).
- الفاتورة الإلكترونية نفسها وإرسالها لـ JoFotara (عقد الفوترة EIN). اللي هون بس إنه الـ QR يوصل لفاتورة الكشك (§14).
