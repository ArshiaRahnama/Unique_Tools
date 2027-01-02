<div align="center">

<img src="assets/logo.png" alt="Unique Tools logo" width="130">

# Unique Tools — GTA V texture editor and DDS converter for Windows

**View and edit YTD, YDD, YDR, YFT and YPT textures from GTA V Legacy on PC.**

A free GTA V texture editor, viewer and converter for Windows.

[**⬇️ Download**](../../releases/latest) • [Website](https://arshiahub.ir/Tools) • [Report a bug](../../issues) • [فارسی](#fa)

![Unique Tools demo](assets/demo.gif)

</div>

---

## 👋 Welcome

Thank you for stopping by. Unique Tools was made for one simple reason: editing a texture should feel easy.
Download one portable `.exe`, open your file, and get creative. No installer, no account, no internet needed.

## 🎁 What you get

| | |
|---|---|
| 🎮 **GTA V editor** | Edit textures inside YTD, YDD, YDR, YFT and YPT files (legacy PC format). |
| 🔁 **Smart replace** | Swap one texture, or import a folder and match them by name. |
| 🛟 **Peace of mind** | A `.bak` backup is made the first time you save a GTA V file. |
| 🔍 **Sharp viewer** | R/G/B/A channels, mip levels, histogram and tile preview. |
| 📤 **Batch converter** | PNG, JPG, WebP and DDS, one file or the whole list. |
| 🎨 **Quick edits** | Flip, rotate, invert, and flip the green channel for normal maps. |
| 🌍 **Two languages** | English and فارسی. |

## 🚀 Start in three steps

1. **Download** the latest `.exe` from [Releases](../../releases/latest).
2. **Drop** a file or a whole folder into the window.
3. **Edit and save.** That is it. Enjoy your coffee ☕

> Windows SmartScreen may show a warning because the app is not code-signed.
> Click **More info → Run anyway**. Please download only from this repository or [arshiahub.ir/Tools](https://arshiahub.ir/Tools).

## 📦 Supported formats

| Type | Formats | Read | Write |
| --- | --- | :---: | :---: |
| GTA V containers | YTD, YDD, YDR, YFT, YPT | ✅ | ✅ |
| DDS | BC1 – BC5 and uncompressed | ✅ | ✅ |
| Images | PNG, JPG, BMP, WebP | ✅ | PNG, JPG, WebP |

Converting also offers optional resize, quality and mip maps, and DDS can be exported in its original format.

## ⌨️ Shortcuts for power users

<details>
<summary><b>Show all shortcuts</b> (or press <code>F1</code> in the app)</summary>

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

</details>

## Frequently asked questions

**Can I replace a texture in a YTD file?**

Open a copy of the legacy PC file and select the texture to replace. The editor also supports YDD, YDR, YFT and YPT containers.

**How do I export textures for an image editor?**

Choose PNG to preserve transparency. Use batch conversion to export a whole list to PNG, DDS, JPG or WebP.

**Related projects** · [Unique Scanner](https://github.com/ArshiaRahnama/Unique_Scanner) · [Unique UI](https://github.com/ArshiaRahnama/Unique-UI)

## 💛 Enjoying it?

A ⭐ takes two seconds and helps others find Unique Tools. Ideas and bug reports are always welcome in [Issues](../../issues).

---

<a id="fa"></a>

<div dir="rtl">

## 🇮🇷 خوش اومدید

تکسچرهای شما لیاقت یک ابزار خوب رو دارن! **Unique Tools** یک ویرایشگر، نمایشگر و مبدل رایگان تکسچر برای ویندوزه.

- ویرایش تکسچر داخل فایل‌های YTD، YDD، YDR، YFT و YPT (فرمت Legacy نسخهٔ PC)
- خروجی PNG، JPG، WebP و DDS، تکی یا گروهی
- بدون نصب، بدون حساب کاربری و بدون نیاز به اینترنت
- محیط فارسی و انگلیسی

فایل رو از [بخش دانلود](../../releases/latest) بگیرید، بکشید و رها کنید، و لذت ببرید ☕
اگه خوشتون اومد، یک ⭐ مهمون‌مون کنید.

</div>

---

## 🔧 For developers

Requires Node.js 18 or newer.

```bash
git clone https://github.com/ArshiaRahnama/Unique_Tools.git
cd Unique_Tools
npm install
npm start        # run
npm run dist     # build the portable exe into dist/
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## 📜 License

[AGPL-3.0](LICENSE) © 2026 **[Arshia Rahnama](https://github.com/ArshiaRahnama)**. Free to use and modify, without any warranty.
Versions you distribute must stay open source under the same license and keep the copyright notices.
The name, logo and icon are not covered by the license, see [TRADEMARK.md](TRADEMARK.md).
Third-party components are listed in [NOTICE.txt](NOTICE.txt).
