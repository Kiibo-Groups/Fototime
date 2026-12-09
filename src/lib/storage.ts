import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getStorageConfig() {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const region = process.env.S3_REGION?.trim() || 'us-east-1';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.S3_BUCKET_NAME?.trim();

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(
      'Faltan variables de DigitalOcean Spaces (S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET_NAME) en .env'
    );
  }

  return { endpoint, region, accessKeyId, secretAccessKey, bucket };
}

function createS3Client() {
  const cfg = getStorageConfig();
  const client = new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
    forcePathStyle: false,
  });
  return { client, cfg };
}

/**
 * Builds the public HTTPS URL for a public object stored in DigitalOcean Spaces.
 */
export function buildPublicSpaceUrl(key: string): string {
  const { endpoint, bucket } = getStorageConfig();
  const cleanEndpoint = endpoint.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  // If endpoint already starts with bucket name, don't duplicate it
  if (cleanEndpoint.startsWith(`${bucket}.`)) {
    return `https://${cleanEndpoint}/${key}`;
  }
  return `https://${bucket}.${cleanEndpoint}/${key}`;
}

/**
 * Uploads an encrypted, private high-res original photo (ACL: private).
 * Returns the storage key (never exposed publicly).
 */
export async function uploadPrivateOriginal(
  key: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  const { client, cfg } = createS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ACL: 'private',
      ServerSideEncryption: 'AES256',
    })
  );
  return key;
}

/**
 * Uploads a watermarked WebP preview (ACL: public-read) for fast gallery display.
 * Returns its public HTTPS URL.
 */
export async function uploadPublicPreview(
  key: string,
  buffer: Buffer,
  contentType = 'image/webp'
): Promise<string> {
  const { client, cfg } = createS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ACL: 'public-read',
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
  return buildPublicSpaceUrl(key);
}

/**
 * Generates a temporary signed URL to download a private original photo after payment.
 */
export async function getSignedDownloadUrl(
  key: string,
  downloadFilename?: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { client, cfg } = createS3Client();
  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    ...(downloadFilename
      ? { ResponseContentDisposition: `attachment; filename="${downloadFilename}"` }
      : {}),
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

/**
 * Downloads a private object from DigitalOcean Spaces into a Node Buffer (for ZIP bundling).
 */
export async function getPrivateObjectBuffer(key: string): Promise<Buffer> {
  const { client, cfg } = createS3Client();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
    })
  );
  if (!res.Body) {
    throw new Error(`Empty object body for key: ${key}`);
  }
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}

/**
 * Deletes an object from DigitalOcean Spaces given its key or full URL.
 */
export async function deleteStorageObject(keyOrUrl: string): Promise<void> {
  const { client, cfg } = createS3Client();
  let key = keyOrUrl;
  if (keyOrUrl.startsWith('http://') || keyOrUrl.startsWith('https://')) {
    try {
      const parsed = new URL(keyOrUrl);
      key = parsed.pathname.replace(/^\/+/, '');
    } catch {
      return;
    }
  }
  if (!key) return;
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
    })
  );
}

/**
 * Sums total object count and bytes stored in DigitalOcean Spaces under a given key prefix.
 */
export async function getPrefixStorageStats(prefix: string): Promise<{ count: number; bytes: number }> {
  const { client, cfg } = createS3Client();
  let count = 0;
  let bytes = 0;
  let continuationToken: string | undefined = undefined;

  do {
    const res: ListObjectsV2CommandOutput = await client.send(
      new ListObjectsV2Command({
        Bucket: cfg.bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );
    for (const obj of res.Contents || []) {
      count += 1;
      bytes += obj.Size || 0;
    }
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (continuationToken);

  return { count, bytes };
}
