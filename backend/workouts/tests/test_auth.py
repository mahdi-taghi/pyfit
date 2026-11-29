from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    SEED_TEST_USER=False,
)
class AuthAPITestCase(APITestCase):
    def setUp(self):
        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"
        self.me_url = "/api/auth/me/"
        self.logout_url = "/api/auth/logout/"
        self.verify_url = "/api/auth/verify-email/"

    def _register_user(self, email="user@example.com", password="SecurePass123!"):
        return self.client.post(
            self.register_url,
            {"email": email, "password": password},
            format="json",
        )

    def test_register_creates_inactive_user_and_sends_email(self):
        response = self._register_user()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["success"])

        user = User.objects.get(email="user@example.com")
        self.assertFalse(user.is_active)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("verify-email", mail.outbox[0].body)

    @patch("workouts.views.auth.send_mail", side_effect=OSError("SMTP unavailable"))
    def test_failed_delivery_keeps_registration_pending(self, send_mock):
        response = self._register_user()
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        user = User.objects.get(email="user@example.com")
        self.assertFalse(user.is_active)
        self.assertIsNone(user.profile.email_verification_sent_at)

    def test_login_rejects_unverified_user(self):
        self._register_user()
        response = self.client.post(
            self.login_url,
            {"email": "user@example.com", "password": "SecurePass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_login_and_me_after_verification(self):
        self._register_user()
        user = User.objects.get(email="user@example.com")
        user.is_active = True
        user.profile.is_email_verified = True
        user.save()
        user.profile.save()

        login_response = self.client.post(
            self.login_url,
            {"email": "user@example.com", "password": "SecurePass123!"},
            format="json",
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertTrue(login_response.data["success"])

        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data["email"], "user@example.com")

    def test_logout_clears_session(self):
        user = User.objects.create_user(
            username="active",
            email="active@example.com",
            password="SecurePass123!",
        )
        user.is_active = True
        user.save()
        self.client.force_login(user)

        logout_response = self.client.post(self.logout_url)
        self.assertEqual(logout_response.status_code, status.HTTP_200_OK)

        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_403_FORBIDDEN)
