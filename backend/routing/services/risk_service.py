"""
Weather Risk & Load-Weight Calculation Engine.
Implements the exact Spotter assessment classification thresholds for wind, rain, and snow,
applies heavy vehicle load-weight escalation rules, computes both raw and load-adjusted risks,
and produces transparent explanations and numeric risk scores.
"""

from typing import Dict, List, Tuple, Optional

# Risk Level Constants
RISK_LOW = "Low"
RISK_MODERATE = "Moderate"
RISK_HIGH = "High"
RISK_SEVERE = "Severe"
RISK_NO_TRAVEL = "No Travel"

# Severity Ranking for Worst-Case Resolution
SEVERITY_RANK = {
    RISK_LOW: 1,
    RISK_MODERATE: 2,
    RISK_HIGH: 3,
    RISK_SEVERE: 4,
    RISK_NO_TRAVEL: 5
}

# Standard Numeric Risk Scale (Assessment requirement: Low=1, Moderate=2, High=3, Severe=4)
# No Travel is maintained as a hard restriction flag (is_no_travel=True)
NUMERIC_RISK_SCALE = {
    RISK_LOW: 1,
    RISK_MODERATE: 2,
    RISK_HIGH: 3,
    RISK_SEVERE: 4,
    RISK_NO_TRAVEL: 4  # Capped at 4 for numeric math, with is_no_travel=True as hard restriction
}

RISK_COLORS = {
    RISK_LOW: "#16A34A",       # Forest green
    RISK_MODERATE: "#EAB308",  # Amber/Yellow
    RISK_HIGH: "#F97316",      # Orange
    RISK_SEVERE: "#DC2626",    # Red
    RISK_NO_TRAVEL: "#7F1D1D"  # Dark Maroon
}


def classify_wind(wind_mph: Optional[float]) -> Tuple[str, str]:
    """
    Classify wind speed risk according to assessment thresholds:
    - Low: Below 25 mph
    - Moderate: 25–34 mph
    - High: 35–44 mph
    - Severe: 45–54 mph
    - No Travel: 55 mph or higher
    """
    if wind_mph is None:
        return RISK_LOW, "Wind data unavailable; default to Low baseline."

    w = float(wind_mph)
    if w >= 55.0:
        return RISK_NO_TRAVEL, f"Wind speed of {w} mph reaches extreme danger threshold (>= 55 mph)."
    elif w >= 45.0:
        return RISK_SEVERE, f"Wind speed of {w} mph is in severe range (45–54 mph)."
    elif w >= 35.0:
        return RISK_HIGH, f"Wind speed of {w} mph is in high range (35–44 mph)."
    elif w >= 25.0:
        return RISK_MODERATE, f"Wind speed of {w} mph is in moderate range (25–34 mph)."
    else:
        return RISK_LOW, f"Wind speed of {w} mph is in low range (< 25 mph)."


def classify_rain(rain_in_per_hr: Optional[float]) -> Tuple[str, str]:
    """
    Classify rainfall intensity risk:
    - Low: Below 0.10 in/hr
    - Moderate: 0.10–0.25 in/hr
    - High: 0.25–0.50 in/hr
    - Severe: 0.50–1.00 in/hr
    - No Travel: Above 1.00 in/hr
    
    Boundary interpretation:
    - 0.10 to 0.25 inclusive is Moderate.
    - Above 0.25 up to 0.50 inclusive is High.
    - Above 0.50 up to 1.00 inclusive is Severe.
    - Above 1.00 is No Travel.
    """
    if rain_in_per_hr is None:
        return RISK_LOW, "Rain data unavailable; default to Low baseline."

    r = float(rain_in_per_hr)
    if r > 1.00:
        return RISK_NO_TRAVEL, f"Rainfall rate of {r:.3f} in/hr exceeds flash flood / zero-visibility threshold (> 1.00 in/hr)."
    elif r > 0.50:
        return RISK_SEVERE, f"Rainfall rate of {r:.3f} in/hr is in severe range (0.50–1.00 in/hr)."
    elif r > 0.25:
        return RISK_HIGH, f"Rainfall rate of {r:.3f} in/hr is in high range (0.25–0.50 in/hr)."
    elif r >= 0.10:
        return RISK_MODERATE, f"Rainfall rate of {r:.3f} in/hr is in moderate range (0.10–0.25 in/hr)."
    else:
        return RISK_LOW, f"Rainfall rate of {r:.3f} in/hr is in low range (< 0.10 in/hr)."


def classify_snow(snow_in_per_hr: Optional[float]) -> Tuple[str, str]:
    """
    Classify snowfall intensity risk:
    - Low: Below 0.5 in/hr
    - Moderate: 0.5–1.0 in/hr
    - High: 1.0–2.0 in/hr
    - Severe: 2.0–3.0 in/hr
    - No Travel: Above 3.0 in/hr
    
    Boundary interpretation:
    - 0.5 to 1.0 inclusive is Moderate.
    - Above 1.0 up to 2.0 inclusive is High.
    - Above 2.0 up to 3.0 inclusive is Severe.
    - Above 3.0 is No Travel.
    """
    if snow_in_per_hr is None:
        return RISK_LOW, "Snow data unavailable; default to Low baseline."

    s = float(snow_in_per_hr)
    if s > 3.0:
        return RISK_NO_TRAVEL, f"Snowfall rate of {s:.3f} in/hr exceeds blizzard / road closure threshold (> 3.0 in/hr)."
    elif s > 2.0:
        return RISK_SEVERE, f"Snowfall rate of {s:.3f} in/hr is in severe range (2.0–3.0 in/hr)."
    elif s > 1.0:
        return RISK_HIGH, f"Snowfall rate of {s:.3f} in/hr is in high range (1.0–2.0 in/hr)."
    elif s >= 0.5:
        return RISK_MODERATE, f"Snowfall rate of {s:.3f} in/hr is in moderate range (0.5–1.0 in/hr)."
    else:
        return RISK_LOW, f"Snowfall rate of {s:.3f} in/hr is in low range (< 0.5 in/hr)."


def calculate_checkpoint_risk(weather_data: Dict, load_weight_lbs: float) -> Dict:
    """
    Evaluate weather variables and apply additional load-weight rules.
    
    Additional Load Rules:
    1. Wind >= 55 mph -> No Travel for any load.
    2. Wind 45–54 mph AND load weight > 30,000 lbs -> No Travel.
    3. Wind 35–44 mph AND load weight > 40,000 lbs -> Severe.
    
    Returns structured risk evaluation containing:
    - raw_weather_risk: baseline worst weather classification
    - final_risk: load-adjusted classification
    - is_no_travel: boolean flag
    - numeric_risk: integer 1..4
    - color: hex color code
    - load_rule_applied: description of load rule if triggered, else None
    - explanation: comprehensive human-readable reasoning
    """
    wind_mph = weather_data.get('wind_speed_mph')
    rain_in = weather_data.get('rain_in_per_hr')
    snow_in = weather_data.get('snow_in_per_hr')

    wind_risk, wind_exp = classify_wind(wind_mph)
    rain_risk, rain_exp = classify_rain(rain_in)
    snow_risk, snow_exp = classify_snow(snow_in)

    # 1. Determine raw weather risk (maximum severity among wind, rain, snow)
    component_risks = [
        ("Wind", wind_risk, SEVERITY_RANK[wind_risk], wind_exp),
        ("Rain", rain_risk, SEVERITY_RANK[rain_risk], rain_exp),
        ("Snow", snow_risk, SEVERITY_RANK[snow_risk], snow_exp)
    ]
    # Sort descending by severity rank
    component_risks.sort(key=lambda x: x[2], reverse=True)
    worst_component = component_risks[0]
    raw_weather_risk = worst_component[1]

    # 2. Evaluate Additional Load-Weight Rules
    final_risk = raw_weather_risk
    load_rule_applied = None
    w = float(wind_mph) if wind_mph is not None else 0.0
    weight = float(load_weight_lbs) if load_weight_lbs is not None else 0.0

    # Rule 1: Wind >= 55 mph -> No Travel for any load
    if w >= 55.0:
        final_risk = RISK_NO_TRAVEL
        load_rule_applied = "Rule 1: Wind >= 55 mph triggers mandatory No Travel for all vehicle weights."

    # Rule 2: Wind 45-54 mph AND load weight > 30,000 lbs -> No Travel
    elif (45.0 <= w <= 54.999) and (weight > 30000):
        final_risk = RISK_NO_TRAVEL
        load_rule_applied = f"Rule 2: Severe wind ({w} mph) with heavy load ({weight:,.0f} lbs > 30,000 lbs) escalates to No Travel (high crosswind rollover risk)."

    # Rule 3: Wind 35-44 mph AND load weight > 40,000 lbs -> Severe
    elif (35.0 <= w <= 44.999) and (weight > 40000):
        # Only escalate if raw risk is not already No Travel
        if SEVERITY_RANK[final_risk] < SEVERITY_RANK[RISK_SEVERE]:
            final_risk = RISK_SEVERE
            load_rule_applied = f"Rule 3: High wind ({w} mph) with heavy load ({weight:,.0f} lbs > 40,000 lbs) escalates risk from High to Severe (momentum and stability hazard)."

    is_no_travel = (final_risk == RISK_NO_TRAVEL)
    numeric_risk = NUMERIC_RISK_SCALE[final_risk]

    # 3. Formulate transparent human-readable explanation
    explanation_parts = [worst_component[3]]
    if load_rule_applied:
        explanation_parts.append(load_rule_applied)

    full_explanation = " ".join(explanation_parts)

    return {
        "raw_weather_risk": raw_weather_risk,
        "final_risk": final_risk,
        "is_no_travel": is_no_travel,
        "numeric_risk": numeric_risk,
        "color": RISK_COLORS[final_risk],
        "load_rule_applied": load_rule_applied,
        "explanation": full_explanation,
        "components": {
            "wind": {"risk": wind_risk, "value_mph": wind_mph, "explanation": wind_exp},
            "rain": {"risk": rain_risk, "value_in_per_hr": rain_in, "explanation": rain_exp},
            "snow": {"risk": snow_risk, "value_in_per_hr": snow_in, "explanation": snow_exp},
        }
    }


def evaluate_checkpoints_risk(checkpoints: List[Dict], load_weight_lbs: float) -> List[Dict]:
    """
    Evaluate and attach comprehensive risk calculations to all checkpoints in a route.
    """
    for cp in checkpoints:
        weather_data = cp.get('weather', {})
        risk_evaluation = calculate_checkpoint_risk(weather_data, load_weight_lbs)
        cp['risk'] = risk_evaluation
        # Also elevate risk level directly for convenient map markers access
        cp['risk_level'] = risk_evaluation['final_risk']
        cp['is_no_travel'] = risk_evaluation['is_no_travel']
        cp['risk_color'] = risk_evaluation['color']
    return checkpoints

