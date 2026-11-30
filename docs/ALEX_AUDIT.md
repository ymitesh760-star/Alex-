# ALEX Smart Classroom — Phase 0 Audit

## 1. Feature Matrix

| Area | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Auth & Security** | JWT login/register, role-based routes | **PARTIAL** | `JwtService` generates a random HS256 key if `JWT_SECRET` is blank; `.env` is not auto-loaded by Spring Boot. |
| **Student** | Enrolled classes, announcements, assignments | **DONE** | `StudentController` returns real DB data; `submissions` duplicate bug fixed with `uk_submissions_assignment_student` + batch query. |
| **Student** | Google Classroom-style file upload & download | **DONE** | `POST /api/v1/student/assignments/{id}/submission` + `GET .../download` + Angular progress bar & blob download. |
| **Teacher** | Create class, assignments, announcements, grade, download | **PARTIAL** | Works for create/list/grade/download; missing edit/archive/delete class, edit assignment, and return-to-student workflow. |
| **Due Date / Timezone** | UTC `due_at`, `Asia/Kolkata` display, `Clock`, late rules | **MISSING** | `Assignment.dueDate` is currently a `String` (`length=40`); no `due_at`, `publish_at`, `status`, or `allow_late_submissions`. |
| **Admin** | Counts, user list, role/enable management | **PARTIAL** | `AdminController` exists; missing self-demotion/last-admin guards, audit-event table, and pagination. |
| **ALEX AI** | Gemini chat backend (`AiController`, `AiChatService`) | **PARTIAL** | Uses `GEMINI_API_KEY` / `GEMINI_MODEL` (`gemini-2.5-flash`) on backend only (not exposed in Angular); missing conversation persistence, rate limiting, and material summarization. |
| **UI / UX** | Academic theme, light/dark tokens, WCAG AA | **PARTIAL** | Functional `DashboardShellComponent` and feature pages; needs unified design tokens, contrast audit, and polish. |

---

## 2. Broken APIs, Security Issues & DB Limitations

1. **`JwtService` Random Key Fallback** ([JwtService.java](file:///Users/miteshhyadav/Desktop/ALEX/alex-backend/src/main/java/alex_backend/security/JwtService.java#L24-L28))
   - If `app.jwt.secret` is empty, `JwtService` silently generates a new random key on every restart, invalidating all existing JWTs.
2. **`.env` Not Loaded by Spring Boot** ([application.properties](file:///Users/miteshhyadav/Desktop/ALEX/alex-backend/src/main/resources/application.properties#L25))
   - Spring Boot does not read `.env` automatically unless exported in the shell or configured via `spring.config.import`.
3. **`Assignment.dueDate` Stored as `String`** ([Assignment.java](file:///Users/miteshhyadav/Desktop/ALEX/alex-backend/src/main/java/alex_backend/entity/Assignment.java#L30-L31))
   - Cannot reliably compute overdue/late status in UTC or schedule future `publish_at` visibility.
4. **No Flyway/Liquibase Migrations** ([application.properties](file:///Users/miteshhyadav/Desktop/ALEX/alex-backend/src/main/resources/application.properties#L16))
   - Schema currently relies on `spring.jpa.hibernate.ddl-auto=update`.
5. **AI Chat Persistence & Rate Limiting** ([AiChatService.java](file:///Users/miteshhyadav/Desktop/ALEX/alex-backend/src/main/java/alex_backend/service/AiChatService.java#L38-L97))
   - Stateless single-turn/client-history only; no DB tables for conversations/messages and no per-user rate limit.

---

## 3. Per-Phase Implementation Plan

- **Phase 1 — Stabilize**: Verify live `:8080` login + DOCX upload/download/restart persistence; fail-fast if `JWT_SECRET` is missing.
  - Files: `JwtService.java`, `application.properties`, `GlobalExceptionHandler.java`.
- **Phase 2 — Due Date/Time & Data Model**: Add `due_at` (`Instant`), `publish_at`, `status` (`DRAFT`/`SCHEDULED`/`PUBLISHED`/`ARCHIVED`), `allow_late_submissions` to `Assignment`; inject `java.time.Clock`; convert `Asia/Kolkata` <-> UTC.
  - Files: `Assignment.java`, `TeacherWorkflowController.java`, `StudentController.java`, `assignments.component.ts`.
- **Phase 3 — Teacher Workspace**: Add class edit/archive/safe-delete, assignment edit, and submission statistics.
  - Files: `TeacherWorkflowController.java`, `ClassController.java`, `teacher-dashboard.component.ts`.
- **Phase 4 — Student Workspace**: Countdown/overdue badges, confirmation dialog before Submit, in-app notifications.
  - Files: `NotificationController.java`, `student-dashboard.component.ts`, `assignments.component.ts`.
- **Phase 5 — Admin Panel**: Soft-deactivate enforcement in `CustomUserDetailsService`, last-admin/self-demotion guards, audit-event table, pagination.
  - Files: `AdminController.java`, `CustomUserDetailsService.java`, `admin-dashboard.component.ts`.
- **Phase 6 — ALEX AI**: `AiService` interface, DB-backed conversations/messages, rate limiting, `503` when unconfigured/unavailable.
  - Files: `AiChatService.java`, `AiController.java`, `ai-workspace.component.ts`.
- **Phase 7 — Classroom Features**: Class stream, topics, deadline calendar, scoped global search.
- **Phase 8 — UI/UX Redesign**: CSS design tokens (`#171B24`, `#F4F0E7`, `#C5A46D`, `#648B86`, `#697586`), WCAG AA contrast verification, light/dark toggle.

---

## 4. Dependencies & Risks

- **Schema Migration**: Currently using `ddl-auto=update`. Before Phase 2 schema additions, back up `alex_db` with `mysqldump` or introduce Flyway.
- **Live Backend Restart**: Changes in `alex-backend` require restarting the running `:8080` process to take effect.
- **Secrets**: `JWT_SECRET` and `GEMINI_API_KEY` must be exported in the environment before starting `alex-backend`.
