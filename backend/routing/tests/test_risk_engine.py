from django.test import TestCase
from routing.services.risk_service import (
    classify_wind,
    classify_rain,
    classify_snow,
    calculate_checkpoint_risk,
    evaluate_checkpoints_risk,
    RISK_LOW,
    RISK_MODERATE,
    RISK_HIGH,
    RISK_SEVERE,
    RISK_NO_TRAVEL
)


class RiskEngineThresholdTests(TestCase):
    def test_wind_threshold_boundaries(self):
        # Low: Below 25 mph
        self.assertEqual(classify_wind(0.0)[0], RISK_LOW)
        self.assertEqual(classify_wind(24.9)[0], RISK_LOW)

        # Moderate: 25-34 mph
        self.assertEqual(classify_wind(25.0)[0], RISK_MODERATE)
        self.assertEqual(classify_wind(34.0)[0], RISK_MODERATE)

        # High: 35-44 mph
        self.assertEqual(classify_wind(35.0)[0], RISK_HIGH)
        self.assertEqual(classify_wind(44.0)[0], RISK_HIGH)

        # Severe: 45-54 mph
        self.assertEqual(classify_wind(45.0)[0], RISK_SEVERE)
        self.assertEqual(classify_wind(54.0)[0], RISK_SEVERE)

        # No Travel: >= 55 mph
        self.assertEqual(classify_wind(55.0)[0], RISK_NO_TRAVEL)
        self.assertEqual(classify_wind(70.0)[0], RISK_NO_TRAVEL)

    def test_rain_threshold_boundaries(self):
        # Low: Below 0.10 in/hr
        self.assertEqual(classify_rain(0.0)[0], RISK_LOW)
        self.assertEqual(classify_rain(0.099)[0], RISK_LOW)

        # Moderate: 0.10-0.25 in/hr
        self.assertEqual(classify_rain(0.10)[0], RISK_MODERATE)
        self.assertEqual(classify_rain(0.25)[0], RISK_MODERATE)

        # High: 0.25-0.50 in/hr
        self.assertEqual(classify_rain(0.26)[0], RISK_HIGH)
        self.assertEqual(classify_rain(0.50)[0], RISK_HIGH)

        # Severe: 0.50-1.00 in/hr
        self.assertEqual(classify_rain(0.51)[0], RISK_SEVERE)
        self.assertEqual(classify_rain(1.00)[0], RISK_SEVERE)

        # No Travel: Above 1.00 in/hr
        self.assertEqual(classify_rain(1.01)[0], RISK_NO_TRAVEL)
        self.assertEqual(classify_rain(2.50)[0], RISK_NO_TRAVEL)

    def test_snow_threshold_boundaries(self):
        # Low: Below 0.5 in/hr
        self.assertEqual(classify_snow(0.0)[0], RISK_LOW)
        self.assertEqual(classify_snow(0.49)[0], RISK_LOW)

        # Moderate: 0.5-1.0 in/hr
        self.assertEqual(classify_snow(0.5)[0], RISK_MODERATE)
        self.assertEqual(classify_snow(1.0)[0], RISK_MODERATE)

        # High: 1.0-2.0 in/hr
        self.assertEqual(classify_snow(1.1)[0], RISK_HIGH)
        self.assertEqual(classify_snow(2.0)[0], RISK_HIGH)

        # Severe: 2.0-3.0 in/hr
        self.assertEqual(classify_snow(2.1)[0], RISK_SEVERE)
        self.assertEqual(classify_snow(3.0)[0], RISK_SEVERE)

        # No Travel: Above 3.0 in/hr
        self.assertEqual(classify_snow(3.1)[0], RISK_NO_TRAVEL)
        self.assertEqual(classify_snow(5.0)[0], RISK_NO_TRAVEL)


class LoadWeightRuleTests(TestCase):
    def test_load_rule_1_wind_ge_55_no_travel_any_load(self):
        weather = {"wind_speed_mph": 56.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}
        res = calculate_checkpoint_risk(weather, load_weight_lbs=10000)
        self.assertEqual(res['final_risk'], RISK_NO_TRAVEL)
        self.assertTrue(res['is_no_travel'])
        self.assertIn("Rule 1", res['load_rule_applied'])

    def test_load_rule_2_wind_45_to_54_over_30k_escalates_to_no_travel(self):
        weather = {"wind_speed_mph": 48.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}
        # Under 30,000 lbs -> remains Severe
        res_under = calculate_checkpoint_risk(weather, load_weight_lbs=25000)
        self.assertEqual(res_under['raw_weather_risk'], RISK_SEVERE)
        self.assertEqual(res_under['final_risk'], RISK_SEVERE)
        self.assertFalse(res_under['is_no_travel'])

        # Over 30,000 lbs -> escalates to No Travel
        res_over = calculate_checkpoint_risk(weather, load_weight_lbs=35000)
        self.assertEqual(res_over['raw_weather_risk'], RISK_SEVERE)
        self.assertEqual(res_over['final_risk'], RISK_NO_TRAVEL)
        self.assertTrue(res_over['is_no_travel'])
        self.assertIn("Rule 2", res_over['load_rule_applied'])

    def test_load_rule_3_wind_35_to_44_over_40k_escalates_to_severe(self):
        weather = {"wind_speed_mph": 38.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}
        # Under 40,000 lbs -> remains High
        res_under = calculate_checkpoint_risk(weather, load_weight_lbs=35000)
        self.assertEqual(res_under['raw_weather_risk'], RISK_HIGH)
        self.assertEqual(res_under['final_risk'], RISK_HIGH)
        self.assertEqual(res_under['numeric_risk'], 3)

        # Over 40,000 lbs -> escalates to Severe
        res_over = calculate_checkpoint_risk(weather, load_weight_lbs=45000)
        self.assertEqual(res_over['raw_weather_risk'], RISK_HIGH)
        self.assertEqual(res_over['final_risk'], RISK_SEVERE)
        self.assertEqual(res_over['numeric_risk'], 4)
        self.assertIn("Rule 3", res_over['load_rule_applied'])

    def test_worst_case_combination(self):
        # Wind Low (10 mph), Rain Moderate (0.20 in), Snow Severe (2.5 in)
        weather = {"wind_speed_mph": 10.0, "rain_in_per_hr": 0.20, "snow_in_per_hr": 2.5}
        res = calculate_checkpoint_risk(weather, load_weight_lbs=20000)
        self.assertEqual(res['raw_weather_risk'], RISK_SEVERE)
        self.assertEqual(res['final_risk'], RISK_SEVERE)
        self.assertEqual(res['numeric_risk'], 4)

    def test_evaluate_checkpoints_pipeline(self):
        checkpoints = [
            {"checkpoint_id": "cp_0", "weather": {"wind_speed_mph": 15.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}},
            {"checkpoint_id": "cp_1", "weather": {"wind_speed_mph": 58.0, "rain_in_per_hr": 0.0, "snow_in_per_hr": 0.0}},
        ]
        updated = evaluate_checkpoints_risk(checkpoints, load_weight_lbs=25000)
        self.assertEqual(updated[0]['risk_level'], RISK_LOW)
        self.assertFalse(updated[0]['is_no_travel'])
        self.assertEqual(updated[1]['risk_level'], RISK_NO_TRAVEL)
        self.assertTrue(updated[1]['is_no_travel'])

