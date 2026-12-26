import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Car,
  Heart,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Zap,
} from 'lucide-react';
import { ParkingMap } from '../components/map/ParkingMap.jsx';
import { CardSkeleton, EmptyState, ErrorState } from '../components/ui/States.jsx';
import { apiFetch } from '../lib/api.js';
import { AMENITY_LIST, VEHICLE_LIST } from '../lib/constants.js';
import { formatInr } from '../lib/time.js';
import { useAuth } from '../context/AuthContext.jsx';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { favouriteIds, toggleFavourite } = useAuth();

  const [query, setQuery] = useState(params.get('q') || '');
  const [vehicle, setVehicle] = useState('car');
  const [sort, setSort] = useState('newest');
  const [maxPrice, setMaxPrice] = useState('');
  const [instantOnly, setInstantOnly] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'map' | 'list'

  const [center, setCenter] = useState(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [spaces, setSpaces] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState('');
  const [geoError, setGeoError] = useState('');

  const fetchSpaces = useCallback(
    async (opts = {}) => {
      setLoading(true);
      setError('');
      try {
        const sp = new URLSearchParams();
        sp.set('vehicle', opts.vehicle ?? vehicle);
        sp.set('sort', opts.sort ?? sort);
        if ((opts.maxPrice ?? maxPrice) !== '') sp.set('maxPrice', opts.maxPrice ?? maxPrice);
        if (opts.instantOnly ?? instantOnly) sp.set('instant', 'true');
        const ams = opts.amenities ?? selectedAmenities;
        if (ams.length > 0) sp.set('amenities', ams.join(','));
        const activeCenter = opts.center !== undefined ? opts.center : center;
        if (activeCenter) {
          sp.set('lat', String(activeCenter.lat));
          sp.set('lng', String(activeCenter.lng));
          sp.set('radiusKm', '35');
        } else if ((opts.text ?? query).trim()) {
          sp.set('text', (opts.text ?? query).trim());
        }
        const res = await apiFetch(`/api/spaces-list?${sp.toString()}`, { auth: false });
        setSpaces(res.spaces || []);
      } catch (err) {
        setError(err.message || 'Could not load parking spaces.');
      } finally {
        setLoading(false);
      }
    },
    [vehicle, sort, maxPrice, instantOnly, selectedAmenities, center, query]
  );

  useEffect(() => {
    fetchSpaces();
  }, [vehicle, sort, instantOnly, selectedAmenities, maxPrice, center]);

  // Explicit submit only (respects Nominatim policy: NO search-as-you-type!)
  const handleAddressSearch = async (e) => {
    e.preventDefault();
    const q = query.trim();
    setGeoError('');
    if (!q) {
      setCenter(null);
      setLocationLabel('');
      setParams({});
      fetchSpaces({ center: null, text: '' });
      return;
    }
    setParams({ q });
    setGeoLoading(true);
    try {
      const res = await apiFetch(`/api/geocode?q=${encodeURIComponent(q)}`, { auth: false });
      const first = res.results?.[0];
      if (first) {
        const nextCenter = { lat: first.lat, lng: first.lng, zoom: 13 };
        setCenter(nextCenter);
        setLocationLabel(first.displayName.split(',').slice(0, 2).join(', '));
        setSort('distance');
        fetchSpaces({ center: nextCenter, sort: 'distance', text: '' });
      } else {
        setGeoError('No map match found for that address. Showing text matches instead.');
        setCenter(null);
        fetchSpaces({ center: null, text: q });
      }
    } catch (err) {
      setGeoError(err.message || 'Address lookup failed.');
      fetchSpaces({ center: null, text: q });
    } finally {
      setGeoLoading(false);
    }
  };

  const handleUseGps = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCenter = { lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 14 };
        setCenter(nextCenter);
        setLocationLabel('Current GPS location');
        setSort('distance');
        setGeoLoading(false);
      },
      () => {
        setGeoError('Location permission denied. Please search by address instead.');
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleAmenity = (id) => {
    setSelectedAmenities((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFav = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await toggleFavourite(id);
    } catch (err) {
      setGeoError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Search Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Find Parking
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {locationLabel
              ? `Showing verified spots near ${locationLabel}`
              : 'Search an Indian city, locality, or landmark, or use GPS.'}
          </p>
        </div>

        <form onSubmit={handleAddressSearch} className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-xl" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Area, landmark, or city (press Search)"
              aria-label="Search parking location"
              className="input pl-10"
            />
          </div>
          <button type="submit" disabled={geoLoading} className="btn-primary whitespace-nowrap">
            {geoLoading ? 'Searching...' : 'Search'}
          </button>
          <button
            type="button"
            onClick={handleUseGps}
            disabled={geoLoading}
            className="btn-secondary whitespace-nowrap"
            title="Use current GPS location"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden lg:inline">GPS</span>
          </button>
        </form>
      </div>

      {geoError && (
        <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          {geoError}
        </p>
      )}

      {/* Car-first Quick Controls */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {VEHICLE_LIST.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setVehicle(v.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                vehicle === v.id
                  ? 'bg-brand text-white'
                  : 'border border-surface-border bg-surface-card text-ink-secondary hover:bg-surface-muted'
              }`}
            >
              {v.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className="btn-outline py-1.5 px-3 text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters {selectedAmenities.length + (instantOnly ? 1 : 0) + (maxPrice ? 1 : 0) > 0 ? `(${selectedAmenities.length + (instantOnly ? 1 : 0) + (maxPrice ? 1 : 0)})` : ''}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="sr-only">Sort parking spaces</label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="input py-1.5 text-xs w-auto"
          >
            <option value="newest">Newest</option>
            <option value="distance">Nearest first</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          <div className="inline-flex rounded-xl border border-surface-border bg-surface-card p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-brand-tint text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]' : 'text-ink-tertiary'}`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              aria-label="Split view"
              className={`hidden rounded-lg p-1.5 lg:inline-flex ${viewMode === 'split' ? 'bg-brand-tint text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]' : 'text-ink-tertiary'}`}
            >
              Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-label="Map view"
              className={`rounded-lg p-1.5 ${viewMode === 'map' ? 'bg-brand-tint text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]' : 'text-ink-tertiary'}`}
            >
              <MapIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {showFilters && (
        <div className="card mt-4 grid gap-4 p-4 sm:grid-cols-3 animate-fade-in">
          <div>
            <label htmlFor="max-price" className="label">Max hourly rate (₹)</label>
            <input
              id="max-price"
              type="number"
              min="10"
              max="2000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="No limit"
              className="input"
            />
          </div>
          <div className="sm:col-span-2">
            <span className="label">Amenities</span>
            <div className="flex flex-wrap gap-2">
              {AMENITY_LIST.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAmenity(a.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selectedAmenities.includes(a.id)
                      ? 'bg-brand text-white'
                      : 'bg-surface-muted text-ink-secondary hover:text-ink'
                  }`}
                >
                  {a.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setInstantOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  instantOnly
                    ? 'bg-brand text-white'
                    : 'bg-surface-muted text-ink-secondary hover:text-ink'
                }`}
              >
                <Zap className="h-3 w-3" aria-hidden="true" />
                Instant Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Area */}
      <div className="mt-6">
        {loading ? (
          <CardSkeleton count={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => fetchSpaces()} />
        ) : (
          <div
            className={`grid gap-6 ${
              viewMode === 'split' ? 'lg:grid-cols-12' : 'grid-cols-1'
            }`}
          >
            {viewMode !== 'list' && (
              <div className={viewMode === 'split' ? 'lg:col-span-6 lg:sticky lg:top-20 lg:self-start' : ''}>
                <ParkingMap
                  spaces={spaces}
                  center={center}
                  selectedId={selectedId}
                  onSelectSpace={(s) => setSelectedId(s.id)}
                  heightClass={viewMode === 'map' ? 'h-[540px]' : 'h-[360px] lg:h-[580px]'}
                />
                <p className="mt-2 text-[11px] text-ink-tertiary">
                  Map data &copy; OpenStreetMap contributors. Search queries are submitted on button press only (max 1 req/sec).
                </p>
              </div>
            )}

            {viewMode !== 'map' && (
              <div className={viewMode === 'split' ? 'lg:col-span-6 space-y-4' : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
                {spaces.length === 0 ? (
                  <div className="col-span-full">
                    <EmptyState
                      icon={Car}
                      title="No verified parking spaces found"
                      body="ParkEasy shows only real listings submitted by owners and verified by admin. List your own space or adjust filters to explore."
                      action={
                        <Link to="/owner" className="btn-primary">
                          List Your Space
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  spaces.map((s) => {
                    const isFav = favouriteIds.includes(s.id);
                    const isSelected = selectedId === s.id;
                    return (
                      <Link
                        key={s.id}
                        to={`/spot/${s.id}`}
                        onMouseEnter={() => setSelectedId(s.id)}
                        className={`card block overflow-hidden transition-all hover:shadow-card ${
                          isSelected ? 'ring-2 ring-brand' : ''
                        }`}
                      >
                        <div className="relative h-40 w-full bg-surface-muted flex items-center justify-center">
                          {s.photos?.[0]?.url ? (
                            <img
                              src={s.photos[0].url}
                              alt={s.title}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <MapPin className="h-8 w-8 text-ink-tertiary" aria-hidden="true" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleFav(e, s.id)}
                            aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
                            className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-surface-card text-ink shadow-soft transition-transform hover:scale-105"
                          >
                            <Heart
                              className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                          {s.autoApprove && (
                            <span className="badge-brand absolute left-2.5 top-2.5">
                              <Zap className="h-3 w-3" aria-hidden="true" />
                              Instant
                            </span>
                          )}
                        </div>
                        <div className="p-4">
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="font-bold text-ink line-clamp-1">{s.title}</h2>
                            <span className="shrink-0 text-sm font-extrabold text-brand dark:text-[#4ade80]">
                              {formatInr(s.displayRate)}/hr
                            </span>
                          </div>
                          <p className="mt-1 flex items-center gap-1 text-xs text-ink-secondary line-clamp-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {s.city || s.address}
                            {s.distanceKm !== null && ` • ${s.distanceKm} km away`}
                          </p>
                          <div className="mt-3 flex items-center justify-between text-xs text-ink-tertiary">
                            <span>
                              {s.availableCapacity} {vehicle.toUpperCase()} slot{s.availableCapacity === 1 ? '' : 's'}
                            </span>
                            {s.ratingCount > 0 ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                {s.ratingAvg} ({s.ratingCount})
                              </span>
                            ) : (
                              <span>No reviews yet</span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
