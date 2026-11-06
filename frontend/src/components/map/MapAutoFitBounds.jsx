import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

export default function MapAutoFitBounds({ routes, selectedRoute }) {
  const map = useMap();

  useEffect(() => {
    if (!routes || routes.length === 0) return;

    const allPoints = [];

    // Prioritize selected route coordinates, or include all routes
    if (selectedRoute?.coordinates?.length) {
      selectedRoute.coordinates.forEach((pt) => allPoints.push(pt));
    } else {
      routes.forEach((r) => {
        if (r.coordinates) {
          r.coordinates.forEach((pt) => allPoints.push(pt));
        }
      });
    }

    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, {
        padding: [50, 50],
        maxZoom: 13,
        animate: true,
      });
    }
  }, [map, routes, selectedRoute]);

  return null;
}
