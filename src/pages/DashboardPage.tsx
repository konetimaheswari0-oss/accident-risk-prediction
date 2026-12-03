import { useEffect, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { AppPage, DashboardResponse, PredictionRecord } from '../types';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

interface DashboardPageProps {
  onNavigate: (page: AppPage) => void;
  onViewPrediction: (record: PredictionRecord) => void;
}

export function DashboardPage({ onNavigate, onViewPrediction }: DashboardPageProps) {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const distCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const weatherCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const roadCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) throw new Error('Unable to load dashboard analytics.');
      const json = (await res.json()) as DashboardResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected dashboard error.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    if (!data) return;

    const charts: Chart[] = [];

    // 1. Accident Risk Distribution (Doughnut)
    if (distCanvasRef.current) {
      const order = ['Low Risk', 'Medium Risk', 'High Risk'];
      const map = new Map(data.charts.accident_distribution.map((d) => [d.label, d.count]));
      charts.push(
        new Chart(distCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels: order,
            datasets: [
              {
                data: order.map((k) => map.get(k) || 0),
                backgroundColor: ['#16A34A', '#D97706', '#DC2626'],
                borderWidth: 2,
                borderColor: '#FFFFFF',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { boxWidth: 12, padding: 14 } },
            },
          },
        })
      );
    }

    // 2. Weather-wise Accident Analysis (Bar)
    if (weatherCanvasRef.current) {
      charts.push(
        new Chart(weatherCanvasRef.current, {
          type: 'bar',
          data: {
            labels: data.charts.weather_analysis.map((d) => d.label),
            datasets: [
              {
                label: 'Accident Records',
                data: data.charts.weather_analysis.map((d) => d.count),
                backgroundColor: '#0B1528',
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: true, grid: { color: 'rgba(15,23,42,0.06)' } },
              x: { grid: { display: false } },
            },
          },
        })
      );
    }

    // 3. Time-of-Day Analysis (Bar)
    if (timeCanvasRef.current) {
      const timeOrder = ['Morning', 'Afternoon', 'Evening', 'Night'];
      const map = new Map(data.charts.time_analysis.map((d) => [d.label, d.count]));
      charts.push(
        new Chart(timeCanvasRef.current, {
          type: 'bar',
          data: {
            labels: timeOrder,
            datasets: [
              {
                label: 'Incidents',
                data: timeOrder.map((t) => map.get(t) || 0),
                backgroundColor: ['#334155', '#475569', '#D97706', '#DC2626'],
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: true, grid: { color: 'rgba(15,23,42,0.06)' } },
              x: { grid: { display: false } },
            },
          },
        })
      );
    }

    // 4. Road-type Accident Analysis (Horizontal Bar)
    if (roadCanvasRef.current) {
      charts.push(
        new Chart(roadCanvasRef.current, {
          type: 'bar',
          data: {
            labels: data.charts.road_type_analysis.map((d) => d.label),
            datasets: [
              {
                label: 'Incidents',
                data: data.charts.road_type_analysis.map((d) => d.count),
                backgroundColor: ['#1E3A5F', '#3B5B84', '#64748B'],
                borderRadius: 6,
              },
            ],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { beginAtZero: true, grid: { color: 'rgba(15,23,42,0.06)' } },
              y: { grid: { display: false } },
            },
          },
        })
      );
    }

    return () => {
      charts.forEach((c) => c.destroy());
    };
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 bg-white rounded-xl border border-slate-200 animate-pulse p-4"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
          <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-8 text-center space-y-3">
        <p className="text-sm font-medium text-red-700">{error || 'Dashboard unavailable'}</p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1528] text-white text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const kpiCards = [
    { label: 'Historical Records', value: data.kpis.total_accidents, tone: 'text-slate-900' },
    { label: 'Total Predictions', value: data.kpis.total_predictions, tone: 'text-slate-900' },
    { label: 'Low-Risk Predictions', value: data.kpis.low_risk_predictions, tone: 'text-emerald-700' },
    { label: 'Medium-Risk Predictions', value: data.kpis.medium_risk_predictions, tone: 'text-amber-700' },
    { label: 'High-Risk Predictions', value: data.kpis.high_risk_predictions, tone: 'text-red-700' },
    { label: 'Identified Hotspots', value: data.kpis.identified_hotspots, tone: 'text-[#0B1528]' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Safety Analytics Overview</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Live SQLite metrics across synthetic historical incidents, DBSCAN clusters, and saved predictions
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* 6 KPI Metric Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between space-y-2"
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className={`text-2xl font-bold font-mono-tabular ${kpi.tone}`}>{kpi.value}</p>
          </div>
        ))}
      </section>

      {/* Chart.js Interactive Visualizations */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Historical Accident Risk Distribution
            </h3>
            <p className="text-xs text-slate-500">Breakdown by derived severity tier</p>
          </div>
          <div className="h-64 relative">
            <canvas ref={distCanvasRef} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Weather-Wise Accident Analysis
            </h3>
            <p className="text-xs text-slate-500">Incident counts across atmospheric conditions</p>
          </div>
          <div className="h-64 relative">
            <canvas ref={weatherCanvasRef} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Time-of-Day Accident Analysis
            </h3>
            <p className="text-xs text-slate-500">Temporal distribution across daily driving windows</p>
          </div>
          <div className="h-64 relative">
            <canvas ref={timeCanvasRef} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Road-Type Accident Analysis
            </h3>
            <p className="text-xs text-slate-500">Comparison across Highway, Urban, and Rural corridors</p>
          </div>
          <div className="h-64 relative">
            <canvas ref={roadCanvasRef} />
          </div>
        </div>
      </section>

      {/* Recent Prediction Records */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Prediction Records</h3>
            <p className="text-xs text-slate-500">Latest model evaluations persisted in SQLite</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1528] hover:underline whitespace-nowrap"
          >
            <span>View Full History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {data.recent_predictions.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">No predictions saved yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="px-4 py-2 rounded-lg bg-[#0B1528] text-white text-xs font-medium"
            >
              Run First Prediction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4">Conditions</th>
                  <th className="py-2.5 px-4">Coordinates</th>
                  <th className="py-2.5 px-4">Risk Category</th>
                  <th className="py-2.5 px-4 text-right">Relative Score</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.recent_predictions.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {row.location_name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {row.weather_condition} · {row.road_condition} · {row.traffic_density} traffic
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500">
                      {row.latitude.toFixed(4)}, {row.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-4">
                      <RiskBadge category={row.risk_category} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {row.risk_score}/100
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onViewPrediction(row)}
                        className="text-xs font-medium text-[#0B1528] hover:underline"
                      >
                        Details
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
