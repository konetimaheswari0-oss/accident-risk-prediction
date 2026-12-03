import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { AppPage, PredictionRecord, SelectedLocationTransfer } from '../types';

interface ResultPageProps {
  record: PredictionRecord | null;
  onNavigate: (page: AppPage) => void;
  onViewOnMap: (loc: SelectedLocationTransfer) => void;
}

export function ResultPage({ record, onNavigate, onViewOnMap }: ResultPageProps) {
  if (!record) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-4">
        <p className="text-sm text-slate-600">
          No prediction result is currently selected. Run a new prediction or choose one from
          History.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="px-4 py-2 rounded-lg bg-[#0B1528] text-white text-sm font-medium"
          >
            Run Prediction
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium"
          >
            View History
          </button>
        </div>
      </div>
    );
  }

  const barColor =
    record.risk_category === 'High Risk'
      ? 'bg-red-600'
      : record.risk_category === 'Medium Risk'
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  const scoreTone =
    record.risk_category === 'High Risk'
      ? 'text-red-700'
      : record.risk_category === 'Medium Risk'
        ? 'text-amber-700'
        : 'text-emerald-700';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Prediction History</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              onViewOnMap({
                latitude: record.latitude,
                longitude: record.longitude,
                location_name: record.location_name,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1528] hover:bg-slate-800 text-white text-sm font-medium"
          >
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>View Location on Map</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            <span>New Prediction</span>
          </button>
        </div>
      </div>

      {/* Primary Result Summary */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold text-slate-900">{record.location_name}</h2>
              <RiskBadge category={record.risk_category} size="md" />
            </div>
            <p className="text-xs sm:text-sm font-mono-tabular text-slate-500">
              Coordinates: {record.latitude.toFixed(6)}, {record.longitude.toFixed(6)} · Prediction #
              {record.id} · {record.created_at}
            </p>
          </div>

          <div className="md:text-right shrink-0">
            <p className="text-xs font-medium text-slate-500">Relative Risk Score</p>
            <p className={`text-4xl font-bold font-mono-tabular ${scoreTone}`}>
              {record.risk_score}
              <span className="text-base font-normal text-slate-400"> / 100</span>
            </p>
          </div>
        </div>

        {/* Relative Score Bar */}
        <div className="space-y-2">
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.min(100, Math.max(4, record.risk_score))}%` }}
            />
          </div>
          <p className="text-xs text-slate-500">
            Relative risk index (0–100) computed by the Random Forest model using synthetic
            educational observations. This is an analytical estimate, not a real-world accident
            probability.
          </p>
        </div>

        {/* Input Conditions Grid */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-500 mb-3">Evaluated Conditions</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Weather</p>
              <p className="font-semibold text-slate-900">{record.weather_condition}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Road Surface</p>
              <p className="font-semibold text-slate-900">{record.road_condition}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Traffic Density</p>
              <p className="font-semibold text-slate-900">{record.traffic_density}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Time &amp; Day</p>
              <p className="font-semibold text-slate-900">
                {record.time_of_day} · {record.day_of_week}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Road &amp; Speed</p>
              <p className="font-semibold text-slate-900 font-mono-tabular">
                {record.road_type} · {record.speed_limit} km/h
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Visibility</p>
              <p className="font-semibold text-slate-900 font-mono-tabular">
                {record.visibility_km} km
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F6F9] sm:col-span-2">
              <p className="text-xs text-slate-500">Historical Proximity (1.5 km radius)</p>
              <p className="font-semibold text-slate-900 font-mono-tabular">
                {record.historical_frequency} synthetic historical incidents
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contributing Factors & Safety Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#0B1528]" />
            <h3 className="text-base font-bold text-slate-900">Contributing Risk Factors</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {Array.isArray(record.contributing_factors) &&
              record.contributing_factors.map((item, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{item.factor}</p>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded ${
                        item.impact === 'High'
                          ? 'bg-red-50 text-red-700'
                          : item.impact === 'Moderate'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.impact} Impact
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{item.detail}</p>
                </div>
              ))}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">Road Safety Recommendations</h3>
          </div>
          <ul className="space-y-3">
            {Array.isArray(record.safety_recommendations) &&
              record.safety_recommendations.map((rec, idx) => (
                <li
                  key={idx}
                  className="p-3.5 rounded-lg bg-[#F4F6F9] border border-slate-200/70 text-sm text-slate-800 leading-relaxed"
                >
                  {rec}
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
