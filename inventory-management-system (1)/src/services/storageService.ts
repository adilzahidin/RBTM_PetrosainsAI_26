/**
 * @file storageService.ts
 * @description Local persistent storage, SQLite REST API bridge, seed data, offline sync queue,
 * checkout management, and inventory reconciliation engine.
 */

import {
  InventoryItem,
  ScanRecord,
  CheckoutLog,
  OfflineSyncStatus,
  DetectionSummaryItem
} from '../types/inventory';

const STORAGE_KEY_INVENTORY = 'ai_inv_items_v1';
const STORAGE_KEY_SCANS = 'ai_inv_scans_v1';
const STORAGE_KEY_CHECKOUTS = 'ai_inv_checkouts_v1';
const STORAGE_KEY_OFFLINE_QUEUE = 'ai_inv_offline_queue_v1';
const STORAGE_KEY_LAST_SYNC = 'ai_inv_last_sync_v1';
const STORAGE_KEY_LOCATIONS = 'ai_inv_locations_v1';

export const DEFAULT_LOCATIONS = [
  'Room A',
  'Room B',
  'Laboratory',
  'Computer Lab',
  'Office',
  'Storage Room'
];

export const DEFAULT_TEAMS = [
  'Hardware Team',
  'IT Operations',
  'Engineering Core',
  'Logistics Team',
  'Lab Research Group',
  'Facilities & Safety',
  'Craft & Design'
];

export const INITIAL_INVENTORY_ITEMS: InventoryItem[] = [
  {
    id: 'item-1-1',
    sku: 'C006',
    name: 'Air Clay Craft Modeling Set',
    category: 'Craft Materials & STEM Kits',
    assetType: 'Consumable',
    quantity: 45,
    expectedQuantity: 50,
    checkedOutQuantity: 0,
    unitType: 'box',
    location: 'Room A',
    rackShelf: 'Rack 1 - Shelf C',
    status: 'Available',
    team: 'Craft & Design',
    currentUser: 'Sarah Lin',
    lastSeen: new Date(Date.now() - 3600000 * 2).toISOString(),
    minThreshold: 5,
    notes: 'Non-toxic lightweight air-dry clay set for rapid prototyping.'
  },
  {
    id: 'item-1-2',
    sku: 'ELE-ARD-001',
    name: 'Arduino Uno Rev3 Microcontroller',
    category: 'Electronics & Robotics',
    assetType: 'Non-Consumable',
    quantity: 10,
    expectedQuantity: 12,
    checkedOutQuantity: 2,
    unitType: 'individual',
    location: 'Room A',
    rackShelf: 'Rack 1 - Shelf A',
    status: 'Checked Out',
    team: 'Hardware Team',
    currentUser: 'Marcus Brody',
    lastSeen: new Date(Date.now() - 3600000 * 3).toISOString(),
    lastCheckout: new Date(Date.now() - 86400000 * 2).toISOString(),
    minThreshold: 5,
    notes: 'Official ATmega328P development board.'
  },
  {
    id: 'item-1-3',
    sku: 'ELE-RES-10K',
    name: '10k Ohm Resistor Pack (100pk)',
    category: 'Electronics & Robotics',
    assetType: 'Consumable',
    quantity: 200,
    expectedQuantity: 200,
    checkedOutQuantity: 0,
    unitType: 'pack',
    location: 'Room A',
    rackShelf: 'Rack 2 - Shelf B',
    status: 'Available',
    team: 'Hardware Team',
    currentUser: 'David Chen',
    lastSeen: new Date(Date.now() - 3600000 * 4).toISOString(),
    minThreshold: 20,
    notes: '1/4W Metal film resistors with 1% tolerance.'
  },
  {
    id: 'item-1-5',
    sku: 'LAB-TUB-100',
    name: 'Glass Test Tubes (Pack of 50)',
    category: 'Laboratory & Science Supplies',
    assetType: 'Consumable',
    quantity: 80,
    expectedQuantity: 100,
    checkedOutQuantity: 0,
    unitType: 'pack',
    location: 'Room A',
    rackShelf: 'Bench 01 - Rack A',
    status: 'Available',
    team: 'Lab Research Group',
    currentUser: 'Dr. Vance',
    lastSeen: new Date(Date.now() - 3600000 * 6).toISOString(),
    minThreshold: 10,
    notes: 'Rimless borosilicate glass tubes 16x150mm.'
  }
];

export const INITIAL_SCANS: ScanRecord[] = [
  {
    id: 'scan-1024',
    scanNumber: 1024,
    timestamp: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    location: 'Room A',
    rackShelf: 'Rack 1 - Shelf A',
    source: 'Webcam',
    totalObjectsDetected: 14,
    status: 'Confirmed',
    reconciled: true,
    detections: [
      { id: 'd-1', label: 'Air Clay', count: 4, confidenceAvg: 0.94, unitType: 'box', boxes: [] },
      { id: 'd-2', label: 'Arduino Uno', count: 6, confidenceAvg: 0.96, unitType: 'individual', boxes: [] },
      { id: 'd-3', label: 'Test Tubes', count: 4, confidenceAvg: 0.89, unitType: 'pack', boxes: [] },
    ],
    notes: 'Automated audit with SQLite backend sync.'
  }
];

export const INITIAL_CHECKOUT_LOGS: CheckoutLog[] = [
  {
    id: 'chk-1',
    itemId: 'item-1-2',
    itemName: 'Arduino Uno Rev3 Microcontroller',
    action: 'Checkout',
    quantity: 2,
    responsibleParty: 'Hardware Team (Marcus Brody)',
    team: 'Hardware Team',
    currentUser: 'Marcus Brody',
    timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
    expectedReturnDate: new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0],
    notes: 'Prototype microcontroller assigned for testing.'
  }
];

// -----------------------------------------------------------------------------------------
// Asynchronous REST API Data Service
// -----------------------------------------------------------------------------------------

export async function fetchInventoryFromAPI(location: string = 'ALL'): Promise<InventoryItem[]> {
  try {
    const url = location && location !== 'ALL' 
      ? `/api/inventory?location=${encodeURIComponent(location)}`
      : '/api/inventory';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data: InventoryItem[] = await res.json();
    saveInventory(data);
    return data;
  } catch (err) {
    console.warn('[API] Could not fetch from REST API, using cached data:', err);
    return getInventory();
  }
}

export async function fetchLocationsFromAPI(): Promise<string[]> {
  try {
    const res = await fetch('/api/locations');
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data: string[] = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      localStorage.setItem(STORAGE_KEY_LOCATIONS, JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[API] Could not fetch locations from REST API:', err);
  }
  return getLocations();
}

export async function fetchCheckoutsFromAPI(): Promise<CheckoutLog[]> {
  try {
    const res = await fetch('/api/checkouts');
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data: CheckoutLog[] = await res.json();
    saveCheckoutLogs(data);
    return data;
  } catch (err) {
    console.warn('[API] Could not fetch checkouts from REST API:', err);
    return getCheckoutLogs();
  }
}

export async function addInventoryItemAPI(item: Omit<InventoryItem, 'id'>): Promise<InventoryItem> {
  try {
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (res.ok) {
      const result = await res.json();
      const createdItem: InventoryItem = {
        ...item,
        id: result.id || `item-${Date.now()}`
      };
      const items = getInventory();
      items.unshift(createdItem);
      saveInventory(items);
      return createdItem;
    }
  } catch (err) {
    console.warn('[API] Backend unreachable, adding to local cache:', err);
  }
  return addInventoryItem(item);
}

export async function updateInventoryItemAPI(updatedItem: InventoryItem): Promise<void> {
  try {
    await fetch(`/api/inventory/${encodeURIComponent(updatedItem.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedItem),
    });
  } catch (err) {
    console.warn('[API] Backend unreachable for update:', err);
  }
  updateInventoryItem(updatedItem);
}

export async function deleteInventoryItemAPI(id: string): Promise<void> {
  try {
    await fetch(`/api/inventory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    console.warn('[API] Backend unreachable for delete:', err);
  }
  deleteInventoryItem(id);
}

export async function recordCheckoutAPI(
  itemId: string,
  quantity: number,
  responsibleParty: string,
  expectedReturnDate?: string,
  notes?: string,
  team?: string,
  currentUser?: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId,
        action: 'Checkout',
        quantity,
        responsibleParty,
        expectedReturnDate,
        notes,
        team,
        currentUser
      }),
    });
    if (res.ok) {
      recordCheckout(itemId, quantity, responsibleParty, expectedReturnDate, notes, team, currentUser);
      return true;
    }
  } catch (err) {
    console.warn('[API] Fallback to local checkout:', err);
  }
  return recordCheckout(itemId, quantity, responsibleParty, expectedReturnDate, notes, team, currentUser);
}

export async function recordReturnAPI(
  itemId: string,
  returnedQuantity: number,
  condition: 'Good' | 'Damaged' | 'Needs Repair',
  notes?: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId,
        action: 'Return',
        quantity: returnedQuantity,
        responsibleParty: 'Store Return',
        returnedCondition: condition,
        notes
      }),
    });
    if (res.ok) {
      recordReturn(itemId, returnedQuantity, condition, notes);
      return true;
    }
  } catch (err) {
    console.warn('[API] Fallback to local return:', err);
  }
  return recordReturn(itemId, returnedQuantity, condition, notes);
}

// -----------------------------------------------------------------------------------------
// Synchronous Local Storage Helper Methods
// -----------------------------------------------------------------------------------------

export function getInventory(): InventoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_INVENTORY);
    if (!raw) {
      saveInventory(INITIAL_INVENTORY_ITEMS);
      return INITIAL_INVENTORY_ITEMS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_INVENTORY_ITEMS;
  }
}

export function saveInventory(items: InventoryItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_INVENTORY, JSON.stringify(items));
    recordOfflineMutation({ type: 'UPDATE_INVENTORY', timestamp: new Date().toISOString() });
  } catch (err) {
    console.error('Failed to save inventory to localStorage', err);
  }
}

export function addInventoryItem(item: Omit<InventoryItem, 'id'>): InventoryItem {
  const items = getInventory();
  const newItem: InventoryItem = {
    ...item,
    id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  };
  items.unshift(newItem);
  saveInventory(items);
  return newItem;
}

export function updateInventoryItem(updatedItem: InventoryItem): void {
  const items = getInventory();
  const index = items.findIndex(i => i.id === updatedItem.id);
  if (index !== -1) {
    items[index] = updatedItem;
    saveInventory(items);
  }
}

export function deleteInventoryItem(id: string): void {
  const items = getInventory();
  const filtered = items.filter(i => i.id !== id);
  saveInventory(filtered);
}

// -----------------------------------------------------------------------------------------
// Scans & History
// -----------------------------------------------------------------------------------------

export function getScanHistory(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCANS);
    if (!raw) {
      saveScanHistory(INITIAL_SCANS);
      return INITIAL_SCANS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_SCANS;
  }
}

export function saveScanHistory(scans: ScanRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SCANS, JSON.stringify(scans));
  } catch (err) {
    console.error('Failed to save scan history', err);
  }
}

export function addScanRecord(record: Omit<ScanRecord, 'id' | 'scanNumber'>): ScanRecord {
  const scans = getScanHistory();
  const maxScanNum = scans.reduce((max, s) => Math.max(max, s.scanNumber || 1000), 1000);
  const newRecord: ScanRecord = {
    ...record,
    id: `scan-${Date.now()}`,
    scanNumber: maxScanNum + 1,
  };
  scans.unshift(newRecord);
  saveScanHistory(scans);
  return newRecord;
}

// -----------------------------------------------------------------------------------------
// Checkouts & Returns
// -----------------------------------------------------------------------------------------

export function getCheckoutLogs(): CheckoutLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHECKOUTS);
    if (!raw) {
      saveCheckoutLogs(INITIAL_CHECKOUT_LOGS);
      return INITIAL_CHECKOUT_LOGS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_CHECKOUT_LOGS;
  }
}

export function saveCheckoutLogs(logs: CheckoutLog[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CHECKOUTS, JSON.stringify(logs));
  } catch (err) {
    console.error('Failed to save checkout logs', err);
  }
}

export function recordCheckout(
  itemId: string,
  quantity: number,
  responsibleParty: string,
  expectedReturnDate?: string,
  notes?: string,
  team?: string,
  currentUser?: string
): boolean {
  const items = getInventory();
  const item = items.find(i => i.id === itemId);
  if (!item) return false;

  if (quantity > item.quantity) {
    return false;
  }

  const nowIso = new Date().toISOString();
  const assignedTeam = team || item.team || 'Hardware Team';
  const assignedUser = currentUser || responsibleParty || item.currentUser || 'Staff';

  item.quantity = Math.max(0, item.quantity - quantity);
  item.checkedOutQuantity = (item.checkedOutQuantity || 0) + quantity;
  item.team = assignedTeam;
  item.currentUser = assignedUser;
  item.responsibleUserOrTeam = `${assignedTeam} (${assignedUser})`;

  if (item.assetType === 'Non-Consumable') {
    item.lastCheckout = nowIso;
    if (item.quantity === 0) {
      item.status = 'Checked Out';
    }
  }

  saveInventory(items);

  const logs = getCheckoutLogs();
  logs.unshift({
    id: `chk-${Date.now()}`,
    itemId: item.id,
    itemName: item.name,
    assetType: item.assetType,
    action: 'Checkout',
    quantity,
    responsibleParty: `${assignedTeam} - ${assignedUser}`,
    team: assignedTeam,
    currentUser: assignedUser,
    timestamp: nowIso,
    expectedReturnDate,
    notes
  });
  saveCheckoutLogs(logs);

  return true;
}

export function recordReturn(
  itemId: string,
  returnedQuantity: number,
  condition: 'Good' | 'Damaged' | 'Needs Repair',
  notes?: string
): boolean {
  const items = getInventory();
  const item = items.find(i => i.id === itemId);
  if (!item) return false;

  const actualReturnQty = Math.min(returnedQuantity, item.checkedOutQuantity || 0);
  item.quantity = item.quantity + actualReturnQty;
  item.checkedOutQuantity = Math.max(0, (item.checkedOutQuantity || 0) - actualReturnQty);

  if (item.checkedOutQuantity === 0 && item.status === 'Checked Out') {
    item.status = condition === 'Good' ? 'Available' : condition === 'Damaged' ? 'Damaged' : 'Under Maintenance';
  } else if (condition === 'Damaged') {
    item.status = 'Damaged';
  } else if (condition === 'Needs Repair') {
    item.status = 'Under Maintenance';
  }

  saveInventory(items);

  const logs = getCheckoutLogs();
  logs.unshift({
    id: `ret-${Date.now()}`,
    itemId: item.id,
    itemName: item.name,
    assetType: item.assetType,
    action: 'Return',
    quantity: actualReturnQty,
    responsibleParty: `${item.team} - ${item.currentUser}`,
    team: item.team,
    currentUser: item.currentUser,
    timestamp: new Date().toISOString(),
    returnedCondition: condition,
    notes
  });
  saveCheckoutLogs(logs);

  return true;
}

// -----------------------------------------------------------------------------------------
// Reconciliation Engine
// -----------------------------------------------------------------------------------------

export interface ReconciliationRow {
  label: string;
  itemId?: string;
  existingItem?: InventoryItem;
  expected: number;
  detected: number;
  difference: number;
  status: 'Match' | 'Missing' | 'Surplus' | 'Uncataloged';
  unitType: string;
  location: string;
}

export function generateReconciliation(
  location: string,
  detections: DetectionSummaryItem[]
): ReconciliationRow[] {
  const inventory = getInventory().filter(i => i.location.toLowerCase() === location.toLowerCase());
  const rows: ReconciliationRow[] = [];
  const matchedLabels = new Set<string>();

  for (const invItem of inventory) {
    const det = detections.find(d => 
      invItem.name.toLowerCase().includes(d.label.toLowerCase()) ||
      d.label.toLowerCase().includes(invItem.name.toLowerCase())
    );

    const detectedCount = det ? det.count : 0;
    const expected = invItem.quantity;
    const diff = detectedCount - expected;

    let status: 'Match' | 'Missing' | 'Surplus' | 'Uncataloged' = 'Match';
    if (diff < 0) status = 'Missing';
    else if (diff > 0) status = 'Surplus';

    rows.push({
      label: invItem.name,
      itemId: invItem.id,
      existingItem: invItem,
      expected,
      detected: detectedCount,
      difference: diff,
      status,
      unitType: invItem.unitType,
      location: invItem.location
    });

    if (det) {
      matchedLabels.add(det.label);
    }
  }

  for (const det of detections) {
    if (!matchedLabels.has(det.label)) {
      rows.push({
        label: det.label,
        expected: 0,
        detected: det.count,
        difference: det.count,
        status: 'Uncataloged',
        unitType: det.unitType,
        location
      });
    }
  }

  return rows;
}

export function commitScanToInventory(
  location: string,
  detections: DetectionSummaryItem[],
  updateMode: 'REPLACE_QUANTITY' | 'ADD_QUANTITY' | 'UPDATE_LAST_SEEN_ONLY' = 'REPLACE_QUANTITY'
): { updatedCount: number; newCount: number } {
  const items = getInventory();
  let updatedCount = 0;
  let newCount = 0;
  const now = new Date().toISOString();

  detections.forEach((det) => {
    let match = items.find(i => 
      i.location.toLowerCase() === location.toLowerCase() && 
      (i.name.toLowerCase().includes(det.label.toLowerCase()) || det.label.toLowerCase().includes(i.name.toLowerCase()))
    );

    if (match) {
      match.lastSeen = now;
      match.lastDetected = now;
      match.location = location;
      if (updateMode === 'REPLACE_QUANTITY') {
        match.quantity = det.count;
      } else if (updateMode === 'ADD_QUANTITY') {
        match.quantity += det.count;
      }
      updatedCount++;
    } else {
      const newItem: InventoryItem = {
        id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        sku: `AUTO-${det.label.toUpperCase().replace(/\s+/g, '-').slice(0, 6)}-${Math.floor(Math.random() * 900 + 100)}`,
        name: det.label,
        category: 'IT Equipment',
        assetType: 'Non-Consumable',
        quantity: det.count,
        expectedQuantity: det.count,
        checkedOutQuantity: 0,
        unitType: det.unitType,
        location,
        rackShelf: 'Zone Auto-Detected',
        status: 'Available',
        team: 'Hardware Team',
        currentUser: 'Marcus Brody',
        lastSeen: now,
        lastDetected: now,
        notes: 'Auto-added via AI YOLO scan.'
      };
      items.unshift(newItem);
      newCount++;
    }
  });

  saveInventory(items);
  return { updatedCount, newCount };
}

// -----------------------------------------------------------------------------------------
// Locations Management
// -----------------------------------------------------------------------------------------

export function getLocations(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOCATIONS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_LOCATIONS, JSON.stringify(DEFAULT_LOCATIONS));
      return DEFAULT_LOCATIONS;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_LOCATIONS;
  }
}

export function addLocation(newLoc: string): string[] {
  const locs = getLocations();
  const trimmed = newLoc.trim();
  if (trimmed && !locs.includes(trimmed)) {
    locs.push(trimmed);
    localStorage.setItem(STORAGE_KEY_LOCATIONS, JSON.stringify(locs));
  }
  return locs;
}

// -----------------------------------------------------------------------------------------
// Offline Management & Sync Queue
// -----------------------------------------------------------------------------------------

interface OfflineMutation {
  type: string;
  timestamp: string;
}

function recordOfflineMutation(mutation: OfflineMutation) {
  try {
    const queue: OfflineMutation[] = JSON.parse(localStorage.getItem(STORAGE_KEY_OFFLINE_QUEUE) || '[]');
    queue.push(mutation);
    localStorage.setItem(STORAGE_KEY_OFFLINE_QUEUE, JSON.stringify(queue));
  } catch (e) {
    console.error(e);
  }
}

export function getOfflineSyncStatus(): OfflineSyncStatus {
  const isOnline = navigator.onLine;
  const queue: OfflineMutation[] = JSON.parse(localStorage.getItem(STORAGE_KEY_OFFLINE_QUEUE) || '[]');
  const lastSyncTime = localStorage.getItem(STORAGE_KEY_LAST_SYNC) || new Date().toISOString();

  return {
    isOnline,
    lastSyncTime,
    pendingChangesCount: queue.length,
    isSyncing: false
  };
}

export function clearSyncQueue(): void {
  localStorage.setItem(STORAGE_KEY_OFFLINE_QUEUE, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEY_LAST_SYNC, new Date().toISOString());
}

export function exportInventoryJSON(): string {
  const data = {
    inventory: getInventory(),
    scans: getScanHistory(),
    checkouts: getCheckoutLogs(),
    locations: getLocations(),
    exportDate: new Date().toISOString(),
    version: '2.0',
    backend: 'SQLite / REST API'
  };
  return JSON.stringify(data, null, 2);
}

export function importInventoryJSON(jsonStr: string): boolean {
  try {
    const data = JSON.parse(jsonStr);
    if (data.inventory && Array.isArray(data.inventory)) {
      saveInventory(data.inventory);
    }
    if (data.scans && Array.isArray(data.scans)) {
      saveScanHistory(data.scans);
    }
    if (data.checkouts && Array.isArray(data.checkouts)) {
      saveCheckoutLogs(data.checkouts);
    }
    if (data.locations && Array.isArray(data.locations)) {
      localStorage.setItem(STORAGE_KEY_LOCATIONS, JSON.stringify(data.locations));
    }
    return true;
  } catch (err) {
    console.error('Failed to import JSON', err);
    return false;
  }
}

export function resetToFactoryDefault(): void {
  saveInventory(INITIAL_INVENTORY_ITEMS);
  saveScanHistory(INITIAL_SCANS);
  saveCheckoutLogs(INITIAL_CHECKOUT_LOGS);
  localStorage.setItem(STORAGE_KEY_LOCATIONS, JSON.stringify(DEFAULT_LOCATIONS));
  clearSyncQueue();
}
