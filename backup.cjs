/**
 * Backup Firebase Realtime Database
 * Run: node backup.cjs
 *
 * Saves /beerpong to a timestamped JSON file.
 */

const FIREBASE_URL = 'https://dog-calendar-96cd5-default-rtdb.firebaseio.com';
const fs = require('fs');
const path = require('path');

async function backup() {
  const date = new Date().toISOString().slice(0, 10);
  const filename = `backup-${date}.json`;
  const filepath = path.join(__dirname, filename);

  console.log('Downloading /beerpong ...');
  const res = await fetch(`${FIREBASE_URL}/beerpong.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();

  fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
  console.log(`Saved to ${filename} (${(fs.statSync(filepath).size / 1024).toFixed(1)} KB)`);
}

backup().catch((e) => { console.error('Backup failed:', e.message); process.exit(1); });
