import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import { useTrip } from '../context/TripContext';
import { History, Navigation, RefreshCw, ArrowRight } from 'lucide-react';

export default function TripHistoryPage() {
  const navigate = useNavigate();
  const { tripHistory, refreshHistory, loadPastTrip, loading } = useTrip();

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Trip History"
        subtitle="Saved trip analyses persisted in SQLite/PostgreSQL database with one-click reopening"
      />

      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-6xl w-full mx-auto">
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <History className="w-4 h-4 text-slate-500" />
              <h3 className="font-bold text-slate-900 text-sm">
                Persisted Analyses Records ({tripHistory.length})
              </h3>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={refreshHistory}
                disabled={loading}
                className="inline-flex items-center px-2.5 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50 text-slate-600 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>

              <button
                type="button"
                onClick={() => navigate('/plan')}
                className="inline-flex items-center px-3 py-1 text-xs font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 transition"
              >
                + Plan New Trip
              </button>
            </div>
          </div>

          {tripHistory.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              <History className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-700">No trip records found in database.</p>
              <p className="mt-1 text-slate-400">Generate a route in the Trip Planner to save your first corridor analysis.</p>
              <button
                onClick={() => navigate('/plan')}
                className="mt-3 px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded shadow-xs"
              >
                Plan a Trip
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-100">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">ID / Date</th>
                    <th className="px-4 py-3">Origin</th>
                    <th className="px-4 py-3">Destination</th>
                    <th className="px-4 py-3">Load Weight</th>
                    <th className="px-4 py-3">Interval</th>
                    <th className="px-4 py-3">Recommendation</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tripHistory.map((trip) => (
                    <tr key={trip.id} className="hover:bg-slate-50/50 transition">
                      <td className="px-4 py-3 text-slate-500 font-mono">
                        <span className="font-semibold text-slate-800">#{trip.id}</span>
                        <span className="block text-[10px] text-slate-400">
                          {new Date(trip.created_at).toLocaleDateString()} {new Date(trip.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 max-w-xs truncate">{trip.origin}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900 max-w-xs truncate">{trip.destination}</td>
                      <td className="px-4 py-3 font-mono">{Number(trip.load_weight_lbs).toLocaleString()} lbs</td>
                      <td className="px-4 py-3 font-mono">Every {trip.checkpoint_interval_miles || trip.interval_miles} mi</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          trip.all_routes_unsafe
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {trip.all_routes_unsafe ? 'Unsafe' : trip.recommended_route_name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await loadPastTrip(trip);
                            navigate('/route-analysis');
                          }}
                          className="px-3 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
                        >
                          Reopen Analysis
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
