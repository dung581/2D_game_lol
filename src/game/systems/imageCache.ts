const imageCache = new Map<string, HTMLImageElement>();

function getOrCreateImage(src: string): HTMLImageElement {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }
  return img;
}

export function getCachedImage(src: string): HTMLImageElement | null {
  const img = getOrCreateImage(src);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Use the renderer's own cache so the loading screen doesn't download twice. */
export async function prepareImage(src: string, signal: AbortSignal): Promise<void> {
  if (typeof Image === 'undefined' || signal.aborted) return;
  const img = getOrCreateImage(src);
  if (!img.complete) {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        img.removeEventListener('load', loaded);
        img.removeEventListener('error', error);
        signal.removeEventListener('abort', loaded);
      };
      const loaded = () => { cleanup(); resolve(); };
      const error = () => { cleanup(); reject(new Error(`Image unavailable: ${src}`)); };
      img.addEventListener('load', loaded, { once: true });
      img.addEventListener('error', error, { once: true });
      signal.addEventListener('abort', loaded, { once: true });
      if (img.complete || signal.aborted) loaded();
    });
  }
  if (signal.aborted) return;
  if (img.naturalWidth === 0) throw new Error(`Image unavailable: ${src}`);
  await img.decode?.();
}
