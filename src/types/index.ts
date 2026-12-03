export type RiskCategory = 'Low Risk' | 'Medium Risk' | 'High Risk';

export type WeatherCondition = 'Clear' | 'Rainy' | 'Foggy' | 'Cloudy';
export type RoadCondition = 'Dry' | 'Wet' | 'Damaged';
export type TrafficDensity = 'Low' | 'Medium' | 'High';
export type TimeOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type RoadType = 'Highway' | 'Urban Road' | 'Rural Road';

export interface ContributingFactor {
  factor: string;
  impact: 'High' | 'Moderate' | 'Low';
  detail: string;
}

export interface PredictionRecord {
  id: number;
  location_name: string;
  latitude: number;
  longitude: number;
  weather_condition: WeatherCondition;
  road_condition: RoadCondition;
  traffic_density: TrafficDensity;
  time_of_day: TimeOfDay;
  road_type: RoadType;
  visibility_km: number;
  day_of_week: string;
  speed_limit: number;
  historical_frequency: number;
  risk_category: RiskCategory;
  risk_score: number;
  contributing_factors: ContributingFactor[];
  safety_recommendations: string[];
  model_metadata?: {
    model_type?: string;
    n_estimators?: number;
    score_disclaimer?: string;
    dataset_notice?: string;
  };
  created_at: string;
}

export interface AccidentProperties {
  id: number;
  location_name: string;
  zone_group: string;
  accident_date: string;
  weather_condition: WeatherCondition;
  road_condition: RoadCondition;
  traffic_density: TrafficDensity;
  time_of_day: TimeOfDay;
  road_type: RoadType;
  visibility_km: number;
  speed_limit: number;
  severity: string;
  historical_count: number;
  risk_label: RiskCategory;
}

export interface AccidentGeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: AccidentProperties;
}

export interface AccidentGeoJsonCollection {
  type: 'FeatureCollection';
  metadata: {
    source_type: string;
    total_features: number;
  };
  features: AccidentGeoJsonFeature[];
}

export interface HotspotCluster {
  cluster_id: number;
  zone_name: string;
  centroid_lat: number;
  centroid_lon: number;
  accident_count: number;
  radius_km: number;
  density_per_sq_km: number;
  dominant_weather: string;
  dominant_time: string;
  severe_count: number;
  risk_level: RiskCategory;
}

export interface HotspotResponse {
  type: 'FeatureCollection';
  metadata: {
    source_type: string;
    disclaimer: string;
    total_hotspots: number;
  };
  hotspots: HotspotCluster[];
  parameters: {
    eps_km: number;
    min_samples: number;
  };
}

export interface DashboardResponse {
  kpis: {
    total_accidents: number;
    total_predictions: number;
    low_risk_predictions: number;
    medium_risk_predictions: number;
    high_risk_predictions: number;
    identified_hotspots: number;
  };
  charts: {
    accident_distribution: { label: string; count: number }[];
    weather_analysis: { label: string; count: number }[];
    time_analysis: { label: string; count: number }[];
    road_type_analysis: { label: string; count: number }[];
  };
  recent_predictions: PredictionRecord[];
  model_metrics: {
    dataset_notice: string;
    validation_strategy: string;
    total_observations: number;
    accuracy: number;
    macro_precision: number;
    macro_recall: number;
    macro_f1: number;
    confusion_matrix: number[][];
    labels: string[];
    feature_importances: Record<string, number>;
  };
}

export interface WeatherApiResponse {
  configured: boolean;
  mode: 'live' | 'manual';
  message?: string;
  error?: string;
  location_label?: string | null;
  temperature_c?: number | null;
  raw_condition?: string;
  weather_condition?: WeatherCondition;
  visibility_km?: number;
}

export type AppPage =
  | 'home'
  | 'dashboard'
  | 'predict'
  | 'map'
  | 'hotspots'
  | 'result'
  | 'history'
  | 'about';

export interface SelectedLocationTransfer {
  latitude: number;
  longitude: number;
  location_name?: string;
}
