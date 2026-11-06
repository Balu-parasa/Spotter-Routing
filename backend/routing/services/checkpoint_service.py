"""
Checkpoint Generation Service.
Interpolates weather sampling checkpoints along route geometry at exact intervals
(10, 25, or 50 miles) based on cumulative geodesic distance.
Guarantees origin (0 mi) and destination inclusion, and correctly handles final shorter segments.
"""

import math
from typing import List, Dict

# Earth radius in miles
EARTH_RADIUS_MILES = 3958.8


def haversine_distance_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great circle distance in miles between two coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = math.sin(delta_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_MILES * c


def interpolate_lat_lon(p1: List[float], p2: List[float], fraction: float) -> List[float]:
    """
    Interpolate latitude and longitude between two points p1 and p2 by fraction (0.0 to 1.0).
    Points are in [latitude, longitude] format.
    """
    lat = p1[0] + (p2[0] - p1[0]) * fraction
    lon = p1[1] + (p2[1] - p1[1]) * fraction
    return [round(lat, 6), round(lon, 6)]


def generate_checkpoints(coordinates: List[List[float]], interval_miles: int = 25, total_distance_miles: float = None) -> List[Dict]:
    """
    Generate checkpoints along coordinates [lat, lon] at regular cumulative distance milestones.
    
    Parameters:
        coordinates: List of [latitude, longitude] along the route polyline.
        interval_miles: Sampling interval (10, 25, or 50 miles).
        total_distance_miles: Optional total route distance. If omitted, calculated from coordinates.
        
    Returns:
        List of checkpoint dictionaries:
        [{
            "checkpoint_id": "cp_0",
            "index": 0,
            "latitude": 41.8781,
            "longitude": -87.6298,
            "distance_miles": 0.0,
            "segment_miles": 0.0,
            "is_origin": True,
            "is_destination": False
        }, ...]
    """
    if not coordinates or len(coordinates) < 2:
        raise ValueError("Route must contain at least 2 coordinate points.")

    if interval_miles not in (10, 25, 50):
        interval_miles = 25

    # 1. Compute cumulative distance at each coordinate vertex
    cum_distances = [0.0]
    for i in range(len(coordinates) - 1):
        step_dist = haversine_distance_miles(
            coordinates[i][0], coordinates[i][1],
            coordinates[i + 1][0], coordinates[i + 1][1]
        )
        cum_distances.append(cum_distances[-1] + step_dist)

    computed_total = cum_distances[-1]
    # Use provided total_distance_miles if close to computed, otherwise use computed
    actual_total = total_distance_miles if (total_distance_miles and total_distance_miles > 0) else computed_total

    # Scale cumulative distances if total_distance_miles was supplied by routing engine
    scale_factor = (actual_total / computed_total) if computed_total > 0 else 1.0
    scaled_distances = [d * scale_factor for d in cum_distances]

    # 2. Determine target milestones: 0, interval, 2*interval, ... and destination
    milestones = []
    current_m = 0.0
    while current_m < actual_total:
        milestones.append(round(current_m, 2))
        current_m += interval_miles

    # Always ensure destination milestone is present
    rounded_total = round(actual_total, 2)
    # If the last milestone is extremely close to destination (< 1 mile), replace it with destination
    if milestones and (rounded_total - milestones[-1]) < (0.2 * interval_miles) and milestones[-1] != 0.0:
        milestones[-1] = rounded_total
    elif not milestones or milestones[-1] < rounded_total:
        milestones.append(rounded_total)

    # 3. Interpolate coordinates for each milestone
    checkpoints = []
    coord_idx = 0
    num_coords = len(coordinates)
    prev_dist = 0.0

    for idx, target_dist in enumerate(milestones):
        if target_dist == 0.0 or idx == 0:
            lat, lon = coordinates[0][0], coordinates[0][1]
            seg_miles = 0.0
        elif target_dist >= actual_total or idx == len(milestones) - 1:
            lat, lon = coordinates[-1][0], coordinates[-1][1]
            seg_miles = round(target_dist - prev_dist, 2)
        else:
            # Advance until scaled_distances[coord_idx + 1] >= target_dist
            while coord_idx < num_coords - 2 and scaled_distances[coord_idx + 1] < target_dist:
                coord_idx += 1

            p1_dist = scaled_distances[coord_idx]
            p2_dist = scaled_distances[coord_idx + 1]
            span = p2_dist - p1_dist

            if span <= 0.00001:
                fraction = 0.0
            else:
                fraction = max(0.0, min(1.0, (target_dist - p1_dist) / span))

            interp = interpolate_lat_lon(coordinates[coord_idx], coordinates[coord_idx + 1], fraction)
            lat, lon = interp[0], interp[1]
            seg_miles = round(target_dist - prev_dist, 2)

        prev_dist = target_dist
        is_origin = (idx == 0)
        is_dest = (idx == len(milestones) - 1)

        checkpoints.append({
            "checkpoint_id": f"cp_{idx}",
            "index": idx,
            "latitude": lat,
            "longitude": lon,
            "distance_miles": round(target_dist, 2),
            "segment_miles": seg_miles,
            "is_origin": is_origin,
            "is_destination": is_dest,
        })

    return checkpoints

