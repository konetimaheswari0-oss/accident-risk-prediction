import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Flame, MapPin, RefreshCw } from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { HotspotCluster, HotspotResponse, SelectedLocationTransfer } from '../types';

interface HotspotsPageProps {
  onViewOnMap: (loc: SelectedLocationTransfer) => void;
  onPredictAtLocation: (loc: SelectedLocationTransfer) => void;
}

const RISK_COLORS: Record<string, string> = {
  'Low Risk': '#16A34A',
  'Medium Risk': '#D97706',
  'High Risk': '#DC2626',
};

export function HotspotsPage({ onViewOnMap, onPredictAtLocation }: HotspotsPageProps) {
  const [epsKm, setEpsKm] = useState(0.85);
  const [minPts, setMinPts] = useState(4);
  const [data, setData] = useState<HotspotResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const loadHotspots = useCallback(async (eps: number, minSamples: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hotspots?eps=${eps}&minPts=${minSamples}`);
      if (res.ok) {
        const json = (await res.json()) as HotspotResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHotspots(0.85, 4);
  }, [loadHotspots]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.60], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !data) return;

    if (layerGroupRef.current) {
      map.removeLayer(layerGroupRef.current);
      layerGroupRef.current = null;
    }

    const group = L.layerGroup();
    for (const h of data.hotspots) {
      const color = RISK_COLORS[h.risk_level] || '#DC2626';
      L.circle([h.centroid_lat, h.centroid_lon], {
        radius: Math.max(h.radius_km * 1000, 320),
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.18,
      }).addTo(group);

      const center = L.circleMarker([h.centroid_lat, h.centroid_lon], {
        radius: 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      });

      const popup = document.createElement('div');
      popup.style.fontFamily = 'DM Sans, sans-serif';
      const title = document.createElement('div');
      title.textContent = `${h.zone_name} (Cluster #${h.cluster_id})`;
      title.style.fontWeight = '700';
      title.style.fontSize = '12px';
      popup.appendChild(title);

      const info = document.createElement('div');
      info.textContent = `${h.accident_count} historical incidents · ${h.density_per_sq_km} / km²`;
      info.style.fontSize = '11px';
      info.style.color = '#475569';
      info.style.marginTop = '3px';
      popup.appendChild(info);

      center.bindPopup(popup);
      center.addTo(group);
    }

    group.addTo(map);
    layerGroupRef.current = group;
  }, [data]);

  const hotspots: HotspotCluster[] = data?.hotspots ?? [];
  const totalClusteredAccidents = hotspots.reduce((s, h) => s + h.accident_count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            DBSCAN Accident Hotspot Detection
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Historical spatial clusters detected from synthetic accident coordinates (distinct from
            model-predicted point risk zones)
          </p>
        </div>

        {/* DBSCAN Parameter Controls */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="eps-select" className="font-semibold text-slate-700">
              Radius (eps):
            </label>
            <select
              id="eps-select"
              value={epsKm}
              onChange={(e) => setEpsKm(Number(e.target.value))}
              className="rounded border border-slate-300 px-2 py-1 font-mono-tabular bg-white"
            >
              <option value={0.5}>0.50 km</option>
              <option value={0.85}>0.85 km</option>
              <option value={1.2}>1.20 km</option>
              <option value={1.8}>1.80 km</option>
            </select>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="minpts-select" className="font-semibold text-slate-700">
              Min Samples:
            </label>
            <select
              id="minpts-select"
              value={minPts}
              onChange={(e) => setMinPts(Number(e.target.value))}
              className="rounded border border-slate-300 px-2 py-1 font-mono-tabular bg-white"
            >
              <option value={3}>3</option>
              <option value={4}>4</option>
              <option value={6}>6</option>
              <option value={8}>8</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => void loadHotspots(epsKm, minPts)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1528] text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-Cluster</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Detected Hotspot Clusters</p>
          <p className="text-2xl font-bold font-mono-tabular text-slate-900">{hotspots.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Incidents Inside Clusters</p>
          <p className="text-2xl font-bold font-mono-tabular text-slate-900">
            {totalClusteredAccidents}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">High-Concentration Zones</p>
          <p className="text-2xl font-bold font-mono-tabular text-red-700">
            {hotspots.filter((h) => h.risk_level === 'High Risk').length}
          </p>
        </div>
      </section>

      {/* Map View */}
      <section className="bg-white rounded-xl border border-slate-200 p-3">
        <div
          ref={mapContainerRef}
          className="w-full h-[380px] rounded-lg overflow-hidden"
        />
      </section>

      {/* Cluster Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-red-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Identified Historical Hotspot Zones
            </h3>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            DBSCAN (eps={epsKm} km, minPts={minPts})
          </span>
        </div>

        {hotspots.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No spatial clusters met the current density threshold. Try widening eps or lowering
            minPts.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Cluster</th>
                  <th className="py-2.5 px-4">Centroid</th>
                  <th className="py-2.5 px-4 text-right">Incidents</th>
                  <th className="py-2.5 px-4 text-right">Radius</th>
                  <th className="py-2.5 px-4 text-right">Density</th>
                  <th className="py-2.5 px-4">Dominant Pattern</th>
                  <th className="py-2.5 px-4">Zone Tier</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {hotspots.map((h) => (
                  <tr key={h.cluster_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      #{h.cluster_id} · {h.zone_name}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500">
                      {h.centroid_lat.toFixed(4)}, {h.centroid_lon.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {h.accident_count}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({h.severe_count} severe)
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                      {h.radius_km} km
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                      {h.density_per_sq_km}/km²
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {h.dominant_weather} · {h.dominant_time}
                    </td>
                    <td className="py-3 px-4">
                      <RiskBadge category={h.risk_level} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() =>
                          onViewOnMap({
                            latitude: h.centroid_lat,
                            longitude: h.centroid_lon,
                            location_name: h.zone_name,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPredictAtLocation({
                            latitude: h.centroid_lat,
                            longitude: h.centroid_lon,
                            location_name: h.zone_name,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0B1528] hover:underline"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Predict</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
