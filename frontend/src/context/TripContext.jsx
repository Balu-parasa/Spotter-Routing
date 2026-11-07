import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient, { fetchTripHistory, fetchTripDetail } from '../api/client';

const TripContext = createContext(null);

export function TripProvider({ children }) {
  const [analysisResult, setAnalysisResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedHourOffset, setSelectedHourOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tripHistory, setTripHistory] = useState([]);

  // Load saved trip history from Django backend upon mount
  const refreshHistory = async () => {
    try {
      const records = await fetchTripHistory();
      if (Array.isArray(records) && records.length > 0) {
        setTripHistory(records);
      } else {
        // Fallback to local storage if database history is empty
        const saved = localStorage.getItem('spotter_trip_history');
        if (saved) setTripHistory(JSON.parse(saved));
      }
    } catch {
      const saved = localStorage.getItem('spotter_trip_history');
      if (saved) {
        try { setTripHistory(JSON.parse(saved)); } catch {}
      }
    }
  };

  useEffect(() => {
    refreshHistory();
  }, []);

  const runTripAnalysis = async (tripInput) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.post('/routes/analyze/', tripInput);
      const data = response.data;
      setAnalysisResult(data);

      const initialRouteId = data.recommendation?.recommended_route_id || data.routes[0]?.route_id || null;
      setSelectedRouteId(initialRouteId);
      setSelectedHourOffset(0);

      // Refresh database history
      refreshHistory();

      return data;
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Trip analysis failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const loadPastTrip = async (historyItem) => {
    setLoading(true);
    try {
      if (historyItem.id && typeof historyItem.id === 'number') {
        const fullData = await fetchTripDetail(historyItem.id);
        setAnalysisResult(fullData);
        const initialRouteId = fullData.recommendation?.recommended_route_id || fullData.routes?.[0]?.route_id;
        setSelectedRouteId(initialRouteId);
        setSelectedHourOffset(0);
      } else if (historyItem.analysis_data) {
        setAnalysisResult(historyItem.analysis_data);
        const initialRouteId = historyItem.analysis_data.recommendation?.recommended_route_id || historyItem.analysis_data.routes[0]?.route_id;
        setSelectedRouteId(initialRouteId);
        setSelectedHourOffset(0);
      }
    } catch (e) {
      console.error('Failed to reopen past trip', e);
    } finally {
      setLoading(false);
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
        refreshHistory,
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
