import React, { useState, useEffect } from 'react';
import { useTrip } from '../../context/TripContext';
import { checkHealth } from '../../api/client';
import { Activity, ShieldCheck, AlertTriangle, Truck } from 'lucide-react';

export default function Header({ title, subtitle }) {
  const { analysisResult } = useTrip();
  const [backendHealth, setBackendHealth] = useState(null);

  useEffect(() => {
    checkHealth()
      .then((data) => setBackendHealth(data))
      .catch(() => setBackendHealth({ status: 'offline' }));
  }, []);

  const isOnline = backendHealth?.status === 'healthy';

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between flex-shrink-0">
      <div>
        <h1 className="text-base font-bold text-slate-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>

      <div className="flex items-center space-x-4">
        {/* Active Trip Indicator */}
        {analysisResult && (
          <div className="hidden md:flex items-center space-x-2 text-xs bg-slate-100 border border-slate-200 px-2.5 py-1 rounded">
            <Truck className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-slate-700 font-medium">
              {analysisResult.trip_inputs.origin.name} → {analysisResult.trip_inputs.destination.name}
            </span>
            <span className="text-slate-400">•</span>
            <span className="font-semibold text-slate-900">
              {Number(analysisResult.trip_inputs.load_weight_lbs).toLocaleString()} lbs
            </span>
          </div>
        )}

        {/* Backend Connectivity Status */}
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-400">API Status:</span>
          {isOnline ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 mr-1.5 bg-emerald-500 rounded-full" />
              Operational
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              <span className="w-1.5 h-1.5 mr-1.5 bg-rose-500 rounded-full" />
              Connecting...
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
