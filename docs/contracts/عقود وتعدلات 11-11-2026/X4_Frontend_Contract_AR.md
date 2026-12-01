# عقد الواجهة - X4: الباركود (المنيو + المشتريات)

كل المسارات تحت `/api/v1`. التغييرات كلها additive (ما في شي BREAKING).

## 1) سكان باركود المنيو (إضافة على موجود)
`GET /menu/lookup?barcode=6221031234567&branch_id=<uuid>&channel=dine_in`
- الصلاحية: `mnu.item.view`. `branch_id` و`channel` اختياريين.
- الرد القديم (`type`, `item`, `combo`) ما تغيّر، وانضاف `scan`:
```json
{ "type": "item", "item": {...}, "combo": null,
  "scan": { "kind": "item", "id": "...", "sku": "BRG-001", "name": "برغر", "names": {"ar":"برغر","en":"Burger"},
    "category": {"id":"...","name":"سندويشات","names":{}}, "image_url": "/...", "allergens": ["gluten"],
    "status": "active", "base_price": "3.500", "is_open_price": false,
    "branch_id": "...", "branch_currency": "JOD",
    "channels": [ {"channel":"dine_in","price":"3.500","price_source":"channel","currency_code":"JOD","tax_group_code":"GS16"} ],
    "availability": {"available": true, "reason": null, "suspension": null},
    "is_86": false, "modifier_group_count": 2 } }
```
- بدون `branch_id`: `channels` فاضية و`availability` = null (بس معلومات الصنف).
- بدون `channel`: بترجع كل القنوات اللي بيبيع عليها الصنف والفرع. مع `channel`: قناة وحدة.
- الإضافات (modifiers) كاملة داخل `item.modifier_groups`.
- أخطاء: 404 `BARCODE_NOT_FOUND`، 404 `BRANCH_NOT_FOUND`، 400 `INVALID_CHANNEL`.
- موجود من قبل (للتأكيد): `POST/DELETE /menu/items/:id/barcodes[/:barcodeId]` (صلاحية `mnu.item.update`) و`POST/DELETE /menu/combos/:id/barcodes[/:barcodeId]` (`mnu.combo.update`). `GET /menu/items/lookup` بيرجع الصنف بس (بدون scan).

## 2) باركود المشتريات
صلاحيات جديدة: `pur.barcode.scan` (قراءة وسكان) و`pur.barcode.manage` (إضافة/حذف).

| Method | Path | Body |
|---|---|---|
| GET | `/purchasing/lookup?barcode=&supplier_id?&branch_id?` | - |
| GET/POST | `/purchasing/items/:itemId/barcodes` | `{barcode, uom_id, barcode_type?, is_primary?, validate_checksum?}` |
| GET/POST | `/purchasing/suppliers/:supplierId/items/:id/barcodes` | `{barcode, barcode_type?, is_primary?, validate_checksum?}` |
| DELETE | `/purchasing/barcodes/:barcodeId` | - |

- `barcode_type`: `ean13` (افتراضي) | `ean8` | `upc` | `code128` | `gs1_128` | `qr` | `other`. الباركود 3-60 حرف/رقم/`-`/`.`.
- `validate_checksum: true` يفحص الطول ورقم التحقق (EAN-13/EAN-8/UPC) → 422 `INVALID_BARCODE_CHECKSUM`.
- الباركود يعني دائماً نفس الصنف ونفس الوحدة. ممكن يتسجّل لأكثر من مورد لنفس الصنف/الوحدة، لكن لصنف أو وحدة ثانية → 409 `BARCODE_CONFLICT`. التكرار بنفس النطاق → 409 `DUPLICATE_BARCODE`.
- باركود المشتريات منفصل عن باركود المنيو (نفس الـEAN ممكن يُشترى ويُباع).

### رد السكان `GET /purchasing/lookup`
```json
{ "barcode": "6001234567892",
  "item": {"id":"...","sku":"IT-0001","name":"زيت","base_uom_code":"L","moving_avg_cost":"1.2000","requires_batch_tracking":true},
  "unit": {"uom_id":"...","uom_code":"BOX","factor_to_base":"12.000000","is_base_unit":false},
  "suppliers": [ {"supplier_id":"...","supplier_name":"مورد 1","supplier_item_id":"...","agreed_price":"14.0000","min_order_qty":"2.0000","lead_time_days":2,"tax_group_code":"GS16","is_preferred":true,"price_expired":false,"barcode_registered":true} ],
  "selected_supplier_id": "...", "tax_group_code": "GS16",
  "last_purchase": {"grn_number":"GRN-...","receipt_date":"2026-11-01","supplier_id":"...","unit_cost":"13.5000","uom_code":"BOX","tax_group_code":"GS16"},
  "stock": {"base_uom_code":"L","branch_id":null,"total_qty":"48.0000","warehouses":[{"warehouse_id":"...","warehouse_name":"المستودع الرئيسي","branch_id":"...","qty":"48.0000"}]},
  "open_order_lines": [ {"order_id":"...","po_number":"PO-...","status":"sent","line_id":"...","qty_ordered":"10.0000","qty_received":"4.0000","qty_remaining":"6.0000","unit_price":"14.0000","expected_date":"2026-11-15"} ] }
```
- المخزون بوحدة الأساس للصنف. بدون `branch_id` بيجمع فروع نطاق المستخدم. أخطاء: 404 `BARCODE_NOT_FOUND`.

## 3) أوامر الشراء وإيصالات الاستلام بالباركود (additive)
في `lines[]` لـ `POST/PATCH /purchasing/purchase-orders` و`POST/PATCH /purchasing/goods-receipts` ممكن ترسل `barcode` بدل `item_id` و`uom_id`:
```json
{ "supplier_id": "...", "warehouse_id": "...", "order_date": "2026-11-11", "lines": [ {"barcode": "6001234567892", "qty": 3} ] }
```
- السيرفر بيحلّ الصنف والوحدة، وبعدها السعر المتفق عليه وكود الضريبة بنفس القواعد القديمة.
- لو أرسلت `item_id` مع الباركود وما تطابقوا → 422 `BARCODE_ITEM_MISMATCH`. باركود مجهول → 404 `BARCODE_NOT_FOUND`.
- الطريقة القديمة (`item_id` + `uom_id`) ما تغيّرت. الطلبات (purchase requests) وفواتير الموردين ما تدعم `barcode` حالياً.

## 4) استيراد/تصدير
كيان جديد `purchasing-item-barcodes` (أعمدة: barcode, barcode_type, item_sku, uom_code, supplier_code اختياري, is_primary). صلاحية العرض `pur.barcode.scan` والاستيراد `pur.barcode.manage`.

## ما لم يُنفَّذ
نسبة الضريبة نفسها ما بترجع بالسكان (كود المجموعة فقط)، وما في سكان عام للمخزون خارج المنيو والمشتريات.

---

## إضافة (2026-11-11): نسبة الضريبة بنتيجة المسح

- **المنيو** `GET /menu/lookup` → `scan.channels[]` صار فيها `tax_treatment` (`standard|zero_rated|exempt`) و`tax_rate_percent` (نص بـ4 خانات، `null` إذا ما في نسبة سارية).
- **المشتريات** `GET /purchasing/lookup` → على مستوى النتيجة `tax_rate_percent` و`tax_treatment`، وكل مورد بـ`suppliers[]` فيه `tax_rate_percent`.
- النسبة = النسبة السارية اليوم لمجموعة الضريبة. إذا انبعت `branch_id` بتاخد نسبة دولة الفرع، وإلا أحدث نسبة.

## إضافة: رابط الـAPI الخارجي للفوترة الإلكترونية

`GET /einvoicing/countries/:code` → `endpoints: { production, sandbox, effective, overridden }`.
`GET /einvoicing/countries` → كل دولة فيها `endpoints: { production, sandbox }`.
- اعرضوا `effective` تحت حقل `base_url`. `overridden: true` = في رابط مخصص مكتوب بالإعدادات.
- لغة تسميات حقول الإعدادات (`label` و`help`) إنجليزية. الترجمة للـ9 لغات من الفرونت حسب `key`.
