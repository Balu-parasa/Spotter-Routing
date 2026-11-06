import React, { useMemo } from 'react';
import Header from '../components/layout/Header';
import ForecastSlider from '../components/analysis/ForecastSlider';
import { useTrip } from '../context/TripContext';
import { getDynamicCheckpointsForHour } from '../utils/dynamicRiskCalculator';
import { CloudSun, Wind, CloudRain, Snowflake, AlertCircle } from 'lucide-react';

export default function WeatherAnalysisPage() {
  const {
    analysisResult,
    selectedRoute,
    selectedHourOffset
  } = useTrip();

  const dynamicCheckpoints = useMemo(() => {
    if (!selectedRoute?.checkpoints || !analysisResult?.corridor_forecast_matrix) {
      return selectedRoute?.checkpoints || [];
    }
    return getDynamicCheckpointsForHour(
      selectedRoute.checkpoints,
      analysisResult.corridor_forecast_matrix,
      selectedHourOffset,
      analysisResult.trip_inputs.load_weight_lbs
    );
  }, [selectedRoute, analysisResult, selectedHourOffset]);

  if (!analysisResult) {
    return (
      <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
        <Header title="Weather Analysis" subtitle="Corridor weather checkpoints and forecast slider" />
        <main className="flex-1 p-8 flex flex-col items-center justify-center text-center">
          <CloudSun className="w-12 h-12 text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-900">No Weather Data Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            Please plan a trip to inspect hourly weather checkpoints along the corridor.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Weather Analysis &amp; Corridor Timeline"
        subtitle={`Sampled hourly weather for ${selectedRoute?.name || 'Selected Route'} (${dynamicCheckpoints.length} checkpoints)`}
      />

      <main className="flex-1 p-6 space-y-6 max-w-6xl w-full mx-auto">
        {/* Forecast Timeline Slider */}
        <ForecastSlider />

        {/* Checkpoint Weather Table */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Checkpoint Weather Conditions {selectedHourOffset > 0 ? `(+${selectedHourOffset}h Forecast Offset)` : '(Arrival Time ETA)'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Displays exact wind, rain, and snow rates and the corresponding load-adjusted risk.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded">
              Open-Meteo Hourly Feed
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-100">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Checkpoint</th>
                  <th className="px-4 py-3">Distance</th>
                  <th className="px-4 py-3">Est. Arrival / Forecast</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Wind Speed</th>
                  <th className="px-4 py-3">Precipitation</th>
                  <th className="px-4 py-3">Risk Level</th>
                  <th className="px-4 py-3">Risk Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dynamicCheckpoints.map((cp) => {
                  const w = cp.weather || {};
                  const r = cp.risk || {};
                  return (
                    <tr key={cp.checkpoint_id} className="hover:bg-slate-50/50 transition">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {cp.is_origin ? 'Origin' : cp.is_destination ? 'Destination' : cp.checkpoint_id}
                      </td>
                      <td className="px-4 py-3 font-mono">{cp.distance_miles} mi</td>
                      <td className="px-4 py-3 text-slate-600">
                        {selectedHourOffset > 0 && w.forecast_time
                          ? new Date(w.forecast_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })
                          : cp.eta_formatted}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{w.condition || 'N/A'}</td>
                      <td className="px-4 py-3 font-mono font-semibold">
                        <span className={w.wind_speed_mph >= 45 ? 'text-rose-600 font-bold' : w.wind_speed_mph >= 35 ? 'text-amber-600 font-bold' : ''}>
                          {w.wind_speed_mph !== null ? `${w.wind_speed_mph} mph` : 'N/A'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {(w.rain_in_per_hr || 0) > 0 ? `${w.rain_in_per_hr} in/hr rain` : ''}
                        {(w.snow_in_per_hr || 0) > 0 ? `${w.snow_in_per_hr} in/hr snow` : ''}
                        {(w.rain_in_per_hr || 0) === 0 && (w.snow_in_per_hr || 0) === 0 ? '0.00 in/hr' : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wider"
                          style={{ backgroundColor: cp.risk_color || '#16A34A' }}
                        >
                          {cp.risk_level || 'Low'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500 max-w-xs">
                        {r.explanation || 'Normal transit conditions.'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
