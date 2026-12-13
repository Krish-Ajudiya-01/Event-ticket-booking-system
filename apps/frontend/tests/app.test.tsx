import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { authService } from '../src/services/authService';
import { bookingService } from '../src/services/bookingService';
import { eventService } from '../src/services/eventService';
import type { BookingItem, EventItem, PaginationMeta } from '../src/types';

const { mockGetDashboardMetrics } = vi.hoisted(() => ({
  mockGetDashboardMetrics: vi.fn(),
}));

vi.mock('../src/services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}));

vi.mock('../src/services/eventService', () => ({
  eventService: {
    search: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}));

vi.mock('../src/services/adminDashboardService', () => ({
  adminDashboardService: {
    getMetrics: mockGetDashboardMetrics,
  },
}));

vi.mock('../src/services/bookingService', () => ({
  bookingService: {
    bookTickets: vi.fn(),
    getMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
  },
}));

const futureIso = (days = 10) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
};

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONF-101',
  name: 'React & TypeScript Summit',
  description: 'Annual frontend engineering conference.',
  venue: 'Moscone West',
  category: 'Conference',
  imageUrl: null,
  startsAt: futureIso(10),
  ticketPrice: '100.00',
  seatsAvailable: 15,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const soldOutEvent: EventItem = {
  ...sampleEvent,
  id: 'evt-2',
  eventCode: 'CONC-SOLD',
  name: 'Sold Out Concert',
  category: 'Concert',
  seatsAvailable: 0,
};

function renderWithRouter(initialRoute = '/login') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('EventHub Frontend Application', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('validates and submits the Login form', async () => {
    const user = userEvent.setup();
    vi.mocked(authService.login).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' },
      token: 'jwt-token',
    });
    vi.mocked(eventService.search).mockResolvedValue({
      events: [sampleEvent],
      meta: { total: 1, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'alice@test.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        email: 'alice@test.com',
        password: 'Password123!',
      });
    });
    expect(await screen.findByText('React & TypeScript Summit')).toBeInTheDocument();
  });

  it('validates password confirmation and submits the Registration form', async () => {
    const user = userEvent.setup();
    vi.mocked(authService.register).mockResolvedValueOnce({
      user: { id: 'u2', name: 'Bob', email: 'bob@test.com', role: 'USER' },
      token: 'jwt-token-2',
    });
    vi.mocked(eventService.search).mockResolvedValue({
      events: [],
      meta: { total: 0, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Bob');
    await user.type(screen.getByLabelText(/email address/i), 'bob@test.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        name: 'Bob',
        email: 'bob@test.com',
        password: 'Password123!',
      });
    });
  });

  it('displays events, supports search/category filters, and disables sold-out events', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.search).mockResolvedValue({
      events: [sampleEvent, soldOutEvent],
      meta: { total: 2, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/');

    expect(await screen.findByText('React & TypeScript Summit')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Concert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Concert' }));
    await waitFor(() => {
      expect(eventService.search).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'Concert' }),
        expect.any(AbortSignal),
      );
    });
  });

  it('debounces event-name search input', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.search).mockResolvedValue({
      events: [],
      meta: { total: 0, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/');
    await waitFor(() => expect(eventService.search).toHaveBeenCalledTimes(1));
    await user.type(screen.getByLabelText(/search events by name/i), 'Rock');

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(eventService.search).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(eventService.search).toHaveBeenCalledTimes(2), { timeout: 1000 });
    expect(eventService.search).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Rock' }),
      expect.any(AbortSignal),
    );
  });

  it('combines selected filters in the search request', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.search).mockResolvedValue({
      events: [],
      meta: { total: 0, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/');
    await waitFor(() => expect(eventService.search).toHaveBeenCalledTimes(1));
    await user.type(screen.getByLabelText(/filter by venue/i), 'Madison');
    await user.type(screen.getByLabelText(/minimum price/i), '20');
    await user.type(screen.getByLabelText(/maximum price/i), '80');
    await user.click(screen.getByRole('button', { name: 'Concert' }));

    await waitFor(() => {
      expect(eventService.search).toHaveBeenLastCalledWith(
        expect.objectContaining({
          venue: 'Madison',
          category: 'Concert',
          minPrice: 20,
          maxPrice: 80,
        }),
        expect.any(AbortSignal),
      );
    });
  });

  it('shows loading and empty states while event search resolves', async () => {
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    let resolveSearch!: (result: { events: EventItem[]; meta: PaginationMeta }) => void;
    vi.mocked(eventService.search).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSearch = resolve;
      }),
    );

    renderWithRouter('/');
    expect(screen.getByText('Loading events...')).toBeInTheDocument();
    await act(async () => {
      resolveSearch({
        events: [],
        meta: { total: 0, page: 1, limit: 9, totalPages: 1 },
      });
    });

    expect(await screen.findByText('No events match your filters')).toBeInTheDocument();
  });

  it('shows event search errors accessibly', async () => {
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.search).mockRejectedValueOnce(new Error('Search service unavailable'));

    renderWithRouter('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Search service unavailable');
  });

  it('prevents an older event search response from replacing newer results', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );

    let resolveOld!: (value: {
      events: EventItem[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }) => void;
    let resolveNew!: (value: {
      events: EventItem[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }) => void;
    const oldResponse = new Promise<{ events: EventItem[]; meta: PaginationMeta }>((resolve) => {
      resolveOld = resolve;
    });
    const newResponse = new Promise<{ events: EventItem[]; meta: PaginationMeta }>((resolve) => {
      resolveNew = resolve;
    });
    vi.mocked(eventService.search)
      .mockReturnValueOnce(oldResponse)
      .mockReturnValueOnce(newResponse);

    renderWithRouter('/');
    await waitFor(() => expect(eventService.search).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole('button', { name: 'Concert' }));
    await waitFor(() => expect(eventService.search).toHaveBeenCalledTimes(2));

    resolveNew({
      events: [soldOutEvent],
      meta: { total: 1, page: 1, limit: 9, totalPages: 1 },
    });
    expect(await screen.findByText('Sold Out Concert')).toBeInTheDocument();

    resolveOld({
      events: [sampleEvent],
      meta: { total: 1, page: 1, limit: 9, totalPages: 1 },
    });
    await waitFor(() => {
      expect(screen.queryByText('React & TypeScript Summit')).not.toBeInTheDocument();
      expect(screen.getByText('Sold Out Concert')).toBeInTheDocument();
    });
  });

  it('shows the backend dashboard aggregates instead of deriving metrics from the event page', async () => {
    localStorage.setItem('eventhub_token', 'admin-jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@test.com', role: 'ADMIN' }),
    );
    vi.mocked(eventService.search).mockResolvedValue({
      events: Array.from({ length: 100 }, (_, index) => ({
        ...sampleEvent,
        id: `page-event-${index}`,
      })),
      meta: { total: 150, page: 1, limit: 100, totalPages: 2 },
    });
    mockGetDashboardMetrics.mockResolvedValue({
      totalEvents: 150,
      upcomingEvents: 132,
      availableSeats: 54321,
      totalBookings: 215,
      confirmedBookings: 180,
      cancelledBookings: 35,
    });

    renderWithRouter('/admin');

    expect(await screen.findByText('150')).toBeInTheDocument();
    expect(screen.getByText('132')).toBeInTheDocument();
    expect(screen.getByText('54,321')).toBeInTheDocument();
    expect(screen.getByText('215')).toBeInTheDocument();
    expect(screen.getByText('180')).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();
    expect(mockGetDashboardMetrics).toHaveBeenCalledTimes(1);
  });

  it('updates ticket quantity, calculates total price, and confirms booking', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.getById).mockResolvedValueOnce(sampleEvent);
    vi.mocked(bookingService.bookTickets).mockResolvedValueOnce({
      id: 'bk-1',
      userId: 'u1',
      eventId: sampleEvent.id,
      tickets: 2,
      ticketPriceAtBooking: '100.00',
      totalPrice: '200.00',
      bookedAt: new Date().toISOString(),
      status: 'CONFIRMED',
      event: sampleEvent,
    });

    renderWithRouter('/events/evt-1');

    expect(await screen.findByText('React & TypeScript Summit')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByTestId('ticket-quantity')).toHaveTextContent('2');
    expect(screen.getByTestId('total-price')).toHaveTextContent('$200.00');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed!/i)).toBeInTheDocument();
    expect(bookingService.bookTickets).toHaveBeenCalledWith('evt-1', 2);
  });

  it('displays My Bookings and allows cancelling a confirmed booking', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );

    const confirmedBooking: BookingItem = {
      id: 'bk-1',
      userId: 'u1',
      eventId: 'evt-1',
      tickets: 2,
      ticketPriceAtBooking: '100.00',
      totalPrice: '200.00',
      bookedAt: new Date().toISOString(),
      status: 'CONFIRMED',
      event: sampleEvent,
    };

    vi.mocked(bookingService.getMyBookings).mockResolvedValueOnce([confirmedBooking]);
    vi.mocked(bookingService.cancelBooking).mockResolvedValueOnce({
      ...confirmedBooking,
      status: 'CANCELLED',
    });

    renderWithRouter('/my-bookings');

    expect(await screen.findByText('React & TypeScript Summit')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(await screen.findByText(/cancel this booking\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith('bk-1');
    });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
  });

  it('protects /admin route from non-ADMIN users', async () => {
    localStorage.setItem('eventhub_token', 'jwt');
    localStorage.setItem(
      'eventhub_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.mocked(eventService.search).mockResolvedValue({
      events: [],
      meta: { total: 0, page: 1, limit: 9, totalPages: 1 },
    });

    renderWithRouter('/admin');

    expect(await screen.findByText(/discover & book unforgettable events/i)).toBeInTheDocument();
    expect(screen.queryByText(/admin console/i)).not.toBeInTheDocument();
  });
});
