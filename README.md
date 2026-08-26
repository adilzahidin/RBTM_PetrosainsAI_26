# Petrosains AI Innovator Challenge: Multi-Store Inventory Management System

An automated, full-stack inventory management system integrating **Computer Vision (YOLO) detection ingestion**, a **transaction-safe SQLite database**, **offline-resilient sync queuing**, and an interactive **React/Vite web application dashboard**.

---

## 📐 Project Architecture

```
                      +----------------------------------+
                      |    React 19 Frontend (Vite)     |
                      |  (Dashboard, Detection, Sync)    |
                      +----------------------------------+
                                       ^
                                       | REST API
                                       v
                      +----------------------------------+
                      |     Express.js Server (Node)     |
                      |          (server.ts)             |
                      +----------------------------------+
                                       ^
                                       | Python Subprocess Call
                                       v
                      +----------------------------------+
                      |     Python DB Bridge Engine      |
                      |  (api_db.py & inventory_manager) |
                      +----------------------------------+
                                       ^
                                       | SQLite Connections
                                       v
                      +----------------------------------+
                      |  SQLite DB (inventory_system.db) |
                      +----------------------------------+
```

---

## 📁 Directory Overview

* **`inventory-management-system (1)/`**: The active full-stack web application directory containing:
  * `server.ts`: Express API server bridging web requests to Python scripts.
  * `api_db.py`: Database query service & CRUD handler.
  * `init_db.py`: Database schema creation and baseline seeding script.
  * `inventory_manager.py`: CV detection batch ingestion, confidence scoring, and sync recovery.
  * `src/`: React 19 UI components (Dashboard, Detection upload, Reconciliation, History, Settings).
* **`old db_codes/`**: Standalone reference Python backend module containing initialization, transaction logic, and test suites.
* **`database_schema.md`**: Full relational schema documentation and Entity-Relationship (ER) diagram.
* **`AI Innovator Challenge/`**: Media folders containing inventory photos used for testing image detection.

---

## ⚡ Quick Start: How to Run the App

### Prerequisites
* **Node.js**: v18.0.0 or higher
* **Python**: v3.9 or higher

---

### Step 1: Start the Full-Stack Web Application

1. Open your terminal or Command Prompt.
2. Navigate into the application directory:
   ```bash
   cd "inventory-management-system (1)"
   ```
3. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

> ⚠️ **Windows PowerShell Execution Policy Note:**
> If PowerShell blocks `npm` with a script error, run the command using Command Prompt or prepend `cmd /c`:
> ```cmd
> cmd /c "npm run dev"
> ```

5. Open your browser and navigate to:
   👉 **http://localhost:3000**

---

### Step 2: Running Standalone Python Backend & Tests (Optional)

If you wish to test database operations or reset the database independently of the web server:

1. Navigate to the `old db_codes/` or `inventory-management-system (1)/` directory:
   ```bash
   cd old db_codes
   ```
2. Reset and seed the SQLite database:
   ```bash
   python init_db.py
   ```
3. Run the automated test suite:
   ```bash
   python test_db.py
   ```

---

## 🗄️ Database & Offline Features

* **Embedded SQLite Database**: No external database server (PostgreSQL/MySQL) setup is required. All data is persisted in `inventory_system.db`.
* **Multi-Store Management**: Tracks stock levels across 4 stores (Main Retail Hub, Suburban Outlet, Remote Warehouse Alpha, Field Operations Unit).
* **Offline Resilience**: Stores 3 and 4 support offline mode. Detections recorded while offline are buffered in `sync_queue` and can be reconciled once connectivity is restored.
