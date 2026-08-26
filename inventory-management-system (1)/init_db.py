"""
init_db.py
Database Initialization & Seeding Script for Multi-Store Inventory System

Creates the SQLite database 'inventory_system.db' with complete schema,
foreign key enforcement, performance indexes, master product catalog,
store records, and baseline store inventory data.
"""

import sqlite3
import os
from typing import Optional

DB_PATH = os.path.join(os.path.dirname(__file__), "inventory_system.db")

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

-- 1. STORES TABLE
CREATE TABLE IF NOT EXISTS stores (
    store_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_name TEXT NOT NULL UNIQUE,
    location_type TEXT NOT NULL CHECK (location_type IN ('online', 'offline_capable')),
    sync_status TEXT NOT NULL DEFAULT 'online' CHECK (sync_status IN ('online', 'offline', 'syncing'))
);

-- 2. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name TEXT NOT NULL UNIQUE
);

-- 3. PRODUCTS TABLE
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

-- 4. STORE INVENTORY TABLE (Composite PK: store_id, product_id)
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

-- 5. CHECKOUT LOGS TABLE (For Checkouts & Returns)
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

-- 6. IMAGE DETECTIONS LOG TABLE (Immutable Audit Log)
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

-- 7. SYNC QUEUE TABLE (For Offline Stores 3 & 4)
CREATE TABLE IF NOT EXISTS sync_queue (
    queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id INTEGER NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'failed')),
    FOREIGN KEY (store_id) REFERENCES stores (store_id) ON DELETE CASCADE ON UPDATE CASCADE
);

-- PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_store_inventory_product ON store_inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_detections_store_status ON image_detections_log(store_id, processed_status);
CREATE INDEX IF NOT EXISTS idx_detections_timestamp ON image_detections_log(timestamp);
CREATE INDEX IF NOT EXISTS idx_sync_queue_store_status ON sync_queue(store_id, status);
CREATE INDEX IF NOT EXISTS idx_checkout_logs_product ON checkout_logs(product_id);
"""

# Master Catalog Seed Data
CATEGORIES_SEED = [
    ("Electronics & Robotics",),
    ("Laboratory & Science Supplies",),
    ("Craft Materials & STEM Kits",),
    ("IT Equipment",),
    ("Office Furniture",),
    ("Tools & Hardware",),
    ("Stationery",),
    ("Safety Gear",),
]

PRODUCTS_SEED = [
    # (sku, product_name, category_id, unit_price, asset_type, unit_type, rack_shelf, team, current_user, min_threshold, notes, image_folder)
    ("C006", "Air Clay Craft Modeling Set", 3, 14.99, "Consumable", "box", "Rack 1 - Shelf C", "Craft & Design", "Sarah Lin", 5, "Non-toxic lightweight air-dry clay set for rapid prototyping.", "Craft_Materials_STEM_Kits/C006_air_clay"),
    ("ELE-ARD-001", "Arduino Uno Rev3 Microcontroller", 1, 24.50, "Non-Consumable", "individual", "Rack 1 - Shelf A", "Hardware Team", "Marcus Brody", 5, "Official ATmega328P development board.", "Electronics_Robotics/ELE_ARD_001"),
    ("ELE-RES-10K", "10k Ohm Resistor Pack (100pk)", 1, 4.99, "Consumable", "pack", "Rack 2 - Shelf B", "Hardware Team", "David Chen", 20, "1/4W Metal film resistors with 1% tolerance.", "Electronics_Robotics/ELE_RES_10K"),
    ("ELE-SOL-005", "5V Solar Panel Kit", 1, 12.80, "Non-Consumable", "individual", "Rack 1 - Shelf D", "Engineering Core", "Elena Rostova", 4, "Monocrystalline 5V 1A solar energy test unit.", "Electronics_Robotics/ELE_SOL_005"),
    ("LAB-TUB-100", "Glass Test Tubes (Pack of 50)", 2, 18.75, "Consumable", "pack", "Bench 01 - Rack A", "Lab Research Group", "Dr. Vance", 10, "Rimless borosilicate glass tubes 16x150mm.", "Laboratory_Science_Supplies/LAB_TUB_100"),
    ("LAB-BEA-500", "500ml Borosilicate Glass Beaker", 2, 9.50, "Non-Consumable", "individual", "Bench 02 - Shelf 1", "Lab Research Group", "Sarah Lin", 3, "Graduated heat-resistant laboratory beaker.", "Laboratory_Science_Supplies/LAB_BEA_500"),
    ("LAB-PIP-010", "10ml Graduated Pipette", 2, 6.25, "Non-Consumable", "individual", "Bench 03 - Rack B", "Lab Research Group", "Dr. Vance", 5, "Class A volumetric glass pipette.", "Laboratory_Science_Supplies/LAB_PIP_010"),
    ("CRF-GLU-012", "Heavy Duty Glue Sticks (Pack of 12)", 3, 7.99, "Consumable", "pack", "Rack 3 - Shelf A", "Facilities & Safety", "Elena Rostova", 8, "All-purpose hot melt glue adhesive sticks.", "Craft_Materials_STEM_Kits/CRF_GLU_012"),
    ("CRF-SCI-001", "Precision Craft Scissors", 3, 5.50, "Non-Consumable", "individual", "Rack 3 - Shelf B", "Craft & Design", "Ahmad", 4, "Stainless steel ergonomic detail scissors.", "Craft_Materials_STEM_Kits/CRF_SCI_001"),
    ("CRF-POP-100", "Colored Wooden Popsicle Sticks (100 pk)", 3, 3.50, "Consumable", "pack", "Rack 3 - Shelf C", "Craft & Design", "Sarah Lin", 15, "Smooth dyed natural wood crafting sticks.", "Craft_Materials_STEM_Kits/CRF_POP_100"),
    ("IT-DELL-5520", "Laptop (Dell XPS 15)", 4, 1450.00, "Non-Consumable", "individual", "Rack 1 - Shelf A", "Engineering Core", "Marcus Brody", 3, "Assigned for offsite client deployment testing.", "IT_Equipment/IT_DELL_5520"),
    ("IT-MON-27U", "Monitor (27\" 4K IPS)", 4, 380.00, "Non-Consumable", "individual", "Rack 1 - Shelf B", "IT Operations", "David Chen", 4, "Calibrated 4K display workstation unit.", "IT_Equipment/IT_MON_27U"),
    ("FURN-CHR-ERG", "Office Chair (Ergonomic Highback)", 5, 290.00, "Non-Consumable", "individual", "Bay 3", "Facilities & Safety", "Elena Rostova", 5, "Adjustable lumbar support ergonomic mesh chair.", "Office_Furniture/FURN_CHR_ERG"),
    ("IT-KB-MECH", "Keyboard (Mechanical Backlit)", 4, 85.00, "Non-Consumable", "individual", "Rack 2 - Shelf A", "Hardware Team", "Ahmad", 4, "Hot-swappable mechanical tactile keyboard.", "IT_Equipment/IT_KB_MECH"),
    ("LAB-OSC-RIG", "Oscilloscope (100MHz 4-Ch)", 2, 850.00, "Non-Consumable", "individual", "Bench 02", "Hardware Team", "Ahmad", 2, "Digital storage oscilloscope for PCB signal validation.", "Laboratory_Science_Supplies/LAB_OSC_RIG"),
    ("LAB-SLD-TS100", "Soldering Iron (Digital Station)", 2, 75.00, "Non-Consumable", "set", "Bench 01 - Tool Rack", "Lab Research Group", "Sarah Lin", 3, "Adjustable temperature soldering station with stand.", "Laboratory_Science_Supplies/LAB_SLD_TS100")
]

STORES_SEED = [
    # (store_name, location_type, sync_status)
    ("Room A", "online", "online"),
    ("Room B", "online", "online"),
    ("Laboratory", "offline_capable", "online"),
    ("Computer Lab", "offline_capable", "online"),
]

# Baseline stock per store: (store_id, product_id, initial_quantity, expected_quantity, checked_out_quantity, status)
INITIAL_INVENTORY_SEED = [
    # Store 1 (Room A)
    (1, 1, 45, 50, 0, "Available"),     # C006 Air Clay
    (1, 2, 10, 12, 2, "Checked Out"),   # Arduino Uno
    (1, 3, 200, 200, 0, "Available"),   # Resistors
    (1, 4, 30, 30, 0, "Available"),     # Solar Kit
    (1, 5, 80, 100, 0, "Available"),    # Test Tubes
    (1, 6, 45, 50, 0, "Available"),     # Beakers
    (1, 7, 60, 60, 0, "Available"),     # Pipettes
    (1, 8, 120, 120, 0, "Available"),   # Glue Sticks
    (1, 9, 35, 40, 0, "Available"),     # Scissors
    (1, 10, 250, 250, 0, "Available"),  # Popsicle Sticks
    (1, 11, 10, 12, 2, "Checked Out"),  # Dell Laptop
    (1, 12, 8, 10, 0, "Available"),     # Monitor
    (1, 13, 24, 24, 0, "Available"),    # Office Chair
    (1, 14, 9, 10, 1, "Available"),     # Keyboard
    (1, 15, 3, 4, 1, "Checked Out"),    # Oscilloscope
    (1, 16, 6, 6, 0, "Available"),      # Soldering Iron

    # Store 2 (Room B)
    (2, 1, 20, 25, 0, "Available"),
    (2, 2, 25, 25, 0, "Available"),
    (2, 3, 100, 100, 0, "Available"),
    (2, 4, 15, 15, 0, "Available"),
    (2, 5, 40, 40, 0, "Available"),
    (2, 6, 20, 20, 0, "Available"),
    (2, 7, 35, 35, 0, "Available"),
    (2, 8, 80, 80, 0, "Available"),
    (2, 9, 30, 30, 0, "Available"),
    (2, 10, 150, 150, 0, "Available"),
    (2, 11, 4, 5, 1, "Checked Out"),
    (2, 12, 5, 6, 0, "Available"),
    (2, 13, 18, 18, 0, "Available"),
    (2, 14, 6, 6, 0, "Available"),
    (2, 15, 2, 2, 0, "Available"),
    (2, 16, 4, 4, 0, "Available"),

    # Store 3 (Laboratory - Offline Capable)
    (3, 1, 15, 20, 0, "Available"),
    (3, 2, 100, 100, 0, "Available"),
    (3, 3, 500, 500, 0, "Available"),
    (3, 4, 75, 75, 0, "Available"),
    (3, 5, 200, 200, 0, "Available"),
    (3, 6, 100, 100, 0, "Available"),
    (3, 7, 150, 150, 0, "Available"),
    (3, 8, 250, 250, 0, "Available"),
    (3, 9, 120, 120, 0, "Available"),
    (3, 10, 500, 500, 0, "Available"),
    (3, 11, 2, 2, 0, "Available"),
    (3, 12, 4, 4, 0, "Available"),
    (3, 13, 8, 8, 0, "Available"),
    (3, 14, 5, 5, 0, "Available"),
    (3, 15, 6, 6, 0, "Available"),
    (3, 16, 12, 12, 0, "Available"),

    # Store 4 (Computer Lab - Offline Capable)
    (4, 1, 10, 10, 0, "Available"),
    (4, 2, 15, 15, 0, "Available"),
    (4, 3, 80, 80, 0, "Available"),
    (4, 4, 10, 10, 0, "Available"),
    (4, 5, 25, 25, 0, "Available"),
    (4, 6, 15, 15, 0, "Available"),
    (4, 7, 20, 20, 0, "Available"),
    (4, 8, 40, 40, 0, "Available"),
    (4, 9, 15, 15, 0, "Available"),
    (4, 10, 100, 100, 0, "Available"),
    (4, 11, 15, 16, 1, "Checked Out"),
    (4, 12, 12, 12, 0, "Available"),
    (4, 13, 14, 14, 0, "Available"),
    (4, 14, 16, 16, 0, "Available"),
    (4, 15, 1, 1, 0, "Available"),
    (4, 16, 3, 3, 0, "Available"),
]


def get_db_connection(db_path: str = DB_PATH) -> sqlite3.Connection:
    """Returns a SQLite connection with foreign key constraints enabled."""
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.row_factory = sqlite3.Row
    return conn


def init_database(db_path: str = DB_PATH, force_reset: bool = False) -> None:
    """
    Initializes database tables, indexes, and seeds baseline data.
    If force_reset is True, removes existing database file first.
    """
    if force_reset and os.path.exists(db_path):
        os.remove(db_path)
        print(f"[Init] Existing database removed: {db_path}")

    conn = get_db_connection(db_path)
    cursor = conn.cursor()

    print("[Init] Executing DDL Schema creation...")
    cursor.executescript(SCHEMA_SQL)
    conn.commit()

    # Seed Categories if table is empty
    cursor.execute("SELECT COUNT(*) FROM categories;")
    if cursor.fetchone()[0] == 0:
        print("[Init] Seeding Product Categories...")
        cursor.executemany(
            "INSERT INTO categories (category_name) VALUES (?);",
            CATEGORIES_SEED
        )

    # Seed Products if table is empty
    cursor.execute("SELECT COUNT(*) FROM products;")
    if cursor.fetchone()[0] == 0:
        print("[Init] Seeding Master Product Catalog...")
        cursor.executemany(
            """INSERT INTO products (sku, product_name, category_id, unit_price, asset_type, unit_type, rack_shelf, team, current_user, min_threshold, notes, image_folder)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);""",
            PRODUCTS_SEED
        )

    # Seed Stores if table is empty
    cursor.execute("SELECT COUNT(*) FROM stores;")
    if cursor.fetchone()[0] == 0:
        print("[Init] Seeding Store Directory...")
        cursor.executemany(
            """INSERT INTO stores (store_name, location_type, sync_status)
               VALUES (?, ?, ?);""",
            STORES_SEED
        )

    # Seed Store Inventory if table is empty
    cursor.execute("SELECT COUNT(*) FROM store_inventory;")
    if cursor.fetchone()[0] == 0:
        print("[Init] Seeding Initial Store Inventory Levels...")
        cursor.executemany(
            """INSERT INTO store_inventory (store_id, product_id, quantity, expected_quantity, checked_out_quantity, status)
               VALUES (?, ?, ?, ?, ?, ?);""",
            INITIAL_INVENTORY_SEED
        )

    conn.commit()
    conn.close()
    print("[Init] Database initialization and baseline seeding complete successfully!")


if __name__ == "__main__":
    init_database(force_reset=True)
