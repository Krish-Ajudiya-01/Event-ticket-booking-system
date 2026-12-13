import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { bookingService } from '../services/bookingService';
import { eventService } from '../services/eventService';
import type { BookingItem, EventItem } from '../types';
import { formatCurrency, formatLocalDateTime, isEventPast } from '../utils/formatters';

const DEFAULT_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    eventService
      .getById(id)
      .then((data) => {
        setEvent(data);
        setError(null);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, 'Unable to load event details'));
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
        <span>Loading event details...</span>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-red-600 font-medium">{error ?? 'Event not found'}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const soldOut = event.seatsAvailable <= 0;
  const past = isEventPast(event.startsAt);
  const bookingDisabled = soldOut || past || !isAuthenticated || submitting;
  const totalPrice = Number(event.ticketPrice) * tickets;

  const handleBook = async () => {
    setBookingError(null);
    setSubmitting(true);
    try {
      const booking = await bookingService.bookTickets(event.id, tickets);
      setConfirmedBooking(booking);
      setEvent((prev) =>
        prev ? { ...prev, seatsAvailable: prev.seatsAvailable - tickets } : prev,
      );
      setTickets(1);
    } catch (err) {
      setBookingError(getApiErrorMessage(err, 'Booking failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to all events</span>
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <img
              src={event.imageUrl || DEFAULT_EVENT_IMAGE}
              alt={event.name}
              className="h-72 w-full object-cover"
            />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  {event.category}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {event.eventCode}
                </span>
              </div>

              <h1 className="mt-4 text-2xl font-bold text-navy-900 sm:text-3xl">{event.name}</h1>
              {event.description && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{event.description}</p>
              )}

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Date &amp; Time</p>
                    <p className="text-sm font-semibold text-navy-900">
                      {formatLocalDateTime(event.startsAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Venue</p>
                    <p className="text-sm font-semibold text-navy-900">{event.venue}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-5 w-5 text-brand-600" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Availability</p>
                    <p className="text-sm font-semibold text-navy-900">
                      {soldOut ? 'Sold Out' : `${event.seatsAvailable} seats left`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Booking Panel */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <span className="text-sm font-medium text-slate-600">Ticket Price</span>
              <span className="text-2xl font-bold text-navy-900">
                {formatCurrency(event.ticketPrice)}
              </span>
            </div>

            {confirmedBooking && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Booking Confirmed!</span>
                </div>
                <p className="mt-1 text-xs">
                  Reserved {confirmedBooking.tickets} ticket(s) for{' '}
                  {formatCurrency(confirmedBooking.totalPrice)}.
                </p>
                <Link
                  to="/my-bookings"
                  className="mt-2 inline-block text-xs font-semibold text-emerald-700 underline"
                >
                  View in My Bookings
                </Link>
              </div>
            )}

            {bookingError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            <div className="mt-5">
              <label className="block text-sm font-medium text-navy-800">Number of Tickets</label>
              <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-300 px-3 py-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={tickets <= 1 || soldOut || past}
                  onClick={() => setTickets((t) => Math.max(1, t - 1))}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span data-testid="ticket-quantity" className="text-base font-bold text-navy-900">
                  {tickets}
                </span>
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={tickets >= event.seatsAvailable || soldOut || past}
                  onClick={() => setTickets((t) => Math.min(event.seatsAvailable, t + 1))}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm font-medium text-slate-600">Total</span>
              <span data-testid="total-price" className="text-xl font-bold text-brand-600">
                {formatCurrency(totalPrice)}
              </span>
            </div>

            <button
              type="button"
              disabled={bookingDisabled}
              onClick={handleBook}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Ticket className="h-4 w-4" />
              )}
              <span>
                {soldOut
                  ? 'Sold Out'
                  : past
                    ? 'Event Started'
                    : submitting
                      ? 'Confirming...'
                      : 'Confirm Booking'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
