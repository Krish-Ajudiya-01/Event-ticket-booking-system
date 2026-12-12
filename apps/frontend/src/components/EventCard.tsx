import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../types';
import { formatCurrency, formatLocalDateTime, isEventPast } from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
}

const DEFAULT_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80';

export function EventCard({ event }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const past = isEventPast(event.startsAt);
  const disabled = soldOut || past;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-48 w-full overflow-hidden bg-slate-100">
        <img
          src={event.imageUrl || DEFAULT_EVENT_IMAGE}
          alt={event.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy-900 shadow-sm">
            {event.category}
          </span>
          {soldOut && (
            <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
              Sold Out
            </span>
          )}
          {!soldOut && past && (
            <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-white shadow-sm">
              Ended
            </span>
          )}
        </div>
        <span className="absolute bottom-3 right-3 rounded-lg bg-navy-900/85 px-2.5 py-1 text-xs font-semibold text-white">
          {formatCurrency(event.ticketPrice)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-1 text-xs font-medium uppercase tracking-wider text-brand-600">
          {event.eventCode}
        </div>
        <h3 className="text-lg font-bold text-navy-900 line-clamp-1">{event.name}</h3>
        {event.description && (
          <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{event.description}</p>
        )}

        <div className="mt-4 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-brand-600" />
            <span>{formatLocalDateTime(event.startsAt)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-brand-600" />
            <span className="line-clamp-1">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-brand-600" />
            <span>
              {soldOut ? 'No seats remaining' : `${event.seatsAvailable} seats available`}
            </span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100">
          {disabled ? (
            <button
              type="button"
              disabled
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400 cursor-not-allowed"
            >
              <Ticket className="h-4 w-4" />
              <span>{soldOut ? 'Sold Out' : 'Event Ended'}</span>
            </button>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 transition-colors"
            >
              <Ticket className="h-4 w-4" />
              <span>Book Now</span>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
