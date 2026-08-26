# Database Schema Specification (`inventory_system.db`)

This document presents the relational SQLite database schema designed for the multi-store inventory image detection system.

```sql
-- Enforce Foreign Key Constraints
PRAGMA foreign_keys = ON;

-- ==========================================
-- 1. STORES TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS stores (
    store_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_name TEXT NOT NULL UNIQUE,
    location_type TEXT NOT NULL CHECK (location_type IN ('online', 'offline_capable')),
    sync_status TEXT NOT NULL DEFAULT 'online' CHECK (sync_status IN ('online', 'offline', 'syncing'))
);

-- ==========================================
-- 2. CATEGORIES TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name TEXT NOT NULL UNIQUE
);

-- ==========================================
-- 3. PRODUCTS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    product_name TEXT NOT NULL,
    category_id INTEGER NOT NULL,
    unit_price REAL NOT NULL DEFAULT 0.0 CHECK (unit_price >= 0.0),
    asset_type TEXT NOT NULL DEFAULT 'Non-Consumable',
    unit_type TEXT NOT NULL DEFAULT 'individual',
    rack_shelf TEXT NOT NULL DEFAULT 'Rack 1 - Shelf A',
    team TEXT NOT NULL DEFAULT 'Engineering Core',
    current_user TEXT NOT NULL DEFAULT 'Ahmad',
    min_threshold INTEGER NOT NULL DEFAULT 5,
    notes TEXT DEFAULT '',
    image_folder TEXT DEFAULT '',
    FOREIGN KEY (category_id) REFERENCES categories (category_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ==========================================
-- 4. STORE INVENTORY TABLE
-- Composite Primary Key: (store_id, product_id)
-- ==========================================
CREATE TABLE IF NOT EXISTS store_inventory (
    store_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    expected_quantity INTEGER NOT NULL DEFAULT 0,
    checked_out_quantity INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Available',
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_checkout TIMESTAMP,
    last_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (store_id, product_id),
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ==========================================
-- 5. CHECKOUT LOGS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS checkout_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    store_id INTEGER NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('Checkout', 'Return')),
    quantity INTEGER NOT NULL,
    responsible_party TEXT NOT NULL,
    team TEXT DEFAULT '',
    current_user TEXT DEFAULT '',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expected_return_date TEXT,
    returned_condition TEXT,
    notes TEXT,
    FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE CASCADE
);

-- ==========================================
-- 6. IMAGE DETECTIONS LOG TABLE
-- Immutable Audit Log of Computer Vision Model Outputs
-- ==========================================
CREATE TABLE IF NOT EXISTS image_detections_log (
    detection_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    detected_quantity INTEGER NOT NULL,
    confidence_score REAL NOT NULL CHECK (confidence_score BETWEEN 0.0 AND 1.0),
    image_path TEXT NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_status TEXT NOT NULL DEFAULT 'pending' CHECK (processed_status IN ('pending', 'verified', 'conflict')),
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ==========================================
-- 7. SYNC QUEUE TABLE
-- Offline Sync Queue for Store 3 and Store 4
-- ==========================================
CREATE TABLE IF NOT EXISTS sync_queue (
    queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id INTEGER NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'failed')),
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE CASCADE ON UPDATE CASCADE
);
```
