/* config.js — ربط التطبيق بمشروع Supabase
 *
 * قبل الربط: التطبيق يعرض المحتوى الموجود في data/seed.json (للتجربة).
 * بعد إنشاء مشروع Supabase: ضع هنا الرابط والمفتاح العام (anon / publishable) من
 * Supabase ← Project Settings ← API. هذا المفتاح عام ومسموح وضعه في الموقع؛
 * الحماية من قواعد الصلاحيات في supabase/schema.sql (الطلاب يقرؤون فقط، والمشرف وحده يعدّل).
 */
window.APP_CONFIG = {
    supabaseUrl: 'https://elkcqrlyodvxaybzewax.supabase.co',
    supabaseKey: 'sb_publishable_Nwe1Wp0biFL39XNwXTMWkw_GEwFxyP-',
    storageBucket: 'lectures',
    appName: 'CTE',
    // مفتاح التنبيهات العام (VAPID). الخاص محفوظ بجدول secrets بقاعدة البيانات فقط
    vapidPublic: 'BNZXYzMUODGS_8tbZ3_Bk7ZbcitkoHsvT73qpB-VaPp94NpeCSg6G-f0tx2q8K1ejEM2HKjcQcAmAtoXKHwbZt0'
};
