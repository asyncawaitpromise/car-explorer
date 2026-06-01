import { useState, useCallback } from 'react';
import FiltersPanel from './components/FiltersPanel';
import ResultsGrid from './components/ResultsGrid';
import './App.css';

const DEFAULT_FILTERS = {
  make_id: '',
  make: '',
  model: '',
  year_min: '',
  year_max: '',
  body: '',
  doors: [],
  seats: [],
  price_min: '',
  price_max: '',
};

function sortTrims(trims, sortBy) {
  return [...trims].sort((a, b) => {
    switch (sortBy) {
      case 'year_desc': return (b.year || 0) - (a.year || 0);
      case 'year_asc': return (a.year || 0) - (b.year || 0);
      case 'make_asc': return (a.make || '').localeCompare(b.make || '');
      case 'doors_asc': return (a.doors ?? 99) - (b.doors ?? 99);
      case 'doors_desc': return (b.doors ?? 0) - (a.doors ?? 0);
      case 'price_asc':  return (a.estimated_used_price ?? Infinity) - (b.estimated_used_price ?? Infinity);
      case 'price_desc': return (b.estimated_used_price ?? 0) - (a.estimated_used_price ?? 0);
      case 'hp_desc': return (b.horsepower_hp || 0) - (a.horsepower_hp || 0);
      default: return 0;
    }
  });
}

export default function App() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [trims, setTrims] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('year_desc');
  const [hasSearched, setHasSearched] = useState(false);

  const fetchTrims = useCallback(async (f, p = 0) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: p, limit: 24 });
      if (f.make)      params.set('make', f.make);
      if (f.model)     params.set('model', f.model);
      if (f.year_min)  params.set('year_min', f.year_min);
      if (f.year_max)  params.set('year_max', f.year_max);
      if (f.body)      params.set('body', f.body);
      if (f.doors.length) params.set('doors', f.doors.join(','));
      if (f.seats.length) params.set('seats', f.seats.join(','));
      if (f.price_min) params.set('price_min', f.price_min);
      if (f.price_max) params.set('price_max', f.price_max);

      const res = await fetch(`/api/trims?${params}`);
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      const incoming = data.trims || [];
      const sorted = sortTrims(incoming, sortBy);

      setTrims(p === 0 ? sorted : prev => sortTrims([...prev, ...sorted], sortBy));
      setTotal(data.total || 0);
      setPage(p);
      setHasSearched(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  function handleSearch() {
    setTrims([]);
    setPage(0);
    setAppliedFilters(filters);
    fetchTrims(filters, 0);
  }

  function handleReset() {
    setFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setTrims([]);
    setTotal(0);
    setHasSearched(false);
    setError(null);
  }

  function handleLoadMore() {
    fetchTrims(appliedFilters, page + 1);
  }

  function handleSortChange(newSort) {
    setSortBy(newSort);
    setTrims(prev => sortTrims(prev, newSort));
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">🚗</span>
            <div>
              <h1>Car Explorer</h1>
              <p>Find your perfect ride — filter by doors, seats &amp; style</p>
            </div>
          </div>
        </div>
      </header>

      <div className="app-body">
        <aside className="sidebar">
          <FiltersPanel
            filters={filters}
            onChange={setFilters}
            onSearch={handleSearch}
            onReset={handleReset}
            loading={loading}
          />
        </aside>
        <main className="main-content">
          <ResultsGrid
            trims={trims}
            total={total}
            loading={loading}
            error={error}
            hasSearched={hasSearched}
            sortBy={sortBy}
            onSortChange={handleSortChange}
            onLoadMore={handleLoadMore}
            page={page}
          />
        </main>
      </div>
    </div>
  );
}
