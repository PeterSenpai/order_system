// Dummy settings so config.js loads. The tests never open a real connection.
process.env.DB_HOST = "localhost";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_NAME = "test";
process.env.GOOGLE_MAPS_API_KEY = "test-key";
