import React from 'react';
import { 
  MapPin, 
  Camera, 
  Upload, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  Sparkles,
  Plus
} from 'lucide-react';
import { OfflineSyncStatus } from '../../types/inventory';

interface HeaderProps {
  currentLocation: string;
  onSelectLocation: (loc: string) => void;
  locations: string[];
  syncStatus: OfflineSyncStatus;
  onManualSync: () => void;
  onOpenQuickScan: (mode: 'webcam' | 'upload') => void;
  onOpenAddItem: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLocation,
  onSelectLocation,
  locations,
  syncStatus,
  onManualSync,
  onOpenQuickScan,
  onOpenAddItem
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-xs">
      {/* Location Selector Pill */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-slate-100/90 border border-slate-200/80 rounded-xl px-3 py-1.5 shadow-2xs">
          <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Zone:</span>
          <select
            id="header-location-select"
            value={currentLocation}
            onChange={(e) => onSelectLocation(e.target.value)}
            className="bg-transparent text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
          >
            {locations.map((loc) => (
              <option key={loc} value={loc} className="text-slate-800">
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 bg-blue-50 border border-blue-100/80 text-blue-700 px-2.5 py-1 rounded-lg">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Continuous YOLO Object Detection Ready</span>
        </div>
      </div>

      {/* Action shortcuts */}
      <div className="flex items-center gap-2.5">
        {/* Offline Sync State */}
        <div className="flex items-center gap-2">
          <button
            id="sync-status-btn"
            onClick={onManualSync}
            disabled={syncStatus.isSyncing}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              syncStatus.pendingChangesCount > 0
                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
            title={`Last sync: ${new Date(syncStatus.lastSyncTime).toLocaleTimeString()}`}
          >
            {syncStatus.isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span className="hidden sm:inline">
              {syncStatus.pendingChangesCount > 0
                ? `${syncStatus.pendingChangesCount} Pending`
                : 'Synced'}
            </span>
            <RefreshCw className={`w-3 h-3 text-slate-400 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Quick Add Manual Item */}
        <button
          id="header-add-item-btn"
          onClick={onOpenAddItem}
          className="hidden lg:flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs px-3 py-2 rounded-xl transition-colors border border-slate-200"
        >
          <Plus className="w-3.5 h-3.5 text-slate-600" />
          <span>Add Item</span>
        </button>

        {/* Upload Scan Shortcut */}
        <button
          id="header-upload-scan-btn"
          onClick={() => onOpenQuickScan('upload')}
          className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-xs px-3 py-2 rounded-xl transition-colors border border-slate-200"
        >
          <Upload className="w-3.5 h-3.5 text-slate-600" />
          <span className="hidden sm:inline">Upload Image</span>
        </button>

        {/* Webcam Scan Shortcut */}
        <button
          id="header-webcam-scan-btn"
          onClick={() => onOpenQuickScan('webcam')}
          className="flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs px-3.5 py-2 rounded-xl shadow-xs transition-all shadow-blue-500/20 active:scale-95"
        >
          <Camera className="w-4 h-4 text-white" />
          <span>Webcam Scan</span>
        </button>
      </div>
    </header>
  );
};
