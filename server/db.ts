import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';
import {
  AccidentPoint,
  HotspotCluster,
  haversineKm,
  runDbscanHotspots,
} from './hotspotEngine';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'road_safety.db');

let dbInstance: Database | null = null;

function persistDatabase() {
  if (!dbInstance) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const data = dbInstance.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function queryAll<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

function queryOne<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows[0] ?? null;
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const SQL = await initSqlJs({
    locateFile: (file) =>
      path.resolve(process.cwd(), 'node_modules/sql.js/dist', file),
  });

  if (fs.existsSync(DB_FILE)) {
    const buffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(buffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accident_records (
      id INTEGER PRIMARY KEY,
      location_name TEXT NOT NULL,
      zone_group TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accident_date TEXT NOT NULL,
      weather_condition TEXT NOT NULL,
      road_condition TEXT NOT NULL,
      traffic_density TEXT NOT NULL,
      time_of_day TEXT NOT NULL,
      road_type TEXT NOT NULL,
      visibility_km REAL NOT NULL,
      day_of_week TEXT NOT NULL,
      speed_limit INTEGER NOT NULL,
      severity TEXT NOT NULL,
      historical_count INTEGER NOT NULL,
      risk_label TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_accidents_risk ON accident_records(risk_label);
    CREATE INDEX IF NOT EXISTS idx_accidents_weather ON accident_records(weather_condition);
    CREATE INDEX IF NOT EXISTS idx_accidents_date ON accident_records(accident_date);
    CREATE INDEX IF NOT EXISTS idx_accidents_coords ON accident_records(latitude, longitude);

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      weather_condition TEXT NOT NULL,
      road_condition TEXT NOT NULL,
      traffic_density TEXT NOT NULL,
      time_of_day TEXT NOT NULL,
      road_type TEXT NOT NULL,
      visibility_km REAL NOT NULL,
      day_of_week TEXT NOT NULL,
      speed_limit INTEGER NOT NULL,
      historical_frequency INTEGER NOT NULL DEFAULT 0,
      risk_category TEXT NOT NULL,
      risk_score INTEGER NOT NULL,
      contributing_factors TEXT NOT NULL,
      safety_recommendations TEXT NOT NULL,
      model_metadata TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_predictions_risk ON predictions(risk_category);
    CREATE INDEX IF NOT EXISTS idx_predictions_created ON predictions(created_at);

    CREATE TABLE IF NOT EXISTS hotspot_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cluster_id INTEGER NOT NULL,
      zone_name TEXT NOT NULL,
      centroid_lat REAL NOT NULL,
      centroid_lon REAL NOT NULL,
      accident_count INTEGER NOT NULL,
      radius_km REAL NOT NULL,
      density_per_sq_km REAL NOT NULL,
      dominant_weather TEXT NOT NULL,
      dominant_time TEXT NOT NULL,
      severe_count INTEGER NOT NULL,
      risk_level TEXT NOT NULL,
      computed_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_hotspots_cluster ON hotspot_records(cluster_id);
  `);

  // Seed historical accident records from CSV if empty
  const accCountRow = queryOne<{ cnt: number }>(
    dbInstance,
    'SELECT COUNT(*) AS cnt FROM accident_records'
  );
  if (!accCountRow || accCountRow.cnt === 0) {
    const csvPath = path.resolve(
      process.cwd(),
      'road-accident-prediction/dataset/accident_data.csv'
    );
    if (fs.existsSync(csvPath)) {
      const lines = fs
        .readFileSync(csvPath, 'utf-8')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0);
      const insertStmt = dbInstance.prepare(`
        INSERT INTO accident_records (
          id, location_name, zone_group, latitude, longitude, accident_date,
          weather_condition, road_condition, traffic_density, time_of_day,
          road_type, visibility_km, day_of_week, speed_limit, severity,
          historical_count, risk_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      dbInstance.run('BEGIN TRANSACTION');
      try {
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols.length < 17) continue;
          insertStmt.run([
            Number(cols[0]),
            cols[1],
            cols[2],
            Number(cols[3]),
            Number(cols[4]),
            cols[5],
            cols[6],
            cols[7],
            cols[8],
            cols[9],
            cols[10],
            Number(cols[11]),
            cols[12],
            Number(cols[13]),
            cols[14],
            Number(cols[15]),
            cols[16],
          ]);
        }
        dbInstance.run('COMMIT');
      } catch (err) {
        dbInstance.run('ROLLBACK');
        throw err;
      } finally {
        insertStmt.free();
      }
    }
  }

  // Compute and store DBSCAN hotspots if empty
  const hotspotCountRow = queryOne<{ cnt: number }>(
    dbInstance,
    'SELECT COUNT(*) AS cnt FROM hotspot_records'
  );
  if (!hotspotCountRow || hotspotCountRow.cnt === 0) {
    await recomputeAndStoreHotspots(dbInstance);
  }

  // Seed initial sample predictions once on initial setup
  const seededMeta = queryOne<{ value: string }>(
    dbInstance,
    "SELECT value FROM app_meta WHERE key = 'initial_predictions_seeded'"
  );
  if (!seededMeta) {
    const initialSamples = [
      {
        location_name: 'Silk Board Junction',
        latitude: 12.9177,
        longitude: 77.6238,
        weather_condition: 'Rainy',
        road_condition: 'Wet',
        traffic_density: 'High',
        time_of_day: 'Evening',
        road_type: 'Highway',
        visibility_km: 3.2,
        day_of_week: 'Friday',
        speed_limit: 60,
        historical_frequency: 24,
        risk_category: 'High Risk',
        risk_score: 84,
      },
      {
        location_name: 'Hebbal Flyover Interchange',
        latitude: 13.0358,
        longitude: 77.597,
        weather_condition: 'Foggy',
        road_condition: 'Wet',
        traffic_density: 'High',
        time_of_day: 'Night',
        road_type: 'Highway',
        visibility_km: 1.8,
        day_of_week: 'Saturday',
        speed_limit: 80,
        historical_frequency: 21,
        risk_category: 'High Risk',
        risk_score: 88,
      },
      {
        location_name: 'Marathahalli Outer Ring Rd',
        latitude: 12.9591,
        longitude: 77.7011,
        weather_condition: 'Cloudy',
        road_condition: 'Dry',
        traffic_density: 'Medium',
        time_of_day: 'Morning',
        road_type: 'Urban Road',
        visibility_km: 7.5,
        day_of_week: 'Tuesday',
        speed_limit: 50,
        historical_frequency: 16,
        risk_category: 'Medium Risk',
        risk_score: 51,
      },
      {
        location_name: 'Indiranagar 100ft Road',
        latitude: 12.9784,
        longitude: 77.6408,
        weather_condition: 'Clear',
        road_condition: 'Dry',
        traffic_density: 'Low',
        time_of_day: 'Afternoon',
        road_type: 'Urban Road',
        visibility_km: 10.5,
        day_of_week: 'Wednesday',
        speed_limit: 40,
        historical_frequency: 6,
        risk_category: 'Low Risk',
        risk_score: 21,
      },
    ];

    const predStmt = dbInstance.prepare(`
      INSERT INTO predictions (
        location_name, latitude, longitude, weather_condition, road_condition,
        traffic_density, time_of_day, road_type, visibility_km, day_of_week,
        speed_limit, historical_frequency, risk_category, risk_score,
        contributing_factors, safety_recommendations, model_metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of initialSamples) {
      predStmt.run([
        s.location_name,
        s.latitude,
        s.longitude,
        s.weather_condition,
        s.road_condition,
        s.traffic_density,
        s.time_of_day,
        s.road_type,
        s.visibility_km,
        s.day_of_week,
        s.speed_limit,
        s.historical_frequency,
        s.risk_category,
        s.risk_score,
        JSON.stringify([
          {
            factor: `${s.weather_condition} Weather & ${s.traffic_density} Traffic`,
            impact: s.risk_category === 'High Risk' ? 'High' : s.risk_category === 'Medium Risk' ? 'Moderate' : 'Low',
            detail: `${s.historical_frequency} historical synthetic incidents recorded within 1.5 km.`,
          },
        ]),
        JSON.stringify([
          'Maintain safe following distance and adhere to speed limits for current road conditions.',
        ]),
        JSON.stringify({
          model_type: 'RandomForestClassifier (25 trees)',
          score_disclaimer:
            'Relative risk index (0–100) estimated from synthetic educational observations.',
        }),
      ]);
    }
    predStmt.free();
    dbInstance.run(
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_predictions_seeded', '1')"
    );
  }

  persistDatabase();
  return dbInstance;
}

export async function recomputeAndStoreHotspots(
  dbArg?: Database,
  epsKm = 0.85,
  minPts = 4
): Promise<HotspotCluster[]> {
  const db = dbArg ?? (await getDb());
  const records = queryAll<AccidentPoint & Record<string, unknown>>(
    db,
    'SELECT * FROM accident_records'
  );
  const clusters = runDbscanHotspots(records, epsKm, minPts);

  db.run('DELETE FROM hotspot_records');
  const stmt = db.prepare(`
    INSERT INTO hotspot_records (
      cluster_id, zone_name, centroid_lat, centroid_lon, accident_count,
      radius_km, density_per_sq_km, dominant_weather, dominant_time,
      severe_count, risk_level
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of clusters) {
    stmt.run([
      c.cluster_id,
      c.zone_name,
      c.centroid_lat,
      c.centroid_lon,
      c.accident_count,
      c.radius_km,
      c.density_per_sq_km,
      c.dominant_weather,
      c.dominant_time,
      c.severe_count,
      c.risk_level,
    ]);
  }
  stmt.free();
  persistDatabase();
  return clusters;
}

export async function getFilteredAccidents(filters: {
  risk?: string;
  weather?: string;
  startDate?: string;
  endDate?: string;
}): Promise<AccidentPoint[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters.risk && filters.risk !== 'All') {
    clauses.push('risk_label = ?');
    params.push(filters.risk);
  }
  if (filters.weather && filters.weather !== 'All') {
    clauses.push('weather_condition = ?');
    params.push(filters.weather);
  }
  if (filters.startDate) {
    clauses.push('accident_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    clauses.push('accident_date <= ?');
    params.push(filters.endDate);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return queryAll<AccidentPoint & Record<string, unknown>>(
    db,
    `SELECT * FROM accident_records ${whereSql} ORDER BY accident_date DESC`,
    params
  );
}

export async function countNearbyAccidents(
  lat: number,
  lon: number,
  radiusKm = 1.5
): Promise<number> {
  const db = await getDb();
  const rows = queryAll<{ latitude: number; longitude: number }>(
    db,
    'SELECT latitude, longitude FROM accident_records'
  );
  let count = 0;
  for (const r of rows) {
    if (haversineKm(lat, lon, r.latitude, r.longitude) <= radiusKm) {
      count += 1;
    }
  }
  return count;
}

export async function getStoredHotspots(): Promise<HotspotCluster[]> {
  const db = await getDb();
  return queryAll<HotspotCluster & Record<string, unknown>>(
    db,
    'SELECT * FROM hotspot_records ORDER BY accident_count DESC'
  );
}

export async function savePredictionRecord(record: {
  location_name: string;
  latitude: number;
  longitude: number;
  weather_condition: string;
  road_condition: string;
  traffic_density: string;
  time_of_day: string;
  road_type: string;
  visibility_km: number;
  day_of_week: string;
  speed_limit: number;
  historical_frequency: number;
  risk_category: string;
  risk_score: number;
  contributing_factors: unknown;
  safety_recommendations: unknown;
  model_metadata: unknown;
}): Promise<number> {
  const db = await getDb();
  const stmt = db.prepare(`
    INSERT INTO predictions (
      location_name, latitude, longitude, weather_condition, road_condition,
      traffic_density, time_of_day, road_type, visibility_km, day_of_week,
      speed_limit, historical_frequency, risk_category, risk_score,
      contributing_factors, safety_recommendations, model_metadata
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run([
    record.location_name,
    record.latitude,
    record.longitude,
    record.weather_condition,
    record.road_condition,
    record.traffic_density,
    record.time_of_day,
    record.road_type,
    record.visibility_km,
    record.day_of_week,
    record.speed_limit,
    record.historical_frequency,
    record.risk_category,
    record.risk_score,
    JSON.stringify(record.contributing_factors),
    JSON.stringify(record.safety_recommendations),
    JSON.stringify(record.model_metadata),
  ]);
  stmt.free();

  const row = queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id');
  persistDatabase();
  return row ? Number(row.id) : 0;
}

export interface PredictionRow {
  id: number;
  location_name: string;
  latitude: number;
  longitude: number;
  weather_condition: string;
  road_condition: string;
  traffic_density: string;
  time_of_day: string;
  road_type: string;
  visibility_km: number;
  day_of_week: string;
  speed_limit: number;
  historical_frequency: number;
  risk_category: string;
  risk_score: number;
  contributing_factors: unknown;
  safety_recommendations: unknown;
  model_metadata: unknown;
  created_at: string;
}

function hydratePredictionRow(raw: Record<string, unknown>): PredictionRow {
  const safeParse = (val: unknown) => {
    if (typeof val !== 'string') return val;
    try {
      return JSON.parse(val);
    } catch {
      return [];
    }
  };
  return {
    id: Number(raw.id),
    location_name: String(raw.location_name),
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    weather_condition: String(raw.weather_condition),
    road_condition: String(raw.road_condition),
    traffic_density: String(raw.traffic_density),
    time_of_day: String(raw.time_of_day),
    road_type: String(raw.road_type),
    visibility_km: Number(raw.visibility_km),
    day_of_week: String(raw.day_of_week),
    speed_limit: Number(raw.speed_limit),
    historical_frequency: Number(raw.historical_frequency),
    risk_category: String(raw.risk_category),
    risk_score: Number(raw.risk_score),
    contributing_factors: safeParse(raw.contributing_factors),
    safety_recommendations: safeParse(raw.safety_recommendations),
    model_metadata: safeParse(raw.model_metadata),
    created_at: String(raw.created_at),
  };
}

export async function getPredictionHistory(filters: {
  q?: string;
  risk?: string;
  date?: string;
}): Promise<PredictionRow[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters.q && filters.q.trim().length > 0) {
    clauses.push('LOWER(location_name) LIKE ?');
    params.push(`%${filters.q.trim().toLowerCase()}%`);
  }
  if (filters.risk && filters.risk !== 'All') {
    clauses.push('risk_category = ?');
    params.push(filters.risk);
  }
  if (filters.date && filters.date.trim().length > 0) {
    clauses.push('substr(created_at, 1, 10) = ?');
    params.push(filters.date.trim());
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM predictions ${whereSql} ORDER BY id DESC`,
    params
  );
  return rows.map(hydratePredictionRow);
}

export async function getPredictionById(id: number): Promise<PredictionRow | null> {
  const db = await getDb();
  const row = queryOne<Record<string, unknown>>(
    db,
    'SELECT * FROM predictions WHERE id = ?',
    [id]
  );
  return row ? hydratePredictionRow(row) : null;
}

export async function deletePredictionById(id: number): Promise<boolean> {
  const db = await getDb();
  const existing = await getPredictionById(id);
  if (!existing) return false;
  const stmt = db.prepare('DELETE FROM predictions WHERE id = ?');
  stmt.run([id]);
  stmt.free();
  persistDatabase();
  return true;
}

export async function clearPredictionHistory(): Promise<void> {
  const db = await getDb();
  db.run('DELETE FROM predictions');
  persistDatabase();
}

export async function getDashboardStats() {
  const db = await getDb();
  const totalAccidents =
    queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) AS cnt FROM accident_records')?.cnt ?? 0;
  const totalPredictions =
    queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) AS cnt FROM predictions')?.cnt ?? 0;
  const lowRiskPred =
    queryOne<{ cnt: number }>(
      db,
      "SELECT COUNT(*) AS cnt FROM predictions WHERE risk_category = 'Low Risk'"
    )?.cnt ?? 0;
  const medRiskPred =
    queryOne<{ cnt: number }>(
      db,
      "SELECT COUNT(*) AS cnt FROM predictions WHERE risk_category = 'Medium Risk'"
    )?.cnt ?? 0;
  const highRiskPred =
    queryOne<{ cnt: number }>(
      db,
      "SELECT COUNT(*) AS cnt FROM predictions WHERE risk_category = 'High Risk'"
    )?.cnt ?? 0;
  const totalHotspots =
    queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) AS cnt FROM hotspot_records')?.cnt ?? 0;

  const accidentRiskDist = queryAll<{ label: string; count: number }>(
    db,
    'SELECT risk_label AS label, COUNT(*) AS count FROM accident_records GROUP BY risk_label'
  );
  const weatherAnalysis = queryAll<{ label: string; count: number }>(
    db,
    'SELECT weather_condition AS label, COUNT(*) AS count FROM accident_records GROUP BY weather_condition ORDER BY count DESC'
  );
  const timeAnalysis = queryAll<{ label: string; count: number }>(
    db,
    'SELECT time_of_day AS label, COUNT(*) AS count FROM accident_records GROUP BY time_of_day'
  );
  const roadTypeAnalysis = queryAll<{ label: string; count: number }>(
    db,
    'SELECT road_type AS label, COUNT(*) AS count FROM accident_records GROUP BY road_type ORDER BY count DESC'
  );

  const recentRows = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM predictions ORDER BY id DESC LIMIT 6'
  );

  return {
    kpis: {
      total_accidents: Number(totalAccidents),
      total_predictions: Number(totalPredictions),
      low_risk_predictions: Number(lowRiskPred),
      medium_risk_predictions: Number(medRiskPred),
      high_risk_predictions: Number(highRiskPred),
      identified_hotspots: Number(totalHotspots),
    },
    charts: {
      accident_distribution: accidentRiskDist,
      weather_analysis: weatherAnalysis,
      time_analysis: timeAnalysis,
      road_type_analysis: roadTypeAnalysis,
    },
    recent_predictions: recentRows.map(hydratePredictionRow),
  };
}
