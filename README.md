```
# 📌 JobPulse — Job Application Tracker

A **free, offline-first** job application tracker built with pure **HTML, CSS, and JavaScript**.  
Track every application from "Applied" to "Offer" with a visual pipeline, progress status, and live statistics — all stored privately in your browser.

```

## 🎯 What It Does

Freshers apply to dozens of jobs and lose track. JobPulse gives you a clean visual dashboard to:

- Log every application
- See your progress at a glance
- Move applications through stages
- Know your real success rate

No accounts. No servers. No tracking. Just you and your data.

---

## ✨ Features

- 🏢 **Add applications** — company, role, date, progress, details
- ✅ **Progress Yes / No** — mark as "moving forward" or "closed"
- 📊 **Pipeline board** — 5 columns (Applied, Interview, Offer, Rejected, Withdrawn)
- 🖱️ **Drag & drop** — move cards between columns
- 📈 **Live stats** — total, active, interviews, offers, success rate
- 🎨 **Distribution bar** — color-coded status breakdown
- 🔍 **Search** by company, role, or notes
- 🏷️ **Filter chips** by status
- 🔀 **Sort** newest, oldest, or company A–Z
- 📋 **List view** — table with inline status changes
- 💾 **Auto-save** to `localStorage`
- 📤 **Export / Import** JSON backups
- 🌙 **Dark mode** — automatic
- 📱 **Fully responsive**

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Markup | HTML5 |
| Styling | CSS3 (custom properties, flexbox, grid) |
| Logic | Vanilla JavaScript (ES2020+) |
| Storage | `localStorage` API |
| Icons | Inline SVG |
| Dependencies | **Zero** |

No React, no Vue, no npm packages, no build tools. Just 3 files that run anywhere.

---

## 🗂️ Project Structure

```
JobPulse/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── app.js
└── README.md
```

---

## 🚀 Run Locally

```bash
cd JobPulse
python -m http.server 8080
```

Open **http://localhost:8080**

Or use VS Code **Live Server** — right-click `index.html` → **Open with Live Server**.

---

## 🎮 How to Use

**Add an application:**
1. Enter Company + Role
2. Pick Date (defaults to today)
3. Choose Progress: **Yes** (stage + details) or **No** (outcome + reason)
4. Click **Add application**

**Move it forward:**
- **Desktop:** drag the card to another column
- **Mobile:** tap the card → change status in the modal

**Find things:**
- Search bar filters by company / role / notes
- Status chips filter by stage
- Sort dropdown reorders the list

**Backup:**
- **Export** → downloads JSON
- **Import** → restores from JSON

**Try it:**
- **Demo** → loads 6 sample applications
- **Clear** → deletes everything (asks first)

---

## 🧠 How It Works

Simple unidirectional flow:

```
User Action → Event Handler → Modify apps[] → save() → render()
```

- **One source of truth:** the `apps` array
- **One render function:** redraws everything after every change
- **One storage key:** `jobpulse.v1` in `localStorage`
- **Event delegation:** one listener handles all clicks

Dataset is small, so full re-renders are fast (< 5ms) and bug-free.

---

## 💾 Data Model

```js
{
  id:        "uuid",
  company:   "Infosys",
  role:      "Frontend Developer",
  date:      "2025-01-15",
  status:    "Applied",
  progress:  "yes",
  stage:     "Applied",
  outcome:   "",
  details:   "Referral from senior",
  reason:    "",
  createdAt: 1737000000000,
  updatedAt: 1737000000000
}
```

Stored as one JSON string under `jobpulse.v1`.

---

## 🔒 Privacy

- ❌ No tracking, no ads, no analytics
- ❌ No accounts, no sign-up
- ❌ No network calls after first load
- ✅ Data stays in your browser's `localStorage`
- ✅ Export anytime — your data is yours
- ✅ Works fully offline

---

## 🌍 Browser Support

| Browser | Support |
|---|---|
| Chrome / Edge | ✅ Full |
| Firefox | ✅ Full |
| Safari 14+ | ✅ Full |
| Opera / Brave | ✅ Full |
| IE 11 | ❌ Not supported |

---

## ⚠️ Known Limitations

- Data is **per-browser, per-device** — no auto-sync (use Export/Import)
- Clearing browser data **wipes everything** — export backups regularly
- Drag-and-drop is **desktop-only** (mobile uses the modal dropdown)
- No reminders, file attachments, or multi-user support
- No encryption at rest (plain JSON in `localStorage`)

---

## 🔮 Future Ideas

- 🔔 Interview reminders
- 📅 Calendar view
- 📎 Attach resume / cover letter
- ☁️ Optional cloud sync
- 📊 Monthly analytics chart
- 🌐 Multi-language support
- ↩️ Undo delete

---

## 📄 License

**MIT License** — free to use, modify, and distribute.

---

## 👤 Author

**Nagesha**  
🔗 GitHub: [@Nagesha-3871](https://github.com/Nagesha-3871)

---

<div align="center">

**Built with ❤️ for freshers and job seekers**

⭐ Star the repo if it helped you!

</div>
```