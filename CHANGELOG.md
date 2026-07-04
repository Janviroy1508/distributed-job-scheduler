# Changelog

All notable changes to the Distributed Job Scheduler project are documented in this file.

---

## [1.0.0] - 2026-07-04

### Added
- **Phase 1: Project Foundation**: Setup folders, initialized backend (Express/TypeScript/Prisma) and frontend (React/Vite/TailwindCSS v4), configured Docker Compose, environment templates, and formatting tools.
- **Phase 2A: Database Schema**: Designed normalized multi-tenant PostgreSQL schema supporting users, organizations, projects, queues, jobs, heartbeats, logs, and a dead letter queue using UUID keys. Created initial migrations.
- **Phase 2B: Authentication**: Implemented user signup, login, password hashing (bcryptjs), JWT token authentication, and validation middlewares. Verified with 8 unit tests.
- **Phase 3: Organizations and Projects**: Implemented CRUD operations, multi-tenant ownership validations, and scoping tests for organizations and projects.
- **Phase 4: Queue Management**: Added queue CRUD, configs (priority, concurrency limits), pause/resume states, statistics queries, default retry policy seeding, and 7 unit tests.
- **Phase 5: Job Management**: Support for immediate, delayed, scheduled, batch, and recurring cron jobs. Created input validators, mock job seed generators, and 7 unit tests.
- **Phase 6: Distributed Worker Service**: Built the distributed worker node registry with active polling, OS diagnostic heartbeats, and graceful shutdowns. Built the Reaper daemon to recover orphaned tasks, and the Cron spawner. Added 5 integration tests.
- **Phase 7: React Dashboard**: Built the administrative dashboard client containing 10 pages, cards stats, Recharts timelines, modal triggers, DLQ manual replays, and Vitest unit tests.
