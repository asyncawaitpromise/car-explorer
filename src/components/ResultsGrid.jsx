import CarCard from './CarCard';
import './ResultsGrid.css';

const SORT_OPTIONS = [
  { value: 'year_desc',  label: 'Year (Newest)' },
  { value: 'year_asc',   label: 'Year (Oldest)' },
  { value: 'make_asc',   label: 'Make (A–Z)' },
  { value: 'doors_asc',  label: 'Doors (Fewest)' },
  { value: 'doors_desc', label: 'Doors (Most)' },
  { value: 'price_asc',  label: 'Price (Low to High)' },
  { value: 'price_desc', label: 'Price (High to Low)' },
  { value: 'hp_desc',    label: 'Power (Highest)' },
];

export default function ResultsGrid({
  trims, total, loading, error, hasSearched,
  sortBy, onSortChange, onLoadMore, page,
}) {
  const hasMore = trims.length < total;

  if (error) {
    return (
      <div className="results-state">
        <div className="state-icon">⚠️</div>
        <h3>Something went wrong</h3>
        <p className="error-msg">{error}</p>
      </div>
    );
  }

  if (!hasSearched && !loading) {
    return (
      <div className="results-state">
        <div className="state-icon big">🔍</div>
        <h3>Find your perfect car</h3>
        <p>Set filters on the left and hit <strong>Search Cars</strong>.</p>
        <div className="quick-tips">
          <div className="quick-tip sweet">
            <span className="qt-label">2+2 Sweet Spot</span>
            <span className="qt-desc">2 doors · 4–5 seats</span>
            <span className="qt-example">Civic Coupe, Mustang, BRZ</span>
          </div>
          <div className="quick-tip roadster">
            <span className="qt-label">Roadster</span>
            <span className="qt-desc">2 doors · 2 seats</span>
            <span className="qt-example">Miata, Z4, Boxster</span>
          </div>
          <div className="quick-tip hatch">
            <span className="qt-label">Hot Hatch</span>
            <span className="qt-desc">3 doors · hatchback</span>
            <span className="qt-example">Golf GTI, Fiesta ST</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="results-wrapper">
      <div className="results-toolbar">
        <span className="results-count">
          {loading && trims.length === 0
            ? 'Loading…'
            : `${total.toLocaleString()} result${total !== 1 ? 's' : ''} found`}
        </span>
        <div className="sort-row">
          <label htmlFor="sort">Sort</label>
          <select id="sort" value={sortBy} onChange={e => onSortChange(e.target.value)}>
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {trims.length === 0 && !loading && (
        <div className="results-state">
          <div className="state-icon">🚫</div>
          <h3>No results found</h3>
          <p>Try different filters — fewer restrictions return more cars.<br />Note: data covers 2000–2023.</p>
        </div>
      )}

      <div className="results-grid">
        {trims.map((trim, i) => (
          <CarCard
            key={`${trim.id}-${i}`}
            trim={trim}
          />
        ))}
      </div>

      {loading && (
        <div className="loading-row">
          <div className="spinner" />
          <span>Fetching vehicle details…</span>
        </div>
      )}

      {hasMore && !loading && (
        <div className="load-more-row">
          <button className="btn-load-more" onClick={onLoadMore}>
            Load more ({total - trims.length} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
