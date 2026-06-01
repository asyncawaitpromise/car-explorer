import { useState, useEffect } from 'react';
import './FiltersPanel.css';

const DOOR_OPTIONS  = [2, 3, 4, 5];
const SEAT_OPTIONS  = [2, 4, 5, 7];
const MIN_YEAR = 1950;
const MAX_YEAR = 2026;

const PRICE_PRESETS = [
  { label: 'Any', value: '' },
  { label: '$5k',  value: 5000 },
  { label: '$10k', value: 10000 },
  { label: '$15k', value: 15000 },
  { label: '$20k', value: 20000 },
  { label: '$30k', value: 30000 },
  { label: '$40k', value: 40000 },
  { label: '$50k', value: 50000 },
  { label: '$75k', value: 75000 },
];

export default function FiltersPanel({ filters, onChange, onSearch, onReset, loading }) {
  const [makes, setMakes] = useState([]);
  const [models, setModels] = useState([]);
  const [bodies, setBodies] = useState([]);
  const [makesLoading, setMakesLoading] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);

  useEffect(() => {
    setMakesLoading(true);
    Promise.all([
      fetch('/api/makes').then(r => r.json()),
      fetch('/api/bodies').then(r => r.json()),
    ]).then(([makesData, bodiesData]) => {
      setMakes(Array.isArray(makesData) ? makesData : []);
      setBodies(bodiesData);
    }).catch(console.error).finally(() => setMakesLoading(false));
  }, []);

  useEffect(() => {
    if (!filters.make_id) { setModels([]); return; }
    setModelsLoading(true);
    fetch(`/api/models?make_id=${encodeURIComponent(filters.make_id)}`)
      .then(r => r.json())
      .then(data => setModels(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setModelsLoading(false));
  }, [filters.make_id]);

  function set(key, value) {
    onChange(prev => ({ ...prev, [key]: value }));
  }

  function toggleMulti(key, value) {
    onChange(prev => {
      const arr = prev[key];
      return { ...prev, [key]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value] };
    });
  }

  // Year options
  const years = [];
  for (let y = MAX_YEAR; y >= MIN_YEAR; y--) years.push(y);

  // Clamp year selections so min <= max
  function setYearMin(val) {
    onChange(prev => ({
      ...prev,
      year_min: val,
      year_max: prev.year_max && val && Number(val) > Number(prev.year_max) ? val : prev.year_max,
    }));
  }
  function setYearMax(val) {
    onChange(prev => ({
      ...prev,
      year_max: val,
      year_min: prev.year_min && val && Number(val) < Number(prev.year_min) ? val : prev.year_min,
    }));
  }

  return (
    <div className="filters-panel">
      <div className="filters-header">
        <h2>Filters</h2>
        <button className="btn-reset" onClick={onReset}>Reset</button>
      </div>

      {/* Make */}
      <div className="filter-group">
        <label>Make</label>
        <select
          value={filters.make_id}
          onChange={e => {
            set('make_id', e.target.value);
            set('make', e.target.options[e.target.selectedIndex].text);
            set('model', '');
          }}
          disabled={makesLoading}
        >
          <option value="">All Makes</option>
          {makes.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      {/* Model */}
      <div className="filter-group">
        <label>Model</label>
        <select
          value={filters.model}
          onChange={e => set('model', e.target.value)}
          disabled={!filters.make_id || modelsLoading}
        >
          <option value="">All Models</option>
          {models.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
        </select>
      </div>

      {/* Year range */}
      <div className="filter-group">
        <label>Year</label>
        <div className="range-row">
          <select value={filters.year_min} onChange={e => setYearMin(e.target.value)}>
            <option value="">From</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <span className="range-sep">–</span>
          <select value={filters.year_max} onChange={e => setYearMax(e.target.value)}>
            <option value="">To</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Body style */}
      <div className="filter-group">
        <label>Body Style</label>
        <select value={filters.body} onChange={e => set('body', e.target.value)}>
          <option value="">All Styles</option>
          {bodies.map(b => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>

      {/* Doors */}
      <div className="filter-group">
        <label>Doors</label>
        <div className="chip-row">
          {DOOR_OPTIONS.map(d => (
            <button
              key={d}
              className={`chip ${filters.doors.includes(d) ? 'chip-active' : ''}`}
              onClick={() => toggleMulti('doors', d)}
            >{d}</button>
          ))}
        </div>
      </div>

      {/* Seats */}
      <div className="filter-group">
        <label>Seats</label>
        <div className="chip-row">
          {SEAT_OPTIONS.map(s => (
            <button
              key={s}
              className={`chip ${filters.seats.includes(s) ? 'chip-active' : ''}`}
              onClick={() => toggleMulti('seats', s)}
            >{s === 7 ? '7+' : s}</button>
          ))}
        </div>
      </div>

      {/* Est. used price range */}
      <div className="filter-group">
        <label>Est. Used Price</label>
        <div className="range-row">
          <select value={filters.price_min} onChange={e => set('price_min', e.target.value)}>
            {PRICE_PRESETS.map(p => (
              <option key={`min-${p.value}`} value={p.value}>{p.value ? `${p.label}+` : 'Min'}</option>
            ))}
          </select>
          <span className="range-sep">–</span>
          <select value={filters.price_max} onChange={e => set('price_max', e.target.value)}>
            {PRICE_PRESETS.slice(1).map(p => (
              <option key={`max-${p.value}`} value={p.value}>{p.label}</option>
            ))}
            <option value="">No max</option>
          </select>
        </div>
      </div>

      <div className="filter-tip">
        <span className="tip-icon">✨</span>
        <span>Try <strong>2 doors + 4 seats</strong> for the classic 2+2 sweet spot</span>
      </div>

      <button className="btn-search" onClick={onSearch} disabled={loading}>
        {loading ? 'Searching…' : 'Search Cars'}
      </button>
    </div>
  );
}
