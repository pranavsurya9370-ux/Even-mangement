# Event Manager – College Event Management System

An independent, API-ready College Event Management System designed as a clean ERP/administration portal for administrators, event coordinators, and students. Built with **React + Vite** on the frontend, **Python + Flask REST API** on the backend, and **SQLAlchemy + SQLite** (PostgreSQL-ready) for persistent storage.

---

## 1. Project Overview

Event Manager provides a single platform to:
- Create, edit, filter, and delete college events (with optional poster uploads).
- Let students browse upcoming and completed events, register online, track approval/attendance status, and cancel registrations when permitted.
- Manage participants per event with search, department/status filters, approval/rejection workflows, and individual or bulk attendance tracking.
- Manage event coordinators and optionally grant them coordinator portal logins.
- View database-driven dashboard KPIs, event history, department-wise participation, and attendance summaries.
- Export styled Excel workbooks (participant lists, full reports, and certificate-eligible participant lists).
- Expose clean REST API endpoints for future integration with an external **Certificate Automation** project or a larger Centralized College Workspace.

---

## 2. Technologies Used

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 6, React Router 6, Lucide Icons, Custom College ERP CSS |
| Backend | Python 3.11+, Flask 3.1, Flask-SQLAlchemy 3.1, Flask-CORS, PyJWT, Werkzeug |
| Database | SQLAlchemy 2.0.36 ORM (SQLite by default; PostgreSQL compatible via `DATABASE_URL`) |
| Exports | `openpyxl` (`.xlsx` workbooks) |
| Testing | `pytest` (backend API & workflow tests) + Vite production build check |

---

## 3. Folder Structure

```text
Event_management/
├── backend/
│   ├── app/
│   │   ├── models/            # SQLAlchemy models (User, Event, Registration, Coordinator, AppSetting)
│   │   ├── routes/            # REST API blueprints
│   │   │   ├── auth.py
│   │   │   ├── events.py
│   │   │   ├── registrations.py
│   │   │   ├── participants.py
│   │   │   ├── coordinators.py
│   │   │   ├── dashboard.py
│   │   │   ├── reports.py
│   │   │   ├── certificate.py
│   │   │   └── settings.py
│   │   ├── services/          # JWT auth, validation, Excel generation
│   │   ├── utils/             # Role decorators, error handlers, optional CLI demo loader
│   │   ├── extensions.py
│   │   └── __init__.py        # Flask app factory
│   ├── config/
│   │   └── settings.py        # Environment-driven configuration
│   ├── tests/
│   │   ├── conftest.py
│   │   └── test_api.py
│   ├── uploads/               # Event posters (gitignored except .gitkeep)
│   ├── instance/              # SQLite database file (created automatically)
│   ├── requirements.txt
│   └── run.py                 # Entrypoint + CLI commands
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI (EventForm, ConfirmModal, StatusBadge, States, ProtectedRoute)
│   │   ├── context/           # AuthContext, ConfigContext, ToastContext
│   │   ├── layouts/           # AdminLayout (sidebar + header) & StudentLayout
│   │   ├── pages/
│   │   │   ├── auth/          # Login, Student Register, First-run Admin Setup
│   │   │   ├── admin/         # Dashboard, Events, Create/Edit/Detail, Registrations, Participants, Attendance, Coordinators, Reports, Settings
│   │   │   └── student/       # Events Browse, Event Detail & Register, My Registrations
│   │   ├── services/          # API client reading VITE_API_BASE_URL
│   │   ├── styles/            # Professional College ERP design system
│   │   ├── utils/             # Date/time/currency/status formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Installation Instructions

### Prerequisites
- Python 3.11 or newer
- Node.js 18+ and npm

### Step 1: Configure Environment Variables
Copy `.env.example` to `.env` in the project root and set strong values for `SECRET_KEY` and `JWT_SECRET_KEY`:

```powershell
Copy-Item .env.example .env
```

For the frontend, copy `VITE_API_BASE_URL` and `VITE_APP_NAME` into `frontend/.env` if your backend runs on a non-default host/port:

```env
VITE_API_BASE_URL=http://127.0.0.1:5000/api
VITE_APP_NAME=Event Manager
```

### Step 2: Backend Setup
```powershell
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

> **Note:** `backend/requirements.txt` pins `SQLAlchemy==2.0.36` (pure-Python wheel) for reliable cross-environment compatibility, including Windows systems with strict application control policies.

### Step 3: Frontend Setup
```powershell
npm --prefix frontend install
```

---

## 5. Running the Application

### Start Backend (Terminal 1)
```powershell
backend\venv\Scripts\python.exe backend\run.py
```
The API server starts at `http://127.0.0.1:5000`.

### Start Frontend (Terminal 2)
```powershell
npm --prefix frontend run dev
```
Open `http://localhost:5173` in your browser.

---

## 6. Database Information

- **Default (Development):** SQLite database automatically created at `backend/instance/event_manager.db` on startup (`DATABASE_URL=sqlite:///event_manager.db`).
- **Tables:** `users`, `coordinators`, `events`, `registrations`, `app_settings`.
- **Integrity:**
  - Unique constraints on `(event_id, student_email)` and `(event_id, prn)` prevent duplicate registrations across both SQLite and PostgreSQL.
  - Deleting an event cascades to its registrations.
  - Capacity checks prevent exceeding `max_capacity` on registration and on admin approval/restoration.
- **Migrating to PostgreSQL:** Set `DATABASE_URL` in `.env` to a PostgreSQL URL (e.g., `postgresql://user:password@localhost:5432/event_manager`), install `psycopg2-binary`, and run `flask init-db`.

---

## 7. First Administrator Account Setup

This application **never hardcodes login credentials**. Create your first admin using either method:

### Option A: Web Setup Screen (Recommended)
When no administrator exists in the database, visit:
```text
http://localhost:5173/setup
```
Create the primary administrator account. Once created, the `/api/auth/setup-admin` endpoint permanently locks itself (returns `403 Forbidden`).

### Option B: CLI Command
```powershell
cd backend
.\venv\Scripts\flask.exe --app run.py create-admin
```
Or supply `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env` and run:
```powershell
.\venv\Scripts\flask.exe --app run.py create-admin --from-env
```

### Optional Demo Data (Testing Only)
The app starts completely clean with **no fake events or statistics**. If you want sample departments, categories, academic years, and two clearly labeled `[DEMO]` events for testing:
```powershell
cd backend
.\venv\Scripts\flask.exe --app run.py seed-demo
```

---

## 8. API Endpoint Documentation

All protected routes accept `Authorization: Bearer <JWT_TOKEN>`.

### Health & Public Settings
- `GET /api/health` – Service health check
- `GET /api/settings/public` – Portal branding, configured departments, categories, academic years

### Authentication (`/api/auth`)
- `GET /api/auth/setup-status` – Returns `{ needs_admin_setup: boolean }`
- `POST /api/auth/setup-admin` – One-time first administrator creation (disabled once an admin exists)
- `POST /api/auth/register` – Student account registration
- `POST /api/auth/login` – Login for Admin, Coordinator, or Student
- `POST /api/auth/logout` – Authenticated logout confirmation
- `GET /api/auth/me` / `PUT /api/auth/me` – View/update own profile
- `POST /api/auth/change-password` – Change password

### Events (`/api/events`)
- `GET /api/events` – List events (filters: `search`, `category`, `event_status`, `registration_status`, `sort_by`, `sort_dir`)
- `GET /api/events/<id>` – Event details & live stats
- `GET /api/events/<id>/poster` – Serve uploaded event poster
- `POST /api/events` *(Admin/Coordinator)* – Create event (JSON or `multipart/form-data` with optional `poster`)
- `PUT / PATCH /api/events/<id>` *(Admin/Coordinator)* – Edit event
- `PATCH /api/events/<id>/status` *(Admin/Coordinator)* – Quick update `event_status` / `registration_status`
- `DELETE /api/events/<id>` *(Admin/Coordinator)* – Delete event and cascade registrations

### Registrations (`/api/registrations`)
- `POST /api/registrations` *(Authenticated)* – Register for an event (validates fields, window, open status, duplicates, capacity)
- `GET /api/registrations/my` *(Authenticated)* – Student's own registrations
- `POST /api/registrations/<id>/cancel` *(Owner or Staff)* – Cancel registration (respects `allow_cancellation` for students)
- `GET /api/registrations` *(Admin/Coordinator)* – All registrations with filters
- `PATCH /api/registrations/<id>/status` *(Admin/Coordinator)* – Approve / Reject / Cancel / Pending

### Participants & Attendance (`/api/events/<id>/participants`)
- `GET /api/events/<id>/participants` *(Admin/Coordinator)* – Filter by `search`, `department`, `status`, `attendance_status`
- `PATCH /api/events/<id>/participants/<reg_id>/attendance` *(Admin/Coordinator)* – Mark single attendance (`Present`, `Absent`, `Not Marked`)
- `POST /api/events/<id>/participants/attendance/bulk` *(Admin/Coordinator)* – Bulk mark attendance for selected `registration_ids`
- `GET /api/events/<id>/participants/export` *(Admin/Coordinator)* – Export filtered participants to `.xlsx`

### Coordinators (`/api/coordinators`)
- `GET /api/coordinators` *(Admin/Coordinator)* – List coordinators
- `POST /api/coordinators` *(Admin/Coordinator)* – Add coordinator (optionally create coordinator login account)
- `PUT /api/coordinators/<id>` *(Admin/Coordinator)* – Update coordinator
- `DELETE /api/coordinators/<id>` *(Admin)* – Remove coordinator
- `POST /api/coordinators/assign` *(Admin/Coordinator)* – Assign coordinator to an event

### Dashboard, Reports & Settings
- `GET /api/dashboard` *(Admin/Coordinator)* – Live stats, recent events, upcoming events, recent registrations
- `GET /api/reports` *(Admin/Coordinator)* – Summary, department-wise participation, attendance summary, event-wise report
- `GET /api/reports/export` *(Admin/Coordinator)* – Export multi-sheet Excel report
- `GET /api/settings` *(Admin/Coordinator)* – View settings
- `PUT /api/settings` *(Admin)* – Update portal branding, departments, categories, academic years

### Certificate Automation Integration (`/api/certificate`)
Protected by **either** a valid `X-API-Key` header matching `CERTIFICATE_API_KEY` in `.env` **or** an authenticated Admin/Coordinator Bearer token:
- `GET /api/certificate/events` – Events with eligible participant counts
- `GET /api/certificate/events/<event_id>/eligible` – Event details + JSON list of eligible participants
- `GET /api/certificate/events/<event_id>/export` – Certificate-ready `.xlsx` export

---

## 9. Future Integration with Certificate Automation

This project intentionally remains independent and does **not** embed or assume the URL of your Certificate Automation project. To integrate the two later:

1. Generate a long random string and set it in this project's backend `.env`:
   ```env
   CERTIFICATE_API_KEY=your-shared-secret-api-key
   ```
2. Restart the Event Manager backend.
3. From your Certificate Automation backend or script, request eligible participants:
   ```http
   GET http://<event-manager-host>:5000/api/certificate/events/<event_id>/eligible
   X-API-Key: your-shared-secret-api-key
   ```
4. Example JSON response:
   ```json
   {
     "event": {
       "id": 1,
       "event_name": "Web Architecture Workshop",
       "event_date": "2026-12-30",
       "venue": "Seminar Hall A",
       "organizer": "Computer Engineering Department",
       "eligibility_rule": "Approved registration AND Present attendance"
     },
     "eligible_count": 1,
     "participants": [
       {
         "registration_id": 12,
         "student_name": "Example Student",
         "student_email": "student@college.edu",
         "prn": "PRN2026001",
         "department": "Computer Engineering",
         "academic_year": "Third Year (TE)",
         "event_name": "Web Architecture Workshop",
         "registration_status": "Approved",
         "attendance_status": "Present",
         "certificate_eligible": true
       }
     ]
   }
   ```
5. Alternatively, download `/api/certificate/events/<event_id>/export` from the Admin portal (Event Details, Participants, or Reports pages) and upload the `.xlsx` file directly into your Certificate Automation workflow.

Eligibility rules are configurable per event via the checkbox **"Require 'Present' attendance for Certificate Automation eligibility"**.

---

## 10. Running Tests

### Backend Automated Tests
```powershell
backend\venv\Scripts\python.exe -m pytest backend\tests -v
```
Tests cover:
- First-run admin setup & permanent lock after creation
- Login, logout, and invalid credential rejection
- Role-based access restrictions (student vs. coordinator vs. admin)
- Event creation, editing, viewing, and deletion cascade
- Student registration, auto-approval, approval/rejection workflow
- Duplicate registration prevention and capacity enforcement
- Cancellation permissions & re-registration after cancellation
- Participant search, department/status filtering, single & bulk attendance
- Dynamic dashboard statistics and reports
- Excel exports for participants, full reports, and certificate-eligible lists
- Certificate API key protection & eligibility rules
- Coordinator management & configurable portal settings

### Frontend Production Build Verification
```powershell
npm --prefix frontend run build
```
