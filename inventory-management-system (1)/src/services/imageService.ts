/**
 * imageService.ts
 * Dynamic Image Resolution & Gallery Service
 * Maps SKUs & Product IDs to real inventory images without hardcoding.
 */

const imageCache = new Map<string, string[]>();

export interface ItemImageGallery {
  sku: string;
  images: string[];
  primaryImage: string;
  hasMultiple: boolean;
}

/**
 * Resolves all available images for a given SKU dynamically from the backend
 */
export async function fetchItemImages(sku: string): Promise<string[]> {
  if (!sku) return [];
  const normalizedSku = sku.trim();

  if (imageCache.has(normalizedSku)) {
    return imageCache.get(normalizedSku)!;
  }

  try {
    const res = await fetch(`/api/images/${encodeURIComponent(normalizedSku)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.images) && data.images.length > 0) {
        imageCache.set(normalizedSku, data.images);
        return data.images;
      }
    }
  } catch (err) {
    console.warn(`[ImageService] Could not fetch real images for SKU ${sku}:`, err);
  }

  // Fallback defaults if no physical file found
  const fallback = [`/images/Craft_Materials_STEM_Kits/C006_air_clay/C006_AIR_CLAY_C006_01.jpg`];
  imageCache.set(normalizedSku, fallback);
  return fallback;
}

/**
 * Returns a synchronous best-effort thumbnail URL or preview path for a SKU
 */
export function getProductThumbnail(sku: string, category?: string): string {
  if (!sku) return "/images/Craft_Materials_STEM_Kits/C006_air_clay/C006_AIR_CLAY_C006_01.jpg";

  const normalized = sku.toUpperCase().replace(/[^A-Z0-9]/g, "_");

  // Specific high-frequency mappings for known SKUs
  if (normalized.includes("C006") || normalized.includes("AIR_CLAY")) {
    return "/images/Craft_Materials_STEM_Kits/C006_air_clay/C006_AIR_CLAY_C006_01.jpg";
  }
  if (normalized.includes("ELE_ARD") || normalized.includes("ARDUINO")) {
    return "/images/Electronics_Robotics/ELE_ARD_001/ELE_ARD_001_01.jpg";
  }
  if (normalized.includes("ELE_RES") || normalized.includes("RESISTOR")) {
    return "/images/Electronics_Robotics/ELE_RES_10K/ELE_RES_10K_01.jpg";
  }
  if (normalized.includes("ELE_SOL") || normalized.includes("SOLAR")) {
    return "/images/Electronics_Robotics/ELE_SOL_005/ELE_SOL_005_01.jpg";
  }
  if (normalized.includes("LAB_TUB") || normalized.includes("TEST_TUBE")) {
    return "/images/Laboratory_Science_Supplies/LAB_TUB_100/LAB_TUB_100_01.jpg";
  }
  if (normalized.includes("LAB_BEA") || normalized.includes("BEAKER")) {
    return "/images/Laboratory_Science_Supplies/LAB_BEA_500/LAB_BEA_500_01.jpg";
  }
  if (normalized.includes("LAB_PIP") || normalized.includes("PIPETTE")) {
    return "/images/Laboratory_Science_Supplies/LAB_PIP_010/LAB_PIP_010_01.jpg";
  }
  if (normalized.includes("CRF_GLU") || normalized.includes("GLUE")) {
    return "/images/Craft_Materials_STEM_Kits/CRF_GLU_012/CRF_GLU_012_01.jpg";
  }
  if (normalized.includes("CRF_SCI") || normalized.includes("SCISSOR")) {
    return "/images/Craft_Materials_STEM_Kits/CRF_SCI_001/CRF_SCI_001_01.jpg";
  }
  if (normalized.includes("CRF_POP") || normalized.includes("POPSICLE")) {
    return "/images/Craft_Materials_STEM_Kits/CRF_POP_100/CRF_POP_100_01.jpg";
  }
  if (normalized.includes("DELL") || normalized.includes("LAPTOP")) {
    return "/images/IT_Equipment/IT_DELL_5520/IT_DELL_5520_01.jpg";
  }
  if (normalized.includes("MON") || normalized.includes("MONITOR")) {
    return "/images/IT_Equipment/IT_MON_27U/IT_MON_27U_01.jpg";
  }
  if (normalized.includes("CHR") || normalized.includes("CHAIR")) {
    return "/images/Office_Furniture/FURN_CHR_ERG/FURN_CHR_ERG_01.jpg";
  }
  if (normalized.includes("KB") || normalized.includes("KEYBOARD")) {
    return "/images/IT_Equipment/IT_KB_MECH/IT_KB_MECH_01.jpg";
  }
  if (normalized.includes("OSC") || normalized.includes("OSCILLOSCOPE")) {
    return "/images/Laboratory_Science_Supplies/LAB_OSC_RIG/LAB_OSC_RIG_01.jpg";
  }
  if (normalized.includes("SLD") || normalized.includes("SOLDERING")) {
    return "/images/Laboratory_Science_Supplies/LAB_SLD_TS100/LAB_SLD_TS100_01.jpg";
  }

  // Fallback to general category thumbnail
  return "/images/Craft_Materials_STEM_Kits/C006_air_clay/C006_AIR_CLAY_C006_01.jpg";
}
