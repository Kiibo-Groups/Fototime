import sharp from 'sharp';
import exifr from 'exifr';

export interface ProcessedPhotoResult {
  previewBuffer: Buffer;
  width: number;
  height: number;
  capturedAt: Date | null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWatermarkSvg(
  width: number,
  height: number,
  watermarkText: string,
  opacityPct: number
): Buffer {
  const safeText = escapeXml(watermarkText || 'FOTOTIME • PREVIEW');
  const clampedOpacity = Math.min(0.85, Math.max(0.12, opacityPct / 100));
  const tileOpacity = (clampedOpacity * 0.65).toFixed(2);
  const centerOpacity = Math.min(0.9, clampedOpacity + 0.15).toFixed(2);

  const fontSize = Math.max(18, Math.round(width * 0.024));
  const centerTitleSize = Math.max(22, Math.round(width * 0.032));
  const centerSubSize = Math.max(11, Math.round(width * 0.014));

  // Build tiled diagonal grid across the image
  const cols = 4;
  const rows = 4;
  const tiles: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = Math.round(((c + 0.5) / cols) * width);
      const y = Math.round(((r + 0.5) / rows) * height);
      tiles.push(
        `<text x="${x}" y="${y}" transform="rotate(-28 ${x} ${y})" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${fontSize}" fill="rgba(255,255,255,${tileOpacity})" letter-spacing="3">${safeText}</text>`
      );
    }
  }

  const boxWidth = Math.min(width * 0.72, Math.max(280, safeText.length * centerTitleSize * 0.75 + 64));
  const boxHeight = Math.round(centerTitleSize * 2.4);
  const boxX = Math.round((width - boxWidth) / 2);
  const boxY = Math.round((height - boxHeight) / 2);
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);

  const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  ${tiles.join('\n  ')}
  <g opacity="${centerOpacity}">
    <rect x="${boxX}" y="${boxY}" width="${boxWidth}" height="${boxHeight}" rx="14" fill="rgba(0,0,0,0.48)" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${centerTitleSize}" fill="#FFFFFF" letter-spacing="4">${safeText}</text>
    <text x="${cx}" y="${cy + centerSubSize + 10}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${centerSubSize}" fill="#FBBF24" letter-spacing="2">MUESTRA PROTEGIDA • FOTOTIME MX</text>
  </g>
</svg>`;

  return Buffer.from(svg);
}

/**
 * Extracts EXIF timestamp, auto-orients the photo, gets real dimensions,
 * and renders a watermarked WebP preview buffer (max 1280px wide).
 */
export async function processPhotoBuffer(
  inputBuffer: Buffer,
  watermarkText = 'FOTOTIME • PREVIEW',
  watermarkOpacity = 35
): Promise<ProcessedPhotoResult> {
  // 1. Extract EXIF capture time if available
  let capturedAt: Date | null = null;
  try {
    const exif = await exifr.parse(inputBuffer, ['DateTimeOriginal', 'CreateDate']);
    const rawDate = exif?.DateTimeOriginal || exif?.CreateDate;
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
      capturedAt = rawDate;
    } else if (typeof rawDate === 'string') {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) capturedAt = parsed;
    }
  } catch {
    // EXIF not present or unreadable; continue gracefully
  }

  // 2. Read oriented original dimensions
  const baseImage = sharp(inputBuffer).rotate();
  const metadata = await baseImage.metadata();
  const origWidth = metadata.width || 1280;
  const origHeight = metadata.height || 853;

  // 3. Resize to max 1280px width for fast preview & burn watermark into pixels
  const resizedPipeline = baseImage.resize({
    width: 1280,
    withoutEnlargement: true,
  });

  const { data: resizedBuffer, info } = await resizedPipeline
    .toBuffer({ resolveWithObject: true });

  const svgOverlay = buildWatermarkSvg(
    info.width,
    info.height,
    watermarkText,
    watermarkOpacity
  );

  const previewBuffer = await sharp(resizedBuffer)
    .composite([{ input: svgOverlay, top: 0, left: 0 }])
    .webp({ quality: 82 })
    .toBuffer();

  return {
    previewBuffer,
    width: origWidth,
    height: origHeight,
    capturedAt,
  };
}
