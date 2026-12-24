export const matchDetail = {
  id: 'demo',
  teamA: 'Bengaluru Blasters',
  teamB: 'Kolkata Comets',
  status: 'live',
  cycle: 17,
  oversPerInnings: 20,
  lastSeq: 0,
  cycleStartSeq: 1,
  nextDelivery: {
    type: 'overIntro', cycle: 17, innings: 1, over: 1, ballInOver: 1, battingTeam: 'Bengaluru Blasters',
    striker: { id: 1, name: 'Arjun Rao' }, nonStriker: { id: 2, name: 'Vikram Shetty' },
    bowler: { id: 22, name: 'Indranil Roy', bowlingStyle: 'right-arm medium' },
  },
  score: { innings: 1, battingTeam: 'Bengaluru Blasters', runs: 0, wickets: 0, overs: '0.0', runRate: 0, target: null },
  result: null,
  atCrease: { striker: { id: 1, name: 'Arjun Rao' }, nonStriker: { id: 2, name: 'Vikram Shetty' } },
  squads: {
    'Bengaluru Blasters': ['Arjun Rao', 'Vikram Shetty', 'Karan Malhotra', 'Siddharth Iyer', 'Rohan Desai', 'Aditya Kulkarni', 'Nikhil Hegde', 'Pranav Menon', 'Harsh Gowda', 'Varun Nair', 'Manish Reddy'].map((name, id) => ({ id: id + 1, name })),
    'Kolkata Comets': ['Sourav Banerjee', 'Abhishek Das', 'Rahul Ghosh', 'Ankit Mukherjee', 'Debashish Sen', 'Ritwik Paul', 'Sayan Chatterjee', 'Arnab Dutta', 'Kunal Bose', 'Tanmay Saha', 'Indranil Roy'].map((name, id) => ({ id: id + 12, name })),
  },
  scorecard: [],
};
