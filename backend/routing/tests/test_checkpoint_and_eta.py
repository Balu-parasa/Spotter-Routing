from django.test import TestCase
from django.utils import timezone
from datetime import datetime, timedelta, timezone as dt_tz
from routing.services.checkpoint_service import (
    generate_checkpoints,
    haversine_distance_miles,
    interpolate_lat_lon
)
from routing.services.eta_service import (
    calculate_checkpoint_etas,
    parse_to_aware_datetime
)


class CheckpointServiceTests(TestCase):
    def setUp(self):
        # A simple linear 100-mile path from approx (40.0, -80.0) to (41.45, -80.0)
        # 1 degree of latitude is roughly 69 miles
        self.straight_coords = [
            [40.0, -80.0],
            [40.5, -80.0],
            [41.0, -80.0],
            [41.45, -80.0]
        ]

    def test_checkpoint_generation_exact_multiples(self):
        # 100-mile total with 25-mile interval -> 0, 25, 50, 75, 100 miles (5 checkpoints)
        checkpoints = generate_checkpoints(self.straight_coords, interval_miles=25, total_distance_miles=100.0)
        self.assertEqual(len(checkpoints), 5)

        expected_milestones = [0.0, 25.0, 50.0, 75.0, 100.0]
        actual_milestones = [cp['distance_miles'] for cp in checkpoints]
        self.assertEqual(actual_milestones, expected_milestones)

        # Check origin and destination flags
        self.assertTrue(checkpoints[0]['is_origin'])
        self.assertFalse(checkpoints[0]['is_destination'])
        self.assertFalse(checkpoints[-1]['is_origin'])
        self.assertTrue(checkpoints[-1]['is_destination'])

        # Check origin and destination exact coordinates
        self.assertEqual(checkpoints[0]['latitude'], self.straight_coords[0][0])
        self.assertEqual(checkpoints[0]['longitude'], self.straight_coords[0][1])
        self.assertEqual(checkpoints[-1]['latitude'], self.straight_coords[-1][0])
        self.assertEqual(checkpoints[-1]['longitude'], self.straight_coords[-1][1])

    def test_checkpoint_generation_non_multiple_distance(self):
        # 108 miles total with 25-mile interval -> 0, 25, 50, 75, 100, 108 miles (6 checkpoints)
        checkpoints = generate_checkpoints(self.straight_coords, interval_miles=25, total_distance_miles=108.0)
        self.assertEqual(len(checkpoints), 6)

        expected_milestones = [0.0, 25.0, 50.0, 75.0, 100.0, 108.0]
        actual_milestones = [cp['distance_miles'] for cp in checkpoints]
        self.assertEqual(actual_milestones, expected_milestones)

        # Final segment length must be 8.0 miles, not 25.0
        self.assertEqual(checkpoints[-1]['segment_miles'], 8.0)

        # Total of segment_miles must equal total distance (108 miles)
        total_segment_sum = sum(cp['segment_miles'] for cp in checkpoints)
        self.assertAlmostEqual(total_segment_sum, 108.0, places=1)

    def test_support_all_intervals(self):
        # 50 miles total with 10-mile interval -> 6 checkpoints (0, 10, 20, 30, 40, 50)
        cp_10 = generate_checkpoints(self.straight_coords, interval_miles=10, total_distance_miles=50.0)
        self.assertEqual(len(cp_10), 6)

        # 50 miles total with 50-mile interval -> 2 checkpoints (0, 50)
        cp_50 = generate_checkpoints(self.straight_coords, interval_miles=50, total_distance_miles=50.0)
        self.assertEqual(len(cp_50), 2)

    def test_interpolation_bounds(self):
        p1 = [40.0, -80.0]
        p2 = [41.0, -79.0]
        mid = interpolate_lat_lon(p1, p2, 0.5)
        self.assertEqual(mid, [40.5, -79.5])


class ETAServiceTests(TestCase):
    def setUp(self):
        self.dep_time = datetime(2026, 11, 10, 8, 0, 0, tzinfo=dt_tz.utc)
        self.checkpoints = [
            {"checkpoint_id": "cp_0", "distance_miles": 0.0, "segment_miles": 0.0},
            {"checkpoint_id": "cp_1", "distance_miles": 50.0, "segment_miles": 50.0},
            {"checkpoint_id": "cp_2", "distance_miles": 100.0, "segment_miles": 50.0},
        ]
        self.total_distance = 100.0
        self.total_duration_sec = 7200.0  # 2 hours (120 minutes)

    def test_eta_calculation_monotonic_and_boundaries(self):
        updated = calculate_checkpoint_etas(
            self.checkpoints,
            self.dep_time,
            self.total_duration_sec,
            self.total_distance
        )

        self.assertEqual(len(updated), 3)

        # Checkpoint 0: ETA should equal departure time (8:00 AM)
        self.assertEqual(updated[0]['elapsed_seconds'], 0)
        self.assertIn("08:00 AM", updated[0]['eta_formatted'])
        self.assertEqual(updated[0]['eta_iso_hour'], "2026-11-10T08:00")

        # Checkpoint 1: Halfway (50 miles), elapsed 3600 sec (1 hour) -> 9:00 AM
        self.assertEqual(updated[1]['elapsed_seconds'], 3600)
        self.assertIn("09:00 AM", updated[1]['eta_formatted'])
        self.assertEqual(updated[1]['eta_iso_hour'], "2026-11-10T09:00")

        # Checkpoint 2: Final destination (100 miles), elapsed 7200 sec (2 hours) -> 10:00 AM
        self.assertEqual(updated[2]['elapsed_seconds'], 7200)
        self.assertIn("10:00 AM", updated[2]['eta_formatted'])
        self.assertEqual(updated[2]['eta_iso_hour'], "2026-11-10T10:00")

    def test_parse_to_aware_datetime_formats(self):
        iso_str = "2026-11-10T14:30:00Z"
        aware_dt = parse_to_aware_datetime(iso_str)
        self.assertFalse(timezone.is_naive(aware_dt))
        self.assertEqual(aware_dt.hour, 14)
        self.assertEqual(aware_dt.minute, 30)

