import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { EventCard } from '../components/EventCard';
import { getApiErrorMessage } from '../services/api';
import { eventService } from '../services/eventService';
import type { EventItem, PaginationMeta, SearchEventsParams } from '../types';

const CATEGORIES = ['All', 'Concert', 'Conference', 'Sports', 'Theatre', 'Workshop'];

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchName, setSearchName] = useState('');
  const [debouncedSearchName, setDebouncedSearchName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<SearchEventsParams['sortBy']>('startsAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchName(searchName.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchName]);

  useEffect(() => {
    if (searchName.trim() !== debouncedSearchName) return;

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    const params: SearchEventsParams = {
      name: debouncedSearchName || undefined,
      venue: venue.trim() || undefined,
      category: category !== 'All' ? category : undefined,
      startDate: startDate ? new Date(startDate).toISOString() : undefined,
      endDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : undefined,
      minPrice: minPrice !== '' ? Number(minPrice) : undefined,
      maxPrice: maxPrice !== '' ? Number(maxPrice) : undefined,
      page,
      limit: 9,
      sortBy,
      sortOrder,
    };

    eventService
      .search(params, controller.signal)
      .then((result) => {
        if (active) {
          setEvents(result.events);
          setMeta(result.meta);
        }
      })
      .catch((err: unknown) => {
        if (active && !controller.signal.aborted) {
          setError(getApiErrorMessage(err, 'Failed to load events'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    searchName,
    debouncedSearchName,
    venue,
    category,
    startDate,
    endDate,
    minPrice,
    maxPrice,
    page,
    sortBy,
    sortOrder,
  ]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setDebouncedSearchName(searchName.trim());
  };

  const clearFilters = () => {
    setSearchName('');
    setDebouncedSearchName('');
    setVenue('');
    setCategory('All');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('startsAt');
    setSortOrder('asc');
    setPage(1);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Curated Live Experiences</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
              Discover &amp; book unforgettable events
            </h1>
            <p className="mt-3 text-base text-slate-600">
              Explore concerts, tech conferences, championship matches, and live theatre with
              real-time seat availability.
            </p>
          </div>

          {/* Search & Filter Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search events by name"
                  value={searchName}
                  onChange={(e) => {
                    setSearchName(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search event name..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <input
                type="text"
                aria-label="Filter by venue"
                value={venue}
                onChange={(e) => {
                  setVenue(e.target.value);
                  setPage(1);
                }}
                placeholder="Venue or city..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  aria-label="Minimum price"
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Min $"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
                />
                <span className="text-slate-400">-</span>
                <input
                  type="number"
                  min={0}
                  aria-label="Maximum price"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Max $"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Sort events"
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split(':') as [
                      SearchEventsParams['sortBy'],
                      'asc' | 'desc',
                    ];
                    setSortBy(field);
                    setSortOrder(order);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-600 focus:outline-none"
                >
                  <option value="startsAt:asc">Soonest First</option>
                  <option value="ticketPrice:asc">Price: Low to High</option>
                  <option value="ticketPrice:desc">Price: High to Low</option>
                  <option value="seatsAvailable:desc">Most Seats</option>
                </select>
                <button
                  type="button"
                  onClick={clearFilters}
                  title="Reset filters"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white p-2.5 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Filter className="h-4 w-4 text-slate-500" />
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setPage(1);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                      category === cat
                        ? 'bg-brand-600 text-white'
                        : 'bg-white text-navy-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Calendar className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  aria-label="Start date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <span>to</span>
                <input
                  type="date"
                  aria-label="End date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Events Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy-900">
            Upcoming Events{' '}
            <span className="text-sm font-normal text-slate-500">({meta.total} found)</span>
          </h2>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            <span>Loading events...</span>
          </div>
        ) : error ? null : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-base font-medium text-navy-800">No events match your filters</p>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search query or clearing the active filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>

            {meta.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-navy-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <span className="text-sm text-slate-600">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-navy-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
