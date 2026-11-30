# ALEX – Smart Classroom Learning & Management Platform

ALEX is a full-stack academic classroom management platform built with **Angular**, **Java Spring Boot**, **MySQL**, **JWT authentication**, and **Google Gemini AI**. It supports role-based workflows for **Students**, **Faculty (Teachers)**, and **Administrators**, plus an integrated **Software Engineering Lab** with an interactive 15-page Draw.io Diagram Viewer.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Prerequisites](#2-prerequisites)
3. [Complete Installation & Setup](#3-complete-installation--setup)
4. [Login & Registration Guide](#4-login--registration-guide)
5. [Student User Guide](#5-student-user-guide)
6. [Teacher / Faculty User Guide](#6-teacher--faculty-user-guide)
7. [Administrator Guide](#7-administrator-guide)
8. [ALEX AI Assistant](#8-alex-ai-assistant)
9. [Software Engineering Lab & Draw.io Viewer](#9-software-engineering-lab--drawio-viewer)
10. [Project Structure](#10-project-structure)
11. [API Documentation](#11-api-documentation)
12. [Troubleshooting](#12-troubleshooting)
13. [Testing & Build](#13-testing--build)
14. [Security & Configuration](#14-security--configuration)
15. [Deployment](#15-deployment)
16. [Academic Project Information](#16-academic-project-information)

---

## 1. Project Overview

ALEX streamlines classroom management, assignment distribution, file submissions, grading, and academic documentation in one unified web application:

- **Role-Based Access**: Separate dashboards and guarded routes for `STUDENT`, `TEACHER`, and `ADMIN`.
- **Classroom Enrollment**: Teachers create classes with unique join codes; students join with a code; duplicate enrollments are prevented.
- **Assignments & Deadlines**: Separate `Due Date` and `Due Time` (`Asia/Kolkata` displayed, stored as UTC `Instant` in MySQL), `Max Marks`, `Allow Late Submissions`, and `Draft / Published` states.
- **Google Classroom-Style File Submissions**: Native file picker, upload progress bar, UUID disk storage outside the source tree, upsert on resubmission, and authenticated blob downloads.
- **Faculty Grading & Feedback**: View all enrolled students (`Submitted`, `Pending`, `Late`, `Graded`), filter/search, download files, and grade & return with feedback.
- **ALEX AI**: Backend-proxied Google Gemini (`gemini-2.5-flash`) assistant with per-user rate limiting.
- **Software Engineering Lab**: 18 SE modules, 13-module Quality Audit Dashboard, and an interactive 15-page Draw.io Diagram Viewer.

```mermaid
flowchart LR
  Browser["Angular Frontend (:4200)"] -- "REST + JWT Bearer" --> API["Spring Boot Backend (:8080)"]
  API -- "JPA / Hibernate" --> DB[("MySQL alex_db (:3306)")]
  API -- "File I/O" --> Storage["Submissions Storage (/tmp/alex-submissions)"]
  API -- "HTTPS (Server-Side Key)" --> Gemini["Google Gemini API"]
```

---

## 2. Prerequisites

- **Java JDK**: 21+ (`pom.xml` targets Java 21)
- **Node.js & npm**: Node 20+ / npm 10+
- **MySQL**: 8.0+
- **Git**

Verify installations:

```bash
java -version
node -v
npm -v
mysql --version
```

---

## 3. Complete Installation & Setup

### 3.1 Create the MySQL Database

```bash
mysql -u root -e "CREATE DATABASE IF NOT EXISTS alex_db;"
```

### 3.2 Configure Backend Environment (`alex-backend/.env`)

Create `alex-backend/.env` (never commit this file):

```properties
DB_URL=jdbc:mysql://localhost:3306/alex_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=root
DB_PASSWORD=
JWT_SECRET=replace-with-a-strong-secret-at-least-32-characters-long
GEMINI_API_KEY=your-gemini-api-key-optional
GEMINI_MODEL=gemini-2.5-flash
```

### 3.3 Start the Spring Boot Backend (`:8080`)

```bash
cd alex-backend
set -a && source .env && set +a
./mvnw spring-boot:run
```

### 3.4 Start the Angular Frontend (`:4200`)

```bash
cd alex-frontend
npm install
npm start
```

Open `http://localhost:4200` in your browser.

---

## 4. Login & Registration Guide

- **Open App**: Navigate to `http://localhost:4200` (redirects to `/login`).
- **Register Student**: Click **Register as Student** (`/register/student`).
- **Register Teacher**: Click **Register as Teacher** (`/register/teacher`).
- **Login**: Sign in with email and password; you are redirected to `/dashboard/student`, `/dashboard/teacher`, or `/dashboard/admin` based on your role.
- **Logout**: Click **Sign out** in the sidebar.

> [!NOTE]
> No hardcoded demo passwords are stored in this repository. Register new accounts through the UI or use your local database accounts.

---

## 5. Student User Guide

1. Sign in and open **Student Dashboard** (`/dashboard/student`).
2. Enter a **Class Code** shared by your teacher and click **Join Class**.
3. Open **Assignments** (`/dashboard/assignments`).
4. Click **Open** on an assignment to view instructions, due date/time (`Asia/Kolkata`), max marks, and status.
5. Click **+ Add or Create** -> **File upload**, choose a supported file (`.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, `.xlsx`, `.txt`, `.csv`, `.zip`, `.jpg`, `.jpeg`, `.png`, `.py`, `.java`, `.c`, `.cpp`, `.js`, `.ts`, `.ipynb`, `.md`, max 25 MB).
6. Click **Submit** and confirm; watch the upload progress bar. Status updates to `SUBMITTED` (or `LATE` if past deadline and late submissions are allowed) only after the file and DB record are saved.
7. Click **Download** to retrieve your submitted file, and view returned **Marks** and **Teacher Feedback** once graded.

---

## 6. Teacher / Faculty User Guide

1. Sign in and open **Faculty Workspace** (`/dashboard/teacher`).
2. Create a classroom; copy and share the generated **Class Code**.
3. Click **Submissions** or **Assignments** in the navigation to open `/dashboard/assignments`.
4. Use **Create Assignment** to set Class, Title, **Due Date**, **Due Time (Asia/Kolkata)**, **Maximum Marks**, Instructions, and **Allow Late Submissions**, then click **Save Draft** or **Publish Assignment**.
5. Click **View Submissions** on any published assignment to see:
   - **Submitted**, **Pending**, and **Total Enrolled** counts.
   - Filters (`All`, `Submitted`, `Pending`, `Late`, `Graded`, `Not Graded`) and student name/email search.
   - **Download** button for each student's uploaded file.
   - Inline **Marks**, **Feedback**, and **Grade & Return** button.

---

## 7. Administrator Guide

- Sign in with an `ADMIN` account to open `/dashboard/admin`.
- View platform overview counts (`totalStudents`, `totalTeachers`, `activeClasses`).
- Manage users: activate/deactivate accounts (`PATCH /api/v1/admin/users/{id}/status`) and update roles (`PATCH /api/v1/admin/users/{id}/role`).
- Safety guards prevent an admin from deactivating or demoting themselves or the last remaining admin.

---

## 8. ALEX AI Assistant

- Click **ALEX AI** in the navigation or floating button (`/dashboard/ai`).
- Requests are sent to `POST /api/v1/ai/chat` on the Spring Boot backend, which calls Google Gemini (`gemini-2.5-flash`) using `GEMINI_API_KEY` from `alex-backend/.env`.
- If `GEMINI_API_KEY` is missing, the backend returns `503 Service Unavailable` with a clear configuration message.
- Rate limited to 20 requests/minute per user (`429 Too Many Requests`).

---

## 9. Software Engineering Lab & Draw.io Viewer

Open `/software-engineering-lab` (via **Software Engineering Lab** / **SE Lab** in the navigation) to access:

- **Quality Audit Dashboard**: 13-module assessment (`8.35 / 10` overall average, search, `ALL` / `PASS` / `PARTIAL` filters, clickable detail view).
- **18 SE Modules**: SRS, WBS, PERT, Gantt Chart, DFD, Use Case Diagrams, ERD, Class Diagram, Sequence Diagrams, Collaboration Diagram, Activity Diagrams, State Diagram, COCOMO, Object Point Estimation, EVA, Test Case Design, Deployment Diagram, and Project Architecture.
- **Interactive Draw.io Viewer**: Loads `alex-frontend/public/diagrams/ALEX_Missing_Diagrams_Software_Developement.drawio` (15 pages) directly in-page with **Prev / Next**, **Zoom In / Out / Reset**, **Fullscreen**, and **Download `.drawio`**.

---

## 10. Project Structure

```text
ALEX/
├── README.md
├── docs/
│   └── ALEX_AUDIT.md
├── alex-backend/
│   ├── pom.xml
│   ├── src/main/java/alex_backend/
│   │   ├── controller/       # Auth, Admin, Student, TeacherWorkflow, Ai, Class, etc.
│   │   ├── dto/              # Request/Response records
│   │   ├── entity/           # User, Classroom, Enrollment, Assignment, Submission, etc.
│   │   ├── exception/        # GlobalExceptionHandler (@RestControllerAdvice)
│   │   ├── repository/       # Spring Data JPA repositories
│   │   ├── security/         # SecurityConfig, JwtService, JwtAuthenticationFilter
│   │   └── service/          # AuthService, ClassService, AiChatService
│   ├── src/main/resources/application.properties
│   └── src/test/java/alex_backend/
└── alex-frontend/
    ├── package.json
    ├── public/diagrams/ALEX_Missing_Diagrams_Software_Developement.drawio
    └── src/app/
        ├── core/             # authGuard, jwtInterceptor, AuthService, ClassroomApiService
        ├── features/         # auth, dashboard, classroom, assignments, ai, se-lab
        └── shared/           # DashboardShellComponent, IconComponent, AiAssistantComponent
```

---

## 11. API Documentation

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/v1/health` | Health check | Public |
| `POST` | `/api/v1/auth/login` | Login and receive JWT | Public |
| `POST` | `/api/v1/auth/register` | Register Student/Teacher | Public |
| `GET` | `/api/v1/student/classes` | List enrolled classes | `STUDENT` |
| `POST` | `/api/v1/student/classes/join` | Join class by code | `STUDENT` |
| `GET` | `/api/v1/student/assignments` | List published assignments | `STUDENT` |
| `POST` | `/api/v1/student/assignments/{id}/submission` | Upload file & submit | `STUDENT` |
| `GET` | `/api/v1/student/assignments/{id}/submission/download` | Download own file | `STUDENT` |
| `GET` | `/api/v1/teacher/classes` | List owned classes + `studentCount` | `TEACHER` |
| `GET` | `/api/v1/teacher/classes/{id}/students` | List enrolled students | `TEACHER` |
| `POST` | `/api/v1/teacher/assignments` | Create assignment (UTC `dueAt`) | `TEACHER` |
| `PUT` | `/api/v1/teacher/assignments/{id}` | Update assignment | `TEACHER` |
| `GET` | `/api/v1/teacher/assignments/{id}/submissions` | List all enrolled submissions | `TEACHER` |
| `GET` | `/api/v1/teacher/submissions/{id}/download` | Download student file | `TEACHER` |
| `POST` | `/api/v1/teacher/submissions/{id}/grade` | Grade & return submission | `TEACHER` |
| `GET` | `/api/v1/admin/overview` | Platform counts | `ADMIN` |
| `GET` | `/api/v1/admin/users` | List all users | `ADMIN` |
| `PATCH` | `/api/v1/admin/users/{id}/status` | Enable/disable user | `ADMIN` |
| `PATCH` | `/api/v1/admin/users/{id}/role` | Change user role | `ADMIN` |
| `POST` | `/api/v1/ai/chat` | Send prompt to Gemini AI | Authenticated |

---

## 12. Troubleshooting

- **Port 8080 in use**: `lsof -ti :8080 | xargs -r kill -9`
- **Port 4200 in use**: `lsof -ti :4200 | xargs -r kill -9`
- **JWT_SECRET missing**: Ensure `JWT_SECRET` (at least 32 characters) is set in `alex-backend/.env` or exported before starting Spring Boot.
- **Gemini AI 503**: Ensure `GEMINI_API_KEY` is set in `alex-backend/.env` and restart `:8080`.
- **MySQL connection error**: Verify MySQL is running and `alex_db` exists.

---

## 13. Testing & Build

### Backend Automated Tests (17/17 Passing)

```bash
cd alex-backend
./mvnw clean test -Dapp.jwt.secret=test-only-jwt-secret-key-at-least-32-bytes-long -Dapp.gemini.api-key=
```

### Frontend Production Build

```bash
cd alex-frontend
npm run build
```

---

## 14. Security & Configuration

- Never commit `.env`, `JWT_SECRET`, `GEMINI_API_KEY`, or database passwords.
- `JwtService` fails fast if `JWT_SECRET` is blank.
- File uploads are validated by extension and size (max 25 MB), stored under UUID filenames in `alex.storage.submissions-dir` (`/tmp/alex-submissions`), and served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

---

## 15. Deployment

- **Local Development**: `:4200` (Angular) + `:8080` (Spring Boot) + `:3306` (MySQL).
- **Production**: Build `alex-frontend` (`npm run build` -> `dist/alex-frontend`), package `alex-backend` (`./mvnw clean package`), set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ALLOWED_ORIGINS`, and `SUBMISSIONS_DIR` via environment variables.

---

## 16. Academic Project Information

- **Project Title**: ALEX – Smart Classroom Learning & Management Platform
- **Roles**: Student, Faculty (Teacher), Administrator
- **Future Scope**: Persistent MySQL AI conversation history, inline PDF/image preview modal, and automated Angular E2E tests.
- **Acknowledgements**: *[Add your college, department, faculty guide, and team member names here.]*
