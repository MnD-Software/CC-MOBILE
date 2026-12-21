import type { StoreProduct } from "./contracts";

// Slice centres in percent of each square catalogue photo. New photos
// keep their full frame until a slice has been identified.
const centres: Readonly<Record<string, readonly [number, number]>> = {
  "vanilla-photoroom.avif": [76, 74],
  "milky-caramel-photoroom.avif": [76, 78],
  "simple-straw-photoroom.avif": [81, 75],
  "lemon-berry-2.avif": [76, 77],
  "black-forest-photoroom.avif": [78, 74],
  "choc-mud-cake-1.avif": [76, 77],
  "chocolate-gateau-2.avif": [78, 78],
  "midnight-fantasy-2.avif": [76, 78],
  "choc-orange-seville.avif": [75, 74],
  "chocolate-chip-photoroom-2.avif": [82, 76],
  "milk-chocolate-photoroom.avif": [72, 73],
  "oreo-cake-1.avif": [78, 75],
  "red-velet-photoroom.avif": [74, 75],
  "blueberry-velvet-2-1.avif": [74, 74],
  "buttersscotch.avif": [75, 75],
  "tres-leches-photoroom-2.avif": [75, 74],
  "tiramisu-photoroom.avif": [76, 72],
  "passion-photoroom-5.avif": [74, 74],
  "fresh-fruit-photoroom.avif": [77, 75],
  "pinacolada-photoroom.avif": [73, 74],
  "lemon-gatea-photoroom.avif": [75, 71],
  "mango-mania-photoroom-3.webp": [78, 74],
  "blueberry-cheese-1-1.webp": [76, 74],
  "after-7-mint-photoroom-2-1.webp": [83, 78],
  "vanilla-pond-photoroom-3.avif": [74, 70],
  "choc-orange-photoroom-3.avif": [77, 72],
  "italian-photoroom.avif": [77, 70],
  "american-photoroom-2.avif": [78, 70],
  "red-velvet-photoroom.avif": [77, 70],
  "passion-dream-1.avif": [78, 74],
  "white-forest-photoroom.avif": [78, 74],
  "choco-fruity-1.avif": [77, 78],
  "fraiser-photoroom.avif": [78, 73],
  "cone-truffle-photoroom.avif": [79, 75],
  "marble-2.avif": [77, 74],
  "simple-mocha-photoroom.avif": [78, 75],
  "chocolate-crunch-photoroom-3.avif": [76, 76],
  "rainbow-magic-photoroom-4.webp": [86, 78],
  "blueberry-delight-4.avif": [75, 75],
  "chocolate-truffle-photoroom.avif": [76, 77],
  "straw-gateau-photoroom.avif": [77, 75],
  "choco-velvet-photoroom-2.avif": [74, 76],
  "lotus-biscoff-photoroom.avif": [76, 72],
  "unicorn-11.avif": [16, 65],
};

function photoName(src: string) {
  try {
    const url = src.match(/[?&]url=([^&]+)/)?.[1];
    const path = (url ? decodeURIComponent(url) : src).split(/[?#]/)[0];
    return decodeURIComponent(path.split("/").pop() ?? "").toLowerCase();
  } catch {
    return "";
  }
}

export function sliceArtwork(images: StoreProduct["images"]) {
  for (const image of images) {
    const name = photoName(image.src);
    if (Object.prototype.hasOwnProperty.call(centres, name)) {
      const [x, y] = centres[name];
      return { src: image.src, x: x / 100, y: y / 100 };
    }
  }
  return null;
}
