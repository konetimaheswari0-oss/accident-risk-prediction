import { useCallback, useEffect, useState } from 'react';
import { Eye, Search, Trash2 } from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { AppPage, PredictionRecord } from '../types';

interface HistoryPageProps {
  onViewPrediction: (record: PredictionRecord) => void;
  onNavigate: (page: AppPage) => void;
}

export function HistoryPage({ onViewPrediction, onNavigate }: HistoryPageProps) {
  const [records, setRecords] = useState<PredictionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (riskFilter !== 'All') params.set('risk', riskFilter);
      if (dateFilter) params.set('date', dateFilter);

      const res = await fetch(`/api/history?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as { records: PredictionRecord[] };
        setRecords(json.records);
      }
    } finally {
      setLoading(false);
    }
  }, [searchQ, riskFilter, dateFilter]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const handleDeleteOne = async (id: number) => {
    const res = await fetch(`/api/history/${id}`, { method: 'DELETE' });
    setPendingDeleteId(null);
    if (res.ok) {
      setStatusMessage(`Prediction #${id} deleted from SQLite history.`);
      void fetchHistory();
    }
  };

  const handleClearAll = async () => {
    const res = await fetch('/api/history', { method: 'DELETE' });
    setConfirmClearOpen(false);
    if (res.ok) {
      setStatusMessage('All prediction history records cleared.');
      void fetchHistory();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Prediction History</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Search, filter, inspect, or remove saved risk predictions stored in SQLite
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          disabled={records.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs sm:text-sm font-medium disabled:opacity-40 self-start sm:self-auto"
        >
          <Trash2 className="w-4 h-4" />
          <span>Clear History</span>
        </button>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Search Location
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Filter by corridor or junction name..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Risk Category
          </label>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="All">All Categories</option>
            <option value="Low Risk">Low Risk</option>
            <option value="Medium Risk">Medium Risk</option>
            <option value="High Risk">High Risk</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono-tabular bg-white"
          />
        </div>
      </section>

      {/* History Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading prediction history...
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">No matching prediction records found.</p>
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="px-4 py-2 rounded-lg bg-[#0B1528] text-white text-xs font-medium"
            >
              Create New Prediction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4">Coordinates</th>
                  <th className="py-2.5 px-4">Conditions</th>
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Risk Category</th>
                  <th className="py-2.5 px-4 text-right">Score</th>
                  <th className="py-2.5 px-4">Saved At</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500">
                      #{r.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{r.location_name}</td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500">
                      {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {r.weather_condition} · {r.road_condition} · {r.traffic_density}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{r.time_of_day}</td>
                    <td className="py-3 px-4">
                      <RiskBadge category={r.risk_category} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {r.risk_score}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
                      {r.created_at}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => onViewPrediction(r)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0B1528] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(r.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Single Delete Confirmation Modal */}
      {pendingDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Delete Prediction Record?</h3>
            <p className="text-sm text-slate-600">
              Remove Prediction #{pendingDeleteId} permanently from the SQLite database?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteOne(pendingDeleteId)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Clear All Prediction History?</h3>
            <p className="text-sm text-slate-600">
              This will permanently remove all saved prediction rows from SQLite. Historical
              accident records and DBSCAN hotspots will remain intact.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Clear All History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
