const getPalette = require("get-rgba-palette");
import { Jimp } from "jimp";
import pool from "../db";

/**
 * Extracts the dominant color from an image buffer.
 * Uses Jimp for decoding and get-rgba-palette for extraction.
 */
export async function extractColorFromServer(imageBuffer: Buffer): Promise<{ hex: string; h: number; s: number; l: number } | null> {
  try {
    // 1. Process with Jimp to shrink and get raw rgba pixels
    const image = await (Jimp as any).read(imageBuffer);
    
    // Scale way down for speed (sampling)
    image.resize({ w: 64 });
    
    const bitmap = (image as any).bitmap;
    const pixels = bitmap.data; // This is a Buffer of RGBA values

    // 2. Extract palette using get-rgba-palette (expects Uint8Array/Buffer of RGBA)
    const palette = getPalette(pixels, 5);
    
    if (!palette || !Array.isArray(palette) || palette.length === 0) {
      return null;
    }

    // Pick a dominant color that isn't too close to absolute black or white
    let r = 0, g = 0, b = 0;
    let found = false;

    for (const rgb of palette) {
      const currR = rgb[0];
      const currG = rgb[1];
      const currB = rgb[2];

      if (typeof currR === 'number' && typeof currG === 'number' && typeof currB === 'number') {
        const brightness = (currR + currG + currB) / 3;
        // Avoid near-black (20) and near-white (235)
        if (brightness > 20 && brightness < 235) {
          r = currR;
          g = currG;
          b = currB;
          found = true;
          break;
        }
      }
    }

    // Fallback to first color if no balanced color found
    if (!found && palette[0]) {
      const first = palette[0];
      r = first[0];
      g = first[1];
      b = first[2];
    }

    if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number') {
      return null;
    }

    return rgbToHsl(r, g, b);
  } catch (err) {
    console.error("Server-side color extraction error:", err);
    return null;
  }
}

/**
 * Updates an item's color coordinates in the background.
 */
export async function processItemColorInBackground(itemId: string, imageBuffer: Buffer) {
  try {
    const color = await extractColorFromServer(imageBuffer);
    if (color) {
      await pool.query(
        "UPDATE clothing_items SET color_hex = $1, color_h = $2, color_s = $3, color_l = $4 WHERE id = $5",
        [color.hex, color.h, color.s, color.l, itemId]
      );
    }
  } catch (err) {
    console.error(`Background color update failed for item ${itemId}:`, err);
  }
}

function rgbToHsl(r: number, g: number, b: number) {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const vMax = Math.max(rNorm, gNorm, bNorm);
  const vMin = Math.min(rNorm, gNorm, bNorm);
  const diff = vMax - vMin;
  let h = 0, s = 0;
  const l = (vMax + vMin) / 2;

  if (diff !== 0) {
    s = l < 0.5 ? diff / (vMax + vMin) : diff / (2 - vMax - vMin);
    if (vMax === rNorm) h = (gNorm - bNorm) / diff;
    else if (vMax === gNorm) h = 2 + (bNorm - rNorm) / diff;
    else if (vMax === bNorm) h = 4 + (rNorm - gNorm) / diff;
    h *= 60;
    if (h < 0) h += 360;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
    hex: "#" + [r, g, b].map(x => x.toString(16).padStart(2, "0")).join("")
  };
}
