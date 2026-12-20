function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Tomorrow 10:00 to three days later 10:00. */
export function defaultDates(now: Date): { pickupDate: string; dropoffDate: string; time: string } {
  const pickup = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const dropoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 4);
  return { pickupDate: isoDate(pickup), dropoffDate: isoDate(dropoff), time: '10:00' };
}

export const TIMES: string[] = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
