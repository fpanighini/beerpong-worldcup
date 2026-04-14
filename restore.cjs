/**
 * Restore Firebase Realtime Database from backup
 * Run: node restore.cjs [filename]
 *
 * If no filename given, uses the most recent backup-*.json file.
 * WARNING: This overwrites ALL data under /beerpong.
 */

const FIREBASE_URL = 'https://dog-calendar-96cd5-default-rtdb.firebaseio.com';
const fs = require('fs');
const path = require('path');

async function restore() {
  let filename = process.argv[2];

  if (!filename) {
    // Find most recent backup file
    const files = fs.readdirSync(__dirname)
      .filter((f) => f.startsWith('backup-') && f.endsWith('.json'))
      .sort()
      .reverse();
    if (files.length === 0) { console.error('No backup files found.'); process.exit(1); }
    filename = files[0];
  }

  const filepath = path.join(__dirname, filename);
  if (!fs.existsSync(filepath)) { console.error(`File not found: ${filename}`); process.exit(1); }

  const data = fs.readFileSync(filepath, 'utf8');
  const size = (Buffer.byteLength(data) / 1024).toFixed(1);
  console.log(`Restoring from ${filename} (${size} KB) ...`);

  const res = await fetch(`${FIREBASE_URL}/beerpong.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: data,
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  console.log('Restore complete.');
}

restore().catch((e) => { console.error('Restore failed:', e.message); process.exit(1); });
