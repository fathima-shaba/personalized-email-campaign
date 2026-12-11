from django.conf import settings
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import CsvUploadSerializer, SendCampaignSerializer
from .services import parse_and_validate_csv, send_personalized_emails


class HealthCheckView(APIView):
    """Simple health check endpoint that also reports whether SMTP is configured."""

    def get(self, request):
        smtp_configured = bool(
            settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD
        )
        return Response(
            {
                "status": "ok",
                "smtp_configured": smtp_configured,
                "sender_email": settings.EMAIL_HOST_USER or None,
            }
        )


class ParseCsvView(APIView):
    """Upload a CSV file, validate emails, detect duplicates, and return previews."""

    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = CsvUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Invalid file upload.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        uploaded_file = serializer.validated_data["file"]
        try:
            data = parse_and_validate_csv(uploaded_file.read())
        except ValueError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(data, status=status.HTTP_200_OK)


class SendCampaignView(APIView):
    """Send individual personalized emails to valid, unique recipients."""

    def post(self, request):
        serializer = SendCampaignSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Invalid recipient payload.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        recipients = serializer.validated_data["recipients"]
        try:
            report = send_personalized_emails(recipients)
        except ValueError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except RuntimeError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(report, status=status.HTTP_200_OK)
