# Mocked CTF Platform

Deterministic CTF / security lab engine with a FastAPI backend and a Next.js + Chakra UI frontend. No shells, no VMs—commands are interpreted against YAML-defined room definitions.

## Project Structure
- `backend/` – FastAPI app, SQLAlchemy models, command engine, and room loader.
- `backend/rooms/` – YAML room definitions (see `web-001.yaml` for an example).
- `frontend/` – Next.js (App Router) UI with Chakra UI and a virtual terminal.

## Getting Started
### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Environment variables:
- `DATABASE_URL` (default: `sqlite:///./app.db`)
- `SECRET_KEY` for JWT signing

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Configure the API base with `NEXT_PUBLIC_API_URL` (default: `http://localhost:8000`).

### Docker (full stack)
Build and run backend + frontend + Postgres:
```bash
docker-compose up --build
```
Services:
- Backend: http://localhost:8000 (FastAPI + command engine)
- Frontend: http://localhost:3000 (Next.js + Chakra UI)
- Postgres: localhost:5432 (ctf/ctf)

## Room Definitions
Rooms are loaded from YAML at startup. Example (`backend/rooms/web-001.yaml`):
```yaml
id: web-001
title: "Insecure Admin Panel"
filesystem:
  /:
    files:
      - name: index.html
        content: "<!-- backup.zip contains credentials -->"
commands:
  "cat index.html":
    output: "<!-- backup.zip contains credentials -->"
    reveals:
      - file: "/backup.zip"
```
Custom commands can reveal flags and files. Locked files require a reveal before they can be read.

Additional ready-to-use rooms:
- `creds-001` — Hardcoded secrets in repo (ATT&CK T1552.001).
- `sqli-001` — SQL injection in login flow (T1190).
- `ssrf-001` — SSRF to cloud metadata (T1190).
- `jwt-001` — JWT alg/key confusion (T1552.004).
- `iam-001` — Wildcard PassRole escalation (T1068).
- `cmdinj-001` — Command injection in file processor (T1059).
- `depconf-001` — Dependency confusion / supply chain (T1195).
- `log-001` — Log poisoning / control chars in logs (T1070).
- `rng-001` — Predictable token generation (T1600).
- `audit-001` — Missing audit logging for admin actions (T1078).
- `xss-001` — Stored XSS in comments (T1189).
- `cors-001` — Overly permissive CORS with credentials (T1190).
- `brute-001` — Missing rate limiting on login (T1110).
- `config-001` — Production config leakage in repo (T1552.001).
- `defend-ssrf-001` — Egress filter metadata/IMDS (D3FEND: Network Egress Filtering).
- `defend-sqli-001` — SQL parameterization defense (D3FEND).
- `defend-jwt-001` — Pinned JWT algorithms/claims validation (D3FEND).

## API (partial)
- `POST /auth/register`, `POST /auth/login`
- `GET /rooms`, `GET /rooms/{slug}`
- `GET /rooms/{slug}/state`
- `POST /rooms/{slug}/command`
- `POST /rooms/{slug}/reset`
- `GET /users/me/progress` – user totals (points and per-room completion)

## Notes
- Everything is deterministic; the command engine never executes OS commands.
- Extend by adding new YAML files under `backend/rooms/` and restarting the backend to sync metadata into the DB.
