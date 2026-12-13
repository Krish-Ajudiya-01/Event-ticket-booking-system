import { adminDashboardRepository } from '../repositories/adminDashboardRepository.js';

export const adminDashboardService = {
  getMetrics() {
    return adminDashboardRepository.getMetrics();
  },
};
