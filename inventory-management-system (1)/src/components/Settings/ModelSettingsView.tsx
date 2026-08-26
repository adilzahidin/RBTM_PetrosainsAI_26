import React, { useState } from 'react';
import { 
  Cpu, 
  Settings, 
  FileCode, 
  Download, 
  Upload, 
  RotateCcw, 
  Wifi, 
  WifiOff, 
  CheckCircle2, 
  AlertTriangle, 
  Plus, 
  Trash2,
  Copy,
  Check,
  Tag,
  SlidersHorizontal
} from 'lucide-react';
import { ModelConfig, OfflineSyncStatus } from '../../types/inventory';
import { globalModelDetector, DEFAULT_MODEL_PATH, DEFAULT_CATEGORY_MAP } from '../../services/modelService';
import { 
  exportInventoryJSON, 
  importInventoryJSON, 
  resetToFactoryDefault, 
  clearSyncQueue 
} from '../../services/storageService';
import { soundEffects } from '../../utils/audio';

const PREDEFINED_CATEGORIES = [
  'Craft Materials STEM Kits',
  'Electronics Robotics',
  'Laboratory Science Supplies',
  'Stationery Office Supplies',
  'Tools Equipment'
];

interface ModelSettingsViewProps {
  syncStatus: OfflineSyncStatus;
  onRefreshData: () => void;
}

export const ModelSettingsView: React.FC<ModelSettingsViewProps> = ({
  syncStatus,
  onRefreshData
}) => {
  const [config, setConfig] = useState<ModelConfig>(globalModelDetector.getConfig());
  const [newLabelInput, setNewLabelInput] = useState<string>('');
  const [newCategoryInput, setNewCategoryInput] = useState<string>('Craft Materials STEM Kits');
  const [copiedPath, setCopiedPath] = useState<boolean>(false);
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);

  const handleUpdateConfig = (newVals: Partial<ModelConfig>) => {
    const updated = { ...config, ...newVals };
    setConfig(updated);
    globalModelDetector.updateConfig(updated);
  };

  const handleAddLabel = () => {
    if (!newLabelInput.trim()) return;
    const trimmedLabel = newLabelInput.trim();
    const trimmedCategory = newCategoryInput.trim() || 'General Inventory';

    const updatedLabels = config.labels.includes(trimmedLabel) 
      ? config.labels 
      : [...config.labels, trimmedLabel];

    const updatedCategoryMap = {
      ...(config.categoryMap || DEFAULT_CATEGORY_MAP),
      [trimmedLabel]: trimmedCategory
    };

    handleUpdateConfig({ 
      labels: updatedLabels,
      categoryMap: updatedCategoryMap
    });

    setNewLabelInput('');
  };

  const handleUpdateLabelCategory = (label: string, newCategory: string) => {
    const updatedCategoryMap = {
      ...(config.categoryMap || DEFAULT_CATEGORY_MAP),
      [label]: newCategory
    };
    handleUpdateConfig({ categoryMap: updatedCategoryMap });
  };

  const handleRemoveLabel = (label: string) => {
    const updatedLabels = config.labels.filter((l) => l !== label);
    const updatedCategoryMap = { ...(config.categoryMap || DEFAULT_CATEGORY_MAP) };
    delete updatedCategoryMap[label];
    handleUpdateConfig({ 
      labels: updatedLabels,
      categoryMap: updatedCategoryMap
    });
  };

  const handleCopyPath = () => {
    navigator.clipboard.writeText(config.modelPath || DEFAULT_MODEL_PATH);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 2000);
  };

  const handleExportBackup = () => {
    const json = exportInventoryJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory_system_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const success = importInventoryJSON(event.target.result as string);
          if (success) {
            soundEffects.playSuccessChime();
            setImportStatusMsg('Backup restored successfully!');
            onRefreshData();
          } else {
            alert('Invalid backup file structure');
          }
        }
      };
      reader.readAsText(file);
    }
  };

  const handleResetDefaults = () => {
    if (confirm('Reset entire inventory, scan history, and settings to initial factory demo state?')) {
      resetToFactoryDefault();
      onRefreshData();
      soundEffects.playSuccessChime();
      alert('System reset to default state.');
    }
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Settings</h1>
      </div>

      {/* 2-Column Responsive Dashboard Layout (3/4 Left, 1/4 Right on LG) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-start">
        {/* Left Column: YOLO TFLite Model Layer (3/4 Width) */}
        <div className="lg:col-span-3 bg-white rounded-xl p-5 border border-slate-200 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#005f60] flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">YOLO TFLite Model Layer</h2>
                <p className="text-[11px] text-slate-500">Modular runtime adapter for custom trained object detector</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Engine Mode:</span>
              <button
                onClick={() => handleUpdateConfig({ isDemoMode: !config.isDemoMode })}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  config.isDemoMode
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {config.isDemoMode ? 'Demo Simulation Mode' : 'Real TFLite Model Mode'}
              </button>
            </div>
          </div>

          {/* Model Path & Drop-in Replacement Guide */}
          <div className="bg-[#1e242b] text-slate-100 rounded-lg p-4 border border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                TFLite Model File Target Path
              </span>
              <button
                onClick={handleCopyPath}
                className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 transition-colors cursor-pointer"
              >
                {copiedPath ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedPath ? 'Copied' : 'Copy Path'}</span>
              </button>
            </div>

            <div className="bg-slate-950 px-3.5 py-2 rounded font-mono text-xs text-cyan-300 border border-slate-800 flex items-center justify-between">
              <span>{config.modelPath}</span>
              <span className="text-[10px] text-slate-500 uppercase">YOLOv8/v5 TFLite</span>
            </div>

            <div className="text-[11px] text-slate-300 leading-relaxed space-y-1">
              <p className="font-semibold text-slate-200">How to replace with your competition model:</p>
              <ol className="list-decimal list-inside space-y-0.5 text-slate-400">
                <li>Export your trained YOLO weights to float16 or int8 <code className="text-cyan-300">.tflite</code> format.</li>
                <li>Place the file at <code className="text-cyan-300">./models/inventory_yolo.tflite</code> in the project root.</li>
                <li>Verify the input tensor dimensions and class labels below.</li>
                <li>Toggle Engine Mode to "Real TFLite Model Mode". All camera, upload, and reconciliation UI will automatically invoke the live model!</li>
              </ol>
            </div>
          </div>

          {/* Vertical Table for YOLO Class Labels */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#005f60]" />
                  YOLO Labels ({config.labels.length} Classes Mapped)
                </h3>
                <p className="text-[11px] text-slate-500">Must match model training output tensor order</p>
              </div>

              {/* Add Class & Category Input */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <input
                  type="text"
                  value={newLabelInput}
                  onChange={(e) => setNewLabelInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddLabel()}
                  placeholder="Class label (e.g. Drone)..."
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#005f60] text-xs min-w-[130px]"
                />
                <select
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#005f60] text-xs cursor-pointer"
                >
                  {PREDEFINED_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAddLabel}
                  className="px-2.5 py-1 bg-[#005f60] hover:bg-[#004a4b] text-white font-semibold rounded-md shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {/* Vertical Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-16">Index</th>
                    <th className="py-2.5 px-3">Class Label</th>
                    <th className="py-2.5 px-3">Category Tag</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {config.labels.map((label, idx) => {
                    const currentCategory = config.categoryMap?.[label] || DEFAULT_CATEGORY_MAP[label] || 'General Inventory';
                    return (
                      <tr key={label} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2 px-3 font-mono text-slate-400 font-semibold">
                          #{idx}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {label}
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-slate-800 font-medium text-xs bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200/80 inline-block">
                            {currentCategory}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => handleRemoveLabel(label)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title="Remove label"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Model Tensor Input, Offline-First Engine & Data Ledger Backup (1/4 Width) */}
        <div className="lg:col-span-1 space-y-4">
          {/* Input Tensor Resolution (Upper Right) */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#005f60] flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900">Input Tensor Resolution</h3>
                <p className="text-[11px] text-slate-500">Resized model input dimension for GPU/WASM delegate</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2.5">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block text-xs">Model Input Resolution</label>
                <select
                  value={config.inputWidth}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    handleUpdateConfig({ inputWidth: val, inputHeight: val });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white font-mono text-slate-800 focus:outline-none focus:border-[#005f60] text-xs cursor-pointer"
                >
                  <option value="640">640 × 640 (Standard YOLO)</option>
                  <option value="416">416 × 416 (Fast Mobile)</option>
                  <option value="320">320 × 320 (Ultra Fast)</option>
                  <option value="1280">1280 × 1280 (High Precision)</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-200/80">
                <span className="text-[11px] font-semibold text-slate-500">Execution Delegate</span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">WebAssembly / WebGL</span>
              </div>
            </div>
          </div>

          {/* Offline Sync State */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                {syncStatus.isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900">Offline-First Engine</h3>
                <p className="text-[11px] text-slate-500">Local persistence and mutation reconciliation</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Network State:</span>
                <span className={`font-bold ${syncStatus.isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {syncStatus.isOnline ? 'Online (Connected)' : 'Offline (Local storage active)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pending Mutations Queue:</span>
                <span className="font-bold text-slate-800">{syncStatus.pendingChangesCount} changes</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Last Synced:</span>
                <span className="font-mono text-slate-600">
                  {new Date(syncStatus.lastSyncTime).toLocaleTimeString()}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                clearSyncQueue();
                soundEffects.playSuccessChime();
                alert('Local sync queue flushed.');
                onRefreshData();
              }}
              className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-md transition-colors cursor-pointer"
            >
              Force Synchronize Queue Now
            </button>
          </div>

          {/* Data Import / Export Ledger Backup (Lower Right) */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                <Download className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900">Data Ledger Backup</h3>
                <p className="text-[11px] text-slate-500">JSON snapshot export & factory demo reset</p>
              </div>
            </div>

            {importStatusMsg && (
              <div className="p-2 rounded bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{importStatusMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={handleExportBackup}
                className="py-2 px-3 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>

              <label className="py-2 px-3 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors cursor-pointer text-center">
                <Upload className="w-3.5 h-3.5" />
                <span>Import JSON</span>
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>

            <button
              onClick={handleResetDefaults}
              className="w-full py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Factory Demo Dataset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
