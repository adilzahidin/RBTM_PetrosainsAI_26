export type UnitType = 'individual' | 'pack' | 'box' | 'set' | 'roll';

export type AssetType = 'Consumable' | 'Non-Consumable';

export type InventoryStatus = 
  | 'Available'
  | 'Checked Out'
  | 'Missing'
  | 'Lost'
  | 'Damaged'
  | 'Under Maintenance'
  | 'Disposed';

export type ItemCategory = 
  | 'IT Equipment'
  | 'Office Furniture'
  | 'Lab Gear'
  | 'Tools & Hardware'
  | 'Electronics'
  | 'Electronics & Robotics'
  | 'Laboratory & Science Supplies'
  | 'Craft Materials & STEM Kits'
  | 'Stationery'
  | 'Safety Gear'
  | string;

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  assetType: AssetType;
  quantity: number; // Available quantity
  expectedQuantity: number;
  checkedOutQuantity: number;
  unitType: UnitType;
  location: string;
  rackShelf: string;
  status: InventoryStatus;
  team: string; // Responsible team (never unassigned)
  currentUser: string; // Current user / custodian responsible
  lastSeen: string; // ISO string representing when item was last seen
  lastCheckout?: string; // ISO string for non-consumable items
  notes?: string;
  imageUrl?: string;
  minThreshold?: number;
  responsibleUserOrTeam?: string; // Backwards compatibility alias
  lastDetected?: string; // Backwards compatibility alias
}

export interface BoundingBox {
  id: string;
  label: string;
  confidence: number;
  x: number; // percentage (0 to 1) or normalized relative coordinates
  y: number;
  width: number;
  height: number;
  color?: string;
  needsReview?: boolean; // True when confidence < confidenceThreshold
}

export interface DetectionSummaryItem {
  id: string;
  label: string;
  count: number; // User-confirmed quantity
  aiCount?: number; // Original AI-detected quantity
  confidenceAvg: number;
  unitType: UnitType;
  boxes: BoundingBox[];
  customName?: string;
  needsReview?: boolean;
  isManuallyAdded?: boolean;
  isManuallyAdjusted?: boolean;
}

export interface ScanRecord {
  id: string;
  scanNumber: number;
  timestamp: string;
  location: string;
  rackShelf?: string;
  source: 'Webcam' | 'Uploaded Image';
  totalObjectsDetected: number;
  detections: DetectionSummaryItem[];
  snapshotDataUrl?: string;
  notes?: string;
  status: 'Confirmed' | 'Pending Review' | 'Discarded';
  reconciled: boolean;
}

export interface CheckoutLog {
  id: string;
  itemId: string;
  itemName: string;
  assetType?: AssetType;
  action: 'Checkout' | 'Return';
  quantity: number;
  responsibleParty: string;
  team?: string;
  currentUser?: string;
  timestamp: string;
  expectedReturnDate?: string;
  returnedCondition?: 'Good' | 'Damaged' | 'Needs Repair';
  notes?: string;
}

export interface ModelConfig {
  modelPath: string;
  isDemoMode: boolean;
  confidenceThreshold: number;
  nmsThreshold: number;
  inputWidth: number;
  inputHeight: number;
  labels: string[];
  categoryMap?: Record<string, string>;
  maxDetections: number;
}

export interface OfflineSyncStatus {
  isOnline: boolean;
  lastSyncTime: string;
  pendingChangesCount: number;
  isSyncing: boolean;
}

