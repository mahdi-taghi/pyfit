export interface Exercise {
  name: string;
  sets: number;
  reps: number;
  weight: number;
  restSeconds?: number;
  setsRange?: string;
  repsRange?: string;
}

export interface WorkoutDay {
  id?: string;
  name: string;
  exercises: Exercise[];
}

export interface Plan {
  id: string;
  name: string;
  workoutDays?: WorkoutDay[];
  createdAt: string;
  title?: string;
  durationDays?: number;
}

// 4-Day Volume Workout Plan Structure
export const get4DayWorkoutPlan = (): Plan => {
  const now = new Date().toISOString();
  const planId = "4day-volume-" + Date.now();

  return {
    id: planId,
    name: "4-Day Volume Plan",
    title: "Balanced upper/lower split focused on volume",
    durationDays: 4,
    createdAt: now,
    workoutDays: [
      {
        id: "upper-a",
        name: "Upper A (Heavy/Main)",
        exercises: [
          { name: "Bench Press", sets: 4, reps: 8, weight: 0, setsRange: "4", repsRange: "6-8" },
          { name: "Pull-ups / Lat Pulldown", sets: 4, reps: 8, weight: 0, setsRange: "4", repsRange: "6-10" },
          { name: "Seated Shoulder Press", sets: 3, reps: 8, weight: 0, setsRange: "3", repsRange: "6-10" },
          { name: "Chest-supported Row", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Lateral Raise", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "12-20" },
          { name: "Overhead Tricep Extension", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Bicep Curl", sets: 3, reps: 12, weight: 0, setsRange: "2-3", repsRange: "10-15" },
          { name: "Face Pull", sets: 2, reps: 15, weight: 0, setsRange: "2", repsRange: "15-20" },
        ],
      },
      {
        id: "lower-a",
        name: "Lower A (Base Builder)",
        exercises: [
          { name: "Squat", sets: 4, reps: 8, weight: 0, setsRange: "4", repsRange: "6-10" },
          { name: "RDL (Romanian Deadlift)", sets: 4, reps: 8, weight: 0, setsRange: "3-4", repsRange: "6-10" },
          { name: "Bulgarian Split Squat", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Leg Curl", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Standing Calf Raise", sets: 4, reps: 10, weight: 0, setsRange: "4", repsRange: "8-12" },
          { name: "Cable Crunch / Ab-wheel", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "10-15" },
        ],
      },
      {
        id: "upper-b",
        name: "Upper B (Volume/Details)",
        exercises: [
          { name: "Incline Dumbbell Press", sets: 4, reps: 10, weight: 0, setsRange: "3-4", repsRange: "8-12" },
          { name: "Seated Cable Row", sets: 4, reps: 12, weight: 0, setsRange: "3-4", repsRange: "10-15" },
          { name: "Lat Pulldown Variation", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Shoulder Press Machine", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Lateral Raise", sets: 3, reps: 20, weight: 0, setsRange: "3", repsRange: "15-25" },
          { name: "Rear Delt Fly", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "15-25" },
          { name: "Tricep Pushdown", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "10-20" },
          { name: "Hammer or Incline Curl", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
        ],
      },
      {
        id: "lower-b",
        name: "Lower B (Volume Legs)",
        exercises: [
          { name: "Leg Press", sets: 4, reps: 12, weight: 0, setsRange: "4", repsRange: "10-15" },
          { name: "Hip Thrust", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Front Squat / Goblet Squat", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Leg Extension", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "12-20" },
          { name: "Leg Curl (lighter)", sets: 3, reps: 15, weight: 0, setsRange: "2-3", repsRange: "12-20" },
          { name: "Seated Calf Raise", sets: 4, reps: 15, weight: 0, setsRange: "4", repsRange: "12-20" },
          { name: "Pallof Press / Cable Crunch", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "10-15" },
        ],
      },
    ],
  };
};

// Balanced Recovery 4-Day Plan (Upper/Lower, full muscle coverage)
export const getBalancedRecoveryPlan = (): Plan => {
  const now = new Date().toISOString();
  const planId = "balanced-recovery-" + Date.now();

  return {
    id: planId,
    name: "Balanced Recovery Plan",
    title: "Upper/Lower split – balanced volume, full coverage, recoverable",
    durationDays: 4,
    createdAt: now,
    workoutDays: [
      {
        id: "upper-a-heavy",
        name: "Upper A (Heavy / Base)",
        exercises: [
          { name: "Bench Press (Barbell)", sets: 4, reps: 7, weight: 0, setsRange: "4", repsRange: "6-8" },
          { name: "Pull-ups / Lat Pulldown", sets: 4, reps: 8, weight: 0, setsRange: "4", repsRange: "6-10" },
          { name: "Barbell / Machine Row", sets: 3, reps: 9, weight: 0, setsRange: "3", repsRange: "8-10" },
          { name: "Dumbbell Shoulder Press", sets: 3, reps: 9, weight: 0, setsRange: "3", repsRange: "8-10" },
          { name: "Lateral Raise", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "12-20" },
          { name: "Dumbbell Bicep Curl", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Overhead Cable Tricep Extension", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Hanging Leg Raise", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "8-15" },
        ],
      },
      {
        id: "lower-a-strength",
        name: "Lower A (Strength + Balance)",
        exercises: [
          { name: "Squat / Hack Squat", sets: 3, reps: 7, weight: 0, setsRange: "3", repsRange: "6-8" },
          { name: "RDL (Romanian Deadlift)", sets: 3, reps: 9, weight: 0, setsRange: "3", repsRange: "8-10" },
          { name: "Leg Press", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Lying Leg Curl", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Standing Calf Raise", sets: 4, reps: 12, weight: 0, setsRange: "4", repsRange: "10-15" },
          { name: "Back Extension", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Cable Crunch", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
        ],
      },
      {
        id: "upper-b-volume",
        name: "Upper B (Volume / Accessory)",
        exercises: [
          { name: "Incline Dumbbell Press", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Wide-grip Lat Pulldown", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Cable Row", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Lateral Raise", sets: 4, reps: 20, weight: 0, setsRange: "4", repsRange: "15-25" },
          { name: "Rear Delt Fly", sets: 3, reps: 20, weight: 0, setsRange: "3", repsRange: "15-25" },
          { name: "Cable Fly", sets: 3, reps: 13, weight: 0, setsRange: "3", repsRange: "12-15" },
          { name: "Hammer Curl", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Tricep Pushdown", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
          { name: "Wrist Curl (Forearm)", sets: 2, reps: 15, weight: 0, setsRange: "2", repsRange: "12-20" },
          { name: "Reverse Wrist Curl (Forearm)", sets: 2, reps: 15, weight: 0, setsRange: "2", repsRange: "12-20" },
        ],
      },
      {
        id: "lower-b-volume",
        name: "Lower B (Controlled Volume)",
        exercises: [
          { name: "Front Squat / Goblet Squat", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Hip Thrust", sets: 3, reps: 10, weight: 0, setsRange: "3", repsRange: "8-12" },
          { name: "Leg Extension", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "12-20" },
          { name: "Leg Curl (Light)", sets: 3, reps: 15, weight: 0, setsRange: "2-3", repsRange: "12-20" },
          { name: "Adductor Machine (Inner Thigh)", sets: 3, reps: 15, weight: 0, setsRange: "3", repsRange: "12-20" },
          { name: "Seated Calf Raise", sets: 4, reps: 15, weight: 0, setsRange: "4", repsRange: "12-20" },
          { name: "Pallof Press / Side Plank", sets: 3, reps: 12, weight: 0, setsRange: "3", repsRange: "10-15" },
        ],
      },
    ],
  };
};
