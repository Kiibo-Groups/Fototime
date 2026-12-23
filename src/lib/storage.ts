import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getStorageSettings } from '@/lib/settings';

interface StorageConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

async function getStorageConfig(): Promise<StorageConfig> {
  const cfg = await getStorageSettings();

  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket) {
    throw new Error(
      'Faltan credenciales de DigitalOcean Spaces (Endpoint, Bucket, Access Key o Secret Key). Configúralas en SuperAdmin (/portal-control-ft/configuracion) o en .env'
    );
  }

  return cfg;
}

async function createS3Client() {
  const cfg = await getStorageConfig();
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
export function buildPublicSpaceUrl(key: string, cfg: Pick<StorageConfig, 'endpoint' | 'bucket'>): string {
  const cleanEndpoint = cfg.endpoint.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (cleanEndpoint.startsWith(`${cfg.bucket}.`)) {
    return `https://${cleanEndpoint}/${key}`;
  }
  return `https://${cfg.bucket}.${cleanEndpoint}/${key}`;
}

/**
 * Verifies current DigitalOcean Spaces connectivity.
 */
export async function testStorageConnection(): Promise<{
  bucket: string;
  endpoint: string;
  region: string;
  sampleObjects: number;
}> {
  const { client, cfg } = await createS3Client();
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: cfg.bucket,
      MaxKeys: 5,
    })
  );
  return {
    bucket: cfg.bucket,
    endpoint: cfg.endpoint,
    region: cfg.region,
    sampleObjects: res.KeyCount || 0,
  };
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
  const { client, cfg } = await createS3Client();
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
  const { client, cfg } = await createS3Client();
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
  return buildPublicSpaceUrl(key, cfg);
}

/**
 * Generates a temporary signed URL to download a private original photo after payment.
 */
export async function getSignedDownloadUrl(
  key: string,
  downloadFilename?: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { client, cfg } = await createS3Client();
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
  const { client, cfg } = await createS3Client();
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
  const { client, cfg } = await createS3Client();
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
  const { client, cfg } = await createS3Client();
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
