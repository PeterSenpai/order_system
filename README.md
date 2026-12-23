# Order System API (bonus features)

REST API to place, take and list orders. Node.js (Express) + MySQL + Redis, running in Docker.

This branch builds on `main` and adds three things:

1. **Safe retries.** Sending the same order twice creates it once.
2. **Taking orders at scale.** Redis turns the losing requests away before they reach MySQL.
3. **A demo web page** that shows what every API call does in MySQL and Redis.

## Demo video

[![Demo video](https://img.youtube.com/vi/Dj-axdUxVoc/maxresdefault.jpg)](https://youtu.be/Dj-axdUxVoc)

https://youtu.be/Dj-axdUxVoc

The bonus features start at [4:42](https://youtu.be/Dj-axdUxVoc?t=282).

## Run

```bash
./start.sh
```

This starts the API, MySQL and Redis. The API is at `http://localhost:8080`.

Stop it with:

```bash
docker compose down
```

### Demo web page

Start the API in demo mode:

```bash
DEMO_MODE=true ./start.sh
```

Then start the page (needs Node.js):

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173`.

Demo mode is only for this page. It lets the page ask for a slow answer (3 s, so
there is time to click twice) and makes the API report which MySQL statements
and Redis commands each call ran. It is off by default.

## Google Maps API key

Optional. Without a key every order gets a fake distance of 1000 m.

For real driving distances, add a key that has the Routes API enabled to `.env`
(created on the first run) and run `./start.sh` again:

```
GOOGLE_MAPS_API_KEY=your_key_here
```

## What this branch adds

### 1. Safe retries

**Problem.** A client that gets no answer in time sends `POST /orders` again. So
does a double click. On `main` each of those creates another order.

**Solution.** The client sends an `Idempotency-Key` header, one new key per order
it wants to place (a UUID works):

```
POST /orders
Idempotency-Key: 4b1f6c0e-8a3d-4c57-9d2e-1f0a7b6c5d43
{ "origin": ["22.3193", "114.1694"], "destination": ["22.2783", "114.1747"] }
```

- First request with a key: the order is created as usual.
- Same key again: the same order comes back, with the response header
  `Idempotent-Replayed: true`. No new order, no call to Google.
- Same key twice at the same moment: a unique index in MySQL lets one request
  save. The other one returns the saved order.

The header is optional. Without it the API works as on `main`.

Kept simple: only the key is compared, not the body, and keys do not expire.

### 2. Taking orders at scale

**Problem.** On `main`, MySQL decides who gets an order with one atomic
`UPDATE ... WHERE status = 'UNASSIGNED'`. That is correct, but when 1000 drivers
go for the same order, all 1000 requests hit the database and 999 of them only
to hear "already taken".

**Solution.** Redis stands in front of MySQL:

1. Every take request first runs `SET order:<id>:taken ... NX` in Redis. `NX`
   means "only if the key is not there yet". Redis runs commands one at a time,
   so exactly one request gets `OK`.
2. That one request goes on to MySQL and runs the same `UPDATE` as on `main`.
3. All the others get `409` straight away and never touch MySQL.

MySQL still has the last word. When Redis is down, slow or has lost its data,
requests go to MySQL as on `main`: slower, but never wrong.

On the demo page, "Test concurrent takes" sends 50 take requests at once: 1
reaches MySQL, 49 are answered by Redis.

### 3. Demo web page

A small React page in `web/`. It can:

- place, list and take orders
- **Test duplicate requests**: the button stays clickable while the API is
  answering, and every click sends the same key
- **Test concurrent takes**: one click sends 50 take requests at once
- show, for every call, the API response and the MySQL statements and Redis
  commands behind it

### Smaller changes

- **Migrations.** The `.sql` files in `db/migrations` run in order when the API
  starts. A `schema_migrations` table remembers which ones ran. On `main` the
  schema is only created together with a new database, so it could not add a
  column to an existing one.
- **Newest first.** `GET /orders` takes an optional `sort=newest`, which also
  returns `createdAt` for each order.
- **CORS.** The API accepts calls from the demo page at `http://localhost:5173`.

## API

Place an order (`Idempotency-Key` is optional):

```
POST /orders
Idempotency-Key: 4b1f6c0e-8a3d-4c57-9d2e-1f0a7b6c5d43
{ "origin": ["22.3193", "114.1694"], "destination": ["22.2783", "114.1747"] }

200 { "id": 1, "distance": 7134, "status": "UNASSIGNED" }
```

Take an order:

```
PATCH /orders/1
{ "status": "TAKEN" }

200 { "status": "SUCCESS" }
```

List orders (`sort` is optional):

```
GET /orders?page=1&limit=10&sort=newest

200 [{ "id": 1, "distance": 7134, "status": "TAKEN", "createdAt": "2026-12-23T06:15:02.000Z" }]
```

Errors come back as `{ "error": "description" }`.

## Tests

Unit tests:

```bash
npm install
npm test
```

Integration tests, against a real MySQL that the script starts in Docker and
removes again:

```bash
npm run test:integration
```
