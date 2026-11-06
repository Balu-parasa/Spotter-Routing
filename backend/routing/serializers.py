"""
Serializers for Spotter Weather-Aware Truck Routing platform.
Validates trip planning inputs, coordinate boundaries, load limits, and interval choices.
"""

from rest_framework import serializers
from django.utils import timezone
from datetime import timedelta
import math


VALID_CHECKPOINT_INTERVALS = [10, 25, 50]
MAX_LEGAL_TRUCK_WEIGHT_LBS = 80000  # Standard US maximum gross vehicle weight rating


def haversine_distance_miles(lat1, lon1, lat2, lon2):
    """Calculate the great circle distance in miles between two points."""
    r_miles = 3958.8  # Earth radius in miles
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = math.sin(delta_phi / 2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return r_miles * c


class CoordinatesField(serializers.Field):
    """Validates [latitude, longitude] pairs."""
    def to_internal_value(self, data):
        if not isinstance(data, (list, tuple)) or len(data) != 2:
            raise serializers.ValidationError("Coordinates must be a [latitude, longitude] pair.")
        try:
            lat = float(data[0])
            lon = float(data[1])
        except (ValueError, TypeError):
            raise serializers.ValidationError("Coordinates must be numeric values.")

        if not (-90.0 <= lat <= 90.0):
            raise serializers.ValidationError(f"Latitude {lat} is out of valid range (-90 to +90).")
        if not (-180.0 <= lon <= 180.0):
            raise serializers.ValidationError(f"Longitude {lon} is out of valid range (-180 to +180).")

        return [lat, lon]

    def to_representation(self, value):
        return value


class LocationInputSerializer(serializers.Serializer):
    """Represents a geocoded location with label and coordinates."""
    label = serializers.CharField(max_length=255, required=False, allow_blank=True)
    name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    coords = CoordinatesField(required=True)


class TripPlannerRequestSerializer(serializers.Serializer):
    """
    Validates complete trip planner submission:
    - Origin & destination locations and coordinates
    - Departure date/time
    - Truck load weight (in pounds)
    - Checkpoint interval (10, 25, or 50 miles)
    """
    origin = LocationInputSerializer(required=True)
    destination = LocationInputSerializer(required=True)
    departure_time = serializers.DateTimeField(required=True)
    load_weight_lbs = serializers.FloatField(required=True, min_value=0, max_value=MAX_LEGAL_TRUCK_WEIGHT_LBS)
    checkpoint_interval = serializers.ChoiceField(choices=VALID_CHECKPOINT_INTERVALS, default=25)

    def validate_departure_time(self, value):
        # Allow departure times from 1 hour ago (to account for clock drift) up to 14 days in future
        now = timezone.now()
        min_allowed = now - timedelta(hours=2)
        max_allowed = now + timedelta(days=14)

        if value < min_allowed:
            raise serializers.ValidationError("Departure date and time cannot be in the past.")
        if value > max_allowed:
            raise serializers.ValidationError("Departure time cannot exceed 14 days into the future (weather forecast horizon).")
        return value

    def validate(self, attrs):
        origin_coords = attrs['origin']['coords']
        dest_coords = attrs['destination']['coords']

        # Enforce that origin and destination are distinct
        dist = haversine_distance_miles(
            origin_coords[0], origin_coords[1],
            dest_coords[0], dest_coords[1]
        )

        if dist < 0.2:  # Less than ~1000 feet
            raise serializers.ValidationError({
                "destination": "Origin and destination are identical or too close (less than 0.2 miles apart). Please specify different locations."
            })

        return attrs

