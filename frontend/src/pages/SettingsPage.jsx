import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import { checkHealth } from '../api/client';
import { Server, Key, Database, Globe, CheckCircle2, RefreshCw } from 'lucide-react';

export default function SettingsPage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = async () => {
    setLoading(true);
    try {
      const data = await checkHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Settings &amp; Service Diagnostics"
        subtitle="Review API configuration status and system preferences without exposing sensitive secrets"
      />

      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-4xl w-full mx-auto">
        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <h3 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
              <Server className="w-4 h-4 text-blue-600" />
              <span>External Services Connectivity</span>
            </h3>
            <button
              onClick={loadHealth}
              disabled={loading}
              className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 hover:bg-slate-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Recheck
            </button>
          </div>

          <div className="space-y-4 text-xs">
            {/* OpenRouteService */}
            <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5 text-slate-400" />
                  <span>OpenRouteService Directions &amp; Geocoding</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Used for heavy goods vehicle routing profiles, alternative path generation, and location geocoding.
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                health?.services?.openrouteservice_configured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {health?.services?.openrouteservice_configured ? 'Key Active' : 'Fallback / Key Pending'}
              </span>
            </div>

            {/* Open-Meteo */}
            <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 flex items-center space-x-1.5">
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  <span>Open-Meteo Weather Forecast API</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Public hourly forecast service (wind_speed_10m, rain, snowfall). Free access up to 10,000 calls/day.
                </p>
              </div>
              <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded text-[11px] font-semibold">
                Available (No Key Needed)
              </span>
            </div>

            {/* Database */}
            <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 flex items-center space-x-1.5">
                  <Database className="w-3.5 h-3.5 text-slate-400" />
                  <span>Database Layer</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Local SQLite for development; fully compatible with PostgreSQL for production deployment.
                </p>
              </div>
              <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded text-[11px] font-semibold capitalize">
                {health?.services?.database || 'Connected'}
              </span>
            </div>
          </div>
        </div>

        {/* Units & Thresholds Reference Card */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs text-xs">
          <h3 className="font-bold text-slate-900 text-sm mb-3">Freight Weather Risk Thresholds Reference</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-600">
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <span className="font-semibold text-slate-900 block mb-1">Wind (mph)</span>
              <p>Low: &lt; 25</p>
              <p>Moderate: 25–34</p>
              <p>High: 35–44</p>
              <p>Severe: 45–54</p>
              <p className="text-rose-700 font-bold">No Travel: ≥ 55</p>
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <span className="font-semibold text-slate-900 block mb-1">Rain (in/hr)</span>
              <p>Low: &lt; 0.10</p>
              <p>Moderate: 0.10–0.25</p>
              <p>High: 0.25–0.50</p>
              <p>Severe: 0.50–1.00</p>
              <p className="text-rose-700 font-bold">No Travel: &gt; 1.00</p>
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <span className="font-semibold text-slate-900 block mb-1">Snow (in/hr)</span>
              <p>Low: &lt; 0.5</p>
              <p>Moderate: 0.5–1.0</p>
              <p>High: 1.0–2.0</p>
              <p>Severe: 2.0–3.0</p>
              <p className="text-rose-700 font-bold">No Travel: &gt; 3.0</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
