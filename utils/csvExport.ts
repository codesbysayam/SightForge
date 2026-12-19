import type { ActivityEvent } from '../components/CameraStream';

const CSV_FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Escapes a value according to RFC 4180 and neutralizes CSV formula injection
 * when opened in desktop or web spreadsheet applications.
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  if (str.length > 0 && CSV_FORMULA_PREFIXES.includes(str[0])) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export const ACTIVITY_CSV_HEADERS = [
  'timestamp',
  'iso_timestamp',
  'camera',
  'event_type',
  'class',
  'track_id',
  'confidence_pct',
] as const;

/**
 * Serializes detection activity events from the current session into UTF-8 CSV
 * with a BOM header so spreadsheet apps preserve formatting cleanly.
 */
export function buildActivityEventsCsv(events: readonly ActivityEvent[]): string {
  const lines: string[] = [ACTIVITY_CSV_HEADERS.join(',')];

  for (const evt of events) {
    const isoTimestamp =
      typeof evt.recordedAtMs === 'number' && Number.isFinite(evt.recordedAtMs)
        ? new Date(evt.recordedAtMs).toISOString()
        : '';

    const confidencePct = Number.isFinite(evt.confidence)
      ? `${(evt.confidence * 100).toFixed(1)}%`
      : '0.0%';

    const row = [
      evt.timestamp,
      isoTimestamp,
      evt.cameraName,
      'Detection',
      evt.className,
      String(evt.trackId),
      confidencePct,
    ].map(escapeCsvField);

    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildActivityCsvFilename(prefix = 'sightforge_activity'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${prefix}_${stamp}.csv`;
}

/**
 * Triggers a client-side CSV file download for the provided session events.
 */
export function downloadActivityEventsCsv(
  events: readonly ActivityEvent[],
  filenamePrefix = 'sightforge_activity'
): boolean {
  if (!events || events.length === 0 || typeof document === 'undefined') {
    return false;
  }

  const csv = buildActivityEventsCsv(events);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = buildActivityCsvFilename(filenamePrefix);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return true;
}
