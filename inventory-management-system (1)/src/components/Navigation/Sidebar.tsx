import React from 'react';
import { 
  LayoutDashboard, 
  Scan, 
  Boxes, 
  History, 
  GitCompare, 
  Settings, 
  Cpu, 
  CheckCircle2, 
  Wifi, 
  WifiOff, 
  RefreshCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { OfflineSyncStatus } from '../../types/inventory';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  syncStatus: OfflineSyncStatus;
  isDemoMode: boolean;
  totalItemsCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  syncStatus,
  isDemoMode,
  totalItemsCount
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'detection', label: 'AI Detection', icon: Scan, badge: 'Live YOLO' },
    { id: 'inventory', label: 'Inventory', icon: Boxes, count: totalItemsCount },
    { id: 'reconciliation', label: 'Reconciliation', icon: GitCompare },
    { id: 'history', label: 'Scan History', icon: History },
    { id: 'settings', label: 'Model & Settings', icon: Settings },
  ];

  return (
    <aside 
      id="app-sidebar"
      className={`bg-[#1e242b] text-slate-200 flex flex-col justify-between transition-all duration-300 z-30 shrink-0 border-r border-slate-700/60 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Top Header / Brand */}
      <div>
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-700/60">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-[#005f60] flex items-center justify-center text-white shadow-sm shrink-0">
              <Cpu className="w-5 h-5 text-cyan-300" />
            </div>
            {!isCollapsed && (
              <div className="leading-tight">
                <span className="font-bold text-sm tracking-tight text-white block">
                  Vision<span className="text-[#00a8b5]">Stock</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase">
                  YOLO TFLite AI Inventory
                </span>
              </div>
            )}
          </div>
          <button
            id="toggle-sidebar-btn"
            onClick={onToggleCollapse}
            aria-label="Toggle Sidebar"
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-1" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium text-xs transition-all text-left group ${
                  isActive
                    ? 'bg-[#005f60] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 transition-transform ${isActive ? 'text-cyan-300' : 'text-slate-400 group-hover:text-cyan-400'}`} />
                {!isCollapsed && (
                  <div className="flex-1 flex items-center justify-between">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 font-semibold border border-cyan-700/50">
                        {item.badge}
                      </span>
                    )}
                    {item.count !== undefined && (
                      <span className={`text-[11px] px-1.5 py-0.2 rounded font-semibold ${isActive ? 'bg-[#004a4b] text-cyan-200' : 'bg-slate-800 text-slate-400'}`}>
                        {item.count}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Model Status & Offline Badge */}
      <div className="p-3 border-t border-slate-700/60 space-y-2">
        {!isCollapsed && (
          <div className="bg-[#171c22] rounded-lg p-2.5 border border-slate-700/50 text-xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-400 font-medium text-[11px]">Model Engine</span>
              {isDemoMode ? (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  DEMO MODE
                </span>
              ) : (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5" /> TFLITE
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-300 leading-relaxed font-mono truncate" title="./models/inventory_yolo.tflite">
              ./models/inventory_yolo.tflite
            </p>
          </div>
        )}

        {/* Offline / Online indicator */}
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} text-xs px-2 py-1.5 rounded bg-[#171c22] text-slate-400`}>
          <div className="flex items-center gap-2">
            {syncStatus.isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            {!isCollapsed && (
              <span className="text-[11px]">{syncStatus.isOnline ? 'Online' : 'Offline Mode'}</span>
            )}
          </div>
          {!isCollapsed && syncStatus.pendingChangesCount > 0 && (
            <span className="text-[10px] text-amber-300 font-semibold flex items-center gap-1">
              <RefreshCw className="w-2.5 h-2.5 animate-spin" /> {syncStatus.pendingChangesCount} queue
            </span>
          )}
        </div>
      </div>
    </aside>
  );
};
