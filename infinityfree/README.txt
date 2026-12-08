================================================================================
وَقَــــار | WAQAR ⚜️ — دليل التثبيت والتشغيل على استضافة InfinityFree
================================================================================

محتويات الحزمة:
- index.html + assets/ + src/assets/images/  : واجهة المتجر المبنية بالكامل (لا تحتاج Node.js)
- .htaccess                                  : إعدادات التوجيه وحماية المجلدات ومنع التنزيل التلقائي
- api/index.php                              : واجهة برمجة التطبيقات الخلفية بلغة PHP 8 + PDO
- config/database.php                        : إعدادات الاتصال بقاعدة بيانات MySQL
- config/oauth.php                           : إعدادات مفاتيح Google / Facebook / Apple وSMTP
- includes/security.php                      : الجلسات الآمنة وتشفير كلمات المرور وحماية CSRF
- database/waqar_database.sql                : ملف قاعدة البيانات والجداول والبيانات الأولية
- uploads/ , backups/ , logs/                : مجلدات محمية بملفات .htaccess

--------------------------------------------------------------------------------
خطوات التثبيت على InfinityFree:
--------------------------------------------------------------------------------
1. ادخل إلى لوحة تحكم InfinityFree (Client Area) ثم افتح Control Panel (vPanel).
2. أنشئ قاعدة بيانات جديدة من قسم MySQL Databases واحفظ المعلومات الأربع:
   - MySQL Hostname (مثل: sql305.infinityfree.com)
   - MySQL Database Name (مثل: if0_12345678_waqar)
   - MySQL Username (مثل: if0_12345678)
   - MySQL Password
3. افتح phpMyAdmin لقاعدة البيانات الجديدة واختر تبويب Import، ثم استورد ملف:
   waqar_database.sql (المرفق أو داخل مجلد database/).
4. افتح Online File Manager (أو برنامج FTP مثل FileZilla) وادخل إلى مجلد:
   htdocs/
5. ارفع ملف WAQAR-INFINITYFREE-FINAL.zip داخل htdocs/ وقم بفك الضغط مباشرة
   بحيث تصبح الملفات (index.html, .htaccess, api/, config/, ...) داخل htdocs/ مباشرة
   دون مجلد إضافي.
6. افتح الملف config/database.php وعدّل الثوابت الأربع ببيانات قاعدة البيانات من الخطوة (2):
   DB_HOST, DB_NAME, DB_USER, DB_PASS
7. افتح موقعك في المتصفح:
   - ستفتح الصفحة الرئيسية لمتجر وَقَــــار مباشرة مع المنتجات والتصنيفات.
   - للدخول إلى لوحة الإدارة المخفية: اضغط على شعار متجر وَقَــــار 10 مرات متتالية.
   - في أول مرة ستظهر شاشة "تفعيل حساب المدير لأول مرة" لإنشاء كلمة مرور الإدارة الآمنة.

--------------------------------------------------------------------------------
ملاحظة حول تسجيل الدخول عبر Google / Facebook / Apple:
--------------------------------------------------------------------------------
أضف مفاتيح التطبيق الحقيقية في الملف config/oauth.php قبل تفعيل هذه الأزرار:
- Google Callback URL:   https://YOUR-DOMAIN/api/auth/oauth/google/callback
- Facebook Callback URL: https://YOUR-DOMAIN/api/auth/oauth/facebook/callback
- Apple Callback URL:    https://YOUR-DOMAIN/api/auth/oauth/apple/callback
================================================================================
