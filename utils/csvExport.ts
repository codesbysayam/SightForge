import type { ActivityEvent } from '../components/CameraStream';
import type { TelemetrySample } from '../components/pages/AnalyticsPage';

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

function triggerCsvDownload(csv: string, filenamePrefix: string): void {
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

  triggerCsvDownload(buildActivityEventsCsv(events), filenamePrefix);
  return true;
}

export const TELEMETRY_CSV_HEADERS = [
  'sample_id',
  'timestamp',
  'stream_id',
  'latency_ms',
  'fps',
  'person_count',
  'tracked_count',
] as const;

/**
 * Serializes real-time CV inference telemetry samples into UTF-8 CSV.
 */
export function buildTelemetrySamplesCsv(
  samples: readonly TelemetrySample[]
): string {
  const lines: string[] = [TELEMETRY_CSV_HEADERS.join(',')];

  for (const s of samples) {
    const row = [
      String(s.id),
      s.timeLabel,
      s.streamId,
      Number.isFinite(s.latencyMs) ? s.latencyMs.toFixed(1) : '0.0',
      s.fps !== null && Number.isFinite(s.fps) ? s.fps.toFixed(1) : '',
      String(s.personCount),
      String(s.trackedCount),
    ].map(escapeCsvField);

    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadTelemetrySamplesCsv(
  samples: readonly TelemetrySample[],
  filenamePrefix = 'sightforge_telemetry'
): boolean {
  if (!samples || samples.length === 0 || typeof document === 'undefined') {
    return false;
  }

  triggerCsvDownload(buildTelemetrySamplesCsv(samples), filenamePrefix);
  return true;
}

export const COMBINED_EXPORT_CSV_HEADERS = [
  'record_type',
  'timestamp',
  'iso_timestamp',
  'source',
  'latency_ms',
  'fps',
  'person_count',
  'tracked_count',
  'event_type',
  'class',
  'track_id',
  'confidence_pct',
] as const;

/**
 * Serializes real-time detection telemetry samples together with session detection logs
 * into a single unified UTF-8 CSV export.
 */
export function buildTelemetryAndLogsCsv(
  samples: readonly TelemetrySample[],
  events: readonly ActivityEvent[]
): string {
  const lines: string[] = [COMBINED_EXPORT_CSV_HEADERS.join(',')];

  for (const s of samples) {
    const row = [
      'telemetry',
      s.timeLabel,
      '',
      s.streamId,
      Number.isFinite(s.latencyMs) ? s.latencyMs.toFixed(1) : '0.0',
      s.fps !== null && Number.isFinite(s.fps) ? s.fps.toFixed(1) : '',
      String(s.personCount),
      String(s.trackedCount),
      'Frame Sample',
      '',
      '',
      '',
    ].map(escapeCsvField);

    lines.push(row.join(','));
  }

  for (const evt of events) {
    const isoTimestamp =
      typeof evt.recordedAtMs === 'number' && Number.isFinite(evt.recordedAtMs)
        ? new Date(evt.recordedAtMs).toISOString()
        : '';
    const confidencePct = Number.isFinite(evt.confidence)
      ? `${(evt.confidence * 100).toFixed(1)}%`
      : '0.0%';

    const row = [
      'detection_log',
      evt.timestamp,
      isoTimestamp,
      evt.cameraName,
      '',
      '',
      '',
      '',
      'Detection',
      evt.className,
      String(evt.trackId),
      confidencePct,
    ].map(escapeCsvField);

    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadTelemetryAndLogsCsv(
  samples: readonly TelemetrySample[],
  events: readonly ActivityEvent[],
  filenamePrefix = 'sightforge_telemetry_logs'
): boolean {
  const hasSamples = Array.isArray(samples) && samples.length > 0;
  const hasEvents = Array.isArray(events) && events.length > 0;
  if ((!hasSamples && !hasEvents) || typeof document === 'undefined') {
    return false;
  }

  triggerCsvDownload(buildTelemetryAndLogsCsv(samples, events), filenamePrefix);
  return true;
}
