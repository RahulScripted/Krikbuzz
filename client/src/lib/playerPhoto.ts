// Portrait photos from Unsplash. The pick is stable per player name.
const PHOTOS = [
  'photo-1500648767791-00dcc994a43e',
  'photo-1507003211169-0a1dd7228f2d',
  'photo-1506794778202-cad84cf45f1d',
  'photo-1519345182560-3f2917c472ef',
  'photo-1531427186611-ecfd6d936c79',
  'photo-1547425260-76bcadfb4f2c',
  'photo-1552058544-f2b08422138a',
  'photo-1560250097-0b93528c311a',
  'photo-1568602471122-7832951cc4c5',
  'photo-1524504388940-b1c1722653e1',
  'photo-1534528741775-53994a69daeb',
  'photo-1544005313-94ddf0286df2',
];

export function playerPhoto(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const id = PHOTOS[h % PHOTOS.length];
  return `https://images.unsplash.com/${id}?w=96&h=96&fit=crop&crop=faces&auto=format&q=70`;
}
