# أذكار الأوابين (`com.azkar.alawabin`)

تطبيق أذكار عربي متكامل يعمل **دون اتصال بالإنترنت** على الويب وأندرويد (عبر Capacitor):

- **١٣٦ باباً من الأذكار والأدعية بالتشكيل الكامل** مع وضع القراءة المركّز وتقدّم اليوم والمفضلة.
- **مواقيت الصلاة وصلاة الضحى وقيام الليل بتوقيت ليبيا** ومنبّهات الأيام البيض وصيام الاثنين والخميس وساعة الجمعة وسورة الكهف.
- **السبحة الإلكترونية** مع أهداف قابلة للتخصيص وإضافة أذكار شخصية ومؤثرات صوتية مدمجة عبر Web Audio.
- **بوصلة القبلة** بالاعتماد على حساس الاتجاه والموقع الجغرافي للمدن الليبية.
- **تخصيص كامل للمظهر** (الوضع الفاتح والداكن، ٦ ألوان، خط أميري أو شهرزاد، التحكم بحجم الخط وتباعد الأسطر).

## التقنيات المستخدمة

- **React 19** + **TypeScript (strict)**
- **Vite 8** (Rolldown) + **Tailwind CSS v4**
- **Capacitor 8** (Android `minSdk 24` — `targetSdk 36`)
- **Lucide React** + **@fontsource** (`Amiri`, `Scheherazade New`, `Tajawal`)

## التشغيل والتطوير محلياً

```bash
npm install
npm run dev
```

### أوامر التحقق والبناء

```bash
npm run lint        # فحص TypeScript الصارم (tsc --noEmit)
npm run build       # بناء حزمة الإنتاج في dist/
npm run android:sync # بناء الويب ومزامنة مشروع أندرويد
```

### بناء نسخة أندرويد (APK)

```bash
cd android
sh ./gradlew assembleDebug assembleRelease --no-daemon
```

## الإصدارات التلقائية

دفع أي وسم إصدار يبدأ بـ `v*` (مثل `v1.0.0`) أو تشغيل المسار يدوياً يشغّل [`.github/workflows/android-release.yml`](./.github/workflows/android-release.yml) لبناء التطبيق ونشر ملف APK تلقائياً في صفحة **GitHub Releases**.