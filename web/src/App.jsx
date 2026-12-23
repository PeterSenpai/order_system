import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL, createOrder, listOrders, takeOrder } from "./api";

const SAMPLE_ORDER = {
    originLat: "22.3193",
    originLng: "114.1694",
    destinationLat: "22.2783",
    destinationLng: "114.1747",
};

const PAGE_SIZES = [5, 10, 20];
const MAX_LOG_ENTRIES = 50;
const DEMO_DELAY_MS = 3000;
const RACE_REQUESTS = 50;

const newKey = () => crypto.randomUUID();

const formatTime = (isoTime) =>
    new Date(isoTime).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });

const CreateOrderForm = ({ onCreate }) => {
    const [form, setForm] = useState(SAMPLE_ORDER);
    const [inFlight, setInFlight] = useState(0);
    const [duplicateTest, setDuplicateTest] = useState(false);
    // One key per order the user means to place. Sending again before the
    // answer arrives reuses it, so the API can tell it is the same order.
    // In the duplicate test the key only changes when the user asks for it.
    const [idempotencyKey, setIdempotencyKey] = useState(newKey);

    const update = (field) => (event) => {
        setForm({ ...form, [field]: event.target.value });
        // Different coordinates mean a different order.
        if (!duplicateTest) {
            setIdempotencyKey(newKey());
        }
    };

    const toggleDuplicateTest = (event) => {
        setDuplicateTest(event.target.checked);
        // Start either mode with a key that has not been used yet.
        setIdempotencyKey(newKey());
    };

    const submit = async (event) => {
        event.preventDefault();
        const key = idempotencyKey;

        setInFlight((count) => count + 1);
        // The API expects coordinates as strings, so send them as typed.
        const result = await onCreate(
            [form.originLat, form.originLng],
            [form.destinationLat, form.destinationLng],
            {
                idempotencyKey: key,
                // Always slow, so the wait for the API is visible in the demo.
                delayMs: DEMO_DELAY_MS,
            },
        );
        setInFlight((count) => count - 1);

        // Order placed: the next click is a new order and gets a new key.
        // The duplicate test keeps the key, so later clicks return this order.
        if (result.status === 200 && !duplicateTest) {
            setIdempotencyKey((current) => (current === key ? newKey() : current));
        }
    };

    // Normally the button locks until the API answers. The duplicate test
    // leaves it open so the same order can be sent again while waiting.
    const locked = inFlight > 0 && !duplicateTest;

    return (
        <form className="card" onSubmit={submit}>
            <h2>Place order</h2>

            <fieldset>
                <legend>Origin</legend>
                <label>
                    Latitude
                    <input value={form.originLat} onChange={update("originLat")} />
                </label>
                <label>
                    Longitude
                    <input value={form.originLng} onChange={update("originLng")} />
                </label>
            </fieldset>

            <fieldset>
                <legend>Destination</legend>
                <label>
                    Latitude
                    <input
                        value={form.destinationLat}
                        onChange={update("destinationLat")}
                    />
                </label>
                <label>
                    Longitude
                    <input
                        value={form.destinationLng}
                        onChange={update("destinationLng")}
                    />
                </label>
            </fieldset>

            <button type="submit" className="primary" disabled={locked}>
                {locked ? "Placing..." : "Place order"}
            </button>

            <p className="hint">
                Demo: the API waits {DEMO_DELAY_MS / 1000} s before it answers.
                {!duplicateTest &&
                    " A new Idempotency-Key is made every time an order is placed successfully."}
            </p>

            <label className="toggle">
                <input
                    type="checkbox"
                    checked={duplicateTest}
                    onChange={toggleDuplicateTest}
                />
                Test duplicate requests
            </label>

            {duplicateTest && (
                <div className="test-panel">
                    <p className="hint">
                        The button stays clickable while the API is answering.
                        Requests in flight: {inFlight}
                    </p>

                    <p className="hint">
                        Every click sends this Idempotency-Key, so the API
                        creates one order and keeps returning it. The key
                        stays until you ask for a new one.
                    </p>
                    <div className="key-row">
                        <code className="key">{idempotencyKey}</code>
                        <button
                            type="button"
                            className="small"
                            onClick={() => setIdempotencyKey(newKey())}
                        >
                            New key
                        </button>
                    </div>
                </div>
            )}
        </form>
    );
};

const OrdersTable = ({ orders, page, limit, onPage, onLimit, onTake, onRefresh }) => {
    const [raceTest, setRaceTest] = useState(false);
    const times = raceTest ? RACE_REQUESTS : 1;

    return (
        <section className="card">
            <div className="card-header">
                <h2>Orders</h2>
                <button type="button" onClick={onRefresh}>
                    Refresh
                </button>
            </div>

            <div className="table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>Id</th>
                            <th>Created</th>
                            <th>Distance</th>
                            <th>Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map((order) => (
                            <tr key={order.id}>
                                <td>{order.id}</td>
                                <td>{formatTime(order.createdAt)}</td>
                                <td>{order.distance.toLocaleString()} m</td>
                                <td>
                                    <span className={`badge ${order.status.toLowerCase()}`}>
                                        {order.status}
                                    </span>
                                </td>
                                <td className="actions">
                                    <button
                                        type="button"
                                        onClick={() => onTake(order.id, times)}
                                    >
                                        {raceTest ? `Take ×${RACE_REQUESTS}` : "Take"}
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {orders.length === 0 && (
                            <tr>
                                <td colSpan="5" className="empty">
                                    No orders on this page
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="pager">
                <button
                    type="button"
                    onClick={() => onPage(page - 1)}
                    disabled={page === 1}
                >
                    Previous
                </button>
                <span>Page {page}</span>
                <button
                    type="button"
                    onClick={() => onPage(page + 1)}
                    disabled={orders.length < limit}
                >
                    Next
                </button>

                <label className="page-size">
                    Per page
                    <select
                        value={limit}
                        onChange={(event) => onLimit(Number(event.target.value))}
                    >
                        {PAGE_SIZES.map((size) => (
                            <option key={size} value={size}>
                                {size}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <label className="toggle">
                <input
                    type="checkbox"
                    checked={raceTest}
                    onChange={(event) => setRaceTest(event.target.checked)}
                />
                Test concurrent takes
            </label>

            {raceTest && (
                <p className="hint">
                    Take sends {RACE_REQUESTS} requests at once, like{" "}
                    {RACE_REQUESTS} drivers going for the same order. Only one
                    can win.
                </p>
            )}
        </section>
    );
};

const StatusBadge = ({ status }) => {
    const ok = status >= 200 && status < 300;

    return (
        <span className={ok ? "status ok" : "status failed"}>{status || "ERR"}</span>
    );
};

// Collapses equal lines into one line with a count, in first-seen order, so
// 50 calls that did the same thing read as one line "×50".
const countEqual = (items, textOf) => {
    const groups = new Map();

    for (const item of items) {
        const text = textOf(item);
        const group = groups.get(text) || { item, count: 0 };
        group.count += 1;
        groups.set(text, group);
    }

    return [...groups.values()];
};

// The answers of an action that came with a trace of what the API did in
// MySQL and Redis. The API only sends one in demo mode.
const tracesOf = (entry) =>
    entry.results.map((result) => result.trace).filter(Boolean);

const isWrite = (statement) => !statement.sql.startsWith("SELECT");

const describeStatement = (statement) => {
    if (statement.error === "ER_DUP_ENTRY") {
        return "rejected, key already used";
    }
    if (statement.error) {
        return `failed (${statement.error})`;
    }

    const count = `${statement.rows} ${statement.rows === 1 ? "row" : "rows"}`;
    return isWrite(statement) ? `${count} changed` : `${count} found`;
};

const describeReply = ({ reply, error }) => {
    if (error) {
        return "fail";
    }
    return reply === null ? "nil" : String(reply);
};

// What the take gate's commands mean, for whoever reads the panel.
const explainOperation = ({ command, reply, error }) => {
    if (error) {
        return `${error}, went on without Redis`;
    }
    if (command.includes(" NX ")) {
        return reply === "OK"
            ? "first request, goes on to MySQL"
            : "turned away, order already claimed";
    }
    if (command.startsWith("DEL")) {
        return "claim removed";
    }
    return "order marked as taken";
};

// Starts an action. It runs across all three columns, so it is clear which
// API answer, MySQL statements and Redis commands belong together.
const ActionSeparator = ({ entry }) => (
    <div className="action">
        <span className="action-number">#{entry.number}</span>
        {entry.pending && <span className="status pending">sent</span>}
        {!entry.pending && entry.times === 1 && (
            <StatusBadge status={entry.results[0].status} />
        )}
        <code>
            {entry.method} {entry.path}
        </code>
        {entry.times > 1 && <span className="tag">×{entry.times} at once</span>}
        {entry.results[0]?.replayed && <span className="tag">replayed</span>}
        <span className="time">{entry.sentAt}</span>
    </div>
);

const ApiCell = ({ entry }) => (
    <div className="cell">
        <span className="cell-label">API response</span>

        {entry.pending && <p className="quiet">Waiting for the API</p>}

        {entry.idempotencyKey && (
            <div className="log-key">Idempotency-Key: {entry.idempotencyKey}</div>
        )}

        {countEqual(
            entry.results,
            (result) => `${result.status} ${JSON.stringify(result.body)}`,
        ).map(({ item, count }, index) => (
            <div key={index}>
                {entry.times > 1 && (
                    <div className="outcome">
                        <StatusBadge status={item.status} />
                        {count} of {entry.times} answered
                    </div>
                )}
                <pre>{JSON.stringify(item.body)}</pre>
            </div>
        ))}
    </div>
);

// One column of an action: the statements or commands it ran, equal ones
// counted together, or a line saying the store was not used at all.
const OperationsCell = ({ entry, label, pick, lineOf }) => {
    const traces = tracesOf(entry);
    const operations = traces.flatMap(pick);
    const untouched = traces.filter((trace) => pick(trace).length === 0).length;

    return (
        <div className="cell">
            <span className="cell-label">{label}</span>

            {!entry.pending && traces.length === 0 && (
                <p className="quiet">Not reported, the API is not in demo mode</p>
            )}

            <ul className="ops">
                {countEqual(operations, (operation) => {
                    const { text, result } = lineOf(operation);
                    return `${text} ${result}`;
                }).map(({ item, count }, index) => {
                    const { tag, tagClass, text, result } = lineOf(item);

                    return (
                        <li key={index}>
                            <span className={`op-tag ${tagClass}`}>{tag}</span>
                            <code className="op-text">{text}</code>
                            <span className="op-result">
                                {result} · {count > 1 ? `×${count}` : `${item.ms} ms`}
                            </span>
                        </li>
                    );
                })}

                {untouched > 0 && (
                    <li className="op-none">
                        {entry.times > 1 && `${untouched} of ${entry.times} calls: `}
                        {label} not touched
                    </li>
                )}
            </ul>
        </div>
    );
};

const mysqlLine = (statement) => ({
    tag: isWrite(statement) ? "write" : "read",
    tagClass: isWrite(statement) ? "write" : "",
    text: statement.sql,
    result: describeStatement(statement),
});

const redisLine = (operation) => ({
    tag: describeReply(operation),
    tagClass: operation.reply === "OK" ? "ok" : "",
    text: operation.command,
    result: explainOperation(operation),
});

// What the actions above caused in the backend, newest first: the API
// answer, the MySQL statements and the Redis commands of each action.
const BackendActivity = ({ entries }) => {
    const traces = entries.flatMap(tracesOf);
    const statements = traces.flatMap((trace) => trace.mysql);
    const writes = statements.filter(isWrite).length;
    const commands = traces.flatMap((trace) => trace.redis).length;

    return (
        <section className="card activity">
            <div className="columns activity-head">
                <div className="cell">
                    <h2>API responses</h2>
                </div>
                <div className="cell">
                    <h2>MySQL operations</h2>
                    <span className="counts">
                        {writes} writes · {statements.length - writes} reads
                    </span>
                </div>
                <div className="cell">
                    <h2>Redis operations</h2>
                    <span className="counts">{commands} commands</span>
                </div>
            </div>

            {entries.length === 0 && <p className="empty">Nothing sent yet</p>}

            {entries.map((entry) => (
                <div key={entry.key}>
                    <ActionSeparator entry={entry} />

                    <div className="columns">
                        <ApiCell entry={entry} />
                        <OperationsCell
                            entry={entry}
                            label="MySQL"
                            pick={(trace) => trace.mysql}
                            lineOf={mysqlLine}
                        />
                        <OperationsCell
                            entry={entry}
                            label="Redis"
                            pick={(trace) => trace.redis}
                            lineOf={redisLine}
                        />
                    </div>
                </div>
            ))}

            {entries.length === MAX_LOG_ENTRIES && (
                <p className="quiet history-note">
                    Showing the last {MAX_LOG_ENTRIES} actions, older ones drop off.
                </p>
            )}
        </section>
    );
};

export const App = () => {
    const [orders, setOrders] = useState([]);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(PAGE_SIZES[0]);
    const [log, setLog] = useState([]);
    // Each action gets the next number, shown in front of it in the log.
    const actionNumber = useRef(0);

    // Logs a call as soon as it is sent, then fills in the answer. With times
    // above 1 the same call goes out that many times at once, as one entry.
    const sendLogged = async ({ method, path, headers = {}, send }, times = 1) => {
        const key = crypto.randomUUID();
        actionNumber.current += 1;
        const entry = {
            key,
            number: actionNumber.current,
            method,
            path,
            times,
            sentAt: new Date().toLocaleTimeString(),
            idempotencyKey: headers["Idempotency-Key"],
            pending: true,
            results: [],
        };
        setLog((entries) => [entry, ...entries].slice(0, MAX_LOG_ENTRIES));

        const results = await Promise.all(
            Array.from({ length: times }, () => send()),
        );
        setLog((entries) =>
            entries.map((item) =>
                item.key === key ? { ...item, results, pending: false } : item,
            ),
        );

        return results[0];
    };

    const showOrders = (result) => {
        if (result.status === 200) {
            setOrders(result.body);
        }
    };

    const loadOrders = useCallback(async () => {
        showOrders(await listOrders(page, limit).send());
    }, [page, limit]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    const handleCreate = async (origin, destination, options) => {
        const result = await sendLogged(createOrder(origin, destination, options));

        // The list is newest first, so the new order is at the top of page 1.
        if (result.status === 200) {
            if (page === 1) {
                await loadOrders();
            } else {
                setPage(1);
            }
        }

        return result;
    };

    const handleTake = async (id, times) => {
        await sendLogged(takeOrder(id), times);
        await loadOrders();
    };

    const handleRefresh = async () => {
        showOrders(await sendLogged(listOrders(page, limit)));
    };

    const handleLimit = (value) => {
        setLimit(value);
        setPage(1);
    };

    return (
        <main>
            <header>
                <h1>Order System</h1>
                <p>
                    API at <code>{API_URL}</code>
                </p>
            </header>

            <div className="layout">
                <CreateOrderForm onCreate={handleCreate} />

                <OrdersTable
                    orders={orders}
                    page={page}
                    limit={limit}
                    onPage={setPage}
                    onLimit={handleLimit}
                    onTake={handleTake}
                    onRefresh={handleRefresh}
                />
            </div>

            <BackendActivity entries={log} />
        </main>
    );
};
