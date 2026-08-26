import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Navigation/Sidebar';
import { DashboardView } from './components/Dashboard/DashboardView';
import { AIDetectionView } from './components/AIDetection/AIDetectionView';
import { InventoryView } from './components/Inventory/InventoryView';
import { ReconciliationView } from './components/Reconciliation/ReconciliationView';
import { HistoryView } from './components/History/HistoryView';
import { ModelSettingsView } from './components/Settings/ModelSettingsView';
import { CheckoutModal } from './components/Inventory/CheckoutModal';

import { 
  InventoryItem, 
  ScanRecord, 
  CheckoutLog, 
  OfflineSyncStatus, 
  DetectionSummaryItem 
} from './types/inventory';
import { 
  getInventory, 
  getScanHistory, 
  getCheckoutLogs, 
  getLocations, 
  getOfflineSyncStatus, 
  fetchInventoryFromAPI,
  fetchLocationsFromAPI,
  fetchCheckoutsFromAPI,
  addInventoryItemAPI, 
  updateInventoryItemAPI, 
  deleteInventoryItemAPI, 
  addScanRecord, 
  recordCheckoutAPI, 
  recordReturnAPI, 
  commitScanToInventory, 
  clearSyncQueue 
} from './services/storageService';
import { globalModelDetector } from './services/modelService';
import { soundEffects } from './utils/audio';

export default function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [currentLocation, setCurrentLocation] = useState<string>('Room A');
  const [detectionMode, setDetectionMode] = useState<'webcam' | 'upload'>('webcam');

  // Core Data State
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [checkouts, setCheckouts] = useState<CheckoutLog[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<OfflineSyncStatus>({
    isOnline: true,
    lastSyncTime: new Date().toISOString(),
    pendingChangesCount: 0,
    isSyncing: false
  });

  // Modal states
  const [activeCheckoutItem, setActiveCheckoutItem] = useState<{
    item: InventoryItem;
    action: 'Checkout' | 'Return';
  } | null>(null);

  // Latest detections saved for reconciliation tab
  const [latestDetections, setLatestDetections] = useState<DetectionSummaryItem[]>([]);

  // Refresh all state from REST API & fallback to storage
  const loadData = useCallback(async () => {
    // 1. Initial quick load from local storage
    setInventory(getInventory());
    setScans(getScanHistory());
    setCheckouts(getCheckoutLogs());
    setLocations(getLocations());
    setSyncStatus(getOfflineSyncStatus());

    // 2. Fetch fresh real-data from SQLite REST backend
    try {
      const [apiInv, apiLocs, apiLogs] = await Promise.allSettled([
        fetchInventoryFromAPI(),
        fetchLocationsFromAPI(),
        fetchCheckoutsFromAPI()
      ]);

      if (apiInv.status === 'fulfilled' && apiInv.value.length > 0) {
        setInventory(apiInv.value);
      }
      if (apiLocs.status === 'fulfilled' && apiLocs.value.length > 0) {
        setLocations(apiLocs.value);
      }
      if (apiLogs.status === 'fulfilled' && apiLogs.value.length > 0) {
        setCheckouts(apiLogs.value);
      }
    } catch (e) {
      console.warn('[App] SQLite REST synchronization notice:', e);
    }
  }, []);

  // Initial load & online/offline listeners
  useEffect(() => {
    loadData();

    const handleOnline = () => setSyncStatus(prev => ({ ...prev, isOnline: true }));
    const handleOffline = () => setSyncStatus(prev => ({ ...prev, isOnline: false }));

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadData]);

  // ---------------------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------------------

  const handleConfirmDetection = async (
    location: string,
    rackShelf: string,
    detections: DetectionSummaryItem[],
    source: 'Webcam' | 'Uploaded Image',
    snapshotDataUrl?: string,
    updateMode: 'REPLACE_QUANTITY' | 'ADD_QUANTITY' | 'UPDATE_LAST_SEEN_ONLY' = 'REPLACE_QUANTITY'
  ) => {
    const totalCount = detections.reduce((sum, d) => sum + d.count, 0);

    // Save scan record
    addScanRecord({
      timestamp: new Date().toISOString(),
      location,
      rackShelf,
      source,
      totalObjectsDetected: totalCount,
      status: 'Confirmed',
      reconciled: true,
      detections,
      snapshotDataUrl
    });

    // Update inventory ledger
    commitScanToInventory(location, detections, updateMode);

    // Store for reconciliation comparison
    setLatestDetections(detections);

    // Refresh state from database
    await loadData();
  };

  const handleApplyReconciliation = async (
    location: string,
    adjustments: { label: string; newQuantity: number }[]
  ) => {
    const currentInv = getInventory();
    for (const adj of adjustments) {
      const match = currentInv.find(
        (i) =>
          i.location.toLowerCase() === location.toLowerCase() &&
          (i.name.toLowerCase().includes(adj.label.toLowerCase()) ||
            adj.label.toLowerCase().includes(i.name.toLowerCase()))
      );
      if (match) {
        match.quantity = adj.newQuantity;
        match.lastSeen = new Date().toISOString();
        match.lastDetected = new Date().toISOString();
        await updateInventoryItemAPI(match);
      }
    }
    await loadData();
  };

  const handleManualSync = async () => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    try {
      await fetch('/api/sync/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    } catch {
      // ignore
    }
    setTimeout(() => {
      clearSyncQueue();
      soundEffects.playSuccessChime();
      loadData();
      setSyncStatus((prev) => ({ ...prev, isSyncing: false }));
    }, 500);
  };

  const handleOpenQuickScan = (mode: 'webcam' | 'upload', loc?: string) => {
    if (loc) setCurrentLocation(loc);
    setDetectionMode(mode);
    setCurrentTab('detection');
  };

  const handleOpenReconciliation = (loc?: string, dets?: DetectionSummaryItem[]) => {
    if (loc) setCurrentLocation(loc);
    if (dets) setLatestDetections(dets);
    setCurrentTab('reconciliation');
  };

  const totalItemsCount = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const isDemoMode = globalModelDetector.getConfig().isDemoMode;

  return (
    <div className="flex h-screen bg-[#f1f5f9] font-sans antialiased text-slate-800 overflow-hidden select-none">
      {/* App Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        syncStatus={syncStatus}
        isDemoMode={isDemoMode}
        totalItemsCount={totalItemsCount}
      />

      {/* Main Content Area without top header */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto">
          {currentTab === 'dashboard' && (
            <DashboardView
              inventory={inventory}
              scans={scans}
              checkouts={checkouts}
              locations={locations}
              onNavigateToScan={(mode, loc) => handleOpenQuickScan(mode, loc)}
              onNavigateToInventory={(_filter) => setCurrentTab('inventory')}
              onNavigateToHistory={() => setCurrentTab('history')}
              onNavigateToReconciliation={(loc) => handleOpenReconciliation(loc)}
            />
          )}

          {currentTab === 'detection' && (
            <AIDetectionView
              initialMode={detectionMode}
              selectedLocation={currentLocation}
              onSelectLocation={setCurrentLocation}
              locations={locations}
              onConfirmDetection={handleConfirmDetection}
              onOpenReconciliation={(loc, dets) => handleOpenReconciliation(loc, dets)}
              inventory={inventory}
            />
          )}

          {currentTab === 'inventory' && (
            <InventoryView
              inventory={inventory}
              locations={locations}
              onAddItem={async (newItem) => {
                await addInventoryItemAPI(newItem);
                await loadData();
              }}
              onUpdateItem={async (updatedItem) => {
                await updateInventoryItemAPI(updatedItem);
                await loadData();
              }}
              onDeleteItem={async (id) => {
                await deleteInventoryItemAPI(id);
                await loadData();
              }}
              onOpenCheckout={(item, action) => {
                setActiveCheckoutItem({ item, action });
              }}
            />
          )}

          {currentTab === 'reconciliation' && (
            <ReconciliationView
              locations={locations}
              selectedLocation={currentLocation}
              onSelectLocation={setCurrentLocation}
              inventory={inventory}
              latestDetections={latestDetections}
              onApplyReconciliation={handleApplyReconciliation}
              onNavigateToScan={(loc) => handleOpenQuickScan('webcam', loc)}
            />
          )}

          {currentTab === 'history' && (
            <HistoryView
              scans={scans}
              onOpenReconciliation={(loc) => handleOpenReconciliation(loc)}
            />
          )}

          {currentTab === 'settings' && (
            <ModelSettingsView
              syncStatus={syncStatus}
              onRefreshData={loadData}
            />
          )}
        </main>
      </div>

      {/* Custody Checkout & Return Modal */}
      {activeCheckoutItem && (
        <CheckoutModal
          item={activeCheckoutItem.item}
          initialAction={activeCheckoutItem.action}
          checkoutLogs={checkouts}
          onClose={() => setActiveCheckoutItem(null)}
          onConfirmCheckout={async (itemId, qty, responsible, expectedDate, notes, team, user) => {
            await recordCheckoutAPI(itemId, qty, responsible, expectedDate, notes, team, user);
            await loadData();
          }}
          onConfirmReturn={async (itemId, qty, condition, notes) => {
            await recordReturnAPI(itemId, qty, condition, notes);
            await loadData();
          }}
        />
      )}
    </div>
  );
}
