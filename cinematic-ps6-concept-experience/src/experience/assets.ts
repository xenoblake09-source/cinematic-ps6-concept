import apocalypse from "../assets/worlds/apocalypse.jpg";
import fantasy from "../assets/worlds/fantasy.jpg";
import immersion from "../assets/worlds/immersion.jpg";
import scifi from "../assets/worlds/scifi.jpg";

/**
 * The four imagined worlds are original, AI-generated concept plates shipped as
 * inlined assets. They are decoded once during the loading sequence and reused
 * as GPU textures — nothing else is fetched at runtime.
 */
export const WORLD_SRC = { fantasy, scifi, apocalypse, immersion } as const;
export type WorldKey = keyof typeof WORLD_SRC;
export const WORLD_KEYS = Object.keys(WORLD_SRC) as WorldKey[];

const images = new Map<WorldKey, HTMLImageElement>();

/** Decode the plates and wait for the display + mono fonts to be ready. */
export async function preloadWorlds(onProgress?: (p: number) => void): Promise<void> {
  let done = 0;
  const total = WORLD_KEYS.length + 1;
  const report = () => onProgress?.(Math.min(1, ++done / total));

  await Promise.all(
    WORLD_KEYS.map(async (key) => {
      const img = new Image();
      img.decoding = "async";
      img.src = WORLD_SRC[key];
      try {
        await img.decode();
      } catch {
        await new Promise<void>((resolve) => {
          if (img.complete) resolve();
          else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        });
      }
      images.set(key, img);
      report();
    })
  );

  try {
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2400))]);
    }
  } catch {
    /* fonts are optional */
  }
  report();
}

export const getWorldImage = (key: WorldKey): HTMLImageElement | undefined => images.get(key);
