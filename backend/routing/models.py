"""
Django Database Models for Spotter Weather-Aware Truck Routing platform.
Stores trips, routes, checkpoints, weather variables, and risk classifications.
Compatible with SQLite (development) and PostgreSQL (production).
"""

from django.db import models
from django.utils import timezone


class Trip(models.Model):
    """
    Represents a planned freight journey submitted by the user.
    """
    origin_label = models.CharField(max_length=255)
    origin_lat = models.FloatField()
    origin_lon = models.FloatField()

    destination_label = models.CharField(max_length=255)
    destination_lat = models.FloatField()
    destination_lon = models.FloatField()

    departure_time = models.DateTimeField()
    load_weight_lbs = models.FloatField(help_text="Truck load weight in pounds")
    checkpoint_interval_miles = models.IntegerField(default=25, help_text="Interval in miles: 10, 25, or 50")

    recommended_route_name = models.CharField(max_length=150, null=True, blank=True)
    all_routes_unsafe = models.BooleanField(default=False)
    recommendation_reason = models.TextField(null=True, blank=True)

    # Full analysis cache to reopen past trips with 100% fidelity without re-querying external APIs
    full_analysis_cache = models.JSONField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Trip #{self.id}: {self.origin_label} -> {self.destination_label} ({self.created_at.strftime('%Y-%m-%d %H:%M')})"


class Route(models.Model):
    """
    Represents an alternative route option generated for a Trip.
    """
    trip = models.ForeignKey(Trip, on_delete=models.CASCADE, related_name='routes')
    route_id_str = models.CharField(max_length=50, help_text="Internal id e.g. route_1")
    name = models.CharField(max_length=150, help_text="e.g. Route 1 (Primary)")
    profile = models.CharField(max_length=50, default='driving-hgv')

    distance_miles = models.FloatField()
    duration_seconds = models.FloatField()
    duration_formatted = models.CharField(max_length=50)

    is_recommended = models.BooleanField(default=False)
    is_safe = models.BooleanField(default=True)
    recommendation_status = models.CharField(max_length=50, default='Alternative')

    severe_risk_miles = models.FloatField(default=0.0)
    high_risk_miles = models.FloatField(default=0.0)
    moderate_risk_miles = models.FloatField(default=0.0)
    low_risk_miles = models.FloatField(default=0.0)
    no_travel_miles = models.FloatField(default=0.0)
    average_risk = models.FloatField(default=1.0)

    coordinates = models.JSONField(default=list)
    risk_summary = models.JSONField(default=dict)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f"{self.name} for Trip #{self.trip_id} ({self.distance_miles} mi)"


class Checkpoint(models.Model):
    """
    Represents a weather checkpoint along an alternative route.
    """
    route = models.ForeignKey(Route, on_delete=models.CASCADE, related_name='checkpoints')
    checkpoint_id_str = models.CharField(max_length=50, help_text="e.g. cp_0")
    index = models.IntegerField()

    latitude = models.FloatField()
    longitude = models.FloatField()
    distance_miles = models.FloatField()
    segment_miles = models.FloatField(default=0.0)

    eta = models.DateTimeField(null=True, blank=True)
    eta_formatted = models.CharField(max_length=100)

    # Weather observations
    wind_speed_mph = models.FloatField(null=True, blank=True)
    rain_in_per_hr = models.FloatField(null=True, blank=True)
    snow_in_per_hr = models.FloatField(null=True, blank=True)
    temperature_f = models.FloatField(null=True, blank=True)
    condition = models.CharField(max_length=100, default='Clear')

    # Risk classifications
    raw_weather_risk = models.CharField(max_length=50, default='Low')
    final_risk = models.CharField(max_length=50, default='Low')
    risk_level = models.CharField(max_length=50, default='Low')
    is_no_travel = models.BooleanField(default=False)
    risk_color = models.CharField(max_length=20, default='#16A34A')
    explanation = models.TextField(null=True, blank=True)

    class Meta:
        ordering = ['index']

    def __str__(self):
        return f"Checkpoint #{self.index} on Route #{self.route_id} ({self.distance_miles} mi)"
