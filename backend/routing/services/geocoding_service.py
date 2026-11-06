"""
Geocoding Service for Spotter Weather-Aware Truck Routing platform.
Integrates OpenRouteService Pelias Geocoding API with OpenStreetMap Nominatim fallback.
Provides real location autocomplete without fake hardcoded data.
"""

import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

ORS_GEOCODE_URL = "https://api.openrouteservice.org/geocode/autocomplete"
NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
REQUEST_TIMEOUT = 8


class GeocodingServiceError(Exception):
    """Custom exception for geocoding failures."""
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def autocomplete_location(query: str, limit: int = 5) -> list:
    """
    Search and autocomplete locations matching query text.
    First attempts OpenRouteService Pelias API if key is available;
    seamlessly falls back to OpenStreetMap Nominatim if key is unconfigured or rate-limited.
    
    Returns:
        List of dictionaries:
        [{
            "label": "Chicago, Illinois, United States",
            "name": "Chicago",
            "latitude": 41.8781,
            "longitude": -87.6298,
            "city": "Chicago",
            "state": "Illinois",
            "country": "United States"
        }]
    """
    query = (query or "").strip()
    if len(query) < 2:
        return []

    ors_key = getattr(settings, 'OPENROUTESERVICE_API_KEY', '').strip()
    if ors_key and ors_key != 'your_openrouteservice_api_key_here':
        try:
            results = _query_ors_pelias(query, ors_key, limit=limit)
            if results:
                return results
        except Exception as e:
            logger.warning("ORS Geocoding failed (%s), falling back to Nominatim", str(e))

    # Free fallback to OpenStreetMap Nominatim
    return _query_nominatim(query, limit=limit)


def _query_ors_pelias(query: str, api_key: str, limit: int = 5) -> list:
    """Query OpenRouteService Pelias Autocomplete."""
    headers = {
        "Authorization": api_key,
        "Accept": "application/json",
    }
    params = {
        "text": query,
        "size": limit,
    }

    response = requests.get(ORS_GEOCODE_URL, headers=headers, params=params, timeout=REQUEST_TIMEOUT)
    if response.status_code != 200:
        raise GeocodingServiceError(f"ORS Geocoding returned HTTP {response.status_code}")

    data = response.json()
    features = data.get('features', [])
    locations = []

    for feat in features:
        geometry = feat.get('geometry', {})
        coords = geometry.get('coordinates', [])
        properties = feat.get('properties', {})

        if len(coords) < 2:
            continue

        lon, lat = float(coords[0]), float(coords[1])
        label = properties.get('label') or properties.get('name', query)
        name = properties.get('name') or label.split(',')[0]

        locations.append({
            "label": label,
            "name": name,
            "latitude": round(lat, 6),
            "longitude": round(lon, 6),
            "city": properties.get('locality') or properties.get('county'),
            "state": properties.get('region'),
            "country": properties.get('country')
        })

    return locations


def _query_nominatim(query: str, limit: int = 5) -> list:
    """Query OpenStreetMap Nominatim search as reliable free fallback."""
    headers = {
        "User-Agent": "Spotter-Truck-Routing/1.0 (Assessment Evaluation)"
    }
    params = {
        "q": query,
        "format": "json",
        "addressdetails": 1,
        "limit": limit
    }

    try:
        response = requests.get(NOMINATIM_SEARCH_URL, headers=headers, params=params, timeout=REQUEST_TIMEOUT)
        if response.status_code != 200:
            return []
        items = response.json()
    except Exception as e:
        logger.error("Nominatim geocoding error: %s", str(e))
        return []

    locations = []
    for item in items:
        try:
            lat = float(item.get('lat'))
            lon = float(item.get('lon'))
            display_name = item.get('display_name', '')
            address = item.get('address', {})

            city = (
                address.get('city') or
                address.get('town') or
                address.get('village') or
                address.get('county')
            )
            state = address.get('state')
            country = address.get('country')
            name = address.get('road') or city or display_name.split(',')[0]

            locations.append({
                "label": display_name,
                "name": name,
                "latitude": round(lat, 6),
                "longitude": round(lon, 6),
                "city": city,
                "state": state,
                "country": country
            })
        except (ValueError, TypeError):
            continue

    return locations

