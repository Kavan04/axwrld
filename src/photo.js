import { PHOTO_MAX_BYTES } from "../shared/limits.js";
import { photoBytes } from "../shared/validateRecipe.js";

/**
 * Shrink a photo the person picked to a JPEG data URL that fits the upload limit:
 * at most 1400 px on the long side, lowering quality until it fits.
 */
export async function photoToDataUrl(file) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    throw new Error("Choose a JPEG, PNG or WebP photo.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That photo couldn't be opened. Try a JPEG or PNG.");
  });
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.85, 0.75, 0.65, 0.5, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (photoBytes(url) <= PHOTO_MAX_BYTES) return url;
  }
  throw new Error("That photo is too detailed to upload. Try a smaller one.");
}
