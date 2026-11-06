import React from 'react';
import Header from '../components/layout/Header';
import { useTrip } from '../context/TripContext';
import { CloudSun, Wind, CloudRain, Snowflake, AlertCircle } from 'lucide-react';

export default function WeatherAnalysisPage() {
  const { analysisResult, selectedRoute } = useTrip();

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

  const checkpoints = selectedRoute?.checkpoints || [];

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Weather Analysis"
        subtitle={`Sampled hourly weather for ${selectedRoute?.name || 'Selected Route'} (${checkpoints.length} checkpoints)`}
      />

      <main className="flex-1 p-6 space-y-6 max-w-6xl w-full mx-auto">
        {/* Checkpoint Weather Table */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Checkpoint Hourly Weather Timeline</h3>
            <span className="text-xs text-slate-500">Source: Open-Meteo Hourly Forecast</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-100">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Checkpoint</th>
                  <th className="px-4 py-3">Distance</th>
                  <th className="px-4 py-3">Est. Arrival</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Wind</th>
                  <th className="px-4 py-3">Precipitation</th>
                  <th className="px-4 py-3">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {checkpoints.map((cp) => {
                  const w = cp.weather || {};
                  return (
                    <tr key={cp.checkpoint_id} className="hover:bg-slate-50/50 transition">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {cp.is_origin ? 'Origin' : cp.is_destination ? 'Destination' : cp.checkpoint_id}
                      </td>
                      <td className="px-4 py-3 font-mono">{cp.distance_miles} mi</td>
                      <td className="px-4 py-3">{cp.eta_formatted}</td>
                      <td className="px-4 py-3">{w.condition || 'N/A'}</td>
                      <td className="px-4 py-3 font-mono">{w.wind_speed_mph ?? 'N/A'} mph</td>
                      <td className="px-4 py-3 font-mono">
                        {(w.rain_in_per_hr || 0) > 0 ? `${w.rain_in_per_hr} in/hr rain` : ''}
                        {(w.snow_in_per_hr || 0) > 0 ? `${w.snow_in_per_hr} in/hr snow` : ''}
                        {(w.rain_in_per_hr || 0) === 0 && (w.snow_in_per_hr || 0) === 0 ? '0.00 in/hr' : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-white"
                          style={{ backgroundColor: cp.risk_color || '#16A34A' }}
                        >
                          {cp.risk_level || 'Low'}
                        </span>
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
