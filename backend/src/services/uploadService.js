const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const config = require('../config/env');

const UPLOADS_ROOT = path.join(__dirname, '..', '..', 'uploads');

const MIME_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx'
};

const EXT_MIME = Object.entries(MIME_EXT).reduce((acc, [mime, ext]) => {
  if (!acc[ext]) acc[ext] = mime;
  return acc;
}, {});

let s3Client = null;
function getR2Client() {
  if (!config.R2.enabled) return null;
  if (!s3Client) {
    s3Client = new S3Client({
      region: 'auto',
      endpoint: config.R2.endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: config.R2.accessKeyId,
        secretAccessKey: config.R2.secretAccessKey
      }
    });
  }
  return s3Client;
}

function sanitizeFileName(name) {
  const base = path.basename(String(name || 'file')).replace(/[^\w.\- ]+/g, '_').trim();
  return base || 'file';
}

function sanitizeSubdir(subdir) {
  return String(subdir || '')
    .replace(/\\/g, '/')
    .split('/')
    .map(seg => seg.trim())
    .filter(seg => seg && seg !== '.' && seg !== '..')
    .map(seg => seg.replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
    .join('/');
}

function extFromName(name) {
  const ext = path.extname(sanitizeFileName(name)).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : '';
}

/**
 * Decodes a dataURL or raw base64 string into { buf, mime }.
 * Returns null when the payload cannot be decoded.
 */
function decodeBase64(dataBase64) {
  if (typeof dataBase64 !== 'string' || !dataBase64.trim()) return null;
  const dataUrlMatch = dataBase64.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
  let b64;
  let mime = null;
  if (dataUrlMatch) {
    mime = dataUrlMatch[1] || null;
    if (!dataUrlMatch[2]) {
      try {
        const buf = Buffer.from(decodeURIComponent(dataUrlMatch[3]), 'utf8');
        return buf.length ? { buf, mime } : null;
      } catch (e) {
        return null;
      }
    }
    b64 = dataUrlMatch[3];
  } else {
    b64 = dataBase64;
  }
  try {
    const buf = Buffer.from(b64, 'base64');
    if (!buf.length) return null;
    return { buf, mime };
  } catch (e) {
    return null;
  }
}

/**
 * Uploads a base64 payload to Cloudflare R2 (when configured) or async local uploads/<subdir>/.
 * Returns the public URL (R2) or '/uploads/<subdir>/<file>' (local), or null on failure.
 */
async function saveBase64Upload(dataBase64, subdir, originalName) {
  const saved = await saveBase64UploadMeta(dataBase64, subdir, originalName);
  return saved ? saved.filePath : null;
}

/**
 * Same as saveBase64Upload but also returns decoded size and detected mime type.
 */
async function saveBase64UploadMeta(dataBase64, subdir, originalName) {
  const decoded = decodeBase64(dataBase64);
  if (!decoded) return null;

  const safeSubdir = sanitizeSubdir(subdir);
  const safeName = sanitizeFileName(originalName);
  const ext = extFromName(safeName) || (decoded.mime && MIME_EXT[decoded.mime]) || '';
  const withoutExt = ext ? safeName.slice(0, -ext.length) : safeName;
  const uniqueRand = Math.random().toString(36).slice(2, 6);
  const fileName = `${Date.now()}-${uniqueRand}-${withoutExt.slice(0, 60)}${ext}`;
  const resolvedMime = decoded.mime || EXT_MIME[ext] || 'application/octet-stream';

  const r2 = getR2Client();
  if (r2) {
    const key = safeSubdir ? `${safeSubdir}/${fileName}` : fileName;
    await r2.send(new PutObjectCommand({
      Bucket: config.R2.bucket,
      Key: key,
      Body: decoded.buf,
      ContentType: resolvedMime
    }));
    return {
      filePath: `${config.R2.publicUrl}/${key}`,
      size: decoded.buf.length,
      mime: resolvedMime
    };
  }

  const targetDir = safeSubdir ? path.join(UPLOADS_ROOT, safeSubdir) : UPLOADS_ROOT;
  await fs.promises.mkdir(targetDir, { recursive: true });
  await fs.promises.writeFile(path.join(targetDir, fileName), decoded.buf);

  return {
    filePath: safeSubdir ? `/uploads/${safeSubdir}/${fileName}` : `/uploads/${fileName}`,
    size: decoded.buf.length,
    mime: resolvedMime
  };
}

/**
 * Deletes an uploaded object from Cloudflare R2 or legacy local disk.
 * Never throws — returns true when deleted.
 */
async function deleteUploadedFile(publicPath) {
  try {
    if (!publicPath || typeof publicPath !== 'string') return false;
    const trimmed = publicPath.trim();

    if (config.R2.enabled && trimmed.startsWith(`${config.R2.publicUrl}/`)) {
      const key = trimmed.slice(config.R2.publicUrl.length + 1).replace(/^\/+/, '');
      if (!key || key.includes('..')) return false;
      const r2 = getR2Client();
      await r2.send(new DeleteObjectCommand({
        Bucket: config.R2.bucket,
        Key: key
      }));
      return true;
    }

    if (trimmed.startsWith('/uploads/')) {
      const rel = trimmed.slice('/uploads/'.length).replace(/\\/g, '/');
      if (rel.includes('..')) return false;
      const filePath = path.join(UPLOADS_ROOT, rel);
      if (!fs.existsSync(filePath)) return false;
      await fs.promises.unlink(filePath);
      return true;
    }

    return false;
  } catch (e) {
    return false;
  }
}

module.exports = {
  UPLOADS_ROOT,
  decodeBase64,
  saveBase64Upload,
  saveBase64UploadMeta,
  deleteUploadedFile
};
