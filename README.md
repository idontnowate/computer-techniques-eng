# Weigh OS — نظام صرفيات وإيرادات محطات الوزن

تطبيق ويب للهاتف (PWA) لإدارة صرفيات وإيرادات محطات الوزن.
نفس طريقة MARKET OS: **الواجهة على GitHub Pages** و**البيانات على Supabase**.

```
web/                 الواجهة (تنرفع على GitHub Pages)
  config.js          رابط Supabase والمفتاح العام  ← تعدّله مرة وحدة
supabase/schema.sql  الجداول والصلاحيات وتخزين الصور ← تلصگه بالـ SQL Editor
.github/workflows/   نشر تلقائي عند كل تحديث على main
```

## الأقسام
1. **الصرفيات**، ويا صورة المستند
2. **مسحوب من إيراد المحطة**
3. **موافقات الصرفيات**: الموظف يرفع الطلب، والمدير يوافق أو يرفض
4. **الإيراد**، ويا صورة المستند
5. **التقارير**، للمدير فقط (حسب المحطة، حسب البند، تصدير CSV، طباعة PDF)

## الصلاحيات (مفروضة من السيرفر وما تنتجاوز من التطبيق)
| | موظف المحطة | المدير |
|---|---|---|
| إضافة قيود | ✅ لمحطته فقط | ✅ لأي محطة |
| مشاهدة القيود والصور | محطته فقط | كل المحطات |
| تعديل / حذف | ❌ | ✅ |
| التقارير، المحطات، المستخدمين | ❌ | ✅ |

---

## خطوات النشر (مرة وحدة)

### 1) Supabase
1. ادخل **supabase.com** ← **New project** ← اسمه `weigh-os` (المنطقة: Frankfurt أقرب للعراق).
2. من القائمة اختار **SQL Editor** ← **New query** ← الصق محتوى `supabase/schema.sql` كامل ← **Run**.
   لازم تطلع رسالة *Success*.
3. **Authentication ← Sign In / Providers**: طفّي **Allow new users to sign up**.
   الحسابات يسويها المدير من داخل البرنامج بس.
4. **Project Settings ← API**: انسخ **Project URL** و**Publishable key** (أو anon key).
   ⚠️ لا تنسخ ولا تنطي أحد مفتاح `service_role` أو `secret`.

### 2) ربط الواجهة
عدّل `web/config.js` وحط القيمتين:
```js
window.WOS_CONFIG = {
  url: 'https://xxxxxxxx.supabase.co',
  key: 'sb_publishable_xxxxxxxx',
};
```

### 3) GitHub Pages
1. بالمستودع: **Settings ← Pages ← Build and deployment ← Source: GitHub Actions**.
2. أول ما يندمج الكود على `main`، يشتغل النشر تلقائياً (تشوفه بتبويب **Actions**).
3. **Settings ← Pages ← Custom domain**: اكتب `weigh.iptechiq.com` ← Save، وبعد ما يتفعل علّم على **Enforce HTTPS**.

### 4) الدومين
بلوحة الدومين `iptechiq.com` (نفس المكان اللي ربطت منه MARKET OS) أضف سجل:

| Type | Name | Value |
|---|---|---|
| CNAME | `weigh` | `idontnowate.github.io` |

### 5) أول تشغيل
افتح **https://weigh.iptechiq.com**. أول مرة يطلب منك تسوي حساب المدير.
بعدها: أضف المحطات (بالإنكليزي)، ثم المستخدمين وكل واحد على محطته.
من الموبايل: **إضافة إلى الشاشة الرئيسية** حتى يشتغل مثل التطبيق.

> ⚠️ سوّ حساب المدير أول ما ينفتح الرابط. صفحة "إعداد حساب المدير" تشتغل مرة وحدة بس، لأول شخص يفتحها.
