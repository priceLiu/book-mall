function loadImage(src: string): Promise<HTMLImageElement> {
  const once = (cors: boolean) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("图片加载失败"));
      img.src = src;
    });
  return once(true).catch(() => once(false));
}

function canvasToPng(canvas: HTMLCanvasElement): string {
  try {
    return canvas.toDataURL("image/png");
  } catch {
    throw new Error("当前图片无法在本地合成，请重新上传后再试");
  }
}

/** 把贴纸或形状叠到当前图的偏上居中位置。 */
export async function compositeImageEditorSticker(baseSrc: string, stickerSrc: string): Promise<string> {
  const base = await loadImage(baseSrc);
  const sticker = await loadImage(stickerSrc);
  const w = base.naturalWidth;
  const h = base.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  ctx.drawImage(base, 0, 0, w, h);
  const size = Math.round(Math.min(w, h) * 0.32);
  const x = Math.round((w - size) / 2);
  const y = Math.round(h * 0.16);
  ctx.drawImage(sticker, x, y, size, size);
  return canvasToPng(canvas);
}

/** 给当前图加一圈背景；没有图片时，背景本身成为画布。 */
export async function compositeImageEditorBackground(
  baseSrc: string | null,
  backgroundSrc: string,
): Promise<string> {
  const background = await loadImage(backgroundSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  if (!baseSrc) {
    canvas.width = 1080;
    canvas.height = 1080;
    ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
    return canvasToPng(canvas);
  }
  const base = await loadImage(baseSrc);
  const pad = Math.max(24, Math.round(Math.min(base.naturalWidth, base.naturalHeight) * 0.08));
  canvas.width = base.naturalWidth + pad * 2;
  canvas.height = base.naturalHeight + pad * 2;
  ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(base, pad, pad, base.naturalWidth, base.naturalHeight);
  return canvasToPng(canvas);
}
