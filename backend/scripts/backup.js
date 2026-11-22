/**
 * College Connect — Automated SQLite Database Backup Script
 * Uses better-sqlite3's online backup API for zero-downtime, crash-safe snapshots.
 */

const fs = require('fs');
const path = require('path');
const db = require('../db/pool');

const BACKUP_DIR = path.join(__dirname, '../backups');

async function runBackup() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupFileName = `college_connect_backup_${timestamp}.db`;
  const backupFilePath = path.join(BACKUP_DIR, backupFileName);

  console.log(`\n📦 Starting automated SQLite database backup...`);
  console.log(`   Destination: ${backupFilePath}`);

  const startTime = Date.now();

  try {
    // checkpoint WAL before backup to ensure full flush
    try {
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (e) {
      // ignore if WAL mode not in effect
    }

    // Run online backup
    await db.backup(backupFilePath, {
      progress({ totalPages: total, remainingPages: remaining }) {
        const pct = Math.round(((total - remaining) / total) * 100);
        process.stdout.write(`\r   Progress: ${pct}% (${total - remaining}/${total} pages)`);
      }
    });

    const elapsed = Date.now() - startTime;
    const stats = fs.statSync(backupFilePath);
    const sizeKb = (stats.size / 1024).toFixed(1);

    console.log(`\n\n✅ Database backup completed successfully!`);
    console.log(`   File:     ${backupFileName}`);
    console.log(`   Size:     ${sizeKb} KB`);
    console.log(`   Duration: ${elapsed} ms\n`);

    // Clean up older backups keeping the most recent 10
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith('college_connect_backup_') && f.endsWith('.db'))
      .map(f => ({ name: f, time: fs.statSync(path.join(BACKUP_DIR, f)).mtime.getTime() }))
      .sort((a, b) => b.time - a.time);

    if (files.length > 10) {
      const toDelete = files.slice(10);
      toDelete.forEach(f => {
        fs.unlinkSync(path.join(BACKUP_DIR, f.name));
        console.log(`   🧹 Pruned old backup: ${f.name}`);
      });
    }
  } catch (err) {
    console.error('\n❌ Backup failed:', err.message);
    process.exit(1);
  }
}

runBackup();
