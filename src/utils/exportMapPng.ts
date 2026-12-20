import topoPaperImg from '../assets/images/himalayan_topo_paper_1797762199215.jpg';
import { MAP_HEIGHT, MAP_WIDTH } from '../data/routeData';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Renders the current SVG map over the local topographic paper asset
 * onto a high-resolution (2x scale, 3200x1840) HTML5 Canvas and triggers
 * a clean client-side PNG download.
 */
export async function exportMapPng(
  svgElement: SVGSVGElement,
  filename = 'munsiyari-bike-tour-map.png'
): Promise<void> {
  const scale = 2;
  const width = MAP_WIDTH * scale;
  const height = MAP_HEIGHT * scale;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for PNG export.');
  }

  // Fill archival paper fallback color
  ctx.fillStyle = '#F9F6F0';
  ctx.fillRect(0, 0, width, height);

  // Draw topographic paper texture bitmap directly onto canvas
  try {
    const bgImg = await loadImage(topoPaperImg);
    const imgRatio = bgImg.width / bgImg.height;
    const canvasRatio = width / height;
    let drawW = width;
    let drawH = height;
    let drawX = 0;
    let drawY = 0;
    if (imgRatio > canvasRatio) {
      drawW = height * imgRatio;
      drawX = (width - drawW) / 2;
    } else {
      drawH = width / imgRatio;
      drawY = (height - drawH) / 2;
    }
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
  } catch {
    // Solid alabaster fallback already painted
  }

  // Clone SVG and strip the nested <image> element so browser SVG serialization stays crisp and untainted
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(MAP_WIDTH));
  clone.setAttribute('height', String(MAP_HEIGHT));
  const bgRect = clone.querySelector('rect[fill="#F9F6F0"]');
  if (bgRect) {
    bgRect.setAttribute('fill', 'transparent');
  }
  const nestedImages = clone.querySelectorAll('image');
  nestedImages.forEach((el) => el.remove());

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const svgImg = await loadImage(svgUrl);
    ctx.drawImage(svgImg, 0, 0, width, height);
    const pngUrl = canvas.toDataURL('image/png', 1.0);
    triggerDownload(pngUrl, filename);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Exports a clean standalone vector SVG file.
 */
export function exportMapSvg(
  svgElement: SVGSVGElement,
  filename = 'munsiyari-bike-tour-map.svg'
): void {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(MAP_WIDTH));
  clone.setAttribute('height', String(MAP_HEIGHT));
  clone.querySelectorAll('image').forEach((el) => el.remove());
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
