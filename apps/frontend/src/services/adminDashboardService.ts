import { api } from './api';

export interface AdminDashboardMetrics {
  totalEvents: number;
  upcomingEvents: number;
  availableSeats: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
}

export const adminDashboardService = {
  async getMetrics(): Promise<AdminDashboardMetrics> {
    const response = await api.get('/admin/dashboard');
    return response.data.data.metrics;
  },
};
