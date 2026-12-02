export const CIME_MAX_HEIGHT = 1080;
export const CIME_GUEST_MAX_HEIGHT = 360;

export function selectCimeQuality(labels: string[], guest = false): string | undefined {
  const levels = labels.map(label => ({ label, height: Number(/^(\d+)p(?:\d+)?$/i.exec(label.trim())?.[1]) }))
    .filter(level => Number.isFinite(level.height) && level.height > 0);
  const limit = guest ? CIME_GUEST_MAX_HEIGHT : CIME_MAX_HEIGHT;
  return levels.filter(level => level.height <= limit).sort((a, b) => b.height - a.height)[0]?.label;
}
