import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { DashboardResponse } from '../types';

export function AboutPage() {
  const [metrics, setMetrics] = useState<DashboardResponse['model_metrics'] | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d: DashboardResponse) => setMetrics(d.model_metrics))
      .catch(() => setMetrics(null));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          About the Project &amp; ML Methodology
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Architecture, validation methodology, dataset transparency, and academic limitations
        </p>
      </div>

      {/* Overview + GIS Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">
            Educational Decision-Support Architecture
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            The AI-Based Road Accident Risk Prediction and Hotspot Detection System integrates
            geospatial data engineering, Random Forest classification, DBSCAN density clustering,
            and interactive OpenStreetMap visualization into a unified academic engineering
            application.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            To avoid the common modeling pitfall of training a risk classifier strictly on
            accident-only rows, the training dataset contains 720 balanced location-time
            observations spanning both observed incidents and non-accident exposure periods across
            10 road corridors. Validation uses 5-fold location-grouped cross-validation so held-out
            corridors never leak spatial proximity into training splits.
          </p>
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F4F6F9]">
              <p className="font-semibold text-slate-900">Random Forest Classifier</p>
              <p className="text-slate-600 mt-1">
                25 Gini-impurity decision trees predicting Low, Medium, and High relative risk
                classes alongside a 0–100 relative risk index.
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F4F6F9]">
              <p className="font-semibold text-slate-900">DBSCAN Spatial Clustering</p>
              <p className="text-slate-600 mt-1">
                Haversine-metric clustering over historical coordinates to uncover dense incident
                zones separately from point risk inference.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 min-h-[240px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/about_gis_analysis_1796282934141.jpg"
              alt="Isometric geospatial street network and cluster visualization"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <Layers className="w-8 h-8 text-slate-500 mb-2" />
              <p className="text-xs font-medium text-slate-600">
                Geospatial Topographic Cluster Grid
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Live Location-Grouped Validation Metrics */}
      {metrics && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Model Evaluation ({metrics.validation_strategy})
              </h3>
              <p className="text-xs text-slate-500">{metrics.dataset_notice}</p>
            </div>
            <span className="text-xs font-mono-tabular text-slate-600">
              Observations: {metrics.total_observations}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Accuracy</p>
              <p className="text-xl font-bold font-mono-tabular text-slate-900">
                {(metrics.accuracy * 100).toFixed(2)}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Macro Precision</p>
              <p className="text-xl font-bold font-mono-tabular text-slate-900">
                {(metrics.macro_precision * 100).toFixed(2)}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Macro Recall</p>
              <p className="text-xl font-bold font-mono-tabular text-slate-900">
                {(metrics.macro_recall * 100).toFixed(2)}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#F4F6F9]">
              <p className="text-xs text-slate-500">Macro F1-Score</p>
              <p className="text-xl font-bold font-mono-tabular text-slate-900">
                {(metrics.macro_f1 * 100).toFixed(2)}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-600 mb-2">
                Confusion Matrix (Rows: True · Cols: Predicted)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="p-2 border border-slate-200 text-left">True \ Pred</th>
                      {metrics.labels.map((lbl) => (
                        <th key={lbl} className="p-2 border border-slate-200 text-right">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.confusion_matrix.map((row, rIdx) => (
                      <tr key={metrics.labels[rIdx]}>
                        <td className="p-2 border border-slate-200 font-medium text-slate-800">
                          {metrics.labels[rIdx]}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`p-2 border border-slate-200 text-right font-mono-tabular ${
                              rIdx === cIdx ? 'bg-emerald-50 font-bold text-emerald-900' : ''
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-600 mb-2">
                Top Feature Importances (Gini Reduction)
              </h4>
              <div className="space-y-2">
                {Object.entries(metrics.feature_importances)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 6)
                  .map(([feat, imp]) => (
                    <div key={feat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono-tabular text-slate-700">{feat}</span>
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {(imp * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0B1528] rounded-full"
                          style={{ width: `${Math.min(100, imp * 320)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Limitations */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
        <h3 className="text-base font-bold text-slate-900">Scope &amp; Limitations</h3>
        <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1.5">
          <li>
            All historical accident records and location-time observations included in the bundle
            are synthetic educational data; real-world deployment requires local municipal crash
            registries and exposure traffic counts.
          </li>
          <li>
            The 0–100 relative risk score indicates comparative risk tiering within the synthetic
            model and should not be interpreted as an exact accident probability.
          </li>
          <li>
            Live weather lookup is optional via <span className="font-mono-tabular">OPENWEATHER_API_KEY</span>;
            manual atmospheric selection remains fully operational when no key is provided.
          </li>
        </ul>
      </section>
    </div>
  );
}
