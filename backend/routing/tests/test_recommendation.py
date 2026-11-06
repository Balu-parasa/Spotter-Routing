from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from unittest.mock import patch, MagicMock
from rest_framework.test import APIClient
from rest_framework import status

from routing.services.recommendation_service import (
    calculate_route_risk_summary,
    recommend_best_route,
    format_time_diff
)
from routing.services.risk_service import (
    RISK_LOW,
    RISK_MODERATE,
    RISK_HIGH,
    RISK_SEVERE,
    RISK_NO_TRAVEL
)


class RecommendationServiceUnitTests(TestCase):
    def test_calculate_route_risk_summary(self):
        checkpoints = [
            {"checkpoint_id": "cp_0", "segment_miles": 0.0, "risk_level": RISK_LOW, "is_no_travel": False},
            {"checkpoint_id": "cp_1", "segment_miles": 25.0, "risk_level": RISK_LOW, "is_no_travel": False},
            {"checkpoint_id": "cp_2", "segment_miles": 25.0, "risk_level": RISK_MODERATE, "is_no_travel": False},
            {"checkpoint_id": "cp_3", "segment_miles": 25.0, "risk_level": RISK_HIGH, "is_no_travel": False},
            {"checkpoint_id": "cp_4", "segment_miles": 25.0, "risk_level": RISK_SEVERE, "is_no_travel": False},
        ]
        summary = calculate_route_risk_summary(checkpoints, total_distance_miles=100.0, total_duration_seconds=7200)
        self.assertTrue(summary['is_safe'])
        self.assertEqual(summary['low_risk_miles'], 25.0)
        self.assertEqual(summary['moderate_risk_miles'], 25.0)
        self.assertEqual(summary['high_risk_miles'], 25.0)
        self.assertEqual(summary['severe_risk_miles'], 25.0)
        self.assertEqual(summary['no_travel_miles'], 0.0)
        self.assertEqual(summary['high_risk_checkpoints_count'], 1)
        self.assertEqual(summary['severe_risk_checkpoints_count'], 1)
        # Weighted avg: (25*1 + 25*2 + 25*3 + 25*4) / 100 = 250 / 100 = 2.50
        self.assertEqual(summary['average_risk'], 2.5)

    def test_no_travel_marks_route_unsafe(self):
        checkpoints = [
            {"checkpoint_id": "cp_0", "segment_miles": 0.0, "risk_level": RISK_LOW, "is_no_travel": False},
            {"checkpoint_id": "cp_1", "segment_miles": 50.0, "risk_level": RISK_NO_TRAVEL, "is_no_travel": True},
        ]
        summary = calculate_route_risk_summary(checkpoints, total_distance_miles=50.0, total_duration_seconds=3600)
        self.assertFalse(summary['is_safe'])
        self.assertEqual(summary['no_travel_miles'], 50.0)
        self.assertEqual(summary['no_travel_segments_count'], 1)

    def test_lexicographic_priority_1_fewest_severe_miles(self):
        # Route 1: 0 severe miles, 30 high miles, duration 4 hours
        # Route 2: 5 severe miles, 0 high miles, duration 3 hours (faster, but has severe!)
        routes = [
            {
                "route_id": "r1", "name": "Route 1", "duration_seconds": 14400, "duration_formatted": "4 hrs",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 30.0, "average_risk": 2.0}
            },
            {
                "route_id": "r2", "name": "Route 2", "duration_seconds": 10800, "duration_formatted": "3 hrs",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 5.0, "high_risk_miles": 0.0, "average_risk": 1.8}
            }
        ]
        rec = recommend_best_route(routes)
        self.assertEqual(rec['recommended_route_id'], "r1")

    def test_lexicographic_priority_2_fewest_high_miles(self):
        # Severe miles are equal (0.0). Route 1 has 10 high miles, Route 2 has 20 high miles.
        routes = [
            {
                "route_id": "r1", "name": "Route 1", "duration_seconds": 12000, "duration_formatted": "3h 20m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 10.0, "average_risk": 2.0}
            },
            {
                "route_id": "r2", "name": "Route 2", "duration_seconds": 10000, "duration_formatted": "2h 45m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 20.0, "average_risk": 2.1}
            }
        ]
        rec = recommend_best_route(routes)
        self.assertEqual(rec['recommended_route_id'], "r1")

    def test_lexicographic_priority_3_lowest_average_risk(self):
        # Severe miles (0.0) and high miles (0.0) equal. Route 1 has avg risk 1.4, Route 2 has avg risk 1.8.
        routes = [
            {
                "route_id": "r1", "name": "Route 1", "duration_seconds": 12000, "duration_formatted": "3h 20m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 0.0, "average_risk": 1.4}
            },
            {
                "route_id": "r2", "name": "Route 2", "duration_seconds": 10000, "duration_formatted": "2h 45m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 0.0, "average_risk": 1.8}
            }
        ]
        rec = recommend_best_route(routes)
        self.assertEqual(rec['recommended_route_id'], "r1")

    def test_lexicographic_priority_4_shortest_duration(self):
        # Severe, high, and avg risk identical. Shorter travel duration wins.
        routes = [
            {
                "route_id": "r1", "name": "Route 1", "duration_seconds": 12000, "duration_formatted": "3h 20m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 0.0, "average_risk": 1.5}
            },
            {
                "route_id": "r2", "name": "Route 2", "duration_seconds": 9000, "duration_formatted": "2h 30m",
                "risk_summary": {"is_safe": True, "severe_risk_miles": 0.0, "high_risk_miles": 0.0, "average_risk": 1.5}
            }
        ]
        rec = recommend_best_route(routes)
        self.assertEqual(rec['recommended_route_id'], "r2")

    def test_all_routes_unsafe_disqualifies_all(self):
        routes = [
            {
                "route_id": "r1", "name": "Route 1", "duration_seconds": 7200, "duration_formatted": "2 hrs",
                "risk_summary": {"is_safe": False, "no_travel_segments_count": 2, "no_travel_miles": 35.0}
            },
            {
                "route_id": "r2", "name": "Route 2", "duration_seconds": 9000, "duration_formatted": "2h 30m",
                "risk_summary": {"is_safe": False, "no_travel_segments_count": 1, "no_travel_miles": 20.0}
            }
        ]
        rec = recommend_best_route(routes)
        self.assertTrue(rec['all_routes_unsafe'])
        self.assertIsNone(rec['recommended_route_id'])
        self.assertIn("NO SAFE ROUTE AVAILABLE", rec['recommendation_reason'])


class AnalyzeRoutesAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('route-analyze')
        self.valid_payload = {
            "origin": {
                "label": "Chicago, IL",
                "coords": [41.8781, -87.6298]
            },
            "destination": {
                "label": "Detroit, MI",
                "coords": [42.3314, -83.0458]
            },
            "departure_time": (timezone.now() + timedelta(hours=2)).isoformat(),
            "load_weight_lbs": 35000,
            "checkpoint_interval": 50
        }

    @override_settings(OPENROUTESERVICE_API_KEY='dummy_test_key')
    @patch('routing.views.generate_routes')
    @patch('routing.views.attach_weather_to_checkpoints')
    @patch('routing.views.get_48h_forecast_matrix')
    def test_successful_analyze_endpoint(self, mock_matrix, mock_weather, mock_routes):
        mock_routes.return_value = {
            "profile_used": "driving-hgv",
            "requested_alternatives": 3,
            "returned_alternatives": 1,
            "notice": None,
            "routes": [
                {
                    "route_id": "route_1",
                    "route_index": 0,
                    "name": "Route 1 (Primary)",
                    "distance_miles": 100.0,
                    "duration_seconds": 7200,
                    "duration_formatted": "2 hrs",
                    "coordinates": [[41.8781, -87.6298], [42.0, -85.0], [42.3314, -83.0458]],
                    "geojson_geometry": {"type": "LineString", "coordinates": []}
                }
            ]
        }

        # Mock weather returned for checkpoints
        def mock_weather_attach(checkpoints):
            for cp in checkpoints:
                cp['weather'] = {
                    "available": True,
                    "wind_speed_mph": 15.0,
                    "rain_in_per_hr": 0.0,
                    "snow_in_per_hr": 0.0,
                    "temperature_f": 65.0,
                    "condition": "Clear"
                }
            return checkpoints

        mock_weather.side_effect = mock_weather_attach
        mock_matrix.return_value = {"time_series": [], "matrix": {}}

        response = self.client.post(self.url, self.valid_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()

        self.assertEqual(data["status"], "success")
        self.assertIn("recommendation", data)
        self.assertEqual(data["recommendation"]["recommended_route_id"], "route_1")
        self.assertIn("routes", data)
        self.assertEqual(len(data["routes"]), 1)

        r1 = data["routes"][0]
        self.assertIn("risk_summary", r1)
        self.assertTrue(r1["risk_summary"]["is_safe"])
        self.assertIn("checkpoints", r1)
        self.assertGreater(len(r1["checkpoints"]), 0)

