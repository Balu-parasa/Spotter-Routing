"""
Edge-case & Boundary Value Test Suite for Spotter Weather-Aware Truck Routing platform.
Covers:
- Ultra-long routes (2,500 mi) and ultra-short routes (3.5 mi)
- Exact boundary threshold conditions for wind, rain, and snow
- Exact boundary load-weight rules (30,000 lbs and 40,000 lbs strict limits)
- Complex multi-route lexicographic tie-breaking
- Strict conservation of segment distance sums
"""

from django.test import TestCase
from routing.services.checkpoint_service import generate_checkpoints, haversine_distance_miles
from routing.services.risk_service import (
    classify_wind,
    classify_rain,
    classify_snow,
    calculate_checkpoint_risk,
    RISK_LOW,
    RISK_MODERATE,
    RISK_HIGH,
    RISK_SEVERE,
    RISK_NO_TRAVEL
)
from routing.services.recommendation_service import recommend_best_route


class LongAndShortRouteEdgeCaseTests(TestCase):
    def test_ultra_long_haul_route(self):
        # 2,500 miles corridor (e.g. Los Angeles to New York)
        # Linear approximation spanning 36 degrees of latitude
        coords = [
            [34.05, -118.25],
            [36.00, -105.00],
            [38.00, -90.00],
            [40.71, -74.00]
        ]
        total_miles = 2500.0
        checkpoints = generate_checkpoints(coords, interval_miles=25, total_distance_miles=total_miles)

        # 2,500 / 25 = 100 intervals -> 101 checkpoints (0, 25, 50, ... 2500)
        self.assertEqual(len(checkpoints), 101)
        self.assertEqual(checkpoints[0]['distance_miles'], 0.0)
        self.assertEqual(checkpoints[-1]['distance_miles'], 2500.0)
        self.assertTrue(checkpoints[-1]['is_destination'])

        # Verify sum of segment miles equals total distance
        total_segments = sum(cp['segment_miles'] for cp in checkpoints)
        self.assertAlmostEqual(total_segments, 2500.0, places=1)

    def test_ultra_short_route(self):
        # 3.5 miles local drayage trip with 10-mile interval
        coords = [[41.8781, -87.6298], [41.9200, -87.6298]]
        total_miles = 3.5
        checkpoints = generate_checkpoints(coords, interval_miles=10, total_distance_miles=total_miles)

        # Must generate exactly 2 checkpoints: origin (0.0 mi) and destination (3.5 mi)
        self.assertEqual(len(checkpoints), 2)
        self.assertEqual(checkpoints[0]['distance_miles'], 0.0)
        self.assertEqual(checkpoints[0]['segment_miles'], 0.0)
        self.assertEqual(checkpoints[1]['distance_miles'], 3.5)
        self.assertEqual(checkpoints[1]['segment_miles'], 3.5)
        self.assertTrue(checkpoints[1]['is_destination'])

    def test_arbitrary_fractional_distance_conservation(self):
        # 73.4 miles with 25-mile interval -> milestones at 0, 25, 50, 73.4 mi
        coords = [[40.0, -80.0], [41.0, -80.0]]
        total_miles = 73.4
        checkpoints = generate_checkpoints(coords, interval_miles=25, total_distance_miles=total_miles)

        self.assertEqual(len(checkpoints), 4)
        milestones = [cp['distance_miles'] for cp in checkpoints]
        self.assertEqual(milestones, [0.0, 25.0, 50.0, 73.4])

        # Final segment must equal 23.4 miles exactly
        self.assertEqual(checkpoints[-1]['segment_miles'], 23.4)
        self.assertAlmostEqual(sum(cp['segment_miles'] for cp in checkpoints), 73.4, places=2)


class ExactBoundaryRiskRuleTests(TestCase):
    def test_load_rule_2_exact_boundary(self):
        # Wind 45.0 mph:
        # Load exactly 30,000 lbs -> Severe (NOT escalated because rule requires weight > 30,000)
        weather = {"wind_speed_mph": 45.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}
        res_at = calculate_checkpoint_risk(weather, load_weight_lbs=30000)
        self.assertEqual(res_at['final_risk'], RISK_SEVERE)
        self.assertFalse(res_at['is_no_travel'])
        self.assertIsNone(res_at['load_rule_applied'])

        # Load 30,001 lbs -> No Travel (escalated by Rule 2)
        res_over = calculate_checkpoint_risk(weather, load_weight_lbs=30001)
        self.assertEqual(res_over['final_risk'], RISK_NO_TRAVEL)
        self.assertTrue(res_over['is_no_travel'])
        self.assertIn("Rule 2", res_over['load_rule_applied'])

    def test_load_rule_3_exact_boundary(self):
        # Wind 35.0 mph:
        # Load exactly 40,000 lbs -> High (NOT escalated because rule requires weight > 40,000)
        weather = {"wind_speed_mph": 35.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}
        res_at = calculate_checkpoint_risk(weather, load_weight_lbs=40000)
        self.assertEqual(res_at['final_risk'], RISK_HIGH)
        self.assertEqual(res_at['numeric_risk'], 3)
        self.assertIsNone(res_at['load_rule_applied'])

        # Load 40,001 lbs -> Severe (escalated by Rule 3)
        res_over = calculate_checkpoint_risk(weather, load_weight_lbs=40001)
        self.assertEqual(res_over['final_risk'], RISK_SEVERE)
        self.assertEqual(res_over['numeric_risk'], 4)
        self.assertIn("Rule 3", res_over['load_rule_applied'])

    def test_precipitation_exact_boundaries(self):
        # Rain boundaries: 0.25 (Mod) vs 0.251 (High)
        self.assertEqual(classify_rain(0.250)[0], RISK_MODERATE)
        self.assertEqual(classify_rain(0.251)[0], RISK_HIGH)

        # Rain boundaries: 0.50 (High) vs 0.501 (Severe)
        self.assertEqual(classify_rain(0.500)[0], RISK_HIGH)
        self.assertEqual(classify_rain(0.501)[0], RISK_SEVERE)

        # Rain boundaries: 1.00 (Severe) vs 1.001 (No Travel)
        self.assertEqual(classify_rain(1.000)[0], RISK_SEVERE)
        self.assertEqual(classify_rain(1.001)[0], RISK_NO_TRAVEL)

        # Snow boundaries: 1.00 (Mod) vs 1.01 (High)
        self.assertEqual(classify_snow(1.00)[0], RISK_MODERATE)
        self.assertEqual(classify_snow(1.01)[0], RISK_HIGH)

        # Snow boundaries: 2.00 (High) vs 2.01 (Severe)
        self.assertEqual(classify_snow(2.00)[0], RISK_HIGH)
        self.assertEqual(classify_snow(2.01)[0], RISK_SEVERE)

        # Snow boundaries: 3.00 (Severe) vs 3.01 (No Travel)
        self.assertEqual(classify_snow(3.00)[0], RISK_SEVERE)
        self.assertEqual(classify_snow(3.01)[0], RISK_NO_TRAVEL)


class LexicographicTieBreakingTests(TestCase):
    def test_priority_4_exact_tie_break_by_duration(self):
        # Both routes have identical severe miles (0.0), high miles (5.0), and avg risk (2.1)
        # Route B is 100 seconds faster (9,900s vs 10,000s) -> Route B MUST win!
        routes = [
            {
                "route_id": "route_A",
                "name": "Route A (Slower)",
                "duration_seconds": 10000,
                "duration_formatted": "2 hrs 46 mins",
                "risk_summary": {
                    "is_safe": True,
                    "severe_risk_miles": 0.0,
                    "high_risk_miles": 5.0,
                    "average_risk": 2.1,
                }
            },
            {
                "route_id": "route_B",
                "name": "Route B (Faster)",
                "duration_seconds": 9900,
                "duration_formatted": "2 hrs 45 mins",
                "risk_summary": {
                    "is_safe": True,
                    "severe_risk_miles": 0.0,
                    "high_risk_miles": 5.0,
                    "average_risk": 2.1,
                }
            }
        ]
        result = recommend_best_route(routes)
        self.assertEqual(result['recommended_route_id'], "route_B")
        self.assertFalse(result['all_routes_unsafe'])

