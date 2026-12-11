from unittest.mock import MagicMock, patch

from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .services import render_personalized_email


@override_settings(DEBUG=True, REQUIRE_REVIEWER_AUTH=False)
class CampaignApiTests(APITestCase):
    def setUp(self):
        cache.clear()
    def test_health_endpoint_returns_status(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "ok")
        self.assertIn("smtp_configured", response.data)

    def test_unsupported_http_methods_return_405(self):
        self.assertEqual(
            self.client.get("/api/parse-csv/").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.get("/api/send-emails/").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def test_render_personalized_email_matches_template(self):
        body = render_personalized_email("Aarav")
        expected = (
            "Dear Aarav,\n\n"
            "Welcome to Ziza's First Coding Round!\n\n"
            "We are excited to have you participate. Best of luck!\n\n"
            "Regards,\n"
            "Team Ziza"
        )
        self.assertEqual(body, expected)

    def test_parse_csv_single_recipient_and_utf8_bom_and_special_chars(self):
        csv_text = "\ufeff  Name  ,  Email ID  \n  José García & O'Connor  ,  jose@example.com  \n"
        uploaded = SimpleUploadedFile(
            "bom.csv", csv_text.encode("utf-8"), content_type="text/csv"
        )
        response = self.client.post(
            "/api/parse-csv/", {"file": uploaded}, format="multipart"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["summary"]["total"], 1)
        self.assertEqual(response.data["summary"]["valid"], 1)
        row = response.data["recipients"][0]
        self.assertEqual(row["name"], "José García & O'Connor")
        self.assertEqual(row["email"], "jose@example.com")
        self.assertIn("Dear José García & O'Connor,", row["preview_body"])

    def test_parse_csv_validates_emails_and_detects_duplicates(self):
        csv_content = (
            "Name,Email ID\n"
            "Aarav Sharma,aarav@example.com\n"
            "Priya Nair,priya@example.com\n"
            "Aarav Duplicate,AARAV@example.com\n"
            "Bad Email,not-an-email\n"
            ",missingname@example.com\n"
            "Missing Email,\n"
        ).encode("utf-8")

        uploaded = SimpleUploadedFile(
            "recipients.csv", csv_content, content_type="text/csv"
        )
        response = self.client.post(
            "/api/parse-csv/", {"file": uploaded}, format="multipart"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        summary = response.data["summary"]
        self.assertEqual(summary["total"], 6)
        self.assertEqual(summary["valid"], 2)
        self.assertEqual(summary["duplicates"], 1)
        self.assertEqual(summary["invalid"], 3)

    def test_parse_csv_rejects_empty_missing_columns_bad_encoding_and_wrong_type(self):
        # Empty file
        empty = SimpleUploadedFile("empty.csv", b"", content_type="text/csv")
        self.assertEqual(
            self.client.post("/api/parse-csv/", {"file": empty}, format="multipart").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Wrong columns
        bad_cols = SimpleUploadedFile(
            "bad.csv", b"FullName,Mail\nAarav,aarav@example.com\n", content_type="text/csv"
        )
        res = self.client.post("/api/parse-csv/", {"file": bad_cols}, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Name", res.data["error"])

        # Non-CSV extension
        txt = SimpleUploadedFile("notes.txt", b"Name,Email ID\nA,a@example.com", content_type="text/plain")
        self.assertEqual(
            self.client.post("/api/parse-csv/", {"file": txt}, format="multipart").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Invalid UTF-8 bytes
        bad_bytes = SimpleUploadedFile("badbytes.csv", b"\xff\xfe\x00\x00", content_type="text/csv")
        self.assertEqual(
            self.client.post("/api/parse-csv/", {"file": bad_bytes}, format="multipart").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    @override_settings(MAX_RECIPIENTS_PER_CAMPAIGN=5)
    def test_parse_and_send_enforce_configurable_recipient_limit(self):
        rows = ["Name,Email ID"] + [f"User {i},u{i}@example.com" for i in range(1, 7)]
        uploaded = SimpleUploadedFile(
            "overlimit.csv", "\n".join(rows).encode("utf-8"), content_type="text/csv"
        )
        res = self.client.post("/api/parse-csv/", {"file": uploaded}, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("maximum limit", res.data["error"])

        payload = {"recipients": [{"name": f"User {i}", "email": f"u{i}@example.com"} for i in range(1, 7)]}
        send_res = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(send_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_parse_larger_csv_with_10_valid_plus_duplicates_and_invalid(self):
        rows = ["Name,Email ID"]
        for i in range(1, 11):
            rows.append(f"Candidate {i},candidate{i}@example.com")
        rows.append("Dup One,CANDIDATE1@example.com")
        rows.append("Dup Five,candidate5@example.com")
        rows.append("Bad Email,invalid-email")
        rows.append(",noname@example.com")

        uploaded = SimpleUploadedFile(
            "large_campaign.csv", "\n".join(rows).encode("utf-8"), content_type="text/csv"
        )
        response = self.client.post(
            "/api/parse-csv/", {"file": uploaded}, format="multipart"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        summary = response.data["summary"]
        self.assertEqual(summary["total"], 14)
        self.assertEqual(summary["valid"], 10)
        self.assertEqual(summary["duplicates"], 2)
        self.assertEqual(summary["invalid"], 2)

    @override_settings(
        DAILY_EMAIL_QUOTA=200,
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
    )
    def test_send_campaigns_for_1_10_20_and_50_recipients(self):
        for count in (1, 10, 20, 50):
            mail.outbox.clear()
            recipients = [
                {"name": f"Candidate {i}", "email": f"candidate{i}@example.com"}
                for i in range(1, count + 1)
            ]
            response = self.client.post(
                "/api/send-emails/", {"recipients": recipients}, format="json"
            )
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            self.assertEqual(response.data["total_attempted"], count)
            self.assertEqual(response.data["sent_count"], count)
            self.assertEqual(response.data["failed_count"], 0)
            self.assertEqual(len(mail.outbox), count)

            for idx, msg in enumerate(mail.outbox, start=1):
                self.assertEqual(msg.to, [f"candidate{idx}@example.com"])
                self.assertEqual(msg.cc, [])
                self.assertEqual(msg.bcc, [])
                self.assertEqual(msg.body, render_personalized_email(f"Candidate {idx}"))

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
    )
    def test_header_injection_in_name_is_sanitized(self):
        payload = {
            "recipients": [
                {"name": "Aarav\r\nBcc: attacker@evil.com", "email": "aarav@example.com"}
            ]
        }
        response = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].bcc, [])
        self.assertNotIn("\r", mail.outbox[0].body.splitlines()[0])

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
    )
    def test_partial_email_sending_failure_does_not_abort_campaign(self):
        recipients = [
            {"name": f"Candidate {i}", "email": f"candidate{i}@example.com"}
            for i in range(1, 11)
        ]
        failing_emails = {"candidate3@example.com", "candidate8@example.com"}
        original_send = mail.EmailMessage.send

        def mocked_send(self_msg, fail_silently=False):
            if self_msg.to and self_msg.to[0] in failing_emails:
                raise RuntimeError("Simulated SMTP rejection for recipient")
            return original_send(self_msg, fail_silently=fail_silently)

        with patch.object(mail.EmailMessage, "send", autospec=True, side_effect=mocked_send):
            response = self.client.post(
                "/api/send-emails/", {"recipients": recipients}, format="json"
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["total_attempted"], 10)
        self.assertEqual(response.data["sent_count"], 8)
        self.assertEqual(response.data["failed_count"], 2)
        self.assertEqual(len(mail.outbox), 8)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
        EMAIL_HOST_USER="sender@gmail.com",
        EMAIL_HOST_PASSWORD="fake-app-password",
    )
    def test_smtp_connection_failure_returns_500_without_exposing_password(self):
        mock_conn = MagicMock()
        mock_conn.open.side_effect = TimeoutError("SMTP timed out")

        with patch("campaign.services.get_connection", return_value=mock_conn):
            response = self.client.post(
                "/api/send-emails/",
                {"recipients": [{"name": "Aarav", "email": "aarav@example.com"}]},
                format="json",
            )

        self.assertEqual(response.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
        self.assertIn("Failed to connect to SMTP server", response.data["error"])
        self.assertNotIn("fake-app-password", str(response.data))

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
        EMAIL_HOST_USER="",
        EMAIL_HOST_PASSWORD="",
    )
    def test_missing_smtp_credentials_returns_500(self):
        response = self.client.post(
            "/api/send-emails/",
            {"recipients": [{"name": "Aarav", "email": "aarav@example.com"}]},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
        self.assertIn("not configured", response.data["error"])

    @override_settings(
        DEBUG=False,
        SECRET_KEY="x" * 60,
        REVIEWER_ACCESS_CODE="ziza-secret-code-2026",
        REQUIRE_REVIEWER_AUTH=True,
        ALLOW_IN_MEMORY_QUOTA=True,
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
        SECURE_SSL_REDIRECT=False,
    )
    def test_reviewer_auth_protects_send_endpoint_in_production(self):
        payload = {"recipients": [{"name": "Aarav", "email": "aarav@example.com"}]}

        # Unauthorized request must be rejected with 401
        unauth = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        # Wrong access code must be rejected with 401
        bad_login = self.client.post(
            "/api/auth/login/", {"access_code": "wrong-code"}, format="json"
        )
        self.assertEqual(bad_login.status_code, status.HTTP_401_UNAUTHORIZED)

        # Valid access code issues token and allows sending
        good_login = self.client.post(
            "/api/auth/login/",
            {"access_code": "ziza-secret-code-2026"},
            format="json",
        )
        self.assertEqual(good_login.status_code, status.HTTP_200_OK)
        token = good_login.data["token"]

        auth_res = self.client.post(
            "/api/send-emails/",
            payload,
            format="json",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        self.assertEqual(auth_res.status_code, status.HTTP_200_OK)
        self.assertEqual(auth_res.data["sent_count"], 1)

    @override_settings(
        DEBUG=False,
        SECRET_KEY="dev-insecure-too-short",
        REVIEWER_ACCESS_CODE="",
        REQUIRE_REVIEWER_AUTH=True,
        SECURE_SSL_REDIRECT=False,
    )
    def test_fail_closed_when_production_security_settings_missing(self):
        res = self.client.post(
            "/api/send-emails/",
            {"recipients": [{"name": "Aarav", "email": "aarav@example.com"}]},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    @override_settings(
        DAILY_EMAIL_QUOTA=2,
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
    )
    def test_daily_quota_blocks_excess_sends(self):
        payload = {
            "recipients": [
                {"name": "A1", "email": "a1@example.com"},
                {"name": "A2", "email": "a2@example.com"},
                {"name": "A3", "email": "a3@example.com"},
            ]
        }
        res = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    @override_settings(
        RATE_LIMIT_PER_MINUTE=1,
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="team@ziza.test",
    )
    def test_rate_limit_blocks_rapid_requests(self):
        payload = {"recipients": [{"name": "A1", "email": "a1@example.com"}]}
        res1 = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        res2 = self.client.post("/api/send-emails/", payload, format="json")
        self.assertEqual(res2.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    @override_settings(
        DEBUG=False,
        SECRET_KEY="x" * 60,
        REVIEWER_ACCESS_CODE="ziza-secret-code-2026",
        REQUIRE_REVIEWER_AUTH=True,
        ALLOW_IN_MEMORY_QUOTA=False,
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        SECURE_SSL_REDIRECT=False,
    )
    def test_production_fails_closed_when_redis_unavailable(self):
        with patch("campaign.security.is_persistent_quota_enabled", return_value=True), patch(
            "campaign.security._upstash_command", side_effect=OSError("Redis down")
        ):
            from campaign.security import issue_reviewer_token

            token = issue_reviewer_token()
            res = self.client.post(
                "/api/send-emails/",
                {"recipients": [{"name": "A1", "email": "a1@example.com"}]},
                format="json",
                HTTP_AUTHORIZATION=f"Bearer {token}",
            )
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    @override_settings(
        REVIEWER_ACCESS_CODE="ziza-secret-code-2026",
        LOGIN_RATE_LIMIT_PER_MINUTE=20,
        LOGIN_MAX_FAILURES=3,
    )
    def test_login_brute_force_lockout_blocks_after_repeated_failures(self):
        for _ in range(3):
            res = self.client.post(
                "/api/auth/login/", {"access_code": "wrong"}, format="json"
            )
            self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        locked = self.client.post(
            "/api/auth/login/", {"access_code": "ziza-secret-code-2026"}, format="json"
        )
        self.assertEqual(locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
