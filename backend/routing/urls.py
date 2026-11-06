from django.urls import path
from .views import HealthCheckView, RoutePreviewView, GeocodeAutocompleteView

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('routes/geocode/autocomplete/', GeocodeAutocompleteView.as_view(), name='geocode-autocomplete'),
    path('routes/preview/', RoutePreviewView.as_view(), name='route-preview'),
]
