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
    last_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (store_id, product_id),
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ==========================================
-- 5. IMAGE DETECTIONS LOG TABLE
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
-- 6. SYNC QUEUE TABLE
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

-- ==========================================
-- PERFORMANCE INDEXES
-- ==========================================
-- Index for rapid SKU lookups during image detection ingestion
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);

-- Index for searching inventory by product across stores
CREATE INDEX IF NOT EXISTS idx_store_inventory_product ON store_inventory(product_id);

-- Index for querying detections by store and status (e.g. pending vs verified)
CREATE INDEX IF NOT EXISTS idx_detections_store_status ON image_detections_log(store_id, processed_status);

-- Index for temporal queries and reporting on detection events
CREATE INDEX IF NOT EXISTS idx_detections_timestamp ON image_detections_log(timestamp);

-- Index for fast retrieval of pending offline sync items
CREATE INDEX IF NOT EXISTS idx_sync_queue_store_status ON sync_queue(store_id, status);
```

## Relational Entity Diagram

```mermaid
erDiagram
    STORES ||--o{ STORE_INVENTORY : "tracks stock in"
    STORES ||--o{ IMAGE_DETECTIONS_LOG : "records detections for"
    STORES ||--o{ SYNC_QUEUE : "buffers offline payloads for"
    CATEGORIES ||--o{ PRODUCTS : "groups"
    PRODUCTS ||--o{ STORE_INVENTORY : "inventory entries"
    PRODUCTS ||--o{ IMAGE_DETECTIONS_LOG : "detected in"

    STORES {
        int store_id PK
        string store_name
        string location_type
        string sync_status
    }

    CATEGORIES {
        int category_id PK
        string category_name
    }

    PRODUCTS {
        int product_id PK
        string sku
        string product_name
        int category_id FK
        float unit_price
    }

    STORE_INVENTORY {
        int store_id PK, FK
        int product_id PK, FK
        int quantity
        timestamp last_synced_at
    }

    IMAGE_DETECTIONS_LOG {
        int detection_id PK
        int store_id FK
        int product_id FK
        int detected_quantity
        float confidence_score
        string image_path
        timestamp timestamp
        string processed_status
    }

    SYNC_QUEUE {
        int queue_id PK
        int store_id FK
        text payload_json
        timestamp created_at
        string status
    }
```
