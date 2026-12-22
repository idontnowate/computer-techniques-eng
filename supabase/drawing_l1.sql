-- drawing_l1.sql — الرسم الهندسي: الرسم الأيزومتري خطوة بخطوة (فيديو شرح عمودي، 4:41، بصوت عربي)
-- التطبيق يعرضها من هسه حتى بدون هذا الملف. تشغيله يضيفها للقاعدة (فتكدر تعدلها من لوحة المشرف)،
-- ويوصل للطلاب المفعّلين للتنبيهات إشعار «محاضرة جديدة · الرسم الهندسي» يفتحها.
-- إذا انعاد تشغيله يحدّث نفس المحاضرة بدون تكرار وبدون إشعار جديد.
-- شغّله مرة وحدة من Supabase ← SQL Editor.
insert into lectures (id, subject_id, num, kind, title, title_en, summary, files, quiz) values
  ($q$drawing-1$q$, $q$drawing$q$, null, null, $q$الرسم الأيزومتري خطوة بخطوة$q$, $q$Isometric Drawing Step by Step$q$,
   $q$شرح بالفيديو لرسم مجسّم أيزومتري بالقياسات والزوايا في 12 خطوة: المحاور الثلاثة بزاوية 30°، وصندوق الأبعاد الكلية، وتفاصيل الشكل، والثقب بطريقة المراكز الأربعة، ثم مسح الخطوط المساعدة وتغميق الشكل وكتابة الأبعاد.$q$,
   $q$[{"label": "فيديو الشرح", "note": "صوت عربي", "url": "content/drawing-l1-video-ar.mp4", "type": "video", "poster": "content/drawing-l1-video-ar.jpg", "tall": true}]$q$::jsonb, '[]'::jsonb)
on conflict (id) do update set
  subject_id = excluded.subject_id, num = excluded.num, kind = excluded.kind,
  title = excluded.title, title_en = excluded.title_en, summary = excluded.summary,
  files = excluded.files, quiz = excluded.quiz;
