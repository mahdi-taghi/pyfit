import type { Dispatch, SetStateAction } from "react";
import type { SetRecord } from "@/utils/workoutSessions";

export type PreviousExerciseInfo = {
  sessionId: string;
  sessionStartTime: string;
  planName: string;
  workoutDayName?: string;
  completedSets: SetRecord[];
  totalSets: number;
};

export type NoteEditorState = { exerciseIndex: number; value: string } | null;

export type EditingSetState = { exerciseIndex: number; setIndex: number } | null;

export type ExerciseUIState = {
  expandedExercises: Set<number>;
  editingExerciseIndex: number | null;
  editingSet: EditingSetState;
  tempReps: string;
  tempWeight: string;
  tempExerciseName: string;
  noteEditor: NoteEditorState;
  previousDetailsOpen: Set<number>;
  openExerciseMenu: number | null;
};

export type ExerciseActions = {
  toggleExercise: (index: number) => void;
  togglePreviousDetails: (index: number) => void;
  toggleExerciseMenu: (index: number) => void;
  startEditingExercise: (index: number) => void;
  saveExerciseEdit: () => void;
  cancelExerciseEdit: () => void;
  deleteExercise: (index: number) => void;
  toggleNoteEditor: (index: number) => void;
  closeNoteEditor: () => void;
  updateNoteDraft: (value: string) => void;
  saveExerciseNote: () => void;
  addSet: (exerciseIndex: number) => void;
  startEditingSet: (exerciseIndex: number, setIndex: number) => void;
  cancelEditingSet: () => void;
  saveSet: (exerciseIndex: number, setIndex: number) => void;
  deleteSet: (exerciseIndex: number, setIndex: number) => void;
  setTempReps: Dispatch<SetStateAction<string>>;
  setTempWeight: Dispatch<SetStateAction<string>>;
  setTempExerciseName: Dispatch<SetStateAction<string>>;
};
