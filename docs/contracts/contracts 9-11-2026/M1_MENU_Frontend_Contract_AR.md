# عقد الفرونت: هوية المينو + إضافات الأصناف والإضافات (M1_MENU) - النسخة v2.1

**التاريخ:** 2026-11-04
**يكمّل:** `MNU Contract v1.1` و`MNU_RCP Contract v2.0`، وينفّذ حرفياً ملفَّي الفرونت `menu-branding.md` و`menu-items-and-branding.md`.
**الحالة:** كله **additive**: ما انحذف ولا انغيّر اسمه أي حقل أو مسار أو كود خطأ موجود. (قسم 7 فيه قائمة بالـadditive والاختلافات الصغيرة.)
**المنيو العام للزبون (القسم 8):** مؤجَّل بقرار، غير مبني.
> ملاحظة: الكود لسا ما اتجرّب على قاعدة بيانات حيّة (انكتب بدون تشغيل)، فسجّلوا أي اختلاف عند أول تجربة.

---

## 1. الصلاحيات (جديدة)

| الكود | المستوى | OWNER | GENERAL_MANAGER |
|---|---|---|---|
| `mnu.branding.view` | tenant (المطعم كله) | نعم | نعم |
| `mnu.branding.configure` | tenant | نعم | نعم |

(الـseed `075_menu_branding_permissions`.) رفع/حذف صورة الطبقة بنفس الصلاحية الموجودة `mnu.modifier.update`. يمكنكم تبديل الصلاحيات المؤقتة (`mnu.item.view` / `mnu.item.update`) بهدول الكودين.

---

## 2. هوية المينو `/api/v1/menu/branding`

كل طلب ناجح بيرجع **200** وبنفس الرد الكامل:

```json
{
  "menu_languages": ["ar", "en"],
  "published": null,
  "draft": {
    "template": "burger", "...": "كل حقول القسم 5 متل ما انبعتت (الألوان بأحرف كبيرة)",
    "version": 3, "status": "draft",
    "logo_url": "/uploads/menu/branding/<uuid>.png", "logo_dark_url": null, "cover_url": null,
    "updated_at": "2026-11-01T09:00:00.000Z", "updated_by_name": "Ahmad Saleh",
    "published_at": null, "published_by_name": null
  }
}
```

`menu_languages` من إعدادات المطعم (نفس مصدر `GET /organization/restaurant`). `version` للمسودة = آخر رقم منشور + 1 (أو 1). الروابط نسبية `/uploads/...` (الفرونت بيضيف الهوست).

| # | Method · Path | الصلاحية | الجسم |
|---|---|---|---|
| 1 | `GET /menu/branding` | `mnu.branding.view` | - |
| 2 | `PUT /menu/branding/draft` | `mnu.branding.configure` | JSON القسم 5 كامل (الحد 1 ميجابايت) |
| 3 | `POST /menu/branding/draft/logo?variant=light\|dark` | configure | multipart، الحقل `file` |
| 4 | `DELETE /menu/branding/draft/logo?variant=light\|dark` | configure | - |
| 5 | `POST /menu/branding/draft/cover` | configure | multipart، الحقل `file` |
| 6 | `DELETE /menu/branding/draft/cover` | configure | - |
| 7 | `POST /menu/branding/publish` | configure | - |
| 8 | `POST /menu/branding/draft/discard` | configure | - |

### الدورة والسلوك
- مطعم جديد: `published:null, draft:null`. `PUT draft` بيستبدل المسودة كاملة (آخر طلب بيربح) وبينشئها إذا ما في.
- أول `PUT` بعد النشر بينسخ روابط الصور (logo / logo_dark / cover) من المنشور. المنشور ما بيتغيّر.
- `publish`: المسودة بتصير منشورة و`draft:null`؛ بيرفع نسخة المينو (`menu_version` وحدث `menu.changed` بدون فرع) فتتحدّث شاشات الـQR/POS. `discard`: بيحذف المسودة والمنشور متل ما هو.
- **ملفات الصور:** صورة النسخة المنشورة **ما بتنحذف** من التخزين وقت حذفها أو استبدالها بالمسودة؛ بتنحذف فقط الصور اللي ما بتستعملها أي نسخة.
- رفع/حذف صورة وما في مسودة: إذا في منشور بينسخ لمسودة جديدة وبينفّذ، وإذا ما في منشور ولا مسودة: `409 BRANDING_NO_DRAFT` (حتى للـDELETE). حذف صورة غير موجودة داخل مسودة موجودة مش خطأ (200).
- `variant` إلزامي (`light` أو `dark`)، غير هيك `400`.
- **الصور:** PNG / JPEG / WebP بفحص بايتات الملف (مش الامتداد ولا الـContent-Type)، لحد 5 ميجابايت.
- `Idempotency-Key` على الـDELETE مسموح بالـCORS (كان مسموحاً أصلاً مع DELETE).

### التحقق (جسم PUT)
- الحقول الإلزامية: `template, color_count, colors, fonts, digital, print, contact, texts, images` (غيابها `400`). `look` و`brand_mark` و`logo_placement` و`logo_scale` اختيارية. كل مفتاح غير معروف (بأي مستوى) = `400 property X should not exist`.
- `colors`: `#RRGGBB` ويتخزن بأحرف كبيرة. الأدوار الإلزامية حسب `color_count` (2: primary,background / 3: +accent / 4: +text / 5: +surface). دور غير إلزامي ممكن `null`.
- `fonts.digital|print`: الستة (`brand, section, item, price, body, accent`) إلزامية من القائمة، و`unified` bool.
- `contact.phone|whatsapp`: `null` أو `^\+\d{7,15}$`؛ `email`؛ `website` و`social.*`: `null` أو `https://...` (نص فاضي `""` = غير صالح، ابعتوا `null`). `address`/`texts.*` لغات `menu_languages` فقط.
- `builders`: مفتاح النوع من القائمة الـ18 (غير هيك 400)، `offered` قائمة نصوص (ما بنفحص مفاتيح المكوّنات)، `prices` نصوص `"0.5000"`، `limits` `{min,max}` أعداد صحيحة `0 <= min <= max`.

### الأخطاء
`{ "statusCode": 422, "code": "...", "message": "...", "field": "..." }`

| الحالة | الكود | حقول إضافية |
|---|---|---|
| 422 | `INVALID_TEMPLATE` | `field` (`template`) |
| 422 | `INVALID_COLOR` | `field` مثل `colors.primary` (وأيضاً دور إلزامي ناقص) |
| 422 | `INVALID_FONT` | `field` مثل `fonts.digital.brand` |
| 422 | `INVALID_PHONE` / `INVALID_EMAIL` / `INVALID_URL` | `field` مثل `contact.phone`, `contact.social.instagram` |
| 422 | `LANGUAGE_NOT_ENABLED` | `field`, `language`, `menu_languages` |
| 422 | `TEXT_TOO_LONG` | `field` (مثل `texts.name`)، `language`, `max_length` (name 60 / tagline 120 / footer 300 / address 300) |
| 422 | `IMAGE_TOO_LARGE` | `max_bytes` |
| 422 | `IMAGE_TYPE_NOT_ALLOWED` | - |
| 422 | `IMAGE_REQUIRED` | لم يُرسَل حقل `file` |
| 409 | `BRANDING_NO_DRAFT` | publish/discard بدون مسودة، أو رفع/حذف بدون مسودة ولا منشور |
| 400 | الشكل العادي `{statusCode,message:[...],error:"Bad Request",field}` | قيمة خارج القوائم بباقي الحقول (مثل `digital.entrance`)، `variant` غلط، مفتاح غير معروف |
| 403 | بدون صلاحية | |

---

## 3. إضافات الأصناف والكومبو

### 3.1 `channels` (قنوات البيع)
- على الصنف والكومبو: `POST` و`PATCH /menu/items` و`/menu/combos`، وبكل الردود (قائمة، تفاصيل). الافتراضي الست كلهم (الأصناف القديمة كمان: `channels` = الست).
- القيم: `dine_in, takeaway, delivery, drive_thru, kiosk, qr_order`. بترجع مرتبة بالترتيب هاد ومن غير تكرار.
- فاضية أو `null` => `422 CHANNELS_REQUIRED`؛ قيمة مش من القائمة => `422 INVALID_CHANNEL` (ملاحظة: فحص الـchannel بالمسار القديم مثل `/effective-price?channel=x` لسا `400 INVALID_CHANNEL` كما كان)؛ مش مصفوفة => `400`.
- **منيو الفرع:** الصنف/الكومبو اللي قناته مش بالقائمة **ما بيطلع** بمنيو هالقناة (مش `available:false`). كومبو فيه خانة إلزامية صنفها مستثنى من القناة بيصير `slot_unavailable`.
- `GET /menu/items/:id/effective-price?channel=` لقناة مش مفعّلة للصنف: `422 CHANNEL_NOT_ENABLED` بنفس شكل الفرع `{code,message,channel,sales_channels}` (قنوات الصنف). (الكومبو ما إله effective-price.)

### 3.2 `badge_labels` (الشارة بكل لغة)
- على الصنف والكومبو، بالقائمة والتفاصيل ومنيو الفرع: `{ "ar": "...", "en": "..." }`.
- نفس قواعد `names`: لغات `menu_languages` بس (غيرها `422 LANGUAGE_NOT_ENABLED`)، بالتعديل ابعتوا اللغة اللي تغيّرت بس، `null` أو `""` بيمسح، الحد 40 حرف => `422 TEXT_TOO_LONG { field:"badge_labels", language, max_length:40 }`.
- `badge_label` القديم بيضل = اللغة الأولى (وما زال مقبول بالإدخال: بيكتب اللغة الأولى). الصنف القديم اللي إله شارة: `badge_labels = { <اللغة الأولى>: <الشارة القديمة> }`.

### 3.3 منيو الفرع `GET /menu/branch-menu`
كل `categories[].items[]` فيه: `is_featured`, `badge_label`, `badge_labels`, `sort_order`, `builder` (الثلاثة الأولى `is_featured/badge_label/sort_order` كانوا موجودين أصلاً بالكود، ضفنا `badge_labels` و`builder`). كل `combos[]` فيه `badge_labels`.

### 3.4 `builder` (ابنِ طلبك)
- على الصنف: `POST/PATCH /menu/items { "builder": "burger" }`، وبالتفاصيل والقائمة ومنيو الفرع. `null` = صنف عادي (الافتراضي، والأصناف القديمة).
- القيم: `burger, pizza, sandwich, bowl, drink, dessert, wrap, hotdog, pasta, manakish, crepe, waffle, pancake, fries, omelette, tacos, smoothie, coffee`. غيرها `400`.

### 3.5 طبقة الخيار
- على خيار الإضافة: `layer_art` (نص حتى 40 أو `null`، **ما في فحص للقيمة**)، `layer_count` (عدد صحيح 1 إلى 5 أو `null`، غيره `400`)، `layer_image_url` (قراءة فقط: `/uploads/menu/modifier-layers/...` أو `null`).
- بالإدخال والتعديل: `POST /menu/modifier-groups` (داخل `options[]`)، `POST /menu/modifier-groups/:id/options`، `PATCH /menu/modifier-options/:id`. `null` بيمسح.
  - إذا الفرونت رجّع `layer_image_url` بالجسم بنقبله ونتجاهله (ما بيسبب 400)؛ تغييره فقط عبر الرفع/الحذف تحت.
- **الرفع:** `POST /menu/modifier-options/:id/layer-image` (multipart، `file`، png أو webp، حتى 2 ميجابايت) و`DELETE` بنفس المسار. الرد 200 = **المجموعة كاملة** (`ModifierGroupView`). الصلاحية `mnu.modifier.update`. أخطاء: `IMAGE_TYPE_NOT_ALLOWED`, `IMAGE_TOO_LARGE {max_bytes}`, `IMAGE_REQUIRED`, `MODIFIER_OPTION_NOT_FOUND` (404). حذف صورة غير موجودة = 200.
- موجودة بكل مكان فيه الخيار: `GET /menu/modifier-groups`، تفاصيل الصنف (`modifier_groups[].options[]`)، منيو الفرع (بما فيها خانات الكومبو)، وردود إضافة/تعديل الخيار.

---

## 4. أجوبة أسئلة القسم 7 (من سلوك الكود الفعلي)

1. **`reason` بـ`POST /menu/items/:id/86`:** **اختياري.** `SuspendItemDto.reason` اختياري حتى 200 حرف، والفاضي بيتخزن `null`. (إجباريته قرار واجهة بس، مش من الباك.)
2. **حقل زايد مش بالعقد:** بيرجع **`400`** مش بيتجاهله: الـValidationPipe العام `whitelist + forbidNonWhitelisted` بيرد `{statusCode:400, message:["property channels should not exist"], error:"Bad Request"}` وبيفشل الحفظ كله. (بعد هالتسليم `channels/badge_labels/builder/layer_*` مقبولين، فاقدروا تبعتوهم.) نفس الشي لـPUT الهوية.
3. **ترتيب صور الصنف:** `PATCH /menu/items/:id/images/:imageId { sort_order }` بيغيّر `sort_order` **لهاي الصورة فقط**، **ما بيرتّب الباقي**. القائمة بتنرتب `is_primary` أولاً ثم `sort_order` ثم `created_at` (تعادل الأرقام بينحسم بتاريخ الرفع). لإعادة ترتيب كامل لازم تبعتوا `sort_order` لكل صورة تغيّر رقمها (طلب لكل صورة). الرد: قائمة الصور كاملة بالترتيب الجديد. الصورة الجديدة بتاخد `sort_order` = عدد الصور الحالي.
4. **انتهاء `expires_at` لإطفاء الخيار:** **لا**، ما بيوصل `menu.changed`. الانتهاء بيتحسب وقت القراءة بس (`expires_at > now()` بمنيو الفرع وقائمة الإطفاءات)، ما في job ولا بيرتفع `menu_version`. فشاشة مفتوحة حاملة منيو قديم ما رح تعرف. الحل بالفرونت: يعيد جلب `GET /menu/branch-menu` عند `expires_at` (هو معروف عنده) أو بالـfocus/دوري. (نفس الشي لـ`auto_reset_at` بالـ86 لأنه بيُنهى وقت القراءة.) إذا بدكم حدث تلقائي عند الانتهاء بنضيف job صغير، قولوا.

---

## 5. ملاحظات تقنية

- `PUT /menu/branding/draft`: حد جسم JSON صار **1 ميجابايت لكل التطبيق** (كان 100 كيلوبايت الافتراضي). أكبر من هيك `413`.
- ترقية الـDB: migration `20261104160000_menu_branding_items` (جدول `mnu_branding` + أعمدة `channels, badge_labels` بالأصناف والكومبو، `builder` بالأصناف، `layer_*` بالخيارات)، وseed `075`.
- ملفات الهوية: `/uploads/menu/branding/`، صور الطبقات `/uploads/menu/modifier-layers/` (نفس آلية رفع صور الأصناف، بدون توكن للقراءة).

## 6. المؤجَّل / غير مبني

- المنيو العام للزبون `GET /public/menu/:branch_code` (القسم 8): غير مبني (التخزين جاهز: نسخة منشورة واحدة بقراءة مفهرسة).
- حدث `menu.changed` عند انتهاء `expires_at` (سؤال 4).
- `effective-price` للكومبو (غير موجود أصلاً).

## 7. additive أو تغيير

| البند | النوع |
|---|---|
| 8 مسارات `/menu/branding/*` + مسارا `layer-image` | جديد |
| `channels`, `badge_labels` (صنف/كومبو)، `builder` (صنف)، `layer_art/layer_count/layer_image_url` (خيار) بالطلبات والردود | additive |
| `badge_labels` و`builder` بمنيو الفرع | additive |
| منيو الفرع بيستثني الأصناف/الكومبو حسب قناتها | تغيير سلوك مقصود (الأصناف الموجودة كلها بالست قنوات فما بيتأثر شي إلا لما يتغيّر `channels`) |
| `effective-price` فيه `422 CHANNEL_NOT_ENABLED` للصنف | additive (كود موجود أصلاً للفرع) |
| حد JSON 1MB عالمي | تغيير تقني، بدون أثر على العقود |

### اختلافات صغيرة عن نص طلبكم (للعلم)
1. `INVALID_CHANNEL` بجسم الصنف `422` (حسب طلبكم)، بينما فحص الـchannel بمسارات الأسعار القديمة بقي `400`.
2. `PUT draft` بدون أي نسخة بيُنشئ المسودة (كما بمخطط الدورة)؛ الـ409 `BRANDING_NO_DRAFT` للرفع/الحذف بدون مسودة ولا منشور.
3. مفاتيح غير معروفة بجسم الهوية = `400`، وغياب الأقسام الإلزامية = `400`، ونص فاضي بحقول التواصل غير صالح (استعملوا `null`).
4. `layer_image_url` مقبول بالجسم ومتجاهَل.
