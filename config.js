/* config.js — ربط التطبيق بمشروع Supabase
 *
 * قبل الربط: التطبيق يعرض المحتوى الموجود في data/seed.json (للتجربة).
 * بعد إنشاء مشروع Supabase: ضع هنا الرابط والمفتاح العام (anon / publishable) من
 * Supabase ← Project Settings ← API. هذا المفتاح عام ومسموح وضعه في الموقع؛
 * الحماية من قواعد الصلاحيات في supabase/schema.sql (الطلاب يقرؤون فقط، والمشرف وحده يعدّل).
 */
window.APP_CONFIG = {
    supabaseUrl: '',
    supabaseKey: '',
    storageBucket: 'lectures',
    appName: 'محاضرات الدفعة'
};
