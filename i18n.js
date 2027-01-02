/* i18n.js — الواجهة بالإنكليزي (من الإعدادات ← اللغة).
 *
 * مثل Market OS: الصفحات تنكتب بالعربي كالعادة، وهذا الملف يترجم النصوص الظاهرة أول ما تنضاف للصفحة.
 * TEXT: النص العربي كما يظهر (بعد حذف المسافات الزائدة) => الإنكليزي.
 * PATTERNS: نصوص فيها أرقام أو أسماء متغيرة.
 * أسماء المواد وعناوين المحاضرات تنترجم من name_en و title_en بقاعدة البيانات (I18n.data).
 * المحتوى نفسه (الإعلانات، الشرح، أسماء الطلاب والأساتذة) يبقى مثل ما هو.
 * لإضافة ترجمة: أضف سطرًا في TEXT بنفس النص العربي الظاهر.
 */
(function () {
    const on = document.documentElement.lang === 'en';
    const TEXT = {
        // التنقل والعناوين
        'الرئيسية': 'Home', 'المواد': 'Subjects', 'الجدول': 'Timetable', 'القاعات': 'Halls', 'حسابي': 'Account',
        // المختبر الافتراضي (باقي نصوصه بالعربي والإنكليزي داخل lab.js)
        'المختبر': 'Lab', 'المختبر الافتراضي': 'Virtual Lab', 'ما كمل تحميل المختبر، النت مقطوع أو ضعيف. راح يفتح لوحده أول ما يرجع.': 'The Lab did not finish loading: your internet is off or weak. It will open by itself once it is back.',
        'محاضرات الدفعة': 'CTE Lectures', 'لوحة المشرف': 'Admin panel', 'رجوع': 'Back', 'التنقل': 'Navigation',
        'الجدول الأسبوعي': 'Weekly timetable', 'القاعات والمختبرات': 'Halls & labs', 'القاعة': 'Hall', 'المادة': 'Subject', 'المحاضرة': 'Lecture',
        'الكروبات والأسماء': 'Groups & names', 'الإعلانات': 'Announcements', 'محاضرات اليوم': "Today's classes", 'آخر المحاضرات': 'Latest lectures',
        'الكل': 'All', 'المحاضرات': 'Lectures', 'الملفات': 'Files', 'الاختبار': 'Quiz', 'الإعدادات': 'Settings',
        // الترحيب والدخول
        'أهلًا بالمهندس': 'Welcome, Engineer', 'أهلًا بالمهندسة': 'Welcome, Engineer', 'أهلًا بك': 'Welcome',
        // المشرف اللي مو طالب (رئيس القسم أو أستاذ)
        'أهلًا بالدكتور': 'Welcome, Dr.', 'أهلًا بالدكتورة': 'Welcome, Dr.', 'أهلًا بالأستاذ': 'Welcome, Mr.', 'أهلًا بالأستاذة': 'Welcome, Ms.', 'رئيس القسم': 'Head of Department', 'رئيسة القسم': 'Head of Department',
        'دخول المشرفين': 'Admin sign-in', 'الكروبات': 'Groups', 'المحادثة خاصة بالطلاب.': 'The chat is for students only.', 'انتهى دخول حساب المشرف. سجّل دخولك مرة ثانية.': 'Your admin session has ended. Please sign in again.',
        'قائمة الأسماء مشفرة، وكلمة مرورها غير كلمة مرور حسابك. اطلبها من صاحب التطبيق.': 'The names list is encrypted. Its password is not your account password. Ask the app owner for it.',
        'حفظ': 'Save', 'إلغاء': 'Cancel', 'تغيير كلمة المرور': 'Change password', 'كلمة المرور الجديدة': 'New password', 'اكتبها مرة ثانية': 'Type it again', '8 حروف أو أكثر.': '8 characters or more.', 'كلمة المرور لازم 8 حروف أو أكثر': 'The password needs 8 characters or more',
        'الكلمتين مو نفس الشي': 'The two passwords do not match', 'تغيّرت كلمة المرور': 'Password changed', 'هاي نفس كلمة المرور الحالية': 'This is your current password',
        'سجّل دخولك': 'Sign in', 'باسمك ورمزك الشخصي، حتى يطلع جدول كروبك.': "With your name and personal code, so your group's timetable shows.",
        'اسمك الثلاثي أو الرباعي': 'Your full name (in Arabic)', 'مثال: علي حسين كاظم': 'e.g. علي حسين كاظم',
        'رمزك الشخصي': 'Your personal code', 'إظهار الرمز': 'Show code', 'دخول': 'Sign in', 'جارٍ التحقق…': 'Checking…',
        'اكتب اسمك مثل ما مكتوب بقوائم القسم. الرمز 6 حروف وأرقام إنكليزية تاخذه من ممثل الدفعة، ولا تنطيه لأحد.':
            "Type your name in Arabic, as it appears in the department lists. The code is 6 English letters and digits from your batch representative. Don't share it.",
        'ما كدرنا نتأكد من اسمك لأن الإنترنت ضعيف أو مقطوع. تأكد من الاتصال وجرّب مرة ثانية.': "We couldn't check your name because the internet is weak or off. Check your connection and try again.",
        'اكتب اسمك الثلاثي على الأقل.': 'Type at least your first three names.',
        'الرمز الشخصي 6 حروف وأرقام.': 'The personal code is 6 letters and digits.',
        'الاسم أو الرمز غير صحيح. تأكد من الرمز، وجرّب اسمك': 'Wrong name or code. Check your code and try your',
        'الرباعي': 'four-part name', 'كما في قوائم القسم. إذا بقي ما يشتغل، راجع ممثل الدفعة.': 'as in the department lists. If it still fails, contact your batch representative.',
        'تعذر التحقق على هذا المتصفح. حدّث المتصفح وحاول مرة ثانية.': 'Could not verify on this browser. Update it and try again.',
        // حسابي والإعدادات
        'صار خطأ بفتح هاي الصفحة. غالبًا عندك نسخة قديمة من التطبيق.': 'This page failed to open. You probably have an old copy of the app.', 'تحديث التطبيق': 'Update the app',
        'صوت الفتح': 'Opening sound', 'صوت الإشعار': 'Notification sound', 'جرّب إشعار حتى تسمع الصوت': 'Send a test notification to hear it', 'جرّب': 'Try', 'بعد ثانيتين يوصلك إشعار تجربة': 'A test notification arrives in 2 seconds', 'تعذر إرسال الإشعار': 'Could not send the notification', 'صوت خفيف ويه انميشن الفتح': 'A soft sound with the opening animation',
        'وين القاعة': 'Where is it?', 'محاضرات المادة': 'Lectures', 'آخر إعلان': 'Latest announcement', 'آخر الإعلانات': 'Latest announcements', 'لا توجد محاضرات': 'No classes', 'محاضرة واحدة': '1 lecture',
        'بلّغ عن مشكلة': 'Report a problem', 'الخصوصية': 'Privacy', 'مواد': 'Subjects', 'الكروب': 'Group',
        'مشرف': 'Admin', 'الكروب غير معروف': 'Unknown group', 'جدولي': 'My timetable', 'تسجيل الخروج': 'Sign out',
        'تسجيل الخروج من هذا الجهاز؟': 'Sign out on this device?',
        'أسماء الطلاب وتقسيم الكروبات تظهر للمشرف فقط.': 'Student names and groups are visible to the admin only.',
        'المظهر': 'Appearance', 'داكن': 'Dark', 'فاتح': 'Light', 'تلقائي': 'Auto', 'اللغة': 'Language', 'الحركة': 'Animations',
        'تشغيل': 'On', 'إيقاف': 'Off', 'التلقائي يتبع إعداد الموبايل': 'Auto follows your phone setting',
        // التثبيت والاتصال
        'ثبّت التطبيق': 'Install the app', 'تثبيت': 'Install', 'ليس الآن': 'Not now', 'التطبيق مثبّت على هذا الجهاز': 'The app is installed on this device',
        'يفتح أسرع، ويشتغل بدون إنترنت، ويبقى دخولك محفوظ.': 'Opens faster, works offline, and keeps you signed in.',
        'طريقة التثبيت على الآيفون': 'How to install on iPhone', 'فهمت': 'Got it',
        'اضغط زر المشاركة': 'Tap the Share button', 'بالأسفل في Safari': 'at the bottom of Safari',
        'اختر «إضافة إلى الشاشة الرئيسية»': 'Choose "Add to Home Screen"', 'انزل بالقائمة إذا ما بان': 'scroll down if you don\'t see it',
        'اضغط «إضافة»': 'Tap "Add"', 'وراح تطلع أيقونة التطبيق ويا تطبيقاتك': 'and the app icon will appear with your apps',
        'أنت فاتح التطبيق من داخل تطبيق ثاني': 'You opened the app inside another app',
        'افتحه بـ Safari أو Chrome حتى تكدر تثبته ويبقى دخولك محفوظ: اضغط ⋯ أو ⋮ ثم «فتح في المتصفح».':
            'Open it in Safari or Chrome so you can install it and stay signed in: tap ⋯ or ⋮ then "Open in browser".',
        'نسخ الرابط': 'Copy link', 'تم نسخ الرابط': 'Link copied',
        'بدون إنترنت · تشوف آخر نسخة محفوظة': 'Offline · showing the last saved copy', 'رجع الاتصال · تم التحديث': 'Back online · updated', 'رجع الاتصال': 'Back online',
        'أنت بدون إنترنت ولا توجد نسخة محفوظة بعد. افتح التطبيق مرة مع الإنترنت.': "You're offline and nothing is saved yet. Open the app once with internet.",
        // المواد والمحاضرات
        'قريبًا': 'Soon', 'محاضرة': 'lecture', 'محاضرتان': '2 lectures', 'لا توجد مواد بعد': 'No subjects yet', 'لا توجد محاضرات بعد': 'No lectures yet',
        'المادة غير موجودة': 'Subject not found', 'المحاضرة غير موجودة': 'Lecture not found',
        'لم تُرفع ملفات لهذه المحاضرة بعد': 'No files uploaded for this lecture yet', 'لا يوجد اختبار لهذه المحاضرة بعد': 'No quiz for this lecture yet',
        'فتح': 'Open', 'تنزيل': 'Download', 'ملف': 'file',
        'فيديو': 'Video', 'فيديو الشرح': 'Explanation video', 'صوت إنكليزي مع ترجمة عربية': 'English voice with Arabic subtitles',
        'فيديو الشرح بالإنكليزي': 'Explanation video (English)', 'صوت عربي': 'Arabic voice',
        'ملفات PowerPoint تُنزَّل وتُفتح ببرنامج العروض.': 'PowerPoint files download and open in a slides app.', 'البوابة': 'Gate', 'الوضع الأصلي': 'Reset view', 'تدوير لليسار': 'Turn left', 'تدوير لليمين': 'Turn right',
        'المحاضرة مع الشرح': 'Lecture with explanation', 'المحاضرة الأصلية': 'Original lecture', 'الفصل مع الشرح': 'Chapter with explanation', 'الفصل الأصلي': 'Original chapter',
        'المحاضرة المترجمة': 'Translated lecture', 'الفصل المترجم': 'Translated chapter',
        'السؤال': 'Question', 'من': 'of', 'التالي': 'Next', 'النتيجة': 'Result', 'إعادة الاختبار': 'Retake quiz', 'إجابات صحيحة': 'correct answers',
        'ممتاز! كل الإجابات صحيحة': 'Excellent! All answers are correct', 'أداء رائع': 'Great job',
        'جيد، راجع الأسئلة التي أخطأت فيها': 'Good, review the questions you missed', 'راجع شرح المحاضرة ثم أعد المحاولة': 'Review the lecture explanation and try again',
        // الجدول والقاعات
        'كل الدفعة': 'Whole batch', 'لا توجد محاضرات اليوم': 'No classes today', 'اليوم عطلة': 'Day off today', 'لم يُضف الجدول بعد': 'No timetable yet',
        'القاعة غير محددة': 'Hall not set', 'نظري': 'Lecture', 'عملي': 'Lab', 'مناقشة': 'Tutorial',
        'إضافة قاعة': 'Add hall', 'إضافة قاعة بهذا الطابق': 'Add a hall on this floor', 'تعديل القاعة': 'Edit hall',
        'ابحث عن قاعة أو مختبر…': 'Search halls or labs…', 'قاعات أخرى': 'Other halls', 'لم تُضف القاعات بعد': 'No halls yet', 'لا توجد نتائج': 'No results',
        'الموقع غير محدد بعد': 'Location not set yet', 'القاعة غير موجودة': 'Hall not found', 'كيف أوصل؟': 'How to get there?',
        'فتح الموقع على الخريطة': 'Open in maps', 'المحاضرات في هذه القاعة': 'Classes in this hall',
        'مختبر المعالج': 'Processor Lab', 'معالج وحاسبة دقيقة': 'Microprocessor & Microcomputer Lab', 'مختبر الرسم الهندسي': 'Engineering Drawing Lab', 'مختبر الورش الهندسية': 'Engineering Workshops Lab', 'مختبر الأسس': 'Fundamentals Lab',
        'الطابق الأرضي': 'Ground floor', 'الطابق الأول': '1st floor', 'الطابق الثاني': '2nd floor', 'الطابق الثالث': '3rd floor', 'الطابق الرابع': '4th floor', 'الطابق الخامس': '5th floor', 'الطابق السادس': '6th floor',
        'الدراسة المسائية · المستوى الأول': 'Evening study · First year',
        // نزل جديد
        'نزل جديد': 'Just added', 'إخفاء': 'Hide', 'المحاضرات الجديدة': 'New lectures', 'محاضرتان جديدتان': '2 new lectures',
        'مرة باليوم': 'Once a day', 'كل مرة': 'Every time',
        // المشرف والأسماء
        'إضافة قائمة طلاب': 'Add a student list', 'طالب واحد': '1 student', 'طالبين': '2 students', 'إضافة': 'Add', 'اختار الكروب': 'Choose a group',
        'انسخ القائمة من Excel أو Word أو واتساب والصقها هنا. الاسم الثلاثي أو الرباعي يكفي، وإذا مكتوب وياه الكروب أو رقم الهاتف نقراه وحدنا.':
            'Copy the list from Excel, Word or WhatsApp and paste it here. Three or four names are enough. A group or phone number written next to the name is read automatically.',
        'كروب الأسماء اللي ما مكتوب كروبها': 'Group for names that come without one', 'ما لكينا أسماء بالنص': 'No names found in this text',
        'جاهز للإضافة': 'Ready to add', 'بدون كروب': 'No group', 'يحتاج تعديل': 'To fix', 'مسجل من قبل': 'Registered', 'مكرر بالقائمة': 'Repeated',
        'هاي ما تنضاف لحد ما تتعدل': 'These can be added once you fix them', 'الاسم لازم يكون بالعربي، مثل ما الطالب يكتبه لمن يدخل': 'The name must be in Arabic, as the student types it to sign in',
        'اسم واحد بس. اكتب الاسم الثلاثي': 'Only one name. Write at least three', 'الاسم ثنائي. اكتب الثلاثي على الأقل': 'Only two names. Write at least three',
        'حتى ينحفظون لازم تدخل بحسابك من': 'To save them, first sign in from the', 'أول، وترجع هنا. القائمة اللي لصقتها تبقى.': 'and come back here. The list you pasted stays.',
        'جارٍ التأكد…': 'Checking…', 'جارٍ تحديث القائمة…': 'Updating the list…',
        'قائمة الأسماء تغيّرت من جهاز ثاني، وحدّثناها هسه. راجع الأعداد واضغط إضافة مرة ثانية.': 'The names list was changed on another device and is now up to date. Check the numbers and press Add again.', 'كمّل الباقي': 'Finish the rest', 'ملف الرموز (Excel)': 'Codes file (Excel)', 'كل الأسماء': 'All names',
        'كل طالب إله رمز. أرسله إله على الخاص، ولا تنشر القائمة بالكروب: اللي يعرف الاسم والرمز يكدر يدخل بدال صاحبه.':
            "Every student has a code. Send it to them privately, and don't post the list in the group: anyone who knows a name and its code can sign in as that student.",
        'جارٍ تجهيز المحادثة إلهم… خلي الصفحة مفتوحة شوية.': 'Setting up their chat… Keep this page open for a moment.', 'المحادثة جاهزة إلهم.': 'Their chat is ready.',
        'المحادثة بعدها ما جاهزة إلهم. من صفحة الأسماء اضغط «تجهيز المحادثة لكل الطلاب».': 'Their chat is not ready yet. On the names page, press «تجهيز المحادثة لكل الطلاب».',
        'الإنترنت ضعيف أو مقطوع. تأكد من الاتصال وجرّب مرة ثانية.': 'The internet is weak or off. Check your connection and try again.',
        'للمشرف فقط': 'Admin only', 'قائمة الأسماء مشفرة. اكتب كلمة مرور المشرف لعرضها.': 'The names list is encrypted. Enter the admin password to view it.',
        'كلمة المرور': 'Password', 'تذكرها على هذا الجهاز': 'Remember on this device', 'عرض الأسماء': 'Show names', 'جارٍ الفتح…': 'Opening…',
        'جارٍ فتح القائمة…': 'Opening the list…', 'كلمة المرور غير صحيحة': 'Wrong password', 'ابحث عن اسم طالب…': 'Search a student name…',
        'اضغط على رمز أي طالب حتى تنسخ رسالة فيها اسمه ورمزه، وأرسلها له على الخاص.': "Tap a student's code to copy a message with their name and code, then send it privately.",
        'لا توجد أسماء': 'No names', 'جدوله': 'Timetable', 'قفل القائمة': 'Lock the list', 'لم تُضف الكروبات بعد': 'No groups yet',
        'نسخ رسالة الدخول': 'Copy sign-in message',
        'الإبلاغ عن مشكلة': 'Report a problem', 'واجهتك مشكلة أو عندك اقتراح؟ راسلني على واتساب أو اتصل.': 'Found a problem or have a suggestion? Message me on WhatsApp or call.',
        'واتساب': 'WhatsApp', 'اتصال': 'Call', 'انسخ الرسالة:': 'Copy the message:', 'هاي الصفحة تحتاج إنترنت. تأكد من الاتصال وجرّب مرة ثانية.': 'This page needs internet. Check your connection and try again.', 'إعادة المحاولة': 'Try again',
        'جارٍ التحميل…': 'Loading…', 'النت ضعيف، بعده يحمّل…': 'Weak connection, still loading…',
        'ما كمل التحميل، النت مقطوع أو ضعيف. راح تفتح الصفحة لوحدها أول ما يرجع.': 'It did not finish loading: your internet is off or weak. The page will open by itself once it is back.',
        'التنبيهات': 'Notifications', 'توصلك المحاضرات الجديدة والإعلانات وتذكير الامتحانات': 'Get new lectures, announcements and exam reminders', 'توصلك المحاضرات الجديدة والإعلانات وتذكير الامتحانات ورسائل المحادثة': 'Get new lectures, announcements, exam reminders and chat messages',
        'ثبّت التطبيق على الشاشة الرئيسية حتى توصلك التنبيهات': 'Add the app to your Home Screen to get notifications',
        'مقفولة من إعدادات المتصفح. فعّلها من إعدادات الموقع ثم ارجع هنا': 'Blocked in browser settings. Allow them in site settings, then come back',
        'التنبيهات مقفولة من إعدادات المتصفح. فعّلها من إعدادات الموقع ثم ارجع هنا': 'Notifications are blocked in browser settings. Allow them in site settings, then come back',
        'هذا المتصفح ما يدعم التنبيهات': 'This browser does not support notifications',
        'فعّل التنبيهات': 'Turn on notifications', 'يوصلك إشعار أول ما تنزل محاضرة جديدة أو إعلان، وتذكير قبل كل امتحان بيوم.': 'Get notified as soon as a new lecture or announcement is posted, and reminded the day before each exam.',
        'تفعيل': 'Turn on', 'تفعّلت التنبيهات': 'Notifications on', 'توقفت التنبيهات': 'Notifications off', 'ما تفعّلت التنبيهات': 'Notifications not enabled',
        'التنبيهات مقفولة من إعدادات المتصفح': 'Notifications are blocked in browser settings', 'تعذر تفعيل التنبيهات، جرّب مرة ثانية': 'Could not enable notifications, try again',
        'سياسة الخصوصية': 'Privacy policy', 'آمن: ما يوصل لأي شي بموبايلك إلا اللي توافق عليه': 'Safe: it reaches nothing on your phone except what you allow', 'وين القاعة؟': 'Where is it?', 'التطوير بواسطة': 'Developed by', 'منتظر محمد عباس': 'Muntadher Mohammed Abbas', 'مثبّت': 'Pinned', 'اليوم': 'Today', 'جديد': 'New', 'أمس': 'Yesterday', 'قبل يومين': '2 days ago', 'كمّل الدراسة': 'Continue studying', 'الخريطة': 'Map', 'لا توجد إعلانات بعد': 'No announcements yet', 'أهلًا بالمهندسين': 'Welcome, engineers', 'خريطة الجامعة': 'Campus map', 'اضغط على البناية': 'Tap a building', 'العمادة': 'Deanship', 'مختبرات': 'Labs', 'قسم الهندسة': 'Engineering Dept.',
        'B · مختبرات': 'B · Labs', 'ما مضافة قاعات بهذا الطابق بعد': 'No halls added on this floor yet', 'طابق غير محدد': 'Floor not set', 'إغلاق': 'Close', 'خلف البناية A ومتصلة بيها': 'behind building A, connected to it', 'شنو ينحفظ ووين': 'What is stored, and where',
        // الإعدادات (v71)
        'المحادثة': 'Chat', 'الشريط السفلي': 'Bottom bar', 'المواد والمحاضرات': 'Subjects & lectures', 'البيانات والتخزين': 'Data & storage', 'أقسام الإعدادات': 'Settings sections',
        'الوضع': 'Mode', 'لون التطبيق': 'App color', 'فيروزي': 'Cyan', 'أزرق': 'Blue', 'بنفسجي': 'Violet', 'وردي': 'Pink', 'برتقالي': 'Orange', 'أخضر': 'Green',
        'حجم العرض': 'Display size', 'يكبّر أو يصغّر الكتابة والصفحات': 'Makes text and pages bigger or smaller', 'صغير': 'Small', 'عادي': 'Normal', 'كبير': 'Large', 'أكبر': 'Larger',
        'تقليل الشفافية': 'Reduce transparency', 'خلفيات ثابتة بدل الزجاج المضبب: أوضح وأخف على الموبايل': 'Solid backgrounds instead of frosted glass: clearer and lighter on phones',
        'تأثير الزجاج السائل': 'Liquid glass effect', 'انكسار الضوء على حواف الشريط والنوافذ': 'Light bending on the edges of the bar and windows',
        'شاشة الفتح': 'Opening screen', 'انميشن الشعار لما تفتح التطبيق': 'The logo animation when the app opens', 'صوت خفيف ويا انميشن الفتح': 'A soft sound with the opening animation',
        'المجسمات والصور': '3D pictures', 'مجسمات المواد والصفحات وأغلفة الملفات. أطفئها إذا تريد أيقونات بسيطة بدالها': 'The subject and page pictures and the file covers. Turn them off for simple icons instead',
        'دائمًا': 'Always', 'أسماء الأقسام تحت الأيقونات': 'Names under the icons', 'أطفئها حتى يبقى الشريط أيقونات بس': 'Turn off to keep icons only', 'الترتيب الافتراضي': 'Default order',
        'الرئيسية وحسابي يبقون دائمًا بالشريط، لأن الإعدادات من حسابي. القسم المخفي ينفتح من الروابط داخل التطبيق.': 'Home and Account always stay in the bar, because Settings live in Account. A hidden section still opens from links inside the app.',
        'رجع الشريط مثل ما كان': 'The bar is back to default',
        'الترحيب والتاريخ': 'Greeting and date', 'المحاضرة الحالية أو الجاية': 'Current or next class', 'اقتراح التثبيت وتفعيل التنبيهات': 'Install and notification tips',
        'تبويب الاختبار بالمحاضرات': 'Quiz tab in lectures', 'أطفئه إذا ما تريد اختبارات المراجعة': "Turn off if you don't want review quizzes",
        'توفير البيانات': 'Data saver', 'الفيديو ما يتحمّل إلا لما تضغط تشغيل، وبدون صور الغلاف': 'Videos load only when you press play, without cover images',
        'صيغة الوقت': 'Time format', 'الأسبوع كله بالموبايل': 'Whole week on phones', 'بدل يوم واحد بأزرار الأيام': 'Instead of one day with day buttons',
        'خريطة الجامعة ثلاثية الأبعاد': '3D campus map', 'أطفئها إذا الموبايل يثقل، وتبقى البنايات وقائمة القاعات': 'Turn off if your phone gets slow; buildings and the hall list stay',
        'آخر قسم': 'Last room', 'كروبي': 'My group', 'العام': 'General', 'القسم العام': 'General room', 'أطفئه إذا تريد قسم كروبك بس': 'Turn off to keep only your group room',
        // المحادثة: نصوص الصفحة نفسها بالعربي والإنكليزي داخل chat.js، وهاي للدخول والإعدادات
        'كروبك': 'your group', 'مباشر': 'Live', 'الرسالة': 'Message', 'إرسال': 'Send', 'حذف': 'Delete', 'فتح المحادثة': 'Open the chat', 'الرمز غير صحيح.': 'The code is not correct.', 'صفحة الكروبات': 'Groups page',
        'حجم الكتابة': 'Text size', 'خلفية المحادثة': 'Chat background', 'دوائر': 'Circuits', 'نقاط': 'Dots', 'مربعات': 'Grid', 'سادة': 'Plain', 'لمن تفتح المحادثة': 'When you open the chat', 'القائمة': 'List',
        'عدّاد الرسائل الجديدة': 'New message counter', 'رقم على قسم المحادثة بالشريط، وعلى أيقونة التطبيق': 'A number on the Chat tab and on the app icon',
        'إشعارات المحادثة': 'Chat notifications', 'توصلك والتطبيق مسدود': 'They reach you even when the app is closed', 'الردود عليّ': 'Replies to me', 'مطفية': 'Off',
        'صور البروفايل': 'Profile photos', 'أطفئها إذا تريد الحروف الأولى من الاسم بدل صور الطلاب': 'Turn off to see initials instead of student photos',
        'تحميل الصور وحدها': 'Load photos automatically', 'أطفئها حتى ما تتحمّل صورة إلا لمن تضغط عليها': 'Turn off to load a photo only when you tap it',
        'السحب للرد': 'Swipe to reply', 'اسحب الرسالة لليمين أو لليسار حتى ترد عليها': 'Swipe a message left or right to reply to it', 'ضغطتين للإعجاب': 'Double tap to like', 'اضغط على الرسالة مرتين ورا بعض': 'Tap a message twice quickly',
        'أصوات المحادثة': 'Chat sounds', 'صوت خفيف لمن ترسل أو توصلك رسالة والمحادثة مفتوحة': 'A soft sound when you send or get a message while the chat is open',
        'إخفاء نشاطي': 'Hide my activity', 'محد يعرف إذا قريت أو متصل أو تكتب، وأنت هم ما تشوف نشاط غيرك': 'Nobody sees when you read, are online or typing, and you do not see it for others',
        'الإرسال بزر Enter': 'Send with Enter', 'على الحاسبة: Enter يرسل، و Shift+Enter سطر جديد': 'On computers: Enter sends, Shift+Enter adds a new line',
        'العملي: مبادئ الهندسة الكهربائية': 'Electrical principles: practical', 'مختبر الدوائر: ابنِ دائرتك': 'Circuit lab: build your own',
        'تجارب الدوائر الكهربائية': 'Electric circuit experiments', 'البوابات المنطقية': 'Logic gates', 'المحاكاة الرقمية': 'Digital simulation', 'تجارب المعالجات': 'Processor experiments',
        'المختبرات وأدواتها': 'Labs and their tools', 'داخل المختبر': 'Inside the lab', 'طاولة الأجهزة': 'Instrument bench',
        'صورة الطاولة بمختبر الكهرباء. أطفئها إذا تريد الأجهزة قائمة مثل باقي الأدوات': 'The bench picture in the electrical lab. Turn it off to list the instruments like the other tools',
        'حركة التيار بالدوائر': 'Current flow in circuits', 'النقاط اللي تمشي على الأسلاك باتجاه التيار': 'The dots moving along the wires in the direction of the current',
        'إشعارات المحاضرات والإعلانات': 'Lecture and announcement notifications', 'لغة التطبيق': 'App language',
        'المساحة المستخدمة على هذا الجهاز': 'Space used on this device', 'ملفات المحاضرات المحفوظة': 'Saved lecture files', 'تنمسح من الجهاز وتتحمّل من جديد لما تفتحها': 'Removed from this device and downloaded again when you open them',
        'امسح': 'Clear', 'نتائج الاختبارات': 'Quiz results', 'أفضل نتيجة سجلتها بكل اختبار': 'Your best score in each quiz', 'شغلك بالمختبر': 'Your Lab work',
        'الدوائر والمقاومات والرسوم اللي سويتها': 'The circuits, resistors and drawings you made', 'كل الإعدادات': 'All settings', 
        'انمسحت': 'Cleared', 'رجعت الإعدادات مثل أول مرة': 'Settings are back to default',
        'تمسح ملفات المحاضرات المحفوظة على هذا الجهاز؟': 'Clear the lecture files saved on this device?', 'تمسح نتائج اختباراتك؟': 'Clear your quiz results?',
        'تمسح دوائرك ومقاوماتك ورسومك بالمختبر؟': 'Clear your Lab circuits, resistors and drawings?', 'ترجّع كل الإعدادات مثل أول مرة؟': 'Reset all settings to default?',
        'كل أقسام الرئيسية مخفية.': 'All home sections are hidden.', 'رجّعها من الإعدادات': 'Bring them back in Settings', 'كل المواد مخفية.': 'All subjects are hidden.', 'مادة وحدة مخفية': 'One subject is hidden',
        'البنايات': 'Buildings',
        // الإعدادات: صفحة لكل قسم، ووضع الأداء (v91)
        'كل خانة بيها إعداداتها وحدها، والبقية بالفهرس': 'Each tile opens its own settings; the rest are in the list', 'شكل التطبيق': 'How the app looks', 'أقسام التطبيق': 'App sections', 'التنبيهات والتخزين': 'Notifications & storage',
        'الحركة والأداء': 'Motion & performance', 'فتح التطبيق': 'Opening the app', 'إرجاع كل الإعدادات': 'Reset all settings', 'مثل أول مرة، واللغة تبقى': 'Back to how they were at first; the language stays',
        'وضع الأداء': 'Performance mode', 'كامل': 'Full', 'خفيف': 'Lite', 'هسه خفيف، لأن هذا الجهاز يتأخر بالمؤثرات': 'Lite for now, because this device is slow with effects',
        'أشرطة ونوافذ بلا تضبيب، والصفحات تفتح بلا حركة. أسرع وأخف على البطارية': 'No blur behind bars and windows, and pages open without animation. Faster and easier on the battery',
        'هسه كامل. وإذا الجهاز صار يتأخر، يتحول للخفيف وحده': 'Full for now. If this device becomes slow, it switches to Lite by itself', 'الزجاج والحركة بكل تفاصيلهم، حتى إذا الجهاز بطيء': 'All the glass and motion, even if the device is slow',
        'صار التطبيق بالوضع الخفيف حتى يمشي أسرع على جهازك. تغيّره من الإعدادات: الحركة والأداء': 'The app switched to Lite mode so it runs faster on your device. Change it in Settings: Motion & performance',
        'مطفية من إعدادات الجهاز نفسه': 'Turned off in the settings of this device', 'ظهور الصفحات والنوافذ، وحركة الخارطة والمجسمات': 'Pages and windows appearing, and the map and 3D pictures moving',
        'الأزرار وأسماء المواد والمحاضرات': 'Buttons, and the names of subjects and lectures', 'الظاهر بالصفحة الرئيسية': 'Shown on Home', 'المواد الظاهرة': 'Subjects shown', 'داخل المادة والمحاضرة': 'Inside subjects and lectures',
        'التجارب الظاهرة': 'Experiments shown', 'داخل التجارب': 'Inside the experiments', 'حركة الطلاب والسيارات': 'People and cars moving', 'أطفئها إذا تريد الخارطة هادئة': 'Turn off if you want a still map',
        'الشكل': 'Look', 'الأقسام': 'Rooms', 'الرسائل': 'Messages', 'إشعارات المحادثة وعدّادها بقسم التنبيهات': 'Chat notifications and the counter are in Notifications', 'المحاضرات والإعلانات': 'Lectures and announcements',
        'استهلاك النت': 'Data use', 'المحفوظ على هذا الجهاز': 'Saved on this device', 'كلها ظاهرة': 'All shown', 'واحد مخفي': '1 hidden', 'شغّالة': 'On', 'تحتاج تثبيت التطبيق': 'Needs the app installed', 'مقفولة من المتصفح': 'Blocked in the browser', 'ما مدعومة': 'Not supported',
        '24 ساعة': '24-hour clock', '12 ساعة': '12-hour clock', 'خريطة ثلاثية الأبعاد': '3D map', 'قائمة بلا خريطة': 'List without the map', 'نشاطك مخفي': 'Activity hidden', 'بلا حركة': 'No motion', 'توفير البيانات شغّال': 'Data saver on',
        // أدوات المذاكرة والبحث (v72)
        'بالمفضلة': 'In favorites', 'أضفها للمفضلة': 'Add to favorites', 'درستها': 'Studied', 'علّمها مدروسة': 'Mark as studied', 'احفظها بالجهاز': 'Save on device', 'محفوظة بالجهاز': 'Saved on device',
        'محفوظ على جهازك': 'Saved on your device', 'ملاحظاتي': 'My notes', 'اكتب ملاحظاتك عن هاي المحاضرة… تنحفظ على جهازك بس': 'Write your notes about this lecture… saved on your device only', 'انحفظت': 'Saved',
        'المفضلة': 'Favorites', 'المحاضرات المفضلة': 'Favorite lectures', 'انضافت للمفضلة، وتلكاها بالرئيسية': 'Added to favorites; you will find it on Home', 'انشالت من المفضلة': 'Removed from favorites',
        'عاشت إيدك! انعلّمت مدروسة': 'Well done! Marked as studied', 'المتصفح ما يدعم الحفظ بالجهاز': "This browser can't save files on the device",
        'تحذف ملفات هاي المحاضرة من جهازك؟ تكدر تحفظها مرة ثانية.': "Delete this lecture's files from your device? You can save them again.", 'انحذفت من الجهاز': 'Deleted from the device',
        'انحفظت: تنفتح هسه حتى بدون إنترنت': 'Saved: it now opens even without internet', 'ما كملت الحفظ. تأكد من الإنترنت وجرّب مرة ثانية': 'Saving did not finish. Check your internet and try again',
        'المذاكرة': 'Studying', 'المحاضرات المدروسة والمفضلة وملاحظاتك': 'Studied and favorite lectures, and your notes', 'تمسح المحاضرات المدروسة والمفضلة وملاحظاتك؟': 'Clear your studied and favorite lectures and your notes?',
        'البحث': 'Search', 'ابحث عن مادة أو محاضرة أو قاعة…': 'Search for a subject, lecture or hall…', 'إعلان': 'Announcement',
        'اكتب اسم مادة أو محاضرة أو قاعة، أو مصطلح إنكليزي حتى يطلع معناه، أو كلمة من إعلان أو من ملاحظاتك.': 'Type a subject, lecture or hall, an English term to see its meaning, or a word from an announcement or your notes.',
        'عدّاد الإعلانات الجديدة': 'New announcements counter', 'رقم صغير على قسم التنبيهات لما ينزل إعلان جديد': 'A small number on Notifications when a new announcement arrives',
        'أضفه لتقويمك': 'Add to my calendar', 'ما بيه محاضرات بهذا الكروب': 'This group has no classes',
        'الجدول بتقويم موبايلك': 'Timetable in your phone calendar', 'ملف واحد بكل المحاضرات': 'One file with all classes', 'نزّل ملف التقويم': 'Download the calendar file', 'تقويم Google': 'Google Calendar',
        'تتكرر المحاضرات كل أسبوع لحد نهاية حزيران، وإذا تغيّر الجدول لازم تعدلها بنفسك.': 'Classes repeat every week until the end of June. If the timetable changes, you need to update them yourself.',
        'للآيفون وتقويم الحاسبة: افتح الملف واختر إضافة الكل. بيه تذكير قبل كل محاضرة بربع ساعة.': 'For iPhone and computer calendars: open the file and choose Add All. It includes a reminder 15 minutes before each class.',
        'للأندرويد: اضغط على كل محاضرة، وتأكد إن التكرار أسبوعي، واحفظها.': 'For Android: tap each class, check that it repeats weekly, and save it.', 'نزل الملف: افتحه وأضفه لتقويمك': 'File downloaded: open it and add it to your calendar',
        // مواعيد الامتحانات (v75)
        'مواعيد الامتحانات': 'Exam dates', 'عدّاد الامتحان الجاي': 'Countdown to the next exam', 'امتحان نصف السنة': 'Mid-year exam', 'امتحان شهري': 'Monthly exam', 'امتحان نهائي': 'Final exam', 'امتحان الدور الثاني': 'Second-round exam', 'كوز': 'Quiz', 'امتحان المادة': 'Exam',
        'أيام': 'days', 'يوم': 'day', 'ساعة': 'hour', 'ساعات': 'hours', 'دقيقة': 'min', 'بدأ': 'Started', 'باجر': 'Tomorrow', 'باقي يومين': '2 days left', 'بدأ الامتحان': 'The exam has started', 'اليوم · باقي ساعة': 'Today · 1 hour left', 'اليوم · باقي ساعتين': 'Today · 2 hours left',
        'بعده': 'Then', 'المطلوب': 'Covers', 'مادة': 'Subject', 'القاموس': 'Glossary', 'أضف المواعيد لتقويم موبايلك': 'Add the dates to your phone calendar', 'امتحانات خلصت': 'Past exams', 'إضافة امتحان': 'Add an exam', 'تعديل': 'Edit',
        'بعدها ما نزلت مواعيد امتحانات جاية. أول ما تنزل تلكاها هنا.': 'No upcoming exam dates yet. They will appear here as soon as they are published.',
        'مواعيد الامتحانات بتقويمك': 'Exam dates in your calendar', 'إذا تغيّر موعد امتحان لازم تعدله بتقويمك بنفسك.': 'If an exam date changes, you need to update it in your calendar yourself.', 'ملف واحد بكل الامتحانات': 'One file with all exams',
        'للآيفون وتقويم الحاسبة: افتح الملف واختر إضافة الكل. بيه تذكير قبل كل امتحان بيوم وبساعتين.': 'For iPhone and computer calendars: open the file and choose Add All. It reminds you one day and two hours before each exam.', 'للأندرويد: اضغط على كل امتحان واحفظه.': 'For Android: tap each exam and save it.',
        'فعّل التنبيهات حتى يوصلك تذكير قبل كل امتحان بيوم': 'Turn on notifications to get a reminder the day before each exam', 'يوصلك إشعار تذكير قبل كل امتحان بيوم': 'You will get a reminder the day before each exam', 'كل المواعيد': 'All dates',
        // قاموس المصطلحات (v74)
        'قاموس المصطلحات': 'Glossary', 'المعنى والتعريف واللفظ': 'Meaning, definition and audio', 'المصطلحات': 'Terms', 'كلمات الأسئلة': 'Exam words', 'مصطلحات أخرى': 'Other terms', 'تجي بصيغة الأسئلة': 'Used in the wording of questions', 'اعرض كل المصطلحات': 'Show all terms', 'اختبر نفسك': 'Test yourself',
        'ترتيب أبجدي': 'A–Z order', 'ترتيب حسب المحاضرات': 'Order by lecture', 'ابحث بالإنكليزي أو بالعربي…': 'Search in English or Arabic…', 'البحث بالقاموس': 'Search the glossary', 'لا يوجد قاموس لهذه المادة بعد': 'This subject has no glossary yet',
        'جهازك ما بيه صوت إنكليزي لللفظ': 'Your device has no English voice for pronunciation',
        'راجع هاي المصطلحات': 'Revise these terms', 'راجع المصطلحات ثم أعد المحاولة': 'Revise the terms, then try again', 'مصطلح واحد': '1 term', 'مصطلحان': '2 terms',
        'زره بصفحة المادة والمحاضرة، ونتائجه بالبحث': 'Its button on the subject and lecture pages, and its results in search',
        // الاختبار الشامل (v73)
        'اختبار شامل': 'Full-subject exam', 'الاختبارات الشاملة': 'Full-subject exams', 'عدد الأسئلة': 'Number of questions', 'اختبار جديد': 'New exam', 'اختر محاضرة وحدة على الأقل': 'Choose at least one lecture',
        'أسئلة عشوائية من محاضرات المادة حتى تراجع قبل الامتحان. كل مرة تطلع أسئلة مختلفة.': "Random questions from this subject's lectures, to revise before the exam. You get different questions every time.",
        'لا يوجد اختبار شامل لهذه المادة بعد': 'This subject has no full exam yet', 'راجع شرح المحاضرات ثم أعد المحاولة': 'Revise the lectures, then try again', 'راجع هاي المحاضرات': 'Revise these lectures',
        'من المحاضرة': 'From lecture', 'سؤال واحد': '1 question', 'سؤالان': '2 questions', 'سؤال واحد غلط': '1 wrong answer', 'سؤالين غلط': '2 wrong answers', 'نتيجة مراجعة الأخطاء': 'Mistakes review result',
        'تسجيل الخروج من هذا الجهاز؟ راح تنمسح منه ملاحظاتك، والمحاضرات المفضلة والمدروسة، ونتائج اختباراتك، ودوائرك ورسومك بالمختبر.': 'Sign out on this device? Your notes, favorite and studied lectures, quiz results, and Lab circuits and drawings will be deleted from it.',
    };
    const DAYS = { 'السبت': 'Saturday', 'الأحد': 'Sunday', 'الاثنين': 'Monday', 'الثلاثاء': 'Tuesday', 'الأربعاء': 'Wednesday', 'الخميس': 'Thursday', 'الجمعة': 'Friday' };
    const MONTHS = { 'كانون الثاني': 'Jan', 'شباط': 'Feb', 'آذار': 'Mar', 'نيسان': 'Apr', 'أيار': 'May', 'حزيران': 'Jun', 'تموز': 'Jul', 'آب': 'Aug', 'أيلول': 'Sep', 'تشرين الأول': 'Oct', 'تشرين الثاني': 'Nov', 'كانون الأول': 'Dec' };
    Object.assign(TEXT, DAYS);
    const word = w => TEXT[w] || w;
    const PATTERNS = [
        [/^2 محاضرتان$/, () => '2 lectures'],
        [/^(\d+) (?:محاضرات|محاضرة) جديدة$/, (m, n) => `${n} new lectures`],
        [/^(\d+) طلاب$/, (m, n) => `${n} students`],
        [/^(\d+) مخفية$/, (m, n) => `${n} hidden`],
        [/^إضافة (طالب واحد|طالبين|\d+ (?:طلاب|طالب))$/, (m, n) => `Add ${tr(n)}`],
        [/^انضاف (طالب واحد|طالبين|\d+ (?:طلاب|طالب))$/, (m, n) => `Added ${tr(n)}`],
        [/^(طالب واحد|طالبين|\d+ (?:طلاب|طالب)) ما (?:انضاف|انضافوا): (.*)$/, (m, n, w) => `Not added yet: ${tr(n)}. ${tr(w) || w}`],
        [/^السطر (\d+) · (.+)$/, (m, n, w) => `Line ${n} · ${tr(w) || w}`],
        [/^جارٍ إنشاء الرموز… (\d+) من (\d+)$/, (m, a, b) => `Creating codes… ${a} of ${b}`],
        [/^(?:اسم واحد|(\d+) (?:أسماء|اسم)) بدون كروب\. .*«(.+)» قبلهم\.$/, (m, n, g) => `${n || 1} without a group. Choose it above, or write a line like «${g}» before them.`],
        [/^مسجلين من قبل بكروب ثاني، وما يتغير كروبهم من هنا: (.+)$/, (m, l) => `Already registered in another group, which stays as it is: ${l}`],
        [/^أسطر تجاهلناها لأنها عناوين أو أرقام: (.+)$/, (m, l) => `Lines skipped (headings or numbers): ${l}`],
        [/^إرسال الرمز بالواتساب إلى (.+)$/, (m, n) => `Send the code on WhatsApp to ${n}`],
        [/^درست (\d+) من (\d+)$/, (m, a, b) => `Studied ${a} of ${b}`],
        [/^جارٍ الحفظ (\d+) من (\d+)…$/, (m, a, b) => `Saving ${a} of ${b}…`],
        [/^ما لكيت شي يطابق «(.+)»$/, (m, q) => `Nothing matches “${q}”`],
        [/^بملاحظاتك: ([\s\S]*)$/, (m, t) => `In your notes: ${t}`],
        [/^راجع أخطاءك \((\d+)\)$/, (m, n) => `Review your mistakes (${n})`],
        [/^مراجعة الأخطاء · (\d+) من (\d+)$/, (m, a, b) => `Reviewing mistakes · ${a} of ${b}`],
        [/^نتيجة مراجعة الأخطاء · أفضل نتيجة إلك بالاختبار (\d+)%$/, (m, n) => `Mistakes review result · your best quiz score stays ${n}%`],
        [/^(\d+) (?:أسئلة|سؤال) غلط$/, (m, n) => `${n} wrong answers`],
        [/^(\d+) (?:أسئلة|سؤال)$/, (m, n) => `${n} questions`],
        [/^ابدأ الاختبار · (.+)$/, (m, q) => `Start the exam · ${tr(q) || q}`],
        [/^أفضل نتيجة إلك بالاختبار الشامل: (\d+)%$/, (m, n) => `Your best full-subject score: ${n}%`],
        [/^(.+) للمراجعة$/, (m, q) => `${tr(q) || q} to review`],
        [/^المصطلحات \((\d+)\)$/, (m, n) => `Terms (${n})`],
        [/^(\d+) مصطلح(?:ات)?$/, (m, n) => `${n} terms`],
        [/^(.+) من محاضراتك$/, (m, q) => `${tr(q) || q} from your lectures`],
        [/^العملي (\d+)$/, (m, n) => `Lab ${n}`],
        [/^باقي (\d+) (?:أيام|يوم)$/, (m, n) => `${n} days left`],
        [/^(كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)$/, (m, mo) => MONTHS[mo]],
        [/^اليوم · باقي (\d+) (?:ساعات|ساعة)$/, (m, n) => `Today · ${n} hours left`],
        [/^اليوم · باقي (\d+) دقيقة$/, (m, n) => `Today · ${n} min left`],
        [/^الساعة (\d.*)$/, (m, t) => `at ${t}`],
        [/^إلى (\d.*)$/, (m, t) => `to ${t}`],
        [/^(\d+) (كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)$/, (m, d, mo) => `${MONTHS[mo]} ${d}`],
        [/^(\d+) مواد مخفية$/, (m, n) => `${n} subjects are hidden`],
        [/^(.+): (لفوق|لتحت)$/, (m, t, d) => `${tr(t) || t}: ${d === 'لفوق' ? 'move up' : 'move down'}`],
        [/^(.+) ·$/, (m, a) => { const x = tr(a); return x ? x + ' ·' : null; }],
        [/^المحاضرة (\d+): (.+)$/, (m, n, t) => `Lecture ${n}: ${tr(t) || t}`],
        [/^الاختبار \((\d+)\)$/, (m, n) => `Quiz (${n})`],
        [/^(\d+) من (\d+) إجابات صحيحة$/, (m, a, b) => `${a} of ${b} correct answers`],
        [/^(\d+) (?:محاضرة|محاضرات)$/, (m, n) => `${n} ${n === '1' ? 'lecture' : 'lectures'}`],
        [/^(\d+) طالب$/, (m, n) => `${n} students`],
        [/^· (\d+) طالب$/, (m, n) => `· ${n} students`],
        [/^(.+) · (\d+) طالب$/, (m, g, n) => `${tr(g) || g} · ${n} students`],
        [/^كروب (\S+)$/, (m, g) => `Group ${g}`],
        [/^محاضرات اليوم · كروب (\S+)$/, (m, g) => `Today's classes · Group ${g}`],
        [/^بناية (\S+)$/, (m, b) => `Building ${b}`],
        [/^البناية ([A-D])$/, (m, b) => `Building ${b}`],
        [/^هسه · لحد (\S+)$/, (m, t) => `Now · until ${t}`],
        [/^الجاية بعد (\d+) (?:دقيقة|دقائق)$/, (m, n) => `Next in ${n} min`],
        [/^الجاية الساعة (\S+)$/, (m, t) => `Next at ${t}`],
        [/^باجر · الساعة (\S+)$/, (m, t) => `Tomorrow · ${t}`],
        [/^(\S+) · الساعة (\S+)$/, (m, d, t) => `${word(d)} · ${t}`],
        [/^الكل \((\d+)\)$/, (m, n) => `All (${n})`],
        [/^قبل (\d+) أيام$/, (m, n) => `${n} days ago`],
        [/^(\S+) · (\d+) (كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)(?: · (.+))?$/, (m, d, n, mo, g) => `${word(d)} · ${MONTHS[mo]} ${n}${g ? ' · ' + (tr(g) || g) : ''}`],
        [/^الطابق (الأول|الثاني|الثالث|الرابع|الخامس)$/, (m, f) => `${FLOOR_EN[f]} floor`],
        [/^(\d+) طوابق$/, (m, n) => `${n} floors`],
        [/^(\d+) (?:قاعة|قاعتان|قاعات)$/, (m, n) => `${n} ${n === '1' ? 'hall' : 'halls'}`],
        [/^البناية ([A-D])(?: · (الطابق \S+))? · اضغط حتى تشوف الطابق$/, (m, b, f) => `Building ${b}${f ? ' · ' + tr(f) : ''} · Tap to see the floor`],
        [/^(.+) · (\d+) طوابق$/, (m, r, n) => `${r.split(' · ').map(x => tr(x) || x).join(' · ')} · ${n} floors`],
        [/^(بناية \S+) · (.+)$/, (m, b, f) => `${tr(b)} · ${tr(f) || f}`],
        [/^قاعة (\S+)$/, (m, h) => `Hall ${h}`],
        [/^لا توجد محاضرات يوم (\S+)$/, (m, d) => `No classes on ${word(d)}`],
        [/^أقرب محاضرات: (\S+)$/, (m, d) => `Next classes: ${word(d)}`],
        [/^(نظري|عملي) \((\d+)\)$/, (m, k, n) => `${word(k)} (${n})`],
        [/^(\d+) (كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول) (\d{4})$/, (m, d, mo, y) => `${MONTHS[mo]} ${d}, ${y}`],
        [/^السؤال (\d+) من (\d+)$/, (m, a, b) => `Question ${a} of ${b}`],
        [/^(\d+) من (\d+)$/, (m, a, b) => `${a} of ${b}`],
        [/^المحاضرة (\d+)$/, (m, n) => `Lecture ${n}`],
        [/^الكروبات \((\d+)\)$/, (m, n) => `Groups (${n})`],
        [/^أهلًا ب(?:ال)?مهندس(?:ة)? (.+)، أنت في (.+?)( \(مشرف\))?$/, (m, n, g, a) => `Welcome ${n}, you're in ${tr(g) || g}${a ? ' (admin)' : ''}`],
        [/^تم نسخ رسالة (.+)$/, (m, n) => `Copied ${n}'s message`],
        [/^صورة (.+)$/, (m, n) => `Photo of ${tr(n) || n}`],
        [/^قسم (.+): ما يشوفه غير طلابه( والمشرف)?\.$/, (m, g, a) => `${tr(g) || g} room: only its students${a ? ' and the admin' : ''} can see it.`],
        [/^(الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت) (\d+) (كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)$/, (m, d, n, k) => `${word(d)} · ${MONTHS[k]} ${n}`],
        [/^(.+) · (.+)$/, (m, a, b) => { const x = tr(a), y = tr(b); return x || y ? `${x || a} · ${y || b}` : null; }]
    ];
    const FLOOR_EN = { 'الأول': '1st', 'الثاني': '2nd', 'الثالث': '3rd', 'الرابع': '4th', 'الخامس': '5th' };
    const DATA = {};   // أسماء المواد وعناوين المحاضرات من قاعدة البيانات

    function tr(s) {
        const t = String(s).replace(/\s+/g, ' ').trim();
        if (!t || !/[؀-ۿ]/.test(t)) return null;
        if (DATA[t]) return DATA[t];
        if (TEXT[t]) return TEXT[t];
        for (const [re, fn] of PATTERNS) { const m = t.match(re); if (m) { const r = fn(...m); if (r) return r; } }
        return null;
    }
    const SKIP = 'script, style, textarea, input, .names, .no-i18n, [data-no-i18n], .q-body';
    const TABS = { 'التنبيهات': 'Alerts' };   // الشريط السفلي ضيق على الموبايل: كلمة أقصر
    function node(n) {
        if (n.nodeType === 3) {
            const p = n.parentElement; if (!p || p.closest(SKIP)) return;
            const r = (p.closest('.tabbar') && TABS[n.nodeValue.trim()]) || tr(n.nodeValue); if (r == null || r === n.nodeValue.trim()) return;   // نفس النص: لا نكتب (حتى ما تصير حلقة)
            const lead = n.nodeValue.match(/^\s*/)[0], tail = n.nodeValue.match(/\s*$/)[0];
            n.nodeValue = lead + r + tail;
            // Chrome يخلي النقطتين والأقواس اللي بين الكلمات على ترتيبها القديم من اليمين («Then :Math»): نبدلها بنسخة جديدة حتى تنرسم صح
            for (const s of [p.previousSibling, p.nextSibling]) if (s && s.nodeType === 3 && s.nodeValue.trim() && !/[؀-ۿ]/.test(s.nodeValue)) s.replaceWith(document.createTextNode(s.nodeValue));
        } else if (n.nodeType === 1) {
            if (n.closest && n.closest(SKIP) && !n.matches('input, textarea')) return;
            for (const a of ['placeholder', 'title', 'aria-label', 'alt']) {
                if (n.hasAttribute && n.hasAttribute(a)) { const r = tr(n.getAttribute(a)); if (r != null) n.setAttribute(a, r); }
            }
            n.querySelectorAll && n.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(el => {
                if (el.closest('.names, .no-i18n, [data-no-i18n]')) return;
                for (const a of ['placeholder', 'title', 'aria-label', 'alt']) { if (el.hasAttribute(a)) { const r = tr(el.getAttribute(a)); if (r != null) el.setAttribute(a, r); } }
            });
            const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
            let t; const list = []; while ((t = w.nextNode())) list.push(t);
            list.forEach(node);
        }
    }

    window.I18n = {
        on, tr: s => (on && tr(s)) || s,
        // يستلم بيانات التطبيق حتى يترجم أسماء المواد وعناوين المحاضرات
        data(db) {
            (db.subjects || []).forEach(s => { if (s.name && s.name_en) DATA[s.name.replace(/\s+/g, ' ').trim()] = s.name_en; });
            (db.lectures || []).forEach(l => { if (l.title && l.title_en) DATA[l.title.replace(/\s+/g, ' ').trim()] = l.title_en; });
        }
    };
    if (!on) return;

    document.title = 'CTE Lectures';
    const _confirm = window.confirm.bind(window), _prompt = window.prompt.bind(window);
    window.confirm = m => _confirm(tr(m) || m);
    window.prompt = (m, d) => _prompt(tr(m) || m, d);
    const start = () => {
        node(document.body);
        new MutationObserver(ms => ms.forEach(m => {
            if (m.type === 'characterData') node(m.target);
            else if (m.type === 'attributes') { const r = tr(m.target.getAttribute(m.attributeName)); if (r != null) m.target.setAttribute(m.attributeName, r); }
            else m.addedNodes.forEach(node);
        })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
        new MutationObserver(() => { const r = tr(document.title.split(' · ')[0]); if (r) document.title = r + ' · CTE'; })
            .observe(document.querySelector('title'), { childList: true });
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
