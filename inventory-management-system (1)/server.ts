import express from "express";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import { createServer as createViteServer } from "vite";

const execFileAsync = promisify(execFile);
const app = express();
const PORT = 3000;

app.use(express.json());

// Helper to execute Python DB Bridge
async function callPythonBridge(command: string, ...args: string[]): Promise<any> {
  const pythonScript = path.join(process.cwd(), "api_db.py");
  try {
    const { stdout, stderr } = await execFileAsync("python3", [pythonScript, command, ...args], {
      cwd: process.cwd(),
      maxBuffer: 10 * 1024 * 1024,
    });
    if (stderr && !stdout) {
      throw new Error(stderr);
    }
    return JSON.parse(stdout.trim());
  } catch (error: any) {
    console.error(`[Python Bridge Error] command: ${command}`, error);
    throw error;
  }
}

// -----------------------------------------------------------------------------------------
// REST API ROUTES
// -----------------------------------------------------------------------------------------

// 1. Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", backend: "Python/SQLite + Express/Vite", database: "inventory_system.db" });
});

// 2. Locations (Stores)
app.get("/api/locations", async (_req, res) => {
  try {
    const locations = await callPythonBridge("get_locations");
    res.json(locations);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch locations", details: err.message });
  }
});

// 3. Inventory Catalog
app.get("/api/inventory", async (req, res) => {
  try {
    const location = (req.query.location as string) || "ALL";
    const inventory = await callPythonBridge("get_inventory", location);
    res.json(inventory);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch inventory from database", details: err.message });
  }
});

// 4. Add Inventory Item
app.post("/api/inventory", async (req, res) => {
  try {
    const itemData = JSON.stringify(req.body);
    const result = await callPythonBridge("add_item", itemData);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to add inventory item", details: err.message });
  }
});

// 5. Update Inventory Item
app.put("/api/inventory/:id", async (req, res) => {
  try {
    const itemId = req.params.id;
    const itemData = JSON.stringify(req.body);
    const result = await callPythonBridge("update_item", itemId, itemData);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update item", details: err.message });
  }
});

// 6. Delete Inventory Item
app.delete("/api/inventory/:id", async (req, res) => {
  try {
    const itemId = req.params.id;
    const result = await callPythonBridge("delete_item", itemId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to delete item", details: err.message });
  }
});

// 7. Checkout / Return Transaction
app.post("/api/checkout", async (req, res) => {
  try {
    const payload = JSON.stringify(req.body);
    const result = await callPythonBridge("checkout", payload);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Checkout transaction failed", details: err.message });
  }
});

// 8. Checkout Logs
app.get("/api/checkouts", async (_req, res) => {
  try {
    const logs = await callPythonBridge("get_checkouts");
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch checkout logs", details: err.message });
  }
});

// 9. Real Image Resolution & Discovery API (SKU -> Image Files)
app.get("/api/images/:sku", (req, res) => {
  const sku = req.params.sku.trim();
  const normalizedSku = sku.replace(/[^a-zA-Z0-9_-]/g, "_");

  const candidates: string[] = [];

  // Search directories under public
  const searchDirs = [
    path.join(process.cwd(), "public", "images"),
    path.join(process.cwd(), "public", "Craft_Materials_STEM_Kits"),
    path.join(process.cwd(), "public"),
  ];

  function scanDir(dir: string, depth = 0) {
    if (depth > 3 || !fs.existsSync(dir)) return;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          // If directory name matches SKU or contains SKU (e.g. C006_air_clay)
          if (
            entry.name.toLowerCase().includes(sku.toLowerCase()) ||
            entry.name.toLowerCase().includes(normalizedSku.toLowerCase())
          ) {
            const files = fs.readdirSync(fullPath);
            for (const f of files) {
              if (/\.(jpg|jpeg|png|webp|svg)$/i.test(f)) {
                // Generate web-accessible path
                const relPath = path.relative(path.join(process.cwd(), "public"), path.join(fullPath, f));
                candidates.push("/" + relPath.replace(/\\/g, "/"));
              }
            }
          } else {
            scanDir(fullPath, depth + 1);
          }
        } else if (/\.(jpg|jpeg|png|webp|svg)$/i.test(entry.name)) {
          if (
            entry.name.toLowerCase().includes(sku.toLowerCase()) ||
            entry.name.toLowerCase().includes(normalizedSku.toLowerCase())
          ) {
            const relPath = path.relative(path.join(process.cwd(), "public"), fullPath);
            candidates.push("/" + relPath.replace(/\\/g, "/"));
          }
        }
      }
    } catch {
      // ignore read errors
    }
  }

  for (const sDir of searchDirs) {
    scanDir(sDir);
  }

  // De-duplicate
  const uniqueImages = Array.from(new Set(candidates));

  res.json({
    sku,
    images: uniqueImages,
    count: uniqueImages.length,
  });
});

// 10. Process YOLO Computer Vision Detections (Inventory Manager Python Integration)
app.post("/api/detections/process", async (req, res) => {
  try {
    const { store_id = 1, detections = [], min_confidence = 0.75, force_offline = false } = req.body;
    const { stdout, stderr } = await execFileAsync("python3", [
      "-c",
      `
import sys, json
from inventory_manager import process_detection_batch
store_id = int(sys.argv[1])
detections = json.loads(sys.argv[2])
min_conf = float(sys.argv[3])
force_off = sys.argv[4].lower() == 'true'
result = process_detection_batch(store_id, detections, min_conf, force_off)
print(json.dumps(result))
`,
      String(store_id),
      JSON.stringify(detections),
      String(min_confidence),
      String(force_offline),
    ]);
    if (stderr && !stdout) throw new Error(stderr);
    res.json(JSON.parse(stdout.trim()));
  } catch (err: any) {
    res.status(500).json({ error: "Detection processing failed", details: err.message });
  }
});

// 11. Process Offline Sync Queue
app.post("/api/sync/process", async (req, res) => {
  try {
    const store_id = req.body.store_id ? String(req.body.store_id) : "";
    const { stdout, stderr } = await execFileAsync("python3", [
      "-c",
      `
import sys, json
from inventory_manager import process_sync_queue
sid = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] else None
result = process_sync_queue(sid)
print(json.dumps(result))
`,
      store_id,
    ]);
    if (stderr && !stdout) throw new Error(stderr);
    res.json(JSON.parse(stdout.trim()));
  } catch (err: any) {
    res.status(500).json({ error: "Sync recovery failed", details: err.message });
  }
});

// -----------------------------------------------------------------------------------------
// VITE & STATIC FILE SERVING
// -----------------------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Inventory Management Server running on port ${PORT}`);
  });
}

startServer();
