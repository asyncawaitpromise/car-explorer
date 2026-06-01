# Car Explorer

Browse and filter vehicle trims by make, model, year, body style, doors, seats, and estimated used price.

## Features

- **Rich filtering** — make/model typeaheads, year range, body type, door count, seat count, price range
- **Used-price estimates** — depreciation model that accounts for brand retention rates (Toyota/Honda hold value; BMW/Audi depreciate faster)
- **Wikipedia images** — pulls car photos automatically from Wikipedia
- **Sort** — by year, make, doors, price, or horsepower
- **Caching** — SQLite-backed response cache keeps CarAPI calls fast; makes/models cached 7 days, trim details 30 days

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, Vite 5 |
| Backend | Node.js (ESM), Express |
| Cache | SQLite via `node:sqlite` |
| Data | [CarAPI](https://carapi.app) + Wikipedia API |

## Getting Started

### Prerequisites

- Node.js 22.5+ (for the experimental `node:sqlite` built-in)
- pnpm

### Install

```bash
pnpm install
```

### Run (dev)

```bash
pnpm dev
```

This starts the Express API server on port `3001` and the Vite dev server concurrently.

### Build & preview

```bash
pnpm build
pnpm preview   # serves the built dist/ via Express
```

## Project Structure

```
car-explorer/
├── server.js          # Express API — CarAPI proxy, price estimator, image lookup
├── cache.js           # SQLite cache helpers
├── cache.db           # Auto-created SQLite cache file
├── vite.config.js
└── src/
    ├── App.jsx             # Root: filter state, fetch logic, sort
    └── components/
        ├── FiltersPanel    # Sidebar filters UI
        ├── ResultsGrid     # Paginated trim grid + sort controls
        └── CarCard         # Individual trim card
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/makes` | All car makes |
| `GET /api/models?make_id=` | Models for a make |
| `GET /api/trims` | Filtered/paginated trims with full detail |
| `GET /api/bodies` | Supported body types |
| `GET /api/years` | Min/max year range |
| `GET /api/cache-stats` | SQLite cache hit stats |

### Trim filter params

`make`, `model`, `year_min`, `year_max`, `body`, `doors` (comma-separated), `seats` (comma-separated), `price_min`, `price_max`, `page`, `limit`

## Notes

- CarAPI is a free/freemium service — no API key required for basic usage but rate limits apply. The SQLite cache significantly reduces repeat requests.
- Used prices are **estimates** based on a simplified depreciation model, not real market data.
