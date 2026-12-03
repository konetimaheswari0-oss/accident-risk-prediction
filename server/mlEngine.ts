import fs from 'fs';
import path from 'path';

export interface PredictionInput {
  location_name: string;
  latitude: number;
  longitude: number;
  weather_condition: 'Clear' | 'Rainy' | 'Foggy' | 'Cloudy';
  road_condition: 'Dry' | 'Wet' | 'Damaged';
  traffic_density: 'Low' | 'Medium' | 'High';
  time_of_day: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  road_type: 'Highway' | 'Urban Road' | 'Rural Road';
  visibility_km: number;
  day_of_week: string;
  speed_limit: number;
}

interface TreeNode {
  leaf: boolean;
  pred?: number;
  probs?: number[];
  feature?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

interface RfModelBundle {
  model_type: string;
  n_estimators: number;
  max_depth: number;
  classes: ('Low Risk' | 'Medium Risk' | 'High Risk')[];
  feature_names: string[];
  encodings: {
    weather: Record<string, number>;
    road: Record<string, number>;
    traffic: Record<string, number>;
    time_of_day: Record<string, number>;
    road_type: Record<string, number>;
    day_of_week: Record<string, number>;
  };
  feature_importances: Record<string, number>;
  trees: TreeNode[];
}

export interface ContributingFactor {
  factor: string;
  impact: 'High' | 'Moderate' | 'Low';
  detail: string;
}

export interface PredictionResult {
  location_name: string;
  latitude: number;
  longitude: number;
  historical_frequency: number;
  risk_category: 'Low Risk' | 'Medium Risk' | 'High Risk';
  risk_score: number;
  class_probabilities: {
    low: number;
    medium: number;
    high: number;
  };
  contributing_factors: ContributingFactor[];
  safety_recommendations: string[];
  model_metadata: {
    model_type: string;
    n_estimators: number;
    score_disclaimer: string;
    dataset_notice: string;
  };
}

let cachedModel: RfModelBundle | null = null;
let cachedMetrics: Record<string, unknown> | null = null;

function loadModelBundle(): RfModelBundle {
  if (cachedModel) return cachedModel;
  const modelPath = path.resolve(
    process.cwd(),
    'road-accident-prediction/ml/models/rf_model.json'
  );
  const raw = fs.readFileSync(modelPath, 'utf-8');
  cachedModel = JSON.parse(raw) as RfModelBundle;
  return cachedModel;
}

export function getModelMetrics(): Record<string, unknown> {
  if (cachedMetrics) return cachedMetrics;
  const metricsPath = path.resolve(
    process.cwd(),
    'road-accident-prediction/ml/models/metrics.json'
  );
  const raw = fs.readFileSync(metricsPath, 'utf-8');
  cachedMetrics = JSON.parse(raw) as Record<string, unknown>;
  return cachedMetrics;
}

function traverseTree(node: TreeNode, features: number[]): number[] {
  let curr = node;
  while (!curr.leaf) {
    const featIdx = curr.feature ?? 0;
    const thresh = curr.threshold ?? 0;
    curr = features[featIdx] <= thresh ? curr.left! : curr.right!;
  }
  return curr.probs ?? [0.33, 0.34, 0.33];
}

export function predictAccidentRisk(
  input: PredictionInput,
  historicalFrequency: number
): PredictionResult {
  const model = loadModelBundle();
  const enc = model.encodings;

  const featureVector: number[] = [
    input.latitude,
    input.longitude,
    historicalFrequency,
    enc.weather[input.weather_condition] ?? 0,
    enc.road[input.road_condition] ?? 0,
    enc.traffic[input.traffic_density] ?? 1,
    enc.time_of_day[input.time_of_day] ?? 0,
    enc.road_type[input.road_type] ?? 0,
    input.visibility_km,
    enc.day_of_week[input.day_of_week] ?? 0,
    input.speed_limit,
  ];

  const sumProbs = [0, 0, 0];
  for (const tree of model.trees) {
    const p = traverseTree(tree, featureVector);
    sumProbs[0] += p[0];
    sumProbs[1] += p[1];
    sumProbs[2] += p[2];
  }

  const n = model.trees.length || 1;
  const pLow = sumProbs[0] / n;
  const pMed = sumProbs[1] / n;
  const pHigh = sumProbs[2] / n;

  // Relative risk index on 0..100 scale (not a real-world probability)
  const rawScore = pLow * 18 + pMed * 52 + pHigh * 90;
  const riskScore = Math.max(4, Math.min(98, Math.round(rawScore)));

  let riskCategory: 'Low Risk' | 'Medium Risk' | 'High Risk' = 'Medium Risk';
  if (pHigh >= pMed && pHigh >= pLow && riskScore >= 62) {
    riskCategory = 'High Risk';
  } else if (pLow >= pMed && pLow >= pHigh && riskScore < 38) {
    riskCategory = 'Low Risk';
  } else if (riskScore >= 66) {
    riskCategory = 'High Risk';
  } else if (riskScore < 36) {
    riskCategory = 'Low Risk';
  }

  const contributingFactors: ContributingFactor[] = [];

  if (input.visibility_km < 3) {
    contributingFactors.push({
      factor: 'Low Visibility',
      impact: 'High',
      detail: `Visibility at ${input.visibility_km} km severely limits reaction time.`,
    });
  } else if (input.visibility_km < 6) {
    contributingFactors.push({
      factor: 'Reduced Visibility',
      impact: 'Moderate',
      detail: `Visibility of ${input.visibility_km} km requires attentive following distance.`,
    });
  }

  if (input.weather_condition === 'Foggy' || input.weather_condition === 'Rainy') {
    contributingFactors.push({
      factor: `${input.weather_condition} Weather`,
      impact: 'High',
      detail: `${input.weather_condition} conditions increase stopping distance and glare hazards.`,
    });
  } else if (input.weather_condition === 'Cloudy') {
    contributingFactors.push({
      factor: 'Overcast Weather',
      impact: 'Low',
      detail: 'Cloudy ambient light reduces contrast on unlit road shoulders.',
    });
  }

  if (input.road_condition === 'Damaged' || input.road_condition === 'Wet') {
    contributingFactors.push({
      factor: `${input.road_condition} Road Surface`,
      impact: input.road_condition === 'Damaged' ? 'High' : 'Moderate',
      detail:
        input.road_condition === 'Damaged'
          ? 'Surface irregularities increase sudden swerve and tire-grip risks.'
          : 'Wet pavement reduces tire friction and increases hydroplaning risk.',
    });
  }

  if (input.traffic_density === 'High') {
    contributingFactors.push({
      factor: 'High Traffic Density',
      impact: 'High',
      detail: 'Dense vehicle flow leaves minimal margin for emergency braking.',
    });
  } else if (input.traffic_density === 'Medium') {
    contributingFactors.push({
      factor: 'Moderate Traffic Volume',
      impact: 'Moderate',
      detail: 'Mixed speed profiles require steady lane discipline.',
    });
  }

  if (historicalFrequency >= 12) {
    contributingFactors.push({
      factor: 'High Historical Incident Density',
      impact: 'High',
      detail: `${historicalFrequency} historical synthetic incidents recorded within 1.5 km.`,
    });
  } else if (historicalFrequency >= 5) {
    contributingFactors.push({
      factor: 'Moderate Historical Incident Density',
      impact: 'Moderate',
      detail: `${historicalFrequency} historical synthetic incidents recorded within 1.5 km.`,
    });
  }

  if (input.time_of_day === 'Night' || input.time_of_day === 'Evening') {
    contributingFactors.push({
      factor: `${input.time_of_day} Driving Window`,
      impact: input.time_of_day === 'Night' ? 'High' : 'Moderate',
      detail: `${input.time_of_day} hours correlate with fatigue and reduced peripheral detection.`,
    });
  }

  if (input.speed_limit >= 75) {
    contributingFactors.push({
      factor: 'High Posted Speed Limit',
      impact: 'Moderate',
      detail: `Speed limit of ${input.speed_limit} km/h amplifies collision kinetic energy.`,
    });
  }

  if (contributingFactors.length === 0) {
    contributingFactors.push({
      factor: 'Favorable Baseline Conditions',
      impact: 'Low',
      detail: 'Clear visibility, dry pavement, and low historical incident concentration.',
    });
  }

  const safetyRecommendations: string[] = [];
  if (riskCategory === 'High Risk') {
    safetyRecommendations.push(
      'Reduce driving speed below the posted limit and avoid sudden lane changes.'
    );
    safetyRecommendations.push(
      'Double the standard following distance (4+ seconds) to allow safe braking.'
    );
  } else if (riskCategory === 'Medium Risk') {
    safetyRecommendations.push(
      'Maintain a steady moderate speed and keep at least a 3-second following gap.'
    );
  } else {
    safetyRecommendations.push(
      'Maintain standard defensive driving practices and adhere to posted speed limits.'
    );
  }

  if (input.weather_condition === 'Foggy' || input.visibility_km < 4) {
    safetyRecommendations.push(
      'Use low-beam headlights or fog lamps and exercise additional caution during poor visibility.'
    );
  }
  if (input.road_condition === 'Wet' || input.weather_condition === 'Rainy') {
    safetyRecommendations.push(
      'Avoid sudden braking or sharp steering inputs on wet surfaces to prevent skidding.'
    );
  }
  if (input.road_condition === 'Damaged') {
    safetyRecommendations.push(
      'Watch ahead for potholes or uneven pavement and reduce speed before damaged segments.'
    );
  }
  if (input.time_of_day === 'Night') {
    safetyRecommendations.push(
      'Use appropriate headlights, stay alert for pedestrians, and watch for driver fatigue.'
    );
  }
  if (historicalFrequency >= 10) {
    safetyRecommendations.push(
      'Corridor exhibits elevated historical incident density — monitor merging traffic closely.'
    );
  }

  return {
    location_name: input.location_name,
    latitude: input.latitude,
    longitude: input.longitude,
    historical_frequency: historicalFrequency,
    risk_category: riskCategory,
    risk_score: riskScore,
    class_probabilities: {
      low: Number(pLow.toFixed(3)),
      medium: Number(pMed.toFixed(3)),
      high: Number(pHigh.toFixed(3)),
    },
    contributing_factors: contributingFactors.slice(0, 5),
    safety_recommendations: Array.from(new Set(safetyRecommendations)).slice(0, 5),
    model_metadata: {
      model_type: `${model.model_type} (${model.n_estimators} trees)`,
      n_estimators: model.n_estimators,
      score_disclaimer:
        'Relative risk index (0–100) estimated from synthetic educational observations. Not a certified real-world accident probability.',
      dataset_notice: 'Trained on synthetic educational location-time data.',
    },
  };
}
