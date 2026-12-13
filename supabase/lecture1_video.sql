-- فيديو شرح المحاضرة الأولى لمبادئ الهندسة الكهربائية (electrical-1)
-- يضيف الفيديو بأول قائمة ملفات المحاضرة. شغّله مرة وحدة من Supabase ← SQL Editor.
-- الفيديو نفسه وصورة غلافه مرفوعين ويا الموقع بمجلد content/
-- تشغيله مرة ثانية ما يكرر الفيديو، وما يرسل إشعار (الإشعار بس عند إضافة محاضرة جديدة).
update lectures
set files = $j$[{"label": "فيديو الشرح", "note": "صوت إنكليزي مع ترجمة عربية", "url": "content/electrical-ch1-video.mp4", "type": "video", "poster": "content/electrical-ch1-video.jpg"}]$j$::jsonb
            || coalesce(files, '[]'::jsonb)
where id = 'electrical-1'
  and not coalesce(files, '[]'::jsonb) @> $j$[{"url": "content/electrical-ch1-video.mp4"}]$j$::jsonb;
