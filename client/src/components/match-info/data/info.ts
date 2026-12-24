export interface InfoRow {
  label: string;
  value: string;
}

/** Fixed match sheet for the demo match. Squads come from the live match data. */
export const MATCH_INFO: InfoRow[] = [
  { label: 'Series', value: 'Krikbuzz Live Championship 2026' },
  { label: 'Date', value: 'Today' },
  { label: 'Time', value: '7:00 PM LOCAL, 1:30 PM GMT, 7:00 PM IST' },
  { label: 'Venue', value: 'Krikbuzz Arena, Bengaluru' },
  { label: 'Umpires', value: 'A. Padmanabhan, V. Sharma' },
  { label: '3rd Umpire', value: 'J. Madanagopal' },
  { label: 'Referee', value: 'J. Srinath' },
];

export const VENUE_INFO: InfoRow[] = [
  { label: 'Stadium', value: 'Krikbuzz Arena' },
  { label: 'City', value: 'Bengaluru, India' },
  { label: 'Capacity', value: '45000' },
  { label: 'Ends', value: 'Mahanadi River End, Pavilion End' },
  { label: 'Hosts To', value: 'Krikbuzz Live' },
];
