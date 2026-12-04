# PulseOps

PulseOps is a B2B SaaS **Operations & Billing Hub** for managing customer orders, invoicing, workflow tasks, team roles, and workspace settings.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons
- **Backend:** Node.js, Express 5, TypeScript (`tsx`), local JSON data store
- **Localization:** Built-in English (`EN`) and Polish (`PL`) interface switching

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server (API on `http://localhost:4000` and web app on `http://localhost:5173`):

```bash
npm run dev
```

Build and run in production mode:

```bash
npm run build
npm start
```

Reset the local database to its initial sample dataset:

```bash
npm run seed
```

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@pulseops.io` | `Admin123!` |
| Manager | `manager@pulseops.io` | `Manager123!` |
| Viewer | `viewer@pulseops.io` | `Viewer123!` |
