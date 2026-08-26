import React, { useState } from 'react';
import { 
  History, 
  Camera, 
  Upload, 
  MapPin, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  Eye, 
  Layers, 
  X,
  ExternalLink
} from 'lucide-react';
import { ScanRecord } from '../../types/inventory';
import { getClassColor } from '../../services/modelService';

interface HistoryViewProps {
  scans: ScanRecord[];
  onOpenReconciliation: (location: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ scans, onOpenReconciliation }) => {
  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'Webcam' | 'Uploaded Image'>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');

  const locations = Array.from(new Set(scans.map((s) => s.location)));

  const filteredScans = scans.filter((scan) => {
    const matchesSource = sourceFilter === 'ALL' || scan.source === sourceFilter;
    const matchesLocation = locationFilter === 'ALL' || scan.location === locationFilter;
    return matchesSource && matchesLocation;
  });

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Detection History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit ledger of all YOLO inference sessions, visual snapshots, and recorded item counts
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'ALL' | 'Webcam' | 'Uploaded Image')}
            className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-3 rounded-lg focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="ALL">All Sources</option>
            <option value="Webcam">Webcam Only</option>
            <option value="Uploaded Image">Uploaded Images</option>
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold py-1.5 px-3 rounded-lg focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="ALL">All Zones</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid of Scans */}
      {filteredScans.length === 0 ? (
        <div className="bg-white rounded-xl p-12 border border-slate-200 text-center space-y-3">
          <History className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-bold text-sm text-slate-700">No Scan Records Found</h3>
          <p className="text-xs text-slate-400">Perform a scan using the AI Detection tab to generate audit records.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredScans.map((scan) => (
            <div
              key={scan.id}
              onClick={() => setSelectedScan(scan)}
              className="bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-[#005f60] transition-all p-4 flex flex-col justify-between cursor-pointer group"
            >
              <div className="space-y-3">
                {/* Header Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                      scan.source === 'Webcam' ? 'bg-cyan-50 text-[#005f60]' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {scan.source === 'Webcam' ? <Camera className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#005f60] transition-colors">
                        Scan #{scan.scanNumber}
                      </h3>
                      <span className="text-[10px] text-slate-400 block font-medium">Source: {scan.source}</span>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {scan.totalObjectsDetected} objects
                  </span>
                </div>

                {/* Location & Time */}
                <div className="flex items-center justify-between text-xs py-1.5 border-y border-slate-100 text-slate-600">
                  <div className="flex items-center gap-1 font-semibold text-slate-800">
                    <MapPin className="w-3.5 h-3.5 text-[#005f60]" />
                    <span>{scan.location}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(scan.timestamp).toLocaleDateString()} {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>

                {/* Snapshot Thumbnail (if available) */}
                {scan.snapshotDataUrl && (
                  <div className="rounded-lg overflow-hidden aspect-video bg-slate-950 relative">
                    <img
                      src={scan.snapshotDataUrl}
                      alt={`Scan #${scan.scanNumber} Snapshot`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute bottom-1.5 right-1.5 bg-slate-900/80 backdrop-blur-xs text-[9px] text-white px-1.5 py-0.5 rounded font-mono">
                      Snapshot Logged
                    </div>
                  </div>
                )}

                {/* Detected Items Tag Pills */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {scan.detections.slice(0, 4).map((det) => {
                    const color = getClassColor(det.label);
                    return (
                      <span
                        key={det.id}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 flex items-center gap-1"
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                        {det.label} × {det.count}
                      </span>
                    );
                  })}
                  {scan.detections.length > 4 && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                      +{scan.detections.length - 4} more
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-[#005f60] font-semibold group-hover:underline">
                <span>View Scan Details</span>
                <Eye className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Full Scan Record Detail */}
      {selectedScan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#005f60] flex items-center justify-center font-bold text-xs">
                  #{selectedScan.scanNumber}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Scan #{selectedScan.scanNumber} Inspection</h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedScan.location} • {new Date(selectedScan.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedScan(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Snapshot */}
            {selectedScan.snapshotDataUrl && (
              <div className="rounded-lg overflow-hidden border border-slate-200 max-h-64 bg-slate-950 flex items-center justify-center">
                <img
                  src={selectedScan.snapshotDataUrl}
                  alt="Inspection Snapshot"
                  className="max-h-64 object-contain"
                />
              </div>
            )}

            {/* Breakdown Table */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                Itemized Detections Breakdown ({selectedScan.totalObjectsDetected} items)
              </span>
              <div className="bg-white rounded-lg border border-slate-200 overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#f8fafc] text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Item Label</th>
                      <th className="py-2 px-3">Quantity</th>
                      <th className="py-2 px-3">Avg Confidence</th>
                      <th className="py-2 px-3">Packaging Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {selectedScan.detections.map((det) => (
                      <tr key={det.id}>
                        <td className="py-2 px-3 font-semibold text-slate-900 flex items-center gap-2">
                          <span
                            className="w-2 rounded-full h-2"
                            style={{ backgroundColor: getClassColor(det.label) }}
                          />
                          {det.label}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-800">{det.count}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {Math.round(det.confidenceAvg * 100)}%
                        </td>
                        <td className="py-2 px-3 capitalize text-slate-500">{det.unitType}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Status: Verified
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedScan(null)}
                  className="px-3.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    const loc = selectedScan.location;
                    setSelectedScan(null);
                    onOpenReconciliation(loc);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#005f60] hover:bg-[#004a4b] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Reconciliation for {selectedScan.location}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
