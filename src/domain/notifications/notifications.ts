export function notificationKey(
  type: string,
  reference: string,
  period: string,
  detail: string,
): string {
  return [type, reference, period, detail].join(":");
}

export function mostUrgent<T extends { priority: number; read: boolean }>(
  events: T[],
): T | undefined {
  return events.filter((event) => !event.read).sort((a, b) => b.priority - a.priority)[0];
}
