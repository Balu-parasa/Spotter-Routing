import React, { useState, useEffect } from 'react';
import { useTrip } from '../../context/TripContext';
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  Calendar,
  AlertTriangle,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';

export default function ForecastSlider() {
  const {
    analysisResult,
    selectedHourOffset,
    setSelectedHourOffset,
  } = useTrip();

  const [isPlaying, setIsPlaying] = useState(false);

  const forecastMatrix = analysisResult?.corridor_forecast_matrix;
  const timeSeries = forecastMatrix?.time_series || [];
  const maxHours = Math.min(48, Math.max(0, timeSeries.length - 1));

  // Auto-play interval
  useEffect(() => {
    let interval = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setSelectedHourOffset((prev) => {
          if (prev >= maxHours) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1100);
    }
    return () => clearInterval(interval);
  }, [isPlaying, maxHours, setSelectedHourOffset]);

  if (!analysisResult || timeSeries.length === 0) {
    return null;
  }

  // Format current forecast hour timestamp
  const currentTimestamp = timeSeries[selectedHourOffset];
  const formatTimestamp = (ts) => {
    if (!ts) return 'N/A';
    try {
      const d = new Date(ts);
      return d.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short'
      });
    } catch {
      return ts;
    }
  };

  const jumpSteps = [
    { label: 'Now (+0h)', val: 0 },
    { label: '+6h', val: Math.min(6, maxHours) },
    { label: '+12h', val: Math.min(12, maxHours) },
    { label: '+24h', val: Math.min(24, maxHours) },
    { label: '+36h', val: Math.min(36, maxHours) },
    { label: '+48h', val: maxHours },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-100 gap-3 mb-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                0–48 Hour Corridor Forecast Timeline
              </span>
              <span className="bg-blue-600 text-white font-mono text-[10px] font-bold px-1.5 py-0.2 rounded">
                +{selectedHourOffset}h Offset
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center space-x-1.5">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span className="font-semibold text-slate-800">{formatTimestamp(currentTimestamp)}</span>
            </p>
          </div>
        </div>

        {/* Playback & Quick Jump Controls */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className={`inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-md transition ${
              isPlaying
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 mr-1" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 mr-1" />
                Auto Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setSelectedHourOffset(0);
            }}
            title="Reset to Departure Time (+0h)"
            className="p-1.5 text-slate-500 hover:text-slate-800 border border-slate-200 rounded-md hover:bg-slate-50 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Range Slider */}
      <div className="space-y-2 pt-1">
        <div className="relative">
          <input
            type="range"
            min="0"
            max={maxHours}
            step="1"
            value={selectedHourOffset}
            onChange={(e) => {
              setIsPlaying(false);
              setSelectedHourOffset(parseInt(e.target.value, 10));
            }}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
          />
        </div>

        {/* Quick Jump Buttons */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
          {jumpSteps.map((step, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setSelectedHourOffset(step.val);
              }}
              className={`px-2 py-0.5 rounded transition ${
                selectedHourOffset === step.val
                  ? 'bg-slate-900 text-white font-bold'
                  : 'hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {step.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 gap-2">
        <span>
          💡 <strong>What is the 48h timeline?</strong> Even if your trip takes only 30 minutes, this slider lets you simulate future departure times (up to 48 hours ahead) to identify the safest departure window when weather hazards occur.
        </span>
        <span className="font-mono text-slate-400 whitespace-nowrap">
          Offset: +{selectedHourOffset}h / {maxHours}h
        </span>
      </div>
    </div>
  );
}
