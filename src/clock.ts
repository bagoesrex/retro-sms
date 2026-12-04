export interface DeviceDateTime {
  clock: string;
  dateLabel: string;
}

// Hoist formatter at module scope to avoid re-creating Intl.DateTimeFormat on every tick
const DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDeviceDateTime(now: Date = new Date()): DeviceDateTime {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    clock: `${hh}:${mm}`,
    dateLabel: DATE_FORMATTER.format(now),
  };
}

export function msUntilNextMinute(now: Date = new Date()): number {
  return Math.max(50, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50);
}
