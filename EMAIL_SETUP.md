# הגדרת שליחת מיילים - Gmail App Password

## דרישות מקדימות
- חשבון Gmail
- Python מותקן במחשב
- התקנת החבילה python-dotenv

## שלבי ההתקנה

### 1. הפעלת אימות דו-שלבי ב-Google
1. היכנס ל: https://myaccount.google.com/security
2. בחר "אימות דו-שלבי" (2-Step Verification)
3. הפעל את האימות הדו-שלבי אם הוא עדיין לא מופעל

### 2. יצירת App Password
1. היכנס ל: https://myaccount.google.com/apppasswords
2. בחר "Mail" בתור האפליקציה
3. בחר "Other (Custom name)" ותן שם כמו "Nespresso Catalog"
4. לחץ "Generate"
5. העתק את הסיסמה בת 16 התווים (ללא רווחים)

### 3. יצירת קובץ .env
צור קובץ חדש בשם `.env` בתיקיית הפרויקט עם התוכן הבא:

```env
# Gmail Configuration
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587

# הכנס את כתובת המייל שלך
SENDER_EMAIL=your-email@gmail.com

# הכנס את ה-App Password שיצרת (16 תווים)
SENDER_PASSWORD=abcdabcdabcdabcd

# שם השולח שיוצג במייל
SENDER_NAME=קטלוג נספרסו
```

### 4. התקנת תלויות Python
```bash
pip install -r requirements.txt
```

### 5. הרצת הסקריפט
```bash
python send_email_notifications.py
```

## אבטחה
- **לעולם אל תשתף את קובץ ה-.env שלך!**
- קובץ .env נמצא ב-.gitignore ולא יועלה ל-Git
- השתמש רק ב-App Passwords, לעולם לא בסיסמת Google הרגילה שלך
- אם חושדים שהסיסמה נחשפה - בטל אותה מיד ב-https://myaccount.google.com/apppasswords

## שירותי דוא"ל אחרים

### Outlook/Hotmail
```env
SMTP_SERVER=smtp-mail.outlook.com
SMTP_PORT=587
SENDER_EMAIL=your-email@outlook.com
SENDER_PASSWORD=your-password
```

### Yahoo Mail
```env
SMTP_SERVER=smtp.mail.yahoo.com
SMTP_PORT=587
SENDER_EMAIL=your-email@yahoo.com
SENDER_PASSWORD=your-app-password
```

## בעיות נפוצות

### "Authentication failed"
- וודא שהפעלת אימות דו-שלבי
- בדוק ש-App Password נכון (16 תווים, ללא רווחים)
- נסה ליצור App Password חדש

### "Connection refused"
- בדוק את הגדרות הפיירוול
- וודא שיש חיבור לאינטרנט
- בדוק שה-SMTP_PORT נכון (587 או 465)

### המייל נכנס לספאם
- הוסף את כתובת השולח לאנשי קשר
- סמן מיילים קודמים כ"Not spam"
- שקול להגדיר SPF/DKIM אם יש לך דומיין משלך

## תמיכה
לשאלות נוספות, פתח Issue ב-GitHub או צור קשר עם מתחזק הפרויקט.

