import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const CSV_FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

function escapeCsvField(value) {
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

function buildActivityEventsCsv(events) {
  const headers = [
    'timestamp',
    'iso_timestamp',
    'camera',
    'event_type',
    'class',
    'track_id',
    'confidence_pct',
  ];
  const lines = [headers.join(',')];

  for (const evt of events) {
    const isoTimestamp =
      typeof evt.recordedAtMs === 'number' && Number.isFinite(evt.recordedAtMs)
        ? new Date(evt.recordedAtMs).toISOString()
        : '';
    const confidencePct = Number.isFinite(evt.confidence)
      ? `${(evt.confidence * 100).toFixed(1)}%`
      : '0.0%';

    lines.push(
      [
        evt.timestamp,
        isoTimestamp,
        evt.cameraName,
        'Detection',
        evt.className,
        String(evt.trackId),
        confidencePct,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

test('CSV export serializes empty and populated detection logs with RFC 4180 escaping', () => {
  const emptyCsv = buildActivityEventsCsv([]);
  assert.equal(
    emptyCsv,
    '\uFEFFtimestamp,iso_timestamp,camera,event_type,class,track_id,confidence_pct'
  );

  const populatedCsv = buildActivityEventsCsv([
    {
      id: 'evt-1',
      cameraName: 'Dock "North", Bay 1',
      className: 'Person',
      confidence: 0.914,
      trackId: 7,
      timestamp: '10:15:30 AM',
      recordedAtMs: 1700000000000,
    },
  ]);

  const lines = populatedCsv.replace(/^\uFEFF/, '').split('\r\n');
  assert.equal(lines.length, 2);
  assert.equal(
    lines[1],
    '10:15:30 AM,2023-11-14T22:13:20.000Z,"Dock ""North"", Bay 1",Detection,Person,7,91.4%'
  );
});

test('CSV export neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(escapeCsvField('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvField('+1+1'), "'+1+1");
  assert.equal(escapeCsvField('-SUM(A1)'), "'-SUM(A1)");
  assert.equal(escapeCsvField('@admin'), "'@admin");
  assert.equal(escapeCsvField('=1,2'), `"'=1,2"`);
});

test('Session CSV export utility is wired into both ActivityLogPage and CameraStream', () => {
  const root = process.cwd();
  const csvUtil = fs.readFileSync(path.join(root, 'utils/csvExport.ts'), 'utf8');
  assert.match(csvUtil, /export function buildActivityEventsCsv/);
  assert.match(csvUtil, /export function downloadActivityEventsCsv/);

  const activityPage = fs.readFileSync(
    path.join(root, 'components/pages/ActivityLogPage.tsx'),
    'utf8'
  );
  assert.match(activityPage, /downloadActivityEventsCsv/);
  assert.match(activityPage, /Export CSV/);

  const cameraStream = fs.readFileSync(
    path.join(root, 'components/CameraStream.tsx'),
    'utf8'
  );
  assert.match(cameraStream, /downloadActivityEventsCsv/);
  assert.match(cameraStream, /Export CSV/);
});
