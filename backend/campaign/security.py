"""
Security helpers for reviewer authentication, fail-closed production checks,
brute-force login protection, rate limiting, and daily campaign quotas.
Supports Upstash Redis REST API (KV_REST_API_URL / UPSTASH_REDIS_REST_URL)
for persistent cross-instance quotas on serverless, with Django cache fallback
only in local development (DEBUG=True).
"""

import datetime
import hmac
import json
import os
import urllib.request
from typing import Optional

from django.conf import settings
from django.core.cache import cache
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner

TOKEN_SALT = "ziza-reviewer-auth"


class QuotaBackendUnavailable(RuntimeError):
    """Raised when persistent Redis quota/rate-limit storage fails in production."""


def _get_signer() -> TimestampSigner:
    return TimestampSigner(salt=TOKEN_SALT)


def _get_upstash_config() -> tuple[str, str]:
    url = os.getenv("KV_REST_API_URL") or os.getenv("UPSTASH_REDIS_REST_URL") or ""
    token = os.getenv("KV_REST_API_TOKEN") or os.getenv("UPSTASH_REDIS_REST_TOKEN") or ""
    return url.rstrip("/"), token


def _upstash_command(*parts: str | int):
    """Execute a Redis command over Upstash REST API."""
    url, token = _get_upstash_config()
    if not url or not token:
        return None
    req = urllib.request.Request(
        url,
        data=json.dumps([str(p) for p in parts]).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
        return payload.get("result")


def is_persistent_quota_enabled() -> bool:
    url, token = _get_upstash_config()
    return bool(url and token)


def _must_use_persistent_store() -> bool:
    """In production (DEBUG=False), require persistent Redis unless explicitly overridden."""
    if settings.DEBUG:
        return is_persistent_quota_enabled()
    return not getattr(settings, "ALLOW_IN_MEMORY_QUOTA", False)


def verify_access_code(submitted_code: str) -> bool:
    """Constant-time comparison against the server-side REVIEWER_ACCESS_CODE."""
    expected = getattr(settings, "REVIEWER_ACCESS_CODE", "")
    if not expected or not submitted_code:
        return False
    return hmac.compare_digest(submitted_code.strip(), expected)


def issue_reviewer_token() -> str:
    """Issue a signed, time-limited bearer token for an authorized reviewer."""
    return _get_signer().sign("authorized-reviewer")


def verify_reviewer_token(token: str) -> bool:
    """Verify a signed reviewer bearer token and check expiration."""
    if not token:
        return False
    max_age = getattr(settings, "AUTH_TOKEN_MAX_AGE_SECONDS", 86400)
    try:
        value = _get_signer().unsign(token, max_age=max_age)
        return value == "authorized-reviewer"
    except (BadSignature, SignatureExpired):
        return False


def extract_bearer_token(request) -> str:
    """Extract Bearer token from the Authorization header."""
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return ""


def is_production_security_ready() -> tuple[bool, Optional[str]]:
    """
    Fail-closed guard: when DEBUG is False, refuse real email sending unless
    a strong SECRET_KEY, REVIEWER_ACCESS_CODE, persistent Redis (unless overridden),
    and SMTP credentials are set.
    """
    if settings.DEBUG:
        return True, None

    if (
        not settings.SECRET_KEY
        or len(settings.SECRET_KEY) < 50
        or settings.SECRET_KEY.startswith("dev-insecure")
    ):
        return False, "Production DJANGO_SECRET_KEY is missing or too weak."

    access_code = getattr(settings, "REVIEWER_ACCESS_CODE", "")
    if not access_code or len(access_code) < 8:
        return False, "Production REVIEWER_ACCESS_CODE is not configured."

    if _must_use_persistent_store() and not is_persistent_quota_enabled():
        return False, "Persistent Redis quota storage is not configured."

    if "smtp" in settings.EMAIL_BACKEND.lower():
        if not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD:
            return False, "Gmail SMTP credentials are not configured."

    return True, None


def get_client_ip(request) -> str:
    """Extract client IP address safely."""
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def check_rate_limit(client_id: str, scope: str = "send") -> tuple[bool, int]:
    """
    Enforce per-minute request rate limiting.
    Fails closed (raises QuotaBackendUnavailable) if Redis fails in production.
    """
    limit = (
        getattr(settings, "LOGIN_RATE_LIMIT_PER_MINUTE", 5)
        if scope == "login"
        else getattr(settings, "RATE_LIMIT_PER_MINUTE", 10)
    )
    minute_bucket = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M")
    key = f"rl:{scope}:{client_id}:{minute_bucket}"

    if is_persistent_quota_enabled():
        try:
            current = int(_upstash_command("INCR", key) or 0)
            if current == 1:
                _upstash_command("EXPIRE", key, 70)
            return (current <= limit), (60 if current > limit else 0)
        except Exception as exc:
            if not settings.DEBUG:
                raise QuotaBackendUnavailable(
                    "Persistent rate-limit storage is unavailable."
                ) from exc

    if _must_use_persistent_store():
        raise QuotaBackendUnavailable("Persistent rate-limit storage is not configured.")

    current = cache.get(key, 0)
    if current >= limit:
        return False, 60
    cache.set(key, current + 1, timeout=70)
    return True, 0


def is_login_locked_out(client_ip: str) -> bool:
    """Check whether a client IP is temporarily locked out due to failed logins."""
    max_failures = getattr(settings, "LOGIN_MAX_FAILURES", 5)
    key = f"login_fail:{client_ip}"

    if is_persistent_quota_enabled():
        try:
            failures = int(_upstash_command("GET", key) or 0)
            return failures >= max_failures
        except Exception as exc:
            if not settings.DEBUG:
                raise QuotaBackendUnavailable(
                    "Persistent login protection storage is unavailable."
                ) from exc

    return cache.get(key, 0) >= max_failures


def record_login_failure(client_ip: str) -> None:
    """Increment failed login counter with a 15-minute lockout window."""
    lockout_seconds = getattr(settings, "LOGIN_LOCKOUT_SECONDS", 900)
    key = f"login_fail:{client_ip}"

    if is_persistent_quota_enabled():
        try:
            failures = int(_upstash_command("INCR", key) or 0)
            if failures == 1:
                _upstash_command("EXPIRE", key, lockout_seconds)
            return
        except Exception as exc:
            if not settings.DEBUG:
                raise QuotaBackendUnavailable(
                    "Persistent login protection storage is unavailable."
                ) from exc

    failures = cache.get(key, 0) + 1
    cache.set(key, failures, timeout=lockout_seconds)


def clear_login_failures(client_ip: str) -> None:
    """Clear failed login counter after a successful authentication."""
    key = f"login_fail:{client_ip}"
    if is_persistent_quota_enabled():
        try:
            _upstash_command("DEL", key)
            return
        except Exception:
            if not settings.DEBUG:
                return
    cache.delete(key)


def get_daily_quota_remaining() -> int:
    """Return remaining email quota for the current UTC day."""
    daily_limit = getattr(settings, "DAILY_EMAIL_QUOTA", 50)
    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    key = f"quota:{today}"

    if is_persistent_quota_enabled():
        try:
            used = int(_upstash_command("GET", key) or 0)
            return max(0, daily_limit - used)
        except Exception:
            if not settings.DEBUG:
                return 0

    used = cache.get(key, 0)
    return max(0, daily_limit - used)


def reserve_daily_quota(count: int) -> bool:
    """
    Check and reserve `count` emails against the daily quota.
    Fails closed (raises QuotaBackendUnavailable) if Redis fails in production.
    """
    daily_limit = getattr(settings, "DAILY_EMAIL_QUOTA", 50)
    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    key = f"quota:{today}"

    if is_persistent_quota_enabled():
        try:
            new_total = int(_upstash_command("INCRBY", key, count) or 0)
            if new_total == count:
                _upstash_command("EXPIRE", key, 86400)
            if new_total > daily_limit:
                _upstash_command("DECRBY", key, count)
                return False
            return True
        except Exception as exc:
            if not settings.DEBUG:
                raise QuotaBackendUnavailable(
                    "Persistent daily quota storage is unavailable."
                ) from exc

    if _must_use_persistent_store():
        raise QuotaBackendUnavailable("Persistent daily quota storage is not configured.")

    used = cache.get(key, 0)
    if used + count > daily_limit:
        return False
    cache.set(key, used + count, timeout=86400)
    return True
