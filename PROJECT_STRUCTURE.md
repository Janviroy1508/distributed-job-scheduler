# Project Structure

This document outlines the organization and layout of the Distributed Job Scheduler codebase.

```
RA2311003011332_DistributedScheduler/
├── backend/                  # Express REST API & Distributed Worker Service
│   ├── prisma/               # Prisma schema & migration configuration
│   │   └── schema.prisma     # Relational database schema definition
│   ├── src/                  # Backend TypeScript source code
│   │   ├── routes/           # API routes (Auth, Jobs, Queues, Workers, etc.)
│   │   ├── services/         # Business logic layer
│   │   ├── utils/            # Core helper utilities
│   │   ├── worker.ts         # Worker polling, claiming, & execution engine
│   │   └── server.ts         # Express server entry point
│   ├── .env.example          # Template environment config for backend
│   ├── tsconfig.json         # TypeScript configuration for Node.js
│   └── package.json          # Backend npm dependencies and scripts
│
├── frontend/                 # Vite React Dashboard App
│   ├── public/               # Public assets
│   ├── src/                  # React components & UI source code
│   │   ├── components/       # Shared UI components
│   │   ├── context/          # Auth and system contexts
│   │   ├── hooks/            # Custom React hooks (polling, websockets)
│   │   ├── pages/            # Dashboard main pages (Jobs, Queues, Workers, etc.)
│   │   ├── App.tsx           # Main React component
│   │   ├── index.css         # Styling setup using TailwindCSS v4
│   │   └── main.tsx          # Frontend React entry point
│   ├── package.json          # Frontend npm dependencies and scripts
│   └── vite.config.ts        # Vite build and proxy settings
│
├── docs/                     # API and architecture documentation
├── diagrams/                 # Design, ER, and layout diagram sources
├── tests/                    # Integration and stress testing scripts
├── docker-compose.yml        # Orchestration for PostgreSQL and Redis
├── .gitignore                # Global git ignored files list
└── README.md                 # Main project instructions and execution details
```

## Folder Descriptions

- **`backend/`**: Serves the REST API for queue management and enqueuing jobs. Also runs the `worker.ts` process, which acts as the execution agent polling the database, atomically claiming tasks, and sending heartbeats.
- **`frontend/`**: The modern dashboard UI built with React, Vite, TailwindCSS v4, and Recharts to visualize job execution, system throughput, worker counts, and configure queues.
- **`docs/`**: Holds markdown sheets describing the REST APIs, design patterns, and distributed locking/state trade-offs.
- **`diagrams/`**: Contains raw SVG/Mermaid drawings mapping the job lifecycle state machine and worker polling loops.
- **`tests/`**: Includes automated validation scripts to verify database claiming concurrency and retry backoff.
