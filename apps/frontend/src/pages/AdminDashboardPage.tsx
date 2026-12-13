import {
  AlertCircle,
  Calendar,
  Edit3,
  Loader2,
  Plus,
  PlusCircle,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getApiErrorMessage } from '../services/api';
import {
  adminDashboardService,
  type AdminDashboardMetrics,
} from '../services/adminDashboardService';
import { eventService, type EventFormPayload } from '../services/eventService';
import type { EventItem } from '../types';
import { formatCurrency, formatLocalDateTime } from '../utils/formatters';

const EMPTY_FORM: EventFormPayload = {
  eventCode: '',
  name: '',
  description: '',
  venue: '',
  category: 'Conference',
  imageUrl: '',
  startsAt: '',
  ticketPrice: 50,
  seatsAvailable: 100,
};

function toLocalDateTimeInput(isoUtc: string): string {
  const date = new Date(isoUtc);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [form, setForm] = useState<EventFormPayload>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState(25);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, dashboardMetrics] = await Promise.all([
        eventService.search({ limit: 100, sortBy: 'startsAt', sortOrder: 'asc' }),
        adminDashboardService.getMetrics(),
      ]);
      setEvents(res.events);
      setMetrics(dashboardMetrics);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    setEditingEvent(event);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      description: event.description ?? '',
      venue: event.venue,
      category: event.category,
      imageUrl: event.imageUrl ?? '',
      startsAt: toLocalDateTimeInput(event.startsAt),
      ticketPrice: Number(event.ticketPrice),
      seatsAvailable: event.seatsAvailable,
    });
    setFormOpen(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: EventFormPayload = {
        ...form,
        startsAt: new Date(form.startsAt).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        seatsAvailable: Number(form.seatsAvailable),
      };
      if (editingEvent) {
        await eventService.update(editingEvent.id, payload);
      } else {
        await eventService.create(payload);
      }
      setFormOpen(false);
      await loadEvents();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save event'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeats = async (e: FormEvent) => {
    e.preventDefault();
    if (!addSeatsEvent) return;
    setSubmitting(true);
    setError(null);
    try {
      await eventService.addSeats(addSeatsEvent.id, Number(seatsToAdd));
      setAddSeatsEvent(null);
      await loadEvents();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add seats'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await eventService.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete event'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-600">
            <ShieldCheck className="h-4 w-4" />
            <span>Admin Console</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">Event Management</h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          <span>Create Event</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Total Events</p>
          <p className="mt-2 text-2xl font-bold text-navy-900">{metrics?.totalEvents ?? '—'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Upcoming Events</p>
          <p className="mt-2 text-2xl font-bold text-brand-600">{metrics?.upcomingEvents ?? '—'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Available Seats</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {metrics?.availableSeats.toLocaleString() ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Total Bookings</p>
          <p className="mt-2 text-2xl font-bold text-navy-900">{metrics?.totalBookings ?? '—'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Confirmed Bookings</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {metrics?.confirmedBookings ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Cancelled Bookings</p>
          <p className="mt-2 text-2xl font-bold text-slate-600">
            {metrics?.cancelledBookings ?? '—'}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
          <span>Loading events...</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-navy-900">{event.name}</div>
                    <div className="text-xs text-slate-500">
                      {event.eventCode} · {event.venue}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                      {event.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatLocalDateTime(event.startsAt)}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-semibold text-navy-900">
                    {formatCurrency(event.ticketPrice)}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-navy-800">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {event.seatsAvailable}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAddSeatsEvent(event);
                          setSeatsToAdd(25);
                        }}
                        title="Add seats"
                        className="rounded-lg border border-slate-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                      >
                        <PlusCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        title="Edit event"
                        className="rounded-lg border border-slate-200 p-1.5 text-brand-600 hover:bg-brand-50"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(event)}
                        title="Delete event"
                        className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-navy-900">
                {editingEvent ? 'Edit Event' : 'Create New Event'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-navy-800">Event Code</label>
                  <input
                    required
                    value={form.eventCode}
                    onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
                    placeholder="CONF-2026-01"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Conference">Conference</option>
                    <option value="Concert">Concert</option>
                    <option value="Sports">Sports</option>
                    <option value="Theatre">Theatre</option>
                    <option value="Workshop">Workshop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-navy-800">Event Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Global Tech Summit"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-navy-800">Venue</label>
                <input
                  required
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="Moscone Center, San Francisco"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-navy-800">Date &amp; Time</label>
                  <input
                    required
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Price ($)</label>
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.ticketPrice}
                    onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Seats</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.seatsAvailable}
                    onChange={(e) => setForm({ ...form, seatsAvailable: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-navy-800">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-navy-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Seats Modal */}
      {addSeatsEvent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4"
        >
          <form
            onSubmit={handleAddSeats}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-navy-900">Add Seats</h3>
            <p className="mt-1 text-xs text-slate-600">
              {addSeatsEvent.name} (currently {addSeatsEvent.seatsAvailable} seats)
            </p>
            <input
              type="number"
              min={1}
              required
              value={seatsToAdd}
              onChange={(e) => setSeatsToAdd(Number(e.target.value))}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAddSeatsEvent(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {submitting ? 'Adding...' : 'Add Seats'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-navy-900">Delete Event?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This action
              cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                {submitting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
