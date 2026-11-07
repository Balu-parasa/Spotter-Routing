"""
OpenRouteService Routing Service.
Handles heavy vehicle route generation, alternative routes retrieval,
coordinate extraction, distance/time conversions, and API error handling.
"""

import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

ORS_DIRECTIONS_BASE_URL = "https://api.openrouteservice.org/v2/directions"
DEFAULT_PROFILE = "driving-hgv"
FALLBACK_PROFILE = "driving-car"
REQUEST_TIMEOUT_SECONDS = 15

# Conversion factor: 1 meter = 0.000621371 miles
METERS_TO_MILES = 0.000621371


class RoutingServiceError(Exception):
    """Custom exception for routing service failures."""
    def __init__(self, message, status_code=400, details=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details or {}


def format_duration(seconds: float) -> str:
    """Format duration in seconds to a human-readable string (e.g. '4 hrs 15 mins')."""
    total_minutes = int(round(seconds / 60))
    hours = total_minutes // 60
    minutes = total_minutes % 60
    if hours == 0:
        return f"{minutes} mins"
    elif minutes == 0:
        return f"{hours} hrs"
    return f"{hours} hrs {minutes} mins"


def get_ors_api_key() -> str:
    """Retrieve and validate the OpenRouteService API key from settings."""
    api_key = getattr(settings, 'OPENROUTESERVICE_API_KEY', '').strip()
    if not api_key or api_key == 'your_openrouteservice_api_key_here':
        raise RoutingServiceError(
            "OpenRouteService API key is missing or not configured. "
            "Please register a free API key at openrouteservice.org and add it to backend/.env under OPENROUTESERVICE_API_KEY.",
            status_code=503
        )
    return api_key


def generate_routes(start_coords: list, end_coords: list, profile: str = DEFAULT_PROFILE, target_alternatives: int = 3) -> dict:
    """
    Generate up to target_alternatives routes between start and end coordinates using OpenRouteService.
    
    Parameters:
        start_coords: [lat, lon] or [lon, lat] of origin
        end_coords: [lat, lon] or [lon, lat] of destination
        profile: Routing profile ('driving-hgv' for heavy goods vehicles, or 'driving-car')
        target_alternatives: Maximum number of alternative routes requested (up to 3)

    Returns:
        Dictionary containing routes list, profile used, and count statistics.
    """
    api_key = get_ors_api_key()

    # Normalize coordinates to ORS format: [longitude, latitude]
    start_lon_lat = [float(start_coords[1]), float(start_coords[0])]
    end_lon_lat = [float(end_coords[1]), float(end_coords[0])]

    url = f"{ORS_DIRECTIONS_BASE_URL}/{profile}/geojson"
    headers = {
        "Authorization": api_key,
        "Content-Type": "application/json; charset=utf-8",
        "Accept": "application/json, application/geo+json",
    }

    payload = {
        "coordinates": [start_lon_lat, end_lon_lat],
        "alternative_routes": {
            "target_count": target_alternatives,
            "weight_factor": 1.8,
            "share_factor": 0.85
        },
        "instructions": False,
        "units": "m"
    }

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=REQUEST_TIMEOUT_SECONDS)
    except requests.exceptions.Timeout:
        raise RoutingServiceError(
            "OpenRouteService request timed out. Please try again later.",
            status_code=504
        )
    except requests.exceptions.RequestException as exc:
        raise RoutingServiceError(
            f"Failed to communicate with OpenRouteService: {str(exc)}",
            status_code=502
        )

    # If driving-hgv fails due to vehicle access or profile restriction, try fallback to driving-car
    if response.status_code in (400, 404) and profile == DEFAULT_PROFILE:
        try:
            error_data = response.json()
            error_message = error_data.get('error', {}).get('message', '') if isinstance(error_data, dict) else ''
            logger.warning("driving-hgv routing profile failed (%s), attempting fallback to driving-car", error_message)
            return generate_routes(start_coords, end_coords, profile=FALLBACK_PROFILE, target_alternatives=target_alternatives)
        except Exception:
            pass

    if response.status_code != 200:
        _handle_ors_api_error(response)

    try:
        data = response.json()
    except ValueError:
        raise RoutingServiceError("Received invalid non-JSON response from OpenRouteService.", status_code=502)

    return parse_ors_geojson_response(data, profile_used=profile, target_alternatives=target_alternatives)


def _handle_ors_api_error(response: requests.Response):
    """Parse and raise standardized errors based on ORS HTTP status codes."""
    status_code = response.status_code
    try:
        err_json = response.json()
        error_info = err_json.get('error', {})
        if isinstance(error_info, dict):
            api_msg = error_info.get('message', '')
        else:
            api_msg = str(error_info)
    except Exception:
        api_msg = response.text[:200]

    if status_code == 401 or status_code == 403:
        raise RoutingServiceError(
            "OpenRouteService authentication failed. Please verify that your OPENROUTESERVICE_API_KEY in backend/.env is valid and active.",
            status_code=401,
            details={"api_message": api_msg}
        )
    elif status_code == 429:
        raise RoutingServiceError(
            "OpenRouteService rate limit or daily quota exceeded. Please wait or verify your account quota at openrouteservice.org.",
            status_code=429,
            details={"api_message": api_msg}
        )
    elif status_code == 400:
        raise RoutingServiceError(
            f"OpenRouteService could not find a route between the specified coordinates. ({api_msg})",
            status_code=400,
            details={"api_message": api_msg}
        )
    else:
        raise RoutingServiceError(
            f"OpenRouteService error (HTTP {status_code}): {api_msg}",
            status_code=status_code,
            details={"api_message": api_msg}
        )


def parse_ors_geojson_response(geojson_data: dict, profile_used: str = DEFAULT_PROFILE, target_alternatives: int = 3) -> dict:
    """
    Parse ORS GeoJSON response into our clean internal representation.
    Ensures:
    1. Up to 3 alternative routes are extracted without fabrication or duplicate padding.
    2. Coordinates are converted to standard [lat, lon] pairs for mapping and interpolation.
    3. Distances are converted from meters to miles.
    4. Duration is recorded in seconds and human-readable formats.
    """
    features = geojson_data.get('features', [])
    if not features:
        raise RoutingServiceError(
            "OpenRouteService returned no route features for the requested corridor.",
            status_code=404
        )

    # Strictly limit to top alternatives (at most target_alternatives, e.g. 3)
    # If 1 route returned -> keep 1. If 2 -> keep 2. If 3 -> keep 3. If >3 -> keep best 3.
    features = features[:target_alternatives]

    routes = []
    if len(features) == 1:
        route_labels = ["Route 1 (Primary)"]
    elif len(features) == 2:
        route_labels = ["Route 1 (Primary)", "Route 2 (Alternative)"]
    else:
        route_labels = ["Route 1 (Primary)", "Route 2 (Alternative A)", "Route 3 (Alternative B)"]

    for idx, feature in enumerate(features):
        properties = feature.get('properties', {})
        summary = properties.get('summary', {})
        geometry = feature.get('geometry', {})
        raw_coords = geometry.get('coordinates', [])

        if not raw_coords:
            continue

        distance_meters = float(summary.get('distance', 0.0))
        duration_seconds = float(summary.get('duration', 0.0))

        distance_miles = round(distance_meters * METERS_TO_MILES, 2)

        # Convert ORS [lon, lat] pairs to standard [lat, lon] pairs
        lat_lon_coords = [[float(pt[1]), float(pt[0])] for pt in raw_coords]

        # Extract segments if available for detailed step calculations
        segments = properties.get('segments', [])

        label = route_labels[idx] if idx < len(route_labels) else f"Route {idx + 1}"

        routes.append({
            "route_id": f"route_{idx + 1}",
            "route_index": idx,
            "name": label,
            "profile": profile_used,
            "distance_miles": distance_miles,
            "distance_meters": distance_meters,
            "duration_seconds": duration_seconds,
            "duration_formatted": format_duration(duration_seconds),
            "coordinates": lat_lon_coords,
            "coordinates_count": len(lat_lon_coords),
            "geojson_geometry": geometry,
            "summary": summary,
            "segments": segments,
        })

    actual_count = len(routes)

    # Explanation if fewer than requested alternatives were returned by the API
    notice = None
    if actual_count < target_alternatives:
        notice = (
            f"OpenRouteService returned {actual_count} route option(s) for this journey. "
            f"No additional distinct alternatives meet the weight and share thresholds without excessive detour."
        )

    return {
        "status": "success",
        "profile_used": profile_used,
        "requested_alternatives": target_alternatives,
        "returned_alternatives": actual_count,
        "notice": notice,
        "routes": routes
    }

