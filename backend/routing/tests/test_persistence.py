from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient
from rest_framework import status
from unittest.mock import patch

from routing.models import Trip, Route, Checkpoint


class PersistenceUnitTests(TestCase):
    def setUp(self):
        self.trip = Trip.objects.create(
            origin_label="Chicago, IL",
            origin_lat=41.8781,
            origin_lon=-87.6298,
            destination_label="Detroit, MI",
            destination_lat=42.3314,
            destination_lon=-83.0458,
            departure_time=timezone.now() + timedelta(hours=2),
            load_weight_lbs=38000,
            checkpoint_interval_miles=25,
            recommended_route_name="Route 1 (Primary)",
            all_routes_unsafe=False,
            full_analysis_cache={"status": "success", "sample": 123}
        )

        self.route = Route.objects.create(
            trip=self.trip,
            route_id_str="route_1",
            name="Route 1 (Primary)",
            distance_miles=280.5,
            duration_seconds=14400,
            duration_formatted="4 hrs",
            is_recommended=True,
            is_safe=True,
            average_risk=1.5
        )

        self.checkpoint = Checkpoint.objects.create(
            route=self.route,
            checkpoint_id_str="cp_0",
            index=0,
            latitude=41.8781,
            longitude=-87.6298,
            distance_miles=0.0,
            segment_miles=0.0,
            eta_formatted="Nov 07, 10:00 AM UTC",
            risk_level="Low"
        )

    def test_model_relationships(self):
        self.assertEqual(self.trip.routes.count(), 1)
        self.assertEqual(self.route.checkpoints.count(), 1)
        self.assertEqual(str(self.route), f"Route 1 (Primary) for Trip #{self.trip.id} (280.5 mi)")

    def test_trip_history_list_endpoint(self):
        client = APIClient()
        url = reverse('trip-history-list')
        response = client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]['origin'], "Chicago, IL")
        self.assertEqual(data[0]['destination'], "Detroit, MI")
        self.assertEqual(data[0]['recommended_route_name'], "Route 1 (Primary)")

    def test_trip_detail_endpoint_success(self):
        client = APIClient()
        url = reverse('trip-detail', kwargs={'pk': self.trip.id})
        response = client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data['status'], "success")
        self.assertEqual(data['sample'], 123)

    def test_trip_detail_endpoint_not_found(self):
        client = APIClient()
        url = reverse('trip-detail', kwargs={'pk': 999999})
        response = client.get(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

