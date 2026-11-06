import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import { createCheckpointIcon } from './mapIcons';
import { Wind, CloudRain, Snowflake, Clock, Navigation, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function CheckpointMarker({ checkpoint, loadWeightLbs }) {
  const icon = createCheckpointIcon(checkpoint);
  const weather = checkpoint.weather || {};
  const risk = checkpoint.risk || {};

  return (
    <Marker position={[checkpoint.latitude, checkpoint.longitude]} icon={icon}>
      <Popup className="custom-leaflet-popup" minWidth={280} maxWidth={320}>
        <div className="p-1 text-slate-800 text-xs">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
            <span className="font-bold text-slate-900 text-xs flex items-center space-x-1">
              <Navigation className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {checkpoint.is_origin
                  ? 'Origin Checkpoint (0 mi)'
                  : checkpoint.is_destination
                  ? `Destination (Mile ${checkpoint.distance_miles})`
                  : `Checkpoint ${checkpoint.checkpoint_id} • Mile ${checkpoint.distance_miles}`}
              </span>
            </span>

            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wider"
              style={{ backgroundColor: checkpoint.risk_color || '#16A34A' }}
            >
              {checkpoint.risk_level || 'Low'}
            </span>
          </div>

          {/* Time & ETA */}
          <div className="flex items-center justify-between text-slate-600 mb-2 bg-slate-50 p-1.5 rounded border border-slate-100">
            <span className="flex items-center space-x-1">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>Est. Arrival:</span>
            </span>
            <span className="font-semibold text-slate-900">{checkpoint.eta_formatted}</span>
          </div>

          {/* Weather Variables Grid */}
          <div className="grid grid-cols-2 gap-1.5 mb-2.5">
            <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
              <div className="flex items-center space-x-1 text-slate-500 text-[11px]">
                <Wind className="w-3 h-3 text-blue-500" />
                <span>Wind Speed</span>
              </div>
              <p className="font-bold text-slate-900 text-xs mt-0.5">
                {weather.wind_speed_mph ?? 'N/A'} mph
              </p>
            </div>

            <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
              <div className="flex items-center space-x-1 text-slate-500 text-[11px]">
                <CloudRain className="w-3 h-3 text-blue-500" />
                <span>Rainfall</span>
              </div>
              <p className="font-bold text-slate-900 text-xs mt-0.5">
                {weather.rain_in_per_hr !== null ? `${weather.rain_in_per_hr} in/hr` : 'N/A'}
              </p>
            </div>

            <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
              <div className="flex items-center space-x-1 text-slate-500 text-[11px]">
                <Snowflake className="w-3 h-3 text-cyan-500" />
                <span>Snowfall</span>
              </div>
              <p className="font-bold text-slate-900 text-xs mt-0.5">
                {weather.snow_in_per_hr !== null ? `${weather.snow_in_per_hr} in/hr` : 'N/A'}
              </p>
            </div>

            <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
              <div className="flex items-center space-x-1 text-slate-500 text-[11px]">
                <span>Condition</span>
              </div>
              <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                {weather.condition || 'Clear'}
              </p>
            </div>
          </div>

          {/* Dual Classification: Raw Weather vs Load-Adjusted */}
          <div className="mb-2 py-1.5 px-2 bg-slate-100 rounded text-[11px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Raw Weather Risk:</span>
              <span className="font-semibold text-slate-800">{risk.raw_weather_risk || 'Low'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Load-Adjusted Risk:</span>
              <span className="font-bold" style={{ color: checkpoint.risk_color }}>
                {risk.final_risk || 'Low'}
              </span>
            </div>
          </div>

          {/* Explanation */}
          {risk.explanation && (
            <div className="text-[11px] text-slate-600 bg-amber-50/60 border border-amber-200/50 p-1.5 rounded leading-tight">
              <strong>Risk Reason:</strong> {risk.explanation}
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  );
}
