import fs from 'node:fs';
import path from 'node:path';

const SECRET_KEYS = [
  'FIREBASE_PRIVATE_KEY',
  'FIREBASE_CLIENT_EMAIL',
  'BREVO_API_KEY',
  'OTP_HMAC_SECRET',
  'CLOUDINARY_API_SECRET',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
];

function loadSecrets(envPath) {
  if (!fs.existsSync(envPath)) return [];
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    if (!SECRET_KEYS.includes(key)) continue;
    const raw = line.slice(idx + 1).trim().replace(/^"|"$/g, '');
    if (raw.length >= 10) {
      out.push([key, raw.slice(0, 28)]);
    }
  }
  return out;
}

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

const distDir = path.resolve('dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ not found. Run npm run build first.');
  process.exit(1);
}

const secrets = loadSecrets(path.resolve('.env'));
const files = walk(distDir);
let leaks = 0;

for (const file of files) {
  if (/\.(png|jpg|jpeg|webp|ico)$/i.test(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  for (const [key, snippet] of secrets) {
    if (content.includes(snippet)) {
      console.error(`SECRET LEAK DETECTED: ${key} in ${path.relative(process.cwd(), file)}`);
      leaks++;
    }
  }
}

console.log(`Checked ${files.length} files in dist/ against ${secrets.length} server secrets. Leaks found: ${leaks}`);
if (leaks > 0) process.exit(1);
