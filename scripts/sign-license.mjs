import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Usage:
//   node scripts/sign-license.mjs HS-XXXX-XXXX-XXXX 30d
//   node scripts/sign-license.mjs HS-XXXX-XXXX-XXXX lifetime
//   node scripts/sign-license.mjs HS-XXXX-XXXX-XXXX 2027-12-31

const [, , rawDeviceId, rawPlan = '30d'] = process.argv;
if (!rawDeviceId) {
  console.error('Usage: node scripts/sign-license.mjs <HS-XXXX-XXXX-XXXX> [7d|30d|90d|365d|lifetime|YYYY-MM-DD]');
  process.exit(1);
}

const deviceId = rawDeviceId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
if (!/^HS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(deviceId)) {
  console.error('Invalid device ID format. Expected HS-XXXX-XXXX-XXXX');
  process.exit(1);
}

const privPath = path.resolve(process.cwd(), '.license-admin', 'private-key.jwk.json');
if (!fs.existsSync(privPath)) {
  console.error('Missing .license-admin/private-key.jwk.json. Run scripts/generate-license-keypair.mjs first.');
  process.exit(1);
}

const jwk = JSON.parse(fs.readFileSync(privPath, 'utf8'));
const privateKey = crypto.createPrivateKey({ key: jwk, format: 'jwk' });

let expiresAtUnix = 0;
let plan = rawPlan.trim().toLowerCase();
if (plan === 'lifetime') {
  expiresAtUnix = 0;
} else if (/^\d{4}-\d{2}-\d{2}$/.test(plan)) {
  const dt = new Date(`${plan}T23:59:59Z`);
  if (Number.isNaN(dt.getTime())) {
    console.error('Invalid date.');
    process.exit(1);
  }
  expiresAtUnix = Math.floor(dt.getTime() / 1000);
  plan = 'custom';
} else {
  const match = /^(\d+)d$/.exec(plan);
  if (!match) {
    console.error('Invalid plan. Use 7d, 30d, 90d, 365d, lifetime, or YYYY-MM-DD.');
    process.exit(1);
  }
  const days = Number(match[1]);
  const end = new Date(Date.now() + days * 86400 * 1000);
  end.setUTCHours(23, 59, 59, 0);
  expiresAtUnix = Math.floor(end.getTime() / 1000);
}

const payload = { v: 1, d: deviceId, e: expiresAtUnix, p: plan };
const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
const signedMessage = Buffer.from(`HS1.${payloadB64}`, 'utf8');
const sigB64 = crypto.sign(null, signedMessage, privateKey).toString('base64url');

console.log(`HS1.${payloadB64}.${sigB64}`);
