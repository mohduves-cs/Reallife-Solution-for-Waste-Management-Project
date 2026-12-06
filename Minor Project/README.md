# SwachhAcropolis: Real Life Solution for Waste Management

**Live Website:** [https://swachh-acropolis.vercel.app](https://swachh-acropolis.vercel.app)

**Institution:** Acropolis Institute of Technology & Research, Indore  
**Department:** Department of Computer Science and Engineering  
**Supervised by:** Prof. Prateek Shah  
**Session:** 2026–2027  

---

## 👥 Project Team Members
| Roll No. | Name | Role |
| :--- | :--- | :--- |
| **0827CS241147** | Mayank Jaroliya | Frontend & Logic Integration |
| **0827CS241164** | Nikhil Joshi | Complaint Management & Reporting |
| **0827CS241139** | Madhav Sharma | Segregation Guide & Database Design |
| **0827CS241153** | Mohd Uves | System Architecture & Testing |

---

## ✨ Key Features
- **3-Bin Campus Waste Reporting:** Submit complaints categorized by **Wet (Green)**, **Dry (Blue)**, and **Hazardous (Red)** bins with campus location, urgency, and client-side compressed photo uploads.
- **Role-Based Authentication:** Real username/email login and resident registration backed by **MongoDB Atlas**, `scrypt` password hashing, and signed `HttpOnly` JWT cookies (`resident`, `collector`, `admin`).
- **Admin & Collector Workflow:** Admins assign sanitation collectors and track KPIs; admins/collectors resolve complaints with timestamps and remarks.
- **Live Cloud Database Viewer:** Dedicated **`🗄️ Database`** tab rendering live MongoDB collections (`complaints`, `collectors`, `users`, `categories`) in clean, searchable on-screen tables.
- **Segregation Lookup & Gamified Quiz:** Searchable 28-item SWM Rules 2016 disposal guide plus an interactive quiz.
- **Analytics & Printable Report:** Live Chart.js Doughnut/Bar charts and printable department evaluation report.

---

## ☁️ Tech Stack & Architecture
- **Frontend:** HTML5, Tailwind CSS, Chart.js, Vanilla JavaScript (`index.html`, `css/style.css`, `js/data.js`, `js/app.js`)
- **Backend API:** Node.js + Express (`api/index.js`) deployed as a **Vercel Serverless Function** (`vercel.json`)
- **Database:** **MongoDB Atlas** (`lib/db.js`, `lib/models.js`, `lib/seed.js`)
- **Authentication:** `scrypt` password hashing + JWT in `HttpOnly` cookies (`lib/auth.js`)

---

## 📁 Project Structure
```text
├── api/
│   └── index.js        # Express serverless API routes (/api/*)
├── css/
│   └── style.css       # Custom badges, stepper, modal & print styles
├── js/
│   ├── data.js         # Static Indore facts, campus locations & quiz data
│   └── app.js          # Frontend controller, API store & Database viewer
├── lib/
│   ├── auth.js         # Password hashing, JWT cookies & role middleware
│   ├── db.js           # Cached MongoDB Atlas Mongoose connection
│   ├── models.js       # Mongoose schemas (User, Collector, Category, Complaint, Counter)
│   └── seed.js         # Initial MongoDB seeding helper
├── index.html          # Single-page application UI
├── package.json        # Node.js dependencies
├── vercel.json         # Rewrites /api/* requests to /api/index.js
└── README.md
```

---

## 🚀 Deploy Your Own Copy (Vercel + MongoDB Atlas)

1. **MongoDB Atlas:** Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, allow network access (`0.0.0.0/0`), and copy your `mongodb+srv://...` connection string.
2. **Vercel:** Import this GitHub repository into [Vercel](https://vercel.com) (Framework Preset: **Other**) and add two Environment Variables:
   - `MONGODB_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — any random 32+ character secret string
3. **Deploy:** On the first API request, `lib/seed.js` automatically seeds the initial users, collectors, 28 segregation items, and sample complaints into MongoDB Atlas.

---

## 🔐 Demo Login Accounts (Seeded in MongoDB)

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `adminpassword` | Assign collectors, resolve complaints, reset DB |
| **Collector** | `collector1` / `collector2` | `password` | Resolve complaints |
| **Resident** | `mayank` / `nikhil` / `madhav` / `uves` | `password` | Submit new campus complaints |

New residents can also create accounts anytime using the **Register (Resident)** tab inside the Login modal.
