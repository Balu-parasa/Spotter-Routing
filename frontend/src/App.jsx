import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { TripProvider } from './context/TripContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import Sidebar from './components/layout/Sidebar';
import OverviewPage from './pages/OverviewPage';
import PlanTripPage from './pages/PlanTripPage';
import RouteAnalysisPage from './pages/RouteAnalysisPage';
import WeatherAnalysisPage from './pages/WeatherAnalysisPage';
import TripHistoryPage from './pages/TripHistoryPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <TripProvider>
        <BrowserRouter>
          <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-blue-600 selection:text-white">
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/plan" element={<PlanTripPage />} />
                <Route path="/route-analysis" element={<RouteAnalysisPage />} />
                <Route path="/weather-analysis" element={<WeatherAnalysisPage />} />
                <Route path="/history" element={<TripHistoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </div>
        </BrowserRouter>
      </TripProvider>
    </ErrorBoundary>
  );
}
