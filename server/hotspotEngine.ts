export interface AccidentPoint {
  id: number;
  location_name: string;
  zone_group: string;
  latitude: number;
  longitude: number;
  accident_date: string;
  weather_condition: string;
  road_condition: string;
  traffic_density: string;
  time_of_day: string;
  road_type: string;
  visibility_km: number;
  day_of_week: string;
  speed_limit: number;
  severity: string;
  historical_count: number;
  risk_label: string;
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
  risk_level: 'Low Risk' | 'Medium Risk' | 'High Risk';
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function mostFrequent(items: string[]): string {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item, (counts.get(item) || 0) + 1);
  }
  let best = items[0] || 'Unknown';
  let maxCount = 0;
  for (const [k, v] of counts.entries()) {
    if (v > maxCount) {
      maxCount = v;
      best = k;
    }
  }
  return best;
}

/**
 * Performs DBSCAN geospatial clustering over historical accident coordinates
 * using Haversine distance in kilometers.
 */
export function runDbscanHotspots(
  records: AccidentPoint[],
  epsKm = 0.85,
  minPts = 4
): HotspotCluster[] {
  const n = records.length;
  if (n === 0) return [];

  const visited = new Uint8Array(n);
  const labels = new Int32Array(n).fill(-1); // -1 = noise

  const regionQuery = (idx: number): number[] => {
    const p = records[idx];
    const neighbors: number[] = [];
    for (let j = 0; j < n; j++) {
      if (haversineKm(p.latitude, p.longitude, records[j].latitude, records[j].longitude) <= epsKm) {
        neighbors.push(j);
      }
    }
    return neighbors;
  };

  let clusterId = 0;
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    visited[i] = 1;
    const neighbors = regionQuery(i);
    if (neighbors.length < minPts) {
      labels[i] = -1;
      continue;
    }

    clusterId += 1;
    labels[i] = clusterId;
    const queue = [...neighbors];
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      if (!visited[curr]) {
        visited[curr] = 1;
        const currNeighbors = regionQuery(curr);
        if (currNeighbors.length >= minPts) {
          for (const nb of currNeighbors) {
            if (!queue.includes(nb)) {
              queue.push(nb);
            }
          }
        }
      }
      if (labels[curr] === -1) {
        labels[curr] = clusterId;
      }
    }
  }

  const clusterGroups = new Map<number, AccidentPoint[]>();
  for (let i = 0; i < n; i++) {
    const cid = labels[i];
    if (cid > 0) {
      const list = clusterGroups.get(cid) || [];
      list.push(records[i]);
      clusterGroups.set(cid, list);
    }
  }

  const hotspots: HotspotCluster[] = [];
  for (const [cid, pts] of clusterGroups.entries()) {
    const centroidLat = pts.reduce((s, p) => s + p.latitude, 0) / pts.length;
    const centroidLon = pts.reduce((s, p) => s + p.longitude, 0) / pts.length;

    let maxDist = 0.25;
    for (const p of pts) {
      const d = haversineKm(centroidLat, centroidLon, p.latitude, p.longitude);
      if (d > maxDist) maxDist = d;
    }

    const area = Math.PI * maxDist * maxDist;
    const density = pts.length / Math.max(area, 0.2);
    const severeCount = pts.filter((p) => p.severity === 'Severe').length;
    const rawZone = mostFrequent(
      pts.map((p) => p.location_name.replace(/\s+Sector\s+\d+$/i, ''))
    );

    let riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk' = 'Low Risk';
    if (pts.length >= 16 || severeCount >= 8 || density >= 12) {
      riskLevel = 'High Risk';
    } else if (pts.length >= 8 || severeCount >= 4) {
      riskLevel = 'Medium Risk';
    }

    hotspots.push({
      cluster_id: cid,
      zone_name: `${rawZone} Cluster`,
      centroid_lat: Number(centroidLat.toFixed(6)),
      centroid_lon: Number(centroidLon.toFixed(6)),
      accident_count: pts.length,
      radius_km: Number(maxDist.toFixed(2)),
      density_per_sq_km: Number(density.toFixed(2)),
      dominant_weather: mostFrequent(pts.map((p) => p.weather_condition)),
      dominant_time: mostFrequent(pts.map((p) => p.time_of_day)),
      severe_count: severeCount,
      risk_level: riskLevel,
    });
  }

  return hotspots.sort((a, b) => b.accident_count - a.accident_count);
}

export function hotspotsToGeoJson(hotspots: HotspotCluster[]) {
  return {
    type: 'FeatureCollection',
    metadata: {
      source_type: 'historical_dbscan_clustering',
      disclaimer:
        'Identified from historical synthetic accident records using DBSCAN spatial clustering. Distinct from model-predicted point risk zones.',
      total_hotspots: hotspots.length,
    },
    features: hotspots.map((h) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [h.centroid_lon, h.centroid_lat],
      },
      properties: {
        ...h,
        layer_type: 'historical_hotspot',
      },
    })),
  };
}
