export type AnalyticsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface AnalyticsQuery {
  period?: string;
  range?: string;
  groupBy?: string;
  startDate?: string;
  endDate?: string;
}

export interface InventoryOverview {
  inStock: number;
  lowStock: number;
  outOfStock: number;
}
