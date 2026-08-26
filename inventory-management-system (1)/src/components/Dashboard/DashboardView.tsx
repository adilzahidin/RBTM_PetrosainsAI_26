import React from 'react';
import { 
  Camera, 
  Upload, 
  Boxes, 
  Layers, 
  Eye, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowUpRight, 
  MapPin, 
  Users, 
  GitCompare,
  TrendingUp,
  Building2,
  PackageCheck
} from 'lucide-react';
import { InventoryItem, ScanRecord, CheckoutLog } from '../../types/inventory';

interface DashboardViewProps {
  inventory: InventoryItem[];
  scans: ScanRecord[];
  checkouts: CheckoutLog[];
  locations: string[];
  onNavigateToScan: (mode: 'webcam' | 'upload', location?: string) => void;
  onNavigateToInventory: (filter?: { location?: string; status?: string }) => void;
  onNavigateToHistory: () => void;
  onNavigateToReconciliation: (location?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  inventory,
  scans,
  checkouts,
  locations,
  onNavigateToScan,
  onNavigateToInventory,
  onNavigateToHistory,
  onNavigateToReconciliation
}) => {
  // Key Metrics
  const totalItemsCount = inventory.reduce((acc, item) => acc + item.quantity, 0);
  const uniqueItemTypesCount = inventory.length;
  
  const lastScan = scans[0];
  const lastScanTimeStr = lastScan
    ? new Date(lastScan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'No scans yet';
  
  const recentDetectionsCount = lastScan ? lastScan.totalObjectsDetected : 0;
  const checkedOutCount = inventory.reduce((acc, item) => acc + (item.checkedOutQuantity || 0), 0);

  // Missing or discrepancy items
  const discrepancyItems = inventory.filter(
    item => item.quantity < item.expectedQuantity || item.status === 'Missing' || item.status === 'Damaged'
  );

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-fadeIn">
      {/* Top Banner / Corporate Hero */}
      <div className="bg-[#1e242b] rounded-xl p-5 md:p-6 text-white border border-slate-700/70 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#005f60]/40 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            YOLO TFLite AI Vision Engine
          </div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">
            Automated Visual Inventory Management System
          </h1>
          <p className="text-slate-300 text-xs leading-relaxed">
            Quantify, audit, and reconcile physical enterprise assets in real time using edge-accelerated YOLO object detection across live laptop camera feeds and high-resolution uploaded imagery.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            id="dashboard-btn-webcam"
            onClick={() => onNavigateToScan('webcam')}
            className="flex items-center gap-2.5 bg-[#005f60] hover:bg-[#004a4b] text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Camera className="w-4 h-4 text-cyan-300" />
            <div className="text-left">
              <span className="text-[10px] text-cyan-200 block uppercase tracking-wider">Real-Time</span>
              <span className="font-bold text-xs">Scan with Webcam</span>
            </div>
          </button>

          <button
            id="dashboard-btn-upload"
            onClick={() => onNavigateToScan('upload')}
            className="flex items-center gap-2.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs px-4 py-2.5 rounded-lg border border-slate-600 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4 text-slate-300" />
            <div className="text-left">
              <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Batch Processing</span>
              <span className="font-bold text-xs">Upload Image</span>
            </div>
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Items */}
        <div 
          onClick={() => onNavigateToInventory()}
          className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs hover:border-[#005f60] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Physical Units</span>
            <Boxes className="w-4 h-4 text-[#005f60]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{totalItemsCount}</span>
            <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" /> Tracked
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Across {locations.length} managed rooms</p>
        </div>

        {/* Unique Item Types */}
        <div 
          onClick={() => onNavigateToInventory()}
          className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs hover:border-[#005f60] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Unique SKUs</span>
            <Layers className="w-4 h-4 text-slate-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{uniqueItemTypesCount}</span>
            <span className="text-[11px] text-slate-600 font-medium">Catalog Types</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Laptops, Monitors, Chairs & Lab Tools</p>
        </div>

        {/* Recently Detected */}
        <div 
          onClick={() => onNavigateToHistory()}
          className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs hover:border-[#005f60] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Recent AI Detection</span>
            <Eye className="w-4 h-4 text-[#00a8b5]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{recentDetectionsCount}</span>
            <span className="text-[11px] text-[#005f60] font-medium">Items Identified</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">{lastScan ? `Location: ${lastScan.location}` : 'No scans performed yet'}</p>
        </div>

        {/* Last Seen / Scan */}
        <div 
          onClick={() => onNavigateToHistory()}
          className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs hover:border-[#005f60] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Last Scan Time</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-lg font-bold tracking-tight text-slate-900 truncate">{lastScanTimeStr}</span>
            <span className="text-[11px] text-slate-500 font-medium">
              {lastScan?.source === 'Webcam' ? 'Webcam' : 'Image'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {lastScan ? `Scan ID #${lastScan.scanNumber}` : 'System ready'}
          </p>
        </div>
      </div>

      {/* Location Zones Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Location Zones Summary</h2>
            <p className="text-[11px] text-slate-500">Breakdown of inventory distribution, custody allocation, and verification health</p>
          </div>
          <button
            onClick={() => onNavigateToReconciliation()}
            className="text-xs font-semibold text-[#005f60] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" /> Reconcile All Zones
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-200 font-semibold">
              <tr>
                <th className="py-2.5 px-4">Location Zone</th>
                <th className="py-2.5 px-4">In Storage</th>
                <th className="py-2.5 px-4">Checked Out</th>
                <th className="py-2.5 px-4">Audit Status</th>
                <th className="py-2.5 px-4">Sample Items</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {locations.map((loc) => {
                const locItems = inventory.filter(i => i.location.toLowerCase() === loc.toLowerCase());
                const locCount = locItems.reduce((sum, i) => sum + i.quantity, 0);
                const locCheckedOut = locItems.reduce((sum, i) => sum + (i.checkedOutQuantity || 0), 0);
                const locDiscrepancies = locItems.filter(i => i.quantity < i.expectedQuantity);

                return (
                  <tr key={loc} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <MapPin className="w-3.5 h-3.5 text-[#005f60] shrink-0" />
                        <span>{loc}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                      {locCount} units
                    </td>

                    <td className="py-2.5 px-4 text-amber-800 font-medium whitespace-nowrap">
                      {locCheckedOut > 0 ? `${locCheckedOut} units` : '—'}
                    </td>

                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {locDiscrepancies.length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                          <AlertTriangle className="w-3 h-3" /> {locDiscrepancies.length} Discrepancy
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-4 text-slate-500 text-[11px] truncate max-w-xs">
                      {locItems.slice(0, 3).map(i => `${i.name} (${i.quantity})`).join(', ') || 'No items'}
                    </td>

                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onNavigateToScan('webcam', loc)}
                          className="px-2.5 py-1 rounded bg-[#005f60] hover:bg-[#004a4b] text-white text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Camera className="w-3 h-3" /> Scan
                        </button>
                        <button
                          onClick={() => onNavigateToInventory({ location: loc })}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two Column Layout: Recent Detections & Checked Out Assets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Detections Feed (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Recent YOLO Scan Records</h3>
              <p className="text-[11px] text-slate-500">Live AI capture sessions committed to ledger</p>
            </div>
            <button
              onClick={onNavigateToHistory}
              className="text-xs font-semibold text-[#005f60] hover:underline flex items-center gap-1 cursor-pointer"
            >
              View Full History <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {scans.slice(0, 4).map((scan) => (
              <div key={scan.id} className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    scan.source === 'Webcam' ? 'bg-cyan-50 text-[#005f60]' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {scan.source === 'Webcam' ? <Camera className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">Scan #{scan.scanNumber}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-medium">
                        {scan.location}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {new Date(scan.timestamp).toLocaleDateString()} at {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • Source: {scan.source}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-bold text-slate-900 block">
                    {scan.totalObjectsDetected} Objects
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold flex items-center justify-end gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Reconciled
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Checked Out & Discrepancies Box (1 col) */}
        <div className="space-y-4">
          {/* Active Checkouts Box */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-700" />
                <h3 className="font-bold text-xs text-slate-900">Checked Out Assets</h3>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                {checkedOutCount} units out
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              {checkouts.slice(0, 3).map((chk) => (
                <div key={chk.id} className="p-2 rounded bg-slate-50 border border-slate-200/80 flex flex-col gap-0.5">
                  <div className="flex justify-between font-semibold text-slate-800">
                    <span className="truncate">{chk.itemName}</span>
                    <span className="text-amber-800 font-bold">×{chk.quantity}</span>
                  </div>
                  <span className="text-slate-500 text-[11px]">Custodian: {chk.responsibleParty}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => onNavigateToInventory({ status: 'Checked Out' })}
              className="w-full py-1.5 text-center text-xs font-semibold text-[#005f60] hover:bg-slate-50 rounded border border-slate-200 transition-colors block cursor-pointer"
            >
              Manage Checkouts & Returns →
            </button>
          </div>

          {/* Discrepancy Alerts */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h3 className="font-bold text-xs text-slate-900">Audit Discrepancies</h3>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                {discrepancyItems.length}
              </span>
            </div>

            {discrepancyItems.length === 0 ? (
              <p className="text-xs text-slate-400 py-1">All inventory matches expected counts.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {discrepancyItems.slice(0, 2).map((item) => (
                  <div key={item.id} className="p-2 rounded bg-rose-50/50 border border-rose-200/80 text-rose-900">
                    <div className="flex justify-between font-semibold">
                      <span className="truncate">{item.name}</span>
                      <span>Exp: {item.expectedQuantity} | Has: {item.quantity}</span>
                    </div>
                    <span className="text-rose-700 text-[11px] block mt-0.5">Zone: {item.location} ({item.rackShelf})</span>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => onNavigateToReconciliation()}
              className="w-full py-1.5 text-center text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded border border-rose-200 transition-colors block cursor-pointer"
            >
              Open Reconciliation Workspace →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
