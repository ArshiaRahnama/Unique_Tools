<div align="center">

<img src="assets/logo.png" alt="Unique Tools logo" width="140">

# Unique Tools

**Texture studio for games and the web**

[Website](https://arshiahub.ir/Tools) • [Download](../../releases/latest) • [Report a bug](../../issues)

</div>

---

## 🚀 What is Unique Tools?

Unique Tools is a free and lightweight texture viewer, converter and **GTA V texture editor** for Windows, created by Arshia Rahnama.

Open any texture, convert it with a couple of clicks, and edit the textures inside GTA V files (YTD, YDD, YDR, YFT and YPT) without any other tool.
It is a single portable `.exe`: no installer, no account, no internet needed. Available in **English** and **Persian (فارسی)**.

## 🖥️ Screenshot

<div align="center">

![Unique Tools](assets/screenshot.png)

</div>

## 🛡️ Features

**Viewer**
- Drop any file, or a whole folder, and browse it in a texture list
- View channels (R / G / B / A), every mip level, histogram and tile preview
- Fit, actual size, zoom and background modes (checker, dark, light)

**GTA V editor**
- Open and edit textures inside **YTD, YDD, YDR, YFT and YPT** files (legacy PC format)
- Replace a texture from a file, or import a whole folder and match textures **by name**
- Automatic `.bak` backup the first time you save a file

**Converter**
- Export to **PNG, JPG, WebP** and **DDS**
- Convert one texture or the whole list at once, with optional resize, quality and mip maps
- Export DDS in the original format

**Image tools**
- Flip horizontal / vertical, rotate 90°, invert colors, flip the green channel (normal maps)

## 📦 Supported formats

| Type | Formats | Read | Write |
| --- | --- | :---: | :---: |
| GTA V containers | YTD, YDD, YDR, YFT, YPT | ✅ | ✅ |
| DDS | BC1 – BC5 and uncompressed | ✅ | ✅ |
| Images | PNG, JPG, BMP, WebP | ✅ | PNG, JPG, WebP |

## 📥 Download

Get the latest portable `.exe` from the Releases page.
👉 [Download Unique Tools](../../releases/latest)

> Windows SmartScreen may show a warning the first time because the app is not code-signed.
> Click **More info → Run anyway**. Only download Unique Tools from this repository or from https://arshiahub.ir/Tools.

## 🔧 Run from source

Requires Node.js 18 or newer.

```bash
git clone https://github.com/ArshiaRahnama/UniqueTools.git
cd UniqueTools
npm install
npm start
```

Build the portable exe (the result is in the `dist` folder):

```bash
npm run dist
```

## ⌨️ Keyboard shortcuts

Press `F1` inside the app to see this list.

| Shortcut | Action |
| --- | --- |
| `Ctrl+O` | Open textures / GTA V files |
| `Ctrl+Shift+O` | Open folder |
| `Ctrl+S` | Save GTA V file |
| `Ctrl+Shift+S` | Save GTA V file as |
| `Ctrl+R` | Replace texture from file |
| `Ctrl+E` | Export current |
| `Ctrl+Shift+E` | Convert all |
| `Ctrl+C` | Copy image |
| `H` / `V` | Flip horizontal / vertical |
| `R` | Rotate 90° |
| `I` | Invert colors |
| `G` | Flip green channel |
| `Ctrl+Z` | Reset edits |
| `1` `2` `3` `4` | Toggle R / G / B / A |
| `F` / `0` | Fit / actual size |
| `T` | Tile preview |
| `P` | Properties panel |
| `B` | Cycle background |
| `↓` / `↑` | Next / previous texture |
| `Delete` | Remove from list |
| `Ctrl+Shift+L` | Switch language |

## 🤝 Contributing

Bug reports, ideas and pull requests are welcome.
📖 Read the guide: 👉 [CONTRIBUTING.md](CONTRIBUTING.md)

## 👤 Maintainer

Unique Tools is created and maintained by **Arshia Rahnama** ([@ArshiaRahnama](https://github.com/ArshiaRahnama)).

## 📜 License

Unique Tools - AGPL-3.0 License
Copyright © 2026
Developed by **Arshia Rahnama**

> This software is free but without any warranty.
> See the [GNU AGPL-3.0 License](LICENSE) for details.

You can use, study, modify and share it, but any version you distribute must stay open source under the same license and keep the original copyright notices.

The name "Unique Tools", the logo and the icon are **not** covered by the license.
If you make your own version, please give it a different name and your own logo. See [TRADEMARK.md](TRADEMARK.md).
Third-party components are listed in [NOTICE.txt](NOTICE.txt).

---

<div dir="rtl">

## 🇮🇷 فارسی

**Unique Tools** یه برنامه‌ی رایگان و سبک واسه دیدن، تبدیل و ویرایش تکسچره، مخصوص ویندوز. یه **ویرایشگر تکسچر GTA V** هم داخلشه. ساخته‌ی **عرشیا رهنما**.

بدون هیچ ابزار دیگه‌ای می‌تونی تکسچرهای داخل فایل‌های GTA V (‏YTD, YDD, YDR, YFT, YPT) رو باز کنی و ادیت کنی. برنامه فقط یه فایل `.exe` پرتابله: نصب نمی‌خواد، اکانت نمی‌خواد، اینترنت هم نمی‌خواد. رابطش هم **فارسیه** هم **انگلیسی**.

<div align="center">

![Unique Tools](assets/screenshot.png)

</div>

### ✨ امکانات

**نمایشگر**
- هر فایلی یا کل یه پوشه رو بنداز تو برنامه و تو لیست تکسچرها ببینش
- کانال‌های R / G / B / A، همه‌ی مایپ‌ها، هیستوگرام و پیش‌نمایش تایل
- اندازه‌ی متناسب، اندازه‌ی واقعی، زوم و حالت‌های پس‌زمینه (شطرنجی، تیره، روشن)

**ویرایشگر GTA V**
- باز کردن و ویرایش تکسچرهای داخل **YTD, YDD, YDR, YFT و YPT** (فرمت قدیمی PC)
- جایگزین کردن تکسچر با یه فایل، یا وارد کردن یه پوشه که تکسچرها **با اسمشون** جایگزین بشن
- اولین باری که یه فایل رو سیو کنی، خودکار یه نسخه‌ی پشتیبان `.bak` ساخته می‌شه

**مبدل**
- خروجی **PNG, JPG, WebP** و **DDS**
- یه تکسچر یا کل لیست رو یکجا تبدیل کن، با تغییر اندازه، کیفیت و مایپ اگه خواستی
- خروجی DDS با فرمت اصلی

**ابزارهای تصویر**
- فلیپ افقی / عمودی، چرخش ۹۰ درجه، معکوس کردن رنگ‌ها، فلیپ کانال سبز (واسه نرمال مپ)

### 📥 دانلود

آخرین نسخه‌ی پرتابل رو از [Releases](../../releases/latest) بگیر.

> ویندوز (SmartScreen) ممکنه بار اول هشدار بده، چون برنامه امضای دیجیتال نداره.
> روی **More info ← Run anyway** بزن. برنامه رو فقط از همین ریپو یا از https://arshiahub.ir/Tools دانلود کن.

### 🤝 مشارکت

باگ دیدی، ایده داشتی یا خواستی PR بزنی، خوش اومدی. راهنماش اینجاست: [CONTRIBUTING.md](CONTRIBUTING.md)

### 📜 لایسنس

برنامه با لایسنس **AGPL-3.0** منتشر شده. اسم «Unique Tools»، لوگو و آیکون جزو لایسنس نیستن؛ اگه نسخه‌ی خودت رو می‌سازی، یه اسم و لوگوی دیگه بذار.

</div>
