"""
Core business logic for parsing recipient CSVs, validating emails,
detecting duplicates, rendering personalized messages, and sending emails.
"""

import csv
import io
from typing import Any

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMessage, get_connection
from django.core.validators import validate_email

EMAIL_SUBJECT = "Welcome to Ziza's First Coding Round!"


def _sanitize_name(name: str) -> str:
    """Strip whitespace and remove any CR/LF characters to prevent header/text injection."""
    return name.replace("\r", " ").replace("\n", " ").strip()


def render_personalized_email(name: str) -> str:
    """Return the exact personalized email body for a recipient."""
    clean_name = _sanitize_name(name) or "Participant"
    return (
        f"Dear {clean_name},\n\n"
        "Welcome to Ziza's First Coding Round!\n\n"
        "We are excited to have you participate. Best of luck!\n\n"
        "Regards,\n"
        "Team Ziza"
    )


def _is_valid_email(email: str) -> bool:
    """Validate an email address using Django's built-in email validator."""
    if not email or "@" not in email:
        return False
    try:
        validate_email(email)
        return True
    except ValidationError:
        return False


def parse_and_validate_csv(file_bytes: bytes) -> dict[str, Any]:
    """
    Parse a CSV file containing 'Name' and 'Email ID' columns.
    Returns structured recipient rows with validation & duplicate flags, plus summary counts.
    """
    try:
        decoded = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValueError("Unable to read file. Please upload a UTF-8 encoded CSV file.")

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise ValueError("The uploaded CSV file is empty or missing a header row.")

    # Map stripped, lowercased header names to their original fieldnames
    header_map = {
        field.strip().lower(): field
        for field in reader.fieldnames
        if field is not None
    }

    name_col = header_map.get("name")
    email_col = header_map.get("email id")

    if not name_col or not email_col:
        raise ValueError(
            "CSV must contain 'Name' and 'Email ID' columns."
        )

    recipients = []
    seen_emails: set[str] = set()

    valid_count = 0
    invalid_count = 0
    duplicate_count = 0

    for row_number, raw_row in enumerate(reader, start=2):
        name = _sanitize_name(raw_row.get(name_col) or "")
        email = (raw_row.get(email_col) or "").strip()
        normalized_email = email.lower()

        # Skip completely blank lines
        if not name and not email:
            continue

        is_valid = True
        is_duplicate = False
        error_reason = None

        if not name:
            is_valid = False
            error_reason = "Name is required."
        elif not _is_valid_email(email):
            is_valid = False
            error_reason = "Invalid email address."
        elif normalized_email in seen_emails:
            is_valid = False
            is_duplicate = True
            error_reason = "Duplicate email address."

        if is_duplicate:
            duplicate_count += 1
        elif is_valid:
            seen_emails.add(normalized_email)
            valid_count += 1
        else:
            invalid_count += 1

        recipients.append(
            {
                "row_number": row_number,
                "name": name,
                "email": email,
                "is_valid": is_valid,
                "is_duplicate": is_duplicate,
                "status": (
                    "duplicate"
                    if is_duplicate
                    else ("valid" if is_valid else "invalid")
                ),
                "error": error_reason,
                "preview_subject": EMAIL_SUBJECT,
                "preview_body": render_personalized_email(name) if name else "",
            }
        )

    if not recipients:
        raise ValueError("No recipient rows found in the CSV file.")

    max_recipients = getattr(settings, "MAX_RECIPIENTS_PER_CAMPAIGN", 200)
    if len(recipients) > max_recipients:
        raise ValueError(
            f"CSV exceeds the maximum limit of {max_recipients} recipients per campaign."
        )

    return {
        "recipients": recipients,
        "summary": {
            "total": len(recipients),
            "valid": valid_count,
            "invalid": invalid_count,
            "duplicates": duplicate_count,
        },
    }


def send_personalized_emails(recipients: list[dict[str, str]]) -> dict[str, Any]:
    """
    Send an individual personalized email to each valid, non-duplicate recipient.
    Returns counts and per-recipient delivery status.
    """
    using_smtp = "smtp" in settings.EMAIL_BACKEND.lower()
    if using_smtp and (not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD):
        raise RuntimeError(
            "Gmail SMTP credentials are not configured. "
            "Please set EMAIL_HOST_USER and EMAIL_HOST_PASSWORD in your .env file."
        )

    # Deduplicate and validate server-side before sending
    seen_emails: set[str] = set()
    to_send: list[dict[str, str]] = []
    skipped_results: list[dict[str, Any]] = []

    for item in recipients:
        name = _sanitize_name(item.get("name") or "")
        email = (item.get("email") or "").strip()
        normalized_email = email.lower()

        if not name or not _is_valid_email(email):
            skipped_results.append(
                {
                    "name": name,
                    "email": email,
                    "status": "failed",
                    "error": "Invalid name or email address.",
                }
            )
            continue

        if normalized_email in seen_emails:
            skipped_results.append(
                {
                    "name": name,
                    "email": email,
                    "status": "skipped",
                    "error": "Duplicate email address.",
                }
            )
            continue

        seen_emails.add(normalized_email)
        to_send.append({"name": name, "email": email})

    if not to_send:
        raise ValueError("No valid recipients available to send.")

    max_recipients = getattr(settings, "MAX_RECIPIENTS_PER_CAMPAIGN", 200)
    if len(to_send) > max_recipients:
        raise ValueError(
            f"Cannot send to more than {max_recipients} recipients in a single campaign."
        )

    from_email = settings.DEFAULT_FROM_EMAIL or settings.EMAIL_HOST_USER
    results: list[dict[str, Any]] = []
    sent_count = 0
    failed_count = 0

    connection = get_connection(fail_silently=False)
    try:
        connection.open()
    except Exception as exc:
        raise RuntimeError(f"Failed to connect to SMTP server: {exc}") from exc

    try:
        for recipient in to_send:
            body = render_personalized_email(recipient["name"])
            message = EmailMessage(
                subject=EMAIL_SUBJECT,
                body=body,
                from_email=from_email,
                to=[recipient["email"]],
                connection=connection,
            )
            try:
                message.send(fail_silently=False)
                sent_count += 1
                results.append(
                    {
                        "name": recipient["name"],
                        "email": recipient["email"],
                        "status": "sent",
                        "error": None,
                    }
                )
            except Exception as exc:
                failed_count += 1
                results.append(
                    {
                        "name": recipient["name"],
                        "email": recipient["email"],
                        "status": "failed",
                        "error": str(exc),
                    }
                )
    finally:
        connection.close()

    return {
        "total_attempted": len(to_send),
        "sent_count": sent_count,
        "failed_count": failed_count,
        "results": results + skipped_results,
    }
