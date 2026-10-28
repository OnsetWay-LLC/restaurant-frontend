# عقد الواجهة — العملات بالمحاسبة (ACC-FX)

**النسخة:** 1.0 — 2026-10-21

> - كل المسارات تحت `/api/v1`، وكلها للأم بس (tenant).
> - الأخطاء بنفس الشكل: `{ statusCode, code, message, ... }`.

---

## 0. الفكرة باختصار

- **دفتر الأستاذ كله بعملة المطعم** (الدينار): المدين والدائن وميزان المراجعة والتقارير.
- القيد **التلقائي** (المخزون، الرواتب، السلف) لفرع عملته غير الدينار بيتحوّل للدينار **بنفس اللحظة**، بسعر يوم القيد.
- كل سطر محوّل بيحفظ **المبلغ الأصلي والعملة والسعر**، والسعر اللي انستعمل ما بيتغير بعدين.
- **القيد اليدوي بالدينار بس** (زي قبل).
- إذا ما في سعر لليوم، القيد بياخد **آخر سعر معروف** وبيتعلّم إنه بسعر قديم. وإذا السعر أقدم من `max_stale_days` القيد بيوقف.
- **عملة المطعم بتنقفل** بعد أول قيد مرحّل.

## 1. الصلاحيات

| الصلاحية             | لشو                         | الأدوار                                      |
| -------------------- | --------------------------- | -------------------------------------------- |
| `org.fx_rate.view`   | عرض الأسعار والحالة         | المدير العام، المدير المالي، المحاسب، المدقق |
| `org.fx_rate.manage` | إدخال سعر، الجلب، الإعدادات | المدير المالي، المحاسب                       |

---

## 2. أسعار الصرف

**معنى السعر:** `1 from = rate to`. مثلاً `{ from: "JOD", to: "SAR", rate: 5.29 }` يعني دينار = 5.29 ريال. أحد الطرفين **لازم يكون عملة المطعم**.

| Method · Path                                                                                         | الصلاحية | ملاحظة                                                                                    |
| ----------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------- |
| `GET /organization/exchange-rates?currency_code=&date_from=&date_to=&source=manual\|api&page=&limit=` | view     | `{ items, total, page, limit }`، الأحدث أول                                               |
| `POST /organization/exchange-rates`                                                                   | manage   | `{ from_currency_code, to_currency_code, rate, rate_date? }` ← سعر يدوي (افتراضياً اليوم) |
| `DELETE /organization/exchange-rates/:id`                                                             | manage   | إذا ما انستعمل بقيد                                                                       |
| `GET /organization/exchange-rates/resolve?from=SAR&to=&date=`                                         | view     | `to` افتراضياً عملة المطعم                                                                |
| `GET /organization/exchange-rates/status`                                                             | view     | لشاشة الأسعار                                                                             |
| `PUT /organization/exchange-rates/settings`                                                           | manage   | `{ auto_fetch?, fetch_interval_hours?, max_stale_days? }` ← بيرجّع الحالة                 |
| `POST /organization/exchange-rates/fetch`                                                             | manage   | زر «اجلب هلأ»                                                                             |

**السعر:**

```json
{
  "id": "...",
  "from_currency_code": "JOD",
  "to_currency_code": "SAR",
  "rate": "5.28914000",
  "rate_date": "2026-10-21",
  "source": "api|manual",
  "fetched_at": "...",
  "created_by": null,
  "created_at": "..."
}
```

- سعر واحد لكل زوج بكل يوم. اليدوي **بيستبدل** سعر الـ API لنفس اليوم، والجلب **ما بيكتب فوق** اليدوي.

**resolve:**

```json
{
  "from_currency_code": "SAR",
  "to_currency_code": "JOD",
  "rate": "0.18906665",
  "rate_date": "2026-10-21",
  "requested_date": "2026-10-21",
  "source": "api",
  "is_stale": false,
  "stale_days": 0,
  "inverse": true
}
```

- `inverse: true` يعني السعر المحفوظ بالاتجاه الثاني وانقلب.
- `is_stale` / `stale_days`: ما في سعر لنفس اليوم، فرجع آخر سعر قبله.

**status:**

```json
{
  "base_currency": "JOD",
  "foreign_currencies": ["SAR"],
  "today": "2026-10-21",
  "auto_fetch": true,
  "fetch_interval_hours": 6,
  "max_stale_days": 3,
  "last_fetch_at": "...",
  "last_fetch_status": "ok|failed|null",
  "last_fetch_error": null,
  "provider": "open.er-api.com",
  "currencies": [
    {
      "currency_code": "SAR",
      "latest": {
        "rate_to_base": "0.18906665",
        "rate_date": "2026-10-21",
        "source": "api"
      },
      "stale_today": false,
      "blocked": false
    }
  ],
  "stale_entries": 1
}
```

- `foreign_currencies` = عملات الفروع غير عملة المطعم.
- `stale_today` = ما في سعر لليوم. `blocked` = القيود بهالعملة رح توقف (ما في سعر، أو أقدم من `max_stale_days`).
- `stale_entries` = عدد القيود اللي انعملت بسعر قديم.

**fetch:**

```json
{
  "fetched_at": "...",
  "rate_date": "2026-10-21",
  "saved": [{ "currency_code": "SAR", "rate": "5.28914000" }],
  "kept_manual": [],
  "missing": []
}
```

**الجلب التلقائي** (شغّال افتراضياً):

- أول ما يبلش يوم المطعم، وبعدين كل `fetch_interval_hours` (1–24).
- إذا فشل بيعيد المحاولة بعد نص ساعة.
- ما بيتصل بالموقع إذا ما في فرع بعملة ثانية.

| الخطأ                                             | متى                  |
| ------------------------------------------------- | -------------------- |
| `422 FX_PAIR_NOT_BASE { base_currency }`          | ولا طرف عملة المطعم  |
| `422 FX_RATE_FUTURE_DATE`                         | تاريخ بالمستقبل      |
| `409 FX_RATE_IN_USE`                              | حذف سعر انستعمل بقيد |
| `404 FX_RATE_NOT_FOUND` · `404 NO_RATE_AVAILABLE` |                      |
| `422 FX_FETCH_FAILED`                             | الموقع ما رد         |
| `409 FX_FETCH_RUNNING`                            | جلب شغّال هلأ        |

---

## 3. القيود

**على القيد** (القائمة والتفاصيل):

```json
{ "has_fx": true, "fx_is_stale": false, "currency_code": "JOD" }
```

فلاتر جديدة على `GET /accounting/journal-entries`: `has_fx=true|false`، `fx_stale=true|false`.

**على السطر:**

```json
{
  "debit": "10.1529",
  "credit": "0.0000",
  "currency_code": "SAR",
  "original_debit": "53.7000",
  "original_credit": "0.0000",
  "fx_rate": "0.18906665",
  "fx_snapshot_id": "..."
}
```

- `debit` / `credit` دائماً بعملة المطعم.
- `currency_code` = `null` للسطر بعملة المطعم (كل القيود القديمة واليدوية).
- اقتراح: اعرضي «53.70 SAR × 0.18906665» تحت المبلغ.

**دفتر الأستاذ** (`GET /accounting/general-ledger/:accountId`): كل سطر صار فيه `currency_code`، `original_debit`، `original_credit`، `fx_rate`، `fx_is_stale`.

**عكس القيد** بياخد نفس سعر القيد الأصلي.

**فروقات العملة:**

- فرق التقريب الصغير بيتظبط على أكبر سطر محوّل.
- الفرق الحقيقي (مثلاً تحويل بين فرعين بعملتين مختلفتين) بيروح لحساب ربط جديد اسمه `fx_gain_loss` («فروقات أسعار الصرف»).
- الشجرة الجاهزة الجديدة فيها حساب `5203` لهالغرض. **الشجرة الموجودة عندكم لازم تربط `fx_gain_loss` بحساب من شاشة الربط.**

| الخطأ (من أي عملية بتعمل قيد)                                        | متى                                                  |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| `422 ACC_FX_RATE_MISSING { currency_code, date }`                    | ما في ولا سعر للعملة قبل التاريخ. العملية كلها بترجع |
| `422 ACC_FX_RATE_STALE { currency_code, rate_date, max_stale_days }` | آخر سعر أقدم من الحد. أدخلي سعر اليوم                |

---

## 4. قفل العملات

- **عملة المطعم:** `PATCH /organization/restaurant` بـ `currency_code` مختلفة بعد أول قيد مرحّل ← `409 BASE_CURRENCY_LOCKED`.
- **عملة الفرع:** `PATCH /organization/branches/:id` بـ `currency_code` مختلفة بعد أول قيد على الفرع ← `409 BRANCH_CURRENCY_LOCKED`. قبل أول قيد بتتغيّر عادي. إذا لازم الفرع يغيّر عملته: فرع جديد بالعملة الجديدة، والقديم بيتأرشف.

## 5. إشعارات جديدة (فئة `accounting`)

| النوع                        | الأولوية | params                                                          |
| ---------------------------- | -------- | --------------------------------------------------------------- |
| `accounting.fx_fetch_failed` | urgent   | `provider, error` — مرة لما يتحوّل الجلب لفاشل، وبينحل لما ينجح |
| `accounting.fx_rate_missing` | action   | `date, currencies[], blocked[]` — مرة باليوم                    |

المستلمين: كل حدا عنده `org.fx_rate.manage`. `entity.kind = "fx_rates"`.

## 6. اقتراح للشاشة

- **شاشة «أسعار الصرف»:**
  - بطاقة لكل عملة: آخر سعر وتاريخه ومصدره، وعلامة حمرا إذا `blocked`.
  - زر «اجلب هلأ»، وإدخال سعر يدوي.
  - جدول تاريخ الأسعار.
  - الإعدادات (تلقائي، كل كم ساعة، أقصى عدد أيام للسعر القديم).
- **بالقيود:** شارة «عملة أجنبية»، وشارة «سعر قديم» إذا `fx_is_stale`.

## 7. مش داخل هلأ

- **فروقات العملة المحققة** عند تسوية الذمم أو الدفعات (FR-ORG-019)، و**إعادة تقييم الأرصدة** آخر الفترة: بييجوا مع الذمم المدينة والدائنة والبنوك.
- **القوائم المالية الموحّدة** (FR-ACC-024): مع القوائم المالية.
- **قيد يدوي بعملة أجنبية:** حسب القرار لا.
- **سجل التدقيق:** آخر المشروع.
