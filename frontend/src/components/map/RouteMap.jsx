import React, { useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet';
import MapAutoFitBounds from './MapAutoFitBounds';
import CheckpointMarker from './CheckpointMarker';
import RiskHeatmapLayer from './RiskHeatmapLayer';
import SegmentedRiskPolyline from './SegmentedRiskPolyline';
import { createOriginIcon, createDestinationIcon } from './mapIcons';
import {
  Layers,
  Navigation,
  Clock,
  ShieldAlert,
  Flame,
  Wind,
  CloudRain,
  Snowflake,
  Eye
} from 'lucide-react';

const ROUTE_PALETTES = [
  { stroke: '#2563EB', name: 'Route 1' },  // Clean Royal Blue
  { stroke: '#0D9488', name: 'Route 2' },  // Clean Teal
  { stroke: '#7C3AED', name: 'Route 3' },  // Clean Slate/Purple
];

export default function RouteMap({ routes, selectedRouteId, onSelectRoute, loadWeightLbs }) {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showSegmentedRisk, setShowSegmentedRisk] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [heatmapMetric, setHeatmapMetric] = useState('overall'); // 'overall', 'wind', 'rain', 'snow'

  if (!routes || routes.length === 0) {
    return (
      <div className="h-[480px] bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 text-xs">
        No routes available to map.
      </div>
    );
  }

  const selectedRoute = routes.find((r) => r.route_id === selectedRouteId) || routes[0];
  const coords = selectedRoute?.coordinates || [];
  const originCoord = coords.length > 0 ? coords[0] : null;
  const destCoord = coords.length > 0 ? coords[coords.length - 1] : null;
  const checkpoints = selectedRoute?.checkpoints || [];

  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 shadow-xs bg-white">
      {/* Top Left: Active Corridor Quick Stats */}
      <div className="absolute top-3 left-3 z-[1000] bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm rounded-md p-2.5 max-w-xs text-xs pointer-events-auto">
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
          <span className="font-bold text-slate-900">{selectedRoute.name}</span>
          {selectedRoute.is_recommended && (
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.2 rounded">
              Recommended
            </span>
          )}
        </div>

        <div className="mt-1 flex items-center space-x-3 text-slate-600 text-[11px]">
          <span className="flex items-center space-x-1">
            <Navigation className="w-3 h-3 text-slate-400" />
            <span className="font-semibold text-slate-900">{selectedRoute.distance_miles} mi</span>
          </span>
          <span className="text-slate-300">•</span>
          <span className="flex items-center space-x-1">
            <Clock className="w-3 h-3 text-slate-400" />
            <span className="font-semibold text-slate-900">{selectedRoute.duration_formatted}</span>
          </span>
        </div>
      </div>

      {/* Top Right: Real Weather Heatmap & Visualization Layer Controls */}
      <div className="absolute top-3 right-3 z-[1000] bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm rounded-md p-2 text-xs pointer-events-auto space-y-2">
        <div className="flex items-center space-x-1.5 pb-1.5 border-b border-slate-100">
          <Layers className="w-3.5 h-3.5 text-blue-600" />
          <span className="font-bold text-[11px] text-slate-800 uppercase tracking-wider">
            Layer Controls
          </span>
        </div>

        {/* Heatmap Toggle & Metric Selector */}
        <div className="space-y-1">
          <div className="flex items-center justify-between space-x-3">
            <label className="text-[11px] font-semibold text-slate-600 flex items-center space-x-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showHeatmap}
                onChange={(e) => setShowHeatmap(e.target.checked)}
                className="rounded text-blue-600 focus:ring-0 mr-1"
              />
              <span>Corridor Heatmap</span>
            </label>

            <label className="text-[11px] font-semibold text-slate-600 flex items-center space-x-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showSegmentedRisk}
                onChange={(e) => setShowSegmentedRisk(e.target.checked)}
                className="rounded text-blue-600 focus:ring-0 mr-1"
              />
              <span>Risk Segments</span>
            </label>
          </div>

          {showHeatmap && (
            <div className="pt-1.5 flex items-center space-x-1">
              {[
                { id: 'overall', label: 'Risk' },
                { id: 'wind', label: 'Wind' },
                { id: 'rain', label: 'Rain' },
                { id: 'snow', label: 'Snow' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setHeatmapMetric(m.id)}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded transition ${
                    heatmapMetric === m.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Right: Risk Color Scale Legend */}
      <div className="absolute bottom-4 right-4 z-[1000] bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm rounded-md px-3 py-2 text-[11px] text-slate-700 pointer-events-auto">
        <span className="font-bold text-[10px] text-slate-400 uppercase tracking-wider block mb-1">
          Corridor Risk Scale
        </span>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            <span>Low</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Moderate</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            <span>High</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            <span>Severe</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-950" />
            <span className="font-bold text-rose-900">No Travel</span>
          </div>
        </div>
      </div>

      {/* Leaflet Map */}
      <MapContainer
        center={originCoord || [39.8283, -98.5795]}
        zoom={6}
        scrollWheelZoom={true}
        className="h-[500px] w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapAutoFitBounds routes={routes} selectedRoute={selectedRoute} />

        {/* 1. Real Weather Corridor Heatmap Layer */}
        {showHeatmap && (
          <RiskHeatmapLayer
            checkpoints={checkpoints}
            metric={heatmapMetric}
          />
        )}

        {/* 2. Unselected Alternative Routes (subtle background dashed lines) */}
        {routes.map((route, idx) => {
          if (route.route_id === selectedRouteId) return null; // Handled below
          const palette = ROUTE_PALETTES[idx % ROUTE_PALETTES.length];

          return (
            <Polyline
              key={`unselected-${route.route_id}`}
              positions={route.coordinates}
              pathOptions={{
                color: palette.stroke,
                weight: 4,
                opacity: 0.45,
                dashArray: '5, 8',
              }}
              eventHandlers={{
                click: () => onSelectRoute(route.route_id),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-slate-900">{route.name}</p>
                  <p className="text-slate-600">{route.distance_miles} mi • {route.duration_formatted}</p>
                  <button
                    onClick={() => onSelectRoute(route.route_id)}
                    className="mt-1 text-blue-600 font-semibold underline text-[11px]"
                  >
                    Select this route
                  </button>
                </div>
              </Popup>
            </Polyline>
          );
        })}

        {/* 3. Selected Route Polyline (Segmented by Risk or Solid) */}
        {showSegmentedRisk ? (
          <SegmentedRiskPolyline
            coordinates={selectedRoute.coordinates}
            checkpoints={checkpoints}
            fallbackColor="#2563EB"
          />
        ) : (
          <Polyline
            positions={selectedRoute.coordinates}
            pathOptions={{
              color: '#2563EB',
              weight: 6,
              opacity: 0.95,
            }}
          />
        )}

        {/* 4. Origin & Destination Markers */}
        {originCoord && (
          <Marker position={originCoord} icon={createOriginIcon()}>
            <Popup>
              <div className="text-xs">
                <strong>Origin:</strong> {selectedRoute.name} Departure Point
              </div>
            </Popup>
          </Marker>
        )}

        {destCoord && (
          <Marker position={destCoord} icon={createDestinationIcon()}>
            <Popup>
              <div className="text-xs">
                <strong>Destination:</strong> {selectedRoute.name} Final Arrival
              </div>
            </Popup>
          </Marker>
        )}

        {/* 5. Checkpoint Markers */}
        {showMarkers &&
          checkpoints.map((cp) => (
            <CheckpointMarker
              key={cp.checkpoint_id}
              checkpoint={cp}
              loadWeightLbs={loadWeightLbs}
            />
          ))}
      </MapContainer>
    </div>
  );
}
