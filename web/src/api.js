export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Always resolves to { status, body }, also on failure, so the page can show
// exactly what the API answered.
const request = async (method, path, body, headers = {}) => {
    try {
        const response = await fetch(`${API_URL}${path}`, {
            method,
            headers: body
                ? { "Content-Type": "application/json", ...headers }
                : headers,
            body: body ? JSON.stringify(body) : undefined,
        });

        // In demo mode the API says what the call did in MySQL and Redis.
        const trace = response.headers.get("X-Demo-Trace");

        return {
            status: response.status,
            body: await response.json(),
            // Set by the API when the idempotency key was already used.
            replayed: response.headers.get("Idempotent-Replayed") === "true",
            trace: trace ? JSON.parse(trace) : null,
        };
    } catch (error) {
        return { status: 0, body: { error: "Could not reach the API" } };
    }
};

// Each function describes a call without sending it yet, so the page can log
// the call the moment it goes out.
const call = (method, path, body, headers) => ({
    method,
    path,
    headers,
    send: () => request(method, path, body, headers),
});

// idempotencyKey: the API creates one order per key, however often it is sent.
// delayMs: asks the API (in demo mode) to wait before it answers.
export const createOrder = (origin, destination, { idempotencyKey, delayMs }) => {
    const headers = {};
    if (idempotencyKey) {
        headers["Idempotency-Key"] = idempotencyKey;
    }
    if (delayMs > 0) {
        headers["X-Demo-Delay"] = String(delayMs);
    }

    return call("POST", "/orders", { origin, destination }, headers);
};

// sort=newest: newest first, and each order comes with when it was created.
export const listOrders = (page, limit) =>
    call("GET", `/orders?page=${page}&limit=${limit}&sort=newest`);

export const takeOrder = (id) =>
    call("PATCH", `/orders/${id}`, { status: "TAKEN" });
