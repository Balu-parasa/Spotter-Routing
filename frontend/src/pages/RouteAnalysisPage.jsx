import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import { useTrip } from '../context/TripContext';
import { Route, Navigation, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function RouteAnalysisPage() {
  const navigate = useNavigate();
  const { analysisResult, selectedRoute, selectedRouteId, setSelectedRouteId } = useTrip();

  if (!analysisResult) {
    return (
      <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
        <Header title="Route Analysis" subtitle="Alternative corridor comparison and risk assessment" />
        <main className="flex-1 p-8 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
            <Route className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Active Trip Analysis</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
            Please plan a trip to view alternative routes, interactive map checkpoints, and risk analysis.
          </p>
          <button
            onClick={() => navigate('/plan')}
            className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
          >
            <Navigation className="w-3.5 h-3.5 mr-1.5" />
            Plan a Trip Now
          </button>
        </main>
      </div>
    );
  }

  const { recommendation, routes } = analysisResult;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Route Analysis &amp; Comparison"
        subtitle={`Comparing ${routes.length} alternative corridor(s) for ${analysisResult.trip_inputs.origin.name} → ${analysisResult.trip_inputs.destination.name}`}
      />

      <main className="flex-1 p-6 space-y-6 max-w-6xl w-full mx-auto">
        {/* Recommendation Banner */}
        <div className={`p-4 rounded-lg border shadow-xs ${
          recommendation.all_routes_unsafe
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
        }`}>
          <div className="flex items-start space-x-3">
            {recommendation.all_routes_unsafe ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  {recommendation.all_routes_unsafe ? 'Dispatch Warning' : 'Recommended Route Selection'}
                </span>
                {!recommendation.all_routes_unsafe && (
                  <span className="bg-emerald-200 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                    {recommendation.recommended_route_name}
                  </span>
                )}
              </div>
              <p className="text-xs mt-1 leading-relaxed">{recommendation.recommendation_reason}</p>
            </div>
          </div>
        </div>

        {/* Route Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {routes.map((r) => {
            const isSelected = r.route_id === selectedRouteId;
            const isRec = r.is_recommended;
            return (
              <div
                key={r.route_id}
                onClick={() => setSelectedRouteId(r.route_id)}
                className={`cursor-pointer bg-white rounded-lg border p-4 transition shadow-xs ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900 text-sm">{r.name}</span>
                  {isRec && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                      Safest Choice
                    </span>
                  )}
                  {!r.risk_summary.is_safe && (
                    <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded">
                      Unsafe
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Distance:</span>
                    <span className="font-semibold text-slate-800">{r.distance_miles} mi</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Est. Travel Time:</span>
                    <span className="font-semibold text-slate-800">{r.duration_formatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Severe Miles:</span>
                    <span className={`font-semibold ${r.risk_summary.severe_risk_miles > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {r.risk_summary.severe_risk_miles} mi
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">High Risk Miles:</span>
                    <span className={`font-semibold ${r.risk_summary.high_risk_miles > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
                      {r.risk_summary.high_risk_miles} mi
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Average Risk Score:</span>
                    <span className="font-semibold text-slate-800">{r.risk_summary.average_risk} / 4.0</span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{r.checkpoints_count} checkpoints</span>
                  <span className="text-blue-600 font-semibold">{isSelected ? 'Active View' : 'Select'}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Phase 10 Interactive Map Placeholder notice */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs text-center">
          <div className="py-6">
            <Route className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <h4 className="font-bold text-slate-900 text-sm">Interactive Route Map Container</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Active route geometry loaded with {selectedRoute?.checkpoints_count || 0} sampled checkpoints.
              Full Leaflet map rendering with risk polylines and popups will be connected in Phase 10.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
