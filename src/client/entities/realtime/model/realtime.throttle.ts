export function getThrottleDelay(
  lastSentAt: number,
  now: number,
  interval: number,
) {
  return Math.max(0, interval - (now - lastSentAt));
}
