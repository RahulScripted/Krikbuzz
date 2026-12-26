// Unique portrait photo per player across both squads — zero duplicates guaranteed.
const PLAYER_PHOTO_MAP: Record<string, string> = {
  // Squad A (11 unique portraits)
  'Arjun Rao': 'photo-1500648767791-00dcc994a43e',
  'Vikram Shetty': 'photo-1507003211169-0a1dd7228f2d',
  'Karan Malhotra': 'photo-1506794778202-cad84cf45f1d',
  'Siddharth Iyer': 'photo-1519345182560-3f2917c472ef',
  'Rohan Desai': 'photo-1531427186611-ecfd6d936c79',
  'Aditya Kulkarni': 'photo-1547425260-76bcadfb4f2c',
  'Nikhil Hegde': 'photo-1552058544-f2b08422138a',
  'Pranav Menon': 'photo-1560250097-0b93528c311a',
  'Harsh Gowda': 'photo-1568602471122-7832951cc4c5',
  'Varun Nair': 'photo-1522075469751-3a6694fb2f61',
  'Manish Reddy': 'photo-1504257432389-52343af06ae3',
  // Squad B (11 distinct unique portraits)
  'Sourav Banerjee': 'photo-1492562080023-ab3db95bfbce',
  'Abhishek Das': 'photo-1501196354995-cbb51c65aaea',
  'Rahul Ghosh': 'photo-1463453091185-61582044d556',
  'Ankit Mukherjee': 'photo-1519085360753-af0119f7cbe7',
  'Debashish Sen': 'photo-1521119989659-a83eee488004',
  'Ritwik Paul': 'photo-1539571696357-5a69c17a67c6',
  'Sayan Chatterjee': 'photo-1542909168-82c3e7fdca5c',
  'Arnab Dutta': 'photo-1556157382-97eda2d62296',
  'Kunal Bose': 'photo-1566492031773-4f4e44671857',
  'Tanmay Saha': 'photo-1570295999919-56ceb5ecca61',
  'Indranil Roy': 'photo-1583864697784-a0efc8379f70',
};

const FALLBACK_PHOTOS = Object.values(PLAYER_PHOTO_MAP);

export function playerPhoto(name: string): string {
  const mapped = PLAYER_PHOTO_MAP[name.trim()];
  if (mapped) {
    return `https://images.unsplash.com/${mapped}?w=96&h=96&fit=crop&crop=faces&auto=format&q=70`;
  }
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const id = FALLBACK_PHOTOS[h % FALLBACK_PHOTOS.length];
  return `https://images.unsplash.com/${id}?w=96&h=96&fit=crop&crop=faces&auto=format&q=70`;
}
