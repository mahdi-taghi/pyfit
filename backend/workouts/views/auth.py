import os
from urllib.parse import quote

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from ..models import UserProfile
from ..serializers import LoginSerializer, RegisterSerializer, UserSerializer
from ..throttles import AuthAnonRateThrottle

@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthAnonRateThrottle])
def verify_email_view(request):
    uidb64 = request.data.get("uid")
    token = request.data.get("token")

    if not uidb64 or not token:
        return Response(
            {"error": "Missing verification data."}, status=status.HTTP_400_BAD_REQUEST
        )

    try:
        uid = urlsafe_base64_decode(uidb64).decode()
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None

    if user is None:
        return Response(
            {"error": "Invalid verification link."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if (
        user.is_active
        and getattr(user, "profile", None)
        and user.profile.is_email_verified
    ):
        return Response(
            {
                "success": True,
                "message": "Email is already verified. You can sign in.",
            },
            status=status.HTTP_200_OK,
        )

    if default_token_generator.check_token(user, token):
        user.is_active = True
        user.save(update_fields=["is_active"])

        if hasattr(user, "profile"):
            user.profile.is_email_verified = True
            user.profile.save(update_fields=["is_email_verified", "updated_at"])

        return Response(
            {
                "success": True,
                "message": "Email verified successfully. You can now sign in.",
            },
            status=status.HTTP_200_OK,
        )

    # Token failed. Provide additional debug information when running in DEBUG
    try:
        # Try to parse timestamp from token (format: ts_b36-hash)
        ts_b36, _ = token.split("-", 1)
        from django.utils.http import base36_to_int

        ts = base36_to_int(ts_b36)
        now_secs = default_token_generator._num_seconds(default_token_generator._now())
        delta = now_secs - ts
        timeout = getattr(settings, "PASSWORD_RESET_TIMEOUT", None)
        expired = timeout is not None and delta > timeout
        if settings.DEBUG:
            print(
                f"Verify email failed for user={user.pk} token={token[:30]}... ts={ts} now={now_secs} delta={delta} timeout={timeout} expired={expired}"
            )
    except Exception:
        if settings.DEBUG:
            print(
                f"Verify email failed and token parsing failed for user={getattr(user,'pk',None)} token={token}"
            )

    return Response(
        {"error": "Invalid or expired verification link. Please request a new one."},
        status=status.HTTP_400_BAD_REQUEST,
    )


def send_verification_email(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)

    frontend_url = settings.FRONTEND_URL.rstrip("/")
    uid_safe = quote(uid, safe="")
    token_safe = quote(token, safe="")
    verification_link = f"{frontend_url}/verify-email/{uid_safe}/{token_safe}/"

    subject = "Verify your Pyfit email"
    message = (
        f"Hi {user.username},\n\n"
        f"Please click the link below to verify your email address:\n\n"
        f"{verification_link}\n\n"
        f"If you did not create an account, you can ignore this email.\n"
        f"Thanks,\nThe Pyfit Team"
    )

    send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )

    if hasattr(user, "profile"):
        user.profile.email_verification_sent_at = timezone.now()
        user.profile.save()


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthAnonRateThrottle])
def resend_verification_email_view(request):
    email = (request.data.get("email") or "").strip()
    if not email:
        return Response(
            {"error": "Email is required to resend verification."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        return Response(
            {
                "success": True,
                "message": "If an account with that email exists, a verification email has been sent.",
            },
            status=status.HTTP_200_OK,
        )

    if user.is_active:
        return Response(
            {
                "success": True,
                "message": "This account is already verified. You can sign in.",
            },
            status=status.HTTP_200_OK,
        )

    try:
        send_verification_email(user)
    except Exception:
        return Response(
            {"error": "Unable to resend verification email at this time."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response(
        {
            "success": True,
            "message": "Verification email resent. Please check your inbox and spam folder.",
        },
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthAnonRateThrottle])
def login_view(request):
    """Login endpoint"""
    serializer = LoginSerializer(data=request.data)
    if serializer.is_valid():
        email = serializer.validated_data["email"]
        password = serializer.validated_data["password"]

        # Try to find user by email (case-insensitive for existing accounts)
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            return Response(
                {"error": "Invalid email or password"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            return Response(
                {"error": "Please verify your email before logging in."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Authenticate user
        user = authenticate(username=user.username, password=password)
        if user is not None:
            login(request, user)
            # Persist session across browser restarts (respect settings)
            try:
                request.session.set_expiry(settings.SESSION_COOKIE_AGE)
            except Exception:
                # Fall back to default session expiry behavior
                pass
            return Response({"success": True, "user": UserSerializer(user).data})
        else:
            return Response(
                {"error": "Invalid email or password"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Logout endpoint"""
    logout(request)
    return Response({"success": True})


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf_token_view(request):
    """Get CSRF token for frontend"""
    return Response({"csrfToken": get_token(request)})


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([AuthAnonRateThrottle])
def register_view(request):
    """Public registration endpoint"""
    serializer = RegisterSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    email = serializer.validated_data["email"]
    password = serializer.validated_data["password"]
    username = (serializer.validated_data.get("username") or "").strip()
    first_name = serializer.validated_data.get("first_name", "")
    last_name = serializer.validated_data.get("last_name", "")

    if User.objects.filter(email__iexact=email).exists():
        return Response(
            {"error": "Email already exists"}, status=status.HTTP_400_BAD_REQUEST
        )

    if username and User.objects.filter(username=username).exists():
        return Response(
            {"error": "Username already exists"}, status=status.HTTP_400_BAD_REQUEST
        )

    if not username:
        base = email.split("@")[0].replace(".", "_") or "user"
        candidate = base
        counter = 1
        while User.objects.filter(username=candidate).exists():
            counter += 1
            candidate = f"{base}{counter}"
        username = candidate

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
    )

    user.is_active = False
    user.save()

    # Enforce default role for public registrations
    if hasattr(user, "profile"):
        user.profile.role = "trainer"
        user.profile.save()
    else:
        UserProfile.objects.create(user=user, role="trainer")

    try:
        send_verification_email(user)
    except Exception:
        return Response(
            {"error": "Your account was created. Email delivery failed. Please request a new verification email."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response(
        {
            "success": True,
            "message": "Registration successful. Please check your email (and spam folder) to verify your account.",
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def current_user_view(request):
    """Get current authenticated user"""
    return Response(UserSerializer(request.user).data)
