import cskLogo from '@/assets/svgs/chennai-super-kings.svg';
import dcLogo from '@/assets/svgs/delhi-capitals.svg';
import gtLogo from '@/assets/svgs/gujarat-titans.svg';
import kkrLogo from '@/assets/svgs/kolkata-knight-riders.svg';
import lsgLogo from '@/assets/svgs/lucknow-super-giants.svg';
import miLogo from '@/assets/svgs/mumbai-indians.svg';
import pbksLogo from '@/assets/svgs/punjab-kings.svg';
import rrLogo from '@/assets/svgs/rajasthan-royals.svg';
import rcbLogo from '@/assets/svgs/royal-challengers-bengaluru.svg';
import srhLogo from '@/assets/svgs/sunrisers-hyderabad.svg';
import { teamColor, teamShort } from './stats';

const LOGOS: Record<string, string> = {
  CSK: cskLogo,
  RCB: rcbLogo,
  KKR: kkrLogo,
  MI: miLogo,
  SRH: srhLogo,
  RR: rrLogo,
  GT: gtLogo,
  PBKS: pbksLogo,
  DC: dcLogo,
  LSG: lsgLogo,
};

/** Returns the bundled SVG logo URL for a team name or short code, if available. */
export function teamLogoUrl(nameOrShort: string | null | undefined): string | undefined {
  if (!nameOrShort) return undefined;
  const code = nameOrShort.length <= 4 ? nameOrShort.toUpperCase() : teamShort(nameOrShort);
  return LOGOS[code];
}

export function teamFallbackColor(nameOrShort: string): string {
  const code = nameOrShort.length <= 4 ? nameOrShort.toUpperCase() : teamShort(nameOrShort);
  if (code === 'CSK') return '#eab308';
  return teamColor(nameOrShort);
}
