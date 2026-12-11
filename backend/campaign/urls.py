from django.urls import path

from .views import HealthCheckView, ParseCsvView, SendCampaignView

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("parse-csv/", ParseCsvView.as_view(), name="parse-csv"),
    path("send-emails/", SendCampaignView.as_view(), name="send-emails"),
]
