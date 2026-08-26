"""
api_db.py
Database API & Query Service bridging SQLite to the Web Application.
Provides full CRUD, transactions, checkout/return logs, and inventory state.
"""

import sqlite3
import json
import sys
import os
from typing import Dict, Any, List, Optional
from init_db import get_db_connection, DB_PATH

def row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {key: row[key] for key in row.keys()}

def get_inventory(location: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = """
    SELECT 
        si.store_id,
        s.store_name AS location,
        p.product_id,
        p.sku,
        p.product_name AS name,
        c.category_name AS category,
        p.asset_type AS assetType,
        p.unit_type AS unitType,
        si.quantity,
        si.expected_quantity AS expectedQuantity,
        si.checked_out_quantity AS checkedOutQuantity,
        p.rack_shelf AS rackShelf,
        si.status,
        p.team,
        p.current_user AS currentUser,
        p.min_threshold AS minThreshold,
        p.notes,
        p.unit_price AS unitPrice,
        p.image_folder AS imageFolder,
        si.last_seen AS lastSeen,
        si.last_checkout AS lastCheckout,
        si.last_synced_at AS lastSyncedAt
    FROM store_inventory si
    JOIN products p ON si.product_id = p.product_id
    JOIN categories c ON p.category_id = c.category_id
    JOIN stores s ON si.store_id = s.store_id
    """
    params = []
    if location and location != "ALL":
        query += " WHERE s.store_name = ?"
        params.append(location)
    
    query += " ORDER BY p.product_name ASC;"
    
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()
    
    items = []
    for r in rows:
        item = row_to_dict(r)
        item["id"] = f"item-{item['store_id']}-{item['product_id']}"
        # Set default lastSeen if None
        if not item.get("lastSeen"):
            item["lastSeen"] = item.get("lastSyncedAt")
        items.append(item)
    return items

def get_item_by_id(item_id: str) -> Optional[Dict[str, Any]]:
    # ID format: item-{store_id}-{product_id}
    parts = item_id.split("-")
    if len(parts) >= 3 and parts[0] == "item":
        try:
            store_id = int(parts[1])
            product_id = int(parts[2])
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("""
            SELECT 
                si.store_id,
                s.store_name AS location,
                p.product_id,
                p.sku,
                p.product_name AS name,
                c.category_name AS category,
                p.asset_type AS assetType,
                p.unit_type AS unitType,
                si.quantity,
                si.expected_quantity AS expectedQuantity,
                si.checked_out_quantity AS checkedOutQuantity,
                p.rack_shelf AS rackShelf,
                si.status,
                p.team,
                p.current_user AS currentUser,
                p.min_threshold AS minThreshold,
                p.notes,
                p.unit_price AS unitPrice,
                p.image_folder AS imageFolder,
                si.last_seen AS lastSeen,
                si.last_checkout AS lastCheckout
            FROM store_inventory si
            JOIN products p ON si.product_id = p.product_id
            JOIN categories c ON p.category_id = c.category_id
            JOIN stores s ON si.store_id = s.store_id
            WHERE si.store_id = ? AND si.product_id = ?;
            """, (store_id, product_id))
            row = cursor.fetchone()
            conn.close()
            if row:
                item = row_to_dict(row)
                item["id"] = item_id
                return item
        except Exception:
            pass
    return None

def add_inventory_item(data: Dict[str, Any]) -> Dict[str, Any]:
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("BEGIN TRANSACTION;")
        
        # 1. Resolve or Create Category
        cat_name = data.get("category", "General")
        cursor.execute("SELECT category_id FROM categories WHERE category_name = ?;", (cat_name,))
        cat_row = cursor.fetchone()
        if cat_row:
            category_id = cat_row["category_id"]
        else:
            cursor.execute("INSERT INTO categories (category_name) VALUES (?);", (cat_name,))
            category_id = cursor.lastrowid

        # 2. Resolve or Create Store
        loc_name = data.get("location", "Room A")
        cursor.execute("SELECT store_id FROM stores WHERE store_name = ?;", (loc_name,))
        store_row = cursor.fetchone()
        if store_row:
            store_id = store_row["store_id"]
        else:
            cursor.execute("INSERT INTO stores (store_name, location_type, sync_status) VALUES (?, 'online', 'online');", (loc_name,))
            store_id = cursor.lastrowid

        # 3. Resolve or Create Product by SKU
        sku = data.get("sku") or f"SKU-{int(os.times().system * 1000)}"
        cursor.execute("SELECT product_id FROM products WHERE sku = ?;", (sku,))
        prod_row = cursor.fetchone()
        
        if prod_row:
            product_id = prod_row["product_id"]
            # Update product master info
            cursor.execute("""
            UPDATE products 
            SET product_name = ?, category_id = ?, asset_type = ?, unit_type = ?, rack_shelf = ?, team = ?, current_user = ?, min_threshold = ?, notes = ?
            WHERE product_id = ?;
            """, (
                data.get("name", "Unnamed Item"),
                category_id,
                data.get("assetType", "Non-Consumable"),
                data.get("unitType", "individual"),
                data.get("rackShelf", "Rack 1 - Shelf A"),
                data.get("team", "Engineering Core"),
                data.get("currentUser", "Ahmad"),
                int(data.get("minThreshold", 5)),
                data.get("notes", ""),
                product_id
            ))
        else:
            cursor.execute("""
            INSERT INTO products (sku, product_name, category_id, unit_price, asset_type, unit_type, rack_shelf, team, current_user, min_threshold, notes, image_folder)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """, (
                sku,
                data.get("name", "Unnamed Item"),
                category_id,
                float(data.get("unitPrice", 0.0)),
                data.get("assetType", "Non-Consumable"),
                data.get("unitType", "individual"),
                data.get("rackShelf", "Rack 1 - Shelf A"),
                data.get("team", "Engineering Core"),
                data.get("currentUser", "Ahmad"),
                int(data.get("minThreshold", 5)),
                data.get("notes", ""),
                data.get("imageFolder", "")
            ))
            product_id = cursor.lastrowid

        # 4. Upsert Store Inventory
        qty = int(data.get("quantity", 0))
        expected_qty = int(data.get("expectedQuantity", qty))
        checked_out_qty = int(data.get("checkedOutQuantity", 0))
        status = data.get("status", "Available")
        
        cursor.execute("""
        INSERT INTO store_inventory (store_id, product_id, quantity, expected_quantity, checked_out_quantity, status, last_seen, last_synced_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT(store_id, product_id) DO UPDATE SET
            quantity = excluded.quantity,
            expected_quantity = excluded.expected_quantity,
            checked_out_quantity = excluded.checked_out_quantity,
            status = excluded.status,
            last_seen = CURRENT_TIMESTAMP,
            last_synced_at = CURRENT_TIMESTAMP;
        """, (store_id, product_id, qty, expected_qty, checked_out_qty, status))

        conn.commit()
        return {"success": True, "id": f"item-{store_id}-{product_id}", "store_id": store_id, "product_id": product_id}
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def update_inventory_item(item_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    parts = item_id.split("-")
    if len(parts) < 3 or parts[0] != "item":
        raise ValueError(f"Invalid item ID format: {item_id}")
    
    store_id = int(parts[1])
    product_id = int(parts[2])
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("BEGIN TRANSACTION;")
        
        # 1. Update Category if provided
        cat_name = data.get("category")
        if cat_name:
            cursor.execute("SELECT category_id FROM categories WHERE category_name = ?;", (cat_name,))
            cat_row = cursor.fetchone()
            if cat_row:
                category_id = cat_row["category_id"]
            else:
                cursor.execute("INSERT INTO categories (category_name) VALUES (?);", (cat_name,))
                category_id = cursor.lastrowid
            
            cursor.execute("UPDATE products SET category_id = ? WHERE product_id = ?;", (category_id, product_id))

        # 2. Update Product Details
        cursor.execute("""
        UPDATE products
        SET product_name = COALESCE(?, product_name),
            sku = COALESCE(?, sku),
            asset_type = COALESCE(?, asset_type),
            unit_type = COALESCE(?, unit_type),
            rack_shelf = COALESCE(?, rack_shelf),
            team = COALESCE(?, team),
            current_user = COALESCE(?, current_user),
            min_threshold = COALESCE(?, min_threshold),
            notes = COALESCE(?, notes)
        WHERE product_id = ?;
        """, (
            data.get("name"),
            data.get("sku"),
            data.get("assetType"),
            data.get("unitType"),
            data.get("rackShelf"),
            data.get("team"),
            data.get("currentUser"),
            data.get("minThreshold"),
            data.get("notes"),
            product_id
        ))

        # 3. Update Inventory Quantity & Status
        cursor.execute("""
        UPDATE store_inventory
        SET quantity = COALESCE(?, quantity),
            expected_quantity = COALESCE(?, expected_quantity),
            checked_out_quantity = COALESCE(?, checked_out_quantity),
            status = COALESCE(?, status),
            last_seen = CURRENT_TIMESTAMP
        WHERE store_id = ? AND product_id = ?;
        """, (
            data.get("quantity"),
            data.get("expectedQuantity"),
            data.get("checkedOutQuantity"),
            data.get("status"),
            store_id,
            product_id
        ))

        conn.commit()
        return {"success": True, "id": item_id}
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def delete_inventory_item(item_id: str) -> Dict[str, Any]:
    parts = item_id.split("-")
    if len(parts) < 3 or parts[0] != "item":
        raise ValueError(f"Invalid item ID format: {item_id}")
    
    store_id = int(parts[1])
    product_id = int(parts[2])
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM store_inventory WHERE store_id = ? AND product_id = ?;", (store_id, product_id))
        conn.commit()
        return {"success": True, "deleted_id": item_id}
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def record_checkout_transaction(
    item_id: str,
    action: str, # "Checkout" or "Return"
    quantity: int,
    responsible_party: str,
    expected_return_date: Optional[str] = None,
    notes: Optional[str] = None,
    team: Optional[str] = None,
    current_user: Optional[str] = None,
    returned_condition: Optional[str] = None
) -> Dict[str, Any]:
    parts = item_id.split("-")
    if len(parts) < 3 or parts[0] != "item":
        raise ValueError(f"Invalid item ID format: {item_id}")
    
    store_id = int(parts[1])
    product_id = int(parts[2])
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("BEGIN TRANSACTION;")
        
        cursor.execute("SELECT quantity, checked_out_quantity FROM store_inventory WHERE store_id = ? AND product_id = ?;", (store_id, product_id))
        inv_row = cursor.fetchone()
        if not inv_row:
            raise ValueError(f"Inventory item {item_id} not found.")
        
        current_qty = inv_row["quantity"]
        checked_out_qty = inv_row["checked_out_quantity"]
        
        if action == "Checkout":
            new_qty = max(0, current_qty - quantity)
            new_checked_out = checked_out_qty + quantity
            new_status = "Checked Out" if new_qty == 0 else "Available"
            cursor.execute("""
            UPDATE store_inventory
            SET quantity = ?, checked_out_quantity = ?, status = ?, last_checkout = CURRENT_TIMESTAMP
            WHERE store_id = ? AND product_id = ?;
            """, (new_qty, new_checked_out, new_status, store_id, product_id))
        elif action == "Return":
            new_qty = current_qty + quantity
            new_checked_out = max(0, checked_out_qty - quantity)
            new_status = "Available"
            cursor.execute("""
            UPDATE store_inventory
            SET quantity = ?, checked_out_quantity = ?, status = ?
            WHERE store_id = ? AND product_id = ?;
            """, (new_qty, new_checked_out, new_status, store_id, product_id))
        
        # Insert into checkout_logs
        cursor.execute("""
        INSERT INTO checkout_logs (
            product_id, store_id, action, quantity, responsible_party, team, current_user, expected_return_date, returned_condition, notes, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP);
        """, (
            product_id,
            store_id,
            action,
            quantity,
            responsible_party,
            team or "",
            current_user or "",
            expected_return_date or "",
            returned_condition or "Good",
            notes or ""
        ))
        
        conn.commit()
        return {"success": True, "action": action, "quantity": quantity, "item_id": item_id}
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def get_checkout_logs() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    SELECT 
        cl.log_id AS id,
        p.product_id,
        cl.store_id,
        p.product_name AS itemName,
        p.asset_type AS assetType,
        cl.action,
        cl.quantity,
        cl.responsible_party AS responsibleParty,
        cl.team,
        cl.current_user AS currentUser,
        cl.timestamp,
        cl.expected_return_date AS expectedReturnDate,
        cl.returned_condition AS returnedCondition,
        cl.notes
    FROM checkout_logs cl
    JOIN products p ON cl.product_id = p.product_id
    ORDER BY cl.timestamp DESC;
    """)
    rows = cursor.fetchall()
    conn.close()
    
    logs = []
    for r in rows:
        d = row_to_dict(r)
        d["id"] = f"log-{d['id']}"
        d["itemId"] = f"item-{d['store_id']}-{d['product_id']}"
        logs.append(d)
    return logs

def get_locations() -> List[str]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT store_name FROM stores ORDER BY store_id ASC;")
    rows = cursor.fetchall()
    conn.close()
    return [r["store_name"] for r in rows]

def get_categories() -> List[str]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT category_name FROM categories ORDER BY category_id ASC;")
    rows = cursor.fetchall()
    conn.close()
    return [r["category_name"] for r in rows]

if __name__ == "__main__":
    if len(sys.argv) > 1:
        command = sys.argv[1]
        if command == "get_inventory":
            loc = sys.argv[2] if len(sys.argv) > 2 else None
            print(json.dumps(get_inventory(loc)))
        elif command == "get_locations":
            print(json.dumps(get_locations()))
        elif command == "get_checkouts":
            print(json.dumps(get_checkout_logs()))
        elif command == "add_item":
            raw_data = sys.argv[2]
            print(json.dumps(add_inventory_item(json.loads(raw_data))))
        elif command == "update_item":
            item_id = sys.argv[2]
            raw_data = sys.argv[3]
            print(json.dumps(update_inventory_item(item_id, json.loads(raw_data))))
        elif command == "delete_item":
            item_id = sys.argv[2]
            print(json.dumps(delete_inventory_item(item_id)))
        elif command == "checkout":
            raw_data = sys.argv[2]
            d = json.loads(raw_data)
            print(json.dumps(record_checkout_transaction(
                item_id=d["itemId"],
                action=d["action"],
                quantity=d["quantity"],
                responsible_party=d["responsibleParty"],
                expected_return_date=d.get("expectedReturnDate"),
                notes=d.get("notes"),
                team=d.get("team"),
                current_user=d.get("currentUser"),
                returned_condition=d.get("returnedCondition")
            )))
