import { useCallback, useEffect, useState } from "react";
import { API_URL, createOrder, listOrders, takeOrder } from "./api";

const SAMPLE_ORDER = {
    originLat: "22.3193",
    originLng: "114.1694",
    destinationLat: "22.2783",
    destinationLng: "114.1747",
};

const PAGE_SIZES = [5, 10, 20];
const MAX_LOG_ENTRIES = 10;
const DEMO_DELAY_MS = 3000;

const newKey = () => crypto.randomUUID();

const CreateOrderForm = ({ onCreate }) => {
    const [form, setForm] = useState(SAMPLE_ORDER);
    const [inFlight, setInFlight] = useState(0);
    const [duplicateTest, setDuplicateTest] = useState(false);
    // One key per order the user means to place. Sending again before the
    // answer arrives reuses it, so the API can tell it is the same order.
    const [idempotencyKey, setIdempotencyKey] = useState(newKey);

    const update = (field) => (event) => {
        setForm({ ...form, [field]: event.target.value });
        // Different coordinates mean a different order.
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
        if (result.status === 200) {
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
            </p>

            <label className="toggle">
                <input
                    type="checkbox"
                    checked={duplicateTest}
                    onChange={(event) => setDuplicateTest(event.target.checked)}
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
                        Every click sends the same Idempotency-Key, so the API
                        creates one order:
                    </p>
                    <code className="key">{idempotencyKey}</code>
                </div>
            )}
        </form>
    );
};

const OrdersTable = ({ orders, page, limit, onPage, onLimit, onTake, onRefresh }) => (
    <section className="card">
        <div className="card-header">
            <h2>Orders</h2>
            <button type="button" onClick={onRefresh}>
                Refresh
            </button>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Id</th>
                    <th>Distance</th>
                    <th>Status</th>
                    <th></th>
                </tr>
            </thead>
            <tbody>
                {orders.map((order) => (
                    <tr key={order.id}>
                        <td>{order.id}</td>
                        <td>{order.distance.toLocaleString()} m</td>
                        <td>
                            <span className={`badge ${order.status.toLowerCase()}`}>
                                {order.status}
                            </span>
                        </td>
                        <td className="actions">
                            <button type="button" onClick={() => onTake(order.id)}>
                                Take
                            </button>
                        </td>
                    </tr>
                ))}
                {orders.length === 0 && (
                    <tr>
                        <td colSpan="4" className="empty">
                            No orders on this page
                        </td>
                    </tr>
                )}
            </tbody>
        </table>

        <div className="pager">
            <button type="button" onClick={() => onPage(page - 1)} disabled={page === 1}>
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
                <select value={limit} onChange={(event) => onLimit(Number(event.target.value))}>
                    {PAGE_SIZES.map((size) => (
                        <option key={size} value={size}>
                            {size}
                        </option>
                    ))}
                </select>
            </label>
        </div>
    </section>
);

const StatusBadge = ({ entry }) => {
    if (entry.pending) {
        return <span className="status pending">sent</span>;
    }

    const ok = entry.status >= 200 && entry.status < 300;

    return (
        <span className={ok ? "status ok" : "status failed"}>
            {entry.status || "ERR"}
        </span>
    );
};

const ResponseLog = ({ entries }) => (
    <section className="card">
        <h2>API responses</h2>

        {entries.length === 0 && <p className="empty">Nothing sent yet</p>}

        <ul className="log">
            {entries.map((entry) => (
                <li key={entry.key}>
                    <div className="log-line">
                        <StatusBadge entry={entry} />
                        <code>
                            {entry.method} {entry.path}
                        </code>
                        {entry.replayed && <span className="tag">replayed</span>}
                        <span className="time">{entry.sentAt}</span>
                    </div>
                    {entry.idempotencyKey && (
                        <div className="log-key">
                            Idempotency-Key: {entry.idempotencyKey}
                        </div>
                    )}
                    {!entry.pending && <pre>{JSON.stringify(entry.body)}</pre>}
                </li>
            ))}
        </ul>
    </section>
);

export const App = () => {
    const [orders, setOrders] = useState([]);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(PAGE_SIZES[0]);
    const [log, setLog] = useState([]);

    // Logs a call as soon as it is sent, then fills in the answer.
    const sendLogged = async ({ method, path, headers = {}, send }) => {
        const key = crypto.randomUUID();
        const sentAt = new Date().toLocaleTimeString();
        const idempotencyKey = headers["Idempotency-Key"];
        const entry = { key, method, path, sentAt, idempotencyKey, pending: true };
        setLog((entries) => [entry, ...entries].slice(0, MAX_LOG_ENTRIES));

        const result = await send();
        setLog((entries) =>
            entries.map((item) =>
                item.key === key ? { ...item, ...result, pending: false } : item,
            ),
        );

        return result;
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

    // The list is oldest first, so a new order sits on the last page. Walk
    // forward from the current page until there is no fuller page after it.
    const showLastPage = async () => {
        let lastPage = page;
        let result = await listOrders(lastPage, limit).send();

        while (result.status === 200 && result.body.length === limit) {
            const next = await listOrders(lastPage + 1, limit).send();
            if (next.status !== 200 || next.body.length === 0) {
                break;
            }
            lastPage += 1;
            result = next;
        }

        setPage(lastPage);
        showOrders(result);
    };

    const handleCreate = async (origin, destination, options) => {
        const result = await sendLogged(createOrder(origin, destination, options));

        // Show the new order without the user having to refresh or page.
        if (result.status === 200) {
            await showLastPage();
        }

        return result;
    };

    const handleTake = async (id) => {
        await sendLogged(takeOrder(id));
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
                <div className="column">
                    <CreateOrderForm onCreate={handleCreate} />
                    <ResponseLog entries={log} />
                </div>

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
        </main>
    );
};
