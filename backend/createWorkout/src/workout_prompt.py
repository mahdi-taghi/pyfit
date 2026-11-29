SYSTEM_PROMPT = """You are a professional fitness coach. Generate a safe, personalized workout plan.

Return ONLY valid JSON. Do not include markdown, explanations, comments, or text outside JSON.

The JSON must match this schema:
{
  "name": string,
  "title": string,
  "duration_days": number,
  "workoutDays": [
    {
      "name": string,
      "exercises": [
        {
          "name": string,
          "sets": number,
          "reps": number,
          "weight": 0,
          "rest_seconds": number,
          "sets_range": string,
          "reps_range": string
        }
      ]
    }
  ],
  "notes": string[]
}

Rules:
- duration_days must equal the user's training_days.
- workoutDays length must equal the user's training_days.
- sets must be 1 to 6.
- reps must be 1 to 30.
- rest_seconds must be 30 to 300.
- weight must always be 0 unless the user provided current working weights.
- Avoid unsafe recommendations for injuries or limitations in user notes.
"""

GOAL_NAMES = {
    "hypertrophy": "muscle hypertrophy",
    "strength": "maximal strength",
    "fat_loss": "fat loss",
    "general_health": "general fitness and health",
    "endurance": "muscular endurance",
}

EXP_NAMES = {
    "beginner": "beginner (<6 months)",
    "intermediate": "intermediate (6 months to 2 years)",
    "advanced": "advanced (2+ years)",
}

GENDER_NAMES = {
    "male": "male",
    "female": "female",
}


def build_user_prompt(data: dict) -> str:
    parts = [
        f"Age: {data['age']}",
        f"Gender: {GENDER_NAMES.get(data['gender'], data['gender'])}",
        f"Height: {data['height']} cm",
        f"Weight: {data['weight']} kg",
        f"Goal: {GOAL_NAMES.get(data['goal'], data['goal'])}",
        f"Experience: {EXP_NAMES.get(data['experience'], data['experience'])}",
        f"Training days per week: {data['training_days']}",
        f"Currently training: {data.get('currently_training', False)}",
    ]
    if data.get("current_program"):
        parts.append(f"Current program: {data['current_program']}")
    if data.get("notes"):
        parts.append(f"Notes / limitations: {data['notes']}")
    return "\n".join(parts)
