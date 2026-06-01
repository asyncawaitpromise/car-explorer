import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import { cacheGet, cacheSet, cacheStats } from './cache.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;
const BASE = 'https://carapi.app/api';
const CURRENT_YEAR = 2026;

// TTLs (seconds)
const TTL_MAKES   = 7 * 24 * 3600;
const TTL_MODELS  = 7 * 24 * 3600;
const TTL_DETAIL  = 30 * 24 * 3600;
const TTL_LIST    = 24 * 3600;
const TTL_IMAGE   = 30 * 24 * 3600;

// Brands that hold value better than average
const HIGH_RETENTION = new Set(['Toyota', 'Honda', 'Subaru', 'Mazda', 'Lexus', 'Acura', 'Porsche']);
// Brands that depreciate faster
const HIGH_DEPRECIATION = new Set(['BMW', 'Mercedes-Benz', 'Mercedes', 'Audi', 'Cadillac', 'Lincoln', 'Jaguar', 'Land Rover', 'Maserati', 'Volvo']);

app.use(cors());
app.use(express.json());

// ── CarAPI proxy with cache ──────────────────────────────────────────────────
async function apiGet(path, params = {}) {
  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const cacheKey = url.toString();
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`CarAPI ${res.status}: ${url}`);
  const data = await res.json();

  const ttl = path.match(/\/trims\/v2\/\d+/) ? TTL_DETAIL
    : path === '/makes' ? TTL_MAKES
    : path === '/models/v2' ? TTL_MODELS
    : TTL_LIST;
  cacheSet(cacheKey, data, ttl);
  return data;
}

// ── Wikipedia image lookup ───────────────────────────────────────────────────
async function fetchWikiImage(make, model) {
  const cacheKey = `wiki_img:${make}:${model}`;
  const cached = cacheGet(cacheKey);
  if (cached !== null) return cached;

  // Try specific year variants then fall back to generic article
  const titles = [
    `${make} ${model}`,
    `${model} (automobile)`,
    `${make} ${model} (automobile)`,
  ];

  for (const title of titles) {
    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&format=json&pithumbsize=600&redirects=1`;
      const data = await fetch(url, { headers: { 'User-Agent': 'CarExplorer/1.0' } }).then(r => r.json());
      const pages = data.query?.pages || {};
      const page = Object.values(pages)[0];
      if (page && !page.missing && page.thumbnail?.source) {
        cacheSet(cacheKey, page.thumbnail.source, TTL_IMAGE);
        return page.thumbnail.source;
      }
    } catch { /* try next */ }
  }

  cacheSet(cacheKey, null, TTL_IMAGE);
  return null;
}

// ── Used-car price estimator ─────────────────────────────────────────────────
// Based on standard depreciation curves. First year ~20% drop, then compound.
function estimateUsedPrice(msrp, year, make) {
  if (!msrp || !year) return null;
  const age = CURRENT_YEAR - Number(year);
  if (age <= 0) return msrp;

  // Annual rate after year-1 drop
  const annualRate = HIGH_RETENTION.has(make) ? 0.11
    : HIGH_DEPRECIATION.has(make) ? 0.16
    : 0.14;

  let value = msrp * 0.80; // first-year drop
  for (let i = 1; i < age; i++) value *= (1 - annualRate);

  return Math.max(Math.round(value / 500) * 500, 1500);
}

// ── Door-count pre-filter from description text ──────────────────────────────
function doorsFromDescription(desc = '') {
  const m = desc.match(/\b(\d)[\s-]*dr\b/i) || desc.match(/\b(\d)[\s-]*door\b/i);
  if (m) return Number(m[1]);
  if (/\bcoupe\b/i.test(desc)) return 2;
  if (/\bconvertible\b/i.test(desc)) return 2;
  if (/\broadster\b/i.test(desc)) return 2;
  return null;
}

// ── Routes ───────────────────────────────────────────────────────────────────
app.get('/api/makes', async (req, res) => {
  try {
    let all = [], page = 1, pages = 1;
    do {
      const data = await apiGet('/makes', { limit: 50, page });
      all = all.concat(data.data || []);
      pages = data.collection?.pages || 1;
      page++;
    } while (page <= pages);
    res.json(all.sort((a, b) => a.name.localeCompare(b.name)));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/models', async (req, res) => {
  try {
    const { make_id } = req.query;
    let all = [], page = 1, pages = 1;
    do {
      const data = await apiGet('/models/v2', { make_id, limit: 100, page });
      all = all.concat(data.data || []);
      pages = data.collection?.pages || 1;
      page++;
    } while (page <= pages);
    res.json(all.sort((a, b) => a.name.localeCompare(b.name)));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/trims', async (req, res) => {
  try {
    const { make, model, year_min, year_max, page = 0, limit = 24, doors, seats, body, price_min, price_max } = req.query;
    const doorFilter  = doors ? doors.split(',').map(Number) : null;
    const seatFilter  = seats ? seats.split(',').map(Number) : null;
    const priceMin    = price_min ? Number(price_min) : null;
    const priceMax    = price_max ? Number(price_max) : null;
    const yearMin     = year_min  ? Number(year_min)  : null;
    const yearMax     = year_max  ? Number(year_max)  : null;
    const clientPage  = Number(page);
    const clientLimit = Number(limit);

    const scanPages = (doorFilter || seatFilter || body || yearMin || yearMax || priceMin || priceMax) ? 10 : 5;
    const listParams = { limit: 50, verbose: 'yes' };
    if (make)  listParams.make  = make;
    if (model) listParams.model = model;
    // Pass a single year only when both bounds are equal; otherwise scan without year and filter server-side
    if (yearMin && yearMax && yearMin === yearMax) listParams.year = yearMin;

    let candidates = [], totalFromApi = 0;
    for (let apiPage = 1; apiPage <= scanPages; apiPage++) {
      const data = await apiGet('/trims/v2', { ...listParams, page: apiPage });
      const items = data.data || [];
      totalFromApi = data.collection?.total || 0;
      const totalApiPages = data.collection?.pages || 1;
      for (const item of items) {
        if (doorFilter) {
          const guessed = doorsFromDescription(item.description || '');
          if (guessed !== null && !doorFilter.includes(guessed)) continue;
        }
        candidates.push(item);
      }
      if (apiPage >= totalApiPages) break;
    }

    // Fetch trim details (cached 30 days each)
    const details = await Promise.all(
      candidates.map(item => apiGet(`/trims/v2/${item.id}`).catch(() => null))
    );

    // Build enriched list
    const enriched = [];
    const imageQueue = new Map(); // make+model → promise, deduplicated
    for (let i = 0; i < candidates.length; i++) {
      const base = candidates[i];
      const detail = details[i];
      if (!detail) continue;

      const body_info   = (detail.bodies || [])[0] || {};
      const engine_info = (detail.engines || [])[0] || {};
      const doors_count = body_info.doors != null ? Number(body_info.doors) : null;
      const seats_count = body_info.seats != null ? Number(body_info.seats) : null;
      const body_type   = body_info.type || null;

      if (yearMin && base.year < yearMin) continue;
      if (yearMax && base.year > yearMax) continue;
      if (doorFilter && doors_count !== null && !doorFilter.includes(doors_count)) continue;
      if (seatFilter && seats_count !== null) {
        const wants7plus = seatFilter.includes(7);
        const match = seatFilter.some(s => s === seats_count) || (wants7plus && seats_count >= 7);
        if (!match) continue;
      }
      if (body && body_type && !body_type.toLowerCase().includes(body.toLowerCase())) continue;

      const usedPrice = estimateUsedPrice(base.msrp, base.year, base.make);
      if (priceMin && usedPrice !== null && usedPrice < priceMin) continue;
      if (priceMax && usedPrice !== null && usedPrice > priceMax) continue;

      const imgKey = `${base.make}:${base.model}`;
      if (!imageQueue.has(imgKey)) {
        imageQueue.set(imgKey, fetchWikiImage(base.make, base.model));
      }

      enriched.push({
        id: base.id,
        year: base.year,
        make: base.make,
        model: base.model,
        trim: base.trim,
        description: base.description,
        msrp: base.msrp,
        estimated_used_price: usedPrice,
        doors: doors_count,
        seats: seats_count,
        body_type,
        engine_size: engine_info.size,
        engine_cylinders: engine_info.cylinders,
        engine_type: engine_info.engine_type,
        horsepower_hp: engine_info.horsepower_hp,
        torque_ft_lbs: engine_info.torque_ft_lbs,
        fuel_type: engine_info.fuel_type,
        drive_type: detail.drive_types?.[0]?.drive_type || null,
        transmission: detail.transmissions?.[0]?.transmission_type || null,
        _imgKey: imgKey,
      });
    }

    // Resolve all image lookups (already deduplicated, all cached after first fetch)
    const imageResults = await Promise.all(
      Array.from(imageQueue.entries()).map(async ([key, promise]) => [key, await promise])
    );
    const imageMap = Object.fromEntries(imageResults);

    const paged = enriched
      .slice(clientPage * clientLimit, (clientPage + 1) * clientLimit)
      .map(t => {
        const { _imgKey, ...rest } = t;
        return { ...rest, image_url: imageMap[_imgKey] || null };
      });

    res.json({ trims: paged, total: enriched.length, page: clientPage, limit: clientLimit, scanned: totalFromApi });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/bodies', (req, res) => res.json([
  'Coupe', 'Convertible', 'Hatchback', 'Sedan', 'Wagon',
  'SUV', 'Pickup', 'Minivan', 'Van', 'Roadster', 'Targa',
]));

app.get('/api/years', (req, res) => res.json({ min_year: 1950, max_year: 2026 }));
app.get('/api/cache-stats', (req, res) => res.json(cacheStats()));

const distPath = join(__dirname, 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => res.sendFile(join(distPath, 'index.html')));
}

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
