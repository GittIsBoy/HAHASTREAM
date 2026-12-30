import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), '.license-admin');
const privJwkPath = path.join(outDir, 'private-key.jwk.json');
const pubHexPath = path.join(outDir, 'public-key.hex');

fs.mkdirSync(outDir, { recursive: true });

if (fs.existsSync(privJwkPath) && !process.argv.includes('--force')) {
  const existing = JSON.parse(fs.readFileSync(privJwkPath, 'utf8'));
  const pubRaw = Buffer.from(existing.x, 'base64url');
  console.log('Keypair sudah ada di .license-admin/ (gunakan --force untuk overwrite).');
  console.log('PUBLIC_KEY_HEX=' + pubRaw.toString('hex'));
  process.exit(0);
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');

const privateJwk = privateKey.export({ format: 'jwk' });
const publicJwk = publicKey.export({ format: 'jwk' });
const publicRawBytes = Buffer.from(publicJwk.x, 'base64url'); // 32 bytes
const publicHex = publicRawBytes.toString('hex');

fs.writeFileSync(privJwkPath, JSON.stringify(privateJwk, null, 2) + '\n', { mode: 0o600 });
fs.writeFileSync(pubHexPath, publicHex + '\n');

console.log('Keypair Ed25519 berhasil dibuat di .license-admin/ (sudah di-.gitignore).');
console.log('Simpan baik-baik file private-key.jwk.json dan JANGAN pernah di-upload ke GitHub.');
console.log('PUBLIC_KEY_HEX=' + publicHex);
