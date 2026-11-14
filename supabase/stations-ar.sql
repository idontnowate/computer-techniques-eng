-- 1) تحويل أسماء المحطات الموجودة من الإنكليزي إلى العربي
update public.stations s set name = m.ar
from (values
  ('Al-Islah Weigh Station',       'محطة وزن الإصلاح'),
  ('Al-Batha Weigh Station',       'محطة وزن البطحاء'),
  ('Al-Fajr Weigh Station',        'محطة وزن الفجر'),
  ('Tal Al-Lahm Weighing Station', 'محطة وزن تل اللحم'),
  ('Thi Qar Joint Expenses',       'صرفيات ذي قار المشتركة'),
  ('Al-Mamlaha Weigh Station',     'محطة وزن المملحة'),
  ('Al-Daraji Weigh Station',      'محطة وزن الدراجي'),
  ('Al-Rumaitha Weigh Station',    'محطة وزن الرميثة'),
  ('Al-Warka Weigh Station',       'محطة وزن الوركاء'),
  ('Al-Muthanna Shared Expenses',  'صرفيات المثنى المشتركة')
) as m(en, ar)
where s.name = m.en;

-- 2) إضافة أي محطة ناقصة، وتثبيت محافظة كل محطة
insert into public.stations (name, province) values
  ('محطة وزن الإصلاح',       'dhiqar'),
  ('محطة وزن البطحاء',       'dhiqar'),
  ('محطة وزن الفجر',         'dhiqar'),
  ('محطة وزن تل اللحم',      'dhiqar'),
  ('صرفيات ذي قار المشتركة', 'dhiqar'),
  ('محطة وزن المملحة',       'muthanna'),
  ('محطة وزن الدراجي',       'muthanna'),
  ('محطة وزن الرميثة',       'muthanna'),
  ('محطة وزن الوركاء',       'muthanna'),
  ('صرفيات المثنى المشتركة', 'muthanna')
on conflict (name) do update set province = excluded.province;

-- 3) المحطة الإنشائية (تبويب منفصل، بدون إيراد)
insert into public.stations (name, province) values
  ('محطة ط6 الإنشائية', 'construction')
on conflict (name) do update set province = excluded.province;
