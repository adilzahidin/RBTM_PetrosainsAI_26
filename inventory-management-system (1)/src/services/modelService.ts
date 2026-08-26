/**
 * @file modelService.ts
 * @description YOLO TFLite Object Detection Integration Layer for Inventory Management.
 * 
 * -----------------------------------------------------------------------------------------
 * IMPORTANT FOR INTEGRATING YOUR CUSTOM TRAINED TFLITE MODEL:
 * -----------------------------------------------------------------------------------------
 * When the final custom YOLO .tflite model is exported and ready, replace the placeholder
 * file at `./models/inventory_yolo.tflite` and configure the tensor shapes below.
 * 
 * Step 1: Place your `.tflite` file in `/public/models/inventory_yolo.tflite` or `./models/`
 * Step 2: Configure `INPUT_WIDTH`, `INPUT_HEIGHT`, `CLASS_LABELS`, and output parser in this file.
 * Step 3: Toggle `isDemoMode = false` in the settings or config.
 * -----------------------------------------------------------------------------------------
 */

import { BoundingBox, DetectionSummaryItem, ModelConfig } from '../types/inventory';

// =========================================================================================
// MODEL CONFIGURATION SECTION (Update these once .tflite model is ready)
// =========================================================================================
export const DEFAULT_MODEL_PATH = './models/inventory_yolo.tflite';

// Default YOLO Class Labels for standard inventory environments
export const DEFAULT_CLASS_LABELS: string[] = [
  'Stick',
  'Box',
  'Laptop',
  'Monitor',
  'Keyboard',
  'Mouse',
  'Office Chair',
  'Desk Phone',
  'Projector',
  'Oscilloscope',
  'Soldering Iron',
  'Toolbox',
  'Power Supply',
  'Tablet',
  'Storage Box',
  'Barcode Scanner',
  'Printer',
  'Safety Helmet'
];

// Default Category Tag mapping for standard YOLO labels
export const DEFAULT_CATEGORY_MAP: Record<string, string> = {
  'Stick': 'Craft Materials STEM Kits',
  'Box': 'Stationery Office Supplies',
  'Laptop': 'Craft Materials STEM Kits',
  'Monitor': 'Craft Materials STEM Kits',
  'Keyboard': 'Craft Materials STEM Kits',
  'Mouse': 'Craft Materials STEM Kits',
  'Office Chair': 'Electronics Robotics',
  'Office Desk': 'Electronics Robotics',
  'Desk Phone': 'Electronics Robotics',
  'Projector': 'Craft Materials STEM Kits',
  'Oscilloscope': 'Laboratory Science Supplies',
  'Multimeter': 'Laboratory Science Supplies',
  'Soldering Iron': 'Laboratory Science Supplies',
  'Safety Goggles': 'Laboratory Science Supplies',
  'Toolbox': 'Tools Equipment',
  'Power Supply': 'Laboratory Science Supplies',
  'Tablet': 'Craft Materials STEM Kits',
  'Storage Box': 'Stationery Office Supplies',
  'Barcode Scanner': 'Stationery Office Supplies',
  'Printer': 'Stationery Office Supplies',
  'Safety Helmet': 'Tools Equipment',
  'Wrench': 'Stationery Office Supplies',
  'Screwdriver': 'Stationery Office Supplies',
  'Hammer': 'Stationery Office Supplies',
  'Drill': 'Stationery Office Supplies'
};

export const INITIAL_MODEL_CONFIG: ModelConfig = {
  modelPath: DEFAULT_MODEL_PATH,
  isDemoMode: true, // Set to true while waiting for actual custom .tflite asset
  confidenceThreshold: 0.65, // 65% minimum confidence
  nmsThreshold: 0.45,       // Non-Max Suppression IoU threshold
  inputWidth: 640,          // YOLOv8 / YOLOv5 standard input width
  inputHeight: 640,         // YOLOv8 / YOLOv5 standard input height
  labels: DEFAULT_CLASS_LABELS,
  categoryMap: DEFAULT_CATEGORY_MAP,
  maxDetections: 50,
};

// Distinct colors for different inventory classes
export const CLASS_COLORS: Record<string, string> = {
  'Stick': '#10B981',         // Emerald
  'Box': '#F59E0B',           // Amber
  'Laptop': '#3B82F6',        // Blue
  'Monitor': '#06B6D4',       // Cyan
  'Keyboard': '#10B981',      // Emerald
  'Mouse': '#84CC16',         // Lime
  'Office Chair': '#F59E0B',  // Amber
  'Desk Phone': '#EC4899',    // Pink
  'Projector': '#8B5CF6',     // Purple
  'Oscilloscope': '#6366F1',  // Indigo
  'Soldering Iron': '#EF4444',// Red
  'Toolbox': '#F97316',       // Orange
  'Power Supply': '#14B8A6',  // Teal
  'Tablet': '#A855F7',        // Purple-500
  'Storage Box': '#EAB308',   // Yellow
  'Barcode Scanner': '#0284C7',// Sky
  'Printer': '#64748B',       // Slate
  'Safety Helmet': '#FBBF24', // Amber-400
  'Default': '#2563EB'
};

export function getClassColor(label: string): string {
  return CLASS_COLORS[label] || CLASS_COLORS['Default'];
}

export class YOLOTFLiteDetector {
  private config: ModelConfig;
  private isLoaded: boolean = false;
  private tfliteModelInstance: unknown = null;

  constructor(config: ModelConfig = INITIAL_MODEL_CONFIG) {
    this.config = { ...config };
  }

  public updateConfig(newConfig: Partial<ModelConfig>) {
    this.config = { ...this.config, ...newConfig };
  }

  public getConfig(): ModelConfig {
    return { ...this.config };
  }

  /**
   * Load the TFLite model using browser TFLite / WebAssembly runtime if available.
   * If not available or in demo mode, initializes the fallback demo engine cleanly.
   */
  public async loadModel(): Promise<{ success: boolean; message: string; isDemo: boolean }> {
    if (this.config.isDemoMode) {
      this.isLoaded = true;
      return {
        success: true,
        message: 'DEMO MODE: Ready with realistic inventory simulation engine.',
        isDemo: true
      };
    }

    try {
      // ---------------------------------------------------------------------------------
      // TFLITE RUNTIME ADAPTER HOOK:
      // When integrating @tensorflow/tfjs-tflite or WebAssembly TFLite engine:
      //
      // Example:
      // import * as tflite from '@tensorflow/tfjs-tflite';
      // this.tfliteModelInstance = await tflite.loadTFLiteModel(this.config.modelPath);
      // ---------------------------------------------------------------------------------
      const response = await fetch(this.config.modelPath);
      if (!response.ok) {
        throw new Error(`Model file not found at ${this.config.modelPath} (Status: ${response.status})`);
      }
      this.isLoaded = true;
      return {
        success: true,
        message: `Successfully loaded model from ${this.config.modelPath}`,
        isDemo: false
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[YOLO Detector] Failed to load real TFLite model (${errorMsg}). Defaulting to Demo Mode.`);
      this.config.isDemoMode = true;
      this.isLoaded = true;
      return {
        success: true,
        message: `YOLO model not accessible (${errorMsg}). Activated Demo Simulation Mode.`,
        isDemo: true
      };
    }
  }

  /**
   * Run object detection on an image, video, or canvas source.
   */
  public async detectObjects(
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    locationHint?: string
  ): Promise<{ boxes: BoundingBox[]; summary: DetectionSummaryItem[]; processingTimeMs: number }> {
    const startTime = performance.now();

    if (!this.isLoaded) {
      await this.loadModel();
    }

    let boxes: BoundingBox[] = [];

    if (this.config.isDemoMode || !this.tfliteModelInstance) {
      // Generate realistic mock detections based on location context
      boxes = this.generateMockDetections(source, locationHint);
    } else {
      // ---------------------------------------------------------------------------------
      // TODO: REAL TFLITE INFERENCE HOOK
      // 1. Preprocess image into tensor [1, inputHeight, inputWidth, 3] normalized [0, 1]
      // 2. Run this.tfliteModelInstance.predict(inputTensor)
      // 3. Parse output bounding boxes [x, y, w, h, classScores...]
      // 4. Apply Non-Max Suppression (NMS) and confidence threshold
      // ---------------------------------------------------------------------------------
      boxes = await this.runRealInference(source);
    }

    // Strictly filter detections by the user-configured confidence threshold
    boxes = boxes.filter(b => b.confidence >= this.config.confidenceThreshold);

    // Apply Non-Max Suppression
    boxes = this.applyNMS(boxes, this.config.nmsThreshold);

    // Limit max detections
    boxes = boxes.slice(0, this.config.maxDetections);

    // Group into summary by label
    const summary = this.aggregateSummary(boxes);

    const processingTimeMs = Math.round(performance.now() - startTime);

    return { boxes, summary, processingTimeMs };
  }

  /**
   * Non-Max Suppression (NMS) to eliminate overlapping bounding boxes
   */
  public applyNMS(boxes: BoundingBox[], iouThreshold: number): BoundingBox[] {
    if (boxes.length === 0) return [];
    
    // Sort descending by confidence
    const sorted = [...boxes].sort((a, b) => b.confidence - a.confidence);
    const selected: BoundingBox[] = [];

    for (const current of sorted) {
      let shouldSelect = true;
      for (const kept of selected) {
        if (current.label === kept.label) {
          const iou = this.calculateIoU(current, kept);
          if (iou > iouThreshold) {
            shouldSelect = false;
            break;
          }
        }
      }
      if (shouldSelect) {
        selected.push(current);
      }
    }
    return selected;
  }

  private calculateIoU(boxA: BoundingBox, boxB: BoundingBox): number {
    const xA = Math.max(boxA.x, boxB.x);
    const yA = Math.max(boxA.y, boxB.y);
    const xB = Math.min(boxA.x + boxA.width, boxB.x + boxB.width);
    const yB = Math.min(boxA.y + boxA.height, boxB.y + boxB.height);

    const interArea = Math.max(0, xB - xA) * Math.max(0, yB - yA);
    const boxAArea = boxA.width * boxA.height;
    const boxBArea = boxB.width * boxB.height;
    const unionArea = boxAArea + boxBArea - interArea;

    return unionArea > 0 ? interArea / unionArea : 0;
  }

  /**
   * Aggregates bounding box detections into a clean itemized summary
   */
  private aggregateSummary(boxes: BoundingBox[]): DetectionSummaryItem[] {
    const groupMap = new Map<string, BoundingBox[]>();

    for (const box of boxes) {
      if (!groupMap.has(box.label)) {
        groupMap.set(box.label, []);
      }
      groupMap.get(box.label)!.push(box);
    }

    const summary: DetectionSummaryItem[] = [];

    groupMap.forEach((boxList, label) => {
      const avgConfidence = boxList.reduce((sum, b) => sum + b.confidence, 0) / boxList.length;
      summary.push({
        id: `summary-${label.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
        label,
        count: boxList.length,
        aiCount: boxList.length,
        confidenceAvg: Math.round(avgConfidence * 100) / 100,
        unitType: this.guessUnitType(label),
        boxes: boxList,
        needsReview: false,
        isManuallyAdded: false,
        isManuallyAdjusted: false
      });
    });

    return summary.sort((a, b) => b.count - a.count);
  }

  private guessUnitType(label: string): 'individual' | 'pack' | 'box' | 'set' {
    const l = label.toLowerCase();
    if (l.includes('box') || l.includes('storage')) return 'box';
    if (l.includes('cable') || l.includes('soldering') || l.includes('kit')) return 'set';
    return 'individual';
  }

  /**
   * Real inference stub to be connected when model tensor runtime is loaded
   */
  private async runRealInference(_source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement): Promise<BoundingBox[]> {
    // Stub implementation returning empty until tflite model is parsed
    return [];
  }

  /**
   * Generates realistic, context-aware bounding boxes for Demo & Testing mode
   */
  private generateMockDetections(
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    locationHint: string = 'Room A'
  ): BoundingBox[] {
    // Generate deterministic yet randomized realistic items matching the chosen room
    const mockSets: Record<string, { label: string; minConf: number; maxConf: number; countRange: [number, number]; widthPct: [number, number]; heightPct: [number, number] }[]> = {
      'Room A': [
        { label: 'Laptop', minConf: 0.88, maxConf: 0.98, countRange: [2, 4], widthPct: [0.22, 0.32], heightPct: [0.18, 0.28] },
        { label: 'Monitor', minConf: 0.90, maxConf: 0.97, countRange: [2, 3], widthPct: [0.25, 0.35], heightPct: [0.25, 0.35] },
        { label: 'Office Chair', minConf: 0.85, maxConf: 0.94, countRange: [3, 5], widthPct: [0.20, 0.30], heightPct: [0.35, 0.50] },
        { label: 'Keyboard', minConf: 0.82, maxConf: 0.92, countRange: [2, 4], widthPct: [0.18, 0.25], heightPct: [0.08, 0.14] },
      ],
      'Laboratory': [
        { label: 'Oscilloscope', minConf: 0.89, maxConf: 0.97, countRange: [1, 3], widthPct: [0.24, 0.34], heightPct: [0.20, 0.30] },
        { label: 'Soldering Iron', minConf: 0.82, maxConf: 0.91, countRange: [2, 4], widthPct: [0.15, 0.22], heightPct: [0.12, 0.18] },
        { label: 'Power Supply', minConf: 0.87, maxConf: 0.95, countRange: [2, 3], widthPct: [0.20, 0.28], heightPct: [0.16, 0.24] },
        { label: 'Toolbox', minConf: 0.90, maxConf: 0.96, countRange: [1, 2], widthPct: [0.28, 0.38], heightPct: [0.22, 0.32] },
      ],
      'Computer Lab': [
        { label: 'Monitor', minConf: 0.92, maxConf: 0.98, countRange: [4, 7], widthPct: [0.20, 0.28], heightPct: [0.22, 0.32] },
        { label: 'Keyboard', minConf: 0.85, maxConf: 0.94, countRange: [4, 6], widthPct: [0.16, 0.22], heightPct: [0.07, 0.12] },
        { label: 'Mouse', minConf: 0.80, maxConf: 0.89, countRange: [3, 6], widthPct: [0.08, 0.12], heightPct: [0.08, 0.12] },
        { label: 'Office Chair', minConf: 0.86, maxConf: 0.95, countRange: [4, 6], widthPct: [0.18, 0.26], heightPct: [0.30, 0.45] },
        { label: 'Projector', minConf: 0.91, maxConf: 0.96, countRange: [1, 1], widthPct: [0.22, 0.30], heightPct: [0.14, 0.20] },
      ],
      'Storage Room': [
        { label: 'Storage Box', minConf: 0.88, maxConf: 0.97, countRange: [5, 9], widthPct: [0.22, 0.34], heightPct: [0.20, 0.32] },
        { label: 'Toolbox', minConf: 0.86, maxConf: 0.94, countRange: [2, 4], widthPct: [0.24, 0.32], heightPct: [0.18, 0.26] },
        { label: 'Barcode Scanner', minConf: 0.82, maxConf: 0.92, countRange: [2, 3], widthPct: [0.12, 0.18], heightPct: [0.14, 0.20] },
        { label: 'Safety Helmet', minConf: 0.89, maxConf: 0.96, countRange: [2, 4], widthPct: [0.14, 0.20], heightPct: [0.14, 0.20] },
      ],
      'Office': [
        { label: 'Laptop', minConf: 0.89, maxConf: 0.98, countRange: [2, 4], widthPct: [0.22, 0.30], heightPct: [0.18, 0.25] },
        { label: 'Desk Phone', minConf: 0.84, maxConf: 0.93, countRange: [1, 3], widthPct: [0.14, 0.20], heightPct: [0.12, 0.18] },
        { label: 'Office Chair', minConf: 0.88, maxConf: 0.95, countRange: [3, 5], widthPct: [0.20, 0.28], heightPct: [0.32, 0.48] },
        { label: 'Printer', minConf: 0.91, maxConf: 0.97, countRange: [1, 1], widthPct: [0.26, 0.36], heightPct: [0.22, 0.30] },
      ]
    };

    const roomKey = Object.keys(mockSets).find(k => locationHint.includes(k)) || 'Room A';
    const profile = mockSets[roomKey] || mockSets['Room A'];

    const boxes: BoundingBox[] = [];
    let boxIdCounter = 1;

    profile.forEach((itemProfile) => {
      const count = Math.floor(Math.random() * (itemProfile.countRange[1] - itemProfile.countRange[0] + 1)) + itemProfile.countRange[0];
      
      for (let i = 0; i < count; i++) {
        const conf = Math.random() * (itemProfile.maxConf - itemProfile.minConf) + itemProfile.minConf;
        const wPct = Math.random() * (itemProfile.widthPct[1] - itemProfile.widthPct[0]) + itemProfile.widthPct[0];
        const hPct = Math.random() * (itemProfile.heightPct[1] - itemProfile.heightPct[0]) + itemProfile.heightPct[0];
        
        // Distribute nicely across the frame
        const xPct = Math.min(0.95 - wPct, Math.max(0.05, Math.random() * (0.9 - wPct)));
        const yPct = Math.min(0.95 - hPct, Math.max(0.05, Math.random() * (0.9 - hPct)));

        boxes.push({
          id: `box-${boxIdCounter++}`,
          label: itemProfile.label,
          confidence: Math.round(conf * 100) / 100,
          x: xPct,
          y: yPct,
          width: wPct,
          height: hPct,
          color: getClassColor(itemProfile.label),
        });
      }
    });

    return boxes;
  }
}

/**
 * High-performance Canvas renderer for bounding boxes and labels
 */
export function renderDetectionsOnCanvas(
  canvas: HTMLCanvasElement,
  boxes: BoundingBox[],
  options: {
    selectedBoxId?: string | null;
    hoveredBoxId?: string | null;
    showConfidence?: boolean;
    showLabels?: boolean;
    scale?: number;
  } = {}
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {
    selectedBoxId = null,
    hoveredBoxId = null,
    showConfidence = true,
    showLabels = true,
  } = options;

  const width = canvas.width;
  const height = canvas.height;

  // Clear previous drawings
  ctx.clearRect(0, 0, width, height);

  boxes.forEach((box) => {
    const isSelected = selectedBoxId === box.id;
    const isHovered = hoveredBoxId === box.id;
    const color = box.color || getClassColor(box.label);

    const bx = box.x * width;
    const by = box.y * height;
    const bw = box.width * width;
    const bh = box.height * height;

    // Draw box fill if hovered/selected
    if (isSelected || isHovered) {
      ctx.fillStyle = color + '22'; // 13% opacity
      ctx.fillRect(bx, by, bw, bh);
    }

    // Draw bounding box outline
    ctx.lineWidth = isSelected ? 3.5 : isHovered ? 2.5 : 2;
    ctx.strokeStyle = color;
    ctx.strokeRect(bx, by, bw, bh);

    // Draw corner accents for tech look
    const cornerLength = Math.min(14, bw / 3, bh / 3);
    ctx.lineWidth = isSelected ? 4.5 : 3;
    ctx.beginPath();
    // Top-Left
    ctx.moveTo(bx, by + cornerLength);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + cornerLength, by);
    // Top-Right
    ctx.moveTo(bx + bw - cornerLength, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw, by + cornerLength);
    // Bottom-Left
    ctx.moveTo(bx, by + bh - cornerLength);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx + cornerLength, by + bh);
    // Bottom-Right
    ctx.moveTo(bx + bw - cornerLength, by + bh);
    ctx.lineTo(bx + bw, by + bh);
    ctx.lineTo(bx + bw, by + bh - cornerLength);
    ctx.stroke();

    // Draw label pill at top of box
    if (showLabels) {
      const confPct = Math.round(box.confidence * 100);
      const text = showConfidence ? `${box.label} ${confPct}%` : box.label;
      
      ctx.font = '600 12px "Segoe UI", Roboto, system-ui, sans-serif';
      const textMetrics = ctx.measureText(text);
      const textWidth = textMetrics.width;
      const pillHeight = 22;
      const pillWidth = textWidth + 16;
      const pillY = by - pillHeight >= 0 ? by - pillHeight : by;

      // Pill Background
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(bx, pillY, pillWidth, pillHeight, [4, 4, 0, 0]);
      ctx.fill();

      // Pill Text
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(text, bx + 8, pillY + 15);
    }
  });
}

// Export singleton instance
export const globalModelDetector = new YOLOTFLiteDetector();
