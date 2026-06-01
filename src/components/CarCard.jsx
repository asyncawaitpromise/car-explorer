import { useState } from 'react';
import './CarCard.css';

const BODY_ICONS = {
  Coupe: '🏎️', Convertible: '🌤️', Hatchback: '🚗', Sedan: '🚙',
  Wagon: '🚌', SUV: '🛻', Pickup: '🛻', Roadster: '🏎️',
  Targa: '🏎️', Minivan: '🚐', Van: '🚐',
};

function fmt(n) {
  return Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export default function CarCard({ trim }) {
  const [imgError, setImgError] = useState(false);
  const bodyIcon = BODY_ICONS[trim.body_type] || '🚗';

  const isSweetSpot = trim.doors === 2 && trim.seats >= 3 && trim.seats <= 5;
  const isRoadster  = trim.doors === 2 && trim.seats === 2;
  const isHotHatch  = trim.doors === 3;

  let badge = null, cardMod = '';
  if (isSweetSpot) { badge = { cls: 'badge-sweet',    text: '✦ 2+2 Sweet Spot' }; cardMod = 'car-card--sweet'; }
  else if (isRoadster)  { badge = { cls: 'badge-roadster', text: '⚡ Roadster' };        cardMod = 'car-card--roadster'; }
  else if (isHotHatch)  { badge = { cls: 'badge-hatch',    text: '⚡ Hot Hatch' };        cardMod = 'car-card--hatch'; }

  const showPhoto = trim.image_url && !imgError;

  return (
    <div className={`car-card ${cardMod}`}>
      {badge && <div className={`badge ${badge.cls}`}>{badge.text}</div>}

      {/* Photo */}
      <div className="car-photo-wrap">
        {showPhoto ? (
          <img
            className="car-photo"
            src={trim.image_url}
            alt={`${trim.year} ${trim.make} ${trim.model}`}
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="car-photo-placeholder">
            <span className="placeholder-icon">{bodyIcon}</span>
            <span className="placeholder-label">{trim.body_type || 'Vehicle'}</span>
          </div>
        )}
      </div>

      {/* Header */}
      <div className="car-header">
        <div className="car-title">
          <div className="car-name">{trim.year} {trim.make}</div>
          <div className="car-model">
            {trim.model}
            {trim.trim && <span className="car-trim"> · {trim.trim}</span>}
          </div>
        </div>
      </div>

      {/* Specs */}
      <div className="car-specs">
        <SpecItem label="Body"  value={trim.body_type} />
        <SpecItem label="Doors" value={trim.doors ?? '—'} highlight={trim.doors != null && trim.doors <= 3} />
        <SpecItem label="Seats" value={trim.seats ?? '—'} />
        <SpecItem label="Engine" value={trim.engine_size ? `${trim.engine_size}L ${trim.engine_cylinders || ''}`.trim() : '—'} />
        {trim.horsepower_hp && <SpecItem label="Power"  value={`${trim.horsepower_hp} hp`} power />}
        {trim.torque_ft_lbs && <SpecItem label="Torque" value={`${trim.torque_ft_lbs} lb‑ft`} />}
        {trim.drive_type    && <SpecItem label="Drive"  value={trim.drive_type} />}
        {trim.transmission  && <SpecItem label="Trans"  value={trim.transmission} />}
        {trim.fuel_type     && <SpecItem label="Fuel"   value={trim.fuel_type} />}
      </div>

      {/* Pricing */}
      <div className="car-pricing">
        {trim.estimated_used_price && (
          <div className="price-main">
            <span className="price-label">Est. Used ({new Date().getFullYear()})</span>
            <span className="price-value">{fmt(trim.estimated_used_price)}</span>
          </div>
        )}
        {trim.msrp && (
          <div className="price-secondary">
            <span className="price-label">Original MSRP</span>
            <span className="price-value-muted">{fmt(trim.msrp)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function SpecItem({ label, value, highlight, power }) {
  return (
    <div className="spec">
      <span className="spec-label">{label}</span>
      <span className={`spec-value${highlight ? ' spec-highlight' : ''}${power ? ' spec-power' : ''}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}
