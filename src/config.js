const requireEnv = (name) => {
    const value = process.env[name];
    if (value === undefined || value === "") {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
};

const parsePort = (name, value) => {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(
            `Invalid port in environment variable ${name}: "${value}"`,
        );
    }
    return port;
};

const config = {
    port: parsePort("PORT", process.env.PORT || "8080"),
    db: {
        host: requireEnv("DB_HOST"),
        port: parsePort("DB_PORT", process.env.DB_PORT || "3306"),
        user: requireEnv("DB_USER"),
        password: requireEnv("DB_PASSWORD"),
        database: requireEnv("DB_NAME"),
    },
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || "",
    redisUrl: process.env.REDIS_URL || "",
    corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
    demoMode: process.env.DEMO_MODE === "true",
};

module.exports = { config };
