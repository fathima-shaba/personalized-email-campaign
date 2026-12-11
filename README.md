# Ziza Mail — Personalized Email Campaign Application

- **Live Frontend**: [https://ziza-mail.vercel.app](https://ziza-mail.vercel.app)
- **Live Backend API**: [https://ziza-mail-api.vercel.app/api/health/](https://ziza-mail-api.vercel.app/api/health/)

A full-stack web application built for the **VIBHAT Technologies** second-round technical assignment. It allows users to upload a CSV of recipients, validate email addresses, detect duplicates, preview personalized emails, and send individual messages to **10 or more recipients** in a single campaign via **Gmail SMTP**.

---

## Operating Modes & Security

Ziza Mail supports two clean operating modes:

1. **Reviewer Welcome Screen & Live Gmail SMTP Mode (Primary Experience)**: Opening `https://ziza-mail.vercel.app` presents a **Welcome to Ziza Mail** screen where authorized interviewers enter their **Reviewer Access Code** (`POST /api/auth/login/` with brute-force lockout protection → signed `TimestampSigner` Bearer token) to unlock **Live Mode — Real Email Sending Enabled**. Session state persists across page refreshes and includes a **Logout** button.
2. **Optional Demo Mode (`Explore Demo`)**: Visitors without an access code can click **Explore Demo** to test CSV upload, validation, duplicate detection, personalized previews, simulated sending (`Simulate Campaign`), and CSV result downloads without sending real emails, or switch to Live Mode at any time.
3. **Local Development (`DJANGO_DEBUG=True`)**: Connects directly to the local Django REST API (`http://localhost:8000/api`) and sends real emails via Gmail SMTP.

> **Note on Vercel Hobby Serverless & Persistent Quotas**: `backend/campaign/security.py` supports the Upstash Redis REST API (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) for atomic, cross-instance rate limiting and daily email quotas, with automatic fallback to `LocMemCache` when no Redis store is attached. Online Gmail SMTP delivery from `https://ziza-mail-api.vercel.app` has been verified end-to-end with authorized test accounts.

---

## Features

- **CSV File Upload**: Drag-and-drop or browse for UTF-8 `.csv` files with `Name` and `Email ID` columns, plus a one-click **Download Sample CSV** button.
- **Email Validation & Duplicate Detection**: Validates email syntax using Django's `validate_email` and flags case-insensitive duplicate email addresses so they are excluded from sending.
- **4-Step Workflow & Live Statistics**: Visual stepper (`Upload CSV` → `Validate & Preview` → `Send Campaign` → `Results`) and real-time summary cards (`Total`, `Valid`, `Duplicate`, `Invalid`).
- **Search, Filter & Personalized Preview**: Filter recipients by name, email, or status, and click any row to preview the exact personalized email (`Dear {Name}, ... Team Ziza`) before sending.
- **Scalable Individual Delivery (10+ Recipients)**: Sends a separate `EmailMessage` to each valid, unique recipient over a single reused Gmail SMTP connection—recipients never see other recipients' email addresses, and there is no hardcoded limit of 10 recipients.
- **Resilient Error Handling & Results Export**: Handles per-recipient SMTP failures without aborting the campaign, distinguishes **SMTP Accepted** from confirmed inbox placement, and exports a complete `campaign_results.csv` covering every row.
- **Responsive UI & Dark Mode**: Mobile-first layout (`320px` to `1920px+`) with mobile recipient cards, desktop table, keyboard focus rings, confirmation modal, and light/dark mode toggle.
- **Secure Configuration**: All secrets (`DJANGO_SECRET_KEY`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`) are loaded from `.env` via `python-dotenv` and excluded from Git.

---

## Technology Stack

- **Frontend**: React.js (v19), Vite, Tailwind CSS (v4)
- **Backend**: Python, Django (5.1), Django REST Framework (3.15), `django-cors-headers`, `python-dotenv`
- **Email Delivery**: Gmail SMTP (`smtp.gmail.com`, Port `587`, TLS)

---

## Architecture & Project Structure

The backend separates HTTP handling (`views.py`, `serializers.py`) from core business logic (`services.py`), while the frontend uses modular, reusable components in `frontend/src/components/`.

```text
personalized-email-campaign/
├── backend/
│   ├── config/
│   │   ├── settings.py          # Django, CORS, and Gmail SMTP config (reads .env)
│   │   ├── urls.py              # Routes /api/ to campaign app
│   │   └── wsgi.py
│   ├── campaign/
│   │   ├── services.py          # CSV parsing, validation, deduplication, SMTP sending
│   │   ├── serializers.py       # DRF input & file validation
│   │   ├── views.py             # API views (health, parse-csv, send-emails)
│   │   ├── urls.py
│   │   └── tests.py             # 7 automated backend tests
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   └── favicon.svg          # Custom Ziza Mail SVG favicon
│   ├── src/
│   │   ├── api/campaignApi.js   # Fetch wrapper for backend REST API
│   │   ├── components/
│   │   │   ├── Header.jsx
│   │   │   ├── WorkflowStepper.jsx
│   │   │   ├── SummaryCards.jsx
│   │   │   ├── CsvUpload.jsx
│   │   │   ├── RecipientTable.jsx
│   │   │   ├── EmailPreview.jsx
│   │   │   ├── ConfirmSendModal.jsx
│   │   │   └── CampaignResultBanner.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── sample_recipients.csv        # Sample CSV with 10 fictional recipients
└── README.md
```

### API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health/` | Returns backend status and whether Gmail SMTP credentials are configured. |
| `POST` | `/api/parse-csv/` | Accepts a `.csv` upload (`Name`, `Email ID`), validates emails, detects duplicates, and returns personalized previews. |
| `POST` | `/api/send-emails/` | Re-validates recipients server-side, opens one SMTP connection, sends individual emails, and returns per-recipient results. |

---

## Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/personalized-email-campaign.git
cd personalized-email-campaign
```

### 2. Configure Environment Variables (Gmail SMTP)

Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

Generate a **Gmail App Password** (do not use your regular Gmail password):

1. Enable **2-Step Verification** on your Google Account.
2. Go to **Google Account → Security → App passwords**.
3. Create a new App Password (e.g., `Ziza Mail`) and copy the 16-character password.
4. Update `.env`:
   - `EMAIL_HOST_USER=your-email@gmail.com`
   - `EMAIL_HOST_PASSWORD=your-16-char-app-password`
   - `DEFAULT_FROM_EMAIL=your-email@gmail.com`

### 3. Backend Setup (Django)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py runserver
```

Backend API runs at `http://localhost:8000`.

### 4. Frontend Setup (React + Tailwind CSS)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

---

## Usage Instructions

1. Open `http://localhost:5173` and verify the header badge displays **SMTP Ready**.
2. Upload a `.csv` file with `Name` and `Email ID` columns (you can use the included `sample_recipients.csv` with 10 fictional recipients to test parsing and previewing).
3. Review the summary counts and click any recipient in the table to inspect their personalized email preview.
4. Click **Send Campaign**, confirm in the dialog, and review the **SMTP Accepted** / **Failed** counts.
5. Click **Download Results CSV** to export the delivery status of every recipient, or **Start New Campaign** to reset.

---

## Running Automated Tests & Production Build

### Backend Tests (19 Tests)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python manage.py check
python manage.py test campaign -v 2
```

All email sending tests use Django's in-memory `locmem.EmailBackend` so no real emails are sent during automated testing. The test suite covers 1, 10, 20, and 50 recipient campaigns, CSV edge cases (UTF-8 BOM, missing columns, duplicates, invalid formats, `MAX_RECIPIENTS_PER_CAMPAIGN` limit), header-injection sanitization, partial SMTP failures, and connection/timeout errors.

Live Gmail SMTP end-to-end delivery has also been verified locally with authorized test email addresses using a Gmail App Password.

### Frontend Production Build

```powershell
cd frontend
npm run build
```

---

## Deploying Public Demo Mode on Vercel

1. Import the `personalized-email-campaign` GitHub repository in **Vercel**.
2. Set **Root Directory** to `frontend`.
3. Set **Framework Preset** to `Vite`.
4. Add Environment Variable: `VITE_DEMO_MODE` = `true`.
5. Deploy. No backend server, database, or Gmail credentials are needed or exposed in Demo Mode.
