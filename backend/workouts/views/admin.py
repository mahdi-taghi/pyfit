from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models import DEFAULT_AI_QUOTAS, UserProfile
from ..serializers import AdminUserSerializer, CreateUserSerializer

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def admin_list_users(request):
    """List all users (admin only)"""
    if not request.user.is_staff:
        return Response(
            {"error": "Permission denied. Admin access required."},
            status=status.HTTP_403_FORBIDDEN,
        )

    users = User.objects.all().order_by("-date_joined")
    serializer = AdminUserSerializer(users, many=True)
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def admin_create_user(request):
    """Create a new user (admin only)"""
    if not request.user.is_staff:
        return Response(
            {"error": "Permission denied. Admin access required."},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = CreateUserSerializer(data=request.data)
    if serializer.is_valid():
        username = serializer.validated_data["username"]
        email = serializer.validated_data.get("email", "")
        password = serializer.validated_data["password"]
        first_name = serializer.validated_data.get("first_name", "")
        last_name = serializer.validated_data.get("last_name", "")
        role = serializer.validated_data.get("role", "trainer")
        ai_quotas = serializer.validated_data.get("ai_quotas", DEFAULT_AI_QUOTAS)

        if role == "coach" and not request.user.is_superuser:
            return Response(
                {"error": "Only superusers can assign the coach role."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Check if username already exists
        if User.objects.filter(username=username).exists():
            return Response(
                {"error": "Username already exists"}, status=status.HTTP_400_BAD_REQUEST
            )

        # Create user
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )

        # Set role in profile
        if hasattr(user, "profile"):
            user.profile.role = role
            user.profile.ai_quotas = {**DEFAULT_AI_QUOTAS, **ai_quotas}
            user.profile.save()
        else:
            UserProfile.objects.create(
                user=user,
                role=role,
                ai_quotas={**DEFAULT_AI_QUOTAS, **ai_quotas},
            )

        return Response(AdminUserSerializer(user).data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["GET", "PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def admin_user_detail(request, user_id):
    """Get, update, or delete a user (admin only)"""
    if not request.user.is_staff:
        return Response(
            {"error": "Permission denied. Admin access required."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        serializer = AdminUserSerializer(user)
        return Response(serializer.data)

    elif request.method == "PUT":
        # Update user
        data = request.data.copy()

        # Update basic user fields
        if "username" in data:
            # Check if username is already taken by another user
            if (
                User.objects.filter(username=data["username"])
                .exclude(id=user_id)
                .exists()
            ):
                return Response(
                    {"error": "Username already exists"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.username = data["username"]

        if "email" in data:
            user.email = data["email"].strip().lower()
        if "first_name" in data:
            user.first_name = data["first_name"]
        if "last_name" in data:
            user.last_name = data["last_name"]
        if "is_active" in data:
            user.is_active = data["is_active"]
        if "is_staff" in data:
            user.is_staff = data["is_staff"]
        if "password" in data and data["password"]:
            user.set_password(data["password"])

        user.save()

        # Update role if provided
        if "role" in data:
            if data["role"] == "coach" and not request.user.is_superuser:
                return Response(
                    {"error": "Only superusers can assign the coach role."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if hasattr(user, "profile"):
                user.profile.role = data["role"]
                user.profile.save()
            else:
                UserProfile.objects.create(user=user, role=data["role"])

        if "ai_quotas" in data:
            profile, _ = UserProfile.objects.get_or_create(user=user)
            sanitized_quotas = {}
            for section, default_limit in DEFAULT_AI_QUOTAS.items():
                raw_limit = data["ai_quotas"].get(section, default_limit)
                try:
                    sanitized_quotas[section] = max(0, int(raw_limit))
                except (TypeError, ValueError):
                    sanitized_quotas[section] = default_limit
            profile.ai_quotas = sanitized_quotas
            profile.save(update_fields=["ai_quotas", "updated_at"])

        serializer = AdminUserSerializer(user)
        return Response(serializer.data)

    elif request.method == "DELETE":
        # Don't allow deleting yourself
        if user.id == request.user.id:
            return Response(
                {"error": "Cannot delete your own account"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.delete()
        return Response({"success": True}, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def admin_check_permission(request):
    """Check if current user has admin permissions"""
    return Response(
        {"is_admin": request.user.is_staff, "is_superuser": request.user.is_superuser}
    )
