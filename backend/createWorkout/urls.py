from django.urls import path
from .views import GenerateWorkoutView

urlpatterns = [
    path(
        "workout-plans/generate/",
        GenerateWorkoutView.as_view(),
        name="generate-workout",
    ),
]
