export const YONE_E_LINES = {
  cast: ['nowhere-to-hide', 'spirit-unmoored', 'cross-the-veil'],
  recall: ['begone', 'excised', 'farewell'],
} as const;
export type YoneEVoicePhase = keyof typeof YONE_E_LINES;
export type YoneEVoiceLine = (typeof YONE_E_LINES)[YoneEVoicePhase][number];
export const YONE_E_VOICE_CHANCE = { cast: .50, recall: .70 } as const;

export function chooseYoneEVoice(phase: YoneEVoicePhase, random = Math.random): YoneEVoiceLine | undefined {
  if (random() >= YONE_E_VOICE_CHANCE[phase]) return undefined;
  const voices = YONE_E_LINES[phase];
  return voices[Math.floor(random() * voices.length)] ?? voices[0];
}
