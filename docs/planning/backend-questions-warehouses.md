# Backend questions — Warehouses contract

**Contract:** `docs/contracts/Warehouse-contract.md`
**Date:** 2026-09-29
**Status:** ⏳ waiting for answers — the frontend warehouses screens start once Q1 is answered.

---

Hi, about the warehouses contract (`Warehouse-contract.md`), a few things are missing before we start on the frontend:

## 1. Warehouse permission codes 🔴 (blocking)

The contract lists permissions for supply links only (`inv.warehouse_supply_link.view/create`). What is the permission code for each of these operations?

| Operation | Endpoint | Permission code |
|---|---|---|
| View the list and a warehouse's details | `GET /inventory/warehouses`, `GET /inventory/warehouses/:id` | ? |
| Create a warehouse | `POST /inventory/warehouses` | ? |
| Edit a warehouse | `PATCH /inventory/warehouses/:id` | ? |
| Freeze | `POST /inventory/warehouses/:id/freeze` | ? |
| Unfreeze | `POST /inventory/warehouses/:id/unfreeze` | ? (same as freeze, or separate?) |

- Are they `inv.warehouse.*` or `whs.location.*` like in the SRS?
- Do they come back in `GET /security/permissions`, so they can be given to roles?

## 2. Costing method `costing_method` 🟠

- Besides `weighted_average`, what are the allowed values (e.g. `fifo`)?
- Can it be changed after creation with `PATCH`, or only at creation?

## 3. Editing a warehouse (`PATCH`) 🟠

Exactly which fields are allowed? Only `name` and `code`, or also the type (`warehouse_type`) and the branch (`branch_id`)?

## 4. Deleting or deactivating a warehouse 🟡

Is there a way to close a warehouse that's no longer used? (The response has `is_active`, but no endpoint changes it.)

## 5. Scope 🟠

- Can a branch manager see and create warehouses for their own branch only?
- Is the parent warehouse (with no branch) only for users whose role covers the whole restaurant (tenant scope), like in the Stock Movements contract v1.1?

## 6. Supply links 🟢

Should `GET /inventory/warehouse-supply-links` be filterable by warehouse (e.g. `?warehouse_id=`), or does it always return everything?

---

## ملخص بالعربي (للفريق)

| # | السؤال | ليش مهم | الأولوية |
|---|---|---|---|
| 1 | أكواد صلاحيات المستودعات | بدونها ما منعرف مين بيشوف الصفحة والأزرار، وإذا خمّنّا غلط الصفحة بتختفي عن الكل | 🔴 مانع |
| 2 | طرق حساب التكلفة | هل في اختيار بين أكثر من طريقة ولا عرض بس | 🟠 |
| 3 | شو بيتعدّل بالمستودع | شو يكون بنافذة "تعديل" | 🟠 |
| 4 | إغلاق مستودع | ما في طريقة حالياً، والمستودع بيضل للأبد | 🟡 منقدر نبلش بدونه |
| 5 | مين بيشوف شو | شو يظهر لمدير الفرع (خيار "مستودع رئيسي"، مستودعات الفروع الثانية) | 🟠 |
| 6 | فلترة روابط التوريد | أداء بس | 🟢 منقدر نبلش بدونه |
