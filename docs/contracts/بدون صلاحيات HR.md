ملحق HR: endpoints للموظف نفسه (بدون صلاحيات HR)

جاوب على ملاحظات الفرونت الثلاثة. الموظف العادي ما بياخد hr.employee.view لأنه هيك بيشوف ملفات الكل. بدل هيك صار في 3 endpoints خاصة فيه. كلهم بيرجعوا 403 NOT_LINKED_TO_EMPLOYEE إذا المستخدم مش مربوط بملف موظف.

1. زملاء طلب تبديل الوردية

GET /hr/shift-swap-requests/candidates?shift_assignment_id=<ورديتي> (صلاحية hr.shift_swap.create)

json
{
"shift_assignment_id": "uuid",
"candidates": [
{
"employee_id": "uuid", "full_name": "Sara Nabil", "employee_code": "EMP-0002", "position_title": "Cashier",
"busy_at_my_shift": false,
"shifts": [ { "id": "uuid", "work_date": "2026-10-15", "planned_start_at": "...", "planned_end_at": "...", "shift_name": "صباحي" } ]
}
]
}
مين بيطلع: زملاء نفس فرع الوردية اللي على رأس عملهم (active أو on_leave)، وبدون الموظف نفسه.
busy_at_my_shift: true: الزميل عنده دوام بنفس وقت ورديتي، فما بيقدر يغطي، بس بيقدر يبدّل.
shifts: ورديات الزميل الجاية خلال 14 يوم، عشان يختار منها وردية للتبديل (target_shift_assignment_id).
الأخطاء:
الوردية مش إله: 403 NOT_YOUR_SHIFT.
الوردية مش موجودة: 404 SHIFT_ASSIGNMENT_NOT_FOUND.
بعدها الإرسال زي ما هو: POST /hr/shift-swap-requests. 2) جدولي

GET /attendance/me/shift-assignments?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD (صلاحية att.check_in.create)

بيرجع نفس شكل GET /attendance/shift-assignments، بس ورديات الموظف نفسه. المدة لحد 62 يوم.
استعمليه لشاشة "جدولي" ولبطاقة "دوامي القادم" بالرئيسية، ولاختيار الوردية بطلب التبديل. 3) كشفي الشهري

GET /attendance/me/monthly-sheets?period=YYYY-MM (صلاحية att.check_in.create)

بيرجع نفس شكل GET /attendance/monthly-sheets/:id: الكشف مع days وpending.
بيرجع null إذا الـHR لسا ما ولّد كشف هالشهر.
status:
draft: مبدئي.
manager_approved: اعتمده المدير.
approved: نهائي.
