CREATE TABLE IF NOT EXISTS orders (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, -- keep it simple for now
    origin_lat      DECIMAL(10, 8)  NOT NULL,
    origin_lng      DECIMAL(11, 8)  NOT NULL,
    destination_lat DECIMAL(10, 8)  NOT NULL,
    destination_lng DECIMAL(11, 8)  NOT NULL,
    distance        INT UNSIGNED    NOT NULL COMMENT 'Route distance in meters',
    status          ENUM('UNASSIGNED', 'TAKEN') NOT NULL DEFAULT 'UNASSIGNED',
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    CONSTRAINT chk_orders_origin_lat      CHECK (origin_lat      BETWEEN -90  AND 90),
    CONSTRAINT chk_orders_origin_lng      CHECK (origin_lng      BETWEEN -180 AND 180),
    CONSTRAINT chk_orders_destination_lat CHECK (destination_lat BETWEEN -90  AND 90),
    CONSTRAINT chk_orders_destination_lng CHECK (destination_lng BETWEEN -180 AND 180)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
