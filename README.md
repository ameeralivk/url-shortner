# URL Shortener

A full-stack, authenticated URL shortener. Users register, sign in, and manage their own
shortened links from a dashboard; anyone can follow a short link without an account.

```
Boarding_week2/
├── url-shortener-backend/   NestJS + MongoDB API
└── frontend/                React + TypeScript dashboard
```

## Table of contents

- [Overview](#overview)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [Installation](#installation)
- [Environment configuration](#environment-configuration)
- [Running the backend](#running-the-backend)
- [Running the frontend](#running-the-frontend)
- [API documentation](#api-documentation)
- [Authentication flow](#authentication-flow)
- [Database structure](#database-structure)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [AI assistance transparency](#ai-assistance-transparency)

## Overview

- Register and log in with an email/password.
- Shorten any `http(s)` URL into a short code.
- View your own links in a paginated, newest-first dashboard, with click counts.
- Copy a short link, or delete one you own.
- Anyone (signed in or not) can open a short link and get redirected (HTTP 302).
- Logging out invalidates every access token already issued to that user, not just the
  one in the current browser — see [Authentication flow](#authentication-flow).

## Technologies used

**Backend** — Node.js, NestJS, TypeScript, MongoDB, Mongoose, `@nestjs/jwt`, bcrypt,
class-validator / class-transformer, `@nestjs/throttler`, `@nestjs/config`, Vitest, oxlint.

**Frontend** — React 19, TypeScript, Vite, React Router, Tailwind CSS v4, Axios,
React Hook Form, Zod.

> This backend runs on a newer NestJS release than most public tutorials describe
> (ESM-only modules, `@nestjs/mongoose`/`@nestjs/config`/`@nestjs/throttler` as the
> first-party integrations, Vitest instead of Jest, and oxlint instead of ESLint). The
> code in `url-shortener-backend/AGENTS.md` documents the project's own conventions.

## Architecture

The backend follows a strict layering: **Controller → Service → Repository → Model**.

- **Controllers** (`*.controller.ts`) only translate HTTP ↔ method calls. No business logic.
- **Services** (`*.service.ts`) hold all business rules (password hashing, token issuing,
  ownership checks, short-code collision retries, etc.) and are injected by interface,
  through a `Symbol` token (e.g. `USERS_SERVICE`, `URLS_REPOSITORY`), not by concrete class.
- **Repositories** (`*.repository.ts`) are the only layer that touches Mongoose models.
- **Models** (`schemas/*.schema.ts`) define the Mongoose schemas.

A deliberate deviation from the newer Nest ecosystem: the project ships first-party
`@nestjs/authentication` / `@nestjs/authorization` packages, but they're built around
sessions, refresh-token stores, and MFA — more than this app needs, and their exact JWT
claim shape isn't documented. Instead, authentication uses the lighter `@nestjs/jwt`
plus a small hand-written `JwtAuthGuard`, `@Public()` decorator and `@CurrentUser()`
decorator — giving full, testable control over the response shapes and the
`tokenVersion`-based logout semantics this app requires.

```
url-shortener-backend/src/
├── main.ts                 bootstrap: CORS, cookies, global pipes/filters/interceptors
├── app.module.ts
├── config/                 env loading + class-validator env validation
├── common/                 cross-cutting: decorators, filters, interceptors, interfaces
├── database/                MongooseModule root connection
├── auth/                   register/login/logout/me, JWT guard, DTOs
├── users/                  user schema, repository, service (hashing, uniqueness)
└── urls/                   url schema, repository, service (short codes, ownership, redirect)
```

```
frontend/src/
├── components/             Button, FormInput, UrlTable, Pagination, ConfirmDialog, Toast...
├── pages/                  LoginPage, RegisterPage, DashboardPage, NotFoundPage
├── layouts/                AuthLayout, DashboardLayout
├── services/                api.ts (Axios instance), auth.service.ts, url.service.ts
├── hooks/                  useAuth, useToast
├── context/                AuthContext (session), ToastContext (notifications)
├── types/                  API/auth/url TypeScript types
├── utils/                  zod validation schemas, date formatting
└── routes/                 ProtectedRoute, PublicRoute
```

## Installation

Requires Node.js 22+ and a running MongoDB instance (local install or Docker).

```bash
# Backend
cd url-shortener-backend
npm install

# Frontend
cd ../frontend
npm install
```

## Environment configuration

Copy each `.env.example` to `.env` and fill in real values. Never commit a `.env` file.

**`url-shortener-backend/.env`**

```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/url_shortener
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=15m
FRONTEND_URL=http://localhost:5173
```

> On Windows, prefer `127.0.0.1` over `localhost` in `MONGODB_URI`. Node resolves
> `localhost` to the IPv6 loopback (`::1`) first, and if MongoDB is only listening on
> IPv4 the connection silently retries for the full 30-second server-selection timeout
> before failing.

**`frontend/.env`**

```env
VITE_API_URL=http://localhost:3000/api
```

## Running the backend

```bash
cd url-shortener-backend
npm run start:dev      # watch mode, http://localhost:3000/api
npm run build           # production build to dist/
npm run start:prod      # run the compiled build
```

## Running the frontend

```bash
cd frontend
npm run dev             # http://localhost:5173
npm run build            # production build to dist/
```

With both running, open `http://localhost:5173`, register an account, and use the
dashboard.

## API documentation

Base path: `/api`. All responses share one envelope:

```json
// success
{ "success": true, "message": "...", "data": { } }
// error
{ "success": false, "message": "...", "statusCode": 400 }
```

Authentication is via an httpOnly cookie (`access_token`), set automatically on
register/login and cleared on logout. The same token is also returned in the JSON body
for non-browser clients; the frontend itself never stores it in `localStorage`. Either a
valid cookie or an `Authorization: Bearer <token>` header will authenticate a request.

| Method | Path                         | Auth      | Description                                   |
|--------|------------------------------|-----------|------------------------------------------------|
| POST   | `/auth/register`            | Public    | Create an account, sets the session cookie     |
| POST   | `/auth/login`                | Public    | Sign in, sets the session cookie               |
| POST   | `/auth/logout`               | Required  | Invalidate **all** tokens for this user        |
| GET    | `/auth/me`                   | Required  | Current user's profile                         |
| POST   | `/urls`                      | Required  | Shorten a URL                                   |
| GET    | `/urls?page=&limit=`         | Required  | Paginated list of your own URLs, newest first  |
| GET    | `/urls/:id`                  | Required  | Get one of your own URLs by id                  |
| DELETE | `/urls/:id`                  | Required  | Delete one of your own URLs                     |
| GET    | `/urls/redirect/:shortCode`  | Public    | 302 redirect to the original URL                |

Register/login are additionally rate-limited (5 requests/minute per IP); every other
route shares a general 100 requests/minute limit.

## Authentication flow

1. **Register / Login** — the password is checked with bcrypt; on success the server
   signs a JWT whose payload is `{ sub: userId, tokenVersion }` and sets it as an
   httpOnly, `SameSite=Lax` cookie (`secure` in production).
2. **Protected requests** — a global `JwtAuthGuard` runs on every route unless it (or
   its controller) carries `@Public()`. It verifies the JWT, loads the user, and — this
   is the important part — **rejects the request if the token's `tokenVersion` doesn't
   match the value currently stored on the user**.
3. **Logout** — rather than just telling the browser to forget a cookie, the server
   increments that user's `tokenVersion` in MongoDB. Every token issued before that
   moment — including ones captured elsewhere, or sent as a raw `Authorization` header
   instead of through the cookie — stops authenticating immediately, even though the
   JWT itself hasn't expired yet. This was verified against a real server: the same
   bearer token that worked before logout gets `401 Invalid or expired token`
   immediately after.

## Database structure

**`users`**

| Field         | Type     | Notes                                   |
|---------------|----------|------------------------------------------|
| `name`        | String   |                                          |
| `email`       | String   | unique, lowercased                       |
| `password`    | String   | bcrypt hash; `select: false` by default  |
| `tokenVersion`| Number   | default `0`; bumped on logout            |
| `createdAt` / `updatedAt` | Date | automatic timestamps        |

**`urls`**

| Field         | Type       | Notes                                  |
|---------------|------------|-------------------------------------------|
| `originalUrl` | String     |                                          |
| `shortCode`   | String     | unique index; collisions retried on insert |
| `userId`      | ObjectId   | ref `User`; compound-indexed with `createdAt` |
| `clicks`      | Number     | default `0`; incremented on redirect     |
| `createdAt` / `updatedAt` | Date | automatic timestamps            |

## Testing

No live MongoDB server is assumed by the test suite — business logic is covered at the
service/guard layer with mocked repositories (Vitest's `vi.fn()`), per the scenarios
from the spec: registration, duplicate email, password hashing, login, invalid
credentials, JWT guard behavior, logout/token invalidation, URL creation, per-user
isolation, unauthorized access, deleting another user's URL, invalid-URL validation,
short-code collision retries, and redirect behavior.

```bash
cd url-shortener-backend
npm test          # unit tests (35 passing)
npm run test:cov   # with coverage
npm run lint        # oxlint, type-aware
npm run build        # tsc via nest build
```

```bash
cd frontend
npm run build       # tsc -b && vite build
npm run lint          # oxlint
```

The full flow was also exercised against a real, locally running MongoDB instance and
the compiled backend with `curl`, confirming: registration, duplicate-email rejection,
login, wrong-password rejection, `/me`, URL creation, invalid-URL rejection, listing,
redirect (302) and unknown-code (404), cross-user access denied on get/delete (404),
invalid-ObjectId handling (404), rate limiting (429 after the configured threshold),
logout, and — specifically — that a captured bearer token stops working right after
logout due to the `tokenVersion` check, not merely because the cookie was cleared.

> On Windows, run these npm scripts from PowerShell rather than Git Bash. Git Bash's
> `/d/...`-style paths report a lowercase drive letter, while Vite/Vitest internally
> resolve to the filesystem's real (uppercase) casing — the mismatch causes two
> different module instances of the test runner to load, which breaks `vitest`'s
> global state (`describe`/`it`). PowerShell preserves the casing consistently.

## Screenshots

_Add screenshots of the register page, login page, and dashboard here before sharing._

## AI assistance transparency

This project was built with AI assistance from Claude (Anthropic), via Claude Code,
working interactively with the developer across the ten phases described in the
project brief. Concretely, AI assistance helped with:

- **Understanding this NestJS version's architecture** — this project runs on a newer,
  ESM-only NestJS release whose first-party packages (`@nestjs/mongoose`,
  `@nestjs/config`, `@nestjs/authentication`, `@nestjs/authorization`,
  `@nestjs/throttler`) and tooling (Vitest, oxlint) differ from older, more commonly
  documented versions. The assistant fetched and read the live documentation for each
  package before writing code against it, rather than relying on older training data.
- **Designing the API endpoints and response envelope** — translating the brief's
  requirements into the controller/service/repository layering, DTOs, and the
  consistent `{ success, message, data }` / `{ success, message, statusCode }` shape.
- **Identifying edge cases** — e.g. that `@nestjs/authentication`'s refresh-token store
  requirement and undocumented claim shape made it a poor fit for the exact
  `tokenVersion` invalidation semantics required; that Mongoose's `select: false` keeps
  password hashes out of default queries; that deleting with a JSON response body rules
  out `204 No Content`; and the Windows-specific `localhost` → IPv6 connection delay and
  the Git Bash drive-letter casing issue that broke the test runner, both diagnosed by
  isolating the failure in a scratch project before confirming the cause.
- **Debugging and test development** — writing the unit test suites (mocked
  repositories/services, covering every scenario listed in the brief) and iterating on
  oxlint/TypeScript errors (e.g. `isolatedModules` + `emitDecoratorMetadata` requiring
  `import type` for interfaces used only as constructor-parameter types) until both
  projects built and linted cleanly.

**What was actually verified, and how**: the backend was built, linted, and unit-tested
(35/35 passing) by the assistant. It was also run against a real, locally installed
MongoDB instance and exercised end-to-end with `curl` for every endpoint and edge case
listed under [Testing](#testing) above, including a direct verification that logout
invalidates a previously-issued bearer token via the `tokenVersion` mechanism, not just
by clearing the cookie. The frontend was built and linted successfully by the assistant,
and its code was reviewed for contract alignment with the verified backend responses,
but it was **not** visually exercised in a browser or clicked through manually — no
browser automation tool was available in the assistant's environment for this session.
Manually clicking through the registration → login → shorten → copy → delete → logout
flow in a real browser, and adding the screenshots above, is the one remaining step
before calling the frontend fully verified.
