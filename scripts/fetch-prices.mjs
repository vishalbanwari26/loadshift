// Fetch German day-ahead prices (today and tomorrow, Europe/Berlin) into docs/prices.json.
// Data: Bundesnetzagentur | SMARD.de, CC BY 4.0, via api.energy-charts.info or directly.
import { writeFileSync } from 'node:fs';
import { getPrices } from './sources.mjs';

const day = (offset) => new Date(Date.now() + offset * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const { unit, license, prices, source } = await getPrices([day(0), day(1)]);
writeFileSync(new URL('../docs/prices.json', import.meta.url), JSON.stringify({
  zone: 'DE-LU', unit, fetchedAt: new Date().toISOString(), license, prices,
}));
console.log(`wrote ${prices.length} prices from ${source}, last slot ${new Date(prices.at(-1).t * 1000).toISOString()}`);
