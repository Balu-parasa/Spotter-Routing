from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from unittest.mock import patch, MagicMock
from rest_framework.test import APIClient
from rest_framework import status
from routing.services.geocoding_service import (
    autocomplete_location,
    _query_ors_pelias,
    _query_nominatim
)
from routing.serializers import TripPlannerRequestSerializer


class GeocodingServiceTests(TestCase):
    def test_short_query_returns_empty_list(self):
        self.assertEqual(autocomplete_location(""), [])
        self.assertEqual(autocomplete_location("a"), [])

    @patch('routing.services.geocoding_service.requests.get')
    def test_query_ors_pelias_parsing(self, mock_get):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "features": [
                {
                    "geometry": {"coordinates": [-87.6298, 41.8781]},
                    "properties": {
                        "label": "Chicago, IL, USA",
                        "name": "Chicago",
                        "locality": "Chicago",
                        "region": "Illinois",
                        "country": "United States"
                    }
                }
            ]
        }
        mock_get.return_value = mock_response

        results = _query_ors_pelias("Chicago", api_key="dummy_key", limit=1)
        self.assertEqual(len(results), 1)
        item = results[0]
        self.assertEqual(item["name"], "Chicago")
        self.assertEqual(item["latitude"], 41.8781)
        self.assertEqual(item["longitude"], -87.6298)
        self.assertEqual(item["city"], "Chicago")
        self.assertEqual(item["state"], "Illinois")

    @patch('routing.services.geocoding_service.requests.get')
    def test_query_nominatim_parsing(self, mock_get):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = [
            {
                "lat": "40.712776",
                "lon": "-74.005974",
                "display_name": "New York, United States",
                "address": {
                    "city": "New York",
                    "state": "New York",
                    "country": "United States"
                }
            }
        ]
        mock_get.return_value = mock_response

        results = _query_nominatim("New York", limit=1)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["latitude"], 40.712776)
        self.assertEqual(results[0]["longitude"], -74.005974)
        self.assertEqual(results[0]["city"], "New York")


class TripPlannerSerializerTests(TestCase):
    def setUp(self):
        self.valid_data = {
            "origin": {
                "label": "Chicago, IL",
                "name": "Chicago",
                "coords": [41.8781, -87.6298]
            },
            "destination": {
                "label": "Detroit, MI",
                "name": "Detroit",
                "coords": [42.3314, -83.0458]
            },
            "departure_time": (timezone.now() + timedelta(hours=2)).isoformat(),
            "load_weight_lbs": 35000,
            "checkpoint_interval": 25
        }

    def test_valid_data_passes(self):
        serializer = TripPlannerRequestSerializer(data=self.valid_data)
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_identical_origin_and_destination_rejected(self):
        data = self.valid_data.copy()
        data["destination"] = data["origin"]
        serializer = TripPlannerRequestSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn("destination", serializer.errors)

    def test_invalid_interval_rejected(self):
        data = self.valid_data.copy()
        data["checkpoint_interval"] = 15  # Only 10, 25, 50 allowed
        serializer = TripPlannerRequestSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn("checkpoint_interval", serializer.errors)

    def test_negative_weight_rejected(self):
        data = self.valid_data.copy()
        data["load_weight_lbs"] = -500
        serializer = TripPlannerRequestSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn("load_weight_lbs", serializer.errors)

    def test_excessive_weight_rejected(self):
        data = self.valid_data.copy()
        data["load_weight_lbs"] = 90000  # Above 80,000 lbs max legal weight
        serializer = TripPlannerRequestSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn("load_weight_lbs", serializer.errors)

    def test_past_departure_time_rejected(self):
        data = self.valid_data.copy()
        data["departure_time"] = (timezone.now() - timedelta(days=2)).isoformat()
        serializer = TripPlannerRequestSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn("departure_time", serializer.errors)


class GeocodeAutocompleteAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('geocode-autocomplete')

    def test_empty_query_returns_empty_list(self):
        response = self.client.get(self.url, {"text": ""})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json(), [])

    @patch('routing.services.geocoding_service._query_nominatim')
    def test_successful_autocomplete_returns_candidates(self, mock_nominatim):
        mock_nominatim.return_value = [
            {
                "label": "Chicago, Illinois, USA",
                "name": "Chicago",
                "latitude": 41.8781,
                "longitude": -87.6298,
                "city": "Chicago",
                "state": "Illinois",
                "country": "United States"
            }
        ]

        response = self.client.get(self.url, {"text": "Chicago"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["name"], "Chicago")

