import {
  EditorElement,
  EditorState,
  ImageElement,
  ShapeElement,
  TextElement,
} from '@gitroom/frontend/components/launches/editor/editor.types';

const blobUrlCache = new Map<string, string>();

const loadElementWithSrc = (
  src: string,
  crossOrigin?: string
): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image load failed: ${src}`));
    img.src = src;
  });

export const loadImageSafely = async (
  src: string
): Promise<HTMLImageElement> => {
  if (!src) {
    throw new Error('Empty image src');
  }
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return loadElementWithSrc(src);
  }

  try {
    return await loadElementWithSrc(src, 'anonymous');
  } catch {
    const cached = blobUrlCache.get(src);
    if (cached) {
      return loadElementWithSrc(cached);
    }

    const res = await fetch(src, { mode: 'cors' });
    if (!res.ok) {
      throw new Error(`Image fetch failed (${res.status}): ${src}`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    blobUrlCache.set(src, objUrl);
    return loadElementWithSrc(objUrl);
  }
};

export const ensureStateImages = async (
  state: EditorState,
  images: Map<string, HTMLImageElement>
): Promise<void> => {
  const sources = new Set<string>();
  if (state.background.type === 'image' && state.background.src) {
    sources.add(state.background.src);
  }
  for (const el of state.elements) {
    if (el.kind === 'image' && el.src) {
      sources.add(el.src);
    }
  }

  await Promise.all(
    Array.from(sources).map(async (src) => {
      if (images.has(src)) {
        return;
      }
      try {
        const img = await loadImageSafely(src);
        images.set(src, img);
      } catch {
        // Ignore individual broken image loads so canvas stays usable
      }
    })
  );
};

export const drawRoundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

const drawCoverImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: 'cover' | 'contain'
): void => {
  const iw = img.naturalWidth || img.width || dw;
  const ih = img.naturalHeight || img.height || dh;
  if (!iw || !ih) {
    return;
  }

  if (fit === 'contain') {
    const scale = Math.min(dw / iw, dh / ih);
    const rw = iw * scale;
    const rh = ih * scale;
    ctx.drawImage(img, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh);
    return;
  }

  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
};

const drawBackground = (
  ctx: CanvasRenderingContext2D,
  state: EditorState,
  images: Map<string, HTMLImageElement>
): void => {
  const { width, height, background } = state;

  if (background.type === 'solid') {
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (background.type === 'gradient') {
    const rad = ((background.angle - 90) * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const halfLen =
      (Math.abs(width * Math.cos(rad)) + Math.abs(height * Math.sin(rad))) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * halfLen,
      cy - Math.sin(rad) * halfLen,
      cx + Math.cos(rad) * halfLen,
      cy + Math.sin(rad) * halfLen
    );
    grad.addColorStop(0, background.from);
    grad.addColorStop(1, background.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);
  const img = images.get(background.src);
  if (img) {
    drawCoverImage(ctx, img, 0, 0, width, height, 'cover');
  }
  const overlay = background.overlayOpacity ?? 0;
  if (overlay > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.85, Math.max(0, overlay))})`;
    ctx.fillRect(0, 0, width, height);
  }
};

const drawShape = (ctx: CanvasRenderingContext2D, el: ShapeElement): void => {
  const x = -el.width / 2;
  const y = -el.height / 2;
  const w = el.width;
  const h = el.height;

  ctx.beginPath();
  if (el.shape === 'circle') {
    ctx.ellipse(0, 0, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
  } else if (el.shape === 'pill') {
    drawRoundedRectPath(ctx, x, y, w, h, Math.min(w, h) / 2);
  } else if (el.shape === 'rounded' || el.shape === 'rect') {
    const r = el.shape === 'rect' ? el.borderRadius || 0 : el.borderRadius || 24;
    drawRoundedRectPath(ctx, x, y, w, h, r);
  } else if (el.shape === 'line') {
    drawRoundedRectPath(ctx, x, y, w, Math.max(2, h), Math.max(2, h) / 2);
  } else if (el.shape === 'triangle') {
    ctx.moveTo(0, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  } else if (el.shape === 'star') {
    const spikes = 5;
    const outerX = w / 2;
    const outerY = h / 2;
    const innerX = outerX * 0.44;
    const innerY = outerY * 0.44;
    for (let i = 0; i < spikes * 2; i++) {
      const rx = i % 2 === 0 ? outerX : innerX;
      const ry = i % 2 === 0 ? outerY : innerY;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(angle) * rx;
      const py = Math.sin(angle) * ry;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  }

  if (el.fill) {
    ctx.fillStyle = el.fill;
    ctx.fill();
  }
  if (el.stroke && el.strokeWidth > 0) {
    ctx.strokeStyle = el.stroke;
    ctx.lineWidth = el.strokeWidth;
    ctx.stroke();
  }
};

const drawImageElement = (
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  images: Map<string, HTMLImageElement>
): void => {
  const x = -el.width / 2;
  const y = -el.height / 2;
  const img = images.get(el.src);

  ctx.save();
  drawRoundedRectPath(ctx, x, y, el.width, el.height, el.borderRadius || 0);
  ctx.clip();

  if (!img) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, el.width, el.height);
    ctx.restore();
    return;
  }

  const f = el.filters;
  ctx.filter = `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) blur(${f.blur}px) grayscale(${f.grayscale}%)`;
  drawCoverImage(ctx, img, x, y, el.width, el.height, el.fit);
  ctx.restore();
};

const wrapTextLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const paragraphs = (text || '').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ');
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }

  return lines.length ? lines : [''];
};

const drawTextElement = (ctx: CanvasRenderingContext2D, el: TextElement): void => {
  const pad = el.backgroundColor ? el.padding ?? 16 : 0;
  const x = -el.width / 2;
  const y = -el.height / 2;

  if (el.backgroundColor) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, el.width, el.height, el.borderRadius ?? 16);
    ctx.fillStyle = el.backgroundColor;
    ctx.fill();
    ctx.restore();
  }

  ctx.font = `${el.fontStyle} ${el.fontWeight} ${el.fontSize}px ${el.fontFamily}, sans-serif`;
  ctx.fillStyle = el.color;
  ctx.textBaseline = 'middle';

  const maxLineWidth = Math.max(20, el.width - pad * 2);
  const lines = wrapTextLines(ctx, el.text, maxLineWidth);
  const linePx = el.fontSize * (el.lineHeight || 1.25);
  const totalTextHeight = lines.length * linePx;
  let startY = -totalTextHeight / 2 + linePx / 2;

  if (el.align === 'center') {
    ctx.textAlign = 'center';
  } else if (el.align === 'right') {
    ctx.textAlign = 'right';
  } else {
    ctx.textAlign = 'left';
  }

  const anchorX =
    el.align === 'center'
      ? 0
      : el.align === 'right'
      ? el.width / 2 - pad
      : -el.width / 2 + pad;

  for (const line of lines) {
    ctx.fillText(line, anchorX, startY);
    startY += linePx;
  }
};

const drawElement = (
  ctx: CanvasRenderingContext2D,
  el: EditorElement,
  images: Map<string, HTMLImageElement>
): void => {
  if (el.hidden) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity));
  ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
  if (el.rotation) {
    ctx.rotate((el.rotation * Math.PI) / 180);
  }

  if (el.kind !== 'image' && el.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  }

  if (el.kind === 'shape') {
    drawShape(ctx, el);
  } else if (el.kind === 'image') {
    drawImageElement(ctx, el, images);
  } else {
    drawTextElement(ctx, el);
  }

  ctx.restore();
};

export const renderEditorCanvas = (
  ctx: CanvasRenderingContext2D,
  state: EditorState,
  images: Map<string, HTMLImageElement>
): void => {
  ctx.clearRect(0, 0, state.width, state.height);
  drawBackground(ctx, state, images);
  for (const el of state.elements) {
    drawElement(ctx, el, images);
  }
};

export const exportEditorToBlob = async (
  state: EditorState,
  images: Map<string, HTMLImageElement>
): Promise<Blob> => {
  await ensureStateImages(state, images);

  const offscreen = document.createElement('canvas');
  offscreen.width = state.width;
  offscreen.height = state.height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize export canvas context');
  }

  renderEditorCanvas(ctx, state, images);

  return new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to export canvas as PNG'));
      }
    }, 'image/png');
  });
};
