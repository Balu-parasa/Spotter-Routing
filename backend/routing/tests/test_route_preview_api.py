from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient
from unittest.mock import patch


class RoutePreviewAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('route-preview')

    def test_missing_coordinates_returns_400(self):
        response = self.client.post(self.url, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("required", response.json()["error"])

    def test_identical_coordinates_returns_400(self):
        response = self.client.post(
            self.url,
            {"start_coords": [40.7128, -74.0060], "end_coords": [40.7128, -74.0060]},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("cannot be identical", response.json()["error"])

    @override_settings(OPENROUTESERVICE_API_KEY='')
    def test_missing_api_key_returns_503(self):
        response = self.client.post(
            self.url,
            {"start_coords": [40.7128, -74.0060], "end_coords": [39.9526, -75.1652]},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("OPENROUTESERVICE_API_KEY", response.json()["error"])

    @override_settings(OPENROUTESERVICE_API_KEY='valid_dummy_key')
    @patch('routing.services.routing_service.requests.post')
    def test_successful_preview_returns_routes(self, mock_post):
        mock_post.return_value.status_code = 200
        mock_post.return_value.json.return_value = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[-74.006, 40.7128], [-75.165, 39.9526]]
                    },
                    "properties": {
                        "summary": {"distance": 150000, "duration": 6000}
                    }
                }
            ]
        }

        response = self.client.post(
            self.url,
            {"start_coords": [40.7128, -74.0060], "end_coords": [39.9526, -75.1652]},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data["returned_alternatives"], 1)
        self.assertEqual(len(data["routes"]), 1)
        self.assertEqual(data["routes"][0]["distance_miles"], 93.21)

