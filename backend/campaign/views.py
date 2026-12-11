from django.conf import settings
from rest_framework import serializers, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .security import (
    QuotaBackendUnavailable,
    check_rate_limit,
    clear_login_failures,
    extract_bearer_token,
    get_client_ip,
    get_daily_quota_remaining,
    is_login_locked_out,
    is_persistent_quota_enabled,
    is_production_security_ready,
    issue_reviewer_token,
    record_login_failure,
    reserve_daily_quota,
    verify_access_code,
    verify_reviewer_token,
)
from .serializers import CsvUploadSerializer, SendCampaignSerializer
from .services import parse_and_validate_csv, send_personalized_emails


class ReviewerLoginSerializer(serializers.Serializer):
    access_code = serializers.CharField(max_length=128)


class HealthCheckView(APIView):
    """Health check endpoint reporting SMTP readiness and security status."""

    def get(self, request):
        smtp_configured = bool(
            settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD
        )
        prod_ready, _ = is_production_security_ready()
        token = extract_bearer_token(request)
        is_authorized = (not settings.REQUIRE_REVIEWER_AUTH) or verify_reviewer_token(
            token
        )

        return Response(
            {
                "status": "ok",
                "smtp_configured": smtp_configured,
                "sender_email": settings.EMAIL_HOST_USER if is_authorized else None,
                "reviewer_auth_required": settings.REQUIRE_REVIEWER_AUTH,
                "production_ready": prod_ready,
                "persistent_quota_enabled": is_persistent_quota_enabled(),
                "daily_quota_remaining": get_daily_quota_remaining(),
            }
        )


class ReviewerLoginView(APIView):
    """Verify the server-side reviewer access code with brute-force protection."""

    def post(self, request):
        client_ip = get_client_ip(request)
        try:
            allowed, retry_after = check_rate_limit(client_ip, scope="login")
            if not allowed:
                return Response(
                    {
                        "error": f"Too many login attempts. Please retry in {retry_after}s."
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

            if is_login_locked_out(client_ip):
                return Response(
                    {
                        "error": "Account temporarily locked due to repeated failed attempts. Try again later."
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
        except QuotaBackendUnavailable as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = ReviewerLoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Access code is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not getattr(settings, "REVIEWER_ACCESS_CODE", ""):
            return Response(
                {"error": "Reviewer authentication is not configured on the server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if not verify_access_code(serializer.validated_data["access_code"]):
            try:
                record_login_failure(client_ip)
            except QuotaBackendUnavailable:
                pass
            return Response(
                {"error": "Invalid reviewer access code."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        clear_login_failures(client_ip)
        return Response(
            {
                "token": issue_reviewer_token(),
                "expires_in": getattr(settings, "AUTH_TOKEN_MAX_AGE_SECONDS", 86400),
            },
            status=status.HTTP_200_OK,
        )


class ReviewerVerifyView(APIView):
    """Check whether the provided Bearer token is valid."""

    def get(self, request):
        if not settings.REQUIRE_REVIEWER_AUTH:
            return Response({"authenticated": True, "auth_required": False})

        token = extract_bearer_token(request)
        if not verify_reviewer_token(token):
            return Response(
                {"authenticated": False, "error": "Invalid or expired token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response({"authenticated": True, "auth_required": True})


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
        # 1. Fail-closed production security check
        prod_ready, reason = is_production_security_ready()
        if not prod_ready:
            return Response(
                {"error": f"Email sending is disabled: {reason}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        # 2. Enforce reviewer authorization when enabled
        if settings.REQUIRE_REVIEWER_AUTH:
            token = extract_bearer_token(request)
            if not verify_reviewer_token(token):
                return Response(
                    {
                        "error": "Authorization required. Please unlock Reviewer Mode with your access code."
                    },
                    status=status.HTTP_401_UNAUTHORIZED,
                )

        # 3. Validate payload before reserving quota
        serializer = SendCampaignSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"error": "Invalid recipient payload.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        recipients = serializer.validated_data["recipients"]
        client_ip = get_client_ip(request)

        # 4. Rate limit & daily quota (fails closed if Redis fails in production)
        try:
            allowed, retry_after = check_rate_limit(client_ip, scope="send")
            if not allowed:
                return Response(
                    {
                        "error": f"Rate limit exceeded. Please wait {retry_after}s before sending again."
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

            if not reserve_daily_quota(len(recipients)):
                return Response(
                    {
                        "error": "Daily email sending quota exceeded. Please try again tomorrow."
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
        except QuotaBackendUnavailable as exc:
            return Response(
                {"error": f"Email sending is disabled: {exc}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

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
