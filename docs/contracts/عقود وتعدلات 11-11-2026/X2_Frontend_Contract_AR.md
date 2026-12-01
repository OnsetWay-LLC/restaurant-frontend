# عقد الواجهة X2 - قواعد دور المدير المالي (CFO)

كل التغييرات **additive** (ما في تغيير على أي route أو شكل response موجود). الجديد: أكواد أخطاء + صلاحيات جديدة للـ CFO.

## 1) دور واحد للمدير المالي
- في قائمة الأدوار `GET /security/roles` رح يظهر دور واحد بس: `CFO` (Chief Financial Officer). أي دور قديم `FINANCE_MANAGER` أو "المدير المالي" انحذف ودمجناه بالـ CFO (المستخدمين انتقلوا).
- لا تعرض زر "إنشاء دور مدير مالي". إذا حاول الأونر ينشئ/ينسخ/يعيد تسمية دور بإسم أو كود مدير مالي: `409 {"code":"CFO_ROLE_IS_UNIQUE"}` (اعرض الرسالة).

## 2) الـ CFO ما بيجمع دور ثاني
`POST /security/users/:id/roles` (الأونر بس للـ CFO):
| الحالة | الرد |
|---|---|
| إسناد CFO من غير الأونر | 403 `CFO_ASSIGNED_BY_OWNER` |
| إسناد CFO لمستخدم عنده أي دور ثاني فعّال | 422 `CFO_MUST_BE_ONLY_ROLE` |
| إسناد أي دور لمستخدم هو CFO | 422 `CFO_MUST_BE_ONLY_ROLE` |
| إعادة إسناد CFO لمستخدم هو CFO أصلاً | 201 (ما بتغير شي) |
Response الخطأ: `{"statusCode":422,"code":"CFO_MUST_BE_ONLY_ROLE","message":"..."}`.
واجهة UI: بشاشة إسناد الأدوار، إذا المستخدم CFO عطّل باقي الأدوار؛ وإذا بدك تعطي CFO اطلب شيل الأدوار الثانية أول. إنشاء المستخدم (`POST /security/users`) ما فيه دور، فما في تغيير عليه.

## 3) الـ CFO بيضيف المحاسبين (توكن CFO)
صلاحيات جديدة على CFO: `sec.user.view`, `sec.user.create`, `sec.user.update`, `sec.scope.view`, `sec.permission.view`.
الخطوات:
1. `POST /security/users` إنشاء المحاسب.
2. `GET /security/roles` وخذ id لـ `ACCOUNTANT` و `HQ_ACCOUNTANT`.
3. محاسب فرع: `POST /security/users/:id/roles` body `{"role_id":"<ACCOUNTANT>","scope_type":"branch","scope_id":["<branchId>"]}` (فرع واحد بالضبط، غير هيك 422 `ACCOUNTING_ROLE_SCOPE_INVALID`).
4. محاسب المركز: `{"role_id":"<HQ_ACCOUNTANT>","scope_type":"tenant"}`.
5. بعدها يهيّئ الدفاتر وإعداداتها: `POST /accounting/books/:branchId/initialize`، `PATCH /accounting/books/:branchId` (وضع الدليل)، `GET /accounting/books`، `GET /accounting/reports/consolidated` (الموحّد).
الـ CFO (مش أونر) بيسند ويسحب **دورين بس**: `ACCOUNTANT` و `HQ_ACCOUNTANT`. أي دور ثاني: 403 `CFO_ASSIGNS_ACCOUNTANTS_ONLY` (أخفِ باقي الأدوار من القائمة لما المستخدم CFO). الأونر بيعمل كل شي.

## 4) أكواد الأخطاء الجديدة
| الكود | HTTP |
|---|---|
| CFO_MUST_BE_ONLY_ROLE | 422 |
| CFO_ASSIGNS_ACCOUNTANTS_ONLY | 403 |
| CFO_ROLE_IS_UNIQUE | 409 |
(الموجودة سابقاً: CFO_ASSIGNED_BY_OWNER 403، ACCOUNTANTS_MANAGED_BY_CFO 403، ACCOUNTING_ROLE_SCOPE_INVALID 422)

## 5) مؤجل / ملاحظات
- ما في منع لوجود أكثر من محاسب على نفس الفرع (السؤال مفتوح مع الأونر).
- مستخدم CFO قديم عنده أدوار ثانية ما انلمس؛ بينسجل بالـ audit (`security.cfo.other_roles_report`) والأونر بيسحب الأدوار الزائدة.
