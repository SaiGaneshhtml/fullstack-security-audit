# Front Desk: a full-stack security audit log

Every sign-in to an app is a knock on the door. This project writes each one down and shows who got in, who was turned away, and who is guessing passwords.

<a href="https://fullstack-security-audit-sg.netlify.app/"><img src="docs/open-demo.svg" alt="Open live demo" height="52"></a>

**Live demo: [fullstack-security-audit-sg.netlify.app](https://fullstack-security-audit-sg.netlify.app/)** (sample data, no sign-up)

![A visitor walks to the gate, with today's numbers beside it](docs/screenshots/dashboard.png)

| Someone guessing passwords is turned away | The logbook and charts |
|---|---|
| ![Start page with the gate](docs/screenshots/door.png) | ![Charts of the last 24 hours](docs/screenshots/charts.png) |

After 6 in the evening the page changes to night colours by itself.

![The dashboard at night](docs/screenshots/night.png)

## What it does

- **Writes everything down.** Sign-ins, wrong passwords, sign-outs, new accounts and user changes are saved with time, address and device.
- **Spots password guessing.** Five wrong tries from one address within ten minutes raise a warning.
- **Shows it so anyone can read it.** A gate that opens or stays shut, charts of the last 24 hours, and a logbook written in sentences.
- **Protects the log.** People sign in with JWT, and only an admin can read it. A normal account is told why.

## Try it

**In the browser:** open the [live demo](https://fullstack-security-audit-sg.netlify.app/) and press *View demo*. The sample data is made in your browser and nothing is sent.

**The full project with Docker:**

```bash
git clone https://github.com/SaiGaneshhtml/fullstack-security-audit.git
cd fullstack-security-audit
cp .env.example .env          # set JWT_SECRET, and ADMIN_PASSWORD if you want to choose it
docker compose up --build
```

Open **http://localhost:4200** and sign in as `admin@example.com`. If you left `ADMIN_PASSWORD` empty, a random one is made for you: find it with `docker compose logs node-app`.

**Without Docker** you need Node.js 20, Yarn and a MongoDB on port 27017:

```bash
cp .env.example .env && yarn install && yarn dev     # API on http://localhost:3000
cd frontend && yarn install && yarn start            # website on http://localhost:4200
```

## How it is built

```mermaid
flowchart LR
  B[Browser<br/>Angular 18] -->|JWT| A[Express API]
  A -->|allowed or stopped| L[(MongoDB<br/>audit log, users, tokens)]
  A -->|admin only| B
  B -.->|View demo| D[Sample data<br/>made in the browser]
```

| Part | Made with |
|---|---|
| Website | Angular 18 (standalone components, signals), TypeScript, RxJS. The charts and the gate are plain SVG and CSS, with no chart library |
| API | Node.js, Express, Passport JWT, Joi, Helmet, bcrypt |
| Data | MongoDB with Mongoose |
| Running it | Docker Compose, nginx, GitHub Actions |

Good places to start reading:

| File | What is in it |
|---|---|
| [`src/controllers/auth.controller.js`](src/controllers/auth.controller.js) | Where each sign-in is written to the log |
| [`frontend/src/app/core/events.ts`](frontend/src/app/core/events.ts) | Turns raw events into sentences, chart numbers and warnings |
| [`frontend/src/app/core/demo.ts`](frontend/src/app/core/demo.ts) | The sample data, with the same answers as the real API |
| [`frontend/src/app/ui/gate.ts`](frontend/src/app/ui/gate.ts) | The front door |

## API

Base address: `http://localhost:3000/v1`

| Request | What it does | Who |
|---|---|---|
| `POST /auth/register`, `/auth/login` | Open an account, sign in | anyone |
| `POST /auth/logout`, `/auth/refresh-tokens` | Sign out, get a new token | anyone with a refresh token |
| `GET /audit-logs` | Read the log | admin |
| `GET`, `POST /users`, `GET`, `PATCH`, `DELETE /users/:id` | Manage users | admin, or your own account |

`GET /audit-logs` accepts `action`, `status` (`SUCCESS` or `FAILED`), `user`, `sortBy` (for example `createdAt:desc`), `limit` and `page`.

## Tests

```bash
cd frontend && yarn test:ci    # 75 website tests
yarn test                      # API tests, needs MongoDB
```

GitHub Actions runs the website tests and build on every push. Start the API tests from the Actions tab with *Run workflow*.

## Put your own copy online

The website works alone as a demo on any static host. To connect a real server, set `window.__AUDIT_API__` to its address (for example `https://api.example.com/v1`) in `frontend/src/index.html`.

## Credits

Built by [Sai Ganesh Dinavahi](https://saiganesh-dinavahi.netlify.app). The API started from [node-express-boilerplate](https://github.com/hagopj13/node-express-boilerplate) by Hagop Jamkojian, extended with the audit log. Font: [Familjen Grotesk](https://github.com/Familjen-Sthlm/Familjen-Grotesk), SIL Open Font License. MIT licence.
