# عقد الفرونت — رسوم الامتياز (FRN) — 2026-11-12

الفكرة: كل فرع من نوع `franchise` بيدفع للأم نسبة % من **صافي مبيعاته قبل الضريبة**. الأونر بيحدد النسبة بالسيت اب، والنظام بيحسبها لكل شهر، وبعد الترحيل بتتسجل قيد بدفتر الأم: **مدين** ذمة صاحب الامتياز، **دائن** إيراد رسوم الامتياز.

صافي المبيعات = (POS: المجموع − الخصم − المرتجعات) + (فواتير المبيعات المرحّلة − إشعارات الدائن المرحّلة). بدون ضريبة وبدون خدمة وبدون إكرامية.

كل المسارات تحت `/api/v1/franchise`، وكلها على مستوى الـ tenant.

## 1. الإعدادات (حسابين)

| Method · Path             | الصلاحية              |
| ------------------------- | --------------------- |
| `GET /franchise/settings` | `frn.view`            |
| `PUT /franchise/settings` | `frn.settings.manage` |

Body (كلها اختيارية، `null` بيمسح):

```json
{ "royalty_revenue_account_id": "uuid", "receivable_account_id": "uuid" }
```

- الأول لازم حساب **إيراد**، والتاني حساب **أصول**، والاثنين فعّالين وقابلين للترحيل ومن **دفتر الأم**.
- الخطأ: `422 FRN_INVALID_ACCOUNT { field }`.
- الرد بيرجّع الحسابين كاملين (`royalty_revenue_account`, `receivable_account`) للعرض.

## 2. نسبة الفرع

| Method · Path                              | الصلاحية                |
| ------------------------------------------ | ----------------------- |
| `GET /franchise/branches/:branchId/rates`  | `frn.view` (الأحدث أول) |
| `POST /franchise/branches/:branchId/rates` | `frn.settings.manage`   |

```json
{ "rate_percent": 7.5, "effective_from": "2026-12-01", "reason": "?" }
```

- النسبة 0–100 (لحد 4 خانات).
- التواريخ: مش قبل أول الشهر الحالي. النسخ القديمة بتضل (ما في تعديل ولا حذف، بس نسبة جديدة بتاريخ جديد).
- الأخطاء: `422 BRANCH_NOT_FRANCHISE` (الفرع مش امتياز) · `422 FRN_RATE_BACKDATED` · `409 FRN_RATE_DATE_EXISTS` · `404 BRANCH_NOT_FOUND`.
- كل تعديل بيتسجل بسجل التدقيق.

## 3. الحساب الشهري (Runs)

| Method · Path                                                                        | الصلاحية                                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `POST /franchise/runs/calculate`                                                     | `frn.run.manage`                                  |
| `GET /franchise/runs?branch_id=&status=draft\|posted\|reversed&period_month=2026-11` | `frn.view`                                        |
| `GET /franchise/runs/:id`                                                            | `frn.view`                                        |
| `DELETE /franchise/runs/:id`                                                         | `frn.run.manage` (مسودة بس) → `{ deleted: true }` |
| `POST /franchise/runs/:id/post`                                                      | `frn.run.post`                                    |
| `POST /franchise/runs/:id/reverse`                                                   | `frn.run.post` — `{ "reason": "..." }`            |

Calculate:

```json
{ "branch_id": "uuid", "period_month": "2026-11" }
```

الرد:

```json
{
  "id": "…",
  "run_no": "FRN-202611-BR02-0001",
  "branch_id": "…",
  "branch_name": "…",
  "branch_code": "…",
  "period_month": "2026-11",
  "currency_code": "JOD",
  "rate_percent": "7.5000",
  "pos_net": "1000.0000",
  "sales_net": "200.0000",
  "net_sales": "1200.0000",
  "fee_amount": "90.0000",
  "status": "draft",
  "journal_entry_id": null,
  "reversal_entry_id": null,
  "reverse_reason": null
}
```

- إعادة الحساب لنفس الفرع والشهر وهو مسودة بتحدّث نفس السجل (ما بتكرر).
- النسبة اللي بتنطبق هي السارية بآخر يوم بالشهر.
- الترحيل: القيد بآخر يوم بالشهر، والفترة المحاسبية لازم تكون مفتوحة. العكس بيصير بتاريخ اليوم.
- الأخطاء: `422 FRN_RATE_MISSING` · `422 FRN_FUTURE_PERIOD` · `409 FRN_RUN_ALREADY_POSTED { run_id }` · `409 FRN_RUN_NOT_DRAFT` · `409 FRN_RUN_NOT_POSTED` · `422 FRN_ACCOUNTS_NOT_SET` · `422 FRN_NOTHING_TO_POST` (الرسوم صفر) · `404 FRN_RUN_NOT_FOUND`.

## 4. شاشات مقترحة

1. **إعدادات الامتياز**: حسابين + جدول نسب لكل فرع امتياز مع زر "نسبة جديدة".
2. **رسوم الامتياز**: فلتر شهر/فرع، زر "احسب"، جدول الـ runs، أزرار ترحيل/حذف/عكس حسب الحالة، ورابط للقيد (`journal_entry_id`).

## 5. ملاحظات

- الصلاحيات الجديدة: `frn.view`, `frn.settings.manage`, `frn.run.manage`, `frn.run.post` (OWNER/GENERAL_MANAGER/CFO كلها، HQ_ACCOUNTANT عرض وحساب، ACCOUNTANT عرض).
- الإيراد بيظهر بالقوائم الموحّدة لأنه بدفتر الأم.
