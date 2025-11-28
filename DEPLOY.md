# دليل النشر السريع

## رفع المشروع إلى GitHub

### إذا لم يكن لديك مستودع على GitHub:

1. اذهب إلى [GitHub](https://github.com) وأنشئ مستودع جديد
2. انسخ رابط المستودع (مثل: `https://github.com/username/repo-name.git`)

### رفع المشروع:

```bash
# إضافة جميع الملفات
git add .

# عمل commit
git commit -m "Prepare for deployment"

# إذا كان لديك remote موجود
git remote -v

# إذا لم يكن لديك remote، أضفه:
git remote add origin <your-github-repo-url>

# ارفع المشروع
git push -u origin main
```

## النشر على Vercel

### الطريقة الأولى: من خلال الموقع

1. اذهب إلى [vercel.com](https://vercel.com) وسجل الدخول
2. اضغط على "Add New..." → "Project"
3. اختر المستودع من GitHub
4. Vercel سيكتشف الإعدادات تلقائياً
5. أضف متغيرات البيئة:
   - `DATABASE_URL`: رابط قاعدة البيانات PostgreSQL
   - `NODE_ENV`: `production`
6. اضغط "Deploy"

### الطريقة الثانية: من خلال CLI

```bash
# تثبيت Vercel CLI
npm i -g vercel

# النشر
vercel

# اتبع التعليمات وأضف متغيرات البيئة
```

## متغيرات البيئة المطلوبة

- `DATABASE_URL`: رابط قاعدة البيانات PostgreSQL
  - مثال: `postgresql://user:password@host:5432/database`
  - يمكنك استخدام [Neon](https://neon.tech) للحصول على قاعدة بيانات مجانية

- `NODE_ENV`: `production`

## ملاحظات

- تأكد من أن قاعدة البيانات متاحة من الإنترنت
- بعد النشر، ستحصل على رابط مثل: `https://your-project.vercel.app`
- يمكنك ربط نطاق مخصص من إعدادات المشروع في Vercel


