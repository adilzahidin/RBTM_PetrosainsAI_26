import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Camera, 
  Upload, 
  Play, 
  Square, 
  RefreshCw, 
  CheckCircle2, 
  Trash2, 
  Plus, 
  Layers, 
  Sparkles, 
  AlertCircle, 
  Sliders, 
  Check, 
  RotateCcw, 
  GitCompare, 
  SwitchCamera, 
  Info, 
  ChevronDown, 
  ChevronUp, 
  X
} from 'lucide-react';
import { 
  BoundingBox, 
  DetectionSummaryItem, 
  ModelConfig, 
  UnitType, 
  InventoryItem 
} from '../../types/inventory';
import { 
  globalModelDetector, 
  renderDetectionsOnCanvas, 
  getClassColor,
  DEFAULT_CLASS_LABELS 
} from '../../services/modelService';
import { soundEffects } from '../../utils/audio';

interface AIDetectionViewProps {
  initialMode?: 'webcam' | 'upload';
  selectedLocation: string;
  onSelectLocation: (loc: string) => void;
  locations: string[];
  onConfirmDetection: (
    location: string,
    rackShelf: string,
    detections: DetectionSummaryItem[],
    source: 'Webcam' | 'Uploaded Image',
    snapshotDataUrl?: string,
    updateMode?: 'REPLACE_QUANTITY' | 'ADD_QUANTITY' | 'UPDATE_LAST_SEEN_ONLY'
  ) => void;
  onOpenReconciliation: (location: string, detections: DetectionSummaryItem[]) => void;
  inventory: InventoryItem[];
}

export const AIDetectionView: React.FC<AIDetectionViewProps> = ({
  initialMode = 'webcam',
  selectedLocation,
  onSelectLocation,
  locations,
  onConfirmDetection,
  onOpenReconciliation,
  inventory
}) => {
  const [activeTab, setActiveTab] = useState<'webcam' | 'upload'>(initialMode);
  const [rackShelf, setRackShelf] = useState<string>('Rack 1 - Shelf A');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isLiveContinuous, setIsLiveContinuous] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [fps, setFps] = useState<number>(0);
  const [latencyMs, setLatencyMs] = useState<number>(0);

  // Upload state
  const [uploadedImageSrc, setUploadedImageSrc] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Detections & Verification state
  const [detectedBoxes, setDetectedBoxes] = useState<BoundingBox[]>([]);
  const [summaryItems, setSummaryItems] = useState<DetectionSummaryItem[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [hoveredBoxId, setHoveredBoxId] = useState<string | null>(null);
  const [lastSnapshot, setLastSnapshot] = useState<string | undefined>(undefined);
  const [updateMode, setUpdateMode] = useState<'REPLACE_QUANTITY' | 'ADD_QUANTITY' | 'UPDATE_LAST_SEEN_ONLY'>('REPLACE_QUANTITY');
  const [confirmedSuccessMessage, setConfirmedSuccessMessage] = useState<string | null>(null);

  // Advanced Detection Settings state (Confidence Threshold)
  const [modelConfig, setModelConfig] = useState<ModelConfig>(globalModelDetector.getConfig());
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(modelConfig.confidenceThreshold || 0.65);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);

  // Add Missing Item Modal / Form state
  const [isAddMissingOpen, setIsAddMissingOpen] = useState<boolean>(false);
  const [missingItemLabel, setMissingItemLabel] = useState<string>('Stick');
  const [customMissingLabel, setCustomMissingLabel] = useState<string>('');
  const [missingItemQuantity, setMissingItemQuantity] = useState<number>(1);
  const [missingItemUnit, setMissingItemUnit] = useState<UnitType>('individual');

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const continuousTimerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Enumerate video devices
  const updateDeviceList = useCallback(async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setVideoDevices(videoInputs);
        if (videoInputs.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(videoInputs[0].deviceId);
        }
      }
    } catch {
      // Ignore device enumeration error
    }
  }, [selectedDeviceId]);

  // Initialize detector and devices
  useEffect(() => {
    globalModelDetector.loadModel();
    updateDeviceList();
  }, [updateDeviceList]);

  // Sync initialMode if prop changes
  useEffect(() => {
    setActiveTab(initialMode);
  }, [initialMode]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Update canvas rendering whenever boxes or selection changes
  useEffect(() => {
    if (!canvasRef.current) return;
    renderDetectionsOnCanvas(canvasRef.current, detectedBoxes, {
      selectedBoxId,
      hoveredBoxId,
      showConfidence: true,
      showLabels: true
    });
  }, [detectedBoxes, selectedBoxId, hoveredBoxId]);

  // Update confidence threshold in global model detector
  const handleConfidenceChange = (newThreshold: number) => {
    setConfidenceThreshold(newThreshold);
    const updated = { ...modelConfig, confidenceThreshold: newThreshold };
    setModelConfig(updated);
    globalModelDetector.updateConfig(updated);
  };

  // ---------------------------------------------------------------------------------------
  // Webcam Management
  // ---------------------------------------------------------------------------------------
  const startCamera = async (deviceIdToUse?: string) => {
    setCameraError(null);
    try {
      if (streamRef.current) {
        stopCamera();
      }

      const targetDeviceId = deviceIdToUse || selectedDeviceId;
      const constraints: MediaStreamConstraints = {
        video: targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraActive(true);
        soundEffects.playCaptureClick();
      }

      updateDeviceList();
    } catch (err: unknown) {
      console.error('Error starting webcam:', err);
      setIsCameraActive(false);
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg.includes('NotAllowedError') || errMsg.includes('Permission')) {
        setCameraError('Camera access denied. Please allow camera permissions in your browser bar.');
      } else if (errMsg.includes('NotFoundError') || errMsg.includes('DevicesNotFoundError')) {
        setCameraError('No webcam device found on this system.');
      } else {
        setCameraError('Unable to access webcam. Ensure no other application is using it.');
      }
    }
  };

  const stopCamera = () => {
    if (continuousTimerRef.current) {
      clearInterval(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    setIsLiveContinuous(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const handleDeviceChange = (newDeviceId: string) => {
    setSelectedDeviceId(newDeviceId);
    if (isCameraActive) {
      startCamera(newDeviceId);
    }
  };

  // ---------------------------------------------------------------------------------------
  // Inference & Detection Execution
  // ---------------------------------------------------------------------------------------
  const processFrame = useCallback(async () => {
    let sourceElement: HTMLVideoElement | HTMLImageElement | null = null;

    if (activeTab === 'webcam') {
      if (!videoRef.current || !isCameraActive) return;
      sourceElement = videoRef.current;
    } else {
      if (!uploadImageRef.current || !uploadedImageSrc) return;
      sourceElement = uploadImageRef.current;
    }

    setIsScanning(true);

    try {
      // Sync canvas dimensions with source
      if (canvasRef.current) {
        const srcWidth = sourceElement instanceof HTMLVideoElement ? sourceElement.videoWidth : sourceElement.naturalWidth;
        const srcHeight = sourceElement instanceof HTMLVideoElement ? sourceElement.videoHeight : sourceElement.naturalHeight;
        
        if (srcWidth > 0 && srcHeight > 0) {
          canvasRef.current.width = srcWidth;
          canvasRef.current.height = srcHeight;
        }
      }

      // Capture snapshot
      captureCurrentSnapshot(sourceElement);

      // Run detection
      const { boxes, summary, processingTimeMs } = await globalModelDetector.detectObjects(
        sourceElement,
        selectedLocation
      );

      setDetectedBoxes(boxes);

      // Initialize summary items with aiCount preserved and user editable count initialized to aiCount
      const initializedSummary: DetectionSummaryItem[] = summary.map((item) => ({
        ...item,
        aiCount: item.count,
        count: item.count,
        isManuallyAdded: false,
        isManuallyAdjusted: false
      }));

      setSummaryItems(initializedSummary);
      setLatencyMs(processingTimeMs);
      setFps(Math.round(1000 / Math.max(processingTimeMs, 30)));
      soundEffects.playScanBeep();
    } catch (err) {
      console.error('Detection error:', err);
    } finally {
      setIsScanning(false);
    }
  }, [activeTab, isCameraActive, selectedLocation, uploadedImageSrc]);

  // Capture canvas data URL snapshot for history
  const captureCurrentSnapshot = (source: HTMLVideoElement | HTMLImageElement) => {
    try {
      const snapCanvas = document.createElement('canvas');
      const w = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
      const h = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
      if (w > 0 && h > 0) {
        snapCanvas.width = Math.min(w, 800);
        snapCanvas.height = Math.min(h, Math.round((800 * h) / w));
        const ctx = snapCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(source, 0, 0, snapCanvas.width, snapCanvas.height);
          setLastSnapshot(snapCanvas.toDataURL('image/jpeg', 0.8));
        }
      }
    } catch {
      // Ignore snapshot error
    }
  };

  // Toggle Continuous Real-time Scanning
  const toggleContinuousScan = () => {
    if (isLiveContinuous) {
      if (continuousTimerRef.current) {
        clearInterval(continuousTimerRef.current);
        continuousTimerRef.current = null;
      }
      setIsLiveContinuous(false);
    } else {
      if (!isCameraActive) {
        startCamera().then(() => {
          setIsLiveContinuous(true);
          continuousTimerRef.current = window.setInterval(() => {
            processFrame();
          }, 800);
        });
      } else {
        setIsLiveContinuous(true);
        continuousTimerRef.current = window.setInterval(() => {
          processFrame();
        }, 800);
      }
    }
  };

  // ---------------------------------------------------------------------------------------
  // Image Upload Handlers
  // ---------------------------------------------------------------------------------------
  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPG, PNG, WebP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setUploadedImageSrc(e.target.result as string);
        setDetectedBoxes([]);
        setSummaryItems([]);
        soundEffects.playCaptureClick();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // ---------------------------------------------------------------------------------------
  // Human Verification & Editing Handlers
  // ---------------------------------------------------------------------------------------
  const handleUpdateQuantity = (summaryId: string, delta: number) => {
    setSummaryItems((prev) =>
      prev.map((item) => {
        if (item.id === summaryId) {
          const newCount = Math.max(0, item.count + delta);
          return {
            ...item,
            count: newCount,
            isManuallyAdjusted: !item.isManuallyAdded && newCount !== (item.aiCount ?? 0)
          };
        }
        return item;
      })
    );
  };

  const handleSetExactQuantity = (summaryId: string, val: number) => {
    const validVal = Math.max(0, isNaN(val) ? 0 : val);
    setSummaryItems((prev) =>
      prev.map((item) => {
        if (item.id === summaryId) {
          return {
            ...item,
            count: validVal,
            isManuallyAdjusted: !item.isManuallyAdded && validVal !== (item.aiCount ?? 0)
          };
        }
        return item;
      })
    );
  };

  const handleUpdateUnitType = (summaryId: string, unitType: UnitType) => {
    setSummaryItems((prev) =>
      prev.map((item) => (item.id === summaryId ? { ...item, unitType } : item))
    );
  };

  const handleRemoveDetection = (summaryId: string) => {
    const itemToRemove = summaryItems.find((s) => s.id === summaryId);
    if (!itemToRemove) return;

    setSummaryItems((prev) => prev.filter((s) => s.id !== summaryId));
    // Also remove bounding boxes for this label
    setDetectedBoxes((prev) => prev.filter((b) => b.label !== itemToRemove.label));
  };

  const handleAddMissingItemSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const finalLabel = customMissingLabel.trim() ? customMissingLabel.trim() : missingItemLabel;
    if (!finalLabel) return;

    const newId = `summary-manual-${Date.now()}`;
    const newItem: DetectionSummaryItem = {
      id: newId,
      label: finalLabel,
      count: Math.max(1, missingItemQuantity),
      aiCount: 0,
      confidenceAvg: 1.0,
      unitType: missingItemUnit,
      boxes: [],
      isManuallyAdded: true,
      isManuallyAdjusted: false
    };

    setSummaryItems((prev) => [newItem, ...prev]);
    setIsAddMissingOpen(false);
    setCustomMissingLabel('');
    setMissingItemQuantity(1);
    soundEffects.playCaptureClick();
  };

  const handleClearResults = () => {
    setDetectedBoxes([]);
    setSummaryItems([]);
    setSelectedBoxId(null);
    setHoveredBoxId(null);
  };

  const handleConfirmAndSave = () => {
    if (summaryItems.length === 0) {
      alert('No detected or confirmed items to add to inventory. Please run detection or add items first.');
      return;
    }

    // Filter out items where confirmed count is 0
    const activeItemsToCommit = summaryItems.filter((i) => i.count > 0);
    if (activeItemsToCommit.length === 0) {
      alert('All confirmed item quantities are 0. Please set a positive quantity or add missing items.');
      return;
    }

    soundEffects.playSuccessChime();
    onConfirmDetection(
      selectedLocation,
      rackShelf,
      activeItemsToCommit,
      activeTab === 'webcam' ? 'Webcam' : 'Uploaded Image',
      lastSnapshot,
      updateMode
    );

    const totalConfirmedUnits = activeItemsToCommit.reduce((s, i) => s + i.count, 0);
    setConfirmedSuccessMessage(
      `✓ Successfully confirmed & updated ${totalConfirmedUnits} items to ${selectedLocation}!`
    );

    setTimeout(() => {
      setConfirmedSuccessMessage(null);
    }, 4500);
  };

  const totalAICount = summaryItems.reduce((acc, item) => acc + (item.aiCount ?? 0), 0);
  const totalConfirmedCount = summaryItems.reduce((acc, item) => acc + item.count, 0);

  // Class selection list for manual addition
  const availableLabelsList = Array.from(
    new Set([
      'Stick',
      'Box',
      ...DEFAULT_CLASS_LABELS,
      ...inventory.map((i) => i.name)
    ])
  );

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      {/* Top Location, Mode Switcher & Advanced Settings Bar */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Tab switcher: Webcam vs Upload */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              id="tab-webcam-mode"
              onClick={() => {
                setActiveTab('webcam');
                handleClearResults();
              }}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-semibold text-xs transition-all cursor-pointer ${
                activeTab === 'webcam'
                  ? 'bg-white text-[#005f60] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Webcam Detection</span>
            </button>
            <button
              id="tab-upload-mode"
              onClick={() => {
                setActiveTab('upload');
                stopCamera();
                handleClearResults();
              }}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-semibold text-xs transition-all cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-white text-[#005f60] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Image</span>
            </button>
          </div>

          {/* Location, Rack & Advanced Settings Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
              <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">Location:</span>
              <select
                id="scan-location-select"
                value={selectedLocation}
                onChange={(e) => onSelectLocation(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
              <span className="text-xs font-semibold text-slate-500">Rack/Shelf:</span>
              <input
                id="scan-rack-input"
                type="text"
                value={rackShelf}
                onChange={(e) => setRackShelf(e.target.value)}
                placeholder="e.g. Rack 1 - Shelf A"
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none w-32"
              />
            </div>

            {/* Advanced Detection Settings Toggle Button */}
            <button
              id="advanced-settings-toggle-btn"
              onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
              className={`px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                showAdvancedSettings
                  ? 'bg-[#005f60]/10 border-[#005f60] text-[#005f60]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Configure Confidence Threshold"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Advanced Settings</span>
              <span className="text-[11px] font-mono font-bold ml-1 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                {Math.round(confidenceThreshold * 100)}%
              </span>
              {showAdvancedSettings ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Detection Settings Section */}
        {showAdvancedSettings && (
          <div className="pt-3 border-t border-slate-200 bg-slate-50/70 p-4 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#005f60]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Advanced Detection Settings
                </h4>
              </div>
              <div className="text-xs font-mono font-bold text-[#005f60] bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
                Confidence Threshold: {Math.round(confidenceThreshold * 100)}%
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
                <span>Confidence Threshold Slider</span>
                <span className="text-[#005f60] font-bold">{Math.round(confidenceThreshold * 100)}%</span>
              </div>
              <input
                id="input-confidence-threshold-slider"
                type="range"
                min="0.30"
                max="0.95"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => handleConfidenceChange(parseFloat(e.target.value))}
                className="w-full accent-[#005f60] cursor-pointer h-2 bg-slate-200 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                <span>30% (Permissive / High Recall)</span>
                <span>65% (Recommended Balanced)</span>
                <span>95% (Strict / High Precision)</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                The confidence threshold determines which YOLO detections are accepted and displayed on the viewport. Detections below this threshold are automatically excluded from the results.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Demo Mode & YOLO Integration Notice Banner */}
      <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-amber-900 shadow-2xs">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 shrink-0 mt-0.5">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="text-xs leading-relaxed">
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <span className="text-amber-950 uppercase tracking-wide text-[11px]">
                {modelConfig.isDemoMode ? '🟡 MOCK SIMULATION MODE ACTIVE' : '🟢 TFLITE REAL INFERENCE ACTIVE'}
              </span>
              <span className="bg-amber-200/70 text-amber-900 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">
                {modelConfig.modelPath}
              </span>
            </div>
            <p className="text-amber-800 text-[11px] mt-0.5">
              {modelConfig.isDemoMode
                ? 'Functional YOLO emulation engine running with Non-Max Suppression and interactive bounding boxes. Place real custom .tflite in /public/models/yolov8_inventory.tflite to switch.'
                : 'Attempting direct tensor evaluation via WebAssembly / TFLite runtime.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id="toggle-demo-mode-quick"
            onClick={() => {
              const updated = { ...modelConfig, isDemoMode: !modelConfig.isDemoMode };
              setModelConfig(updated);
              globalModelDetector.updateConfig(updated);
              globalModelDetector.loadModel();
            }}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-all cursor-pointer ${
              modelConfig.isDemoMode
                ? 'bg-amber-200/80 hover:bg-amber-300/80 text-amber-900 border-amber-300'
                : 'bg-emerald-600 text-white border-emerald-700'
            }`}
          >
            {modelConfig.isDemoMode ? 'Switch to Real Model Hook' : 'Switch to Demo Mock Mode'}
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {confirmedSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-3.5 flex items-center justify-between text-emerald-900 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2 font-semibold text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{confirmedSuccessMessage}</span>
          </div>
          <button
            onClick={() => setConfirmedSuccessMessage(null)}
            className="text-xs text-emerald-700 font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Dual-Column Scanning & Confirmation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Visual Capture Canvas & Trigger Controls (7 cols on LG) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Viewport Canvas */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-md relative aspect-video flex items-center justify-center group">
            {/* 1. Webcam Video Element */}
            {activeTab === 'webcam' && (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-contain ${!isCameraActive ? 'hidden' : 'block'}`}
                  onLoadedMetadata={() => {
                    if (canvasRef.current && videoRef.current) {
                      canvasRef.current.width = videoRef.current.videoWidth;
                      canvasRef.current.height = videoRef.current.videoHeight;
                    }
                  }}
                />

                {!isCameraActive && (
                  <div className="text-center p-6 space-y-2 select-none">
                    <div className="w-14 h-14 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto border border-slate-700">
                      <Camera className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Webcam Inactive</h3>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                        Live video stream will appear here when camera is started
                      </p>
                    </div>
                    {cameraError && (
                      <div className="p-2 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs max-w-md mx-auto mt-2">
                        {cameraError}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* 2. Image Upload View Element */}
            {activeTab === 'upload' && (
              <>
                {uploadedImageSrc ? (
                  <img
                    ref={uploadImageRef}
                    src={uploadedImageSrc}
                    alt="Upload Preview"
                    crossOrigin="anonymous"
                    className="w-full h-full object-contain"
                    onLoad={() => {
                      if (canvasRef.current && uploadImageRef.current) {
                        canvasRef.current.width = uploadImageRef.current.naturalWidth;
                        canvasRef.current.height = uploadImageRef.current.naturalHeight;
                      }
                    }}
                  />
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`w-full h-full rounded-xl flex flex-col items-center justify-center p-6 text-center transition-all ${
                      isDragging
                        ? 'border-2 border-dashed border-[#005f60] bg-[#005f60]/10'
                        : 'bg-slate-900/50'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(e.target.files[0]);
                        }
                      }}
                    />
                    <div className="w-14 h-14 rounded-xl bg-slate-800 text-cyan-400 flex items-center justify-center mb-2 border border-slate-700">
                      <Upload className="w-7 h-7" />
                    </div>
                    <h4 className="text-sm font-bold text-white">Image Viewport</h4>
                    <p className="text-xs text-slate-400 max-w-sm mt-1">
                      Drag & drop an inventory photo here, or click upload below
                    </p>
                  </div>
                )}
              </>
            )}

            {/* 3. High-Precision Canvas Bounding Box Overlay */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-contain pointer-events-auto"
              onMouseMove={(e) => {
                const canvas = canvasRef.current;
                if (!canvas) return;
                const rect = canvas.getBoundingClientRect();
                const mouseX = (e.clientX - rect.left) / rect.width;
                const mouseY = (e.clientY - rect.top) / rect.height;

                const found = detectedBoxes.find(
                  (b) =>
                    mouseX >= b.x &&
                    mouseX <= b.x + b.width &&
                    mouseY >= b.y &&
                    mouseY <= b.y + b.height
                );
                setHoveredBoxId(found ? found.id : null);
              }}
              onClick={() => {
                if (hoveredBoxId) {
                  setSelectedBoxId(selectedBoxId === hoveredBoxId ? null : hoveredBoxId);
                }
              }}
              onMouseLeave={() => setHoveredBoxId(null)}
            />

            {/* Scanning Laser HUD Animation */}
            {isScanning && (
              <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_#22d3ee] animate-bounce pointer-events-none" />
            )}

            {/* Top-Right HUD Badge (FPS & Latency) */}
            {(isCameraActive || uploadedImageSrc) && (
              <div className="absolute top-3 right-3 bg-slate-900/85 backdrop-blur-xs border border-slate-700/80 rounded-md px-2 py-0.5 text-[11px] text-slate-300 font-mono flex items-center gap-2 pointer-events-none">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isScanning ? 'Inferencing...' : `${fps} FPS`}
                </span>
                <span className="text-slate-500">|</span>
                <span>{latencyMs}ms YOLO</span>
              </div>
            )}

            {/* Bottom-Left Live Tag */}
            {isLiveContinuous && (
              <div className="absolute bottom-3 left-3 bg-rose-600/90 text-white rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 shadow-md">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                Live Continuous Scan
              </div>
            )}
          </div>

          {/* Controls Strip Below Canvas */}
          <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
            {activeTab === 'webcam' ? (
              <>
                {!isCameraActive ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full">
                    <button
                      id="ctrl-start-camera"
                      onClick={() => startCamera()}
                      className="flex-1 flex items-center justify-center gap-2.5 bg-[#005f60] hover:bg-[#004a4b] active:scale-[0.99] text-white font-bold text-sm py-3 px-6 rounded-lg shadow-xs transition-all cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Webcam</span>
                    </button>

                    {videoDevices.length > 1 && (
                      <div className="flex items-center justify-center gap-2 bg-slate-100 px-3 py-2.5 rounded-lg border border-slate-200 text-xs shrink-0">
                        <SwitchCamera className="w-3.5 h-3.5 text-slate-500" />
                        <select
                          id="webcam-device-select"
                          value={selectedDeviceId}
                          onChange={(e) => handleDeviceChange(e.target.value)}
                          className="bg-transparent text-slate-700 text-xs font-semibold focus:outline-none cursor-pointer max-w-[160px] truncate"
                        >
                          {videoDevices.map((device, idx) => (
                            <option key={device.deviceId} value={device.deviceId}>
                              {device.label || `Camera ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <button
                        id="ctrl-stop-camera"
                        onClick={stopCamera}
                        className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-3.5 py-2 rounded-lg transition-colors cursor-pointer shadow-2xs"
                      >
                        <Square className="w-3.5 h-3.5" /> Stop Camera
                      </button>

                      <button
                        id="ctrl-continuous-toggle"
                        onClick={toggleContinuousScan}
                        className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer border ${
                          isLiveContinuous
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLiveContinuous ? 'animate-spin' : ''}`} />
                        <span>{isLiveContinuous ? 'Pause Stream' : 'Live Real-Time'}</span>
                      </button>

                      {videoDevices.length > 1 && (
                        <div className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
                          <SwitchCamera className="w-3.5 h-3.5 text-slate-500" />
                          <select
                            id="webcam-device-select-active"
                            value={selectedDeviceId}
                            onChange={(e) => handleDeviceChange(e.target.value)}
                            className="bg-transparent text-slate-700 text-xs font-medium focus:outline-none cursor-pointer max-w-[130px] truncate"
                          >
                            {videoDevices.map((device, idx) => (
                              <option key={device.deviceId} value={device.deviceId}>
                                {device.label || `Camera ${idx + 1}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:justify-end">
                      <button
                        id="ctrl-capture-frame"
                        onClick={processFrame}
                        disabled={isScanning}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-[#005f60] hover:bg-[#004a4b] text-white font-bold text-xs py-2 px-4 rounded-lg shadow-xs transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isScanning ? 'Inferencing...' : 'Detect Objects'}</span>
                      </button>

                      {detectedBoxes.length > 0 && (
                        <button
                          id="ctrl-clear-results"
                          onClick={handleClearResults}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Clear Detections"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {!uploadedImageSrc ? (
                  <div className="w-full">
                    <button
                      id="ctrl-upload-main-btn"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2.5 bg-[#005f60] hover:bg-[#004a4b] active:scale-[0.99] text-white font-bold text-sm py-3 px-6 rounded-lg shadow-xs transition-all cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload Image from Device</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
                    <button
                      id="ctrl-choose-another-img"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs px-3.5 py-2 rounded-lg transition-colors cursor-pointer border border-slate-200"
                    >
                      <Upload className="w-3.5 h-3.5" /> Change Photo
                    </button>

                    <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:justify-end">
                      <button
                        id="ctrl-detect-uploaded-image"
                        onClick={processFrame}
                        disabled={isScanning}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-[#005f60] hover:bg-[#004a4b] text-white font-bold text-xs py-2 px-4 rounded-lg shadow-xs transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isScanning ? 'Inferencing...' : 'Detect Inventory'}</span>
                      </button>

                      {detectedBoxes.length > 0 && (
                        <button
                          id="ctrl-clear-upload-results"
                          onClick={handleClearResults}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Clear Detections"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Column: Detection Confirmation / Review Workflow Panel (5 cols on LG) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                Detection Confirmation
              </h3>
              <p className="text-[11px] text-slate-500">
                Review, verify & edit AI count before updating inventory
              </p>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-bold text-[#005f60] bg-[#005f60]/10 px-2 py-0.5 rounded border border-[#005f60]/20">
                {totalConfirmedCount} Confirmed Units
              </span>
            </div>
          </div>

          {/* Review & Edit List */}
          {summaryItems.length === 0 ? (
            <div className="py-12 text-center space-y-3 text-slate-400">
              <Layers className="w-9 h-9 mx-auto text-slate-300" />
              <div>
                <p className="text-xs font-bold text-slate-700">No objects detected yet</p>
                <p className="text-[11px] text-slate-400 max-w-xs mx-auto mt-1">
                  {activeTab === 'webcam'
                    ? 'Start the webcam and click "Detect Objects" or switch to "Upload Image".'
                    : 'Upload an inventory image and click "Detect Inventory".'}
                </p>
              </div>

              <div className="pt-2">
                <button
                  id="btn-add-missed-item-empty"
                  onClick={() => setIsAddMissingOpen(true)}
                  className="px-3 py-1.5 border border-dashed border-slate-300 hover:border-[#005f60] text-slate-600 hover:text-[#005f60] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item Manually</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="max-h-[380px] overflow-y-auto pr-1 space-y-3">
                {summaryItems.map((item) => {
                  const classColor = getClassColor(item.label);
                  const isAdjusted = !item.isManuallyAdded && item.count !== (item.aiCount ?? item.count);

                  return (
                    <div
                      key={item.id}
                      className="bg-slate-50/80 hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3 transition-colors shadow-2xs"
                    >
                      {/* Top row: Color + Item Name, Unit Type Selector, Remove Action */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                            style={{ backgroundColor: classColor }}
                          />
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {item.label}
                          </span>
                          {item.isManuallyAdded && (
                            <span className="text-[10px] font-semibold text-cyan-800 bg-cyan-100/70 border border-cyan-300 px-1.5 py-0.2 rounded shrink-0">
                              + Added Missed Item
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Unit Selector */}
                          <select
                            value={item.unitType}
                            onChange={(e) => handleUpdateUnitType(item.id, e.target.value as UnitType)}
                            className="bg-white text-slate-700 text-xs font-medium py-1 px-1.5 rounded-md border border-slate-200 focus:outline-none cursor-pointer"
                          >
                            <option value="individual">indiv.</option>
                            <option value="pack">pack</option>
                            <option value="box">box</option>
                            <option value="set">set</option>
                            <option value="roll">roll</option>
                          </select>

                          {/* Remove False Detection Button */}
                          <button
                            onClick={() => handleRemoveDetection(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                            title="Remove false detection"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Remove</span>
                          </button>
                        </div>
                      </div>

                      {/* Middle Comparison Grid: AI Result vs Your Confirmation */}
                      <div className="grid grid-cols-2 gap-3 bg-white p-3 rounded-lg border border-slate-200/90">
                        {/* 1. AI Detection Side */}
                        <div className="space-y-1 border-r border-slate-100 pr-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                            AI Detection
                          </span>
                          <div className="text-xs text-slate-600 space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">Detected:</span>
                              <span className="font-bold text-slate-800">
                                {item.isManuallyAdded ? '0 (Not detected)' : item.aiCount ?? item.count}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">Confidence:</span>
                              <span className="font-mono text-slate-700 font-semibold">
                                {item.isManuallyAdded ? 'Manual' : `${Math.round(item.confidenceAvg * 100)}%`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 2. Human Confirmation Side with Stepper & Input */}
                        <div className="space-y-1 pl-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#005f60] block">
                            Your Confirmation
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.id, -1)}
                              className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold rounded border border-slate-200 cursor-pointer text-sm"
                              title="Decrease quantity"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min="0"
                              value={item.count}
                              onChange={(e) => handleSetExactQuantity(item.id, parseInt(e.target.value))}
                              className="w-14 h-7 text-center font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded text-xs focus:bg-white focus:outline-none focus:border-[#005f60]"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.id, 1)}
                              className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold rounded border border-slate-200 cursor-pointer text-sm"
                              title="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Status / Adjustment Callout */}
                      {item.isManuallyAdded ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-cyan-800 bg-cyan-50/90 px-2.5 py-1 rounded-md border border-cyan-200/80 font-medium">
                          <Info className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                          <span>Added missing item (0 AI detected → {item.count} confirmed)</span>
                        </div>
                      ) : isAdjusted ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-amber-900 bg-amber-50/90 px-2.5 py-1 rounded-md border border-amber-200 font-medium">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            ⚠ Manually adjusted from {item.aiCount} to {item.count}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-900 bg-emerald-50/90 px-2.5 py-1 rounded-md border border-emerald-200 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>✓ Confirmed matching AI count ({item.count})</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Missing Item Button */}
              <button
                id="btn-add-missing-item"
                onClick={() => setIsAddMissingOpen(true)}
                className="w-full py-2 border border-dashed border-slate-300 hover:border-[#005f60] bg-slate-50 hover:bg-[#005f60]/5 text-slate-700 hover:text-[#005f60] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Missing Item</span>
              </button>
            </div>
          )}

          {/* Add Missing Item Modal / Inline Drawer */}
          {isAddMissingOpen && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-xl shadow-2xl border border-slate-200 p-5 max-w-md w-full space-y-4 animate-scaleUp">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#005f60]" />
                    <h4 className="font-bold text-sm text-slate-900">Add Missed Item</h4>
                  </div>
                  <button
                    onClick={() => setIsAddMissingOpen(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleAddMissingItemSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Select Item Name</label>
                    <select
                      value={missingItemLabel}
                      onChange={(e) => {
                        setMissingItemLabel(e.target.value);
                        if (e.target.value !== 'Other Custom Item...') {
                          setCustomMissingLabel('');
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#005f60]"
                    >
                      {availableLabelsList.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {lbl}
                        </option>
                      ))}
                      <option value="Other Custom Item...">Other Custom Item...</option>
                    </select>
                  </div>

                  {missingItemLabel === 'Other Custom Item...' && (
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Custom Item Name</label>
                      <input
                        type="text"
                        value={customMissingLabel}
                        onChange={(e) => setCustomMissingLabel(e.target.value)}
                        placeholder="e.g. Stick, Steel Pipe, Power Drill"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-[#005f60]"
                        autoFocus
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Confirmed Quantity</label>
                      <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                        <button
                          type="button"
                          onClick={() => setMissingItemQuantity((q) => Math.max(1, q - 1))}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={missingItemQuantity}
                          onChange={(e) => setMissingItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full text-center font-bold text-slate-900 bg-white py-1.5 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setMissingItemQuantity((q) => q + 1)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Unit Type</label>
                      <select
                        value={missingItemUnit}
                        onChange={(e) => setMissingItemUnit(e.target.value as UnitType)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#005f60]"
                      >
                        <option value="individual">individual</option>
                        <option value="box">box</option>
                        <option value="pack">pack</option>
                        <option value="set">set</option>
                        <option value="roll">roll</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddMissingOpen(false)}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#005f60] hover:bg-[#004a4b] text-white font-bold cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Confirmation List</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Final Confirmation Options & Update Trigger */}
          {summaryItems.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Inventory Update Behavior
                </label>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <button
                    onClick={() => setUpdateMode('REPLACE_QUANTITY')}
                    className={`py-1.5 px-1 rounded font-medium border text-center transition-colors cursor-pointer ${
                      updateMode === 'REPLACE_QUANTITY'
                        ? 'bg-[#005f60]/10 border-[#005f60] text-[#005f60] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Replace Count
                  </button>
                  <button
                    onClick={() => setUpdateMode('ADD_QUANTITY')}
                    className={`py-1.5 px-1 rounded font-medium border text-center transition-colors cursor-pointer ${
                      updateMode === 'ADD_QUANTITY'
                        ? 'bg-[#005f60]/10 border-[#005f60] text-[#005f60] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Add to Total
                  </button>
                  <button
                    onClick={() => setUpdateMode('UPDATE_LAST_SEEN_ONLY')}
                    className={`py-1.5 px-1 rounded font-medium border text-center transition-colors cursor-pointer ${
                      updateMode === 'UPDATE_LAST_SEEN_ONLY'
                        ? 'bg-[#005f60]/10 border-[#005f60] text-[#005f60] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Audit Only
                  </button>
                </div>
              </div>

              {/* Action Buttons: Cancel vs Confirm & Add to Inventory */}
              <div className="space-y-2 pt-1">
                <button
                  id="btn-confirm-inventory-commit"
                  onClick={handleConfirmAndSave}
                  className="w-full py-3 bg-[#005f60] hover:bg-[#004a4b] active:scale-[0.99] text-white font-bold text-xs sm:text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>✓ Confirm & Add to Inventory ({selectedLocation})</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    id="btn-cancel-scan"
                    onClick={handleClearResults}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Discard Scan</span>
                  </button>

                  <button
                    id="btn-open-reconcile-modal"
                    onClick={() => onOpenReconciliation(selectedLocation, summaryItems)}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer"
                  >
                    <GitCompare className="w-3.5 h-3.5 text-[#005f60]" />
                    <span>Compare Expected</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
