import L from 'leaflet';

// Leaflet custom DivIcons for clean rendering without asset path issues
export function createOriginIcon() {
  return L.divIcon({
    className: 'custom-map-icon',
    html: `
      <div style="
        background-color: #2563EB;
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 3px 8px rgba(0,0,0,0.3);
        border: 2px solid white;
      ">
        <span style="transform: rotate(45deg); font-weight: bold; font-size: 13px;">A</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

export function createDestinationIcon() {
  return L.divIcon({
    className: 'custom-map-icon',
    html: `
      <div style="
        background-color: #0F172A;
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 3px 8px rgba(0,0,0,0.3);
        border: 2px solid white;
      ">
        <span style="transform: rotate(45deg); font-weight: bold; font-size: 13px;">B</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

export function createCheckpointIcon(checkpoint) {
  const riskColor = checkpoint.risk_color || '#16A34A';
  const isNoTravel = checkpoint.is_no_travel;
  const label = checkpoint.distance_miles ? `${Math.round(checkpoint.distance_miles)}m` : '0';

  return L.divIcon({
    className: 'custom-checkpoint-icon',
    html: `
      <div style="
        background-color: ${riskColor};
        color: white;
        min-width: 26px;
        height: 26px;
        padding: 0 4px;
        border-radius: 13px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 700;
        box-shadow: 0 2px 5px rgba(0,0,0,0.35);
        border: 2px solid white;
        ${isNoTravel ? 'outline: 2px solid #DC2626; animation: pulse 1.5s infinite;' : ''}
      ">
        ${isNoTravel ? '🛑' : label}
      </div>
    `,
    iconSize: [30, 26],
    iconAnchor: [15, 13],
    popupAnchor: [0, -15],
  });
}
