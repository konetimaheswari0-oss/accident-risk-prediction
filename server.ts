import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  clearPredictionHistory,
  countNearbyAccidents,
  deletePredictionById,
  getDashboardStats,
  getDb,
  getFilteredAccidents,
  getPredictionById,
  getPredictionHistory,
  getStoredHotspots,
  recomputeAndStoreHotspots,
  savePredictionRecord,
} from './server/db';
import { hotspotsToGeoJson } from './server/hotspotEngine';
import {
  getModelMetrics,
  predictAccidentRisk,
  PredictionInput,
} from './server/mlEngine';

dotenv.config();

const VALID_WEATHERS = new Set(['Clear', 'Rainy', 'Foggy', 'Cloudy']);
const VALID_ROADS = new Set(['Dry', 'Wet', 'Damaged']);
const VALID_TRAFFIC = new Set(['Low', 'Medium', 'High']);
const VALID_TIMES = new Set(['Morning', 'Afternoon', 'Evening', 'Night']);
const VALID_ROAD_TYPES = new Set(['Highway', 'Urban Road', 'Rural Road']);
const VALID_DAYS = new Set([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]);

async function startServer() {
  await getDb();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. POST /api/predict
  app.post('/api/predict', async (req, res) => {
    try {
      const body = req.body ?? {};
      const location_name =
        typeof body.location_name === 'string' && body.location_name.trim().length > 0
          ? body.location_name.trim().slice(0, 120)
          : 'Selected Road Segment';

      const latitude = Number(body.latitude);
      const longitude = Number(body.longitude);
      const visibility_km = Number(body.visibility_km);
      const speed_limit = Number(body.speed_limit);

      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        return res.status(400).json({ error: 'Latitude must be between -90 and 90.' });
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        return res.status(400).json({ error: 'Longitude must be between -180 and 180.' });
      }
      if (!Number.isFinite(visibility_km) || visibility_km <= 0 || visibility_km > 30) {
        return res.status(400).json({ error: 'Visibility must be between 0.1 and 30 km.' });
      }
      if (!Number.isFinite(speed_limit) || speed_limit < 10 || speed_limit > 160) {
        return res.status(400).json({ error: 'Speed limit must be between 10 and 160 km/h.' });
      }
      if (!VALID_WEATHERS.has(body.weather_condition)) {
        return res.status(400).json({ error: 'Invalid weather condition.' });
      }
      if (!VALID_ROADS.has(body.road_condition)) {
        return res.status(400).json({ error: 'Invalid road condition.' });
      }
      if (!VALID_TRAFFIC.has(body.traffic_density)) {
        return res.status(400).json({ error: 'Invalid traffic density.' });
      }
      if (!VALID_TIMES.has(body.time_of_day)) {
        return res.status(400).json({ error: 'Invalid time of day.' });
      }
      if (!VALID_ROAD_TYPES.has(body.road_type)) {
        return res.status(400).json({ error: 'Invalid road type.' });
      }
      if (!VALID_DAYS.has(body.day_of_week)) {
        return res.status(400).json({ error: 'Invalid day of week.' });
      }

      const input: PredictionInput = {
        location_name,
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        weather_condition: body.weather_condition,
        road_condition: body.road_condition,
        traffic_density: body.traffic_density,
        time_of_day: body.time_of_day,
        road_type: body.road_type,
        visibility_km: Number(visibility_km.toFixed(1)),
        day_of_week: body.day_of_week,
        speed_limit: Math.round(speed_limit),
      };

      const historicalFrequency = await countNearbyAccidents(
        input.latitude,
        input.longitude,
        1.5
      );
      const result = predictAccidentRisk(input, historicalFrequency);

      const savedId = await savePredictionRecord({
        ...input,
        historical_frequency: result.historical_frequency,
        risk_category: result.risk_category,
        risk_score: result.risk_score,
        contributing_factors: result.contributing_factors,
        safety_recommendations: result.safety_recommendations,
        model_metadata: result.model_metadata,
      });

      const savedRecord = await getPredictionById(savedId);
      return res.status(201).json({
        id: savedId,
        prediction: savedRecord ?? { id: savedId, ...input, ...result },
        class_probabilities: result.class_probabilities,
      });
    } catch (err) {
      console.error('Prediction error:', err);
      return res.status(500).json({ error: 'Failed to generate prediction.' });
    }
  });

  // 2. GET /api/accidents (GeoJSON)
  app.get('/api/accidents', async (req, res) => {
    try {
      const risk = typeof req.query.risk === 'string' ? req.query.risk : undefined;
      const weather = typeof req.query.weather === 'string' ? req.query.weather : undefined;
      const startDate =
        typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

      const rows = await getFilteredAccidents({ risk, weather, startDate, endDate });
      return res.json({
        type: 'FeatureCollection',
        metadata: {
          source_type: 'synthetic_historical_records',
          total_features: rows.length,
        },
        features: rows.map((r) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [r.longitude, r.latitude],
          },
          properties: {
            id: r.id,
            location_name: r.location_name,
            zone_group: r.zone_group,
            accident_date: r.accident_date,
            weather_condition: r.weather_condition,
            road_condition: r.road_condition,
            traffic_density: r.traffic_density,
            time_of_day: r.time_of_day,
            road_type: r.road_type,
            visibility_km: r.visibility_km,
            speed_limit: r.speed_limit,
            severity: r.severity,
            historical_count: r.historical_count,
            risk_label: r.risk_label,
          },
        })),
      });
    } catch (err) {
      console.error('Accidents fetch error:', err);
      return res.status(500).json({ error: 'Failed to load accident records.' });
    }
  });

  // 3. GET /api/hotspots (GeoJSON + cluster list)
  app.get('/api/hotspots', async (req, res) => {
    try {
      const epsParam = Number(req.query.eps);
      const minPtsParam = Number(req.query.minPts);
      const hasCustomParams =
        Number.isFinite(epsParam) &&
        epsParam >= 0.2 &&
        epsParam <= 5.0 &&
        Number.isFinite(minPtsParam) &&
        minPtsParam >= 2 &&
        minPtsParam <= 20;

      const hotspots = hasCustomParams
        ? await recomputeAndStoreHotspots(undefined, epsParam, Math.round(minPtsParam))
        : await getStoredHotspots();

      return res.json({
        ...hotspotsToGeoJson(hotspots),
        hotspots,
        parameters: {
          eps_km: hasCustomParams ? epsParam : 0.85,
          min_samples: hasCustomParams ? Math.round(minPtsParam) : 4,
        },
      });
    } catch (err) {
      console.error('Hotspots fetch error:', err);
      return res.status(500).json({ error: 'Failed to load hotspot clusters.' });
    }
  });

  // 4. GET /api/dashboard
  app.get('/api/dashboard', async (_req, res) => {
    try {
      const stats = await getDashboardStats();
      const metrics = getModelMetrics();
      return res.json({
        ...stats,
        model_metrics: metrics,
      });
    } catch (err) {
      console.error('Dashboard error:', err);
      return res.status(500).json({ error: 'Failed to load dashboard metrics.' });
    }
  });

  // 5. GET /api/history
  app.get('/api/history', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const risk = typeof req.query.risk === 'string' ? req.query.risk : undefined;
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      const records = await getPredictionHistory({ q, risk, date });
      return res.json({ records, total: records.length });
    } catch (err) {
      console.error('History list error:', err);
      return res.status(500).json({ error: 'Failed to load prediction history.' });
    }
  });

  // 6. GET /api/history/:id
  app.get('/api/history/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid prediction ID.' });
      }
      const record = await getPredictionById(id);
      if (!record) {
        return res.status(404).json({ error: 'Prediction record not found.' });
      }
      return res.json({ record });
    } catch (err) {
      console.error('History detail error:', err);
      return res.status(500).json({ error: 'Failed to retrieve prediction record.' });
    }
  });

  // 7. DELETE /api/history/:id
  app.delete('/api/history/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid prediction ID.' });
      }
      const deleted = await deletePredictionById(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Prediction record not found.' });
      }
      return res.json({ deleted: true, id });
    } catch (err) {
      console.error('History delete error:', err);
      return res.status(500).json({ error: 'Failed to delete prediction record.' });
    }
  });

  // 8. DELETE /api/history
  app.delete('/api/history', async (_req, res) => {
    try {
      await clearPredictionHistory();
      return res.json({ cleared: true });
    } catch (err) {
      console.error('History clear error:', err);
      return res.status(500).json({ error: 'Failed to clear prediction history.' });
    }
  });

  // 9. GET /api/weather (Optional live weather integration via env key)
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }

    const apiKey = process.env.OPENWEATHER_API_KEY?.trim();
    if (!apiKey) {
      return res.json({
        configured: false,
        mode: 'manual',
        message:
          'No external weather API key configured (OPENWEATHER_API_KEY). Manual weather selection remains active.',
      });
    }

    try {
      // Fixed allowlisted OpenWeatherMap HTTPS endpoint with validated numeric coordinates
      const url = new URL('https://api.openweathermap.org/data/2.5/weather');
      url.searchParams.set('lat', lat.toFixed(4));
      url.searchParams.set('lon', lon.toFixed(4));
      url.searchParams.set('units', 'metric');
      url.searchParams.set('appid', apiKey);

      const response = await fetch(url.toString(), { signal: AbortSignal.timeout(5000) });
      if (!response.ok) {
        return res.status(502).json({
          configured: true,
          mode: 'manual',
          error: 'Weather service responded with an error. Please use manual selection.',
        });
      }

      const data = (await response.json()) as {
        weather?: { main?: string; description?: string }[];
        main?: { temp?: number };
        visibility?: number;
        name?: string;
      };

      const rawMain = (data.weather?.[0]?.main ?? 'Clear').toLowerCase();
      let mappedWeather: 'Clear' | 'Rainy' | 'Foggy' | 'Cloudy' = 'Clear';
      if (rawMain.includes('rain') || rawMain.includes('drizzle') || rawMain.includes('thunder')) {
        mappedWeather = 'Rainy';
      } else if (rawMain.includes('fog') || rawMain.includes('mist') || rawMain.includes('haze')) {
        mappedWeather = 'Foggy';
      } else if (rawMain.includes('cloud')) {
        mappedWeather = 'Cloudy';
      }

      const visibilityKm =
        typeof data.visibility === 'number'
          ? Number(Math.max(0.2, Math.min(15, data.visibility / 1000)).toFixed(1))
          : 10.0;

      return res.json({
        configured: true,
        mode: 'live',
        location_label: data.name || null,
        temperature_c: typeof data.main?.temp === 'number' ? Math.round(data.main.temp) : null,
        raw_condition: data.weather?.[0]?.description ?? mappedWeather,
        weather_condition: mappedWeather,
        visibility_km: visibilityKm,
      });
    } catch {
      return res.status(502).json({
        configured: true,
        mode: 'manual',
        error: 'Unable to reach live weather provider. Manual weather entry remains active.',
      });
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoadGuard AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
