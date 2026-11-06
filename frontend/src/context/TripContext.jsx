import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client';

const TripContext = createContext(null);

export function TripProvider({ children }) {
  const [analysisResult, setAnalysisResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedHourOffset, setSelectedHourOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tripHistory, setTripHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('spotter_trip_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('spotter_trip_history', JSON.stringify(tripHistory));
    } catch (e) {
      console.error('Failed to save trip history', e);
    }
  }, [tripHistory]);

  const runTripAnalysis = async (tripInput) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.post('/routes/analyze/', tripInput);
      const data = response.data;
      setAnalysisResult(data);

      // Set initial selected route: recommended route if safe, else first route
      const initialRouteId = data.recommendation?.recommended_route_id || data.routes[0]?.route_id || null;
      setSelectedRouteId(initialRouteId);
      setSelectedHourOffset(0);

      // Save to recent history
      const historyItem = {
        id: `trip_${Date.now()}`,
        created_at: new Date().toISOString(),
        origin: tripInput.origin.label || tripInput.origin.name,
        destination: tripInput.destination.label || tripInput.destination.name,
        load_weight_lbs: tripInput.load_weight_lbs,
        interval_miles: tripInput.checkpoint_interval,
        recommended_route_name: data.recommendation?.recommended_route_name || 'No Safe Route',
        all_routes_unsafe: data.recommendation?.all_routes_unsafe,
        routes_count: data.routes.length,
        analysis_data: data
      };

      setTripHistory((prev) => [historyItem, ...prev.slice(0, 19)]); // Keep last 20 trips
      return data;
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Trip analysis failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const loadPastTrip = (historyItem) => {
    if (historyItem.analysis_data) {
      setAnalysisResult(historyItem.analysis_data);
      const initialRouteId = historyItem.analysis_data.recommendation?.recommended_route_id || historyItem.analysis_data.routes[0]?.route_id;
      setSelectedRouteId(initialRouteId);
      setSelectedHourOffset(0);
    }
  };

  const selectedRoute = analysisResult?.routes?.find((r) => r.route_id === selectedRouteId) || analysisResult?.routes?.[0] || null;

  return (
    <TripContext.Provider
      value={{
        analysisResult,
        selectedRouteId,
        setSelectedRouteId,
        selectedRoute,
        selectedHourOffset,
        setSelectedHourOffset,
        loading,
        error,
        setError,
        tripHistory,
        runTripAnalysis,
        loadPastTrip,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}

export function useTrip() {
  const context = useContext(TripContext);
  if (!context) {
    throw new Error('useTrip must be used within a TripProvider');
  }
  return context;
}
