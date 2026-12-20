import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Load the actual TypeScript module under test. Its only import is type-only,
// so transpiling it to ESM keeps this test independent of browser/model packages.
const sourceText = await readFile(new URL('../lib/cv/detect-persons.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(sourceText, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { detectPersons } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`
);

const canvas = { width: 1280, height: 720 };
const person = (score = 0.9, bbox = [100, 80, 120, 300]) => ({
  class: 'person',
  score,
  bbox,
});

test('detectPersons returns only finite, plausible person detections from the real implementation', async () => {
  const predictions = [
    { class: 'chair', score: 0.99, bbox: [10, 10, 100, 200] },
    person(Number.NaN),
    person(Number.POSITIVE_INFINITY),
    person(0.9, [Number.NaN, 10, 100, 200]),
    person(0.9, [10, Number.NEGATIVE_INFINITY, 100, 200]),
    person(0.9, [10, 10, Number.NaN, 200]),
    person(0.9, [10, 10, 100, Number.POSITIVE_INFINITY]),
    person(0.9, [10, 10, -100, 200]),
    person(0.9, [10, 10, 20, 20]),
    person(0.9, [10, 10, 900, 100]),
    person(0.8, [200, 100, 180, 420]),
  ];

  const model = { detect: async () => predictions };
  const result = await detectPersons(model, canvas, 0.35);

  assert.equal(result.length, 1);
  assert.deepEqual(result[0], {
    label: 'Person',
    score: 0.8,
    bbox: { x: 200, y: 100, width: 180, height: 420 },
  });
});

test('detectPersons uses a safe default threshold when minScore is NaN or infinite', async () => {
  const model = { detect: async () => [person(0.2), person(0.4)] };

  const nanResult = await detectPersons(model, canvas, Number.NaN);
  const infiniteResult = await detectPersons(model, canvas, Number.POSITIVE_INFINITY);

  assert.deepEqual(nanResult.map((item) => item.score), [0.4]);
  assert.deepEqual(infiniteResult.map((item) => item.score), [0.4]);
});

test('detectPersons does not invoke inference for an unready video or zero-sized canvas', async () => {
  let calls = 0;
  const model = { detect: async () => { calls += 1; return [person()]; } };

  class FakeVideo {}
  Object.defineProperty(globalThis, 'HTMLVideoElement', { configurable: true, value: FakeVideo });
  const video = Object.assign(new FakeVideo(), { readyState: 1, videoWidth: 1280, videoHeight: 720 });
  const result = await detectPersons(model, video, 0.35);
  const emptyCanvas = await detectPersons(model, { width: 0, height: 720 }, 0.35);

  assert.deepEqual(result, []);
  assert.deepEqual(emptyCanvas, []);
  assert.equal(calls, 0);
  delete globalThis.HTMLVideoElement;
});
