declare const mobilenet: any;

let model: any = null;
let modelLoadingPromise: Promise<any> | null = null;

/**
 * Returns true when the MobileNet model has been fully loaded.
 */
export function isModelLoaded(): boolean {
  return model !== null;
}

/**
 * Pre-loads the MobileNet model.
 */
export async function loadModel() {
  if (model) return model;
  // Reuse an in-flight load to avoid parallel fetches
  if (modelLoadingPromise) return modelLoadingPromise;
  modelLoadingPromise = mobilenet
    .load({ version: 2, alpha: 1.0 })
    .then((m: any) => {
      model = m;
      modelLoadingPromise = null;
      return m;
    });
  return modelLoadingPromise;
}

/**
 * Maps MobileNet classification results to our wardrobe categories.
 */
function mapLabelToCategory(label: string): string | null {
  const l = label.toLowerCase();

  // Tops
  if (
    l.includes("shirt") ||
    l.includes("jersey") ||
    l.includes("t-shirt") ||
    l.includes("blouse") ||
    l.includes("sweater") ||
    l.includes("cardigan") ||
    l.includes("jacket") ||
    l.includes("coat") ||
    l.includes("vest") ||
    l.includes("hoodie") ||
    l.includes("sweatshirt") ||
    l.includes("suit") ||
    l.includes("tuxedo")
  ) {
    return "Tops";
  }

  // Bottoms
  if (
    l.includes("jean") ||
    l.includes("pants") ||
    l.includes("trousers") ||
    l.includes("shorts") ||
    l.includes("skirt") ||
    l.includes("legging") ||
    l.includes("trunks")
  ) {
    return "Bottoms";
  }

  // Shoes
  if (
    l.includes("shoe") ||
    l.includes("sneaker") ||
    l.includes("boot") ||
    l.includes("sandal") ||
    l.includes("loafer") ||
    l.includes("clog") ||
    l.includes("slipper") ||
    l.includes("pump") ||
    l.includes("high heel")
  ) {
    return "Shoes";
  }

  // Accessories
  if (
    l.includes("hat") ||
    l.includes("cap") ||
    l.includes("scarf") ||
    l.includes("glove") ||
    l.includes("bag") ||
    l.includes("backpack") ||
    l.includes("purse") ||
    l.includes("handbag") ||
    l.includes("belt") ||
    l.includes("tie") ||
    l.includes("watch") ||
    l.includes("glasses") ||
    l.includes("sunglasses") ||
    l.includes("wallet") ||
    l.includes("necklace") ||
    l.includes("bracelet") ||
    l.includes("ring") ||
    l.includes("bonnet") ||
    l.includes("earring")
  ) {
    return "Accessories";
  }

  return null;
}

/**
 * Classifies an image and returns a suggested category.
 * @param imageSrc Data URL or image element
 */
export async function classifyImage(imageSrc: string): Promise<string | null> {
  const m = await loadModel();

  // Create a temporary image element to use with the model
  const img = new Image();
  img.src = imageSrc;

  return new Promise((resolve) => {
    img.onload = async () => {
      const predictions = await m.classify(img);

      // Look for the first prediction that maps to one of our categories
      for (const p of predictions) {
        console.log(p.className);
        const category = mapLabelToCategory(p.className);
        if (category) {
          resolve(category);
          return;
        }
      }

      resolve(null);
    };
    img.onerror = () => resolve(null);
  });
}
