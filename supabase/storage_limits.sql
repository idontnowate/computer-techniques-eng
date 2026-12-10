-- CTE — حدود رفع الملفات على bucket المحاضرات (اختياري، شغّله مرة من SQL Editor)
-- نفس الحدود اللي بالتطبيق (data.js): ملفات المحاضرات والصور فقط، وأقصى حجم 50 ميغا
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
        'application/pdf',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/png', 'image/jpeg', 'image/webp'
    ]
where id = 'lectures';
