const PARTICIPANT_COLORS = [
  "#7c3aed",
  "#db2777",
  "#0284c7",
  "#059669",
  "#d97706",
  "#dc2626",
] as const;

export function getParticipantColor(userId: string) {
  let hash = 0;

  for (const character of userId) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }

  return PARTICIPANT_COLORS[Math.abs(hash) % PARTICIPANT_COLORS.length];
}
