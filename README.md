# Telegram Bot Manager

تطبيق لإدارة بوتات تليجرام وإرسال التفاعلات الجماعية على الرسائل.

## المميزات

- ✅ إدارة أسطول البوتات (إضافة/حذف/تتبع الحالة)
- ✅ إرسال تفاعلات يدوية على رسائل محددة
- ✅ وضع تلقائي للمراقبة والتفاعل التلقائي على الرسائل الجديدة
- ✅ واجهة مستخدم حديثة وسهلة الاستخدام
- ✅ توزيع عشوائي للتفاعلات على مدى 10 دقائق

## التقنيات المستخدمة

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Radix UI
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL (Drizzle ORM)

## التثبيت والتشغيل

### المتطلبات

- Node.js 20+
- PostgreSQL Database

### الإعداد

1. استنساخ المستودع:
```bash
git clone <repository-url>
cd BotManager
```

2. تثبيت الحزم:
```bash
npm install
```

3. إعداد متغيرات البيئة:
```bash
# إنشاء ملف .env
DATABASE_URL=your_postgresql_connection_string
PORT=5000
```

4. إعداد قاعدة البيانات:
```bash
npm run db:push
```

5. تشغيل المشروع:

للتنمية:
```bash
npm run dev
```

للإنتاج:
```bash
npm run build
npm start
```

## النشر على Vercel

### الخطوات:

1. **ارفع المشروع إلى GitHub:**
   ```bash
   git add .
   git commit -m "Initial commit"
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```

2. **اربط المستودع مع Vercel:**
   - اذهب إلى [vercel.com](https://vercel.com)
   - اضغط على "New Project"
   - اختر المستودع من GitHub
   - Vercel سيكتشف الإعدادات تلقائياً من `vercel.json`

3. **أضف متغيرات البيئة في إعدادات Vercel:**
   - في صفحة المشروع، اذهب إلى Settings → Environment Variables
   - أضف المتغيرات التالية:
     - `DATABASE_URL`: رابط قاعدة البيانات PostgreSQL (مطلوب)
     - `NODE_ENV`: `production`
     - `SESSION_SECRET`: مفتاح سري للجلسات (يمكنك استخدام أي نص عشوائي طويل)

4. **نشر المشروع:**
   - Vercel سيقوم بالبناء والنشر تلقائياً عند الرفع إلى GitHub
   - أو يمكنك النشر يدوياً من لوحة التحكم

### ملاحظات مهمة:

- تأكد من أن قاعدة البيانات PostgreSQL متاحة من الإنترنت (للاستخدام مع Vercel)
- يمكنك استخدام [Neon](https://neon.tech) أو [Supabase](https://supabase.com) للحصول على قاعدة بيانات مجانية
- بعد النشر، ستحصل على رابط مثل: `https://your-project.vercel.app`

## الاستخدام

1. أضف رموز البوتات في قسم "Bot Fleet"
2. أدخل معرّف القناة المستهدفة
3. اختر بين الوضع اليدوي أو التلقائي:
   - **يدوي**: حدد رسالة معينة واختر التفاعلات
   - **تلقائي**: راقب القناة وتفاعل تلقائياً على كل رسالة جديدة

## API Endpoints

- `POST /api/react` - إرسال تفاعلات يدوية
- `POST /api/auto-react/start` - بدء الوضع التلقائي
- `POST /api/auto-react/stop` - إيقاف الوضع التلقائي
- `GET /api/auto-react/status` - حالة الوضع التلقائي

## الرخصة

MIT

