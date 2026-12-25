// Two ways to the same German day-ahead prices. energy-charts first, SMARD (the original source) when it is down.
const SMARD = 'https://www.smard.de/app/chart_data/4169/DE';

async function getJson(url, fetchFn) {
  const res = await fetchFn(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

export async function fromEnergyCharts(days, fetchFn = fetch) {
  const d = await getJson(`https://api.energy-charts.info/price?bzn=DE-LU&start=${days[0]}&end=${days[1]}`, fetchFn);
  const prices = d.unix_seconds.map((t, i) => ({ t, eur: d.price[i] })).filter((p) => p.eur !== null);
  return { unit: d.unit, license: d.license_info, prices };
}

// SMARD serves one file per week, so on a Sunday tomorrow sits in the next file: read the last two.
export async function fromSmard(days, fetchFn = fetch) {
  const { timestamps } = await getJson(`${SMARD}/index_quarterhour.json`, fetchFn);
  const weeks = await Promise.all(timestamps.slice(-2).map((ts) => getJson(`${SMARD}/4169_DE_quarterhour_${ts}.json`, fetchFn)));
  const berlinDay = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const prices = weeks.flatMap((w) => w.series)
    .filter(([ms, eur]) => eur !== null && days.includes(berlinDay(ms)))
    .map(([ms, eur]) => ({ t: ms / 1000, eur }));
  return { unit: 'EUR / MWh', license: 'CC BY 4.0 (creativecommons.org/licenses/by/4.0) from Bundesnetzagentur | SMARD.de', prices };
}

// The first source with at least one full day wins. If none has it, throw, so the old file stays.
export async function getPrices(days, fetchFn = fetch, sources = [fromEnergyCharts, fromSmard]) {
  const errors = [];
  for (const source of sources) {
    try {
      const r = await source(days, fetchFn);
      if (r.prices.length < 96) throw new Error(`only ${r.prices.length} prices`);
      return { ...r, source: source.name };
    } catch (e) { errors.push(`${source.name}: ${e.message}`); }
  }
  throw new Error(`no source worked, keeping the old file. ${errors.join('; ')}`);
}
