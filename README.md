# TaskFlow

TaskFlow is a full-stack MERN project and task management application. Users can
organize work into projects, manage project tasks, and review live project and
task information on a responsive dashboard.

## Features

- Register and sign in with email and password.
- JWT-protected frontend routes and backend API endpoints.
- Password hashing and rate-limited registration and login endpoints.
- Create, view, update, and delete projects and tasks.
- Owner-scoped access to projects and their tasks.
- Project and task status management; task priority management.
- Dashboard metrics and recent work based on API data.
- Client-side search and status filtering for projects and tasks.
- Responsive dark-themed interface with loading, error, and empty states.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, React Router, Vite, Axios, Lucide |
| Backend | Node.js, Express 5 |
| Data | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, bcrypt |
| Backend tests | Node.js built-in test runner |
| Frontend lint | Oxlint |

## Architecture

The frontend is a Vite single-page application. `AppRouter` composes public
authentication pages and protected dashboard, project, and task pages. Feature
code is grouped by domain; shared UI, API access, and token storage have
separate directories.

The backend separates HTTP routes, request controllers, Mongoose models,
authentication/rate-limit middleware, and database configuration. `app.js`
composes the Express middleware and routes; `index.js` loads the server
environment, connects to MongoDB, and starts the listener.

```text
TaskFlow/
├── client/
│   ├── src/
│   │   ├── app/                 # Application router
│   │   ├── components/          # Shared UI components
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── projects/
│   │   │   └── tasks/
│   │   └── lib/                 # Axios client and token storage
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/                  # MongoDB connection
│   ├── controllers/             # Authentication, project, and task logic
│   ├── middleware/              # JWT authentication and auth rate limits
│   ├── models/                  # User, Project, and Task schemas
│   ├── routes/                  # API route declarations
│   ├── test/                    # Backend integration tests
│   ├── app.js
│   ├── index.js
│   └── package.json
└── README.md
```

## Prerequisites

- Node.js `20.19+` or `22.12+`, and npm.
- Docker Engine/Desktop for the local MongoDB container, or another accessible
  MongoDB instance.

## Local installation and setup

Run commands from the project root unless noted otherwise.

### 1. Start MongoDB with Docker

The repository does not include a Dockerfile or Compose file. This command runs
a local MongoDB 8 container with a named data volume. Replace both placeholders
with local-only values before running it:

```powershell
docker run --name taskflow-mongodb --detach --publish 27017:27017 `
  --volume taskflow-mongo-data:/data/db `
  --env "MONGO_INITDB_ROOT_USERNAME=<mongo-user>" `
  --env "MONGO_INITDB_ROOT_PASSWORD=<local-password>" `
  mongo:8
```

To start an existing stopped container, run `docker start taskflow-mongodb`.
The named volume keeps database files when the container is stopped or
recreated.

### 2. Configure and start the backend

```powershell
Set-Location server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and replace the example values. URL-encode the MongoDB
password in `MONGO_URI` if it contains URI-reserved characters.

```dotenv
MONGO_URI=mongodb://<mongo-user>:<url-encoded-password>@localhost:27017/taskflow?authSource=admin
JWT_SECRET=<generate-a-long-random-secret>
CLIENT_ORIGIN=http://localhost:5173
PORT=5000
```

`MONGO_URI` and `JWT_SECRET` are required. The server checks that
`JWT_SECRET` is present; configure a strong random value yourself. `PORT` is
optional and defaults to `5000`. `CLIENT_ORIGIN` is the allowed frontend
origin; multiple origins can be comma-separated. The local `.env` file is
ignored by Git and must not be committed.

Start the API:

```powershell
npm run dev
```

The API base URL is `http://localhost:5000/api` by default.

### 3. Configure and start the frontend

In another terminal, from the project root:

```powershell
Set-Location client
npm install
Copy-Item .env.example .env.local
```

The example configures `VITE_API_URL=http://localhost:5000/api`. The client
also falls back to this URL if `VITE_API_URL` is unset. Vite environment
variables are embedded at build time; do not put secrets in `VITE_*` variables.

Start the frontend:

```powershell
npm run dev
```

Open the local URL printed by Vite (by default, `http://localhost:5173`).

## Testing and quality checks

The backend integration tests require a reachable MongoDB instance and
`MONGO_URI` and `JWT_SECRET` in `server/.env`. They connect to uniquely named
test databases and drop those test databases during cleanup; do not point test
configuration at data that must be retained.

```powershell
Set-Location server
npm test
```

Build and lint the frontend:

```powershell
Set-Location client
npm run build
npm run lint
```

At the latest reported validation, the backend suite passed **29 tests**; the
frontend production build and lint also passed. The frontend package does not
define a separate test script.

## API

All request bodies are JSON. Protected endpoints require
`Authorization: Bearer <token>`. Successful resource responses use the
`{ "project": ... }`, `{ "projects": [...] }`, `{ "task": ... }`, or
`{ "tasks": [...] }` shape shown below. User responses contain a `user` object;
registration and login also return a `token`.

### Authentication

| Method | Path | Authentication | Request fields | Success and common errors |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public; rate limited | `name`, `email`, `password` | `201` `{ user, token }`; `400` invalid input; `409` duplicate email; `429` rate limit |
| `POST` | `/api/auth/login` | Public; rate limited | `email`, `password` | `200` `{ user, token }`; `400` missing input; `401` invalid credentials; `429` rate limit |
| `GET` | `/api/auth/me` | Bearer token | None | `200` `{ user }`; `401` missing, invalid, expired token, or unavailable account |

Registration requires non-empty name, valid email, and a password of at least
8 characters. Email is normalized to lowercase. Login returns the same
`401` response for an unknown email and an incorrect password.

### Projects

All project endpoints require a Bearer token.

| Method | Path | Request fields | Success and common errors |
| --- | --- | --- | --- |
| `POST` | `/api/projects` | Required `name`; optional `description`, `status`, `startDate`, `dueDate` | `201` `{ project }`; `400` invalid input |
| `GET` | `/api/projects` | None | `200` `{ projects }`, scoped to the signed-in owner |
| `GET` | `/api/projects/:id` | None | `200` `{ project }`; `400` invalid ID; `404` not found or not owned |
| `PUT` | `/api/projects/:id` | One or more of `name`, `description`, `status`, `startDate`, `dueDate` | `200` `{ project }`; `400` invalid input/ID; `404` not found or not owned |
| `DELETE` | `/api/projects/:id` | None | `204` empty response; `400` invalid ID; `404` not found or not owned |

Project names are limited to 120 characters and descriptions to 2,000
characters. `status` is one of `planned`, `in-progress`, `on-hold`, or
`completed`. Dates may be an ISO date or ISO datetime, or `null`. A start date
cannot be later than the due date. The API assigns project ownership from the
authenticated user; clients cannot set `owner`. If omitted, `description`
defaults to an empty string, `status` to `planned`, and both dates to `null`.

### Tasks

Tasks are created and listed under a project. Direct task operations also
require a Bearer token.

| Method | Path | Request fields | Success and common errors |
| --- | --- | --- | --- |
| `POST` | `/api/projects/:projectId/tasks` | Required `title`; optional `description`, `status`, `priority`, `dueDate` | `201` `{ task }`; `400` invalid input/ID; `404` project not found or not owned |
| `GET` | `/api/projects/:projectId/tasks` | None | `200` `{ tasks }`; `400` invalid ID; `404` project not found or not owned |
| `GET` | `/api/tasks/:id` | None | `200` `{ task }`; `400` invalid ID; `404` task not found or not owned |
| `PUT` | `/api/tasks/:id` | One or more of `title`, `description`, `status`, `priority`, `dueDate` | `200` `{ task }`; `400` invalid input/ID; `404` task not found or not owned |
| `DELETE` | `/api/tasks/:id` | None | `204` empty response; `400` invalid ID; `404` task not found or not owned |

Task titles are limited to 200 characters and descriptions to 2,000
characters. `status` is one of `todo`, `in-progress`, or `completed`;
`priority` is one of `low`, `medium`, or `high`. `dueDate` accepts an ISO date
or ISO datetime, or `null`. The API assigns the task's project and owner from
the route and authenticated user; clients cannot set these fields. If omitted,
`description` defaults to an empty string, `status` to `todo`, `priority` to
`medium`, and `dueDate` to `null`.

For both resource types, validation errors return `400`; resource lookups use
`404` for missing or non-owned records; unexpected API errors return a
generic `500` message. Successful deletes return `204` with no response body.
The JSON request body limit is 10 KB.

## Code0 usage and AI-assisted review

GitHub Copilot Chat was used primarily during development. The Code0 VS Code extension was subsequently used with GitHub Copilot selected as its AI provider to review the completed TaskFlow project.

The following review activities were performed using Code0:

1. **Architecture analysis:** Reviewed the frontend structure, authentication flow, backend organization, API routes, and data models.
2. **Backend security review:** Examined authentication, JWT handling, password security, request validation, and project/task ownership checks.
3. **API validation and test coverage review:** Reviewed existing backend integration tests, validation scenarios, and missing test cases.
4. **Frontend quality review:** Examined authentication state handling, API error handling, routing, accessibility, and responsive UI behavior.
5. **Final testing and verification review:** Reviewed existing test scripts, build and lint configuration, documented test results, untested workflows, and a prioritized manual testing checklist.

Code0 findings were treated as review recommendations, not automatically accepted as confirmed bugs. Suggested issues requiring runtime verification were identified separately. No claim is made that every recommendation was implemented or that additional tests were executed as part of these reviews.

## Authentication and ownership

- Passwords are hashed with bcrypt before storage. Password fields are excluded
  from normal model queries and user JSON responses; API user responses never
  contain the password hash.
- The API signs JWTs that expire after one hour. Protected API requests send
  the token in the `Authorization` header. The browser stores it in
  `sessionStorage`.
- Login and registration each allow 10 requests per client IP per 15-minute
  window and return `429` when exceeded.
- Project queries are scoped to the authenticated owner. Tasks are scoped by
  both task owner and parent project; task creation derives both associations
  on the server.
- CORS allows the configured `CLIENT_ORIGIN` values. CORS is not a substitute
  for API authentication or ownership checks.

## Known limitations

- Deleting a project deletes its owner-scoped tasks first, then deletes the
  project. These are separate database operations, not an atomic transaction.
  If project deletion fails after task deletion, the project may remain with
  its tasks already removed.
- The default authentication rate-limit store is in-process memory. In a
  multi-instance deployment, configure a shared `express-rate-limit` store so
  limits are consistent across instances.
- Search and status filtering are implemented in the frontend; the API does
  not provide search, filtering, or pagination parameters.
- No Dockerfile, Compose configuration, or deployment pipeline is included.

## Deployment notes

- Provide `MONGO_URI`, a strong `JWT_SECRET`, `CLIENT_ORIGIN`, and (if needed)
  `PORT` through the deployment platform's secret/configuration mechanism.
  Never deploy the local `.env` file.
- Set `CLIENT_ORIGIN` to the exact production frontend origin(s). Set
  `VITE_API_URL` to the deployed API base URL before building the frontend.
- Deploy the contents of `client/dist` to a static host. Because the client
  uses browser routes, configure the host to serve `index.html` for
  application routes such as `/projects/:projectId` and `/tasks/:taskId`.
- Terminate HTTPS at the hosting platform or trusted reverse proxy. If the
  backend is behind a proxy, set `TRUST_PROXY_HOPS` to the positive number of
  trusted proxy hops; leave it unset for direct/local connections.
- Use a shared rate-limit store when running multiple backend instances.

## Screenshots
The following screenshots show selected application screens captured during manual testing.
Screenshots will be added after capture. The placeholders below intentionally
do not refer to image files yet.

- **Login and registration:**
-  <img width="1851" height="1122" alt="image" src="https://github.com/user-attachments/assets/a5058181-9ae0-4ccd-92d0-5aa32abde7f2" />

- **Dashboard:** 
- <img width="1907" height="1147" alt="image" src="https://github.com/user-attachments/assets/11eacc1e-8e47-4e44-b52f-f2a010427f3d" />

- **Projects and project tasks:** 
- <img width="1912" height="1142" alt="image" src="https://github.com/user-attachments/assets/9e8234cb-1d5f-43e7-91b7-97a9a337abfa" />

- **Responsive/mobile layout:** 
- <img width="497" height="983" alt="image" src="https://github.com/user-attachments/assets/e80674a8-65ff-4a63-9236-4a185ac351dc" />

- 
