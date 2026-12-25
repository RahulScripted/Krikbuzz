import type { InningsCard } from '@/lib/scorecard';
import { PlayerName } from '@/ui/player-profile';
import WarmTooltip, { WarmTooltipGroup } from '@/ui/warm-tooltip';

const tipProps = {
  side: 'top' as const,
  size: 'sm' as const,
  showFuse: true,
  surfaceColor: '#ffffff',
  inkColor: '#18181b'
};

function ColTip({ label, text }: { label: string; text: string }) {
  return (
    <WarmTooltip content={label} {...tipProps}>
      <span className="cursor-help">{text}</span>
    </WarmTooltip>
  );
}

interface Props {
  card: InningsCard;
  team: string;
  opponent: string;
  didNotBat: string[];
  /** Names in squad order: index 1 is the captain, index 3 the wicketkeeper. */
  squad: string[];
  /** Names of the fielding side, used for the catcher or run-out fielder. */
  fielders: string[];
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 100_003;
  return h;
}

const head = 'bg-[#eef1ef] px-2.5 py-2 text-[0.8rem] font-extrabold text-[#3c4043]';
const cell = 'border-b border-[#edf0ee] px-2.5 py-2 tabular-nums';
const cellR = `${cell} text-right`;
const nameCell = `${cell} text-left font-semibold`;
const small = 'mt-0.5 block text-[0.72rem] font-normal text-muted';

export function InningsTable({ card, team, opponent, didNotBat, squad, fielders }: Props) {
  const surname = (name: string) => name.split(' ').at(-1) ?? name;
  const bowler = (id: number | null) => card.bowling.find((b) => b.playerId === id)?.name;
  const fielder = (batter: string) =>
    fielders.length ? fielders[hash(`${batter}:${card.innings}`) % fielders.length] : null;

  const howOut = (b: InningsCard['batting'][number]) => {
    const raw = (() => {
    if (!b.out || !b.howOut) return 'not out';
    const who = b.bowlerId ? bowler(b.bowlerId) : null;
    const catchBy = fielder(b.name);
    if (b.howOut === 'runout') return catchBy ? `run out (${surname(catchBy)})` : 'run out';
    if (!who) return b.howOut;
    if (b.howOut === 'bowled') return `b ${who}`;
    if (b.howOut === 'stumped') return `st ${catchBy ? surname(catchBy) : 'keeper'} b ${who}`;
    if (b.howOut === 'caught') {
      if (!catchBy || catchBy === who) return `c and b ${who}`;
      return `c ${surname(catchBy)} b ${who}`;
    }
    return `lbw b ${who}`;
    })();
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  };

  const marker = (name: string) => {
    const i = squad.indexOf(name);
    const parts: string[] = [];
    if (i === 1) parts.push('c');
    if (i === 3) parts.push('wk');
    return parts.length ? ` (${parts.join(', ')})` : '';
  };

  const e = card.extras;
  const extras = `(${['b', 'lb', 'w', 'nb', 'p']
    .map((k, i) => `${k} ${[e.byes, e.legByes, e.wides, e.noBalls, e.penalties][i]}`)
    .join(', ')})`;
  const powerplay = (from: number, to: number) =>
    card.overRuns.filter((o) => o.over >= from && o.over <= to).reduce((s, o) => s + o.runs, 0);

  return (
    <WarmTooltipGroup delay={250} warmWindow={300} travel={260} lean={6}>
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 rounded-t-md bg-brand px-3 py-2 text-white">
          <strong className="text-[0.92rem] font-extrabold">{team}</strong>
          <span className="text-[0.85rem] font-bold tabular-nums">
            {card.runs}-{card.wickets} ({card.overs} Ov)
          </span>
        </div>

        <table className="w-full border-collapse text-[0.82rem]">
          <thead>
            <tr>
              <th scope="col" className={`${head} text-left`}>Batter</th>
              <th scope="col" className={`${head} hidden text-center sm:table-cell`}>
                <span className="sr-only">Dismissal</span>
              </th>
              <th scope="col" className={`${head} text-right`}><ColTip label="Runs" text="R" /></th>
              <th scope="col" className={`${head} text-right`}><ColTip label="Balls" text="B" /></th>
              <th scope="col" className={`${head} text-right`}><ColTip label="Fours" text="4s" /></th>
              <th scope="col" className={`${head} text-right`}><ColTip label="Sixes" text="6s" /></th>
              <th scope="col" className={`${head} text-right`}><ColTip label="Strike rate" text="SR" /></th>
            </tr>
          </thead>
          <tbody>
            {card.batting.map((b) => (
              <tr key={b.playerId}>
                <th scope="row" className={nameCell}>
                  <PlayerName name={b.name} team={team} />
                  <span className="font-semibold text-ink">{marker(b.name)}</span>
                  <span className={`${small} text-left sm:hidden`}>{howOut(b)}</span>
                </th>
                <td className={`${cell} hidden text-left text-[0.78rem] text-muted sm:table-cell`}>{howOut(b)}</td>
                <td className={`${cellR} font-extrabold`}>{b.runs}</td>
                <td className={cellR}>{b.balls}</td>
                <td className={cellR}>{b.fours}</td>
                <td className={cellR}>{b.sixes}</td>
                <td className={cellR}>{b.strikeRate.toFixed(2)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className={`${cell} text-left font-extrabold text-ink`}>Extras</th>
              <td colSpan={6} className={`${cell} text-right font-semibold text-ink`}>
                {e.total} <span className="font-normal text-muted">{extras}</span>
              </td>
            </tr>
            <tr>
              <th scope="row" className={`${cell} text-left font-extrabold text-ink`}>Total</th>
              <td colSpan={6} className={`${cell} text-right font-bold tabular-nums text-ink`}>
                {card.runs}-{card.wickets} ({card.overs} Overs, RR: {card.runRate.toFixed(2)})
              </td>
            </tr>
            {didNotBat.length > 0 && (
              <tr>
                <th scope="row" className={`${cell} text-left font-extrabold text-ink`}>Did not Bat</th>
                <td colSpan={6} className={`${cell} text-left`}>
                  {didNotBat.map((n, i) => (
                    <span key={n}>
                      {i > 0 && <span className="text-muted">, </span>}
                      <PlayerName name={n} team={team} className="text-[0.82rem]" />
                    </span>
                  ))}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <table className="w-full border-collapse text-[0.82rem]">
        <thead>
          <tr>
            <th scope="col" className={`${head} text-left`}>Bowler</th>
            <th scope="col" className={`${head} text-right`}><ColTip label="Overs" text="O" /></th>
            <th scope="col" className={`${head} text-right`}><ColTip label="Runs" text="R" /></th>
            <th scope="col" className={`${head} text-right`}><ColTip label="Wickets" text="W" /></th>
            <th scope="col" className={`${head} text-right`}><ColTip label="Economy" text="Econ" /></th>
          </tr>
        </thead>
        <tbody>
          {card.bowling.map((b) => (
            <tr key={b.playerId}>
              <th scope="row" className={nameCell}>
                <PlayerName name={b.name} team={opponent} />
              </th>
              <td className={cellR}>{b.overs}</td>
              <td className={cellR}>{b.runs}</td>
              <td className={`${cellR} font-extrabold`}>{b.wickets}</td>
              <td className={cellR}>{b.economy.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {card.fallOfWickets.length > 0 && (
        <table className="w-full table-fixed border-collapse text-[0.82rem]">
          <colgroup>
            <col className="w-[52%]" />
            <col className="w-[24%]" />
            <col className="w-[24%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={`${head} text-left`}>Fall of Wickets</th>
              <th scope="col" className={`${head} text-center`}>Score</th>
              <th scope="col" className={`${head} text-center`}>Over</th>
            </tr>
          </thead>
          <tbody>
            {card.fallOfWickets.map((w) => (
              <tr key={w.wicket}>
                <th scope="row" className={nameCell}>
                  <PlayerName name={w.name} team={team} />
                </th>
                <td className={`${cell} text-center font-semibold text-ink`}>{w.runs}-{w.wicket}</td>
                <td className={`${cell} text-center text-ink`}>{w.overs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <table className="w-full table-fixed border-collapse text-[0.82rem]">
        <colgroup>
          <col className="w-[52%]" />
          <col className="w-[24%]" />
          <col className="w-[24%]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={`${head} text-left`}>Powerplays</th>
            <th scope="col" className={`${head} text-center`}>Overs</th>
            <th scope="col" className={`${head} text-center`}>Runs</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={`${cell} text-left font-semibold text-ink`}>Mandatory</th>
            <td className={`${cell} text-center`}>0.1 - 4</td>
            <td className={`${cell} text-center font-semibold text-ink`}>{powerplay(1, 4)}</td>
          </tr>
          <tr>
            <th scope="row" className={`${cell} text-left font-semibold text-ink`}>Batting</th>
            <td className={`${cell} text-center`}>14.1 - 16</td>
            <td className={`${cell} text-center font-semibold text-ink`}>{powerplay(15, 16)}</td>
          </tr>
        </tbody>
      </table>
    </div>
    </WarmTooltipGroup>
  );
}
