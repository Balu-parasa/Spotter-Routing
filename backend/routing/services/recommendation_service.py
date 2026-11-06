"""
Route Risk Analysis & Lexicographic Recommendation Engine.
Calculates route-level hazard exposure (low, moderate, high, severe, and no-travel miles),
distance-weighted average risk, and evaluates alternative routes using the exact assessment
lexicographic priority order:
1. Fewest Severe miles
2. Fewest High miles
3. Lowest average risk
4. Shortest travel time
A route with a No-Travel segment is strictly marked unsafe and cannot be recommended.
"""

from typing import List, Dict, Tuple, Optional
from .risk_service import RISK_LOW, RISK_MODERATE, RISK_HIGH, RISK_SEVERE, RISK_NO_TRAVEL, NUMERIC_RISK_SCALE


def calculate_route_risk_summary(checkpoints: List[Dict], total_distance_miles: float, total_duration_seconds: float) -> Dict:
    """
    Calculate route-level risk statistics from checkpoints:
    - Low, moderate, high, severe, and no-travel miles (using segment distances, not simple marker counts).
    - Distance-weighted average numerical risk.
    - Checkpoint counts by risk severity.
    - Safety boolean (strictly False if any No-Travel segment exists).
    """
    low_miles = 0.0
    mod_miles = 0.0
    high_miles = 0.0
    sev_miles = 0.0
    no_travel_miles = 0.0

    high_checkpoints_count = 0
    sev_checkpoints_count = 0
    no_travel_segments_count = 0

    weighted_risk_sum = 0.0
    total_segment_distance = 0.0

    for cp in checkpoints:
        seg_dist = float(cp.get('segment_miles', 0.0))
        risk_level = cp.get('risk_level', RISK_LOW)
        is_no_travel = cp.get('is_no_travel', False)
        num_score = NUMERIC_RISK_SCALE.get(risk_level, 1)

        total_segment_distance += seg_dist
        weighted_risk_sum += (seg_dist * num_score)

        if is_no_travel or risk_level == RISK_NO_TRAVEL:
            no_travel_miles += seg_dist
            no_travel_segments_count += 1
        elif risk_level == RISK_SEVERE:
            sev_miles += seg_dist
            sev_checkpoints_count += 1
        elif risk_level == RISK_HIGH:
            high_miles += seg_dist
            high_checkpoints_count += 1
        elif risk_level == RISK_MODERATE:
            mod_miles += seg_dist
        else:
            low_miles += seg_dist

    # Distance-weighted average numeric risk (1.0 to 4.0)
    if total_segment_distance > 0:
        avg_risk = round(weighted_risk_sum / total_segment_distance, 2)
    else:
        # Fallback to simple mean if distance is 0
        scores = [NUMERIC_RISK_SCALE.get(cp.get('risk_level', RISK_LOW), 1) for cp in checkpoints]
        avg_risk = round(sum(scores) / max(len(scores), 1), 2)

    is_safe = (no_travel_segments_count == 0 and no_travel_miles == 0.0)

    return {
        "is_safe": is_safe,
        "total_distance_miles": round(total_distance_miles, 1),
        "total_duration_seconds": total_duration_seconds,
        "low_risk_miles": round(low_miles, 1),
        "moderate_risk_miles": round(mod_miles, 1),
        "high_risk_miles": round(high_miles, 1),
        "severe_risk_miles": round(sev_miles, 1),
        "no_travel_miles": round(no_travel_miles, 1),
        "no_travel_segments_count": no_travel_segments_count,
        "high_risk_checkpoints_count": high_checkpoints_count,
        "severe_risk_checkpoints_count": sev_checkpoints_count,
        "average_risk": avg_risk,
        "risk_breakdown_percentages": {
            "low": round((low_miles / max(total_segment_distance, 0.001)) * 100, 1),
            "moderate": round((mod_miles / max(total_segment_distance, 0.001)) * 100, 1),
            "high": round((high_miles / max(total_segment_distance, 0.001)) * 100, 1),
            "severe": round((sev_miles / max(total_segment_distance, 0.001)) * 100, 1),
            "no_travel": round((no_travel_miles / max(total_segment_distance, 0.001)) * 100, 1),
        }
    }


def format_time_diff(diff_seconds: float) -> str:
    """Format duration difference in seconds into human-readable signed string."""
    diff_minutes = int(round(diff_seconds / 60.0))
    if diff_minutes == 0:
        return "Same travel time"
    elif diff_minutes > 0:
        hrs = diff_minutes // 60
        mins = diff_minutes % 60
        if hrs > 0:
            return f"+{hrs}h {mins}m slower"
        return f"+{mins} mins slower"
    else:
        abs_mins = abs(diff_minutes)
        hrs = abs_mins // 60
        mins = abs_mins % 60
        if hrs > 0:
            return f"-{hrs}h {mins}m faster"
        return f"-{mins} mins faster"


def recommend_best_route(analyzed_routes: List[Dict]) -> Dict:
    """
    Select recommended route based on strict lexicographic comparison:
    1. Fewest Severe miles
    2. Fewest High miles
    3. Lowest average risk
    4. Shortest travel time
    
    Any route containing a No-Travel segment is disqualified from recommendation.
    If all routes have No-Travel segments, informs user that no safe route is available.
    """
    if not analyzed_routes:
        return {
            "recommended_route_id": None,
            "all_routes_unsafe": True,
            "recommendation_reason": "No route data provided for analysis.",
            "comparisons": []
        }

    # Partition into safe routes vs unsafe (No-Travel) routes
    safe_routes = [r for r in analyzed_routes if r['risk_summary']['is_safe']]
    unsafe_routes = [r for r in analyzed_routes if not r['risk_summary']['is_safe']]

    # Case A: All available routes have No-Travel segments
    if not safe_routes:
        for r in analyzed_routes:
            r['is_recommended'] = False
            r['recommendation_status'] = "Unsafe (No-Travel)"

        return {
            "recommended_route_id": None,
            "recommended_route_name": None,
            "all_routes_unsafe": True,
            "recommendation_reason": (
                "NO SAFE ROUTE AVAILABLE. All available alternative routes contain hazardous No-Travel segments "
                "(extreme winds >= 55 mph, severe crosswinds on heavy loads > 30,000 lbs, or dangerous precipitation). "
                "Dispatch is advised to hold departure or stage the vehicle until severe corridor conditions subside."
            ),
            "comparisons": [
                {
                    "route_id": r['route_id'],
                    "name": r['name'],
                    "status": "Unsafe",
                    "no_travel_miles": r['risk_summary']['no_travel_miles'],
                    "reason": f"Disqualified due to {r['risk_summary']['no_travel_segments_count']} No-Travel segment(s)."
                }
                for r in analyzed_routes
            ]
        }

    # Case B: Lexicographic Sort on Safe Routes
    # Key tuple: (severe_risk_miles, high_risk_miles, average_risk, duration_seconds)
    safe_routes.sort(key=lambda r: (
        round(r['risk_summary']['severe_risk_miles'], 2),
        round(r['risk_summary']['high_risk_miles'], 2),
        round(r['risk_summary']['average_risk'], 2),
        round(r['duration_seconds'], 1)
    ))

    winner = safe_routes[0]

    for r in analyzed_routes:
        if r['route_id'] == winner['route_id']:
            r['is_recommended'] = True
            r['recommendation_status'] = "Recommended"
        elif not r['risk_summary']['is_safe']:
            r['is_recommended'] = False
            r['recommendation_status'] = "Unsafe (No-Travel)"
        else:
            r['is_recommended'] = False
            r['recommendation_status'] = "Alternative"

    # Build detailed comparisons against other routes
    comparisons = []
    w_sum = winner['risk_summary']
    w_dur = winner['duration_seconds']

    for r in analyzed_routes:
        if r['route_id'] == winner['route_id']:
            continue

        r_sum = r['risk_summary']
        sev_diff = round(r_sum['severe_risk_miles'] - w_sum['severe_risk_miles'], 1)
        high_diff = round(r_sum['high_risk_miles'] - w_sum['high_risk_miles'], 1)
        avg_diff = round(r_sum['average_risk'] - w_sum['average_risk'], 2)
        dur_diff = r['duration_seconds'] - w_dur

        comparisons.append({
            "route_id": r['route_id'],
            "name": r['name'],
            "is_safe": r_sum['is_safe'],
            "severe_miles_difference": f"{'+' if sev_diff > 0 else ''}{sev_diff} mi vs recommended",
            "high_miles_difference": f"{'+' if high_diff > 0 else ''}{high_diff} mi vs recommended",
            "average_risk_difference": f"{'+' if avg_diff > 0 else ''}{avg_diff} vs recommended",
            "time_difference": format_time_diff(dur_diff),
            "status": r['recommendation_status']
        })

    # Synthesize plain-language reason
    reason_parts = [f"{winner['name']} is recommended as the safest route."]
    if w_sum['severe_risk_miles'] == 0:
        reason_parts.append("It completely eliminates Severe weather exposure (0.0 mi).")
    else:
        reason_parts.append(f"It minimizes Severe weather exposure to {w_sum['severe_risk_miles']} mi.")

    if w_sum['high_risk_miles'] == 0:
        reason_parts.append("Zero High-risk miles.")
    else:
        reason_parts.append(f"Has only {w_sum['high_risk_miles']} High-risk miles.")

    reason_parts.append(f"Average corridor risk score is {w_sum['average_risk']:.1f}/4.0 with estimated travel time of {winner['duration_formatted']}.")
    full_reason = " ".join(reason_parts)

    return {
        "recommended_route_id": winner['route_id'],
        "recommended_route_name": winner['name'],
        "all_routes_unsafe": False,
        "recommendation_reason": full_reason,
        "comparisons": comparisons
    }

