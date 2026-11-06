from django.test import TestCase, override_settings
from unittest.mock import patch, MagicMock
from routing.services.routing_service import (
    format_duration,
    get_ors_api_key,
    parse_ors_geojson_response,
    generate_routes,
    RoutingServiceError,
    METERS_TO_MILES
)


class RoutingServiceUnitTests(TestCase):
    def test_duration_formatting(self):
        self.assertEqual(format_duration(1800), "30 mins")
        self.assertEqual(format_duration(3600), "1 hrs")
        self.assertEqual(format_duration(7500), "2 hrs 5 mins")
        self.assertEqual(format_duration(36000), "10 hrs")

    def test_meters_to_miles_conversion(self):
        meters = 16093.44  # approx 10 miles
        miles = round(meters * METERS_TO_MILES, 2)
        self.assertEqual(miles, 10.0)

    @override_settings(OPENROUTESERVICE_API_KEY='')
    def test_missing_api_key_raises_error(self):
        with self.assertRaises(RoutingServiceError) as ctx:
            get_ors_api_key()
        self.assertIn("OPENROUTESERVICE_API_KEY", str(ctx.exception))
        self.assertEqual(ctx.exception.status_code, 503)

    @override_settings(OPENROUTESERVICE_API_KEY='your_openrouteservice_api_key_here')
    def test_placeholder_api_key_raises_error(self):
        with self.assertRaises(RoutingServiceError) as ctx:
            get_ors_api_key()
        self.assertEqual(ctx.exception.status_code, 503)

    def test_parse_geojson_multiple_alternatives(self):
        # Mock ORS GeoJSON response with 3 features
        mock_geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[-74.006, 40.7128], [-74.010, 40.7200], [-74.020, 40.7300]]
                    },
                    "properties": {
                        "summary": {"distance": 160934.4, "duration": 7200}  # ~100 miles, 2 hours
                    }
                },
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[-74.006, 40.7128], [-74.015, 40.7250], [-74.020, 40.7300]]
                    },
                    "properties": {
                        "summary": {"distance": 177027.8, "duration": 7800}  # ~110 miles, 2.16 hours
                    }
                },
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[-74.006, 40.7128], [-74.030, 40.7220], [-74.020, 40.7300]]
                    },
                    "properties": {
                        "summary": {"distance": 193121.3, "duration": 8400}  # ~120 miles
                    }
                }
            ]
        }

        result = parse_ors_geojson_response(mock_geojson, profile_used="driving-hgv", target_alternatives=3)
        self.assertEqual(result["status"], "success")
        self.assertEqual(result["returned_alternatives"], 3)
        self.assertEqual(len(result["routes"]), 3)
        self.assertIsNone(result["notice"])

        # Check Route 1
        r1 = result["routes"][0]
        self.assertEqual(r1["route_id"], "route_1")
        self.assertEqual(r1["name"], "Route 1 (Primary)")
        self.assertEqual(r1["distance_miles"], 100.0)
        self.assertEqual(r1["duration_formatted"], "2 hrs")
        # Validate coordinates were converted from [lon, lat] to [lat, lon]
        self.assertEqual(r1["coordinates"][0], [40.7128, -74.006])

        # Check Route 2
        r2 = result["routes"][1]
        self.assertEqual(r2["route_id"], "route_2")
        self.assertEqual(r2["name"], "Route 2 (Alternative A)")
        self.assertEqual(r2["distance_miles"], 110.0)

    def test_parse_geojson_fewer_than_three_routes_no_fabrication(self):
        # Mock ORS GeoJSON response with only 1 feature
        mock_geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[-74.006, 40.7128], [-74.020, 40.7300]]
                    },
                    "properties": {
                        "summary": {"distance": 80467.2, "duration": 3600}  # 50 miles, 1 hour
                    }
                }
            ]
        }

        result = parse_ors_geojson_response(mock_geojson, profile_used="driving-hgv", target_alternatives=3)
        # MUST NOT fabricate or duplicate routes
        self.assertEqual(result["returned_alternatives"], 1)
        self.assertEqual(len(result["routes"]), 1)
        self.assertIsNotNone(result["notice"])
        self.assertIn("returned 1 route option", result["notice"])

    @override_settings(OPENROUTESERVICE_API_KEY='test_real_looking_key_12345')
    @patch('requests.post')
    def test_generate_routes_api_quota_exceeded(self, mock_post):
        mock_response = MagicMock()
        mock_response.status_code = 429
        mock_response.json.return_value = {"error": {"message": "Rate limit exceeded"}}
        mock_post.return_value = mock_response

        with self.assertRaises(RoutingServiceError) as ctx:
            generate_routes([40.7128, -74.006], [39.9526, -75.1652])
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertIn("quota exceeded", str(ctx.exception))

