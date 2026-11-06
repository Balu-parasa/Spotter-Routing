import React, { useMemo } from 'react';
import { Polyline } from 'react-leaflet';

export default function SegmentedRiskPolyline({ coordinates, checkpoints, fallbackColor = '#2563EB' }) {
  // Break full coordinates array into contiguous slices corresponding to each checkpoint segment
  const segments = useMemo(() => {
    if (!coordinates || coordinates.length < 2 || !checkpoints || checkpoints.length < 2) {
      return [{ positions: coordinates, color: fallbackColor }];
    }

    // Helper: Find closest coordinate index to a given [lat, lon]
    const findClosestIndex = (targetLat, targetLon, startSearchIdx = 0) => {
      let closestIdx = startSearchIdx;
      let minSqDist = Infinity;

      for (let i = startSearchIdx; i < coordinates.length; i++) {
        const dLat = coordinates[i][0] - targetLat;
        const dLon = coordinates[i][1] - targetLon;
        const sqDist = dLat * dLat + dLon * dLon;
        if (sqDist < minSqDist) {
          minSqDist = sqDist;
          closestIdx = i;
        }
      }
      return closestIdx;
    };

    // Find coordinate index for each checkpoint
    const cpIndices = [];
    let searchFrom = 0;
    for (let cp of checkpoints) {
      const idx = findClosestIndex(cp.latitude, cp.longitude, searchFrom);
      cpIndices.push(idx);
      searchFrom = idx;
    }

    const result = [];
    for (let i = 0; i < checkpoints.length - 1; i++) {
      const startIdx = cpIndices[i];
      const endIdx = cpIndices[i + 1];
      // Slice coordinates including boundary endpoints to ensure continuity
      const sliceCoords = coordinates.slice(startIdx, endIdx + 1);

      if (sliceCoords.length >= 2) {
        // Segment risk color: governed by the incoming checkpoint or destination of segment
        const segmentRiskColor = checkpoints[i + 1]?.risk_color || checkpoints[i]?.risk_color || fallbackColor;
        result.push({
          positions: sliceCoords,
          color: segmentRiskColor,
          isNoTravel: checkpoints[i + 1]?.is_no_travel,
          segmentKey: `seg-${i}`
        });
      }
    }

    return result.length > 0 ? result : [{ positions: coordinates, color: fallbackColor }];
  }, [coordinates, checkpoints, fallbackColor]);

  return (
    <>
      {segments.map((seg, idx) => (
        <Polyline
          key={seg.segmentKey || idx}
          positions={seg.positions}
          pathOptions={{
            color: seg.color,
            weight: 7,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
            dashArray: seg.isNoTravel ? '10, 6' : undefined,
          }}
        />
      ))}
    </>
  );
}
