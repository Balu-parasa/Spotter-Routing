import React from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet';
import MapAutoFitBounds from './MapAutoFitBounds';
import CheckpointMarker from './CheckpointMarker';
import { createOriginIcon, createDestinationIcon } from './mapIcons';
import { Layers, Navigation, Clock, ShieldAlert } from 'lucide-react';

const ROUTE_PALETTES = [
  { stroke: '#2563EB', name: 'Route 1' },  // Clean Royal Blue
  { stroke: '#0D9488', name: 'Route 2' },  // Clean Teal
  { stroke: '#7C3AED', name: 'Route 3' },  // Clean Slate/Purple
];

export default function RouteMap({ routes, selectedRouteId, onSelectRoute, loadWeightLbs }) {
  if (!routes || routes.length === 0) {
    return (
      <div className="h-[460px] bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 text-xs">
        No routes available to map.
      </div>
    );
  }

  const selectedRoute = routes.find((r) => r.route_id === selectedRouteId) || routes[0];
  const originCoord = selectedRoute.coordinates[0];
  const destCoord = selectedRoute.coordinates[selectedRoute.coordinates.length - 1];
  const checkpoints = selectedRoute.checkpoints || [];

  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 shadow-xs bg-white">
      {/* Top Floating Map Info Overlay */}
      <div className="absolute top-3 left-3 z-[1000] bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm rounded-md p-2.5 max-w-xs text-xs">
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

      {/* Floating Risk Legend */}
      <div className="absolute bottom-4 right-4 z-[1000] bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm rounded-md px-3 py-2 text-[11px] text-slate-700">
        <span className="font-bold text-[10px] text-slate-400 uppercase tracking-wider block mb-1">
          Checkpoint Risk Level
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

      {/* React Leaflet Map Container */}
      <MapContainer
        center={originCoord || [39.8283, -98.5795]}
        zoom={6}
        scrollWheelZoom={true}
        className="h-[480px] w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapAutoFitBounds routes={routes} selectedRoute={selectedRoute} />

        {/* 1. Render All Alternative Route Polylines */}
        {routes.map((route, idx) => {
          const isSelected = route.route_id === selectedRouteId;
          const palette = ROUTE_PALETTES[idx % ROUTE_PALETTES.length];

          return (
            <Polyline
              key={route.route_id}
              positions={route.coordinates}
              pathOptions={{
                color: isSelected ? palette.stroke : '#94A3B8',
                weight: isSelected ? 6 : 4,
                opacity: isSelected ? 0.95 : 0.45,
                dashArray: isSelected ? undefined : '5, 8',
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

        {/* 2. Origin & Destination Markers */}
        {originCoord && (
          <Marker position={originCoord} icon={createOriginIcon()}>
            <Popup>
              <div className="text-xs">
                <strong>Origin:</strong> {selectedRoute.name} Departure
              </div>
            </Popup>
          </Marker>
        )}

        {destCoord && (
          <Marker position={destCoord} icon={createDestinationIcon()}>
            <Popup>
              <div className="text-xs">
                <strong>Destination:</strong> {selectedRoute.name} Arrival
              </div>
            </Popup>
          </Marker>
        )}

        {/* 3. Render Sampled Weather Checkpoints for Selected Route */}
        {checkpoints.map((cp) => (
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
