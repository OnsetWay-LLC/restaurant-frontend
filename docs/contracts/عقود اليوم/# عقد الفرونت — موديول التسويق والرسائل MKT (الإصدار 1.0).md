# عقد الفرونت — موديول التسويق والرسائل MKT (الإصدار 1.0)

التاريخ: 2026-11-01 — المصدر: `src/modules/marketing` (`marketing.controllers.ts`، `marketing-public.controllers.ts`، `dto/marketing.dto.ts`) و`NOTES.md`. كل المسارات تحت `/api/v1`. مسارات الموظفين تحتاج Bearer وصلاحية `scope: any`؛ **المسارات العامة (القسم 10) بدون توكن**.

## 0) قواعد عامة

- **الأخطاء:** 400 للتحقق `{ code:'VALIDATION_FAILED', errors:[{field, reasons}] }`، 422 لقواعد العمل، 409 لتعارض الحالة، بشكل `{ code, message }`.
- **المبالغ:** نصوص بحد أقصى 4 خانات عشرية (`/^\d{1,14}(\.\d{1,4})?$/`).
- **القنوات:** `sms | whatsapp | email | push`. **اللغات:** `ar | en`. **فئة الرسالة:** `marketing | transactional` (الـ transactional تتجاوز الموافقة وقائمة الحظر وسقف التكرار وساعات الهدوء).
- **الترقيم:** `page` ≥1، `limit` 1–200.
- **الموافقة التسويقية مستقلة عن موافقة CRM** (موافقة معالجة البيانات في `crm_customers.consent_*` لا تُعتبر موافقة تسويق). لا تُرسل أي رسالة تسويقية بدون موافقة على نفس القناة، ويُتحقق منها مرتين: عند بناء الجمهور وقبل كل إرسال.
- **`Idempotency-Key`** (8–100 حرف) إجبارية على `POST /marketing/campaigns/:id/launch` فقط (400 `IDEMPOTENCY_KEY_INVALID`). إعادة نفس المفتاح تُرجع النتيجة الأولى؛ نفس المفتاح على حملة ثانية → 409 `IDEMPOTENCY_KEY_REUSED`.
- **ساعات الهدوء:** نافذة سماح `window_start`–`window_end` بتوقيت المطعم + `blocked_dates`. الرسائل خارج النافذة تُؤجَّل للافتتاح التالي (`defer`) أو تُرفض عند الإطلاق/الجدولة (`reject` → `OUTSIDE_SEND_WINDOW`).
- **القوالب التسويقية** لازم تحتوي `{{unsubscribe_url}}` في كل لغة (ما عدا push) وإلا `MISSING_OPT_OUT`.
- **المهام الخلفية (بدون واجهة):** كل 30 ثانية إرسال، كل 15 دقيقة الأتمتة، كل ساعة الإسناد (attribution). يدوياً: `POST /marketing/dispatch/run`. تُعطَّل بـ `MKT_JOBS_DISABLED=1`.
- **إعادة المحاولة:** خطأ مزود قابل للإعادة: انتظار 2 ثم 4 دقائق، 3 محاولات ثم `failed`. خطأ مصادقة المزود يوقف الحملة (`pause_reason: provider_auth_error`). استنفاد الميزانية/الرصيد يوقفها (`stopped_budget_cap`, `insufficient_credit`) والاستئناف بـ `/resume`.
- **حالات الرسالة:** `queued, sending, sent, delivered, failed, invalid_destination, suppressed_no_consent, suppressed_blocklist, suppressed_frequency_cap, control_holdout, cancelled, cancelled_exit_condition`.

## 1) الإعدادات — `marketing/settings`

| الطريقة | المسار                    | الصلاحية                    |
| ------- | ------------------------- | --------------------------- |
| GET     | `/marketing/settings`     | `marketing.settings.view`   |
| PATCH   | `/marketing/settings`     | `marketing.settings.manage` |
| GET     | `/marketing/send-windows` | `marketing.settings.view`   |

**PATCH (كلها اختيارية):** `window_start`, `window_end` (`HH:MM`)، `blocked_dates[≤366]` (`YYYY-MM-DD`)، `freq_cap_count` (0–100)، `freq_cap_hours` (1–8760)، `default_throttle_per_minute` (1–6000)، `attribution_window_days` (1–90)، `consent_validity_months` (1–240)، `channel_costs{sms,whatsapp,email,push}` (مبالغ)، `unsubscribe_url_template` و`click_url_template` (≤300 ولازم تحتوي `{token}`)، `token_ttl_days` (1–3650). `consent_validity_months` يسري فقط على الموافقات المسجلة بعد تفعيله. خطأ النافذة: `MKT_WINDOW_INVALID`.

## 2) مزودو الرسائل — `marketing/providers`

كلها `marketing.provider.manage` (المالك فقط؛ المدير العام لا يملكها). **لا تُرجع بيانات الاعتماد أبداً.**

| الطريقة | المسار                              | الجسم                                                                                                                                                                                                                     |
| ------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET     | `/marketing/providers`              | —                                                                                                                                                                                                                         |
| POST    | `/marketing/providers`              | `channel`, `provider_code` (`^[a-z0-9_-]{2,40}$`)، `display_name` (2–100) إجبارية؛ اختياري `sender_id (≤40)، credentials (≤4000، تُشفَّر)، webhook_secret (16–200، يُحفظ هاش)، config{}، credit_balance` (بدونه = بلا حد) |
| PATCH   | `/marketing/providers/:id`          | نفس الحقول اختيارياً بدون `channel/provider_code`                                                                                                                                                                         |
| POST    | `/marketing/providers/:id/activate` | مزود فعّال واحد لكل قناة (الافتراضي `log` يبقى فعالاً حتى الاستبدال)                                                                                                                                                      |
| POST    | `/marketing/providers/:id/credit`   | `{ amount }` شحن رصيد                                                                                                                                                                                                     |

أخطاء: `MKT_NO_ACTIVE_PROVIDER`, `MKT_PROVIDER_NOT_IMPLEMENTED`, `MKT_SECRET_KEY_MISSING` (يحتاج `MKT_SECRET_KEY` ≥16 حرف بالـ env لتخزين الاعتماد).

## 3) القوالب — `marketing/templates`

| الطريقة | المسار                                                          | الصلاحية                    |
| ------- | --------------------------------------------------------------- | --------------------------- |
| GET     | `/marketing/templates?channel&is_active=true\|false&page&limit` | `marketing.template.view`   |
| POST    | `/marketing/templates`                                          | `marketing.template.manage` |
| GET     | `/marketing/templates/:id`                                      | `marketing.template.view`   |
| PATCH   | `/marketing/templates/:id`                                      | `marketing.template.manage` |
| POST    | `/marketing/templates/:id/preview`                              | `marketing.template.view`   |

**إنشاء:** `code` (`^[a-z0-9_.-]{2,60}$`)، `name` (2–150)، `channel` إجبارية؛ `message_class`, `subject_ar/en (≤200)`, `body_ar/en (1–4000)`. **تعديل:** `name, subject_*, body_*, is_active`.
**معاينة:** `{ locale?, customer_name?, coupon_code? }` ← النص المُولَّد، عدد مقاطع الـ SMS (GSM-7: 160/153، UCS-2: 70/67)، `opt_out_present`. أخطاء: `MKT_TEMPLATE_UNKNOWN_VARIABLE`, `MKT_TEMPLATE_CHANNEL_MISMATCH`, `MKT_TEMPLATE_INACTIVE`, `MISSING_OPT_OUT`.

## 4) الموافقات — `marketing/consents`

سجل **للإضافة فقط** (append-only). الحالة الحالية = آخر صف لكل (عميل، قناة)، ولازم `granted` وغير منتهٍ. السحب = صف جديد.

| الطريقة | المسار                                                   | الصلاحية                                           |
| ------- | -------------------------------------------------------- | -------------------------------------------------- |
| POST    | `/marketing/consents`                                    | `marketing.consent.manage`                         |
| GET     | `/marketing/consents/:customerId`                        | `marketing.consent.view` — الحالة الحالية لكل قناة |
| GET     | `/marketing/consents/:customerId/history`                | `marketing.consent.view`                           |
| DELETE  | `/marketing/consents/:customerId/:channel?source&reason` | `marketing.consent.manage` — سحب                   |

**تسجيل:** `customer_id`, `channels[1..4]`, `source` (`pos|web|app|paper|staff|import|unsubscribe_link|inbound_keyword|...`) إجبارية (`CONSENT_SOURCE_REQUIRED`)؛ `status` (`granted|withdrawn`, الافتراضي granted)، `consent_text` (≤2000، النص الحرفي المعروض للعميل)، `ip_address (≤45)`, `expires_at`, `reason (≤200)`. للكاشير: اربطه بخانة "أوافق على استلام رسائل تسويقية" عند تسجيل العميل.

## 5) قائمة الحظر — `marketing/suppressions`

| الطريقة | المسار                                                      | الصلاحية                                                                         |
| ------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| POST    | `/marketing/suppressions`                                   | `marketing.suppression.manage`                                                   |
| POST    | `/marketing/suppressions/import`                            | `marketing.suppression.manage` — 200                                             |
| GET     | `/marketing/suppressions?channel&reason&state&q&page&limit` | `marketing.suppression.view`                                                     |
| GET     | `/marketing/suppressions/export`                            | `marketing.suppression.view` — **CSV** (`text/csv; charset=utf-8`) بنفس المرشحات |
| DELETE  | `/marketing/suppressions/:id`                               | `marketing.suppression.remove` — الجسم `{ reason (10–300) }` ويُحفظ الصف         |

**إضافة:** `identifier_type` (`phone|email|customer`)، `identifier_value` (3–200) إجبارية؛ `channel` (`all` أو قناة)، `reason` (`unsubscribed|manual|complaint|bounce|import|legal`)، `note (≤300)`, `expires_at`. تكرار → 409 `MKT_SUPPRESSION_EXISTS`، بيانات غلط `MKT_SUPPRESSION_INVALID`.
**استيراد:** `{ csv, source (3–30) }`؛ CSV بالأعمدة `identifier_type,identifier_value,channel,reason,note` (السطر الأول رأس اختياري). الجسم JSON نصي (ليس رفع ملف). الاستجابة `{ added, rejected:[...] }` (استيراد جزئي). `state`: `active|lifted|expired`.
ردود STOP / "إلغاء" الواردة تضيف حظر هاتف للقناة وتسحب الموافقة تلقائياً.

## 6) الحملات — `marketing/campaigns`

الحالات: `draft → scheduled → running → completed`، و`paused`، `cancelled`، `failed`.

| الطريقة | المسار                                                            | الصلاحية                    | ملاحظة                                                             |
| ------- | ----------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------ |
| POST    | `/marketing/campaigns`                                            | `marketing.campaign.create` | مسودة                                                              |
| GET     | `/marketing/campaigns?status&channel&q&page&limit`                | `marketing.campaign.view`   |                                                                    |
| GET     | `/marketing/campaigns/:id`                                        | `marketing.campaign.view`   |                                                                    |
| PATCH   | `/marketing/campaigns/:id`                                        | `marketing.campaign.create` | مسودة فقط (`MKT_CAMPAIGN_NOT_EDITABLE`)                            |
| DELETE  | `/marketing/campaigns/:id`                                        | `marketing.campaign.create` | 204                                                                |
| POST    | `/marketing/campaigns/:id/preview`                                | `marketing.campaign.create` | المستلمون، المستثنون وأسبابهم، التكلفة، الرصيد، الميزانية، النافذة |
| POST    | `/marketing/campaigns/:id/launch`                                 | `marketing.campaign.launch` | **Idempotency-Key**                                                |
| POST    | `/marketing/campaigns/:id/schedule`                               | `marketing.campaign.launch` | `{ scheduled_at, send_window_policy? }`                            |
| GET     | `/marketing/campaigns/:id/schedule-preview?scheduled_at=`         | `marketing.campaign.launch` |                                                                    |
| POST    | `/marketing/campaigns/:id/pause` · `/resume`                      | `marketing.campaign.launch` |                                                                    |
| POST    | `/marketing/campaigns/:id/cancel`                                 | `marketing.campaign.cancel` | `{ reason (3–300) }`                                               |
| GET     | `/marketing/campaigns/:id/messages?status&customer_id&page&limit` | `marketing.campaign.view`   |                                                                    |
| POST    | `/marketing/dispatch/run`                                         | `marketing.campaign.launch` | دورة إرسال فوراً                                                   |

**إنشاء:** `name` (2–150)، `channel`, `audience_type` (`segment|occasion|filter|loyalty_expiry|all_consented`)، `template_id` إجبارية؛ اختياري: `fallback_channel` (يُجرَّب فقط إن كان للعميل موافقة عليها)، `audience_config`, `locale`, `scheduled_at`, `throttle_per_minute` (1–6000)، `send_window_policy` (`defer|reject`)، `coupon_code (≤40، يُستبدل بـ {{coupon_code}} فقط ولا ينشئ كوبوناً)`, `link_url (^https?://، ≤500)`, `control_group_pct` (0–50)، `attribution_window_days` (1–90)، `budget_limit`.
**`audience_config`:** `segment` ← `{ segment_id }` (شريحة CRM يدوية)؛ `filter` ← `{ rules{...} }` بنفس قواعد شريحة CRM؛ `occasion` ← `{ occasion_type: birthday|anniversary|other, days (0–366) }`؛ `loyalty_expiry` ← `{ days }` (نقاط ولاء تنتهي قريباً، يتطلب جداول LOY وإلا 422 `MKT_AUDIENCE_UNAVAILABLE`)؛ `all_consented` بلا إعدادات. أخطاء الجمهور: `MKT_AUDIENCE_INVALID`, `AUDIENCE_EMPTY`.
**أخطاء الإطلاق:** `MKT_CAMPAIGN_NOT_LAUNCHABLE`, `MKT_CAMPAIGN_NOT_RUNNING|NOT_PAUSED|NOT_CANCELLABLE|NOT_STARTED`, `BUDGET_EXCEEDED`, `INSUFFICIENT_SMS_CREDIT` (وكذلك `_WHATSAPP_`, `_EMAIL_`, `_PUSH_`), `OUTSIDE_SEND_WINDOW`, `MISSING_OPT_OUT`, `MKT_NO_ACTIVE_PROVIDER`.
**مجموعة الضبط (control group):** `control_group_pct` يحدد عملاء لا يُرسل لهم (`control_holdout`) بشكل حتمي (SHA-256). التقرير يقارن الإيراد لكل عميل؛ `conclusive` فقط لما المجموعتان ≥100.
**التكلفة:** SMS = عدد المقاطع × سعر الوحدة؛ القنوات الأخرى وحدة واحدة (من `channel_costs`). الفعلي يُحسب من المرسل ولا يُخزَّن.

## 7) التحليلات والإسناد

| الطريقة | المسار                                             | الصلاحية                                                                                                                 |
| ------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| GET     | `/marketing/campaigns/:id/performance`             | `marketing.analytics.view` — التسليم والنقرات والإيراد؛ **التكلفة/الهامش/ROI تظهر فقط لمن عنده `analytics.view_margin`** |
| GET     | `/marketing/campaigns/:id/attributions?page&limit` | `marketing.analytics.view_margin`                                                                                        |
| POST    | `/marketing/campaigns/:id/recompute-attribution`   | `marketing.analytics.view_margin` — `{ attribution_window_days? 1–90 }`                                                  |
| GET     | `/marketing/reports/roi?from&to&channel`           | `marketing.analytics.view_margin`                                                                                        |

الإسناد: فاتورة العميل خلال `attribution_window_days` (افتراضي 7) بعد `sent_at` (للمجموعة الضابطة بعد `started_at`)؛ الكوبون يتقدم على النافذة؛ حملة واحدة لكل فاتورة؛ الفاتورة المسترجعة كاملة تُعلَّم `reversed_at`. الإيراد = `subtotal - discount_total`. **الهامش وROI فارغان (null) حتى يُربط COGS من المخزون** (انظر 11).

## 8) الأتمتة — `marketing/automations`

| الطريقة | المسار                                                    | الصلاحية                                                            |
| ------- | --------------------------------------------------------- | ------------------------------------------------------------------- | ---- | --------- | -------- |
| GET     | `/marketing/automations`                                  | `marketing.automation.view`                                         |
| POST    | `/marketing/automations`                                  | `marketing.automation.manage`                                       |
| GET     | `/marketing/automations/:id`                              | `marketing.automation.view`                                         |
| PATCH   | `/marketing/automations/:id`                              | `marketing.automation.manage`                                       |
| PATCH   | `/marketing/automations/:id/activate`                     | `marketing.automation.activate` — `{ active: boolean }`             |
| GET     | `/marketing/automations/:id/enrollments?state&page&limit` | `marketing.automation.view` — `state`: `scheduled                   | sent | cancelled | skipped` |
| POST    | `/marketing/automations/:id/simulate`                     | `marketing.automation.manage` — بدون كتابة، يرجع `wouldEnrollCount` |
| POST    | `/marketing/automations/:id/run`                          | `marketing.automation.activate` — تقييم الآن                        |

**إنشاء:** `name`, `trigger_type` (`birthday|anniversary|first_order|lapsed`)، `channel`, `template_id` إجبارية؛ `trigger_config{ days_before (0–60) لـ birthday/anniversary، inactive_days (7–730) لـ lapsed }`, `fallback_channel`, `locale`, `delay_minutes` (0–43200)، `cooldown_days` (0–730)، `coupon_code`, `link_url`. التعديل بدون `trigger_type/channel`.
السلوك: مرة لكل `trigger_key` (سنة) ولكل `cooldown_days`؛ 29 شباط يُحسب 28 شباط بالسنة غير الكبيسة؛ `lapsed` يلغي (`cancelled_exit_condition`) إن رجع العميل قبل الإرسال؛ المستثنون (بلا موافقة/محظور/بلا وجهة/ضمن cooldown) يُسجَّلون `skipped` قبل الجدولة.

## 9) الميزانيات

| الطريقة | المسار                              | الصلاحية                                                                                                                       |
| ------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| POST    | `/marketing/budgets`                | `marketing.budget.manage` — `{ channel? ('all' أو قناة), period_month 'YYYY-MM', limit_amount }` (تكرار → `MKT_BUDGET_EXISTS`) |
| GET     | `/marketing/budgets?period=YYYY-MM` | `marketing.budget.manage`                                                                                                      |
| PATCH   | `/marketing/budgets/:id`            | `marketing.budget.manage` — `{ limit_amount }`                                                                                 |
| GET     | `/marketing/spend-report?from&to`   | `marketing.budget.manage`                                                                                                      |

## 10) المسارات العامة (بدون توكن)

> تُفتح من هاتف العميل أو من مزود الخدمة. الوصول بتوكن عشوائي غير قابل للتخمين (يُحفظ هاشاً فقط) أو بسر مشترك للمزود. **لا تضع `Authorization` ولا تعتمد على جلسة.**

| الطريقة | المسار                                   | الوصف                                                                                                                                              |
| ------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET     | `/public/unsubscribe/:token`             | معلومات صفحة إلغاء الاشتراك (القنوات الحالية للعميل). توكن منتهٍ → 410 `TOKEN_EXPIRED`؛ غير معروف → 404 `UNSUBSCRIBE_TOKEN_NOT_FOUND`              |
| POST    | `/public/unsubscribe/:token`             | تنفيذ الإلغاء (200). الجسم اختياري `{ channels?: ['sms',...] }` — بدونه تُسحب **كل** القنوات. يسجل سحب موافقة بمصدر `unsubscribe_link` ويضيف حظراً |
| GET     | `/public/marketing/c/:token`             | تتبع النقر: يسجل `clicked_at` ثم **302** لرابط الرسالة (`link_url`). التوكن يوضع في `{{link_url}}`                                                 |
| POST    | `/marketing/webhooks/:channel/:provider` | ويب هوك المزود (200). الهيدر `x-webhook-secret` إجباري؛ خطأ → 401 `INVALID_SIGNATURE`. قناة غير صحيحة → 400 `MKT_CHANNEL_INVALID`                  |

**جسم الويب هوك (لازم يكون منسّقاً مسبقاً، لا شكل مزود خام):**

```json
{
  "events": [
    {
      "provider_message_id": "...",
      "event": "delivered|failed|bounced|opened|clicked|unsubscribed",
      "error_code": "?",
      "hard": true
    }
  ],
  "inbound": [{ "from": "+9627...", "body": "STOP" }]
}
```

مفاتيح غير معروفة تُتجاهل. لا يوجد تحقق HMAC، فقط السر المشترك. رد inbound بكلمة STOP/إلغاء يحظر الهاتف ويسحب الموافقة.
صفحة إلغاء الاشتراك هي مسؤولية الفرونت العام: القالب `unsubscribe_url_template` (فيه `{token}`) يحدد العنوان الذي يفتحه العميل، فاضبطه ليشير لصفحة الفرونت التي تستدعي GET ثم POST أعلاه.

## 11) الربط مع الموديولات الأخرى

- **CRM:** نقطة تسجيل الموافقة (`POST /marketing/consents`) غير مربوطة تلقائياً بنموذج العميل أو التقاط العميل بالـ POS — الفرونت مسؤول عن استدعائها. الرسائل لعميل مجهول/مدموج تُلغى عند التسليم (`CUSTOMER_UNAVAILABLE`).
- **PRM:** إسناد الكوبون تلقائي إذا وُجدت جداول `prm_coupons` و`prm_coupon_redemptions` (مطابقة `coupon_code` للحملة مع كود الكوبون). إنشاء الكوبون بـ PRM يدوي.
- **LOY:** جمهور `loyalty_expiry` يقرأ `loy_point_lots`.
- **INV/COGS:** `cogs_amount/margin_amount` فارغة حتى يُربط مصدر COGS.

## 12) الصلاحيات (20)

`marketing.settings.view/manage`, `marketing.provider.manage`, `marketing.consent.view/manage`, `marketing.suppression.view/manage/remove`, `marketing.template.view/manage`, `marketing.campaign.view/create/launch/cancel`, `marketing.automation.view/manage/activate`, `marketing.budget.manage`, `marketing.analytics.view`, `marketing.analytics.view_margin`.
التوزيع (seed 062): المالك الكل؛ المدير العام الكل ما عدا `provider.manage`؛ مدير الفرع: كل صلاحيات العرض + `campaign.create` + `consent.manage`؛ مشرف الوردية: `consent.view/manage`؛ الكاشير: `consent.manage`؛ المحاسب والمدقق: العرض + `analytics.view_margin`؛ المحاسب الرئيسي وCFO: ذلك + `budget.manage`.

## 13) المؤجل / غير مبني

- لم يُشغَّل `npm run build/lint` ولا أي طلب HTTP (حسب `NOTES.md`).
- غير مبني (ضمن SRS م-2): منشئ الشرائح JSONB والـ materialized views (يُعاد استعمال شرائح CRM اليدوية)، تجارب A/B، صفحات الهبوط وإحصاءات روابط التتبع (يوجد فقط تحويل النقر)، الاستبيانات، السمعة والمراجعات، مزامنة القوائم العامة، الشكاوى، تقويم التسويق، سجل توكنات الأجهزة وصندوق وارد داخل التطبيق، التحقق من نطاق إرسال البريد، دورة موافقة المزود على القوالب (`approval_status`)، حزم الامتثال للدول (نافذة عامة واحدة)، صندوق وارد لردود واتساب (كلمة STOP فقط)، جدول تدقيق (الأعمدة `created_by/updated_by/...` فقط).
- المزودون الفعليون (SMS/WhatsApp/Email/Push) غير مكتوبين؛ الافتراضي `log` يكتب بـ `mkt_message_log` ولا يرسل فعلياً. إضافة مزود حقيقي تتطلب كوداً (`MessageProvider`) ثم `POST /marketing/providers` و`activate`.
- الهامش وROI معطلان حتى ربط COGS؛ الاسترجاع الجزئي لا يخفض الإيراد المُسند (الفاتورة المسترجعة كاملة فقط).
- المنطقة الزمنية واحدة (`restaurants.timezone`) لساعات الهدوء والأعياد وأشهر الميزانية. التقييد (throttle) تقريبي (دفعة كل دورة 30 ثانية).
