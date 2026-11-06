from django.utils import timezone
from django.db import connection
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status


class HealthCheckView(APIView):
    """
    Health check endpoint returning system status and service readiness diagnostics.
    Does not expose sensitive credentials.
    """
    def get(self, request):
        # Verify database connection
        db_status = "connected"
        try:
            connection.ensure_connection()
        except Exception as e:
            db_status = f"unreachable: {str(e)}"

        # Check ORS API key configuration
        ors_key = getattr(settings, 'OPENROUTESERVICE_API_KEY', '')
        ors_configured = bool(ors_key and ors_key != 'your_openrouteservice_api_key_here')

        health_data = {
            "status": "healthy" if db_status == "connected" else "degraded",
            "timestamp": timezone.now().isoformat(),
            "environment": "development" if settings.DEBUG else "production",
            "services": {
                "database": db_status,
                "openrouteservice_configured": ors_configured,
                "open_meteo_available": True,  # Public weather API without API key requirement
            }
        }
        return Response(health_data, status=status.HTTP_200_OK)
