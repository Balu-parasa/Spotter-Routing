import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import RouteMap from '../components/map/RouteMap';
import ForecastSlider from '../components/analysis/ForecastSlider';
import { useTrip } from '../context/TripContext';
import { getDynamicCheckpointsForHour } from '../utils/dynamicRiskCalculator';
import {
  Route,
  Navigation,
  ShieldCheck,
  AlertTriangle,
  Clock,
  TrendingDown,
  TrendingUp,
  CheckCircle2,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';

export default function RouteAnalysisPage() {
  const navigate = useNavigate();
  const {
    analysisResult,
    selectedRoute,
    selectedRouteId,
    setSelectedRouteId,
    selectedHourOffset
  } = useTrip();

  // Compute dynamic checkpoints for the selected route at current forecast slider hour
  const dynamicRoutes = useMemo(() => {
    if (!analysisResult?.routes) return [];
    const loadWeight = analysisResult?.trip_inputs?.load_weight_lbs ?? 35000;
    const forecastMatrix = analysisResult?.corridor_forecast_matrix;
    return analysisResult.routes.map((r) => {
      const dynCheckpoints = getDynamicCheckpointsForHour(
        r.checkpoints,
        forecastMatrix,
        selectedHourOffset,
        loadWeight
      );
      return {
        ...r,
        checkpoints: dynCheckpoints,
      };
    });
  }, [analysisResult, selectedHourOffset]);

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

  const { recommendation = {}, trip_inputs = {}, routing_metadata = {} } = analysisResult;
  const routes = dynamicRoutes;
  const originName = trip_inputs?.origin?.name || trip_inputs?.origin?.label || 'Origin';
  const destName = trip_inputs?.destination?.name || trip_inputs?.destination?.label || 'Destination';
  const loadWeightFormatted = Number(trip_inputs?.load_weight_lbs ?? 35000).toLocaleString();

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Route Analysis & Comparison"
        subtitle={`Corridor analysis: ${originName} → ${destName} • ${loadWeightFormatted} lbs load`}
      />

      <main className="flex-1 p-6 space-y-6 max-w-6xl w-full mx-auto">
        {/* Recommendation Banner */}
        <div className={`p-4 rounded-lg border shadow-xs ${
          recommendation?.all_routes_unsafe
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
        }`}>
          <div className="flex items-start space-x-3">
            {recommendation?.all_routes_unsafe ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider">
                  {recommendation?.all_routes_unsafe ? 'Mandatory Dispatch Restriction' : 'Recommended Route'}
                </span>
                {!recommendation?.all_routes_unsafe && recommendation?.recommended_route_name && (
                  <span className="bg-emerald-200 text-emerald-900 text-[10px] font-bold px-2 py-0.5 rounded">
                    {recommendation.recommended_route_name}
                  </span>
                )}
              </div>
              <p className="text-xs mt-1 leading-relaxed">{recommendation?.recommendation_reason || 'Route evaluation complete.'}</p>
            </div>
          </div>
        </div>

        {/* API Alternative Routes Availability Notice (if fewer than 3 distinct paths exist) */}
        {routes.length < 3 && (
          <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 text-xs text-blue-900 flex items-start space-x-2.5">
            <Route className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-blue-950">
                Corridor Notice: {routes.length === 1 ? 'Single Viable Freight Route (1 Route Available)' : '2 Viable Freight Routes Available'}
              </span>
              <p className="mt-0.5 text-[11px] text-blue-800 leading-relaxed">
                {routing_metadata?.notice || `OpenRouteService returned ${routes.length} heavy-vehicle route option(s) for this specific corridor. The local road network does not possess additional distinct parallel highways suitable for heavy freight. In accordance with system guidelines, alternative routes are never artificially duplicated or faked.`}
              </p>
            </div>
          </div>
        )}

        {/* 0-48 Hour Forecast Slider */}
        <ForecastSlider />

        {/* Interactive Leaflet Map with Dynamic Route Data */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Corridor Map &amp; Checkpoints {selectedHourOffset > 0 ? `(Forecast: +${selectedHourOffset}h Departure Offset)` : '(Baseline: Estimated Arrival Times)'}
            </h3>
            <span className="text-xs text-slate-500">
              Click any route to highlight • Click markers to view weather &amp; risk
            </span>
          </div>

          <RouteMap
            routes={dynamicRoutes}
            selectedRouteId={selectedRouteId}
            onSelectRoute={(id) => setSelectedRouteId(id)}
            loadWeightLbs={trip_inputs.load_weight_lbs}
          />
        </div>

        {/* Alternative Route Cards */}
        <div>
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
            {dynamicRoutes.length === 1 ? 'Corridor Route Option (1 Available)' : `Alternative Route Options (${dynamicRoutes.length} Available)`}
          </h3>

          <div className={`grid grid-cols-1 ${dynamicRoutes.length === 1 ? 'max-w-md' : dynamicRoutes.length === 2 ? 'md:grid-cols-2 max-w-3xl' : 'md:grid-cols-3'} gap-4`}>
            {dynamicRoutes.map((r) => {
              const isSelected = r.route_id === selectedRouteId;
              const isRec = r.is_recommended;
              const sum = r.risk_summary || {};
              const breakdown = sum.risk_breakdown_percentages || {
                low: 100,
                moderate: 0,
                high: 0,
                severe: 0,
                no_travel: 0,
              };

              return (
                <div
                  key={r.route_id}
                  onClick={() => setSelectedRouteId(r.route_id)}
                  className={`cursor-pointer bg-white rounded-lg border p-4 transition shadow-xs flex flex-col justify-between ${
                    isSelected
                      ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-slate-900 text-sm">{r.name}</span>
                      {isRec && (
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                          Recommended
                        </span>
                      )}
                      {sum.is_safe === false && (
                        <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded">
                          No Travel
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 mb-3">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Distance:</span>
                        <span className="font-semibold text-slate-800">{r.distance_miles} mi</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Duration:</span>
                        <span className="font-semibold text-slate-800">{r.duration_formatted}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Severe Miles:</span>
                        <span className={`font-semibold ${(sum.severe_risk_miles || 0) > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                          {sum.severe_risk_miles ?? 0} mi
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">High Risk Miles:</span>
                        <span className={`font-semibold ${(sum.high_risk_miles || 0) > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
                          {sum.high_risk_miles ?? 0} mi
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Average Risk:</span>
                        <span className="font-semibold text-slate-800">{sum.average_risk ?? '1.0'} / 4.0</span>
                      </div>
                    </div>

                    {/* Proportional Risk Bar */}
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex mb-2">
                      <div style={{ width: `${breakdown.low ?? 0}%` }} className="bg-emerald-500 h-full" title={`Low: ${sum.low_risk_miles ?? 0} mi`} />
                      <div style={{ width: `${breakdown.moderate ?? 0}%` }} className="bg-amber-400 h-full" title={`Moderate: ${sum.moderate_risk_miles ?? 0} mi`} />
                      <div style={{ width: `${breakdown.high ?? 0}%` }} className="bg-orange-500 h-full" title={`High: ${sum.high_risk_miles ?? 0} mi`} />
                      <div style={{ width: `${breakdown.severe ?? 0}%` }} className="bg-rose-500 h-full" title={`Severe: ${sum.severe_risk_miles ?? 0} mi`} />
                      <div style={{ width: `${breakdown.no_travel ?? 0}%` }} className="bg-rose-950 h-full" title={`No Travel: ${sum.no_travel_miles ?? 0} mi`} />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">{r.checkpoints_count} checkpoints</span>
                    <span className={`font-semibold ${isSelected ? 'text-blue-600' : 'text-slate-500'}`}>
                      {isSelected ? '● Active Selection' : 'Click to View'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Lexicographical Comparison Table */}
        {recommendation.comparisons && recommendation.comparisons.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">
              Lexicographical Comparison vs Recommended Route
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-100">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Alternative</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Severe Exposure Delta</th>
                    <th className="px-3 py-2">High Exposure Delta</th>
                    <th className="px-3 py-2">Average Risk Delta</th>
                    <th className="px-3 py-2">Travel Time Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recommendation.comparisons.map((c, i) => (
                    <tr key={i} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{c.name}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          c.is_safe ? 'bg-slate-100 text-slate-700' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{c.severe_miles_difference}</td>
                      <td className="px-3 py-2.5 font-mono">{c.high_miles_difference}</td>
                      <td className="px-3 py-2.5 font-mono">{c.average_risk_difference}</td>
                      <td className="px-3 py-2.5 font-mono">{c.time_difference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
