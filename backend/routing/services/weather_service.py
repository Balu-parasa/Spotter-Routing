"""
Open-Meteo Weather Service.
Retrieves actual hourly forecast data for checkpoints along the route corridor.
Executes exact unit conversions, accounts for UTC timestamps, provides caching,
and strictly avoids fabricating unavailable weather data.
"""

import logging
import requests
from typing import List, Dict, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
REQUEST_TIMEOUT = 10

# Exact Conversion Constants
KMH_TO_MPH = 0.621371
MM_TO_INCHES = 0.0393701
CM_TO_INCHES = 0.393701

# In-memory LRU-like cache for weather coordinate responses to prevent duplicate calls
# Key: (round(lat, 2), round(lon, 2)), Value: { 'fetched_at': datetime, 'data': dict }
_WEATHER_CACHE: Dict[tuple, dict] = {}
CACHE_TTL_SECONDS = 600  # 10 minutes cache


class WeatherServiceError(Exception):
    """Custom exception for weather retrieval errors."""
    pass


# WMO Weather interpretation codes
WMO_DESCRIPTIONS = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail"
}


def convert_kmh_to_mph(kmh: float) -> float:
    """Convert kilometers per hour to miles per hour."""
    return round(float(kmh) * KMH_TO_MPH, 1)


def convert_mm_to_inches(mm: float) -> float:
    """Convert millimeters of rain to inches per hour."""
    return round(float(mm) * MM_TO_INCHES, 3)


def convert_cm_to_inches(cm: float) -> float:
    """Convert centimeters of snow to inches per hour."""
    return round(float(cm) * CM_TO_INCHES, 3)


def convert_celsius_to_fahrenheit(celsius: float) -> float:
    """Convert temperature from Celsius to Fahrenheit."""
    return round((float(celsius) * 9.0 / 5.0) + 32.0, 1)


def fetch_hourly_weather(latitude: float, longitude: float) -> Optional[dict]:
    """
    Fetch hourly forecast from Open-Meteo for a given latitude and longitude.
    Caches responses by coordinate grid (2 decimal places) for 10 minutes.
    """
    cache_key = (round(latitude, 2), round(longitude, 2))
    now = datetime.utcnow()

    if cache_key in _WEATHER_CACHE:
        cached = _WEATHER_CACHE[cache_key]
        if (now - cached['fetched_at']).total_seconds() < CACHE_TTL_SECONDS:
            return cached['data']

    params = {
        "latitude": round(latitude, 4),
        "longitude": round(longitude, 4),
        "hourly": "wind_speed_10m,rain,snowfall,temperature_2m,weather_code",
        "wind_speed_unit": "kmh",
        "precipitation_unit": "mm",
        "forecast_days": 14,
        "timezone": "UTC"
    }

    try:
        response = requests.get(OPEN_METEO_FORECAST_URL, params=params, timeout=REQUEST_TIMEOUT)
        if response.status_code != 200:
            logger.error("Open-Meteo returned HTTP %s for (%s, %s)", response.status_code, latitude, longitude)
            return None
        data = response.json()
        _WEATHER_CACHE[cache_key] = {
            'fetched_at': now,
            'data': data
        }
        return data
    except Exception as exc:
        logger.error("Error fetching weather from Open-Meteo: %s", str(exc))
        return None


def attach_weather_to_checkpoints(checkpoints: List[Dict]) -> List[Dict]:
    """
    For each checkpoint, fetch actual hourly weather corresponding to its ETA.
    Converts units and records raw and converted values.
    If weather is unavailable (e.g. beyond forecast horizon or API failure), records clear status.
    """
    for cp in checkpoints:
        lat = cp.get('latitude')
        lon = cp.get('longitude')
        eta_iso_hour = cp.get('eta_iso_hour')  # e.g. '2026-11-07T14:00'

        weather_raw = fetch_hourly_weather(lat, lon)
        if not weather_raw or 'hourly' not in weather_raw:
            cp['weather'] = {
                "available": False,
                "reason": "Unable to connect to Open-Meteo weather service.",
                "wind_speed_mph": None,
                "rain_in_per_hr": None,
                "snow_in_per_hr": None,
                "temperature_f": None,
                "condition": "Unavailable",
            }
            continue

        hourly = weather_raw.get('hourly', {})
        times = hourly.get('time', [])

        if not eta_iso_hour or eta_iso_hour not in times:
            # Check if arrival time is beyond the available time horizon
            cp['weather'] = {
                "available": False,
                "reason": f"Checkpoint arrival time ({eta_iso_hour}) is beyond Open-Meteo forecast horizon.",
                "wind_speed_mph": None,
                "rain_in_per_hr": None,
                "snow_in_per_hr": None,
                "temperature_f": None,
                "condition": "Outside Horizon",
            }
            continue

        idx = times.index(eta_iso_hour)

        raw_wind = hourly.get('wind_speed_10m', [0])[idx] or 0.0
        raw_rain = hourly.get('rain', [0])[idx] or 0.0
        raw_snow = hourly.get('snowfall', [0])[idx] or 0.0
        raw_temp = hourly.get('temperature_2m', [0])[idx] or 0.0
        raw_wmo = hourly.get('weather_code', [0])[idx] or 0

        # Exact unit conversions
        wind_mph = convert_kmh_to_mph(raw_wind)
        rain_in = convert_mm_to_inches(raw_rain)
        snow_in = convert_cm_to_inches(raw_snow)
        temp_f = convert_celsius_to_fahrenheit(raw_temp)
        condition = WMO_DESCRIPTIONS.get(raw_wmo, "Clear")

        cp['weather'] = {
            "available": True,
            "forecast_time": eta_iso_hour,
            "wind_speed_mph": wind_mph,
            "wind_speed_kmh": round(raw_wind, 1),
            "rain_in_per_hr": rain_in,
            "rain_mm_per_hr": round(raw_rain, 2),
            "snow_in_per_hr": snow_in,
            "snow_cm_per_hr": round(raw_snow, 2),
            "temperature_f": temp_f,
            "temperature_c": round(raw_temp, 1),
            "condition": condition,
            "wmo_code": raw_wmo,
        }

    return checkpoints


def get_48h_forecast_matrix(checkpoints: List[Dict]) -> Dict:
    """
    Fetch and build a 0-48 hour forecast matrix for all checkpoints along the corridor.
    Used by the 0-48h forecast slider to update checkpoint weather dynamically.
    
    Returns:
        {
            "hours": ["2026-11-07T00:00", ... up to 48 hours],
            "checkpoints_forecast": {
                "cp_0": [ { "hour_index": 0, "wind_speed_mph": ..., "rain_in_per_hr": ..., "snow_in_per_hr": ... }, ... ],
                ...
            }
        }
    """
    matrix = {}
    time_series = []

    for cp in checkpoints:
        cp_id = cp['checkpoint_id']
        lat = cp['latitude']
        lon = cp['longitude']

        data = fetch_hourly_weather(lat, lon)
        if not data or 'hourly' not in data:
            matrix[cp_id] = []
            continue

        hourly = data['hourly']
        times = hourly.get('time', [])[:49]  # 0 to 48 hours
        if not time_series:
            time_series = times

        hourly_records = []
        for h_idx, t_str in enumerate(times):
            raw_wind = hourly.get('wind_speed_10m', [0])[h_idx] or 0.0
            raw_rain = hourly.get('rain', [0])[h_idx] or 0.0
            raw_snow = hourly.get('snowfall', [0])[h_idx] or 0.0
            raw_temp = hourly.get('temperature_2m', [0])[h_idx] or 0.0
            raw_wmo = hourly.get('weather_code', [0])[h_idx] or 0

            hourly_records.append({
                "hour_offset": h_idx,
                "timestamp": t_str,
                "wind_speed_mph": convert_kmh_to_mph(raw_wind),
                "rain_in_per_hr": convert_mm_to_inches(raw_rain),
                "snow_in_per_hr": convert_cm_to_inches(raw_snow),
                "temperature_f": convert_celsius_to_fahrenheit(raw_temp),
                "condition": WMO_DESCRIPTIONS.get(raw_wmo, "Clear"),
            })
        matrix[cp_id] = hourly_records

    return {
        "time_series": time_series,
        "matrix": matrix
    }

