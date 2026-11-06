from django.urls import path
from .views import HealthCheckView, RoutePreviewView

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('routes/preview/', RoutePreviewView.as_view(), name='route-preview'),
]
