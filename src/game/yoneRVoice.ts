export const YONE_R_VOICE_LINES = [
  'my-blades-know-your-name',
  'lets-end-this',
  'nothing-personal',
  'blades-blossom',
  'demons-begone',
  'spirits-unleashed',
] as const;
export type YoneRVoiceLine = (typeof YONE_R_VOICE_LINES)[number];

export function chooseYoneRVoice(previous?: YoneRVoiceLine, random = Math.random): YoneRVoiceLine {
  const available = YONE_R_VOICE_LINES.filter(line => line !== previous);
  return available[Math.floor(random() * available.length)] ?? available[0];
}
