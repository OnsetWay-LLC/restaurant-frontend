# طلبات للباك — الفوترة الإلكترونية (EIN) — 2026-11-11

## 1. `default` لحقل رابط الوسيط (Intermediary API base URL) 🟡

**الوضع:** الفرونت بيعبّي أي حقل إعدادات من `FieldSpec.default` إذا ما في قيمة محفوظة (أو محفوظة فاضية)، وبيعرض الـdefault كـplaceholder كمان. حقل رابط الوسيط (مثلاً `intermediary_base_url` بإيطاليا) **فاضي** على 8080، يعني الباك ما بيبعتله `default`.

**المطلوب:** رجّعوا `default` بالرابط المعروف لكل دولة فيها وسيط (IT, AE, FR, DE, ES, TR ...). إذا الرابط بيختلف بين التجريبي والإنتاج، رجّعوا الاتنين:

```json
{ "key": "intermediary_base_url", "type": "string", "default": "https://…/v1",
  "default_by_environment": { "sandbox": "https://sandbox…/v1", "production": "https://…/v1" } }
```

(`default_by_environment` اقتراح؛ لحد ما ينضاف بنستعمل `default`.)

## 2. نصوص الدولة بكل لغات المينو 🟡

**الوضع:** `label` و`help` بالحقول، و`required_from_restaurant` و`legal_dates` و`notes` بالدولة، بيرجعوا **بالإنجليزي بس** (العقد §2). شاشات الإعدادات مترجمة بالـ9 لغات، بس هاي النصوص بتطلع إنجليزي.

**المطلوب (إضافة، ما بتكسر شي):**

```json
{ "key": "seller_rin", "label": "Seller RIN", "help": "…",
  "label_i18n": { "ar": "…", "en": "…", "de": "…", "es": "…", "fr": "…", "it": "…", "pt": "…", "tr": "…", "zh": "…" },
  "help_i18n": { "ar": "…" },
  "options": [{ "value": "sdi", "label": "SDI", "label_i18n": { "ar": "…" } }] }
```

وعلى الدولة: `required_from_restaurant_i18n`, `legal_dates_i18n`, `notes_i18n` بنفس الشكل بس القيمة list (`{ "ar": ["…"] }`). بـ`legal_dates_i18n` خلّوا وسم المصدر `[OFF]/[SEC]/[MEM]/[CONFLICT]` بآخر السطر متل هلّق.

**الفرونت جاهز:** بياخد لغة المستخدم، وإذا ما لقاها بيعرض النص الإنجليزي. جرّبناه على الـmock.
