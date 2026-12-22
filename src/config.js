const requireEnv = (env, name) => {
    const value = env[name];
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

const loadConfig = (env = process.env) => {
    return {
        port: parsePort("PORT", env.PORT || "8080"),
        db: {
            host: requireEnv(env, "DB_HOST"),
            port: parsePort("DB_PORT", env.DB_PORT || "3306"),
            user: requireEnv(env, "DB_USER"),
            password: requireEnv(env, "DB_PASSWORD"),
            database: requireEnv(env, "DB_NAME"),
        },
        googleMapsApiKey: env.GOOGLE_MAPS_API_KEY || "",
    };
};

module.exports = { loadConfig };
