# عقد الواجهة — التوصيل: السائقين والمناطق وشركات التوصيل (DLV v1)

**النسخة:** 1.0 — 2026-10-21

> - كل المسارات تحت `/api/v1`.
> - الأخطاء بنفس الشكل: `{ statusCode, code, message, ... }`.
> - المبالغ كنص بأربع خانات (`"1.5000"`)، والتواريخ `YYYY-MM-DD`.
> - **(tenant)** = الصلاحية لازم تكون على مستوى المطعم (الإدارة العامة). الباقي حسب نطاق الفروع.
> - هاد الجزء الأول (الإعدادات). الطلبات والتوزيع والعهدة والتسوية بييجوا مع الـPOS (قسم 9).

---

## 0. الصلاحيات الجديدة

| الصلاحية                                            | لشو                                                 | tenant فقط               |
| --------------------------------------------------- | --------------------------------------------------- | ------------------------ |
| `delivery.zone.view` / `.manage`                    | المناطق                                             | —                        |
| `delivery.zone.override`                            | قبول طلب برا المنطقة أو تحت الحد الأدنى (مع الـPOS) | —                        |
| `delivery.driver.view` / `.manage`                  | السائقين                                            | —                        |
| `delivery.driver.shift.manage`                      | شفتات السائق وحالته                                 | —                        |
| `delivery.provider.view`                            | قراءة الشركات                                       | —                        |
| `delivery.provider.manage`                          | الشركات، الفروع، الشروط                             | ✅                       |
| `delivery.provider.credentials.manage`              | مفاتيح الربط                                        | ✅                       |
| `delivery.commission.view` / `.manage`              | العمولات والمحاكي                                   | `.manage` ✅             |
| `delivery.fee_policy.view` / `.manage`              | تحمّل الرسوم                                        | `.manage` ✅             |
| `delivery.price_list.view` / `.manage` / `.publish` | قوائم أسعار المنصات                                 | `.manage` و`.publish` ✅ |
| `delivery.menu_mapping.view` / `.manage`            | مطابقة الأصناف                                      | `.manage` ✅             |

**على الأدوار الجاهزة:**

| الدور         | الصلاحيات                                                               |
| ------------- | ----------------------------------------------------------------------- |
| المدير العام  | الكل                                                                    |
| مدير النظام   | قراءة الشركات + المفاتيح                                                |
| مدير الفرع    | المناطق (الكل)، السائقين (الكل)، قراءة الشركات وقوائم الأسعار والمطابقة |
| مشرف الوردية  | قراءة المناطق + `override`، قراءة السائقين + الشفتات، قراءة الشركات     |
| المدير المالي | الشركات، العمولات، الرسوم، قوائم الأسعار (مع النشر)                     |
| المحاسب       | قراءة الشركات، العمولات والرسوم (إدارة)، قراءة قوائم الأسعار            |
| المدقق        | كل صلاحيات القراءة                                                      |
| الكاشير       | قراءة المناطق والسائقين والشركات                                        |
| السائق        | قراءة المناطق                                                           |
| مدير المطبخ   | قراءة المطابقة وقوائم الأسعار                                           |

---

## 1. موقع الفرع

على `POST /organization/branches` و`PATCH /organization/branches/:id`:

```json
{ "latitude": 31.9539, "longitude": 35.9106 }
```

- لازم ينبعتوا **مع بعض**، و`null` + `null` بيمسح الموقع.
- latitude بين ‎-90 و90، longitude بين ‎-180 و180، لحد 6 خانات.
- الفرع بيرجّع `latitude` و`longitude` (نص أو `null`).
- مطلوب لمناطق **نصف القطر**.

| الخطأ                         | متى                |
| ----------------------------- | ------------------ |
| `422 BRANCH_COORDINATES_PAIR` | واحد بس منهم انبعت |

---

## 2. السائقين

### الشكل

```json
{
  "id": "...",
  "employee_id": "...|null",
  "employee": { "id": "...", "employee_code": "EMP-001", "full_name": "..." },
  "name": "...",
  "phone": "+962791234567",
  "vehicle_type": "motorcycle|car|bicycle|on_foot",
  "vehicle_plate": "...|null",
  "license_no": "...|null",
  "license_expiry": "2027-05-01|null",
  "license_expired": false,
  "max_concurrent_orders": 3,
  "availability_status": "off_shift|available|on_delivery|on_break|suspended",
  "status_reason": "...|null",
  "status_changed_at": "...",
  "branches": [{ "id": "...", "name": "..." }],
  "open_shift": {
    "id": "...",
    "branch_id": "...",
    "status": "open",
    "started_at": "..."
  },
  "active_orders": 0,
  "notes": null,
  "is_active": true,
  "archived_at": null
}
```

- `active_orders` = 0 لحد ما ييجي التوزيع مع الـPOS.
- `on_delivery` بتنحط من النظام بس (مع الطلبات).

### المسارات

| Method · Path                                                                                                                         | الصلاحية              | ملاحظة                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------- |
| `GET /delivery/drivers?branch_id=&availability_status=&status=active\|archived\|all&license_expired=true\|false&search=&page=&limit=` | `driver.view`         | `{ items, total, page, limit }`. البحث بالاسم والتلفون واللوحة  |
| `GET /delivery/drivers/:id`                                                                                                           | `driver.view`         |                                                                 |
| `POST /delivery/drivers`                                                                                                              | `driver.manage`       |                                                                 |
| `PATCH /delivery/drivers/:id`                                                                                                         | `driver.manage`       |                                                                 |
| `DELETE /delivery/drivers/:id`                                                                                                        | `driver.manage`       | `{ deleted: true }` إذا ما إله شفتات، وإلا `{ archived: true }` |
| `POST /delivery/drivers/:id/restore`                                                                                                  | `driver.manage`       |                                                                 |
| `PATCH /delivery/drivers/:id/availability`                                                                                            | `driver.shift.manage` | `{ availability_status, reason? }`                              |
| `GET /delivery/drivers/:id/shifts?from=&to=`                                                                                          | `driver.view`         |                                                                 |
| `POST /delivery/drivers/:id/shifts`                                                                                                   | `driver.shift.manage` | `{ branch_id, notes? }` ← بيفتح شفت والحالة `available`         |
| `POST /delivery/drivers/:id/shifts/:shiftId/close`                                                                                    | `driver.shift.manage` | `{ notes? }` ← الحالة `off_shift`                               |

**الإضافة:**

```json
{
  "employee_id": "...?",
  "name": "...?",
  "phone": "+962791234567",
  "vehicle_type": "motorcycle",
  "vehicle_plate": "?",
  "license_no": "?",
  "license_expiry": "2027-05-01?",
  "max_concurrent_orders": 3,
  "branch_ids": ["..."],
  "notes": "?"
}
```

- `employee_id` اختياري. إذا انبعت بدون `name`، الاسم بيصير اسم الموظف.
- التلفون **بصيغة دولية** (`+962...`).
- بالتعديل `branch_ids` بيستبدل القائمة، و`employee_id: null` بيفك الربط.

**قواعد الحالة:**

- `available` و`on_break`: لازم يكون في شفت مفتوح.
- `off_shift`: لازم ما يكون في شفت مفتوح (سكّري الشفت).
- `suspended`: لازم `reason`، وما بيقدر يفتح شفت وهو موقوف.
- شفت مفتوح واحد بس للسائق، وبفرع من فروعه.

| الخطأ                                                                              | متى                               |
| ---------------------------------------------------------------------------------- | --------------------------------- |
| `409 DLV_DRIVER_PHONE_DUPLICATE`                                                   | التلفون لسائق ثاني                |
| `409 DLV_DRIVER_EMPLOYEE_DUPLICATE`                                                | الموظف مربوط بسائق ثاني           |
| `404 EMPLOYEE_NOT_FOUND` · `422 DLV_DRIVER_NAME_REQUIRED`                          |                                   |
| `422 INVALID_PHONE`                                                                | مش بصيغة دولية                    |
| `422 DLV_DRIVER_NOT_ON_SHIFT`                                                      | `available` / `on_break` بدون شفت |
| `409 DLV_DRIVER_ON_SHIFT`                                                          | حذف أو `off_shift` والشفت مفتوح   |
| `422 DLV_REASON_REQUIRED`                                                          | إيقاف بدون سبب                    |
| `409 DLV_DRIVER_SUSPENDED`                                                         | فتح شفت لسائق موقوف               |
| `422 DLV_DRIVER_BRANCH_NOT_ALLOWED`                                                | فرع الشفت مش من فروعه             |
| `409 DLV_SHIFT_ALREADY_OPEN` / `DLV_SHIFT_NOT_OPEN` · `404 DLV_SHIFT_NOT_FOUND`    |                                   |
| `409 DLV_DRIVER_ARCHIVED` / `DLV_DRIVER_NOT_ARCHIVED` · `404 DLV_DRIVER_NOT_FOUND` |                                   |

---

## 3. مناطق التوصيل

### الأنواع

| `zone_type`  | الحقل المطلوب        | مثال                                                                                                                                                                                     |
| ------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `polygon`    | `boundary` (GeoJSON) | `{ "type": "Polygon", "coordinates": [[[35.93,31.94],[35.95,31.94],[35.95,31.97],[35.93,31.97],[35.93,31.94]]] }` — **[lng, lat]**، والشكل مسكّر (أول نقطة = آخر نقطة)، 4 نقاط على الأقل |
| `radius`     | `radius_m` (بالمتر)  | من موقع الفرع (لازم يكون محفوظ)                                                                                                                                                          |
| `named_area` | `areas`              | `["الشميساني", "عبدون"]` — المطابقة بتتجاهل التشكيل وأشكال الألف والتاء المربوطة والياء                                                                                                  |

### الرسوم

- `fee_mode: "fixed"` + `base_fee`.
- `fee_mode: "tiered"` + `fee_tiers`:
  ```json
  [
    { "up_to": 10, "fee": 2 },
    { "up_to": null, "fee": 0 }
  ]
  ```
  يعني طلب **أقل من** 10 ← 2، و10 وأكثر ← مجاني. الحدود تصاعدية، وبس آخر شريحة `up_to: null`.
- `min_order_amount` (الحد الأدنى للطلب)، `eta_minutes` (وقت التوصيل)، `priority` (الأعلى بيغلب لما يكون العنوان بأكثر من منطقة).

### المسارات

| Method · Path                                                            | الصلاحية                                        |
| ------------------------------------------------------------------------ | ----------------------------------------------- |
| `GET /delivery/zones?branch_id=&is_active=&status=active\|archived\|all` | `zone.view` ← مصفوفة                            |
| `GET /delivery/zones/:id`                                                | `zone.view`                                     |
| `POST /delivery/zones`                                                   | `zone.manage`                                   |
| `PATCH /delivery/zones/:id`                                              | `zone.manage`                                   |
| `DELETE /delivery/zones/:id`                                             | `zone.manage` ← `{ deleted }` أو `{ archived }` |
| `POST /delivery/zones/resolve`                                           | `zone.view`                                     |

**الإضافة:**

```json
{ "branch_id": "...", "name": "شرق", "zone_type": "polygon", "boundary": { ... },
  "fee_mode": "tiered", "fee_tiers": [ ... ], "min_order_amount": 5, "eta_minutes": 30, "priority": 1 }
```

**الرد** بيزيد: `branch_name`، `currency_code`، و`center` (لمناطق نصف القطر = موقع الفرع، لترسميه على الخريطة).

**التداخل:** منطقتين لنفس الفرع (فعّالات) ما بيتداخلوا أكتر من 1% (حساب تقريبي). ومنطقتين أسماء ما بيشتركوا باسم منطقة.

### تحديد المنطقة من العنوان

`POST /delivery/zones/resolve`

```json
{
  "branch_id": "...",
  "latitude": 31.955,
  "longitude": 35.945,
  "area": "?",
  "order_amount": 8
}
```

- الإحداثيات أو اسم المنطقة. إذا الاثنين انبعتوا، الإحداثيات أولاً.

```json
{ "branch_id": "...", "resolution": "coordinates|area",
  "zone": { "id": "...", "name": "شرق", "zone_type": "polygon", "priority": 2 },
  "currency_code": "JOD", "delivery_fee": "2.0000", "fee_mode": "tiered", "fee_tiers": [...],
  "min_order_amount": "5.0000", "eta_minutes": 30,
  "below_min_order": false, "amount_missing": null,
  "other_matches": [] }
```

- `delivery_fee: null` إذا الرسوم بشرائح وما انبعت `order_amount`.
- `amount_missing` = كم ناقص للحد الأدنى.

| الخطأ                                                                   | متى                                      |
| ----------------------------------------------------------------------- | ---------------------------------------- |
| `422 DLV_BRANCH_LOCATION_REQUIRED`                                      | نصف قطر والفرع بدون موقع                 |
| `422 DLV_RADIUS_REQUIRED` / `DLV_AREAS_REQUIRED`                        | الحقل الناقص                             |
| `422 DLV_INVALID_GEOMETRY { vertex_index? }`                            | الشكل غلط أو مش مسكّر                    |
| `422 DLV_INVALID_FEE_TIERS`                                             | الشرائح مش تصاعدية أو آخر وحدة مش `null` |
| `422 DLV_ZONE_OVERLAP { zone_id, zone_name, overlap_percent \| areas }` | تداخل                                    |
| `422 DLV_ADDRESS_REQUIRED`                                              | resolve بدون إحداثيات ولا اسم            |
| `422 DLV_ADDRESS_OUT_OF_ZONE`                                           | العنوان برا كل المناطق                   |
| `422 CHANNEL_NOT_ENABLED`                                               | الفرع ما عنده قناة `delivery`            |
| `409 DLV_ZONE_ARCHIVED` · `404 DLV_ZONE_NOT_FOUND`                      |                                          |

---

## 4. شركات التوصيل

### الشكل

```json
{
  "id": "...", "code": "TLB", "name": "طلبات",
  "provider_type": "marketplace|fleet|hybrid",
  "integration_mode": "webhook|polling|manual",
  "tax_number": "...", "contact": { "name": "...", "phone": "...", "email": "..." },
  "receivable_account_id": "...", "commission_expense_account_id": "...",
  "credentials": { "api_key": "••••••1234", "webhook_secret": "••••••9876", "rotated_at": "..." },
  "branches": [{ "branch_id": "...", "branch_name": "...", "currency_code": "JOD", "external_store_id": "STORE-77", "is_active": true }],
  "current_terms": { ... } ,
  "notes": null, "is_active": true, "archived_at": null
}
```

- **المفاتيح ما بترجع أبداً.** بس آخر 4 خانات.
- مستخدم الفرع بيشوف بس الشركات المربوطة بفروعه.

### المسارات

| Method · Path                                                                | الصلاحية                                                                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `GET /delivery/providers?is_active=&status=&branch_id=&search=&page=&limit=` | `provider.view`                                                                               |
| `GET /delivery/providers/:id`                                                | `provider.view`                                                                               |
| `POST /delivery/providers` · `PATCH /delivery/providers/:id`                 | `provider.manage` (tenant)                                                                    |
| `DELETE /delivery/providers/:id`                                             | `provider.manage` ← حذف إذا ما إلها إعدادات، وإلا أرشفة                                       |
| `POST /delivery/providers/:id/restore`                                       | `provider.manage`                                                                             |
| `PUT /delivery/providers/:id/branches`                                       | `provider.manage` ← `{ branches: [{ branch_id, external_store_id?, is_active? }] }` (بيستبدل) |
| `GET /delivery/providers/:id/terms`                                          | `provider.view` ← الأحدث أول                                                                  |
| `POST /delivery/providers/:id/terms`                                         | `provider.manage` ← بيرجّع كل الشروط                                                          |
| `DELETE /delivery/providers/:id/terms/:termsId`                              | `provider.manage` ← بيرجّع كل الشروط                                                          |
| `PUT /delivery/providers/:id/credentials`                                    | `provider.credentials.manage` (tenant) ← `{ api_key?, webhook_secret? }`، `null` بيمسح        |

**الحسابات:** `receivable_account_id` حساب **أصول**، و`commission_expense_account_id` حساب **مصاريف**، والاثنين قابلين للترحيل وفعّالين.

**الشروط:**

```json
{
  "settlement_cycle": "weekly|biweekly|monthly",
  "settlement_grace_days": 3,
  "collection_mode": "provider_collects|restaurant_collects",
  "commission_tax_treatment": "taxable|exempt",
  "commission_tax_rate": 16,
  "price_tolerance": 0.01,
  "effective_from": "2026-12-01",
  "notes": "?"
}
```

- أول شروط ممكن تكون بأي تاريخ. اللي بعدها **مش بتاريخ ماضي**، وبعد آخر شروط.
- الشروط الجديدة بتسكّر اللي قبلها (`effective_to` = اليوم اللي قبل).
- بتقدري تحذفي **آخر شروط بس**، وإذا لسا ما بلّشت. اللي قبلها بترجع مفتوحة.
- `current_terms` = الشروط السارية اليوم.
- `price_tolerance` = حد الفرق بين سعر المنصة وسعر القائمة (بيستعمل مع الـPOS).

| الخطأ                                                                                    | متى                                 |
| ---------------------------------------------------------------------------------------- | ----------------------------------- |
| `409 DLV_PROVIDER_CODE_DUPLICATE`                                                        | الكود موجود (بدون تفريق كبير وصغير) |
| `422 DLV_INVALID_ACCOUNT`                                                                | نوع الحساب غلط أو مش قابل للترحيل   |
| `422 DLV_TERMS_BACKDATED` / `DLV_TERMS_DATE_CONFLICT`                                    | تاريخ الشروط                        |
| `409 DLV_TERMS_STARTED` · `404 DLV_TERMS_NOT_FOUND`                                      | حذف شروط بلّشت                      |
| `422 DUPLICATE_BRANCH` · `404 BRANCH_NOT_FOUND`                                          | فروع الشركة                         |
| `422 NOTHING_TO_UPDATE`                                                                  | credentials بدون ولا حقل            |
| `503 DLV_SECRETS_KEY_MISSING`                                                            | مفتاح التشفير مش معرّف بالسيرفر     |
| `409 DLV_PROVIDER_ARCHIVED` / `DLV_PROVIDER_NOT_ARCHIVED` · `404 DLV_PROVIDER_NOT_FOUND` |                                     |

---

## 5. العمولات

### القاعدة

```json
{
  "name": "?",
  "scope_type": "provider|branch|category|menu_item|order_type",
  "scope_id": "...",
  "scope_value": "delivery|pickup",
  "calc_type": "percentage|fixed_amount|tiered|hybrid",
  "rate_percent": 20,
  "fixed_amount": 0.25,
  "tiers": [
    { "up_to": 10, "type": "percent", "value": 5 },
    { "up_to": null, "type": "fixed", "value": 1 }
  ],
  "commission_base": "net_before_tax|gross_after_tax|after_promotions|including_delivery_fee",
  "cap_amount": 1,
  "priority": 0,
  "effective_from": "2026-10-21",
  "effective_to": "?",
  "notes": "?"
}
```

| النطاق                              | `scope_id` / `scope_value`             |
| ----------------------------------- | -------------------------------------- |
| `provider`                          | ولا واحد                               |
| `branch` / `category` / `menu_item` | `scope_id`                             |
| `order_type`                        | `scope_value` = `delivery` أو `pickup` |

| النوع          | المطلوب                                                                  |
| -------------- | ------------------------------------------------------------------------ |
| `percentage`   | `rate_percent`                                                           |
| `fixed_amount` | `fixed_amount` (مرة وحدة للأسطر اللي بتطبّق عليها)                       |
| `hybrid`       | الاثنين                                                                  |
| `tiered`       | `tiers` — **`up_to` شاملة** (≤)، وآخر شريحة `null`. الشريحة نسبة أو مبلغ |

**مين بيغلب على كل سطر (قرارنا، لأن الـSRS مش واضح بالترتيب):**

1. الأدق: صنف ← تصنيف (الأقرب، يعني التصنيف نفسه قبل الأب) ← نوع الطلب ← فرع ← الشركة.
2. بعدين `priority` الأعلى.
3. بعدين `effective_from` الأحدث.

**الأساس:**

- `net_before_tax` = المبلغ.
- `gross_after_tax` = المبلغ + الضريبة.
- `after_promotions` = المبلغ − الخصم.
- `including_delivery_fee` = المبلغ + حصته من رسوم التوصيل.

### المسارات

| Method · Path                                                                       | الصلاحية                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `GET /delivery/providers/:id/commission-rules?scope_type=&as_of=&include_inactive=` | `commission.view`                                             |
| `POST /delivery/providers/:id/commission-rules`                                     | `commission.manage` (tenant)                                  |
| `PATCH /delivery/commission-rules/:ruleId`                                          | `commission.manage` — نفس الحقول ما عدا النطاق، + `is_active` |
| `DELETE /delivery/commission-rules/:ruleId`                                         | `commission.manage`                                           |

القاعدة بترجع مع `scope_label` (اسم الفرع أو التصنيف أو الصنف).

### تحمّل الرسوم

```json
{
  "fee_type": "delivery_fee|promo_discount|service_fee|packaging_fee|small_order_fee|driver_tip",
  "bearer": "restaurant|provider|customer|shared",
  "restaurant_share_percent": 50,
  "campaign_code": "RAMADAN?",
  "campaign_name": "رمضان?",
  "effective_from": "2026-10-21",
  "effective_to": "?"
}
```

- `shared` لازم `restaurant_share_percent`.
- سياسة الحملة (`campaign_code`) بتغلب على العامة لنفس الرسم.

| Method · Path                                                       | الصلاحية                                                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `GET /delivery/providers/:id/fee-policies?as_of=&include_inactive=` | `fee_policy.view`                                                                                  |
| `POST /delivery/providers/:id/fee-policies`                         | `fee_policy.manage` (tenant)                                                                       |
| `PATCH /delivery/fee-policies/:id`                                  | `fee_policy.manage` — `bearer`، `restaurant_share_percent`، `campaign_name`، التواريخ، `is_active` |
| `DELETE /delivery/fee-policies/:id`                                 | `fee_policy.manage`                                                                                |

### المحاكي

`POST /delivery/providers/:id/commission/simulate` — `commission.view`

```json
{
  "branch_id": "?",
  "order_type": "delivery",
  "date": "?",
  "lines": [
    {
      "menu_item_id": "...",
      "amount": 7,
      "tax_amount": 1.12,
      "discount_amount": 1
    },
    { "category_id": "...", "amount": 5 }
  ],
  "delivery_fee": 1.5,
  "fees": [{ "fee_type": "promo_discount", "amount": 2, "campaign_code": "?" }]
}
```

```json
{ "items_total": "13.0000", "currency_code": "JOD",
  "lines": [{ "line_no": 1, "amount": "7.0000", "base": "7.0000",
              "rule": { "id": "...", "scope_type": "category", "calc_type": "hybrid", ... },
              "reason": "category rule (won over 1 other)" }],
  "groups": [{ "rule_id": "...", "line_nos": [1], "base": "7.0000", "commission": "0.9500", "cap_applied": false, "capped_amount": null }],
  "expected_commission": "2.0500",
  "fee_lines": [{ "fee_type": "promo_discount", "amount": "2.0000", "bearer": "shared",
                  "restaurant_amount": "1.0000", "provider_amount": "1.0000", "customer_amount": "0.0000", "policy": {...} }],
  "restaurant_fee_share": "1.0000",
  "expected_net_payout": "9.9500",
  "warnings": ["NO_FEE_POLICY_SERVICE_FEE"] }
```

- **الصافي** = المجموع − العمولة − حصة المطعم من الرسوم (الإكرامية مش محسوبة).
- `warnings`: `NO_RULE_LINE_n` (سطر بدون قاعدة) و`NO_FEE_POLICY_<TYPE>`.

| الخطأ                                                            | متى                                        |
| ---------------------------------------------------------------- | ------------------------------------------ |
| `422 DLV_INVALID_SCOPE`                                          | النطاق ناقص أو غلط                         |
| `422 DLV_INVALID_COMMISSION`                                     | حقول النوع ناقصة أو الشرائح غلط            |
| `422 DLV_COMMISSION_RULE_CONFLICT { rule_id, rule_name }`        | نفس النطاق ونفس `priority` وتواريخ متداخلة |
| `422 DLV_SHARE_REQUIRED`                                         | `shared` بدون نسبة                         |
| `422 DLV_FEE_POLICY_CONFLICT { policy_id }`                      | نفس الرسم والحملة بتواريخ متداخلة          |
| `422 INVALID_DATE_RANGE`                                         | `effective_to` قبل `effective_from`        |
| `422 MENU_ITEM_NOT_FOUND { line_no }`                            | بالمحاكي                                   |
| `404 DLV_COMMISSION_RULE_NOT_FOUND` / `DLV_FEE_POLICY_NOT_FOUND` |                                            |

---

## 6. قوائم أسعار المنصات

### الفكرة

- قائمة لكل شركة: **عامة** (بدون `branch_id`) أو **لفرع** (الفرع لازم يكون مربوط بالشركة).
- عملة قائمة الفرع = عملة الفرع. العامة بعملة المطعم أو أي عملة مستعملة.
- **سعر الأساس** = سعر قناة `delivery` (نفس ترتيب أسعار المينو بالفرع).
- بعدين الزيادة: `percent` (على الأصناف والكومبو والإضافات)، `amount` (على الأصناف والكومبو بس)، `none`. بعدين التقريب لأقرب `rounding_step`.
- **الإضافة اللي بتنقّص السعر** (مثلاً «صغير» ‎-0.25) بتضل سالبة على المنصة (‎-0.30 مع 20%).
- أصناف السعر المفتوح ما بتنحط. الإضافات بس بالقوائم اللي بعملة المطعم.
- الحالة: `draft` ← `published` ← `archived`. مسودة وحدة ومنشورة وحدة لكل شركة × فرع.

### المسارات

| Method · Path                                                                                                               | الصلاحية                                                        |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `GET /delivery/providers/:id/price-lists?branch_id=&status=`                                                                | `price_list.view`                                               |
| `POST /delivery/providers/:id/price-lists`                                                                                  | `price_list.manage` (tenant) ← مسودة                            |
| `GET /delivery/price-lists/:listId`                                                                                         | `price_list.view`                                               |
| `PATCH /delivery/price-lists/:listId`                                                                                       | `price_list.manage` (مسودة بس)                                  |
| `DELETE /delivery/price-lists/:listId`                                                                                      | `price_list.manage` (مسودة بس)                                  |
| `POST /delivery/price-lists/:listId/generate`                                                                               | `price_list.manage`                                             |
| `GET /delivery/price-lists/:listId/items?kind=item\|combo\|modifier&overridden=&orphaned=&below_base=&search=&page=&limit=` | `price_list.view`                                               |
| `PATCH /delivery/price-lists/:listId/items/:rowId`                                                                          | `price_list.manage` ← `{ price }`، `null` = يرجع للمحسوب        |
| `DELETE /delivery/price-lists/:listId/items/:rowId`                                                                         | `price_list.manage` ← يشيل سطر من المسودة                       |
| `POST /delivery/price-lists/:listId/publish`                                                                                | `price_list.publish` (tenant) ← `{ confirm_below_base? }`       |
| `POST /delivery/price-lists/:listId/new-version`                                                                            | `price_list.manage` ← مسودة جديدة منسوخة (مع التعديلات اليدوية) |

**الإضافة:**

```json
{
  "branch_id": "?",
  "name": "طلبات عام",
  "markup_mode": "percent",
  "markup_percent": 15,
  "markup_amount": "?",
  "rounding_step": 0.05,
  "currency_code": "?",
  "effective_from": "?"
}
```

**القائمة:**

```json
{
  "id": "...",
  "provider_id": "...",
  "provider_name": "طلبات",
  "branch_id": null,
  "branch_name": null,
  "name": "...",
  "markup_mode": "percent",
  "markup_percent": "15.0000",
  "markup_amount": "0.0000",
  "rounding_step": "0.0500",
  "currency_code": "JOD",
  "status": "draft",
  "version_no": 3,
  "effective_from": "2026-10-21",
  "generated_at": "...",
  "published_at": null,
  "counts": { "items": 2, "combos": 1, "modifiers": 2, "overrides": 0 }
}
```

**السطر:**

```json
{
  "id": "...",
  "kind": "item|combo|modifier",
  "menu_item_id": "...",
  "combo_id": null,
  "modifier_option_id": null,
  "name": "برغر كلاسيك",
  "names": { "ar": "...", "en": "..." },
  "group_name": null,
  "base_price": "4.0000",
  "price": "4.8000",
  "is_override": false,
  "is_orphaned": false,
  "below_base": false
}
```

**التوليد** بيرجّع `{ price_list, summary }`:

```json
{
  "items": 2,
  "combos": 1,
  "modifiers": 2,
  "overrides_kept": 1,
  "orphaned": 0,
  "open_price_skipped": 1,
  "missing_price": [{ "kind": "item", "id": "...", "name": "..." }],
  "modifiers_skipped_currency": false
}
```

- التعديل اليدوي (`is_override`) **ما بينداس** لما تعيدي التوليد.
- **السطر اليتيم** (`is_orphaned`): الصنف أو الكومبو أو الإضافة انطفى أو انأرشف أو صار سعر مفتوح. السطر بيضل بالقائمة وبيمنع النشر لحد ما تشيليه أو ترجعي تفعّلي الصنف.
- **أقل من سعر المطعم** (`below_base`): النشر بيرفض لحد ما تبعتي `confirm_below_base: true` (مثلاً عرض مقصود). الإضافات السالبة اللي كبرت بالنسبة ما بتنحسب.
- النشر: المنشورة القديمة بتصير `archived`. وإذا `effective_from` بالماضي بيصير اليوم.
- التعديل بعد النشر: `new-version` ← عدّلي ← انشري.

| الخطأ                                                            | متى                             |
| ---------------------------------------------------------------- | ------------------------------- |
| `422 DLV_PROVIDER_BRANCH_NOT_LINKED`                             | الفرع مش مربوط بالشركة          |
| `422 DLV_CURRENCY_MISMATCH`                                      | عملة قائمة الفرع غير عملة الفرع |
| `422 CURRENCY_NOT_USED`                                          | عملة ما في فرع بيستعملها        |
| `422 DLV_MARKUP_REQUIRED`                                        | نسبة أو مبلغ ناقص               |
| `409 DLV_DRAFT_EXISTS`                                           | في مسودة لنفس الشركة والفرع     |
| `409 DLV_PRICE_LIST_NOT_DRAFT` / `DLV_PRICE_LIST_IS_DRAFT`       |                                 |
| `422 DLV_PRICE_LIST_EMPTY`                                       | نشر قبل التوليد                 |
| `422 DLV_PRICE_LIST_ORPHANED { items }`                          | في أسطر يتيمة                   |
| `422 DLV_PRICE_BELOW_BASE { items }`                             | أسعار أقل من المطعم بدون تأكيد  |
| `422 DLV_NEGATIVE_PRICE`                                         | سعر سالب لصنف أو كومبو          |
| `404 DLV_PRICE_LIST_NOT_FOUND` / `DLV_PRICE_LIST_ITEM_NOT_FOUND` |                                 |

`items` بالأخطاء: `[{ id, kind, name, base_price, price }]`.

---

## 7. مطابقة أصناف المنصة

### كتالوج المنصة

| Method · Path                                                                | الصلاحية                       |
| ---------------------------------------------------------------------------- | ------------------------------ |
| `GET /delivery/providers/:id/catalog?branch_id=&kind=item\|modifier&search=` | `menu_mapping.view`            |
| `PUT /delivery/providers/:id/catalog`                                        | `menu_mapping.manage` (tenant) |

```json
{
  "branch_id": "?",
  "kind": "item",
  "replace": false,
  "entries": [{ "code": "T-100", "name": "برغر كلاسيك", "price": 4.6 }]
}
```

- بيضيف الجديد وبيحدّث الموجود بالكود. `replace: true` بيشيل الأكواد اللي مش بالملف.
- الرد `{ added, updated, removed }`. لحد 5000 سطر.
- استيراد CSV بالواجهة: حوّليه لـ JSON وابعتيه.

### الاقتراحات

`POST /delivery/providers/:id/menu-mappings/suggest` — `menu_mapping.view` — `{ branch_id?, kind? }`

```json
[{ "catalog_id": "...", "provider_code": "T-100", "provider_name": "برغر كلاسيك",
   "best": { "target_type": "menu_item|combo|modifier_option", "target_id": "...", "name": "...", "score": 1 },
   "alternatives": [ ... ] }]
```

- بس لأكواد مش مطابقة، والتشابه ≥ 0.85 (بكل لغات أسماء المينو).
- عند التأكيد ابعتي `similarity_score` مع المطابقة.

### المطابقات

| Method · Path                                                                                 | الصلاحية                             |
| --------------------------------------------------------------------------------------------- | ------------------------------------ |
| `GET /delivery/providers/:id/menu-mappings?branch_id=&kind=&status=active\|void\|all&search=` | `menu_mapping.view`                  |
| `POST /delivery/providers/:id/menu-mappings`                                                  | `menu_mapping.manage` (tenant)       |
| `DELETE /delivery/menu-mappings/:mappingId`                                                   | `menu_mapping.manage` ← بتصير `void` |
| `GET /delivery/providers/:id/menu-mappings/coverage?branch_id=`                               | `menu_mapping.view`                  |

```json
{
  "branch_id": "?",
  "kind": "item",
  "provider_code": "T-400",
  "provider_name": "?",
  "mapping_type": "one_to_one|composite",
  "components": [
    { "menu_item_id": "...", "quantity": 4 },
    { "combo_id": "...", "quantity": 1 }
  ],
  "modifier_option_id": "(للإضافات)",
  "similarity_score": 0.92
}
```

- `one_to_one`: مكوّن واحد كميته 1 (صنف أو كومبو).
- `composite`: وجبة المنصة = أكتر من مكوّن أو كمية أكتر من 1.
- `kind: "modifier"`: `modifier_option_id` بس، بدون مكوّنات.
- **المطابقة ما بتتعدل.** ألغيها واعملي وحدة جديدة. المطابقة بدون فرع بتطبّق على كل الفروع، وتبعت الفرع بتغلب.

**المطابقة:**

```json
{
  "id": "...",
  "kind": "item",
  "provider_code": "T-400",
  "provider_name": "وجبة عائلية",
  "mapping_type": "composite",
  "match_source": "manual|suggested_confirmed",
  "similarity_score": null,
  "status": "active|void",
  "components": [
    {
      "menu_item_id": "...",
      "combo_id": null,
      "name": "...",
      "quantity": "4.0000",
      "status": "active",
      "archived": false
    }
  ],
  "modifier_option": null,
  "broken": false
}
```

**التغطية:**

```json
{ "catalog_total": 4, "mapped": 3,
  "catalog_unmapped": [ ...أصناف المنصة بدون مطابقة ],
  "broken": [ ...مطابقات لصنف مطفي أو مؤرشف ],
  "system_not_on_platform": [{ "target_type": "menu_item|combo", "id": "...", "name": "..." }] }
```

| الخطأ                                                        | متى                                       |
| ------------------------------------------------------------ | ----------------------------------------- |
| `422 DLV_CATALOG_DUPLICATE_CODE { line_no }`                 | كود مكرر بالملف                           |
| `422 DLV_INVALID_MAPPING`                                    | المكوّنات أو النوع غلط، أو الصنف مش فعّال |
| `409 DLV_MAPPING_DUPLICATE`                                  | الكود مطابق. ألغي القديمة أول             |
| `409 DLV_MAPPING_ALREADY_VOID` · `404 DLV_MAPPING_NOT_FOUND` |                                           |
| `422 DLV_PROVIDER_BRANCH_NOT_LINKED`                         |                                           |

---

## 8. اقتراح للواجهة

- **الفرع:** حقلين موقع (أو اختيار من الخريطة).
- **السائقين:** قائمة بفلتر الحالة والرخصة المنتهية. زر فتح أو تسكير شفت. تغيير الحالة مع سبب للإيقاف.
- **المناطق:** خريطة لكل فرع (رسم شكل، دائرة من الفرع، أو قائمة أسماء). محرر شرائح، وعرض خطأ التداخل مع اسم المنطقة.
- **الشركة:** تبويبات (البيانات، الفروع، الشروط كخط زمني، المفاتيح مخفية مع زر تغيير).
- **العمولات:** جدول القواعد بـ `scope_label`، والمحاكي بيعرض لكل سطر أي قاعدة غلبت وليش (`reason`).
- **قوائم الأسعار:** شبكة فيها عمود سعر المطعم وسعر المنصة والفرق بالنسبة، مع تمييز اليدوي واليتيم والأقل. والنشر بيعرض نافذة تأكيد إذا رجع `DLV_PRICE_BELOW_BASE`.
- **المطابقة:** شاشة الاقتراحات (قبول أو رفض)، وشاشة التغطية بثلاث قوائم.

---

## 9. مؤجّل (رح ييجي لاحقاً)

**مع الـPOS:**

- طلبات التوصيل ودورة حياتها، وإدخال طلب منصة يدوياً بأسعار القائمة.
- قبول أو رفض طلب المنصة، والإلغاء.
- التوزيع على السائقين، والتجميع، ووقت الخدمة (SLA)، والتوصيل الفاشل.
- `active_orders` وحالة `on_delivery` للسائق.
- عهدة الكاش مع السائق وتسويتها (`DLV_UNSETTLED_FLOAT`).
- `delivery.zone.override` (قبول برا المنطقة أو تحت الحد الأدنى).
- **الـWebhooks:** استقبال الطلبات، التحقق من التوقيع، فترة سماح 15 دقيقة للمفتاح القديم بعد التغيير، و`price_mismatch` حسب `price_tolerance`.
- حفظ لقطة قاعدة العمولة مع كل طلب، وإعادة الاحتساب (`delivery.commission.recalculate`).

**مع المحاسبة والـPOS:** مطابقة كشوفات المنصات والتسوية والفروقات (FR-DLV-018 لـ 028).

**بآخر المشروع:**

- سجل التدقيق (`audit_log`) لكل التغييرات بالموديول.
- حدود الباقات (`max_delivery_providers`، `max_price_lists`).
- مسار موافقة قبل نشر قائمة الأسعار (اختياري بالـSRS).
- التوليد بالخلفية للقوائم فوق 20000 سطر.
