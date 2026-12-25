import type { Config } from '../config.js';
import { hashPassword } from '../auth/tokens.js';
import type { Db } from './pool.js';

// Fictional teams and players for the always-live demo match.
export const DEMO_MATCH = {
  id: 'demo',
  teamA: 'Royal Challengers Bengaluru',
  teamB: 'Kolkata Knight Riders',
  squadA: [
    'Arjun Rao', 'Vikram Shetty', 'Karan Malhotra', 'Siddharth Iyer', 'Rohan Desai', 'Aditya Kulkarni',
    'Nikhil Hegde', 'Pranav Menon', 'Harsh Gowda', 'Varun Nair', 'Manish Reddy',
  ],
  squadB: [
    'Sourav Banerjee', 'Abhishek Das', 'Rahul Ghosh', 'Ankit Mukherjee', 'Debashish Sen', 'Ritwik Paul',
    'Sayan Chatterjee', 'Arnab Dutta', 'Kunal Bose', 'Tanmay Saha', 'Indranil Roy',
  ],
};

const DEMO_BOWLING_STYLES: Record<string, string> = {
  'Nikhil Hegde': 'right-arm offbreak',
  'Pranav Menon': 'left-arm orthodox',
  'Harsh Gowda': 'right-arm medium',
  'Varun Nair': 'right-arm fast',
  'Manish Reddy': 'left-arm medium',
  'Sayan Chatterjee': 'right-arm medium',
  'Arnab Dutta': 'right-arm fast',
  'Kunal Bose': 'right-arm offbreak',
  'Tanmay Saha': 'left-arm orthodox',
  'Indranil Roy': 'right-arm medium',
};

const DEMO_BATTING_HANDS: Record<string, 'right' | 'left'> = {
  'Vikram Shetty': 'left',
  'Siddharth Iyer': 'left',
  'Rohan Desai': 'left',
  'Abhishek Das': 'left',
  'Ritwik Paul': 'left',
};

export async function seed(db: Db, config: Config): Promise<void> {
  await db.query(
    `INSERT INTO matches (id, team_a, team_b, overs_per_innings) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET team_a = EXCLUDED.team_a, team_b = EXCLUDED.team_b`,
    [DEMO_MATCH.id, DEMO_MATCH.teamA, DEMO_MATCH.teamB, config.SIM_OVERS],
  );
  const squads: [string, string[]][] = [['A', DEMO_MATCH.squadA], ['B', DEMO_MATCH.squadB]];
  for (const [team, names] of squads) {
    for (const [i, name] of names.entries()) {
      await db.query(
        `INSERT INTO players (match_id, team, name, batting_order, bowling_style, batting_hand) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (match_id, team, batting_order) DO UPDATE SET bowling_style = EXCLUDED.bowling_style, batting_hand = EXCLUDED.batting_hand`,
        [DEMO_MATCH.id, team, name, i + 1, DEMO_BOWLING_STYLES[name] ?? null, DEMO_BATTING_HANDS[name] ?? 'right'],
      );
    }
  }

  if (config.ADMIN_EMAIL && config.ADMIN_PASSWORD) {
    const hash = await hashPassword(config.ADMIN_PASSWORD);
    // Keeps the admin's password and role in step with the environment on every start.
    await db.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Admin', 'admin')
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
      [config.ADMIN_EMAIL.toLowerCase(), hash],
    );
  }
}
