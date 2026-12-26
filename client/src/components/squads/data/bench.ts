const TEAM_BENCH: Record<string, { name: string; role: string }[]> = {
  'Royal Challengers Bengaluru': [
    { name: 'Michael Archer', role: 'Bowler' },
    { name: 'Caleb Jewell', role: 'Batter' },
    { name: 'Iain Carlisle', role: 'Bowler' },
    { name: 'Tim Ward', role: 'Batter' },
  ],
  'Sunrisers Hyderabad': [
    { name: 'Ravi Shankar', role: 'All-Rounder' },
    { name: 'Dev Patel', role: 'Wicketkeeper' },
    { name: 'Omkar Joshi', role: 'Batter' },
    { name: 'Farhan Qureshi', role: 'Bowler' },
  ],
  'Mumbai Indians': [
    { name: 'Sameer Khan', role: 'Bowler' },
    { name: 'Cameron Gannon', role: 'Bowler' },
    { name: 'Aryan Verma', role: 'Batter' },
    { name: 'Kabir Sharma', role: 'All-Rounder' },
  ],
  'Chennai Super Kings': [
    { name: 'Yashwant Rao', role: 'Batter' },
    { name: 'Karthik Sundar', role: 'Bowler' },
    { name: 'Deepak Nair', role: 'All-Rounder' },
    { name: 'Harish Pillai', role: 'Wicketkeeper' },
  ],
  'Kolkata Knight Riders': [
    { name: 'Subham Roy', role: 'Bowler' },
    { name: 'Aritra Sen', role: 'Batter' },
    { name: 'Niloy Das', role: 'All-Rounder' },
    { name: 'Rishabh Mitra', role: 'Wicketkeeper' },
  ],
  'Rajasthan Royals': [
    { name: 'Raghav Rathore', role: 'Batter' },
    { name: 'Manav Jain', role: 'Bowler' },
    { name: 'Bhavesh Solanki', role: 'All-Rounder' },
    { name: 'Gaurav Sharma', role: 'Wicketkeeper' },
  ],
  'Gujarat Titans': [
    { name: 'Parth Desai', role: 'Batter' },
    { name: 'Smit Patel', role: 'Wicketkeeper' },
    { name: 'Chirag Mehta', role: 'Bowler' },
    { name: 'Kishan Pandya', role: 'All-Rounder' },
  ],
  'Punjab Kings': [
    { name: 'Gurpreet Gill', role: 'Bowler' },
    { name: 'Harman Brar', role: 'All-Rounder' },
    { name: 'Sukhbir Singh', role: 'Batter' },
    { name: 'Amanpreet Kaur', role: 'Wicketkeeper' },
  ],
};

const TEAM_STAFF: Record<string, { name: string; role: string }[]> = {
  'Royal Challengers Bengaluru': [
    { name: 'Luke Ronchi', role: 'Head Coach' },
    { name: 'Morne Morkel', role: 'Bowling Coach' },
    { name: 'Anand Rao', role: 'Physio' },
  ],
  'Sunrisers Hyderabad': [
    { name: 'Jeff Vaughan', role: 'Head Coach' },
    { name: 'Sairaj Bahutule', role: 'Fielding Coach' },
    { name: 'Sitanshu Kotak', role: 'Analyst' },
  ],
  'Mumbai Indians': [
    { name: 'Rahul Dravid', role: 'Head Coach' },
    { name: 'Vikram Rathour', role: 'Batting Coach' },
    { name: 'Nitin Patel', role: 'Physio' },
  ],
  'Chennai Super Kings': [
    { name: 'Stephen Fleming', role: 'Head Coach' },
    { name: 'Eric Simons', role: 'Bowling Coach' },
    { name: 'Lakshmi Narayanan', role: 'Analyst' },
  ],
  'Kolkata Knight Riders': [
    { name: 'Chandrakant Pandit', role: 'Head Coach' },
    { name: 'Abhishek Nayar', role: 'Batting Coach' },
    { name: 'Sagar Naik', role: 'Physio' },
  ],
  'Rajasthan Royals': [
    { name: 'Kumar Sangakkara', role: 'Head Coach' },
    { name: 'Shane Bond', role: 'Bowling Coach' },
    { name: 'Giles Lindsay', role: 'Analyst' },
  ],
  'Gujarat Titans': [
    { name: 'Ashish Nehra', role: 'Head Coach' },
    { name: 'Gary Kirsten', role: 'Batting Coach' },
    { name: 'Rohit Sawalkar', role: 'Physio' },
  ],
  'Punjab Kings': [
    { name: 'Trevor Bayliss', role: 'Head Coach' },
    { name: 'Brad Haddin', role: 'Fielding Coach' },
    { name: 'Ashish Tuli', role: 'Analyst' },
  ],
};

const BENCH_POOL = Object.values(TEAM_BENCH).flat();
const STAFF_POOL = Object.values(TEAM_STAFF).flat();

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 100_003;
  return h;
}

export function benchOf(team: string): { name: string; role: string }[] {
  const exact = TEAM_BENCH[team.trim()];
  if (exact) return exact;
  const start = hash(team) % BENCH_POOL.length;
  return Array.from({ length: 4 }, (_, i) => BENCH_POOL[(start + i) % BENCH_POOL.length]);
}

export function staffOf(team: string): { name: string; role: string }[] {
  const exact = TEAM_STAFF[team.trim()];
  if (exact) return exact;
  const start = hash(team) % STAFF_POOL.length;
  return Array.from({ length: 3 }, (_, i) => STAFF_POOL[(start + i) % STAFF_POOL.length]);
}
