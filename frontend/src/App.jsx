import React, { useState, useEffect } from 'react';
import { checkHealth } from './api/client';
import { Activity, CheckCircle2, AlertCircle, RefreshCw, Server, Database, Key } from 'lucide-react';

export default function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await checkHealth();
      setHealth(data);
    } catch (err) {
      setError(err.message);
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-md bg-blue-600 flex items-center justify-center text-white font-bold text-lg">
            S
          </div>
          <div>
            <h1 className="font-semibold text-lg tracking-tight text-slate-900">Spotter Route Engine</h1>
            <p className="text-xs text-slate-500">Weather-Aware Heavy Vehicle Routing Platform</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-500">Backend API:</span>
            {loading ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
                Checking...
              </span>
            ) : health ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
                <span className="w-1.5 h-1.5 mr-1.5 bg-emerald-500 rounded-full"></span>
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">
                <span className="w-1.5 h-1.5 mr-1.5 bg-rose-500 rounded-full"></span>
                Offline
              </span>
            )}
          </div>

          <button
            onClick={fetchHealth}
            disabled={loading}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-6 md:p-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Phase 2: Connectivity & Health Verification</h2>
          <p className="text-sm text-slate-600 mt-1">
            Testing end-to-end communication between the React frontend and Django REST Framework backend with CORS enabled.
          </p>
        </div>

        {/* Status Card */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <div className="flex items-center space-x-3">
              <Activity className="w-5 h-5 text-blue-600" />
              <h3 className="font-semibold text-slate-900">System Diagnostics</h3>
            </div>
            <span className="text-xs text-slate-500">
              API Base: <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">http://localhost:8000/api</code>
            </span>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600 mb-2" />
              <p className="text-sm">Connecting to Django backend at <code>http://localhost:8000/api/health/</code>...</p>
            </div>
          ) : error ? (
            <div className="bg-rose-50 border border-rose-200 rounded-md p-4 text-rose-800 text-sm">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-rose-900">Connection Failed</h4>
                  <p className="mt-1 text-rose-700">{error}</p>
                  <p className="mt-2 text-xs text-rose-600">
                    To start the Django backend server, run: <code>cd backend &amp;&amp; .\venv\Scripts\python.exe manage.py runserver</code>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {/* Status Box */}
                <div className="bg-slate-50 rounded-md p-4 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Overall Status</span>
                    <Server className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="mt-2 flex items-center space-x-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-semibold text-slate-900 capitalize">{health?.status}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Environment: {health?.environment}</p>
                </div>

                {/* Database Box */}
                <div className="bg-slate-50 rounded-md p-4 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Database Layer</span>
                    <Database className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="mt-2 flex items-center space-x-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-semibold text-slate-900 capitalize">{health?.services?.database}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">SQLite (Dev) / PostgreSQL ready</p>
                </div>

                {/* API Key Box */}
                <div className="bg-slate-50 rounded-md p-4 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">OpenRouteService API</span>
                    <Key className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="mt-2 flex items-center space-x-2">
                    {health?.services?.openrouteservice_configured ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span className="font-semibold text-emerald-700">Configured</span>
                      </>
                    ) : (
                      <>
                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                        <span className="font-semibold text-amber-700">Pending Key</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {health?.services?.openrouteservice_configured
                      ? 'Key registered in backend/.env'
                      : 'Will be configured in Phase 3'}
                  </p>
                </div>
              </div>

              {/* Raw JSON Payload */}
              <div className="mt-4">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block mb-1">
                  Health Check API Response
                </span>
                <pre className="bg-slate-900 text-slate-100 text-xs font-mono p-4 rounded-md overflow-x-auto">
                  {JSON.stringify(health, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 px-6 py-3 text-xs text-slate-500 text-center">
        Spotter Full Stack Developer Assessment • Phase 2 Verified
      </footer>
    </div>
  );
}
