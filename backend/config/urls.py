"""
URL configuration for Spotter Weather-Aware Truck Routing project.
"""
from django.contrib import admin
from django.urls import path, include
from django.http import JsonResponse


def root_status_view(request):
    """Clean JSON response at root endpoint instead of 404."""
    return JsonResponse({
        "service": "Spotter Weather-Aware Freight Routing API",
        "status": "online",
        "version": "1.0.0",
        "endpoints": {
            "health": "/api/health/",
            "analyze": "/api/routes/analyze/",
            "autocomplete": "/api/routes/geocode/autocomplete/",
            "history": "/api/routes/history/"
        }
    })


urlpatterns = [
    path('', root_status_view, name='root-status'),
    path('admin/', admin.site.urls),
    path('api/', include('routing.urls')),
]
