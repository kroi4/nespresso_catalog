# 🎁 Nespresso Points Catalog

![Nespresso](https://img.shields.io/badge/Nespresso-Points_Catalog-8b6f47?style=for-the-badge&logo=coffee&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)

קטלוג נקודות נספרסו חכם ומתקדם - גלה מוצרים חדשים, סנן לפי העדפות, וקבל התראות על עדכונים!

[🌐 צפה בדמו החי](https://kroi4.github.io/nespresso_catalog) | [📖 מדריך התראות](NOTIFICATIONS_GUIDE.md) | [🐛 דווח על באג](https://github.com/kroi4/nespresso_catalog/issues)

---

## ✨ תכונות עיקריות

### 🎯 **ניהול קטלוג מתקדם**
- 📊 **תצוגת Grid מודרנית** - מוצרים בפריסה אחידה ויפה
- 🔍 **חיפוש חכם** - חיפוש מהיר בשמות ותיאורים
- 🎨 **מודל פרטי מוצר** - צפייה מהירה ללא ניווט לעמוד חדש
- 📱 **עיצוב רספונסיבי** - עובד מצוין על כל המכשירים

### 🔧 **מסננים מתקדמים**
- 📂 **סינון לפי קטגוריה** - אביזרים, קפסולות, מכונות ועוד
- 💎 **סינון לפי טווח נקודות** - מצא מוצרים בתקציב שלך
- ✅ **סינון לפי מלאי** - במלאי / אזל מהמלאי / הכל
- 🆕 **מוצרים חדשים בלבד** - ראה רק מה שהתווסף לאחרונה
- 💾 **שמירת מסננים** - המסננים נשמרים בין ריענונים

### 🔔 **מערכת התראות חכמה**
- ⚡ **זיהוי אוטומטי** - המערכת מזהה מוצרים חדשים אוטומטית
- 🎯 **מנויים מותאמים אישית** - צור התראות עם מסננים משלך
- 📥 **דוחות להורדה** - קבל HTML מעוצב של מוצרים חדשים
- 📧 **אופציה לשליחת מיילים** - Python script מוכן לשליחת התראות במייל
- 🏷️ **תגיות "חדש"** - מוצרים חדשים מסומנים למשך 14 ימים

### 🎨 **UX/UI מעולה**
- 🌙 **צבעים מקצועיים** - פלטת צבעים של נספרסו
- ⚡ **אנימציות חלקות** - מעברים ואפקטי hover מרהיבים
- ♿ **נגישות** - תמיכה בניווט מקלדת וקוראי מסך
- 📊 **ביצועים גבוהים** - טעינה מהירה ותגובתיות מצוינת

---

## 🚀 התחלה מהירה

### דרישות מקדימות
- דפדפן מודרני (Chrome, Firefox, Safari, Edge)
- Python 3.7+ (לעדכון הקטלוג)

### התקנה

```bash
# שכפל את הפרויקט
git clone https://github.com/kroi4/nespresso_catalog.git
cd nespresso_catalog

# התקן תלויות Python
pip install -r requirements.txt

# הורד את הקטלוג (פעם ראשונה)
python fetch_catalog.py

# הפעל שרת מקומי
python -m http.server 8000
```

עכשיו פתח את הדפדפן ב: **http://localhost:8000**

---

## 📖 מדריך שימוש

### 🔍 סינון ומיון
1. השתמש בתפריטים הנפתחים למעלה לסינון
2. שדות הנקודות מאפשרים לך להגדיר טווח
3. תיבת החיפוש מחפשת בכל המוצרים
4. כפתור "אפס פילטרים" מחזיר הכל לברירת מחדל

### 🔔 הגדרת התראות
1. לחץ על כפתור **🔔 התראות**
2. עבור לטאב **"הוסף התראה חדשה"**
3. מלא שם והגדר מסננים
4. כל פעם שיש מוצרים חדשים - תקבל התראה!

מדריך מפורט: [📖 NOTIFICATIONS_GUIDE.md](NOTIFICATIONS_GUIDE.md)

---

## 🛠️ מבנה הפרויקט

```
nespresso_catalog/
├── index.html              # עמוד ראשי
├── styles.css              # עיצוב ואנימציות
├── script.js               # לוגיקה ראשית
├── notifications.js        # מערכת התראות
├── fetch_catalog.py        # עדכון קטלוג מהשרת
├── send_email_notifications.py  # שליחת מיילים (אופציונלי)
├── catalog_data.json       # נתוני הקטלוג
├── requirements.txt        # תלויות Python
├── NOTIFICATIONS_GUIDE.md  # מדריך התראות מפורט
└── README.md              # המסמך הזה
```

---

## 🔄 עדכון הקטלוג

```bash
# עדכון ידני
python fetch_catalog.py

# אוטומציה (Windows - Task Scheduler)
# הוסף משימה שמריצה את fetch_catalog.py כל יום

# אוטומציה (Linux/Mac - Cron)
# הוסף לקובץ crontab:
0 9 * * * cd /path/to/nespresso_catalog && python fetch_catalog.py
```

---

## 📧 התראות במייל (מתקדם)

אם אתה רוצה לקבל מיילים אמיתיים:

1. **ערוך את `send_email_notifications.py`:**
   ```python
   EMAIL_CONFIG = {
       'sender_email': 'your-email@gmail.com',
       'sender_password': 'your-app-password'  # App Password מ-Gmail
   }
   ```

2. **צור `email_subscriptions.json`:**
   ```json
   [
     {
       "name": "התראות שלי",
       "email": "your@email.com",
       "filters": {
         "stockFilter": "in-stock",
         "pointsMin": 100,
         "pointsMax": 1000
       }
     }
   ]
   ```

3. **הרץ:**
   ```bash
   python send_email_notifications.py
   ```

קרא את [NOTIFICATIONS_GUIDE.md](NOTIFICATIONS_GUIDE.md) להסבר מפורט!

---

## 🎨 צילומי מסך

<table>
  <tr>
    <td><img src="https://via.placeholder.com/400x300?text=Main+Catalog" alt="קטלוג ראשי"/></td>
    <td><img src="https://via.placeholder.com/400x300?text=Product+Modal" alt="מודל מוצר"/></td>
  </tr>
  <tr>
    <td><img src="https://via.placeholder.com/400x300?text=Filters" alt="מסננים"/></td>
    <td><img src="https://via.placeholder.com/400x300?text=Notifications" alt="התראות"/></td>
  </tr>
</table>

---

## 🛡️ אבטחה ופרטיות

- ✅ **ללא שרתים חיצוניים** - כל הנתונים נשמרים מקומית
- ✅ **הגנה מפני XSS** - sanitization מלא של תוכן HTML
- ✅ **localStorage בלבד** - אין שליחת נתונים לשרתים
- ✅ **קוד פתוח** - בדוק את הקוד בעצמך!

---

## 🤝 תרומה לפרויקט

תרומות מתקבלות בברכה! אם יש לך רעיון או מצאת באג:

1. פתח [Issue](https://github.com/kroi4/nespresso_catalog/issues)
2. עשה Fork לפרויקט
3. צור Branch חדש (`git checkout -b feature/AmazingFeature`)
4. Commit את השינויים (`git commit -m 'Add some AmazingFeature'`)
5. Push ל-Branch (`git push origin feature/AmazingFeature`)
6. פתח Pull Request

---

## 📄 רישיון

פרויקט זה הוא קוד פתוח תחת רישיון MIT. ראה [LICENSE](LICENSE) לפרטים.

**שים לב:** פרויקט זה אינו קשור רשמית לנספרסו. המידע מתבסס על ה-API הציבורי שלהם.

---

## 📞 יצירת קשר

יש שאלות? רוצה לדבר על הפרויקט?

- 🐛 **באגים:** [פתח Issue](https://github.com/kroi4/nespresso_catalog/issues)
- 💡 **הצעות:** [Discussions](https://github.com/kroi4/nespresso_catalog/discussions)
- 🌐 **האתר הרשמי:** [נספרסו ישראל](https://www.nespresso.com/il/he/nespresso-and-you/points-catalog)

---

## 🌟 הצג תמיכה

אם הפרויקט עזר לך, תן ⭐ ב-GitHub!

---

<p align="center">
  <strong>נבנה עם ☕ ו-💙 בישראל</strong>
</p>

<p align="center">
  <a href="https://www.nespresso.com/il/he/nespresso-and-you/points-catalog">חנות המתנות הרשמית של נספרסו</a>
</p>
