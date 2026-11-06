import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import { useTrip } from '../context/TripContext';
import {
  Navigation,
  Route,
  ShieldCheck,
  CloudLightning,
  Clock,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  History
} from 'lucide-react';

export default function OverviewPage() {
  const navigate = useNavigate();
  const { analysisResult, tripHistory, loadPastTrip } = useTrip();

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Fleet Overview"
        subtitle="Weather-aware freight safety routing and corridor risk assessment"
      />

      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-6xl w-full mx-auto">
        {/* Welcome CTA Banner */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
              Spotter Assessment System
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-2">
              Ready to analyze alternative heavy vehicle routes?
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-xl">
              Generates up to 3 alternative corridors via OpenRouteService, calculates checkpoint ETAs, samples real hourly weather from Open-Meteo, and recommends the safest path using lexicographic risk ordering.
            </p>
          </div>

          <button
            onClick={() => navigate('/plan')}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm transition flex-shrink-0"
          >
            <Navigation className="w-4 h-4 mr-2" />
            Plan New Trip
          </button>
        </div>

        {/* System Capabilities Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold text-slate-700">Routing Profile</span>
              <Route className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">Heavy Goods (HGV)</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Supports 3 alternative paths with truck road geometry constraints.
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold text-slate-700">Weather Forecast</span>
              <CloudLightning className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-lg font-bold text-slate-900">Hourly Open-Meteo</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Wind speed, rain, and snow sampled at exact checkpoint arrival times.
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold text-slate-700">Load Weight Rules</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">30k &amp; 40k Thresholds</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Automatic risk escalation for heavy freight in high and severe winds.
            </p>
          </div>

          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold text-slate-700">Recommendation</span>
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-lg font-bold text-slate-900">Lexicographical</p>
            <p className="text-[11px] text-slate-500 mt-1">
              1. Fewest Severe → 2. Fewest High → 3. Lowest Avg Risk → 4. Time.
            </p>
          </div>
        </div>

        {/* Active Analysis Preview (if present) */}
        {analysisResult && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">Latest Route Analysis Active</h3>
              </div>
              <button
                onClick={() => navigate('/route-analysis')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center space-x-1"
              >
                <span>View Full Map &amp; Comparison</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-50 p-3 rounded border border-slate-200">
                <span className="text-slate-500 font-medium">Corridor</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {analysisResult.trip_inputs.origin.name} → {analysisResult.trip_inputs.destination.name}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded border border-slate-200">
                <span className="text-slate-500 font-medium">Recommended Route</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {analysisResult.recommendation.recommended_route_name || "None (All Unsafe)"}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded border border-slate-200">
                <span className="text-slate-500 font-medium">Alternative Options Generated</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {analysisResult.routes.length} Corridors Analyzed
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Recent Trip Analyses History */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center space-x-2">
              <History className="w-4 h-4 text-slate-500" />
              <h3 className="font-bold text-slate-900 text-sm">Recent Trip Analyses</h3>
            </div>
            <button
              onClick={() => navigate('/history')}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              View All History
            </button>
          </div>

          {tripHistory.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No recent trips analyzed yet. Click <strong>Plan New Trip</strong> above to analyze your first corridor.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {tripHistory.slice(0, 5).map((trip) => (
                <div key={trip.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {trip.origin} → {trip.destination}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(trip.created_at).toLocaleDateString()} • {Number(trip.load_weight_lbs).toLocaleString()} lbs • Every {trip.interval_miles} mi
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      trip.all_routes_unsafe
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {trip.all_routes_unsafe ? 'Unsafe' : trip.recommended_route_name}
                    </span>

                    <button
                      onClick={() => {
                        loadPastTrip(trip);
                        navigate('/route-analysis');
                      }}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50 font-medium transition"
                    >
                      Reopen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
