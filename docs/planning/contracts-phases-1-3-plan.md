# خطة تنفيذ العقود الجديدة: تفصيل المراحل 1–3

> **الملف:** رح ينحفظ بالمشروع باسم `docs/planning/contracts-phases-1-3-plan.md`.
> **العقود المصدر:**
> - `Inventory Completion … v1.5` (العقد B)
> - `# Accounting — Inventory Postings & Suppliers` v1.2 (العقد A)
>
> **قواعد ثابتة:**
> - **الواجهة:**
>   - كل المكوّنات من `packages/ui`.
>   - كل النصوص بالتسع لغات.
>   - تشتغل بالفاتح والداكن، وRTL، وعلى الموبايل.
> - **العقد والصلاحيات:**
>   - الالتزام بالعقد بالحرف.
>   - الأكواد التقنية مخفية.
>   - كل زر محكوم بـ`useCan`.
> - **الشغل:**
>   - اختبارات وتقرير بعد كل مرحلة.
>   - **ما في commit بدون موافقة.**

## السياق
- وصلنا 4 عقود جداد: مخزون (v1.5)، وموردين وقيود (v1.2)، وHR وحضور (v1.0)، وإجازات ورواتب (v1.1).
- الخارطة الكاملة 9 مراحل. هالملف بيفصّل **أول 3 مراحل** بس، لأنهم:
  - العاجل: الاستلام رح ينكسر بدون رف.
  - الأساس اللي بيعتمد عليه الباقي.
- المراحل 4–9 بينفصّلوا بعدين بملف لحالهم.

| # | المرحلة | العقد |
|---|---|---|
| **1** | الرفوف والمستودعات النظامية + تعديل فورم الحركة | B §1 |
| **2** | الموردين وقيود المخزون | A |
| **3** | سندات الإدخال والإخراج + إدارة الأنواع | B §5 |
| 4 | الجرد + إعادة الطلب | B §2–3 |
| 5 | التحويلات | B §4 |
| 6 | الهيكل التنظيمي (أقسام، مسميات، ربط مستخدم) | C §2–4 |
| 7 | الوثائق والعقود | C §5–6 |
| 8 | الحضور والورديات والبصمة | C §7–11 |
| 9 | الإجازات والانضباط والكشف الشهري والرواتب | D |

---

# المرحلة 1: الرفوف والمستودعات النظامية

**الهدف:**
- كل بضاعة تكون معروفة على أي رف.
- فورم الحركة يرجع يشتغل مع السيرفر الجديد، لأنه الاستلام صار بده رف.

### 1.1 المستودع: نوع التخزين والنظامي
- **الأنواع واللوجيك:**
  - **`warehouses.types.ts`:** بنضيف `storage_kind` و`is_system` للـDTO والنوع. والثوابت هي `STORAGE_KINDS = general | cold_storage | freezer | kitchen_prep` و`SYSTEM_STORAGE_KINDS = in_transit | scrap`.
  - **`warehouse-logic.ts`:**
    - `mapWarehouse` بيقرا الحقلين الجداد.
    - الفورم بيصير فيه `storageKind`، والافتراضي `general`.
    - الحقل بيروح مع الإنشاء، ومع `buildWarehousePatch` إذا تغيّر.
    - دالة جديدة `selectableWarehouses(list)` بترجع المستودعات اللي `!isSystem`.
- **فلترة القوائم:** `use-inventory-lookups.ts` بيرجع `warehouses` (الكل) و`selectableWarehouses` (بدون النظاميين). بنستعمل `selectableWarehouses` بكل قوائم الاختيار:
  - `WarehouseCombobox` بـ`MovementSheet`.
  - `SupplyLinkSheet`.
  - فلاتر السجل والأرصدة والدفعات بيضل فيها النظاميين، لأنه منطقي نشوف رصيد «بالطريق».
- **الواجهة:**
  - **`WarehousesListPage` و`WarehouseDetailPage`:** شارة «نظامي» من `StatusBadge`. بنخفي «تعديل» و«تجميد» و«حركة جديدة» للنظامي، وبنعرض سطر توضيح شو هاد المستودع.
  - **`use-warehouse-actions.tsx`:** ما بيطلع تعديل ولا تجميد إذا `isSystem`.
  - **`WarehouseFormSheet`:** بنضيف `SelectableCardGroup` أو `Select` لنوع التخزين، مع أيقونة لكل نوع.
- **الأخطاء:**
  - `SYSTEM_WAREHOUSE_LOCKED`
  - `WAREHOUSE_FROZEN`
  - `WAREHOUSE_HAS_OPEN_COUNT` (لما نفك التجميد)

### 1.2 رفوف المستودع
- **ملفات جديدة** بـ`features/inventory/locations/`:
  - `locations.types.ts`: `LocationDto` و`Location`، و`LocationBalanceDto` و`LocationBalance`، و`DefaultLocationDto`.
  - `locations-logic.ts`:
    - `mapLocation`
    - `normalizeLocationCode` (capital، و`[A-Z0-9._-]`، لحد 30)
    - `locationFormSchema` (code، name لحد 100)
    - `buildLocationPatch`
    - `groupBalancesByLocation`
  - `locations.api.ts`:
    - `listLocations(warehouseId, includeInactive)`
    - `createLocation`
    - `updateLocation` (PATCH `/inventory/locations/:id`)
    - `listLocationBalances(params)`
    - `get/set/deleteDefaultLocation`
    - `createRelocation(body, idempotencyKey)`
  - `locations.queries.ts`: الـhooks والمفاتيح. أي نقل أو حركة بيعمل invalidate للأرصدة.
- **تبويب جديد «الرفوف»** بـ`WarehouseDetailPage`، والصلاحية `inv.warehouse.view`:
  - **الجدول:** الكود، والاسم، والكمية على الرف، والحالة.
  - **الأزرار:** «إضافة رف» و«تعديل» و«توقيف/تفعيل»، بصلاحية `inv.warehouse.update`.
  - **مكوّنات:** `LocationFormSheet`، و`DeactivateLocationDialog` اللي بيعالج `LOCATION_HAS_STOCK` ومعه رابط «انقل البضاعة».
  - **حالة فاضية:** «هالمستودع ما إله رفوف، والاستلام ما رح يشتغل قبل ما تعرّف رف» مع زر إضافة.
  - **الأخطاء:** `LOCATION_CODE_DUPLICATE`، `LOCATION_HAS_STOCK`، `LOCATION_NOT_FOUND`، `NOTHING_TO_UPDATE`.
- **تبويب جديد «الرصيد حسب الرف»**، بصلاحية `inv.balance.view`:
  - **المصدر:** `GET /inventory/location-balances?warehouse_id=`.
  - **الفلاتر:** فلتر رف، ونطلع «غير محدد» كخيار خاص (`unassigned=true`)، وفلتر صنف، و«إظهار الصفر».
  - **العرض:** مجمّع حسب الرف، والسطر فيه الصنف والدفعة والصلاحية والكمية.
  - **البضاعة غير الموزّعة:** بتطلع بسطر «غير محدد» وجنبها زر **«نقل لرف»**.

### 1.3 النقل بين رفّين (`RelocationSheet`)
- **المصدر:** `POST /inventory/relocations` مع `Idempotency-Key`، بصلاحية `inv.movement.create`.
- **الحقول:**
  - الصنف والمستودع، وبيكونوا معبّايين إذا فتحنا الشيت من الرصيد.
  - من رف، ويشمل «غير محدد».
  - لرف، وما بيطلع فيه رف المصدر.
  - الدفعة اختيارية (FEFO).
  - الكمية والوحدة، والسبب.
- **النتيجة:** نفس `MovementResultSheet` بنوع `transfer`، ومن غير قيد.
- **الأخطاء:** `SAME_LOCATION`، `INSUFFICIENT_STOCK`، `LOCATION_INACTIVE`، `LOCATION_NOT_IN_WAREHOUSE`.

### 1.4 الرف الافتراضي للصنف
- **مكانه:** قسم جديد «الرفوف الافتراضية» جوا تبويب `overview` بـ`ItemDetailPage`، أو تبويب `locations` إذا ما زبط بالـoverview.
- **المحتوى:** جدول لكل مستودع (رفه الافتراضي) مع «تعيين/تغيير» و«إزالة»، بصلاحية `inv.item.configure`.
- **الـendpoints:** `GET`، `PUT`، `DELETE /inventory/items/:itemId/default-locations…`.

### 1.5 فورم الحركة (أهم تعديل)
- **`stock.types.ts`:**
  - `NewMovementRequestDto` بيصير فيه `location_id?`.
  - `AllocationDto` بيصير فيه `location_id`، و`Allocation.locationId`.
  - `MovementDto` بيصير فيه `location_id` إذا رجع.
- **`stock-logic.ts`:**
  - **حقل جديد بالـschema:** `locationId`.
  - **القاعدة** (`locationRule(type, adjustment, hasDefault)`):
    - للاستلام والتسوية بالزيادة: إجباري، إلا إذا للصنف رف افتراضي بالمستودع.
    - للصرف والهدر والتسوية بالنقص: اختياري، وفاضي يعني «كل الرفوف (FEFO)».
  - **`toCreateMovementRequest`:** بيبعت `location_id` بس إذا انختار.
- **`MovementSheet.tsx`:**
  - بعد المستودع بينضاف `LocationCombobox`، وبيتعبّى بالرف الافتراضي إذا موجود.
  - إذا المستودع ما إله رفوف بيطلع تنبيه، ومعه رابط لتبويب الرفوف.
- **`MovementResultSheet`:** بيعرض رف كل سطر.
- **عكس النقل:**
  - **`canReverse`:** بيرجّع false لـ`transfer` (هاد موجود أصلًا). وبنتأكد إنه زر العكس ما بيطلع على حركات النقل الجديدة.
  - **الخطأ:** `TRANSFER_REVERSAL_NOT_ALLOWED`.
- **`StockLedgerPage` و`ItemMovementsTab`:** عامود أو سطر للرف.
- **الأخطاء الجديدة:**
  - `LOCATION_REQUIRED`
  - `WAREHOUSE_HAS_NO_LOCATIONS`
  - `LOCATION_NOT_IN_WAREHOUSE`
  - `LOCATION_INACTIVE`
  - `SYSTEM_WAREHOUSE_LOCKED`
  - `TRANSFER_REVERSAL_NOT_ALLOWED`

### الاختبارات (`locations.logic.test.ts` + تحديث `inventory.logic.test.ts`)
- **الرفوف والمستودعات:**
  - `normalizeLocationCode("a 01")` بترجع `A-01`، والطول ≤ 30.
  - `selectableWarehouses` بتشيل النظاميين.
  - `groupBalancesByLocation` بتحط «غير محدد» آخر شي.
- **`locationRule`:** بنجرّب كل الأنواع، مع رف افتراضي وبدونه.
- **`toCreateMovementRequest`:** بيبعت `location_id` بس إذا انختار.
- **`server-errors`:** الأكواد الجديدة معروفة.

### الـAPIs المستخدمة بالمرحلة 1
| الشي | الـendpoint |
|---|---|
| المستودع | `GET/POST/PATCH /inventory/warehouses` (`storage_kind`، `is_system`) |
| الرفوف | `GET/POST /inventory/warehouses/:id/locations` · `PATCH /inventory/locations/:id` |
| الرف الافتراضي | `GET/PUT /inventory/items/:id/default-locations` · `DELETE …/:warehouseId` |
| الرصيد حسب الرف | `GET /inventory/location-balances` |
| النقل بين رفّين | `POST /inventory/relocations` |
| الحركة | `POST /inventory/movements` (`location_id`) |

---

# المرحلة 2: الموردين وقيود المخزون

**الهدف:**
- كل شراء يكون من مورد إله حساب ذمم.
- كل حركة يكون إلها قيد ظاهر ومربوط.
- شاشات المحاسبة تتعامل صح مع القيود التلقائية.

### 2.1 قسم «المشتريات» وشاشة الموردين
- **التنقّل:**
  - **`feature.types.ts`:** بنضيف `"purchasing"` لـ`NAVIGATION_SECTIONS`.
  - **`feature-registry.tsx`:** بنضيف `suppliers` (`purchasing/suppliers`) و`supplier-detail` (`purchasing/suppliers/:supplierId`، مخفي).
- **ملفات جديدة** بـ`features/purchasing/`:
  - `purchasing-permissions.ts` (`PUR.supplierView/Create/Update`)
  - `suppliers.types.ts` / `supplier-logic.ts`:
    - `mapSupplier`
    - `supplierFormSchema`:
      - الاسم ≤ 200
      - الرقم الضريبي ≤ 50
      - الهاتف ≤ 30
      - إيميل صحيح
      - مدة الدفع 0–365
      - الفئة ≤ 50
    - `buildSupplierPatch` (`null` بيفضّي الحقل)
    - `supplierStatusActions(status)`
  - `suppliers.api.ts`، `suppliers.queries.ts`
  - `SuppliersListPage.tsx`:
    - البحث (كود، اسم، هاتف، رقم ضريبي) وفلتر الحالة.
    - الأعمدة: الاسم، الهاتف، مدة الدفع، الحالة، حساب الذمم.
  - `SupplierDetailPage.tsx`:
    - البيانات، والحالة، وسبب الحظر.
    - زر **«كشف الحساب»** بيفتح دفتر الأستاذ لـ`payable_account_id`.
    - إذا `payable_account_id = null` بيطلع «الحساب بينعمل بعد تهيئة المحاسبة».
  - `components/SupplierFormSheet.tsx`، `SupplierStatusDialogs.tsx` (توقيف، تفعيل، حظر مع سبب إجباري)، `SupplierStatusBadge`.
- **الكود `SUP-0001`:** بيتولّد من السيرفر. بنعرضه نص ثانوي صغير لأنه رقم مرجعي للمستخدم، مش كود تقني.
- **الأخطاء:**
  - `SUPPLIER_NOT_FOUND`
  - `SUPPLIER_TAX_NO_DUPLICATE`
  - `BLACKLIST_REASON_REQUIRED`
  - `PARENT_ACCOUNT_HAS_ENTRIES`
  - `ACCOUNT_MAPPING_MISSING`

### 2.2 المورد بفورم الاستلام
- **`stock-logic.ts`:**
  - **حقول جديدة:** `sourceMode: "supplier" | "opening"` و`supplierId`.
  - **القاعدة:** إذا اخترنا «من مورد» لازم نختار مورد.
  - **الإرسال:** `supplier_id` بينبعت مع `receive` بس.
- **`MovementSheet.tsx`:** للاستلام بس، بيطلع `SelectableCardGroup` فيه «من مورد» و«رصيد افتتاحي (بدون مورد)»:
  - **من مورد:** Combobox من `GET /purchasing/suppliers?status=active`.
  - **رصيد افتتاحي:** ملاحظة «للبضاعة الموجودة أول مرة بس».
  - **الصلاحية:** إذا ما في `pur.supplier.view`، بنخفي خيار المورد.
- **الأخطاء:** `SUPPLIER_BLACKLISTED` (مع السبب)، `SUPPLIER_INACTIVE`.

### 2.3 روابط القيود من المخزون
- **`stock.types.ts` و`mapMovementGroup`:** بنضيف `journalEntry: {id, entryNumber} | null`.
- **`MovementResultSheet`:** رابط «القيد المحاسبي JE-…» بيفتح `accounting/journal-entries/:id`. بيطلع بس مع صلاحية عرض القيود.
- **أخطاء محاسبية بفورم الحركة** (بتطلع بـ`FormAlertBox` ومعها رابط لصفحة الربط):
  - `ACCOUNT_MAPPING_MISSING` (مع `mapping_key` المترجم)
  - `ACCOUNT_NOT_POSTABLE`
  - `PERIOD_CLOSED` / `PERIOD_LOCKED`

### 2.4 شاشات المحاسبة
- **`accounting.types.ts`:** `ENTRY_TYPES` بيصير فيه `payroll` كمان، تحضيرًا للمرحلة 9.
- **`entryActions`:** العكس مسموح بس إذا `posted` و`type === "manual"`.
- **`JournalEntryDetailPage`:**
  - لقيد `inventory` بيطلع زر «اعكس الحركة من المخزون». بيفتح سجل الحركات مفلتر بـ`source_event_id` (`movement_group_id`).
  - **سؤال:** هل في فلتر `group_id` بسجل الحركات بالعقد؟ إذا ما في، الرابط بيروح على صفحة الصنف.
  - **الخطأ:** `SOURCE_ENTRY_CANNOT_BE_REVERSED`.
- **`JournalEntriesPage`:** فلتر النوع موجود، بس بنتأكد إنه «مخزون» مترجم بالتسع لغات.
- **`AccountMappingsPage`:**
  - لمفتاح `accounts_payable` بس، بنسمح باختيار حساب أب من الخصوم وفعّال، عن طريق prop جديد لـ`AccountPicker` اسمه `allowParents`.
  - **الخطأ:** `INVALID_PAYABLE_ACCOUNT`.
  - **مفاتيح جديدة بالترجمة:** `salaries_expense`، `social_security_payable`، `salaries_payable`. ما بيضر نترجمهم من هلأ.
- **شجرة الحسابات (اتفاقنا السابق):**
  - **`AccountingSetup`:** ما في خيار مختار افتراضيًا، والزر معطّل لحد ما يختار المستخدم.
  - **ديالوج تأكيد:** «هالخطوة ما بترجع».

### الاختبارات (`suppliers.logic.test.ts` + تحديث اختبارات المخزون والمحاسبة)
- **فورم المورد:** الـschema، والـpatch (`null` بيفضّي).
- **مصفوفة حالات المورد:**
  - الفعّال بيتوقّف أو بينحظر.
  - المحظور بيتفعّل.
- **فورم الاستلام:**
  - `supplier_id` بينبعت مع `receive` بس.
  - «رصيد افتتاحي» ما بيبعت الحقل.
- **`entryActions`:**
  - `inventory` و`reversal` و`payroll` ما إلهم عكس.
  - `manual` إله عكس.
- **`mapMovementGroup`:** بيقرا `journal_entry`.

### الـAPIs المستخدمة بالمرحلة 2
| الشي | الـendpoint |
|---|---|
| الموردين | `GET/POST /purchasing/suppliers` · `GET/PATCH /purchasing/suppliers/:id` |
| كشف حساب المورد | `GET /accounting/general-ledger/:payable_account_id` |
| الاستلام بمورد | `POST /inventory/movements` (`supplier_id`) |
| رابط القيد | `journal_entry.id` → `GET /accounting/journal-entries/:id` |
| ربط ذمم الموردين | `PUT /accounting/account-mappings/accounts_payable` |

---

# المرحلة 3: سندات الإدخال والإخراج

**الهدف:**
- بدل حركة حركة، المستخدم بيعمل **سند فيه كذا صنف**.
- السند بيكون إله نوع: صرف للمطبخ، أو ضيافة، أو شراء…
- بيترحّل مرة وحدة، كله أو ولا إشي، مع قيوده.

### 3.1 إدارة أنواع السندات (للأونر)
- **التنقّل:** صفحة إعدادات جديدة `settings/voucher-types` بقسم `settings`، بصلاحية `inv.voucher_type.manage`.
- **ملفات جديدة** بـ`features/inventory/vouchers/`:
  - `vouchers.types.ts`:
    - `VOUCHER_DIRECTIONS`
    - `BASE_EFFECTS_BY_DIRECTION = { out: [issue, waste, adjustment], in: [purchase, opening, adjustment] }`
    - `VoucherType` و`InventoryVoucher` وأسطره
  - `voucher-logic.ts`:
    - `mapVoucherType`
    - `voucherTypeFormSchema`
    - `canEditBaseEffect(type, inUse)`
- **`VoucherTypesPage.tsx`:**
  - **الجدول:** تبويب إدخال وتبويب إخراج. الأعمدة: الاسم، والأثر (مترجم)، والترتيب، والحالة، و«افتراضي».
  - **الأنواع الافتراضية:** أسماءها مترجمة حسب `code`، مثلًا `KITCHEN_ISSUE` بيطلع «صرف للمطبخ» بالتسع لغات. وإذا الأونر غيّر الاسم، بنعرض اسمه هو.
- **`VoucherTypeFormSheet`:**
  - الحقول: الاسم، والاتجاه (بالإضافة بس)، والأثر (حسب الاتجاه)، والترتيب.
  - الكود **ما بينبعت**، والسيرفر بيولّده.
  - الأثر مقفول للأنواع الافتراضية والمستخدمة، ومعه رسالة ليش.
- **الأخطاء:**
  - `VOUCHER_TYPE_CODE_DUPLICATE`
  - `SYSTEM_VOUCHER_TYPE_LOCKED`
  - `VOUCHER_TYPE_IN_USE`
  - `INVALID_BASE_EFFECT`
  - `NOTHING_TO_UPDATE`

### 3.2 قائمة السندات
- **التنقّل:** صفحة جديدة `inventory/vouchers` بقسم `inventory`، بصلاحية `inv.voucher.view`. وبيطلع زر «سند إدخال» و«سند إخراج» بصلاحية `inv.voucher.create`.
- **`VouchersListPage.tsx`:**
  - **التبويبات:** إدخال وإخراج.
  - **الفلاتر:** الحالة، والنوع، والمستودع، والتاريخ من/إلى، وبحث بالرقم أو المرجع.
  - **الأعمدة:** الرقم، والنوع، والمستودع، والمورد، والمرجع، وعدد الأسطر، والتكلفة (`useMoney`)، والحالة، والتاريخ.

### 3.3 فورم السند (صفحة كاملة، مش شيت، لأنه فيه جدول أسطر)
- **التنقّل:** `inventory/vouchers/new?direction=in|out` و`inventory/vouchers/:id/edit`.
- **`VoucherFormPage.tsx`:** نفس نمط `useFieldArray` المستعمل بـ`JournalEntryFormSheet`.
  - **الرأس:**
    - النوع: Combobox من `GET /inventory/voucher-types?direction=`.
    - المستودع: `selectableWarehouses`.
    - المورد: بيطلع **بس** للشراء.
    - رقم المرجع، والملاحظات.
  - **جدول الأسطر:**
    - الأعمدة بتتغير حسب الأثر من `voucherLineRules(direction, baseEffect)`، اللي بترجع شو مطلوب وشو مسموح وشو ممنوع لكل حقل، حسب جدول §5.4.
    - بإدخال التسوية، كل سطر بيختار «دفعة موجودة» أو «دفعة جديدة».
    - `toVoucherRequest(values)` بيبعت الحقول المسموحة بس.
    - من 1 لـ200 سطر.
  - **الأزرار:**
    - «حفظ مسودة»: POST أو PATCH، والـPATCH بيستبدل كل الأسطر.
    - «حفظ وترحيل»: بيحفظ وبعدين `actions/post`.
  - **أخطاء الأسطر:** إذا رجع الخطأ مع `line_no` بنعلّم السطر بالأحمر، والرسالة بتطلع جنبه عن طريق `voucherLineError(error)`.
  - **تغيير النوع لاتجاه تاني** ممنوع (`VOUCHER_DIRECTION_MISMATCH`). فلتر النوع أصلًا بيمنعه.
  - **`LeavePageGuard`:** بينبّه إذا في تعديلات مش محفوظة.

### 3.4 صفحة السند
- **التنقّل:** `inventory/vouchers/:id`.
- **`VoucherDetailPage.tsx`:**
  - **الرأس:** الرقم، والنوع، والأثر، والمستودع، والمورد، والمرجع، والحالة، والتكلفة الكلية.
  - **الأسطر:** الصنف، والكمية والوحدة، والرف، والدفعة (موجودة أو جديدة مع الصلاحية)، والتكلفة الفعلية. ورابط القيد لكل سطر بعد الترحيل.
  - **الأزرار حسب الحالة:**
    - `draft`: تعديل، وترحيل (`inv.voucher.post`)، وإلغاء بسبب.
    - `posted`: عكس بسبب (`inv.voucher.reverse`).
    - `cancelled` و`reversed`: عرض بس، مع السبب ومين وإيمتى.
  - **مكوّنات:** `VoucherActionDialogs.tsx` للإلغاء والعكس (السبب إجباري)، وتأكيد للترحيل لأنه بيحرّك المخزون.
- **الأخطاء:**
  - `VOUCHER_NOT_FOUND`
  - `VOUCHER_TYPE_INACTIVE`
  - `INVALID_VOUCHER_STATUS`
  - `SUPPLIER_REQUIRED` / `SUPPLIER_NOT_ALLOWED`
  - `INVALID_QTY`
  - `ITEM_NOT_FOUND_OR_INACTIVE`
  - `BATCH_NOT_FOUND`
  - `LINE_FIELD_NOT_ALLOWED`
  - `BATCH_INFO_REQUIRED`
  - `UNIT_COST_REQUIRED`
  - `INSUFFICIENT_STOCK` (مع `line_no`)
  - `ACCOUNT_MAPPING_MISSING`

### 3.5 ربط السندات بباقي النظام
- **صفحة المستودع:** رابط «سندات هالمستودع»، يعني القائمة مفلترة.
- **صفحة المورد:** رابط «سندات الشراء من هالمورد». بس العقد ما فيه فلتر `supplier_id` بقائمة السندات، **فبنأجله وبنسجّله كسؤال للباك إند**.

### الاختبارات (`vouchers.logic.test.ts`)
- **`voucherLineRules`:** بنجرّب الآثار الستة، والحقول الإجبارية والممنوعة مطابقة لجدول §5.4.
- **`toVoucherRequest`:**
  - ما بيبعت الحقول الممنوعة.
  - `supplier_id` بينبعت مع الشراء بس.
  - إدخال التسوية بيبعت `batch_id` أو `batch_no` و`expiry_date`.
- **`voucherActions(status, perms)`:** مصفوفة الأزرار.
- **`canEditBaseEffect`:** للنوع الافتراضي، وللمستخدم، وللجديد.
- **`voucherLineError`:** بيطلّع رقم السطر صح.

### الـAPIs المستخدمة بالمرحلة 3
| الشي | الـendpoint |
|---|---|
| الأنواع | `GET/POST /inventory/voucher-types` · `PATCH /inventory/voucher-types/:id` |
| السندات | `GET/POST /inventory/vouchers` · `GET/PATCH /inventory/vouchers/:id` |
| الإجراءات | `POST /inventory/vouchers/:id/actions/post`، `/cancel`، `/reverse` |

---

## شي مشترك بالمراحل الثلاث
- **الترجمة:**
  - بنوسّع `restaurant/inventory.json` (الرفوف والسندات) و`restaurant/accounting.json` و`errors.json`.
  - ملف جديد `restaurant/purchasing.json`، بالتسع لغات.
  - السكربت: `merge2.cjs`. العربي بست صيغ جمع، والصيني بـ`_other` بس.
- **الأخطاء:** كل الأكواد الجديدة بتنضاف لـ`KNOWN_SERVER_CODES` بـ`lib/server-errors.ts`، وبتنضاف رسائلها بـ`errors.json`.
- **السيرفر الوهمي:** بنوسّع `scratchpad/mock` (`inv.cjs`، و`purchasing.cjs` جديد) بالـendpoints الجديدة للتجربة بالمتصفح.
- **إعادة استخدام الموجود:**
  - القوالب والفورمات: `DetailPageTemplate`، `ListPageTemplate`، `FormSheet`، `FormAlertBox`، `LeavePageGuard`، `useServerForm`، `mapServerError`.
  - من `packages/ui`: `Combobox`، `SelectableCardGroup`، `StatusBadge`.
  - المخزون: `ItemPicker`، `UnitPicker`، منطق الدفعات (`MovementBatchFields`).
  - المساعدات: `useIdempotencyKey`، `useMoney`، `calendar-day`.
- **مكوّنات جديدة بـ`packages/ui` إذا لزمت:**
  - شي عام زي `StatusBadge`، مع story واختبار.
  - مثلًا `InfoRow` إذا ما كان موجود.

## التحقق بعد كل مرحلة
1. **الأوامر:**
   - `npx vitest run` (كل الاختبارات)
   - `npx tsc -b`
   - `npm run lint`
2. **بالمتصفح على السيرفر الوهمي** (عربي وإنجليزي، فاتح وداكن، موبايل وديسكتوب):
   - **المرحلة 1:**
     - إضافة رف.
     - استلام بدون رف بيطلع خطأ، ومع رف بينجح.
     - نقل غير محدد لرف.
     - المستودع النظامي بدون أزرار.
   - **المرحلة 2:**
     - إضافة مورد.
     - حظر بدون سبب ممنوع.
     - استلام من مورد بيطلع رابط القيد.
     - قيد المخزون بدون زر عكس.
   - **المرحلة 3:**
     - سند شراء بسطرين.
     - خطأ بسطر 2 بيتعلّم أحمر.
     - ترحيل بيطلع الأرصدة والقيود.
     - عكس.
     - نوع جديد بيظهر بالـdropdown.
3. **التقرير:** شرح كل شاشة وكل زر، وحالات الاختبار اليدوية والآلية، وكل نقطة مربوطة بالـendpoint، والملفات المضافة والمعدّلة والمحذوفة.

## أسئلة للباك إند (من هالمراحل)
1. **`Idempotency-Key`:** هل هو مطلوب بس على `relocations`، ولا على السندات كمان؟
2. **فلتر المورد:** في `supplier_id` بقائمة السندات؟
3. **الربط بين القيد والحركة:** في فلتر `group_id` بسجل الحركات، حتى نربط «اعكس الحركة» من القيد؟
4. **تطبيق المشتريات:** هل في app code مستقل لـ`purchasing`، ولا ضمن restaurant؟
5. **حسابات الرواتب:** الحسابين 2103 و2104 مش بالشجرة الجاهزة، فهل انضافوا؟ (للمرحلة 9)
