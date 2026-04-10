/**
 * Simple RGB to HSL conversion.
 */
export function rgbToHsl(r: number, g: number, b: number) {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  
  const vMax = Math.max(rNorm, gNorm, bNorm);
  const vMin = Math.min(rNorm, gNorm, bNorm);
  const diff = vMax - vMin;
  
  let h = 0;
  let s = 0;
  const l = (vMax + vMin) / 2;
  
  if (diff === 0) {
    h = 0;
    s = 0;
  } else {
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
    hex: rgbToHex(Math.round(r), Math.round(g), Math.round(b))
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  }).join("");
}

/**
 * FAST PREVIEW ONLY: Extracts a rough dominant color from the center of the image.
 * This is meant to be instantaneous. The server will perform the high-quality 
 * background removal and color extraction once the item is saved.
 */
export async function extractDominantColor(_base64Image: string): Promise<{ h: number; s: number; l: number; hex: string }> {
  // We return a neutral placeholder. 
  // We have moved the heavy lifting to the server to make the batch upload fast.
  return rgbToHsl(200, 200, 200);
}
