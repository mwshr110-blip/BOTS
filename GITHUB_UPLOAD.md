# تعليمات رفع المشروع إلى GitHub

## المشكلة الحالية
Git يحاول الرفع باستخدام حساب `mazen11223344` لكن المستودع مملوك لـ `mwshr110-blip`.

## الحلول الممكنة:

### الحل 1: استخدام GitHub Desktop (الأسهل)
1. حمّل [GitHub Desktop](https://desktop.github.com/)
2. سجل الدخول بحساب `mwshr110-blip`
3. افتح المشروع من المجلد: `C:\Users\DR\Desktop\BotManager`
4. اضغط "Publish repository" أو "Push origin"

### الحل 2: رفع يدوي من الموقع
1. اذهب إلى: https://github.com/mwshr110-blip/BOTS
2. اضغط "uploading an existing file"
3. اسحب وأفلت جميع الملفات (عدا `.git` و `node_modules`)
4. اكتب رسالة commit واضغط "Commit changes"

### الحل 3: استخدام Personal Access Token
1. اذهب إلى GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. أنشئ token جديد مع صلاحيات `repo`
3. استخدمه في الأمر:
```bash
git remote set-url github https://YOUR_TOKEN@github.com/mwshr110-blip/BOTS.git
git push github main
```

### الحل 4: تغيير حساب Git
```bash
git config --global user.name "mwshr110-blip"
git config --global user.email "your-email@example.com"
# ثم حاول مرة أخرى
git push github main
```

## ملاحظة
جميع الملفات جاهزة ومحفوظة محلياً. المشروع كامل وجاهز للرفع!

