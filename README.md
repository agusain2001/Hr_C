# 🤖 AI-Powered HR Chatbot System

An enterprise-grade system that automates first-round HR interviews using conversational AI, intelligent scoring, and a modern admin dashboard.

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌───────────────┐
│  React Admin    │────▶│  FastAPI Backend  │────▶│  PostgreSQL   │
│  Dashboard      │     │  (REST API)       │     │  Database     │
│  :3000          │     │  :8000            │     │  :5432        │
└─────────────────┘     └────────┬─────────┘     └───────────────┘
                                 │
                        ┌────────┴─────────┐
                        │  Redis Cache     │
                        │  :6379           │
                        └──────────────────┘
```

## ✨ Features

### Chatbot Interview Engine
- 🎙️ 8-phase structured interview flow (Personal → Education → Experience → Compensation → Skills → Typing Test → Role-Specific → Closing)
- 🔄 Go-back capability during interviews
- ✅ 12+ validation rules (name, DOB, phone, email, salary with lakh notation)
- 📄 Resume upload & parsing (PDF, DOCX)
- ⌨️ Typing speed test (WPM + accuracy)
- 🤖 LLM-ready prompts for intelligent follow-ups

### Scoring & Ranking
- 📊 5-factor scoring (Experience 25 + Skills 20 + Stability 15 + Communication 20 + Role Fit 20 = 100)
- 🚩 Red/green flag auto-detection
- 🏆 Auto-ranking with top-10 shortlisting
- ✏️ Manual override with audit trail

### Admin Dashboard
- 📈 Overview KPIs with Recharts (funnel, pie, area, bar charts)
- 👥 Candidate list with search, filters, pagination, CSV export
- 👤 Detailed candidate profiles with radar chart + score bars
- 🏅 Scoring leaderboard with medal icons
- 📅 Interview scheduling (slots, booking, cancellation)
- 📊 Analytics page (5 charts, role filtering)
- ⚙️ Settings (scoring weights, user management, question config)

### Security
- 🔐 JWT authentication (access + refresh tokens)
- 👮 Role-based access control (Admin, HR Manager, HR Executive, Viewer)
- 🛡️ bcrypt password hashing
- 🚫 CORS configuration
- 📝 Audit logging for all administrative actions

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Python 3.11+, FastAPI, Pydantic, SQLAlchemy |
| Frontend | React 18, TypeScript, Material UI, Recharts, Zustand |
| Database | PostgreSQL (prod) / SQLite (dev) |
| Cache | Redis |
| LLM | LangChain + OpenAI GPT-4o (optional) |
| DevOps | Docker, docker-compose, nginx |

## 🚀 Quick Start

### Local Development

```bash
# 1. Clone the repo
git clone <repo-url> && cd ChatBot

# 2. Backend setup
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
cp .env.example .env         # Edit .env with your settings
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 3. Frontend setup (new terminal)
cd frontend
npm install
npm run dev
```

### Docker (Production)

```bash
docker-compose up --build
# Backend:  http://localhost:8000
# Frontend: http://localhost:3000
```

### Default Admin Credentials
```
Email:    admin@hr-chatbot.com
Password: admin123
```

## 📡 API Endpoints

| Module | Prefix | Key Endpoints |
|--------|--------|---------------|
| **Auth** | `/api/v1/auth` | `POST /login`, `POST /register`, `POST /refresh` |
| **Interview** | `/api/v1/interview` | `POST /start`, `POST /respond`, `POST /go-back`, `POST /upload-document`, `POST /submit` |
| **Candidates** | `/api/v1/candidates` | `GET /`, `GET /:id`, `PUT /:id/status`, `PUT /:id/score`, `DELETE /:id`, `POST /export` |
| **Scoring** | `/api/v1/scoring` | `GET /candidates`, `POST /recalculate/:id`, `GET /top-candidates`, `POST /rank-all` |
| **Scheduling** | `/api/v1/scheduling` | `POST /create-slots`, `POST /book-slot`, `GET /interviews`, `DELETE /bookings/:id` |
| **Dashboard** | `/api/v1/dashboard` | `GET /stats`, `GET /recent-activity`, `GET /analytics/funnel`, `GET /analytics/score-distribution` |
| **Config** | `/api/v1/config` | `GET /roles`, `GET /questions`, `PUT /scoring-weights` |

Full interactive docs: **http://localhost:8000/docs** (Swagger UI)

## 📁 Project Structure

```
ChatBot/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point
│   │   ├── config.py            # Environment configuration
│   │   ├── database.py          # SQLAlchemy setup
│   │   ├── api/                 # Route handlers (7 modules)
│   │   ├── models/              # SQLAlchemy models (12+ tables)
│   │   ├── schemas/             # Pydantic schemas
│   │   ├── services/            # Business logic
│   │   │   ├── chatbot/         # Interview engine, validators, questions, prompts
│   │   │   ├── scoring.py       # Multi-factor scoring engine
│   │   │   ├── profile_generator.py
│   │   │   ├── resume_parser.py # PDF/DOCX parsing
│   │   │   ├── calendar_service.py # Google/Outlook integration
│   │   │   └── notification.py  # Email service (SendGrid)
│   │   └── core/                # Security, JWT, RBAC
│   ├── tests/                   # pytest test suite
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/               # 9 pages (login, dashboard, candidates, etc.)
│   │   ├── components/          # Layout, TypingTest, ErrorBoundary, EmptyState
│   │   ├── services/            # Axios API layer with JWT interceptors
│   │   ├── store/               # Zustand auth store
│   │   ├── types/               # TypeScript interfaces
│   │   └── theme.ts             # Premium dark MUI theme
│   ├── Dockerfile
│   └── nginx.conf
├── docker-compose.yml
└── README.md
```

## ⚙️ Configuration

Key environment variables (see `.env.example`):

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | SQLite | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis for sessions |
| `JWT_SECRET_KEY` | auto-generated | JWT signing key |
| `GOOGLE_API_KEY` | (optional) | Enable AI-powered interview & scoring (Gemini) |
| `SENDGRID_API_KEY` | (optional) | Enable email notifications |

## 🔑 RBAC Roles

| Role | Permissions |
|------|-------------|
| **Admin** | Full access — manage users, all CRUD |
| **HR Manager** | Manage candidates, scoring, scheduling |
| **HR Executive** | View & update candidates |
| **Viewer** | Read-only access |

## 📝 License

MIT
