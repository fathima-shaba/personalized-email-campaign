from django.urls import path

from .views import (
    HealthCheckView,
    ParseCsvView,
    ReviewerLoginView,
    ReviewerVerifyView,
    SendCampaignView,
)

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("auth/login/", ReviewerLoginView.as_view(), name="reviewer-login"),
    path("auth/verify/", ReviewerVerifyView.as_view(), name="reviewer-verify"),
    path("parse-csv/", ParseCsvView.as_view(), name="parse-csv"),
    path("send-emails/", SendCampaignView.as_view(), name="send-emails"),
]
