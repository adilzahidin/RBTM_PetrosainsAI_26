import React, { useState } from 'react';
import { 
  GitCompare, 
  MapPin, 
  CheckCircle2, 
  AlertTriangle, 
  PlusCircle, 
  ArrowRight, 
  Camera, 
  Check, 
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { InventoryItem, DetectionSummaryItem } from '../../types/inventory';
import { generateReconciliation, ReconciliationRow } from '../../services/storageService';
import { soundEffects } from '../../utils/audio';

interface ReconciliationViewProps {
  locations: string[];
  selectedLocation: string;
  onSelectLocation: (loc: string) => void;
  inventory: InventoryItem[];
  latestDetections?: DetectionSummaryItem[];
  onApplyReconciliation: (location: string, adjustments: { label: string; newQuantity: number }[]) => void;
  onNavigateToScan: (location: string) => void;
}

export const ReconciliationView: React.FC<ReconciliationViewProps> = ({
  locations,
  selectedLocation,
  onSelectLocation,
  inventory,
  latestDetections = [],
  onApplyReconciliation,
  onNavigateToScan
}) => {
  const [activeLoc, setActiveLoc] = useState<string>(selectedLocation);

  // If latestDetections are passed, use them; otherwise, create an audit from latest scan or sample
  const reconciliationRows = generateReconciliation(activeLoc, latestDetections);

  // Local adjustments state
  const [resolvedRows, setResolvedRows] = useState<Record<string, number>>({});
  const [appliedSuccess, setAppliedSuccess] = useState<boolean>(false);

  const getTargetQuantity = (row: ReconciliationRow) => {
    if (resolvedRows[row.label] !== undefined) {
      return resolvedRows[row.label];
    }
    return row.detected; // default suggestion is the AI count
  };

  const handleSetResolved = (label: string, qty: number) => {
    setResolvedRows((prev) => ({
      ...prev,
      [label]: qty
    }));
  };

  const handleApplyAll = () => {
    const adjustments = reconciliationRows.map((r) => ({
      label: r.label,
      newQuantity: getTargetQuantity(r)
    }));

    soundEffects.playSuccessChime();
    onApplyReconciliation(activeLoc, adjustments);
    setAppliedSuccess(true);
    setTimeout(() => setAppliedSuccess(false), 3500);
  };

  const totalExpected = reconciliationRows.reduce((sum, r) => sum + r.expected, 0);
  const totalDetected = reconciliationRows.reduce((sum, r) => sum + r.detected, 0);
  const totalDifference = totalDetected - totalExpected;

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Inventory Reconciliation</h1>
            <span className="text-[11px] px-2 py-0.5 rounded font-bold bg-[#005f60]/10 text-[#005f60] border border-[#005f60]/20">
              Audit Engine
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare registered theoretical stock against real YOLO visual detections and reconcile quantities
          </p>
        </div>

        {/* Location Selector */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
            <MapPin className="w-3.5 h-3.5 text-[#005f60] shrink-0" />
            <span className="text-xs font-semibold text-slate-500">Zone:</span>
            <select
              value={activeLoc}
              onChange={(e) => {
                setActiveLoc(e.target.value);
                onSelectLocation(e.target.value);
              }}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => onNavigateToScan(activeLoc)}
            className="flex items-center gap-1.5 bg-[#005f60] hover:bg-[#004a4b] text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-cyan-300" />
            <span>Re-Scan Zone</span>
          </button>
        </div>
      </div>

      {appliedSuccess && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-3 flex items-center gap-2 text-emerald-900 text-xs font-semibold shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Inventory quantities successfully reconciled and committed for {activeLoc}!</span>
        </div>
      )}

      {/* Summary Scorecards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Expected Stock</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">{totalExpected} units</span>
          <span className="text-[11px] text-slate-400">Database recorded count</span>
        </div>

        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">AI Detected Count</span>
          <span className="text-2xl font-bold text-[#005f60] mt-1 block">{totalDetected} units</span>
          <span className="text-[11px] text-slate-400">Latest vision inference</span>
        </div>

        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Net Variance</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-2xl font-bold ${
              totalDifference === 0 ? 'text-emerald-700' : totalDifference < 0 ? 'text-rose-700' : 'text-amber-800'
            }`}>
              {totalDifference > 0 ? `+${totalDifference}` : totalDifference} units
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              {totalDifference === 0 ? 'Exact Match' : totalDifference < 0 ? 'Deficit' : 'Surplus'}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">Requires audit sign-off</span>
        </div>
      </div>

      {/* Reconciliation Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#005f60]" />
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">Line Item Variance Breakdown</h3>
          </div>
          <span className="text-[11px] text-slate-500">
            {reconciliationRows.length} catalog items inspected
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-200 font-semibold">
              <tr>
                <th className="py-2.5 px-3.5">Item Name</th>
                <th className="py-2.5 px-3 text-center">Expected</th>
                <th className="py-2.5 px-3 text-center">AI Detected</th>
                <th className="py-2.5 px-3 text-center">Variance (Diff)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Audit Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {reconciliationRows.map((row) => {
                const targetQty = getTargetQuantity(row);

                return (
                  <tr key={row.label} className="hover:bg-slate-50 transition-colors">
                    {/* Item */}
                    <td className="py-2.5 px-3.5 font-bold text-slate-900">
                      <div>{row.label}</div>
                      <span className="text-[10px] text-slate-400 font-normal">Unit: {row.unitType}</span>
                    </td>

                    {/* Expected */}
                    <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                      {row.expected}
                    </td>

                    {/* Detected */}
                    <td className="py-2.5 px-3 text-center font-bold text-[#005f60]">
                      {row.detected}
                    </td>

                    {/* Difference */}
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded font-bold text-[10px] border ${
                        row.difference === 0
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : row.difference < 0
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}>
                        {row.difference > 0 ? `+${row.difference}` : row.difference}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-2.5 px-3">
                      {row.status === 'Match' && (
                        <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Reconciled
                        </span>
                      )}
                      {row.status === 'Missing' && (
                        <span className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Missing {Math.abs(row.difference)}
                        </span>
                      )}
                      {row.status === 'Surplus' && (
                        <span className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                          <PlusCircle className="w-3.5 h-3.5" /> +{row.difference} Surplus
                        </span>
                      )}
                      {row.status === 'Uncataloged' && (
                        <span className="text-[11px] font-semibold text-purple-700 flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5" /> Uncataloged
                        </span>
                      )}
                    </td>

                    {/* Audit Resolution */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleSetResolved(row.label, row.detected)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            targetQty === row.detected
                              ? 'bg-[#005f60] text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          Accept AI ({row.detected})
                        </button>
                        <button
                          onClick={() => handleSetResolved(row.label, row.expected)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            targetQty === row.expected
                              ? 'bg-slate-800 text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          Keep Expected ({row.expected})
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Action Commit Footer */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            Applying reconciliation will update the registered inventory counts in <strong>{activeLoc}</strong> and update Last Seen timestamps.
          </p>

          <button
            onClick={handleApplyAll}
            className="flex items-center justify-center gap-2 bg-[#005f60] hover:bg-[#004a4b] text-white font-bold text-xs px-4 py-2 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Apply Reconciled Stock to Official Ledger</span>
          </button>
        </div>
      </div>
    </div>
  );
};
