// The test MySQL from docker-compose.test.yml, never the one of ./start.sh.
process.env.DB_HOST = "127.0.0.1";
process.env.DB_PORT = "3307";
process.env.DB_USER = "orders_test";
process.env.DB_PASSWORD = "orders_test";
process.env.DB_NAME = "orders_test";

// No key, so the app uses its fake distance and never calls Google.
process.env.GOOGLE_MAPS_API_KEY = "";

// No Redis, so taking an order is decided by MySQL alone.
process.env.REDIS_URL = "";
