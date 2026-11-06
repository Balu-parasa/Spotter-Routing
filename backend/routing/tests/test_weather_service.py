from django.test import TestCase
from unittest.mock import patch, MagicMock
from routing.services.weather_service import (
    convert_kmh_to_mph,
    convert_mm_to_inches,
    convert_cm_to_inches,
    convert_celsius_to_fahrenheit,
    attach_weather_to_checkpoints,
    get_48h_forecast_matrix,
    _WEATHER_CACHE
)


class WeatherServiceUnitTests(TestCase):
    def setUp(self):
        _WEATHER_CACHE.clear()

    def test_unit_conversions(self):
        # 1 km/h = 0.621371 mph -> 100 km/h = 62.1 mph
        self.assertEqual(convert_kmh_to_mph(100.0), 62.1)
        self.assertEqual(convert_kmh_to_mph(40.0), 24.9)

        # 1 mm = 0.0393701 inches -> 25.4 mm = 1.0 inches
        self.assertEqual(convert_mm_to_inches(25.4), 1.0)
        self.assertEqual(convert_mm_to_inches(10.0), 0.394)

        # 1 cm = 0.393701 inches -> 2.54 cm = 1.0 inches
        self.assertEqual(convert_cm_to_inches(2.54), 1.0)
        self.assertEqual(convert_cm_to_inches(5.0), 1.969)

        # Celsius to Fahrenheit: 0 C = 32 F, 20 C = 68 F
        self.assertEqual(convert_celsius_to_fahrenheit(0.0), 32.0)
        self.assertEqual(convert_celsius_to_fahrenheit(20.0), 68.0)

    @patch('routing.services.weather_service.requests.get')
    def test_attach_weather_to_checkpoints_success(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "hourly": {
                "time": ["2026-11-10T08:00", "2026-11-10T09:00", "2026-11-10T10:00"],
                "wind_speed_10m": [30.0, 45.0, 60.0],  # km/h
                "rain": [0.0, 5.0, 15.0],              # mm
                "snowfall": [0.0, 1.0, 3.0],          # cm
                "temperature_2m": [10.0, 12.0, 14.0],  # C
                "weather_code": [1, 61, 71]
            }
        }
        mock_get.return_value = mock_resp

        checkpoints = [
            {
                "checkpoint_id": "cp_0",
                "latitude": 41.8781,
                "longitude": -87.6298,
                "eta_iso_hour": "2026-11-10T09:00"
            }
        ]

        result = attach_weather_to_checkpoints(checkpoints)
        self.assertEqual(len(result), 1)
        w = result[0]['weather']
        self.assertTrue(w['available'])
        self.assertEqual(w['forecast_time'], "2026-11-10T09:00")
        # 45 km/h -> 28.0 mph
        self.assertEqual(w['wind_speed_mph'], 28.0)
        # 5 mm -> 0.197 in
        self.assertEqual(w['rain_in_per_hr'], 0.197)
        # 1 cm -> 0.394 in
        self.assertEqual(w['snow_in_per_hr'], 0.394)
        # 12 C -> 53.6 F
        self.assertEqual(w['temperature_f'], 53.6)
        self.assertEqual(w['condition'], "Slight rain")

    @patch('routing.services.weather_service.requests.get')
    def test_attach_weather_outside_horizon(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "hourly": {
                "time": ["2026-11-10T08:00", "2026-11-10T09:00"],
                "wind_speed_10m": [20.0, 25.0],
                "rain": [0.0, 0.0],
                "snowfall": [0.0, 0.0],
                "temperature_2m": [15.0, 16.0],
                "weather_code": [0, 0]
            }
        }
        mock_get.return_value = mock_resp

        checkpoints = [
            {
                "checkpoint_id": "cp_0",
                "latitude": 41.8781,
                "longitude": -87.6298,
                "eta_iso_hour": "2026-12-01T12:00"  # Far beyond available forecast dates
            }
        ]

        result = attach_weather_to_checkpoints(checkpoints)
        w = result[0]['weather']
        self.assertFalse(w['available'])
        self.assertIn("beyond Open-Meteo forecast horizon", w['reason'])
        self.assertIsNone(w['wind_speed_mph'])
        self.assertIsNone(w['rain_in_per_hr'])
        self.assertIsNone(w['snow_in_per_hr'])

    @patch('routing.services.weather_service.requests.get')
    def test_attach_weather_api_failure_handled_gracefully(self, mock_get):
        mock_get.side_effect = Exception("Connection timed out")

        checkpoints = [
            {
                "checkpoint_id": "cp_0",
                "latitude": 41.8781,
                "longitude": -87.6298,
                "eta_iso_hour": "2026-11-10T08:00"
            }
        ]

        result = attach_weather_to_checkpoints(checkpoints)
        w = result[0]['weather']
        self.assertFalse(w['available'])
        self.assertIn("Unable to connect", w['reason'])
        self.assertIsNone(w['wind_speed_mph'])

