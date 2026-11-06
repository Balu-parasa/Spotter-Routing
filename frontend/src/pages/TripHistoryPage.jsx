import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import { useTrip } from '../context/TripContext';
import { History, Navigation, Trash2, ArrowRight } from 'lucide-react';

export default function TripHistoryPage() {
  const navigate = useNavigate();
  const { tripHistory, loadPastTrip } = useTrip();

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Trip History"
        subtitle="Saved trip analyses stored in local persistence"
      />

      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-6xl w-full mx-auto">
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Trip History Records ({tripHistory.length})</h3>
            <button
              onClick={() => navigate('/plan')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              + Plan New Trip
            </button>
          </div>

          {tripHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p>No trip records saved yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-100">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Date</th>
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
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(trip.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{trip.origin}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{trip.destination}</td>
                      <td className="px-4 py-3 font-mono">{Number(trip.load_weight_lbs).toLocaleString()} lbs</td>
                      <td className="px-4 py-3 font-mono">Every {trip.interval_miles} mi</td>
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
                          onClick={() => {
                            loadPastTrip(trip);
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
