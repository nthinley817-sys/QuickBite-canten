# QuickBite backend

Java (Spring Boot 3, Java 25) + PostgreSQL REST API for the QuickBite React
frontend. It's a separate app from `../` (the Vite frontend) — run both at
once during development.

## Endpoints

| Method | Path                       | Matches `src/services/api.js`     |
|--------|----------------------------|------------------------------------|
| GET    | `/api/menu`                | `Api.getMenu()`                    |
| PUT    | `/api/menu/{id}`           | `Api.updateMenuItem(item)`         |
| GET    | `/api/orders`               | `Api.getOrders()`                  |
| POST   | `/api/orders`               | `Api.createOrder(order)`           |
| PATCH  | `/api/orders/{id}/status`   | `Api.updateOrderStatus(id, status)`|
| GET    | `/api/canteens`             | (not called yet — see note below) |
| POST   | `/api/staff/login`          | (not called yet — see note below) |

The frontend's UI pages weren't touched. `getMenu`/`getOrders` are already
wired in `App.jsx`, so those two now come from MySQL as soon as this
backend is running. `createOrder`, `updateOrderStatus`, `updateMenuItem`,
canteens and staff login exist and work here, but `App.jsx` currently
manages orders/menu-edits/login purely in local React state without
calling them — ask to have those wired in too if you want orders/menu
edits/staff login to actually persist.

## Run with Docker

```bash
docker compose up --build -d
```

Compose starts PostgreSQL and the API, waiting for the database health check
before starting the backend. The API is available at
`http://localhost:8080/api/...` — for example, open
`http://localhost:8080/api/menu` or run this in PowerShell:

```powershell
curl.exe http://localhost:8080/api/menu
```

To follow backend startup logs:

```bash
docker compose logs -f backend
```

Stop the services with `docker compose down`. The database data remains in a
named volume, so it survives restarts. `docker compose down -v` also deletes
that volume and its data.

The Compose database credentials are for local development only. The backend
creates its tables and seeds empty tables with the demo menu, orders,
canteens, and `staff` / `staff123` demo login.

## Run without Docker

Install Java 25 and Maven, then start a PostgreSQL server with a `quickbite`
database. Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` to match that
database and run:

```bash
cd backend
mvn spring-boot:run
```

`src/main/resources/application.properties` contains the default local
connection settings.

## Connect the frontend

`src/services/api.js` calls `http://localhost:8080/api` by default. To use a
different backend URL, set `VITE_API_BASE_URL` in a `.env` file at the
frontend project root (see `.env.example`).

## Notes

- CORS allows any `localhost` origin (`config/CorsConfig.java`) so the
  Vite dev server can call it regardless of which port it's on.
- `spring.jpa.hibernate.ddl-auto=update` auto-manages the schema — fine for
  this prototype; swap in Flyway/Liquibase before this holds real data.
