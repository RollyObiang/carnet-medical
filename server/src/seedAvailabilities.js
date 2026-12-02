import { pool } from './db.js';

// Horaires FICTIFS de démonstration : ils ne correspondent pas aux vrais horaires des médecins.
// Jours : 1 = lundi ... 7 = dimanche
const PATTERNS = [
  { days: [1, 2, 3, 4, 5], windows: [['08:00', '12:00'], ['14:00', '17:00']], slot: 30 },
  { days: [2, 3, 4, 5, 6], windows: [['09:00', '13:00']], slot: 30 },
  { days: [1, 3, 5], windows: [['08:00', '12:00'], ['13:30', '16:00']], slot: 20 },
];

const reset = process.argv.includes('--reset');

const client = await pool.connect();
try {
  await client.query('BEGIN');

  if (reset) {
    if (process.env.NODE_ENV === 'production') throw new Error('--reset est interdit en production');
    await client.query('DELETE FROM availabilities');
  }

  const { rows: practitioners } = await client.query(
    `SELECT p.id
     FROM practitioners p
     WHERE p.is_active
       AND NOT EXISTS (SELECT 1 FROM availabilities a WHERE a.practitioner_id = p.id)
     ORDER BY p.created_at, p.id`
  );

  let count = 0;
  for (const [i, p] of practitioners.entries()) {
    const pattern = PATTERNS[i % PATTERNS.length];
    for (const day of pattern.days) {
      for (const [start, end] of pattern.windows) {
        await client.query(
          `INSERT INTO availabilities (practitioner_id, weekday, start_time, end_time, slot_minutes)
           VALUES ($1, $2, $3, $4, $5)`,
          [p.id, day, start, end, pattern.slot]
        );
        count++;
      }
    }
  }

  await client.query('COMMIT');
  console.log(`${count} plages horaires ajoutées pour ${practitioners.length} médecin(s) sans horaires`);
} catch (err) {
  await client.query('ROLLBACK');
  console.error('Erreur :', err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}