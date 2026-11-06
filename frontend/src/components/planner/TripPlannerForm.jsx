import React, { useState } from 'react';
import { useTrip } from '../../context/TripContext';
import LocationInput from './LocationInput';
import { Truck, Calendar, Clock, Navigation, AlertCircle, ArrowRight, ShieldAlert, Sparkles } from 'lucide-react';

export default function TripPlannerForm({ onComplete }) {
  const { runTripAnalysis, loading, error, setError } = useTrip();

  // Initial default departure: current time + 1 hour, rounded to the top of the hour
  const getDefaultDeparture = () => {
    const d = new Date();
    d.setHours(d.getHours() + 1);
    d.setMinutes(0);
    d.setSeconds(0);
    // Format to YYYY-MM-DDTHH:MM for input type="datetime-local"
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISOTime = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
    return localISOTime;
  };

  const [origin, setOrigin] = useState(null);
  const [destination, setDestination] = useState(null);
  const [departureTime, setDepartureTime] = useState(getDefaultDeparture);
  const [loadWeightLbs, setLoadWeightLbs] = useState(35000);
  const [checkpointInterval, setCheckpointInterval] = useState(25);
  const [validationErrors, setValidationErrors] = useState({});

  // Quick preset destinations for easy evaluation & testing
  const presets = [
    {
      name: "Chicago to Detroit",
      desc: "283 mi • Great Lakes Corridor",
      origin: { label: "Chicago, Illinois, United States", name: "Chicago", coords: [41.8781, -87.6298] },
      destination: { label: "Detroit, Michigan, United States", name: "Detroit", coords: [42.3314, -83.0458] },
      weight: 38000
    },
    {
      name: "Denver to Cheyenne",
      desc: "101 mi • High Plains Wind Corridor",
      origin: { label: "Denver, Colorado, United States", name: "Denver", coords: [39.7392, -104.9903] },
      destination: { label: "Cheyenne, Wyoming, United States", name: "Cheyenne", coords: [41.13998, -104.8202] },
      weight: 42000
    },
    {
      name: "Philadelphia to Boston",
      desc: "310 mi • Northeast Corridor",
      origin: { label: "Philadelphia, Pennsylvania, United States", name: "Philadelphia", coords: [39.9526, -75.1652] },
      destination: { label: "Boston, Massachusetts, United States", name: "Boston", coords: [42.3601, -71.0589] },
      weight: 30000
    }
  ];

  const applyPreset = (preset) => {
    setOrigin(preset.origin);
    setDestination(preset.destination);
    setLoadWeightLbs(preset.weight);
    setValidationErrors({});
    setError(null);
  };

  const validateForm = () => {
    const errors = {};
    if (!origin || !origin.coords) {
      errors.origin = "Please select a valid origin from the search suggestions.";
    }
    if (!destination || !destination.coords) {
      errors.destination = "Please select a valid destination from the search suggestions.";
    }
    if (origin?.coords && destination?.coords) {
      if (
        Math.abs(origin.coords[0] - destination.coords[0]) < 0.005 &&
        Math.abs(origin.coords[1] - destination.coords[1]) < 0.005
      ) {
        errors.destination = "Origin and destination cannot be identical or in the same location.";
      }
    }
    if (!departureTime) {
      errors.departureTime = "Departure date and time is required.";
    } else {
      const selectedDate = new Date(departureTime);
      const now = new Date();
      // Allow up to 2 hours in the past for clock drift
      if (selectedDate.getTime() < now.getTime() - 2 * 3600000) {
        errors.departureTime = "Departure time cannot be in the past.";
      }
    }
    if (!loadWeightLbs || loadWeightLbs <= 0) {
      errors.loadWeight = "Please specify a positive truck load weight.";
    } else if (loadWeightLbs > 80000) {
      errors.loadWeight = "Maximum legal truck weight is 80,000 lbs (US DOT gross rating).";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    // Convert local datetime input string to ISO with timezone
    const localDt = new Date(departureTime);
    const isoDeparture = localDt.toISOString();

    const payload = {
      origin: {
        label: origin.label || origin.name,
        name: origin.name,
        coords: origin.coords
      },
      destination: {
        label: destination.label || destination.name,
        name: destination.name,
        coords: destination.coords
      },
      departure_time: isoDeparture,
      load_weight_lbs: parseFloat(loadWeightLbs),
      checkpoint_interval: parseInt(checkpointInterval, 10)
    };

    try {
      await runTripAnalysis(payload);
      if (onComplete) {
        onComplete();
      }
    } catch (err) {
      // Handled by context state
    }
  };

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-5 border-b border-slate-100 mb-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center space-x-2">
            <Truck className="w-5 h-5 text-blue-600" />
            <span>Trip Parameters</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure vehicle load, route checkpoints, and departure time for multi-alternative weather risk modeling.
          </p>
        </div>

        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
          HGV Heavy Freight Profile
        </span>
      </div>

      {/* Quick Presets */}
      <div className="mb-6 bg-slate-50 border border-slate-200/80 rounded-md p-3.5">
        <div className="flex items-center space-x-1.5 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Quick Route Presets (For Assessment Demo)
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {presets.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => applyPreset(p)}
              className="text-left bg-white border border-slate-200 hover:border-blue-400 p-2.5 rounded text-xs transition hover:shadow-xs group"
            >
              <p className="font-semibold text-slate-900 group-hover:text-blue-600 flex items-center justify-between">
                <span>{p.name}</span>
                <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{p.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-6 bg-rose-50 border border-rose-200 rounded-md p-4 text-rose-800 text-sm flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-semibold text-rose-900">Analysis Error</h4>
            <p className="mt-0.5 text-xs text-rose-700">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Origin & Destination Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LocationInput
            label="Origin Location"
            value={origin}
            onChange={(loc) => {
              setOrigin(loc);
              if (validationErrors.origin) {
                setValidationErrors((prev) => ({ ...prev, origin: null }));
              }
            }}
            placeholder="e.g. Chicago, IL or terminal address"
            error={validationErrors.origin}
          />

          <LocationInput
            label="Destination Location"
            value={destination}
            onChange={(loc) => {
              setDestination(loc);
              if (validationErrors.destination) {
                setValidationErrors((prev) => ({ ...prev, destination: null }));
              }
            }}
            placeholder="e.g. Detroit, MI or warehouse address"
            error={validationErrors.destination}
          />
        </div>

        {/* Departure Time & Interval Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center space-x-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Departure Date &amp; Time</span>
            </label>
            <input
              type="datetime-local"
              value={departureTime}
              onChange={(e) => {
                setDepartureTime(e.target.value);
                if (validationErrors.departureTime) {
                  setValidationErrors((prev) => ({ ...prev, departureTime: null }));
                }
              }}
              className={`w-full px-3 py-2.5 text-sm bg-white border rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition shadow-sm ${
                validationErrors.departureTime ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
              }`}
            />
            {validationErrors.departureTime && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.departureTime}</p>
            )}
            <p className="mt-1 text-[11px] text-slate-500">
              Checkpoint weather forecasts will be retrieved corresponding to estimated arrival times.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center space-x-1.5">
              <Navigation className="w-3.5 h-3.5 text-slate-400" />
              <span>Weather Checkpoint Interval</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[10, 25, 50].map((intvl) => (
                <button
                  key={intvl}
                  type="button"
                  onClick={() => setCheckpointInterval(intvl)}
                  className={`py-2 px-3 text-xs font-semibold rounded-md border text-center transition ${
                    checkpointInterval === intvl
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Every {intvl} mi
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Samples weather along cumulative route geometry (25 mi standard).
            </p>
          </div>
        </div>

        {/* Truck Load Weight */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
              <Truck className="w-3.5 h-3.5 text-slate-400" />
              <span>Truck Load Weight (Pounds)</span>
            </label>
            <span className="text-xs font-mono font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
              {Number(loadWeightLbs || 0).toLocaleString()} lbs
            </span>
          </div>

          <input
            type="number"
            min="0"
            max="80000"
            step="1000"
            value={loadWeightLbs}
            onChange={(e) => {
              setLoadWeightLbs(e.target.value);
              if (validationErrors.loadWeight) {
                setValidationErrors((prev) => ({ ...prev, loadWeight: null }));
              }
            }}
            placeholder="e.g. 35000"
            className={`w-full px-3 py-2.5 text-sm bg-white border rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition shadow-sm ${
              validationErrors.loadWeight ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
            }`}
          />
          {validationErrors.loadWeight && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.loadWeight}</p>
          )}

          {/* Load Weight Preset Chips */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="text-[11px] text-slate-400 self-center mr-1">Weight Presets:</span>
            {[
              { label: "15,000 lbs (Empty)", val: 15000 },
              { label: "35,000 lbs (Standard)", val: 35000 },
              { label: "45,000 lbs (Heavy / Rule 3)", val: 45000 },
              { label: "75,000 lbs (Max Gross)", val: 75000 },
            ].map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setLoadWeightLbs(p.val)}
                className={`text-[11px] px-2 py-0.5 rounded border transition ${
                  Number(loadWeightLbs) === p.val
                    ? 'bg-slate-800 text-white border-slate-800 font-medium'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Assessment Weight Notice */}
          <div className="mt-2.5 flex items-start space-x-2 text-[11px] text-slate-500 bg-amber-50/50 border border-amber-200/60 rounded p-2">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Assessment Load Rule Awareness:</strong> Loads &gt; 30,000 lbs trigger mandatory No Travel in 45–54 mph winds. Loads &gt; 40,000 lbs escalate 35–44 mph winds to Severe risk.
            </span>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full md:w-auto inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                Analyzing Corridors &amp; Weather...
              </>
            ) : (
              <>
                <Navigation className="w-4 h-4 mr-2" />
                Generate &amp; Analyze Routes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
