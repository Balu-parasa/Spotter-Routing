"""
ETA Calculation Service.
Calculates estimated arrival times at every checkpoint based on departure time,
cumulative route distance, and route travel duration.
Enforces timezone-aware ISO 8601 timestamps and computes hourly forecast alignment keys.
"""

from datetime import datetime, timedelta, timezone as dt_timezone
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from typing import List, Dict, Union


def parse_to_aware_datetime(dt_input: Union[str, datetime]) -> datetime:
    """Ensure datetime is a timezone-aware UTC datetime."""
    if isinstance(dt_input, str):
        parsed = parse_datetime(dt_input)
        if parsed is None:
            parsed = datetime.fromisoformat(dt_input.replace('Z', '+00:00'))
    else:
        parsed = dt_input

    if timezone.is_naive(parsed):
        return timezone.make_aware(parsed, dt_timezone.utc)
    return parsed.astimezone(dt_timezone.utc)


def calculate_checkpoint_etas(
    checkpoints: List[Dict],
    departure_time: Union[str, datetime],
    total_duration_seconds: float,
    total_distance_miles: float
) -> List[Dict]:
    """
    Calculate and attach ETA information to every checkpoint.
    
    Approximation method:
    When step-by-step waypoint durations are not provided for synthetic interpolated milestones,
    checkpoint ETAs are calculated proportionally based on cumulative distance along the corridor:
        elapsed_seconds = (checkpoint_distance / total_distance) * total_duration_seconds
    This is the standard and most reliable kinematic approximation for highway freight corridors.
    
    Returns:
        Updated checkpoints list with:
        - eta: ISO 8601 timezone-aware string (e.g. '2026-11-07T14:30:00Z')
        - eta_formatted: 'Nov 07, 02:30 PM UTC'
        - elapsed_seconds: int
        - forecast_hour: int (hours from departure)
        - eta_iso_hour: '2026-11-07T14:00' (used for Open-Meteo hourly index lookup)
    """
    if not checkpoints:
        return []

    dep_dt = parse_to_aware_datetime(departure_time)
    total_dist = max(total_distance_miles, 0.0001)

    for cp in checkpoints:
        dist = cp.get('distance_miles', 0.0)
        fraction = max(0.0, min(1.0, dist / total_dist))
        elapsed_sec = int(round(fraction * total_duration_seconds))

        eta_dt = dep_dt + timedelta(seconds=elapsed_sec)
        hours_from_departure = int(round(elapsed_sec / 3600.0))

        # Open-Meteo hourly timestamps format: 'YYYY-MM-DDTHH:00'
        # Round to closest hour for forecast alignment
        nearest_hour_dt = eta_dt
        if eta_dt.minute >= 30:
            nearest_hour_dt = eta_dt + timedelta(hours=1)
        iso_hour = nearest_hour_dt.strftime('%Y-%m-%dT%H:00')

        cp['eta'] = eta_dt.isoformat()
        cp['eta_formatted'] = eta_dt.strftime('%b %d, %I:%M %p UTC')
        cp['elapsed_seconds'] = elapsed_sec
        cp['forecast_hour'] = hours_from_departure
        cp['eta_iso_hour'] = iso_hour

    return checkpoints
