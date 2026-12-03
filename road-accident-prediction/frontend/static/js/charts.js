(function () {
  const distEl = document.getElementById("chart-distribution");
  if (!distEl) return;

  fetch("/api/dashboard")
    .then((r) => r.json())
    .then((data) => {
      document.getElementById("kpi-accidents").textContent = data.kpis.total_accidents;
      document.getElementById("kpi-predictions").textContent = data.kpis.total_predictions;
      document.getElementById("kpi-low").textContent = data.kpis.low_risk_predictions;
      document.getElementById("kpi-medium").textContent = data.kpis.medium_risk_predictions;
      document.getElementById("kpi-high").textContent = data.kpis.high_risk_predictions;
      document.getElementById("kpi-hotspots").textContent = data.kpis.identified_hotspots;

      const distMap = new Map(data.charts.accident_distribution.map((x) => [x.label, x.count]));
      new Chart(distEl, {
        type: "doughnut",
        data: {
          labels: ["Low Risk", "Medium Risk", "High Risk"],
          datasets: [
            {
              data: ["Low Risk", "Medium Risk", "High Risk"].map((k) => distMap.get(k) || 0),
              backgroundColor: ["#16A34A", "#D97706", "#DC2626"],
            },
          ],
        },
      });

      new Chart(document.getElementById("chart-weather"), {
        type: "bar",
        data: {
          labels: data.charts.weather_analysis.map((x) => x.label),
          datasets: [
            {
              label: "Incidents",
              data: data.charts.weather_analysis.map((x) => x.count),
              backgroundColor: "#0B1528",
            },
          ],
        },
      });

      new Chart(document.getElementById("chart-time"), {
        type: "bar",
        data: {
          labels: data.charts.time_analysis.map((x) => x.label),
          datasets: [
            {
              label: "Incidents",
              data: data.charts.time_analysis.map((x) => x.count),
              backgroundColor: "#D97706",
            },
          ],
        },
      });

      new Chart(document.getElementById("chart-road"), {
        type: "bar",
        data: {
          labels: data.charts.road_type_analysis.map((x) => x.label),
          datasets: [
            {
              label: "Incidents",
              data: data.charts.road_type_analysis.map((x) => x.count),
              backgroundColor: "#1E3A5F",
            },
          ],
        },
      });
    });
})();
