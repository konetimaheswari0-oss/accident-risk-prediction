import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerCluster, MarkerClusterGroup } from 'leaflet.markercluster';
import { HeatLayer } from 'leaflet.heat';
import {
  Compass,
  Filter,
  Flame,
  Layers,
  MapPin,
  Search,
} from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import {
  AccidentGeoJsonCollection,
  AccidentProperties,
  HotspotResponse,
  SelectedLocationTransfer,
} from '../types';

interface MapPageProps {
  focusLocation: SelectedLocationTransfer | null;
  onPredictAtLocation: (loc: SelectedLocationTransfer) => void;
}

const RISK_COLORS: Record<string, string> = {
  'Low Risk': '#16A34A',
  'Medium Risk': '#D97706',
  'High Risk': '#DC2626',
};

const QUICK_LOCATIONS: { label: string; lat: number; lon: number }[] = [
  { label: 'Silk Board Junction', lat: 12.9177, lon: 77.6238 },
  { label: 'Hebbal Flyover', lat: 13.0358, lon: 77.597 },
  { label: 'KR Puram Bridge', lat: 13.0012, lon: 77.6845 },
  { label: 'Marathahalli ORR', lat: 12.9591, lon: 77.7011 },
  { label: 'Electronic City Hwy', lat: 12.8452, lon: 77.6602 },
  { label: 'Indiranagar 100ft Rd', lat: 12.9784, lon: 77.6408 },
];

export function MapPage({ focusLocation, onPredictAtLocation }: MapPageProps) {
  const [riskFilter, setRiskFilter] = useState('All');
  const [weatherFilter, setWeatherFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [showClusters, setShowClusters] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchStatus, setSearchStatus] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [selectedCoords, setSelectedCoords] = useState<{
    lat: number;
    lon: number;
    label: string;
  }>({
    lat: focusLocation?.latitude ?? 12.9716,
    lon: focusLocation?.longitude ?? 77.5946,
    label: focusLocation?.location_name ?? 'Bengaluru Corridor Center',
  });

  const [inspectedAccident, setInspectedAccident] = useState<
    (AccidentProperties & { lat: number; lon: number }) | null
  >(null);
  const [accidentCount, setAccidentCount] = useState(0);
  const [hotspotCount, setHotspotCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const selectionMarkerRef = useRef<L.Marker | null>(null);
  const clusterLayerRef = useRef<L.Layer | null>(null);
  const heatLayerRef = useRef<L.Layer | null>(null);
  const hotspotLayerRef = useRef<L.LayerGroup | null>(null);

  const [accidentsData, setAccidentsData] = useState<AccidentGeoJsonCollection | null>(null);
  const [hotspotsData, setHotspotsData] = useState<HotspotResponse | null>(null);

  // Fetch filtered GeoJSON accidents & DBSCAN hotspots
  const fetchMapData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (riskFilter !== 'All') params.set('risk', riskFilter);
      if (weatherFilter !== 'All') params.set('weather', weatherFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const [accRes, hsRes] = await Promise.all([
        fetch(`/api/accidents?${params.toString()}`),
        fetch('/api/hotspots'),
      ]);

      if (accRes.ok) {
        const accJson = (await accRes.json()) as AccidentGeoJsonCollection;
        setAccidentsData(accJson);
        setAccidentCount(accJson.features.length);
      }
      if (hsRes.ok) {
        const hsJson = (await hsRes.json()) as HotspotResponse;
        setHotspotsData(hsJson);
        setHotspotCount(hsJson.hotspots.length);
      }
    } finally {
      setLoading(false);
    }
  }, [riskFilter, weatherFilter, startDate, endDate]);

  useEffect(() => {
    void fetchMapData();
  }, [fetchMapData]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initLat = focusLocation?.latitude ?? 12.9716;
    const initLon = focusLocation?.longitude ?? 77.5946;

    const map = L.map(mapContainerRef.current, {
      center: [initLat, initLon],
      zoom: 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Custom draggable pin using DivIcon (no external marker PNG asset dependency)
    const pinIcon = L.divIcon({
      className: 'custom-selection-pin',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#0B1528;border:3px solid #10B981;box-shadow:0 2px 8px rgba(0,0,0,0.35);cursor:grab;"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const selMarker = L.marker([initLat, initLon], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    selMarker.on('dragend', () => {
      const pos = selMarker.getLatLng();
      setSelectedCoords({
        lat: Number(pos.lat.toFixed(6)),
        lon: Number(pos.lng.toFixed(6)),
        label: 'Dragged Map Pin',
      });
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      selMarker.setLatLng([lat, lon]);
      setSelectedCoords({
        lat,
        lon,
        label: 'Selected Map Point',
      });
    });

    mapRef.current = map;
    selectionMarkerRef.current = selMarker;

    return () => {
      map.remove();
      mapRef.current = null;
      selectionMarkerRef.current = null;
      clusterLayerRef.current = null;
      heatLayerRef.current = null;
      hotspotLayerRef.current = null;
    };
  }, []);

  // Re-center if navigated from ResultPage / HotspotsPage
  useEffect(() => {
    if (!focusLocation || !mapRef.current || !selectionMarkerRef.current) return;
    const { latitude, longitude, location_name } = focusLocation;
    selectionMarkerRef.current.setLatLng([latitude, longitude]);
    mapRef.current.setView([latitude, longitude], 14);
    setSelectedCoords({
      lat: Number(latitude.toFixed(6)),
      lon: Number(longitude.toFixed(6)),
      label: location_name || 'Focused Location',
    });
  }, [focusLocation]);

  // Render GeoJSON clusters, heatmap, and DBSCAN hotspots whenever data or toggles change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (clusterLayerRef.current) {
      map.removeLayer(clusterLayerRef.current);
      clusterLayerRef.current = null;
    }
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }
    if (hotspotLayerRef.current) {
      map.removeLayer(hotspotLayerRef.current);
      hotspotLayerRef.current = null;
    }

    if (accidentsData && showClusters) {
      const clusterGroup = new MarkerClusterGroup({
        maxClusterRadius: 42,
        iconCreateFunction: ((cluster: MarkerCluster) => {
          const count = cluster.getChildCount();
          return L.divIcon({
            html: `<span>${count}</span>`,
            className: 'custom-marker-cluster',
            iconSize: L.point(34, 34),
          });
        }) as unknown as NonNullable<
          ConstructorParameters<typeof MarkerClusterGroup>[0]
        >['iconCreateFunction'],
      });

      for (const feat of accidentsData.features) {
        const [lon, lat] = feat.geometry.coordinates;
        const p = feat.properties;
        const color = RISK_COLORS[p.risk_label] || '#D97706';

        const marker = L.circleMarker([lat, lon], {
          radius: 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9,
        });

        // Build popup safely with DOM APIs (no HTML string interpolation)
        const popupEl = document.createElement('div');
        popupEl.style.minWidth = '210px';
        popupEl.style.fontFamily = 'DM Sans, sans-serif';

        const title = document.createElement('div');
        title.textContent = p.location_name;
        title.style.fontWeight = '700';
        title.style.fontSize = '13px';
        title.style.marginBottom = '4px';
        title.style.color = '#0F172A';
        popupEl.appendChild(title);

        const meta = document.createElement('div');
        meta.textContent = `${p.risk_label} · Severity: ${p.severity}`;
        meta.style.fontSize = '12px';
        meta.style.fontWeight = '600';
        meta.style.color = color;
        meta.style.marginBottom = '6px';
        popupEl.appendChild(meta);

        const details = document.createElement('div');
        details.style.fontSize = '11px';
        details.style.color = '#475569';
        details.style.lineHeight = '1.5';
        details.textContent = `Coords: ${lat.toFixed(4)}, ${lon.toFixed(4)} | Nearby Count: ${p.historical_count} | ${p.weather_condition}, ${p.time_of_day} (${p.accident_date})`;
        popupEl.appendChild(details);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Predict Risk at This Location';
        btn.style.marginTop = '8px';
        btn.style.width = '100%';
        btn.style.padding = '6px 10px';
        btn.style.borderRadius = '6px';
        btn.style.border = 'none';
        btn.style.background = '#0B1528';
        btn.style.color = '#FFFFFF';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => {
          onPredictAtLocation({
            latitude: lat,
            longitude: lon,
            location_name: p.location_name,
          });
        });
        popupEl.appendChild(btn);

        marker.bindPopup(popupEl);
        marker.on('click', () => {
          setInspectedAccident({ ...p, lat, lon });
          setSelectedCoords({
            lat: Number(lat.toFixed(6)),
            lon: Number(lon.toFixed(6)),
            label: p.location_name,
          });
          if (selectionMarkerRef.current) {
            selectionMarkerRef.current.setLatLng([lat, lon]);
          }
        });

        clusterGroup.addLayer(marker as unknown as L.Marker);
      }

      const clusterLeafletLayer = clusterGroup as unknown as L.Layer;
      map.addLayer(clusterLeafletLayer);
      clusterLayerRef.current = clusterLeafletLayer;
    }

    if (accidentsData && showHeatmap && accidentsData.features.length > 0) {
      const heatPoints: [number, number, number][] = accidentsData.features.map((f) => {
        const [lon, lat] = f.geometry.coordinates;
        const weight =
          f.properties.risk_label === 'High Risk'
            ? 1.0
            : f.properties.risk_label === 'Medium Risk'
              ? 0.65
              : 0.35;
        return [lat, lon, weight];
      });
      const layer = new HeatLayer(heatPoints, {
        radius: 26,
        blur: 18,
        maxZoom: 15,
      }) as unknown as L.Layer;
      map.addLayer(layer);
      heatLayerRef.current = layer;
    }

    if (hotspotsData && showHotspots) {
      const group = L.layerGroup();
      for (const h of hotspotsData.hotspots) {
        const color = RISK_COLORS[h.risk_level] || '#DC2626';
        const circle = L.circle([h.centroid_lat, h.centroid_lon], {
          radius: Math.max(h.radius_km * 1000, 300),
          color,
          weight: 2,
          dashArray: '5 5',
          fillColor: color,
          fillOpacity: 0.14,
        });

        const popupEl = document.createElement('div');
        popupEl.style.fontFamily = 'DM Sans, sans-serif';
        popupEl.style.minWidth = '200px';

        const title = document.createElement('div');
        title.textContent = `DBSCAN Hotspot: ${h.zone_name}`;
        title.style.fontWeight = '700';
        title.style.fontSize = '13px';
        title.style.marginBottom = '4px';
        popupEl.appendChild(title);

        const body = document.createElement('div');
        body.style.fontSize = '11px';
        body.style.color = '#334155';
        body.style.lineHeight = '1.5';
        body.textContent = `Cluster #${h.cluster_id} | Incidents: ${h.accident_count} (${h.severe_count} severe) | Density: ${h.density_per_sq_km}/km² | Dominant: ${h.dominant_weather}, ${h.dominant_time}`;
        popupEl.appendChild(body);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Predict Risk at This Location';
        btn.style.marginTop = '8px';
        btn.style.width = '100%';
        btn.style.padding = '6px 10px';
        btn.style.borderRadius = '6px';
        btn.style.border = 'none';
        btn.style.background = '#0B1528';
        btn.style.color = '#FFFFFF';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => {
          onPredictAtLocation({
            latitude: h.centroid_lat,
            longitude: h.centroid_lon,
            location_name: h.zone_name,
          });
        });
        popupEl.appendChild(btn);

        circle.bindPopup(popupEl);
        group.addLayer(circle);
      }
      group.addTo(map);
      hotspotLayerRef.current = group;
    }
  }, [accidentsData, hotspotsData, showClusters, showHeatmap, showHotspots, onPredictAtLocation]);

  const handleLocationSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    // First match local corridors instantaneously
    const localMatch = QUICK_LOCATIONS.find((loc) =>
      loc.label.toLowerCase().includes(q.toLowerCase())
    );
    if (localMatch && mapRef.current && selectionMarkerRef.current) {
      mapRef.current.setView([localMatch.lat, localMatch.lon], 14);
      selectionMarkerRef.current.setLatLng([localMatch.lat, localMatch.lon]);
      setSelectedCoords({
        lat: localMatch.lat,
        lon: localMatch.lon,
        label: localMatch.label,
      });
      setSearchStatus(`Centered on ${localMatch.label}.`);
      return;
    }

    setSearching(true);
    setSearchStatus(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) throw new Error('Geocoder unavailable');
      const items = (await res.json()) as { lat: string; lon: string; display_name: string }[];
      if (items.length === 0) {
        setSearchStatus('No matching location found. Try a corridor name or city.');
        return;
      }
      const lat = Number(Number(items[0].lat).toFixed(6));
      const lon = Number(Number(items[0].lon).toFixed(6));
      const shortName = items[0].display_name.split(',').slice(0, 2).join(', ');
      if (mapRef.current && selectionMarkerRef.current) {
        mapRef.current.setView([lat, lon], 14);
        selectionMarkerRef.current.setLatLng([lat, lon]);
      }
      setSelectedCoords({ lat, lon, label: shortName });
      setSearchStatus(`Located: ${shortName}`);
    } catch {
      setSearchStatus('External geocoder unreachable. Click map directly or pick a corridor.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Interactive Accident &amp; Hotspot Map</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Click anywhere or drag the dark-navy pin to select coordinates · Historical DBSCAN clusters are dashed circles
          </p>
        </div>

        {/* Location Search */}
        <form onSubmit={handleLocationSearch} className="flex items-center gap-2 w-full lg:w-96">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search place or corridor (e.g. Hebbal)..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 rounded-lg bg-[#0B1528] text-white text-xs sm:text-sm font-medium hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {searchStatus && (
        <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2">
          {searchStatus}
        </p>
      )}

      {/* Filter & Layer Controls Bar */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Risk Category
            </label>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="All">All Risk Levels</option>
              <option value="Low Risk">Low Risk (Green)</option>
              <option value="Medium Risk">Medium Risk (Orange)</option>
              <option value="High Risk">High Risk (Red)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Weather Filter
            </label>
            <select
              value={weatherFilter}
              onChange={(e) => setWeatherFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="All">All Weather</option>
              <option value="Clear">Clear</option>
              <option value="Rainy">Rainy</option>
              <option value="Foggy">Foggy</option>
              <option value="Cloudy">Cloudy</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm bg-white font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm bg-white font-mono-tabular"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRiskFilter('All');
                setWeatherFilter('All');
                setStartDate('');
                setEndDate('');
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showClusters}
                onChange={(e) => setShowClusters(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Marker Clusters ({accidentCount})</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showHeatmap}
                onChange={(e) => setShowHeatmap(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span>Density Heatmap</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showHotspots}
                onChange={(e) => setShowHotspots(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Flame className="w-3.5 h-3.5 text-red-600" />
              <span>DBSCAN Hotspots ({hotspotCount})</span>
            </label>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Low Risk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> Medium Risk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> High Risk
            </span>
          </div>
        </div>
      </section>

      {/* Map + Selected Location Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-2 relative">
          <div
            ref={mapContainerRef}
            className="w-full h-[500px] rounded-lg overflow-hidden"
          />
          {loading && (
            <div className="absolute top-4 right-4 bg-white/95 border border-slate-200 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 shadow-sm z-[500]">
              Syncing GeoJSON layers...
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Selected Pin Coordinates</span>
              </div>
              <p className="text-base font-bold text-slate-900">{selectedCoords.label}</p>
              <p className="text-xs font-mono-tabular text-slate-600">
                Lat: {selectedCoords.lat.toFixed(6)} · Lon: {selectedCoords.lon.toFixed(6)}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onPredictAtLocation({
                  latitude: selectedCoords.lat,
                  longitude: selectedCoords.lon,
                  location_name: selectedCoords.label,
                })
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1528] hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              <Compass className="w-4 h-4 text-emerald-400" />
              <span>Predict Risk at This Location</span>
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold text-slate-500">
                Inspected Incident Details
              </h3>
              {inspectedAccident ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {inspectedAccident.location_name}
                    </span>
                    <RiskBadge category={inspectedAccident.risk_label} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2.5 rounded-lg bg-[#F4F6F9]">
                      <p className="text-slate-500">Severity</p>
                      <p className="font-semibold text-slate-900">{inspectedAccident.severity}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F4F6F9]">
                      <p className="text-slate-500">Nearby Count</p>
                      <p className="font-semibold font-mono-tabular text-slate-900">
                        {inspectedAccident.historical_count} records
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F4F6F9]">
                      <p className="text-slate-500">Weather / Road</p>
                      <p className="font-semibold text-slate-900">
                        {inspectedAccident.weather_condition} · {inspectedAccident.road_condition}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F4F6F9]">
                      <p className="text-slate-500">Date &amp; Time</p>
                      <p className="font-semibold font-mono-tabular text-slate-900">
                        {inspectedAccident.accident_date}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Click any colored accident marker or dashed DBSCAN hotspot circle on the map to
                  view historical incident metadata.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-[11px] font-semibold text-slate-500 mb-2">Quick Corridor Jump</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LOCATIONS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    if (mapRef.current && selectionMarkerRef.current) {
                      mapRef.current.setView([q.lat, q.lon], 14);
                      selectionMarkerRef.current.setLatLng([q.lat, q.lon]);
                      setSelectedCoords({ lat: q.lat, lon: q.lon, label: q.label });
                    }
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
