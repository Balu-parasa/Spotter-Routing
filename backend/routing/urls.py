from django.urls import path
from .views import (
    HealthCheckView,
    RoutePreviewView,
    GeocodeAutocompleteView,
    AnalyzeRoutesView,
    TripHistoryListView,
    TripDetailView
)

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('routes/geocode/autocomplete/', GeocodeAutocompleteView.as_view(), name='geocode-autocomplete'),
    path('routes/preview/', RoutePreviewView.as_view(), name='route-preview'),
    path('routes/analyze/', AnalyzeRoutesView.as_view(), name='route-analyze'),
    path('routes/history/', TripHistoryListView.as_view(), name='trip-history-list'),
    path('routes/<int:pk>/', TripDetailView.as_view(), name='trip-detail'),
]
