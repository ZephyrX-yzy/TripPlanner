export interface Accommodation {
  area: string;
  reason: string;
  avgPrice: string;
  hotelSuggestions: string[];
}

export interface TimelineItem {
  time: string;
  activity: string;
  description: string;
  type: 'sight' | 'food' | 'transport' | 'hotel' | 'other';
  cost: string;
}

export interface FoodRecommendation {
  name: string;
  type: string;
  reason: string;
  avgCost: string;
}

export interface DailyItinerary {
  day: number;
  title: string;
  theme: string;
  timeline: TimelineItem[];
  foodRecommendations: FoodRecommendation[];
  transportTips: string;
  backupPlan: string;
}

export interface TransportOption {
  mode: string;
  advise: string;
}

export interface TransportOverview {
  options: TransportOption[];
  cards: string[];
}

export interface BudgetCategory {
  category: string;
  amount: number;
  percentage: number;
  color: string;
}

export interface ItineraryResponse {
  destName: string;
  overview: string;
  daysCount: number;
  totalBudget: string;
  accommodation: Accommodation;
  highlights: string[];
  dailyItinerary: DailyItinerary[];
  transportOverview: TransportOverview;
  budgetBreakdown: BudgetCategory[];
  packingChecklist: string[];
  importantTips: string[];
}

export interface SearchParams {
  destination: string;
  days: number;
  budgetLevel: 'economic' | 'moderate' | 'luxury';
  companions: string;
  season: string;
  interests: string[];
}
