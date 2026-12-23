-- ascii_bin: keys are compared byte for byte, so "ABC" and "abc" are different keys.
ALTER TABLE orders
    ADD COLUMN idempotency_key VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER status,
    ADD UNIQUE KEY uq_orders_idempotency_key (idempotency_key);
