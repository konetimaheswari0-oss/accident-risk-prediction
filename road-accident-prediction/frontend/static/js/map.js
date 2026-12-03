(function () {
  const mapEl = document.getElementById("accident-map");
  if (!mapEl) return;

  const params = new URLSearchParams(window.location.search);
  const focusLat = parseFloat(params.get("lat")) || 12.9716;
  const focusLon = parseFloat(params.get("lon")) || 77.5946;

  const map = L.map("accident-map").setView([focusLat, focusLon], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(map);

  const selMarker = L.marker([focusLat, focusLon], { draggable: true }).addTo(map);
  const latDisp = document.getElementById("selected-lat");
  const lonDisp = document.getElementById("selected-lon");
  const predictBtn = document.getElementById("predict-selected-btn");

  let selected = { lat: focusLat, lon: focusLon, name: "Selected Map Location" };
  function updateSelection(lat, lon, label) {
    selected = { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)), name: label };
    if (latDisp) latDisp.textContent = selected.lat.toFixed(6);
    if (lonDisp) lonDisp.textContent = selected.lon.toFixed(6);
  }
  updateSelection(focusLat, focusLon, selected.name);

  map.on("click", (e) => {
    selMarker.setLatLng(e.latlng);
    updateSelection(e.latlng.lat, e.latlng.lng, "Selected Map Point");
  });
  selMarker.on("dragend", () => {
    const pos = selMarker.getLatLng();
    updateSelection(pos.lat, pos.lng, "Dragged Map Marker");
  });

  if (predictBtn) {
    predictBtn.addEventListener("click", () => {
      const target = `/predict?lat=${selected.lat}&lon=${selected.lon}&name=${encodeURIComponent(selected.name)}`;
      window.location.href = target;
    });
  }

  let clusterLayer = null;
  let heatLayer = null;
  let hotspotLayer = null;

  const COLORS = {
    "Low Risk": "#16A34A",
    "Medium Risk": "#D97706",
    "High Risk": "#DC2626",
  };

  async function loadLayers() {
    const risk = document.getElementById("filter-risk")?.value || "All";
    const weather = document.getElementById("filter-weather")?.value || "All";
    const startDate = document.getElementById("filter-start")?.value || "";
    const endDate = document.getElementById("filter-end")?.value || "";

    const qs = new URLSearchParams();
    if (risk !== "All") qs.set("risk", risk);
    if (weather !== "All") qs.set("weather", weather);
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);

    const [accRes, hsRes] = await Promise.all([
      fetch(`/api/accidents?${qs.toString()}`),
      fetch("/api/hotspots"),
    ]);
    const accGeo = await accRes.json();
    const hsGeo = await hsRes.json();

    if (clusterLayer) map.removeLayer(clusterLayer);
    if (heatLayer) map.removeLayer(heatLayer);
    if (hotspotLayer) map.removeLayer(hotspotLayer);

    const showCluster = document.getElementById("toggle-clusters")?.checked ?? true;
    const showHeat = document.getElementById("toggle-heat")?.checked ?? true;
    const showHotspots = document.getElementById("toggle-hotspots")?.checked ?? true;

    if (showCluster) {
      clusterLayer = L.markerClusterGroup();
      for (const feat of accGeo.features || []) {
        const [lon, lat] = feat.geometry.coordinates;
        const p = feat.properties;
        const color = COLORS[p.risk_label] || "#D97706";
        const marker = L.circleMarker([lat, lon], {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9,
        });

        const wrap = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = p.location_name;
        wrap.appendChild(title);

        const info = document.createElement("div");
        info.className = "small text-muted mt-1";
        info.textContent = `${p.risk_label} | Severity: ${p.severity} | Count: ${p.historical_count} | ${p.weather_condition}`;
        wrap.appendChild(info);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-sm btn-dark w-100 mt-2";
        btn.textContent = "Predict Risk at This Location";
        btn.addEventListener("click", () => {
          window.location.href = `/predict?lat=${lat}&lon=${lon}&name=${encodeURIComponent(p.location_name)}`;
        });
        wrap.appendChild(btn);

        marker.bindPopup(wrap);
        clusterLayer.addLayer(marker);
      }
      map.addLayer(clusterLayer);
    }

    if (showHeat && typeof L.heatLayer === "function" && (accGeo.features || []).length > 0) {
      const pts = accGeo.features.map((f) => [
        f.geometry.coordinates[1],
        f.geometry.coordinates[0],
        f.properties.risk_label === "High Risk" ? 1.0 : 0.6,
      ]);
      heatLayer = L.heatLayer(pts, { radius: 24, blur: 18 }).addTo(map);
    }

    if (showHotspots) {
      hotspotLayer = L.layerGroup();
      for (const h of hsGeo.hotspots || []) {
        const color = COLORS[h.risk_level] || "#DC2626";
        const circle = L.circle([h.centroid_lat, h.centroid_lon], {
          radius: Math.max(h.radius_km * 1000, 300),
          color,
          weight: 2,
          dashArray: "5 5",
          fillColor: color,
          fillOpacity: 0.14,
        });
        circle.bindPopup(`${h.zone_name} — ${h.accident_count} historical incidents`);
        hotspotLayer.addLayer(circle);
      }
      hotspotLayer.addTo(map);
    }
  }

  ["filter-risk", "filter-weather", "filter-start", "filter-end", "toggle-clusters", "toggle-heat", "toggle-hotspots"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", loadLayers);
  });

  document.getElementById("map-search-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = document.getElementById("map-search-input")?.value.trim();
    if (!q) return;
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const items = await res.json();
    if (items.length > 0) {
      const lat = parseFloat(items[0].lat);
      const lon = parseFloat(items[0].lon);
      map.setView([lat, lon], 14);
      selMarker.setLatLng([lat, lon]);
      updateSelection(lat, lon, items[0].display_name.split(",")[0]);
    }
  });

  loadLayers();
})();
