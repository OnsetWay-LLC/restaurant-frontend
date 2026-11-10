# طلب الفرونت للباك: هوية المينو (Menu Branding)

**التاريخ:** 2026-11-01
> **الحالة (2026-11-09):** ✅ تم الرد في **M1 v2.1** (الأقسام 1–7 و9–11). القسم 8 (المينو العام) مؤجَّل. التفاصيل بآخر الملف.

**المطلوب:** بناء الـAPI بهذا الملف بالضبط. الفرونت مبني وجاهز، وبيشتغل هلّق على نسخة محلية، وبمجرد ما تشتغل الـendpoints بيتصل فيها تلقائياً بدون أي تعديل عندنا.
**الأشكال بهذا الملف مأخوذة من كود الفرونت مباشرة** (`packages/menu-renderer/src/branding/branding.types.ts` و`apps/restaurant-web/src/app/features/settings/menu-branding/menu-branding.api.ts`).

---

## 1. شو هي هوية المينو؟

صاحب المطعم بيصمم شكل المينو **مرة وحدة للمطعم كله**: القالب، الألوان، الخطوط، الشعار، الحركات، ومعلومات التواصل. نفس الهوية بتطلع على المينو الرقمي (QR) والمينو المطبوع.

**الفكرة بسطرين:**
- كل تعديل بينحفظ لحاله كـ**مسودة**، والزبائن ما بيشوفوها.
- لما يضغط «اعتماد ونشر»، المسودة بتصير **النسخة المنشورة**.

**على الباك:** تخزين الإعدادات، والتحقق منها، ورفع الصور، والنشر. **كل الرسم والمنطق بالفرونت.**

### القرار المهم بالتخزين

خزّنوا إعدادات كل نسخة كـ**JSONB واحد** بدون جداول لكل حقل، لأن الخيارات كتير وبتزيد. مثلاً `digital.builders` فيها مئات مفاتيح المكوّنات، ومعرّفة بالفرونت، فخزنوها متل ما هي بدون فحص المفاتيح.

---

## 2. الدورة

```text
ما في شي       published: null, draft: null    ← مطعم جديد، الفرونت بيعرض قالب افتراضي
    │ PUT draft
    ▼
مسودة فقط      published: null, draft: {...}
    │ POST publish
    ▼
منشور فقط      published: {...}, draft: null
    │ PUT draft  ← بينسخ روابط الصور من المنشور
    ▼
منشور + مسودة  published: {...}, draft: {...}   ← الزبون بيضل يشوف المنشور
    │ POST publish                 │ POST draft/discard
    ▼                              ▼
منشور جديد                       منشور فقط
```

**قواعد:**
- مطعم واحد = صف منشور واحد ومسودة واحدة بالأكثر.
- `PUT draft` بيستبدل المسودة كاملة، وآخر طلب بيربح. الفرونت بيحفظ تلقائياً بعد كل تعديل، فالطلب لازم يكون سريع.
- الصور ما بتيجي بـ`PUT`. لازم تضل من المسودة، أو من المنشور إذا هاي أول مسودة بعد النشر.
- `POST publish` بيحوّل المسودة لمنشورة، و`draft` بيرجع `null`.
- `POST draft/discard` بيحذف المسودة، وبيضل المنشور متل ما هو.

---

## 3. الـEndpoints

كلها تحت `/api/v1`. و**كل طلب ناجح بيرجع نفس الرد الكامل** (القسم 4)، وبحالة `200`.

| # | Method · Path | الصلاحية | الجسم |
|---|---|---|---|
| 1 | `GET /menu/branding` | `mnu.branding.view` | — |
| 2 | `PUT /menu/branding/draft` | `mnu.branding.configure` | القسم 5 |
| 3 | `POST /menu/branding/draft/logo?variant=light\|dark` | `mnu.branding.configure` | `multipart/form-data`، الحقل `file` |
| 4 | `DELETE /menu/branding/draft/logo?variant=light\|dark` | `mnu.branding.configure` | — |
| 5 | `POST /menu/branding/draft/cover` | `mnu.branding.configure` | `multipart/form-data`، الحقل `file` |
| 6 | `DELETE /menu/branding/draft/cover` | `mnu.branding.configure` | — |
| 7 | `POST /menu/branding/publish` | `mnu.branding.configure` | بدون |
| 8 | `POST /menu/branding/draft/discard` | `mnu.branding.configure` | بدون |

**ملاحظات:**
- **الصلاحيات:** ضيفوا الكودين للـseed. `mnu.branding.configure` على مستوى المطعم (`tenant`). وبلّغونا لما ينضافوا، لأن الفرونت حالياً بيستعمل `mnu.item.view` و`mnu.item.update` مؤقتاً، وبنبدلهم بملف واحد.
- **`DELETE` (4 و6):** الفرونت بيبعت header اسمه `Idempotency-Key`. لازم يكون مسموح فيه بالـCORS، وحذف شي مش موجود مش خطأ.
- **`variant`:** `light` شعار الخلفية الفاتحة، `dark` شعار الخلفية الغامقة.
- **إذا ما في مسودة (2 و3 و4 و5 و6):** إذا في منشور، انسخوه لمسودة جديدة ونفّذوا. إذا ما في منشور، ارجعوا `409 BRANDING_NO_DRAFT`. الفرونت بيعمل `PUT` قبل أي رفع، فهاي حالة نادرة.

### الصور (3 و5)
- **الأنواع:** PNG وJPEG وWebP، وافحصوا محتوى الملف نفسه مش الامتداد.
- **الحجم:** 5 ميجابايت بالأكثر.
- **الرابط:** رجّعوه بـ`logo_url` أو `logo_dark_url` أو `cover_url`. بنقبل رابط كامل (`https://…`) أو مسار نسبي (`/uploads/…`).
- **مهم:** صورة النسخة المنشورة ما تنحذف من التخزين وقت حذفها من المسودة، لأن الزبون لسا بيشوفها.

---

## 4. الرد (كل الـendpoints)

```json
{
  "menu_languages": ["ar", "en"],
  "published": null,
  "draft": {
    "template": "burger",
    "...": "باقي حقول القسم 5",

    "version": 3,
    "status": "draft",
    "logo_url": "/uploads/menu-branding/light-abc.png",
    "logo_dark_url": null,
    "cover_url": null,
    "updated_at": "2026-11-01T09:00:00.000Z",
    "updated_by_name": "Ahmad Saleh",
    "published_at": null,
    "published_by_name": null
  }
}
```

| الحقل | الشرح |
|---|---|
| `menu_languages` | من إعدادات المطعم (`GET /organization/restaurant`)، موجودة عندكم بعقد المينو v2.0 |
| `published` / `draft` | النسخة أو `null` |
| `version` | رقم متزايد. المسودة = آخر رقم منشور + 1 |
| `status` | `draft` أو `published` |
| `updated_by_name` / `published_by_name` | اسم الشخص، مش id |
| `published_at` | `null` بالمسودة |

الحقول اللي بالقسم 5 لازم ترجع **متل ما انبعتت بالضبط**، بدون حذف ولا إعادة تسمية.

---

## 5. جسم `PUT /menu/branding/draft`

الفرونت بيبعت الجسم **كامل** كل مرة. هاد مثال حقيقي مولّد من كود الفرونت (مختصر بس بالقوائم الطويلة):

```json
{
  "template": "burger",
  "brand_mark": "both",
  "logo_placement": "auto",
  "logo_scale": 1,
  "color_count": 5,
  "colors": {
    "primary": "#FFC21A",
    "accent": "#E63922",
    "background": "#121212",
    "surface": "#1E1E1E",
    "text": "#F7F3EA"
  },
  "fonts": {
    "digital": { "unified": false, "brand": "bebas", "section": "bebas", "item": "bebas", "price": "poppins", "body": "poppins", "accent": "script" },
    "print": { "unified": false, "brand": "bebas", "section": "bebas", "item": "bebas", "price": "poppins", "body": "poppins", "accent": "script" }
  },
  "digital": {
    "show_images": true,
    "show_descriptions": true,
    "show_prices": true,
    "show_calories": false,
    "show_allergens": false,
    "show_badges": true,
    "category_style": "title_image",
    "intro_animation": true,
    "intro_style": "ring",
    "entrance": "rise",
    "cart_effect": "arc",
    "builder": true,
    "builders": {
      "burger": {
        "offered": ["burger_brioche", "burger_sesame", "burger_brown"],
        "prices": { "burger_brioche": "0.5000" },
        "limits": { "topping": { "min": 0, "max": 3 } }
      }
    },
    "ordering_enabled": true
  },
  "print": {
    "show_images": false,
    "show_descriptions": true,
    "show_prices": true,
    "show_calories": false,
    "show_allergens": false,
    "show_badges": true,
    "category_style": "title",
    "page_size": "a4",
    "include_qr": true
  },
  "contact": {
    "phone": "+962791112233",
    "whatsapp": null,
    "email": null,
    "website": null,
    "address": { "ar": "عمّان، عبدون" },
    "social": { "instagram": "https://instagram.com/place" },
    "show": {
      "phone": { "digital": true, "print": true },
      "instagram": { "digital": true, "print": false }
    }
  },
  "texts": {
    "name": { "ar": "برغر الدار", "en": "Dar Burger" },
    "tagline": {},
    "footer": {}
  },
  "images": { "sections": "auto", "cover": "auto" },
  "look": { "card": "grid", "corners": "round" }
}
```

> **حجم الجسم:** ممكن يكبر بسبب `builders`. خلّوا حد الطلب 1 ميجابايت على هاد الـendpoint على الأقل.

---

## 6. شرح الحقول والقيم المسموحة

### الأساس
| الحقل | النوع | القيم | الشرح |
|---|---|---|---|
| `template` | نص | `burger, pizza, cafe, fine, world, levantine, grill, street, healthy, app, pastel, luxe, split, trifold, editorial` | القالب |
| `brand_mark` | نص | `both, logo, name` | شو بيبيّن: الشعار، الاسم، أو الاتنين |
| `logo_placement` | نص | `auto, center, start, banner` | مكان الشعار |
| `logo_scale` | رقم | 0.5 إلى 2 | حجم الشعار |

### الألوان
| الحقل | النوع | القيم |
|---|---|---|
| `color_count` | رقم | `2, 3, 4, 5` |
| `colors` | كائن | كل قيمة `#RRGGBB` |

الألوان **الإلزامية** حسب `color_count`:

| العدد | الأدوار المطلوبة |
|---|---|
| 2 | `primary, background` |
| 3 | `primary, accent, background` |
| 4 | `primary, accent, background, text` |
| 5 | `primary, accent, background, surface, text` |

خزنوا اللون بأحرف كبيرة (`#FFC21A`). والأدوار الباقية بيحسبها الفرونت.

### الخطوط
- `fonts.digital` و`fonts.print`، وكل واحد فيه: `brand, section, item, price, body, accent`، وهدول إلزاميين.
- القيم المسموحة: `playfair, dm-serif, lora, poppins, montserrat, bebas, nunito, plex, script`.
- `unified`: `true` أو `false` (خط واحد للكل).

### `digital` و`print` (مشترك)
| الحقل | القيم |
|---|---|
| `show_images, show_descriptions, show_prices, show_calories, show_allergens, show_badges` | `true / false` |
| `category_style` | `title, title_image` |

### `digital` فقط
| الحقل | القيم |
|---|---|
| `intro_animation` | `true / false` |
| `intro_style` | `ring, curtain, plate, steam, sketch, burst, spotlight, bounce, spin, flip, zoom, elastic, stamp, heartbeat, shine, typewriter, letters, neon, wipe, shutter, orbit, liquid, ripple` |
| `entrance` | `rise, fade, zoom, slide, flip, blur, drop, swing, pop, alternate, tilt, unfold, rotate, none` |
| `cart_effect` | `arc, drop, showcase, comet, hops, whirl, confetti, tray` |
| `builder` | `true / false`، تفعيل «ابنِ طلبك» |
| `builders` | كائن، شوف تحت |
| `ordering_enabled` | `true / false`، هل الزبون بيقدر يطلب من المينو |

**`builders`:** المفتاح نوع الطبق، ومسموح نوع أو أكتر من: `burger, pizza, sandwich, bowl, drink, dessert, wrap, hotdog, pasta, manakish, crepe, waffle, pancake, fries, omelette, tacos, smoothie, coffee`.

| داخل كل نوع | النوع | الشرح |
|---|---|---|
| `offered` | قائمة نصوص | مفاتيح المكوّنات، معرّفة بالفرونت، فما تفحصوها |
| `prices` | كائن `مفتاح: "0.5000"` | سعر المكوّن كنص |
| `limits` | كائن `مجموعة: { min, max }` | أعداد صحيحة |

الفرونت بيتجاهل أي مفتاح ما بيعرفه وقت القراءة.

### `print` فقط
| الحقل | القيم |
|---|---|
| `page_size` | `a4, a5, letter` |
| `include_qr` | `true / false` |

### `contact`
| الحقل | النوع | التحقق |
|---|---|---|
| `phone`, `whatsapp` | نص أو `null` | `^\+\d{7,15}$` |
| `email` | نص أو `null` | `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| `website` | نص أو `null` | لازم يبلش بـ`https://`، ونفس القاعدة لروابط `social` |
| `address` | كائن لغة ← نص | 300 حرف، ولغات `menu_languages` بس |
| `social` | كائن | المفاتيح: `instagram, facebook, tiktok, x, snapchat, youtube` |
| `show` | كائن | المفتاح حقل تواصل، والقيمة `{ digital: bool, print: bool }` |

مفاتيح `show` المسموحة: `phone, whatsapp, email, website, address, instagram, facebook, tiktok, x, snapchat, youtube`.

### `texts`
كل واحد كائن لغة ← نص، ولغات `menu_languages` بس.

| الحقل | أقصى طول | ملاحظة |
|---|---|---|
| `name` | 60 | فاضي = اسم المطعم |
| `tagline` | 120 | |
| `footer` | 300 | |

### `images`
| الحقل | القيم | الشرح |
|---|---|---|
| `sections` | `auto, own` | `auto` صورة من الفرونت حسب اسم القسم، `own` صورة التصنيف من المينو |
| `cover` | `auto, own` | `own` بيستعمل `cover_url` |

### `look`
اختياري. كل مفتاح تغيير يدوي على القالب، و`{}` يعني بدون تغيير.

| المفتاح | القيم |
|---|---|
| `hero` | `wave, board, app, cinema, soft, curve, promo, minimal, mosaic, ornament` |
| `nav` | `chips, underline, icons, tiles` |
| `heading` | `ribbon, caps, bold, serif, script, rules, banner, ornament` |
| `card` | `zigzag, board, grid, list, feature, circle, text, path, float` |
| `edge` | `none, wave, torn, curve` |
| `pattern` | `none, doodles, dots, arabesque, grain` |
| `corners` | `sharp, soft, round` |
| `density` | `cozy, compact` |
| `print` | `editorial, split, app, luxe, pastel, trifold` |

---

## 7. الأخطاء

الشكل: `{ "statusCode": 422, "code": "INVALID_COLOR", "message": "…", "field": "colors.primary" }`

**الفرونت بيترجم هاي الأكواد بالـ9 لغات، فلازم تكون بالحرف:**

| الحالة | الكود | حقول إضافية |
|---|---|---|
| 422 | `INVALID_TEMPLATE` | `field` |
| 422 | `INVALID_COLOR` | `field` مثل `colors.primary` |
| 422 | `INVALID_FONT` | `field` مثل `fonts.digital.brand` |
| 422 | `INVALID_PHONE` | `field` مثل `contact.phone` |
| 422 | `INVALID_EMAIL` | `field` |
| 422 | `INVALID_URL` | `field` مثل `contact.social.instagram` |
| 422 | `LANGUAGE_NOT_ENABLED` | `field`, `language` |
| 422 | `TEXT_TOO_LONG` | `field`, `language`, `max_length` |
| 422 | `IMAGE_TOO_LARGE` | `max_bytes` |
| 422 | `IMAGE_TYPE_NOT_ALLOWED` | — |
| 409 | `BRANDING_NO_DRAFT` | — |

**غير هيك:**
- قيمة خارج القوائم بباقي الحقول (مثل `entrance`): `400` بالشكل العادي.
- `403` بدون صلاحية، بنفس شكل باقي النظام.
- `publish` أو `discard` بدون مسودة: `409 BRANDING_NO_DRAFT`.

---

## 8. للزبون: المينو العام 🟠 مرحلة تانية

الهوية ما بتفيد الزبون إلا إذا قدر يقراها بدون تسجيل دخول. هاد الجزء **لسا اقتراح**، لأن صفحة الزبون ما انبنت، وقرارات الطاولات والـQR لسا مفتوحة. فبدنا منكم هلّق **رأيكم بس**:

```text
GET /public/menu/:branch_code?channel=qr_order
```

الرد المقترح: `branch-menu` الحالي + `branding` (**النسخة المنشورة فقط، وبدون `updated_by_name` و`published_by_name`**) + `restaurant_name`.

**بدون أولوية هلّق.** بس صمموا التخزين بحيث قراءة المنشور تكون سريعة.

---

## 9. خارج هذا الملف

حقول تخص الأصناف، مكتوبة بملف `menu-items-and-branding.md`: `builder` على الصنف، `layer_art` و`layer_image_url` و`layer_count` على الخيار، `badge_labels` بكل لغة، وقنوات البيع لكل صنف، و«مميز» والشارة بمنيو الفرع.

---

## 10. كيف نتأكد إنه خلص

1. مطعم جديد: `GET` بيرجع `published: null, draft: null`.
2. `PUT` بمثال القسم 5: بيرجع `draft` بنفس القيم، و`version` و`updated_at`.
3. رفع شعار `light`: `logo_url` بيتعبّى، وفتح الرابط بيعرض الصورة.
4. `PUT` تاني: `logo_url` لسا موجود.
5. `POST publish`: `published` معبّى، و`draft: null`.
6. `PUT` بعد النشر: مسودة جديدة، و`logo_url` منسوخ، و`published` ما تغيّر.
7. `DELETE` الشعار: بيتمسح من `draft`، وبيضل بـ`published`.
8. `POST draft/discard`: `draft: null`، و`published` متل ما هو.
9. `publish` بدون مسودة: `409 BRANDING_NO_DRAFT`.
10. `colors.primary: "red"`: `422 INVALID_COLOR`، و`field: "colors.primary"`.
11. `texts.name: { "fr": "x" }` والمطعم لغاته `ar, en`: `422 LANGUAGE_NOT_ENABLED`.
12. ملف PDF بامتداد `.png`: `422 IMAGE_TYPE_NOT_ALLOWED`.
13. مستخدم بدون `mnu.branding.configure`: `403` على الكتابة.

---

## 11. بعد ما تخلصوا

بلّغونا لنعمل:
- تبديل الصلاحيات المؤقتة للكودين الجداد.
- تجربة كاملة من الشاشة: «الإعدادات ← هوية المينو».

**أي اختلاف عن هذا الملف بلّغونا فيه قبل التنفيذ**، لأن الفرونت مبني عليه حرفياً.

---

## تم الرد في M1 v2.1 (2026-11-04)

عقد `docs/contracts/contracts 9-11-2026/M1_MENU_Frontend_Contract_AR.md` §1–§2 بنى المسارات الثمانية بنفس الأشكال والأكواد. الفرونت عمل:

- **الصلاحيات:** بدّلنا `mnu.item.view` / `mnu.item.update` المؤقتة بـ`mnu.branding.view` / `mnu.branding.configure` (`menu-branding-permissions.ts`).
- **جسم `PUT draft`:** النصوص (`texts.*` و`contact.address`) بتنبعت بلغات `menu_languages` بس (وإلا `422 LANGUAGE_NOT_ENABLED`)، والحقول الفاضية بالتواصل `null` مش `""`.
- **`IMAGE_REQUIRED`** معروف عندنا. الـ409 `BRANDING_NO_DRAFT` بيطلع كرسالة.
- خلّينا وضع «غير مربوط» (مسودة بالمتصفح) بس لو السيرفر رجّع 404/405/501، لأنه العقد بيقول الكود ما اتجرّب على قاعدة حيّة.

### اختلافات عن طلبنا (مقبولة)
- مفتاح غير معروف أو قسم إلزامي ناقص = `400` (مش 422).
- `PUT draft` بدون أي نسخة بينشئ المسودة؛ الـ409 للرفع/الحذف بدون مسودة ولا منشور.

### لسا ناقص
1. **المينو العام للزبون** `GET /public/menu/:branch_code` (القسم 8، مؤجَّل بـM1 §6).
2. حدث `menu.changed` تلقائي عند انتهاء إطفاء الخيار/الـ86 (اختياري، M1 §4 سؤال 4).

