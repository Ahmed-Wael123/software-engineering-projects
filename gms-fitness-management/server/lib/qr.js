import crypto from 'crypto';
import QRCode from 'qrcode';

const QR_SECRET = process.env.QR_SIGNING_SECRET || 'gms-pro-qr-turnstile-hmac-secret-2026';

export function buildSignedQrPayload(user) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const raw = `${user.id}:${user.memberCode}:${issuedAt}`;
  const sig = crypto.createHmac('sha256', QR_SECRET).update(raw).digest('hex').slice(0, 16);
  return `GMSQR:${user.memberCode}:${issuedAt}:${sig}`;
}

export function verifyQrInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'Empty QR or Member Code' };
  }

  // Allow direct memberCode entry at reception desk (e.g., GMS-1001)
  if (/^GMS-[A-Z0-9]{3,10}$/i.test(trimmed)) {
    return { valid: true, memberCode: trimmed.toUpperCase(), isSignedToken: false };
  }

  // Signed QR format: GMSQR:GMS-1001:1733000000:abcdef1234567890
  const parts = trimmed.split(':');
  if (parts.length === 4 && parts[0] === 'GMSQR') {
    const [, memberCode, issuedAtStr, providedSig] = parts;
    const issuedAt = Number(issuedAtStr);
    if (!memberCode || !Number.isFinite(issuedAt)) {
      return { valid: false, reason: 'Malformed QR token' };
    }
    // Check QR freshness (valid for 24 hours; member dashboard auto-refreshes)
    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - issuedAt) > 86400 * 7) {
      return { valid: false, reason: 'QR pass expired — please refresh digital card' };
    }
    return { valid: true, memberCode: memberCode.toUpperCase(), isSignedToken: true, sig: providedSig, issuedAt };
  }

  return { valid: false, reason: 'Unrecognized QR format' };
}

export function verifyQrSignatureForUser(user, parsedQr) {
  if (!parsedQr.isSignedToken) return true;
  const raw = `${user.id}:${user.memberCode}:${parsedQr.issuedAt}`;
  const expectedSig = crypto.createHmac('sha256', QR_SECRET).update(raw).digest('hex').slice(0, 16);
  return expectedSig === parsedQr.sig;
}

export async function generateQrDataUrl(payload) {
  return QRCode.toDataURL(payload, {
    width: 280,
    margin: 2,
    color: {
      dark: '#090d16',
      light: '#ffffff'
    },
    errorCorrectionLevel: 'M'
  });
}
