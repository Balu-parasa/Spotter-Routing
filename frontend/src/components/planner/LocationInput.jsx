import React, { useState, useEffect, useRef } from 'react';
import apiClient from '../../api/client';
import { MapPin, Search, X, Loader2, Navigation } from 'lucide-react';

export default function LocationInput({ label, value, onChange, placeholder, error }) {
  const [query, setQuery] = useState(value?.label || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  // Sync external value changes
  useEffect(() => {
    if (value?.label) {
      setQuery(value.label);
    } else if (!value) {
      setQuery('');
    }
  }, [value]);

  // Debounced autocomplete query
  useEffect(() => {
    if (!isOpen || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    // Skip query if already equals current selected value
    if (value && value.label === query) {
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await apiClient.get('/routes/geocode/autocomplete/', {
          params: { text: query }
        });
        setSuggestions(response.data || []);
      } catch (err) {
        console.error('Autocomplete failed', err);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query, isOpen, value]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item) => {
    setQuery(item.label);
    onChange({
      label: item.label,
      name: item.name,
      coords: [item.latitude, item.longitude]
    });
    setIsOpen(false);
  };

  const handleClear = () => {
    setQuery('');
    onChange(null);
    setSuggestions([]);
  };

  return (
    <div className="relative" ref={wrapperRef}>
      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
        {label}
      </label>

      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <MapPin className="w-4 h-4 text-slate-500" />
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            if (value) {
              onChange(null); // Reset selected coordinates until re-selected
            }
          }}
          onFocus={() => {
            if (query.trim().length >= 2) setIsOpen(true);
          }}
          placeholder={placeholder || "Search city, highway junction, or address..."}
          className={`w-full pl-9 pr-9 py-2.5 text-sm bg-white border rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition shadow-sm ${
            error ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300'
          }`}
        />

        <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center space-x-1">
          {loading ? (
            <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
          ) : query ? (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {error && (
        <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>
      )}

      {/* Selected coordinate badge */}
      {value?.coords && (
        <div className="mt-1 flex items-center space-x-1.5 text-xs text-slate-500">
          <Navigation className="w-3 h-3 text-blue-600" />
          <span>Lat: {value.coords[0].toFixed(4)}, Lon: {value.coords[1].toFixed(4)}</span>
        </div>
      )}

      {/* Autocomplete Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1.5 bg-white border border-slate-200 rounded-md shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((item, idx) => (
            <button
              key={`${item.latitude}-${item.longitude}-${idx}`}
              type="button"
              onClick={() => handleSelect(item)}
              className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition flex items-start space-x-2.5"
            >
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                <p className="text-xs text-slate-500 truncate">{item.label}</p>
              </div>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded flex-shrink-0">
                {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
              </span>
            </button>
          ))}
        </div>
      )}

      {isOpen && !loading && query.trim().length >= 2 && suggestions.length === 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg p-3 text-center text-xs text-slate-500">
          No matching locations found. Try entering a city name or state.
        </div>
      )}
    </div>
  );
}
