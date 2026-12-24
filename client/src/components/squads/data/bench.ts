/** Players outside the XI and the support staff. Made up for the demo, fixed per team. */
const BENCH_POOL: { name: string; role: string }[] = [
  { name: 'Sameer Khan', role: 'Bowler' },
  { name: 'Michael Archer', role: 'Bowler' },
  { name: 'Caleb Jewell', role: 'Batter' },
  { name: 'Iain Carlisle', role: 'Bowler' },
  { name: 'Tim Ward', role: 'Batter' },
  { name: 'Cameron Gannon', role: 'Bowler' },
  { name: 'Ravi Shankar', role: 'All-Rounder' },
  { name: 'Dev Patel', role: 'Wicketkeeper' },
  { name: 'Omkar Joshi', role: 'Batter' },
  { name: 'Farhan Qureshi', role: 'Bowler' },
];

const STAFF_POOL: { name: string; role: string }[] = [
  { name: 'Luke Ronchi', role: 'Head Coach' },
  { name: 'Jeff Vaughan', role: 'Head Coach' },
  { name: 'Rahul Dravid', role: 'Batting Coach' },
  { name: 'Morne Morkel', role: 'Bowling Coach' },
  { name: 'Sairaj Bahutule', role: 'Fielding Coach' },
  { name: 'Anand Rao', role: 'Physio' },
  { name: 'Vikram Rathour', role: 'Analyst' },
  { name: 'Sitanshu Kotak', role: 'Assistant Coach' },
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 100_003;
  return h;
}

export function benchOf(team: string): { name: string; role: string }[] {
  const start = hash(team) % BENCH_POOL.length;
  return Array.from({ length: 4 }, (_, i) => BENCH_POOL[(start + i) % BENCH_POOL.length]);
}

export function staffOf(team: string): { name: string; role: string }[] {
  const start = (hash(team) >> 3) % STAFF_POOL.length;
  return Array.from({ length: 3 }, (_, i) => STAFF_POOL[(start + i * 2) % STAFF_POOL.length]);
}
