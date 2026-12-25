import test from 'node:test';
import assert from 'node:assert/strict';
import { getPrices } from '../scripts/sources.mjs';

const days = ['2026-12-27', '2026-12-28'];               // a Sunday and a Monday: two SMARD week files
const start = Date.parse('2026-12-27T00:00:00+01:00');
const slots = (n, from = start) => Array.from({ length: n }, (_, i) => [from + i * 900e3, i]);
const ok = (body) => ({ ok: true, json: async () => body });
const down = { ok: false, status: 503 };
const smard = (url) => url.includes('index_') ? ok({ timestamps: [1, 2, 3] })
  : url.endsWith('_2.json') ? ok({ series: [[start - 900e3, 99], ...slots(96)] })
  : ok({ series: [...slots(96, start + 864e5), [start + 2 * 864e5, null]] });

test('uses energy-charts when it answers', async () => {
  const s = slots(192);
  const r = await getPrices(days, async () => ok({ unix_seconds: s.map((x) => x[0] / 1000), price: s.map((x) => x[1]), unit: 'EUR / MWh', license_info: 'x' }));
  assert.equal(r.source, 'fromEnergyCharts');
  assert.equal(r.prices.length, 192);
});

test('falls back to SMARD on a 503 and joins two week files', async () => {
  const r = await getPrices(days, async (url) => url.includes('energy-charts') ? down : smard(url));
  assert.equal(r.source, 'fromSmard');
  assert.equal(r.prices.length, 192);
  assert.equal(r.prices[0].t, start / 1000);
  assert.ok(r.prices.every((p, i, a) => i === 0 || p.t - a[i - 1].t === 900));
});

test('throws when both are down, so the old file stays', async () => {
  await assert.rejects(getPrices(days, async () => down), /no source worked.*503.*503/);
});
