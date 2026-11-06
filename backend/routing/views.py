from django.utils import timezone
from django.db import connection
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from .services.routing_service import generate_routes, RoutingServiceError
from .services.geocoding_service import autocomplete_location, GeocodingServiceError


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
    Accepts `?text=Chicago` and returns up to 5 location candidates with coordinates.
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
