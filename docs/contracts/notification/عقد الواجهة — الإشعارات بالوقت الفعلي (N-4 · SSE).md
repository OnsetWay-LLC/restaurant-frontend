# عقد الواجهة — الإشعارات بالوقت الفعلي (N-4 · SSE)

**النسخة:** 1.0 — 2026-10-14 · مكمّل لعقود N-1 / N-2 / N-3

## 1. الفكرة

- بدل ما الواجهة تسأل `GET /notifications/counts` كل 60 ثانية، **السيرفر بيبعت** الإشعار أول ما يصير (Server-Sent Events).
- الإشعار بيوصل **بعد ما العملية تنحفظ** بس. عملية فشلت = ما في شي.
- اتصال واحد لكل تبويب. أي تغيير بتبويب (قراءة، أرشفة...) بيوصل لكل تبويبات نفس المستخدم.

## 2. فتح الاتصال

`EventSource` ما بيقدر يبعت `Authorization`، وما بنحط الـ token بالرابط. لهيك في **تذكرة**:

**1) تذكرة** — `POST /notifications/stream-ticket` (بالـ `Authorization: Bearer` العادي)

```json
{ "ticket": "k3J...", "expires_at": "2026-10-14T12:32:26.263Z" }
```

صالحة **30 ثانية** و**لمرة وحدة**.

**2) الاتصال** — `GET /notifications/stream?ticket=<ticket>[&last_event_id=<id>]`

```js
const es = new EventSource(
  `${API}/notifications/stream?ticket=${encodeURIComponent(ticket)}`,
);
es.addEventListener("notification.created", (e) => upsert(JSON.parse(e.data)));
es.addEventListener("notification.updated", (e) => upsert(JSON.parse(e.data)));
es.addEventListener("counts.changed", (e) => setCounts(JSON.parse(e.data)));
es.addEventListener("heartbeat", () => {});
es.onerror = () => {
  es.close();
  reconnectLater();
};
```

## 3. الأحداث

| event                  | data                            | شو تعملي                                                                                                        |
| ---------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `notification.created` | الإشعار كامل (نفس شكل N-1)      | ضيفيه أول القائمة + toast إذا `priority = urgent` (وما في quiet hours)                                          |
| `notification.updated` | الإشعار كامل بعد التغيير        | **upsert بالـ `id`**: انقرا، انحسم (`resolved_at`)، انأرشف (`archived_at` ≠ null → شيليه)، أو `group.count` زاد |
| `counts.changed`       | نفس `GET /notifications/counts` | حدّثي الجرس والتبويبات. **بيوصل أول ما الاتصال يفتح** وبعد كل تغيير                                             |
| `heartbeat`            | `{ "at": "..." }`               | ولا شي (كل 25 ثانية — عشان الاتصال ما ينقطع)                                                                    |

كل حدث إله `id` (رقم). احفظي آخر `id` وصلك.

**تنبيه:** "قراءة الكل" و"مسح الكل" و"تراجع" بيبعتوا `counts.changed` بس — إذا القائمة مفتوحة أعيدي تحميلها.

## 4. انقطاع الاتصال

- **الاتصال بيتسكّر لحاله بعد ساعة** (أمان). أو ممكن ينقطع النت.
- إعادة الاتصال **لازم بتذكرة جديدة** (التذكرة القديمة → `401`، والـ EventSource بيوقف):
  1. `POST /notifications/stream-ticket`
  2. `GET /notifications/stream?ticket=<new>&last_event_id=<آخر id وصلك>`
- مع `last_event_id` السيرفر بيبعت الإشعارات اللي فاتتك (آخر 50) كـ `notification.created`، وبعدين `counts.changed`. ممكن ييجي إشعار كان عندك → **upsert بالـ `id`** (ما تكرريه).
- انتظري شوي قبل كل محاولة (مثلاً 2، 5، 10، 30 ثانية).
- إذا `stream-ticket` رجّع `401` → الـ access token خلص → refresh عادي وبعدين جربي.
- **احتياط:** إذا ما زبط الاتصال، ارجعي لـ `GET /notifications/counts` كل 60 ثانية.

## 5. الأخطاء

| HTTP | code                    | متى                             |
| ---- | ----------------------- | ------------------------------- |
| 401  | `INVALID_STREAM_TICKET` | تذكرة غلط، منتهية، أو مستعملة   |
| 401  | (الـ JWT العادي)        | `stream-ticket` بدون token صالح |

## 6. ملاحظات للنشر (DevOps)

- إذا في **nginx** قدام السيرفر، على مسار `/api/v1/notifications/stream`:
  `proxy_buffering off; proxy_read_timeout 3600s; proxy_http_version 1.1; proxy_set_header Connection "";`
- هلأ بيشتغل على **سيرفر واحد**. إذا صار أكتر من نسخة، بنحوّل الإرسال لـ Postgres `LISTEN/NOTIFY` (نفس العقد، ما بيتغيّر شي عالفرونت).

## 7. نتائج التست (2026-10-14)

| السيناريو                                         | النتيجة                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| تذكرة بدون token صالح                             | 401 ✅                                                                        |
| فتح الاتصال                                       | وصل `counts.changed` فوراً ✅                                                 |
| نفس التذكرة مرة تانية / تذكرة غلط                 | 401 `INVALID_STREAM_TICKET` ✅                                                |
| تنبيه إعادة طلب جديد                              | `notification.created` + `counts.changed` (unread 2) خلال أجزاء من الثانية ✅ |
| قراءة الإشعار                                     | `notification.updated` (`is_read: true`) + counts (unread 1) ✅               |
| حسم التنبيه                                       | `notification.updated` مع `resolved_at` ✅                                    |
| سكّرت الاتصال، صار إشعار، رجعت بـ `last_event_id` | وصل الإشعار اللي فات + counts ✅                                              |
| heartbeat بعد 25 ثانية                            | ✅                                                                            |
