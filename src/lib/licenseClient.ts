export const LICENSE_WHATSAPP_NUMBER = '6282258523573';
export const LICENSE_WHATSAPP_DISPLAY = '0822-5852-3573';

export interface LicenseStatus {
  active: boolean;
  reason: 'active' | 'missing' | 'expired' | 'invalid' | 'loading';
  deviceId: string;
  plan: string | null;
  expiresAt: string | null;
  expiresAtUnix: number | null;
  message: string | null;
}

const DEV_STORAGE_KEY = 'hahastream.dev.licenseKey';
const DEV_DEVICE_ID = 'HS-DEV0-0000-0001';
const LICENSE_PREFIX = 'HS1';
// Public Ed25519 key (matches src-tauri/src/license.rs). Safe to ship publicly.
const PUBLIC_KEY_HEX = '6792a3639fadb33f9f01ca4aba6e67a7e2227fcdf11bb755a6985e3267d84423';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function buildWhatsAppOrderUrl(deviceId: string, renewal = false): string {
  const action = renewal ? 'perpanjang' : 'aktivasi';
  const text = `Halo admin HAHASTREAM, saya mau ${action} license key fitur Akun & Sync.\nID Perangkat saya: ${deviceId}`;
  return `https://wa.me/${LICENSE_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function formatLicenseExpiry(expiresAt: string | null): string {
  if (!expiresAt) return 'Lifetime';
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return 'Tidak diketahui';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatPlanLabel(plan: string | null, expiresAt: string | null): string {
  if (!expiresAt || plan === 'lifetime') return 'Lifetime';
  switch (plan) {
    case '7d':
      return '7 Hari';
    case '30d':
      return '30 Hari';
    case '90d':
      return '90 Hari';
    case '365d':
      return '1 Tahun';
    default:
      return plan ? plan : 'Berjangka';
  }
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(hex.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyKeyInBrowserDev(rawKey: string, deviceId: string): Promise<LicenseStatus> {
  const compact = rawKey.replace(/\s+/g, '');
  const parts = compact.split('.');
  if (parts.length !== 3 || parts[0] !== LICENSE_PREFIX) {
    return {
      active: false,
      reason: 'invalid',
      deviceId,
      plan: null,
      expiresAt: null,
      expiresAtUnix: null,
      message: 'Format license key tidak valid.',
    };
  }

  try {
    const pubKey = await crypto.subtle.importKey(
      'raw',
      hexToBytes(PUBLIC_KEY_HEX),
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlToBytes(parts[2]);
    const dataBytes = new TextEncoder().encode(`${LICENSE_PREFIX}.${parts[1]}`);
    const ok = await crypto.subtle.verify('Ed25519', pubKey, sigBytes, dataBytes);
    if (!ok) {
      return {
        active: false,
        reason: 'invalid',
        deviceId,
        plan: null,
        expiresAt: null,
        expiresAtUnix: null,
        message: 'Signature license key tidak cocok.',
      };
    }

    const payloadJson = new TextDecoder().decode(base64UrlToBytes(parts[1]));
    const payload = JSON.parse(payloadJson) as { v: number; d: string; e: number; p?: string };
    if (payload.v !== 1 || payload.d.trim().toUpperCase() !== deviceId.trim().toUpperCase()) {
      return {
        active: false,
        reason: 'invalid',
        deviceId,
        plan: null,
        expiresAt: null,
        expiresAtUnix: null,
        message: 'License key ini dibuat untuk ID perangkat yang berbeda.',
      };
    }

    const nowUnix = Math.floor(Date.now() / 1000);
    if (payload.e > 0 && nowUnix > payload.e) {
      return {
        active: false,
        reason: 'expired',
        deviceId,
        plan: payload.p || 'custom',
        expiresAt: new Date(payload.e * 1000).toISOString(),
        expiresAtUnix: payload.e,
        message: 'Masa aktif license key sudah habis.',
      };
    }

    return {
      active: true,
      reason: 'active',
      deviceId,
      plan: payload.p || (payload.e === 0 ? 'lifetime' : 'custom'),
      expiresAt: payload.e > 0 ? new Date(payload.e * 1000).toISOString() : null,
      expiresAtUnix: payload.e > 0 ? payload.e : null,
      message: null,
    };
  } catch {
    return {
      active: false,
      reason: 'invalid',
      deviceId,
      plan: null,
      expiresAt: null,
      expiresAtUnix: null,
      message: 'Gagal memverifikasi license key di browser dev.',
    };
  }
}

export async function getLicenseStatus(): Promise<LicenseStatus> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<LicenseStatus>('get_license_status');
  }

  const saved = localStorage.getItem(DEV_STORAGE_KEY);
  if (!saved) {
    return {
      active: false,
      reason: 'missing',
      deviceId: DEV_DEVICE_ID,
      plan: null,
      expiresAt: null,
      expiresAtUnix: null,
      message: null,
    };
  }
  return verifyKeyInBrowserDev(saved, DEV_DEVICE_ID);
}

export async function activateLicense(key: string): Promise<LicenseStatus> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<LicenseStatus>('activate_license', { key });
  }

  const status = await verifyKeyInBrowserDev(key, DEV_DEVICE_ID);
  if (status.active) {
    localStorage.setItem(DEV_STORAGE_KEY, key.replace(/\s+/g, ''));
  }
  return status;
}

export async function clearLicense(): Promise<LicenseStatus> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<LicenseStatus>('clear_license');
  }
  localStorage.removeItem(DEV_STORAGE_KEY);
  return getLicenseStatus();
}
