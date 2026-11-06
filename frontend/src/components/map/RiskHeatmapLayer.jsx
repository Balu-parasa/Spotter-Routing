import React from 'react';
import { Circle, Tooltip } from 'react-leaflet';

export default function RiskHeatmapLayer({ checkpoints, metric = 'overall' }) {
  if (!checkpoints || checkpoints.length === 0) return null;

  const getHeatProps = (cp) => {
    const risk = cp.risk || {};
    const weather = cp.weather || {};

    if (metric === 'wind') {
      const wind = weather.wind_speed_mph || 0;
      if (wind >= 55) return { color: '#7F1D1D', opacity: 0.65, radius: 24000, label: `${wind} mph (No Travel)` };
      if (wind >= 45) return { color: '#DC2626', opacity: 0.50, radius: 22000, label: `${wind} mph (Severe)` };
      if (wind >= 35) return { color: '#F97316', opacity: 0.38, radius: 19000, label: `${wind} mph (High)` };
      if (wind >= 25) return { color: '#EAB308', opacity: 0.25, radius: 16000, label: `${wind} mph (Moderate)` };
      return { color: '#16A34A', opacity: 0.12, radius: 14000, label: `${wind} mph (Low)` };
    }

    if (metric === 'rain') {
      const rain = weather.rain_in_per_hr || 0;
      if (rain > 1.0) return { color: '#7F1D1D', opacity: 0.65, radius: 24000, label: `${rain} in/hr (No Travel)` };
      if (rain > 0.5) return { color: '#DC2626', opacity: 0.50, radius: 22000, label: `${rain} in/hr (Severe)` };
      if (rain > 0.25) return { color: '#F97316', opacity: 0.38, radius: 19000, label: `${rain} in/hr (High)` };
      if (rain >= 0.1) return { color: '#EAB308', opacity: 0.25, radius: 16000, label: `${rain} in/hr (Moderate)` };
      return { color: '#16A34A', opacity: 0.12, radius: 14000, label: `${rain} in/hr (Low)` };
    }

    if (metric === 'snow') {
      const snow = weather.snow_in_per_hr || 0;
      if (snow > 3.0) return { color: '#7F1D1D', opacity: 0.65, radius: 24000, label: `${snow} in/hr (No Travel)` };
      if (snow > 2.0) return { color: '#DC2626', opacity: 0.50, radius: 22000, label: `${snow} in/hr (Severe)` };
      if (snow > 1.0) return { color: '#F97316', opacity: 0.38, radius: 19000, label: `${snow} in/hr (High)` };
      if (snow >= 0.5) return { color: '#EAB308', opacity: 0.25, radius: 16000, label: `${snow} in/hr (Moderate)` };
      return { color: '#16A34A', opacity: 0.12, radius: 14000, label: `${snow} in/hr (Low)` };
    }

    // Default: Overall Combined Risk Level
    const color = cp.risk_color || '#16A34A';
    const isNoTravel = cp.is_no_travel;
    const riskLevel = cp.risk_level || 'Low';

    if (isNoTravel) return { color: '#7F1D1D', opacity: 0.65, radius: 25000, label: `No Travel Hazard` };
    if (riskLevel === 'Severe') return { color: '#DC2626', opacity: 0.50, radius: 22000, label: `Severe Risk` };
    if (riskLevel === 'High') return { color: '#F97316', opacity: 0.38, radius: 19000, label: `High Risk` };
    if (riskLevel === 'Moderate') return { color: '#EAB308', opacity: 0.24, radius: 16000, label: `Moderate Risk` };
    return { color: '#16A34A', opacity: 0.12, radius: 14000, label: `Low Risk` };
  };

  return (
    <>
      {checkpoints.map((cp) => {
        const { color, opacity, radius, label } = getHeatProps(cp);
        return (
          <Circle
            key={`heat-${cp.checkpoint_id}-${metric}`}
            center={[cp.latitude, cp.longitude]}
            radius={radius}
            pathOptions={{
              color: color,
              fillColor: color,
              fillOpacity: opacity,
              weight: 1.5,
              opacity: opacity * 1.5,
            }}
          >
            <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
              <div className="text-[11px] font-sans">
                <p className="font-bold">{cp.checkpoint_id}: {label}</p>
                <p className="text-slate-500">Mile {cp.distance_miles} • {cp.eta_formatted}</p>
              </div>
            </Tooltip>
          </Circle>
        );
      })}
    </>
  );
}
