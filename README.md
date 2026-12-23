# Order System API

REST API to place, take and list orders. Node.js (Express) + MySQL, running in Docker.

## Demo video

[![Demo video](https://img.youtube.com/vi/Dj-axdUxVoc/maxresdefault.jpg)](https://youtu.be/Dj-axdUxVoc)

https://youtu.be/Dj-axdUxVoc

## Run

```bash
./start.sh
```

The API is at `http://localhost:8080`.

Stop it with:

```bash
docker compose down
```

## Google Maps API key

Optional. Without a key every order gets a fake distance of 1000 m.

For real driving distances, add a key that has the Routes API enabled to `.env`
(created on the first run) and run `./start.sh` again:

```
GOOGLE_MAPS_API_KEY=your_key_here
```

## API

Place an order:

```
POST /orders
{ "origin": ["22.3193", "114.1694"], "destination": ["22.2783", "114.1747"] }

200 { "id": 1, "distance": 7134, "status": "UNASSIGNED" }
```

Take an order:

```
PATCH /orders/1
{ "status": "TAKEN" }

200 { "status": "SUCCESS" }
```

List orders:

```
GET /orders?page=1&limit=10

200 [{ "id": 1, "distance": 7134, "status": "TAKEN" }]
```

Errors come back as `{ "error": "description" }`.

## Tests

```bash
npm install
npm test
```
