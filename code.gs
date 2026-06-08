// ============================================================
// Google Apps Script - Signed Drive Upload Proxy
// ============================================================

const CONFIG = {
  rootFolderName: 'ĐềThiPDF_2',
  signingSecretPropertyName: 'GAS_SIGNING_SECRET',
  maxTicketAgeMs: 10 * 60 * 1000,
  maxUploadBytesByAction: {
    upload: 45 * 1024 * 1024,
    uploadExam: 45 * 1024 * 1024,
    uploadImage: 12 * 1024 * 1024,
  },
  folderByAction: {
    upload: 'HocLieu',
    uploadExam: 'DeThiVaLoiGiai',
    uploadImage: 'BaiLamHocSinh',
  },
};

function doGet() {
  return okResponse({ ok: true, service: 'Signed Drive Upload Proxy' });
}

function doOptions() {
  return ContentService
    .createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  try {
    const data = parsePayload(e);
    const action = String(data.action || '').trim();

    if (!isKnownAction(action)) {
      return errorResponse('Unknown action');
    }

    if (!isValidDriveTicket(data, action)) {
      return errorResponse('Unauthorized');
    }

    if (action === 'delete') {
      return handleDelete(data);
    }

    return handleUpload(data, action);
  } catch (err) {
    return errorResponse(err && err.message ? err.message : String(err));
  }
}

function parsePayload(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error('Missing request body');
  }

  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    throw new Error('Invalid JSON payload');
  }
}

function isKnownAction(action) {
  return action === 'delete' || isUploadAction(action);
}

function isUploadAction(action) {
  return action === 'upload' || action === 'uploadExam' || action === 'uploadImage';
}

function isValidDriveTicket(data, action) {
  const secret = getSigningSecret();
  const signature = normalizeSignature(data.signature);
  const issuedAt = Number(data.issuedAt);

  if (!secret || !signature || !isFinite(issuedAt)) {
    return false;
  }

  if (Math.abs(Date.now() - issuedAt) > CONFIG.maxTicketAgeMs) {
    return false;
  }

  const expectedSignature = computeHmacSha256Hex(buildDriveTicketPayload(data, action), secret);
  return constantTimeEqual(expectedSignature, signature);
}

function getSigningSecret() {
  return String(PropertiesService
    .getScriptProperties()
    .getProperty(CONFIG.signingSecretPropertyName) || '').trim();
}

function buildDriveTicketPayload(data, action) {
  return [
    String(data.issuedAt || ''),
    action,
    String(data.fileName || data.filename || ''),
    String(data.mimeType || ''),
    String(data.subIdentifier || data.subFolder || ''),
    String(data.fileId || ''),
  ].join('\n');
}

function normalizeSignature(value) {
  const signature = String(value || '').toLowerCase().trim();
  return /^[a-f0-9]{64}$/.test(signature) ? signature : '';
}

function computeHmacSha256Hex(value, secret) {
  const signatureBytes = Utilities.computeHmacSha256Signature(
    value,
    secret,
    Utilities.Charset.UTF_8
  );
  const hex = [];
  for (let i = 0; i < signatureBytes.length; i++) {
    let byteValue = signatureBytes[i];
    if (byteValue < 0) {
      byteValue += 256;
    }
    let byteHex = byteValue.toString(16);
    if (byteHex.length === 1) {
      byteHex = '0' + byteHex;
    }
    hex.push(byteHex);
  }
  return hex.join('');
}

function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function handleUpload(data, action) {
  const fileName = sanitizeName(data.fileName || data.filename || 'file');
  const mimeType = normalizeMimeType(data.mimeType || 'application/octet-stream');
  const fileContent = String(data.fileContent || data.base64 || '');
  const subIdentifier = sanitizeName(data.subIdentifier || data.subFolder || '');

  if (!fileName || !fileContent) {
    return errorResponse('Missing file content or name');
  }

  if (!isAllowedMime(action, mimeType)) {
    return errorResponse('Unsupported file type');
  }

  const base64 = stripDataUrl(fileContent);
  const estimatedSize = estimateBase64Bytes(base64);
  if (estimatedSize > getMaxUploadBytes(action)) {
    return errorResponse('File is too large');
  }

  const bytes = Utilities.base64Decode(base64);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const folder = getTargetFolder(action, subIdentifier);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return okResponse({
    fileId: file.getId(),
    viewUrl: file.getUrl(),
    previewUrl: 'https://drive.google.com/file/d/' + file.getId() + '/preview',
    downloadUrl: 'https://drive.google.com/uc?export=download&id=' + file.getId(),
    filename: file.getName(),
    sizeBytes: file.getSize(),
  });
}

function handleDelete(data) {
  const fileId = String(data.fileId || '').trim();
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
    return errorResponse('Invalid file id');
  }

  try {
    DriveApp.getFileById(fileId).setTrashed(true);
    return okResponse({ deleted: fileId });
  } catch (err) {
    return okResponse({
      deleted: fileId,
      warning: err && err.message ? err.message : String(err),
    });
  }
}

function getMaxUploadBytes(action) {
  return CONFIG.maxUploadBytesByAction[action] || CONFIG.maxUploadBytesByAction.upload;
}

function getTargetFolder(action, subIdentifier) {
  const rootFolder = getOrCreateFolder(DriveApp, CONFIG.rootFolderName);
  const categoryName = CONFIG.folderByAction[action] || 'Khac';
  const categoryFolder = getOrCreateFolder(rootFolder, categoryName);

  if (subIdentifier) {
    return getOrCreateFolder(categoryFolder, subIdentifier);
  }

  return categoryFolder;
}

function getOrCreateFolder(parent, name) {
  const folders = parent.getFoldersByName(name);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parent.createFolder(name);
}

function normalizeMimeType(mimeType) {
  return String(mimeType || '').toLowerCase().trim();
}

function isAllowedMime(action, mimeType) {
  if (action === 'uploadImage') {
    return mimeType.indexOf('image/') === 0;
  }

  if (action === 'uploadExam') {
    return mimeType === 'application/pdf';
  }

  return mimeType === 'application/pdf' || mimeType.indexOf('image/') === 0;
}

function stripDataUrl(value) {
  const marker = ';base64,';
  const markerIndex = value.indexOf(marker);
  if (markerIndex >= 0) {
    return value.substring(markerIndex + marker.length);
  }
  return value;
}

function estimateBase64Bytes(base64) {
  const cleaned = String(base64 || '').replace(/\s/g, '');
  const padding = (cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0);
  return Math.floor(cleaned.length * 3 / 4) - padding;
}

function sanitizeName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|#%{}^~[\]`]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 120);
}

function okResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(Object.assign({ success: true }, data || {})))
    .setMimeType(ContentService.MimeType.JSON);
}

function errorResponse(message) {
  return ContentService
    .createTextOutput(JSON.stringify({ success: false, error: message }))
    .setMimeType(ContentService.MimeType.JSON);
}
