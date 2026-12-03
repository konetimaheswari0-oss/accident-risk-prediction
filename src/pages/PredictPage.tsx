import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CloudSun, Compass, Loader2, MapPin } from 'lucide-react';
import {
  PredictionRecord,
  RoadCondition,
  RoadType,
  SelectedLocationTransfer,
  TimeOfDay,
  TrafficDensity,
  WeatherApiResponse,
  WeatherCondition,
} from '../types';

interface PredictPageProps {
  initialLocation: SelectedLocationTransfer | null;
  onPredictionCreated: (record: PredictionRecord) => void;
}

const CORRIDOR_PRESETS = [
  { name: 'Silk Board Junction', lat: 12.9177, lon: 77.6238, roadType: 'Highway' as RoadType, speed: 60 },
  { name: 'Hebbal Flyover Interchange', lat: 13.0358, lon: 77.597, roadType: 'Highway' as RoadType, speed: 80 },
  { name: 'KR Puram Cable Bridge', lat: 13.0012, lon: 77.6845, roadType: 'Highway' as RoadType, speed: 70 },
  { name: 'Marathahalli Outer Ring Rd', lat: 12.9591, lon: 77.7011, roadType: 'Urban Road' as RoadType, speed: 55 },
  { name: 'Indiranagar 100ft Road', lat: 12.9784, lon: 77.6408, roadType: 'Urban Road' as RoadType, speed: 40 },
  { name: 'Kengeri Mysore Rd Corridor', lat: 12.9081, lon: 77.4828, roadType: 'Rural Road' as RoadType, speed: 70 },
];

export function PredictPage({ initialLocation, onPredictionCreated }: PredictPageProps) {
  const [locationName, setLocationName] = useState(
    initialLocation?.location_name || 'Silk Board Junction'
  );
  const [latitude, setLatitude] = useState(
    initialLocation ? String(initialLocation.latitude) : '12.9177'
  );
  const [longitude, setLongitude] = useState(
    initialLocation ? String(initialLocation.longitude) : '77.6238'
  );
  const [weather, setWeather] = useState<WeatherCondition>('Rainy');
  const [roadCondition, setRoadCondition] = useState<RoadCondition>('Wet');
  const [trafficDensity, setTrafficDensity] = useState<TrafficDensity>('High');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('Evening');
  const [roadType, setRoadType] = useState<RoadType>('Highway');
  const [visibilityKm, setVisibilityKm] = useState('4.5');
  const [dayOfWeek, setDayOfWeek] = useState('Friday');
  const [speedLimit, setSpeedLimit] = useState('60');

  const [submitting, setSubmitting] = useState(false);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherNotice, setWeatherNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  // Sync incoming coordinate transfer from Interactive Map
  useEffect(() => {
    if (!initialLocation) return;
    setLatitude(initialLocation.latitude.toFixed(6));
    setLongitude(initialLocation.longitude.toFixed(6));
    if (initialLocation.location_name) {
      setLocationName(initialLocation.location_name);
    }
  }, [initialLocation]);

  // Mini coordinate picker Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initLat = Number(latitude) || 12.9716;
    const initLon = Number(longitude) || 77.5946;

    const map = L.map(mapContainerRef.current).setView([initLat, initLon], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const marker = L.circleMarker([initLat, initLon], {
      radius: 9,
      color: '#0B1528',
      weight: 3,
      fillColor: '#16A34A',
      fillOpacity: 0.85,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      setLatitude(String(lat));
      setLongitude(String(lon));
      marker.setLatLng([lat, lon]);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Keep map pin synchronized when user types or selects preset
  useEffect(() => {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (
      mapRef.current &&
      markerRef.current &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      markerRef.current.setLatLng([lat, lon]);
      mapRef.current.panTo([lat, lon]);
    }
  }, [latitude, longitude]);

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const preset = CORRIDOR_PRESETS.find((p) => p.name === e.target.value);
    if (!preset) return;
    setLocationName(preset.name);
    setLatitude(String(preset.lat));
    setLongitude(String(preset.lon));
    setRoadType(preset.roadType);
    setSpeedLimit(String(preset.speed));
  };

  const handleFetchWeather = async () => {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setWeatherNotice('Enter valid latitude and longitude before fetching weather.');
      return;
    }

    setWeatherLoading(true);
    setWeatherNotice(null);
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      const data = (await res.json()) as WeatherApiResponse;
      if (!data.configured) {
        setWeatherNotice(
          data.message || 'Live weather API not configured. Using manual weather selection.'
        );
        return;
      }
      if (data.mode === 'live' && data.weather_condition) {
        setWeather(data.weather_condition);
        if (typeof data.visibility_km === 'number') {
          setVisibilityKm(String(data.visibility_km));
        }
        setWeatherNotice(
          `Applied live weather (${data.raw_condition}, ${data.temperature_c ?? '--'}°C, ${data.visibility_km ?? '--'} km visibility).`
        );
      } else {
        setWeatherNotice(data.error || 'Weather lookup unavailable; manual mode active.');
      }
    } catch {
      setWeatherNotice('Unable to query weather endpoint; manual mode remains active.');
    } finally {
      setWeatherLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    const visNum = Number(visibilityKm);
    const speedNum = Number(speedLimit);

    if (!locationName.trim()) {
      setErrorMsg('Please enter a location name.');
      return;
    }
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setErrorMsg('Latitude must be a valid number between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
      setErrorMsg('Longitude must be a valid number between -180 and 180.');
      return;
    }
    if (!Number.isFinite(visNum) || visNum <= 0 || visNum > 30) {
      setErrorMsg('Visibility must be between 0.1 and 30 km.');
      return;
    }
    if (!Number.isFinite(speedNum) || speedNum < 10 || speedNum > 160) {
      setErrorMsg('Speed limit must be between 10 and 160 km/h.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_name: locationName.trim(),
          latitude: latNum,
          longitude: lonNum,
          weather_condition: weather,
          road_condition: roadCondition,
          traffic_density: trafficDensity,
          time_of_day: timeOfDay,
          road_type: roadType,
          visibility_km: visNum,
          day_of_week: dayOfWeek,
          speed_limit: speedNum,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Prediction request failed.');
      }
      onPredictionCreated(json.prediction as PredictionRecord);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete prediction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Accident Risk Prediction Studio</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Select coordinates on the map or enter road and environmental parameters to evaluate relative risk
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Prediction Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Location &amp; Conditions</h3>
              <p className="text-xs text-slate-500">All 11 parameters are validated server-side</p>
            </div>
            <div className="sm:w-56">
              <label htmlFor="corridor-preset" className="sr-only">
                Load sample corridor
              </label>
              <select
                id="corridor-preset"
                onChange={handlePresetChange}
                defaultValue=""
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="" disabled>
                  Quick corridor preset...
                </option>
                {CORRIDOR_PRESETS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="location_name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                1. Location Name
              </label>
              <input
                id="location_name"
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                required
                placeholder="e.g., Silk Board Junction"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="latitude"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                2. Latitude
              </label>
              <input
                id="latitude"
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="longitude"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                3. Longitude
              </label>
              <input
                id="longitude"
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="weather_condition"
                  className="block text-xs font-semibold text-slate-700"
                >
                  4. Weather Condition
                </label>
                <button
                  type="button"
                  onClick={() => void handleFetchWeather()}
                  disabled={weatherLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B1528] hover:underline disabled:opacity-50"
                >
                  <CloudSun className="w-3 h-3" />
                  <span>{weatherLoading ? 'Checking...' : 'Check Live Weather'}</span>
                </button>
              </div>
              <select
                id="weather_condition"
                value={weather}
                onChange={(e) => setWeather(e.target.value as WeatherCondition)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Clear">Clear</option>
                <option value="Rainy">Rainy</option>
                <option value="Foggy">Foggy</option>
                <option value="Cloudy">Cloudy</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="road_condition"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                5. Road Condition
              </label>
              <select
                id="road_condition"
                value={roadCondition}
                onChange={(e) => setRoadCondition(e.target.value as RoadCondition)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Dry">Dry</option>
                <option value="Wet">Wet</option>
                <option value="Damaged">Damaged</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="traffic_density"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                6. Traffic Density
              </label>
              <select
                id="traffic_density"
                value={trafficDensity}
                onChange={(e) => setTrafficDensity(e.target.value as TrafficDensity)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="time_of_day"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                7. Time of Day
              </label>
              <select
                id="time_of_day"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="road_type"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                8. Road Type
              </label>
              <select
                id="road_type"
                value={roadType}
                onChange={(e) => setRoadType(e.target.value as RoadType)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Highway">Highway</option>
                <option value="Urban Road">Urban Road</option>
                <option value="Rural Road">Rural Road</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="visibility_km"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                9. Visibility Level (km)
              </label>
              <input
                id="visibility_km"
                type="number"
                step="0.1"
                min="0.1"
                max="30"
                value={visibilityKm}
                onChange={(e) => setVisibilityKm(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="day_of_week"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                10. Day of Week
              </label>
              <select
                id="day_of_week"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
                  (d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="speed_limit"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                11. Speed Limit (km/h)
              </label>
              <input
                id="speed_limit"
                type="number"
                min="10"
                max="160"
                value={speedLimit}
                onChange={(e) => setSpeedLimit(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {weatherNotice && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              {weatherNotice}
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Results are saved automatically to SQLite prediction history.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1528] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Compass className="w-4 h-4 text-emerald-400" />
              )}
              <span>{submitting ? 'Predicting...' : 'Predict Risk'}</span>
            </button>
          </div>
        </form>

        {/* Coordinate Picker Map */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0B1528]" />
              <h3 className="text-sm font-semibold text-slate-900">Click Map to Pick Coordinates</h3>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500">
              {Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)}
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-[380px] rounded-lg border border-slate-200 overflow-hidden"
          />
          <p className="text-xs text-slate-500 leading-relaxed">
            Click anywhere on the OpenStreetMap canvas to populate Latitude and Longitude above.
            The backend calculates nearby historical synthetic incident density within a 1.5 km
            radius automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
