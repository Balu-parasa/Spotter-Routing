from django.utils import timezone
from django.db import connection
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from .serializers import TripPlannerRequestSerializer
from .services.routing_service import generate_routes, RoutingServiceError
from .services.geocoding_service import autocomplete_location, GeocodingServiceError
from .services.checkpoint_service import generate_checkpoints
from .services.eta_service import calculate_checkpoint_etas
from .services.weather_service import attach_weather_to_checkpoints, get_48h_forecast_matrix
from .services.risk_service import evaluate_checkpoints_risk
from .services.recommendation_service import calculate_route_risk_summary, recommend_best_route


class HealthCheckView(APIView):
    """
    Health check endpoint returning system status and service readiness diagnostics.
    Does not expose sensitive credentials.
    """
    def get(self, request):
        db_status = "connected"
        try:
            connection.ensure_connection()
        except Exception as e:
            db_status = f"unreachable: {str(e)}"

        ors_key = getattr(settings, 'OPENROUTESERVICE_API_KEY', '').strip()
        ors_configured = bool(ors_key and ors_key != 'your_openrouteservice_api_key_here')

        health_data = {
            "status": "healthy" if db_status == "connected" else "degraded",
            "timestamp": timezone.now().isoformat(),
            "environment": "development" if settings.DEBUG else "production",
            "services": {
                "database": db_status,
                "openrouteservice_configured": ors_configured,
                "open_meteo_available": True,
            }
        }
        return Response(health_data, status=status.HTTP_200_OK)


class GeocodeAutocompleteView(APIView):
    """
    Location autocomplete and geocoding endpoint.
    Accepts `?text=Chicago` and returns location candidates with coordinates.
    """
    def get(self, request):
        query = request.query_params.get('text', '').strip()
        if len(query) < 2:
            return Response([], status=status.HTTP_200_OK)

        try:
            results = autocomplete_location(query, limit=5)
            return Response(results, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": f"Geocoding failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class RoutePreviewView(APIView):
    """
    Direct routing preview endpoint.
    Accepts origin and destination coordinates, requests up to 3 alternative routes from ORS,
    and returns geometry, distance, and duration.
    """
    def post(self, request):
        start_coords = request.data.get('start_coords')
        end_coords = request.data.get('end_coords')

        if not start_coords or not end_coords:
            return Response(
                {"error": "Both 'start_coords' ([lat, lon]) and 'end_coords' ([lat, lon]) are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(start_coords) != 2 or len(end_coords) != 2:
            return Response(
                {"error": "Coordinates must be in [latitude, longitude] format."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if start_coords == end_coords:
            return Response(
                {"error": "Origin and destination coordinates cannot be identical."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            result = generate_routes(start_coords, end_coords)
            return Response(result, status=status.HTTP_200_OK)
        except RoutingServiceError as e:
            return Response({"error": e.message, "details": e.details}, status=e.status_code)
        except Exception as e:
            return Response({"error": f"Internal routing error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class AnalyzeRoutesView(APIView):
    """
    Primary Trip Analysis & Recommendation Endpoint.
    1. Validates trip inputs (origin, destination, departure time, load weight, checkpoint interval).
    2. Generates up to 3 alternative routes from OpenRouteService.
    3. Generates equidistant checkpoints along geometry.
    4. Calculates kinematic checkpoint arrival times (ETAs).
    5. Retrieves actual hourly weather forecasts from Open-Meteo for every checkpoint at its ETA.
    6. Evaluates weather risks and applies heavy vehicle load rules.
    7. Calculates distance-weighted route risk summaries.
    8. Selects safest route using strict lexicographic ranking (Severe -> High -> Avg Risk -> Duration).
    """
    def post(self, request):
        serializer = TripPlannerRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Validation failed", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST
            )

        data = serializer.validated_data
        origin = data['origin']
        destination = data['destination']
        departure_time = data['departure_time']
        load_weight_lbs = data['load_weight_lbs']
        interval_miles = data['checkpoint_interval']

        start_coords = origin['coords']
        end_coords = destination['coords']

        # 1. Generate Alternative Routes from OpenRouteService
        try:
            routing_res = generate_routes(start_coords, end_coords, target_alternatives=3)
        except RoutingServiceError as e:
            return Response({"error": e.message, "details": e.details}, status=e.status_code)
        except Exception as e:
            return Response({"error": f"Routing failure: {str(e)}"}, status=status.HTTP_502_BAD_GATEWAY)

        raw_routes = routing_res.get('routes', [])
        if not raw_routes:
            return Response(
                {"error": "No viable route corridors found between the specified locations."},
                status=status.HTTP_404_NOT_FOUND
            )

        analyzed_routes = []

        # 2. Process each route through checkpoints, weather, and risk pipeline
        for route in raw_routes:
            coords = route['coordinates']
            tot_dist = route['distance_miles']
            tot_dur = route['duration_seconds']

            # Step A: Interpolate Checkpoints
            checkpoints = generate_checkpoints(coords, interval_miles=interval_miles, total_distance_miles=tot_dist)

            # Step B: Compute Kinematic ETAs
            checkpoints = calculate_checkpoint_etas(checkpoints, departure_time, tot_dur, tot_dist)

            # Step C: Retrieve Open-Meteo Weather
            checkpoints = attach_weather_to_checkpoints(checkpoints)

            # Step D: Apply Assessment Weather Risk & Load Weight Rules
            checkpoints = evaluate_checkpoints_risk(checkpoints, load_weight_lbs=load_weight_lbs)

            # Step E: Aggregate Route Risk Statistics
            risk_summary = calculate_route_risk_summary(checkpoints, tot_dist, tot_dur)

            route['checkpoints'] = checkpoints
            route['checkpoints_count'] = len(checkpoints)
            route['risk_summary'] = risk_summary
            analyzed_routes.append(route)

        # 3. Lexicographic Recommendation Engine
        recommendation = recommend_best_route(analyzed_routes)

        # 4. Compute 0-48 Hour Forecast Matrix for corridor
        # Select winner or primary route for the forecast matrix
        target_route = analyzed_routes[0]
        if recommendation['recommended_route_id']:
            for r in analyzed_routes:
                if r['route_id'] == recommendation['recommended_route_id']:
                    target_route = r
                    break

        corridor_forecast_matrix = get_48h_forecast_matrix(target_route['checkpoints'])

        response_payload = {
            "status": "success",
            "trip_inputs": {
                "origin": origin,
                "destination": destination,
                "departure_time": departure_time.isoformat(),
                "load_weight_lbs": load_weight_lbs,
                "checkpoint_interval_miles": interval_miles,
            },
            "routing_metadata": {
                "profile_used": routing_res.get('profile_used'),
                "requested_alternatives": routing_res.get('requested_alternatives'),
                "returned_alternatives": routing_res.get('returned_alternatives'),
                "notice": routing_res.get('notice'),
            },
            "recommendation": recommendation,
            "routes": analyzed_routes,
            "corridor_forecast_matrix": corridor_forecast_matrix
        }

        return Response(response_payload, status=status.HTTP_200_OK)
