# خطة المراحل الجاية (Restaurant app)

> مرجع للفريق: شو رح نبني، من أي عقد، وبأي صلاحية. الحالة: ⏳ لسا · 🔨 شغّالين · ✅ خلص.

**العقود المعتمدة (`docs/contracts`):**
- Inventory — Batches, Expiry & FEFO (v1.2)
- Inventory — Costing & Valuation (v1.3)
- # HR — Employees (v1.0، مبدئي)
- Accounting — Core (v1.0)
- Accounting — Reports (v1.1)

**البيانات الحالية تجريبية** وقاعدة البيانات رح تتفرّغ، فما في ترحيل لبيانات قديمة. المخزون اللي ما إله دفعة (`batch_id = null`) بس بينعرض كـ«مخزون قديم».

---

## الصلاحيات المؤكدة (من شاشة الأدوار)

| الموديول | الأكواد |
| --- | --- |
| المخزون (15) | `inv.batch.view` · `inv.batch.block` · `inv.item.configure` · `inv.settings.configure` · `inv.balance.view` · `inv.movement.view` · `inv.movement.create` · `inv.movement.override_fefo` · `inv.valuation.view` · `inv.warehouse_supply_link.view/create` · `inv.warehouse.view/create/update/freeze` |
| المحاسبة (13) | `acc.chart-of-accounts.view/configure` · `acc.account-mapping.configure` · `acc.settings.configure` · `acc.period.view/update/approve` · `acc.journal-entry.view/create/approve/void` · `acc.general-ledger.view` · `acc.trial-balance.view` |
| الموارد البشرية | `hr.employee.view/create/update` (+ Position view/create بدون عقد) |

---

## المرحلة 1 — «حركة جديدة» بالدفعات والتكلفة

| # | الخطوة | الـAPIs | الصلاحيات | الحالة |
| --- | --- | --- | --- | --- |
| 1.1 | الأساس: أنواع الحركة الجديدة، الرد الجديد (`movement_group_id`, `allocations`)، الصلاحيات، 15 خطأ جديد بالـ9 لغات | — | — | ✅ |
| 1.2 | الاستلام: رقم دفعة (مقترح تلقائياً)، تاريخ انتهاء، رقم دفعة المورّد، سعر الوحدة + الإجمالي | `POST /inventory/movements` | `inv.movement.create` | ✅ |
| 1.3 | الصرف والهدر: «تلقائي FEFO» أو اختيار دفعة + سبب عند التجاوز | `GET /inventory/batches?item_id&warehouse_id` | `inv.batch.view`، `inv.movement.override_fefo` | ✅ |
| 1.4 | التسوية: زيادة (دفعة موجودة أو جديدة + سعر اختياري) / نقص (زي الهدر) | `POST /inventory/movements` | `inv.movement.create` | ✅ |
| 1.5 | بطاقة التوزيع بعد الحفظ: من أي دفعة انخصم وكم | الرد `allocations` | — | ✅ |

## المرحلة 2 — شاشات الدفعات والتكلفة

| # | الخطوة | الـAPIs | الصلاحيات | الحالة |
| --- | --- | --- | --- | --- |
| 2.1 | صفحة الدفعات: فلاتر الحالة، «بتنتهي خلال»، الصنف، المستودع، إظهار المنتهية كميتها | `GET /inventory/batches` | `inv.batch.view` | ✅ |
| 2.2 | صفحة الدفعة: التفاصيل، المستودعات، الحركات، إيقاف/تفعيل | `GET /inventory/batches/:id` · `POST …/block` · `POST …/unblock` · `GET /inventory/movements?batch_id` | `inv.batch.view`، `inv.batch.block` | ✅ |
| 2.3 | الصنف: تبويب الدفعات، تبويب القيمة (طبقات التكلفة)، تغيير طريقة التكلفة، «السماح بالسالب» | `GET /inventory/items/:id/valuation` · `PATCH /inventory/items/:id/costing-method` · `POST/PATCH /inventory/items` | `inv.valuation.view`، `inv.item.configure` | ✅ |
| 2.4 | سجل الحركات: عمود الدفعة، تكلفة الوحدة، الإجمالي، السبب، فلتر الدفعة | `GET /inventory/movements` | `inv.movement.view` | ✅ |
| 2.5 | إعدادات المخزون: أيام التنبيه قبل الانتهاء، السماح بالرصيد السالب | `GET/PUT /inventory/settings` | `inv.settings.configure` | ✅ |
| 2.6 | بطاقة «قرب الانتهاء» بالرئيسية | `GET /inventory/batches?status=near_expiry` | `inv.batch.view` | ✅ |

## المرحلة 3 — الموظفين

| # | الخطوة | الـAPIs | الصلاحيات | الحالة |
| --- | --- | --- | --- | --- |
| 3.1 | قائمة الموظفين: بحث، فرع، حالة | `GET /hr/employees` | `hr.employee.view` | ✅ |
| 3.2 | موظف جديد / تعديل | `POST /hr/employees` · `PATCH /hr/employees/:id` | `hr.employee.create`، `hr.employee.update` | ✅ |
| 3.3 | ملف الموظف: الحالة، إنهاء الخدمة، طريقة الحضور | `GET /hr/employees/:id` · `PATCH …` · `PATCH …/attendance-method` | `hr.employee.view/update` | ✅ |

## المرحلة 4 — المحاسبة الأساسية (للإدارة/الأم بس)

| # | الخطوة | الـAPIs | الصلاحيات | الحالة |
| --- | --- | --- | --- | --- |
| 4.1 | التهيئة: شجرة جاهزة أو فاضية، بعدها شهر بداية السنة | `GET accounts/status` · `POST accounts/initialize` · `PUT settings` | `acc.chart-of-accounts.view/configure`، `acc.settings.configure` | ✅ |
| 4.2 | شجرة الحسابات: إضافة فرعي (كود مقترح)، تعديل الاسم، تعطيل/تفعيل | `GET accounts?tree=true` · `GET accounts/next-code` · `POST/PATCH accounts` | `acc.chart-of-accounts.*` | ✅ |
| 4.3 | الحسابات النظامية (الربط): 8 مفاتيح + ربط الفروع | `GET/PUT/DELETE account-mappings` | `acc.account-mapping.configure` | ✅ |
| 4.4 | الإعدادات والفترات: شهر البداية، الاعتماد الذاتي، إقفال/إعادة فتح | `GET/PUT settings` · `GET periods` · `actions/close` · `actions/reopen` | `acc.period.*`، `acc.settings.configure` | ✅ |
| 4.5 | قائمة القيود: تبويبات الحالة، فلاتر | `GET journal-entries` | `acc.journal-entry.view` | ✅ |
| 4.6 | فورم القيد: أسطر، شريط التوازن الحي | `POST/PATCH journal-entries` · `GET accounts?is_postable=true&is_active=true` | `acc.journal-entry.create` | ✅ |
| 4.7 | تفاصيل القيد: تقديم، اعتماد، رفض، عكس، حذف، روابط الأصلي/العكسي | `GET journal-entries/:id` · `actions/*` · `DELETE` | `acc.journal-entry.*` | ✅ |

## المرحلة 5 — التقارير

| # | الخطوة | الـAPIs | الصلاحيات | الحالة |
| --- | --- | --- | --- | --- |
| 5.1 | دفتر الأستاذ: حساب، فترة، فرع، رصيد جاري | `GET /accounting/general-ledger/:accountId` | `acc.general-ledger.view` | ✅ |
| 5.2 | ميزان المراجعة: فترة، فرع، إخفاء الأصفار، «الرئيسية بس»، مؤشر التوازن | `GET /accounting/trial-balance` | `acc.trial-balance.view` | ✅ |

---

## ملاحظات التنفيذ (2026-10-04)

- كل الخطوات اتنفذت على العقود، ونجحت 571 اختبار آلي + فحص يدوي على سيرفر تجريبي (mock).
- **الوظيفة بالموظف:** معروضة «قريبًا» لحد ما يوصل عقد الوظائف.
- **دفتر الأستاذ** بيحتاج كمان `acc.chart-of-accounts.view` عشان قائمة الحسابات.
- **لسا بدون commit** (بانتظار الموافقة).

## الناقص من الباك إند

1. **عقد الوظائف (Positions):** `/hr/positions` و`/hr/org-chart`.
   - مذكور بعقد الموظفين (سطر 8، 105، 266)، وصلاحيات Position موجودة بشاشة الأدوار، بس **ما في ملف عقد**.
   - **الأثر:** ما منقدر نختار وظيفة للموظف ولا نفلتر فيها. منعرض `position_title` من القائمة بس.
2. **دور Accountant:** مبدئي، ما منعتمد عليه. الشاشات بتشتغل حسب الصلاحيات `acc.*` مش حسب اسم الدور.
3. **قيود المخزون التلقائية (Accounting v1.2):** جاية. الشاشات جاهزة تعرض `entry_type: inventory` بدون تعديل.
4. **تكملة HR:** العقود، التأديب، مكوّنات الراتب، الضمان، الوثائق.

## قواعد العمل

- ولا commit بدون موافقة.
- بعد كل خطوة: حالات اختبار (آلية ويدوية) + ربط كل نقطة بالـAPI + الملفات المضافة/المعدّلة.
- كل الـUI من `packages/ui`، كل نص بالـ9 لغات، فاتح وداكن، RTL، موبايل.
- بس اللي بالعقود؛ أي API مش مستخدم بنذكره.
- الأكواد التقنية تلقائية ومخفية.
