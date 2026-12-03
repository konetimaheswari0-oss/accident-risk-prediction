(function () {
  const form = document.getElementById("prediction-form");
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const latInput = document.getElementById("latitude");
  const lonInput = document.getElementById("longitude");
  const nameInput = document.getElementById("location_name");

  if (params.get("lat") && latInput) latInput.value = params.get("lat");
  if (params.get("lon") && lonInput) lonInput.value = params.get("lon");
  if (params.get("name") && nameInput) nameInput.value = params.get("name");

  const pickerEl = document.getElementById("picker-map");
  if (pickerEl) {
    const initLat = parseFloat(latInput.value) || 12.9177;
    const initLon = parseFloat(lonInput.value) || 77.6238;
    const map = L.map("picker-map").setView([initLat, initLon], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    const marker = L.marker([initLat, initLon]).addTo(map);
    map.on("click", (e) => {
      latInput.value = e.latlng.lat.toFixed(6);
      lonInput.value = e.latlng.lng.toFixed(6);
      marker.setLatLng(e.latlng);
    });
  }

  document.getElementById("fetch-weather-btn")?.addEventListener("click", async () => {
    const lat = latInput.value;
    const lon = lonInput.value;
    const res = await fetch(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
    const data = await res.json();
    const note = document.getElementById("weather-status");
    if (data.mode === "live" && data.weather_condition) {
      document.getElementById("weather_condition").value = data.weather_condition;
      document.getElementById("visibility_km").value = data.visibility_km;
      if (note) note.textContent = `Live weather applied (${data.raw_condition}, ${data.temperature_c}C).`;
    } else if (note) {
      note.textContent = data.message || data.error || "Manual weather selection active.";
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      location_name: nameInput.value,
      latitude: parseFloat(latInput.value),
      longitude: parseFloat(lonInput.value),
      weather_condition: document.getElementById("weather_condition").value,
      road_condition: document.getElementById("road_condition").value,
      traffic_density: document.getElementById("traffic_density").value,
      time_of_day: document.getElementById("time_of_day").value,
      road_type: document.getElementById("road_type").value,
      visibility_km: parseFloat(document.getElementById("visibility_km").value),
      day_of_week: document.getElementById("day_of_week").value,
      speed_limit: parseInt(document.getElementById("speed_limit").value, 10),
    };

    const res = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      showToastMessage("prediction-alert", json.error || "Validation failed.", "error");
      return;
    }
    window.location.href = `/result/${json.id}`;
  });
})();
