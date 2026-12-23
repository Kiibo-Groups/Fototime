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

  // Build dense repeating diagonal watermark grid (no giant opaque box over faces)
  const cols = 4;
  const rows = 5;
  const tiles: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offsetX = r % 2 === 1 ? width * 0.1 : 0;
      const x = Math.round(((c + 0.5) / cols) * width + offsetX - width * 0.05);
      const y = Math.round(((r + 0.5) / rows) * height);
      tiles.push(
        `<text x="${x}" y="${y}" transform="rotate(-28 ${x} ${y})" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${fontSize}" fill="rgba(255,255,255,${tileOpacity})" stroke="rgba(0,0,0,${(Number(tileOpacity) * 0.5).toFixed(2)})" stroke-width="1" letter-spacing="3">${safeText}</text>`
      );
    }
  }

  const cx = Math.round(width / 2);
  const bottomY = Math.round(height - Math.max(22, centerSubSize * 1.8));

  const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  ${tiles.join('\n  ')}
  <g opacity="${centerOpacity}">
    <text x="${cx}" y="${bottomY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${centerSubSize}" fill="rgba(255,255,255,0.85)" stroke="rgba(0,0,0,0.65)" stroke-width="0.8" letter-spacing="3">MUESTRA PROTEGIDA • FOTOTIME MX</text>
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
