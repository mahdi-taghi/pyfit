import { Card, Button } from "@/components/ui";
import type { ExerciseRecord } from "@/utils/workoutSessions";
import { getExerciseCompletedSets } from "@/utils/workoutCalculations";
import {
  type ExerciseUIState,
  type ExerciseActions,
  type PreviousExerciseInfo,
  type EditingSetState,
} from "../types";
import { normalizeExerciseName } from "../utils";

type ExerciseListProps = {
  exercises: ExerciseRecord[];
  previousExerciseData: Record<string, PreviousExerciseInfo>;
  uiState: ExerciseUIState;
  actions: ExerciseActions;
};

export function ExerciseList({ exercises, previousExerciseData, uiState, actions }: ExerciseListProps) {
  return (
    <div className="space-y-4">
      {exercises.map((exercise, exerciseIndex) => {
        const previousInfo =
          previousExerciseData[normalizeExerciseName(exercise.exerciseName)];
        return (
          <ExerciseCard
            key={exerciseIndex}
            exercise={exercise}
            exerciseIndex={exerciseIndex}
            previousInfo={previousInfo}
            uiState={uiState}
            actions={actions}
          />
        );
      })}
    </div>
  );
}

type ExerciseCardProps = {
  exercise: ExerciseRecord;
  exerciseIndex: number;
  previousInfo?: PreviousExerciseInfo;
  uiState: ExerciseUIState;
  actions: ExerciseActions;
};

function ExerciseCard({ exercise, exerciseIndex, previousInfo, uiState, actions }: ExerciseCardProps) {
  const {
    expandedExercises,
    editingExerciseIndex,
    editingSet,
    tempReps,
    tempWeight,
    tempExerciseName,
    noteEditor,
    previousDetailsOpen,
    openExerciseMenu,
  } = uiState;

  const isExpanded = expandedExercises.has(exerciseIndex);
  const isEditingExercise = editingExerciseIndex === exerciseIndex;
  const hasExerciseNote = typeof exercise.note === "string" && exercise.note.trim().length > 0;
  const isNoteEditorOpen = noteEditor?.exerciseIndex === exerciseIndex;
  const isMenuOpen = openExerciseMenu === exerciseIndex;
  const isPreviousDetailsOpen = Boolean(previousInfo && previousDetailsOpen.has(exerciseIndex));
  const completedSets = getExerciseCompletedSets(exercise);
  const totalSets = exercise.sets.length;
  const hasNumericTargetSets = typeof exercise.targetSets === "number" && exercise.targetSets > 0;
  const hasNumericTargetReps = typeof exercise.targetReps === "number" && exercise.targetReps > 0;
  const hasTargetWeight = typeof exercise.targetWeight === "number" && exercise.targetWeight > 0;
  const setsRangeLabel = exercise.targetSetsRange?.trim() || null;
  const repsRangeLabel = exercise.targetRepsRange?.trim() || null;
  const cardZIndexClass = isMenuOpen ? "z-[90]" : "z-0";

  const targetParts: string[] = [];
  if (setsRangeLabel) {
    targetParts.push(`${setsRangeLabel} sets`);
  } else if (hasNumericTargetSets) {
    targetParts.push(`${exercise.targetSets} set${exercise.targetSets === 1 ? "" : "s"}`);
  }
  if (repsRangeLabel) {
    targetParts.push(`${repsRangeLabel} reps`);
  } else if (hasNumericTargetReps) {
    targetParts.push(`${exercise.targetReps} rep${exercise.targetReps === 1 ? "" : "s"}`);
  }
  let goalText = targetParts.length > 0 ? `Goal: ${targetParts.join(" × ")}` : null;
  if (goalText && hasTargetWeight) {
    goalText = `${goalText} @ ${exercise.targetWeight} kg`;
  }
  const infoPieces: string[] = [
    ...(goalText ? [goalText] : []),
    `${completedSets} set${completedSets === 1 ? "" : "s"} completed`,
  ];
  if (totalSets > 0) {
    infoPieces.push(`${totalSets} total recorded`);
  }

  const nextSetNumber = exercise.sets.length + 1;
  const setsGoalValue = setsRangeLabel
    ? `${setsRangeLabel} sets`
    : hasNumericTargetSets
    ? `${exercise.targetSets} set${exercise.targetSets === 1 ? "" : "s"}`
    : null;
  const addSetLabel = setsGoalValue
    ? `Add Set ${nextSetNumber} (goal ${setsGoalValue})`
    : `Add Set ${nextSetNumber}`;
  const repGoalParts: string[] = [];
  if (repsRangeLabel) {
    repGoalParts.push(`${repsRangeLabel} reps`);
  } else if (hasNumericTargetReps) {
    repGoalParts.push(`${exercise.targetReps} rep${exercise.targetReps === 1 ? "" : "s"}`);
  }
  if (hasTargetWeight) {
    repGoalParts.push(`@ ${exercise.targetWeight} kg`);
  }
  const addSetSubLabel = repGoalParts.length > 0 ? `Target ${repGoalParts.join(" ")}` : null;

  const previousSessionDate = previousInfo ? new Date(previousInfo.sessionStartTime) : null;
  const previousSessionDateLabel = previousSessionDate
    ? previousSessionDate.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
  const previousSessionTimeLabel = previousSessionDate
    ? previousSessionDate.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <Card className={`overflow-visible ${cardZIndexClass}`}>
      <div className="relative">
        <button
          onClick={() => actions.toggleExercise(exerciseIndex)}
          className="w-full p-4 pr-28 text-left flex items-center justify-between hover:bg-muted/40 transition-colors min-h-[4.5rem]"
        >
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold font-display text-foreground mb-0.5 truncate">
              {exercise.exerciseName}
            </h2>
            <p className="text-xs text-muted-foreground">{infoPieces.join(" · ")}</p>
          </div>
          <svg
            className={`w-6 h-6 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <ExerciseOptionsMenu
          hasExerciseNote={hasExerciseNote}
          hasPreviousInfo={Boolean(previousInfo)}
          isPreviousDetailsOpen={isPreviousDetailsOpen}
          isMenuOpen={isMenuOpen}
          onToggleMenu={() => actions.toggleExerciseMenu(exerciseIndex)}
          onTogglePreviousDetails={() => actions.togglePreviousDetails(exerciseIndex)}
          onToggleNoteEditor={() => actions.toggleNoteEditor(exerciseIndex)}
          onRenameExercise={() => actions.startEditingExercise(exerciseIndex)}
          onDeleteExercise={() => actions.deleteExercise(exerciseIndex)}
        />
        {previousInfo && isPreviousDetailsOpen && (
          <PreviousSessionDetails
            info={previousInfo}
            sessionDateLabel={previousSessionDateLabel}
            sessionTimeLabel={previousSessionTimeLabel}
          />
        )}
        {isNoteEditorOpen && (
          <ExerciseNoteEditor
            noteValue={noteEditor?.value ?? ""}
            onUpdateValue={actions.updateNoteDraft}
            onSave={actions.saveExerciseNote}
            onClose={actions.closeNoteEditor}
          />
        )}
      </div>

      {isEditingExercise && (
        <ExerciseRenameForm
          value={tempExerciseName}
          onChange={actions.setTempExerciseName}
          onSave={actions.saveExerciseEdit}
          onCancel={actions.cancelExerciseEdit}
        />
      )}

      {isExpanded && (
        <ExerciseSets
          exercise={exercise}
          exerciseIndex={exerciseIndex}
          editingSet={editingSet}
          tempReps={tempReps}
          tempWeight={tempWeight}
          addSetLabel={addSetLabel}
          addSetSubLabel={addSetSubLabel}
          actions={actions}
        />
      )}
    </Card>
  );
}

type ExerciseOptionsMenuProps = {
  hasExerciseNote: boolean;
  hasPreviousInfo: boolean;
  isPreviousDetailsOpen: boolean;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onTogglePreviousDetails: () => void;
  onToggleNoteEditor: () => void;
  onRenameExercise: () => void;
  onDeleteExercise: () => void;
};

function ExerciseOptionsMenu({
  hasExerciseNote,
  hasPreviousInfo,
  isPreviousDetailsOpen,
  isMenuOpen,
  onToggleMenu,
  onTogglePreviousDetails,
  onToggleNoteEditor,
  onRenameExercise,
  onDeleteExercise,
}: ExerciseOptionsMenuProps) {
  return (
    <div className="absolute top-4 right-4 text-right z-[70]" data-exercise-menu>
      <button
        type="button"
        data-exercise-menu
        onClick={onToggleMenu}
        className="rounded-2xl border border-border bg-muted/40 px-3 py-2 text-muted-foreground hover:text-foreground hover:border-border transition-colors flex items-center gap-2 ml-auto relative z-[75]"
        aria-label="Exercise options"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {isMenuOpen && (
        <div
          data-exercise-menu
          className="mt-2 w-52 rounded-2xl border border-border bg-surface-elevated p-2 shadow-2xl shadow-black/50 z-[80] relative"
        >
          {hasPreviousInfo && (
            <button
              type="button"
              className="w-full rounded-xl px-3 py-2 text-left text-sm text-foreground hover:bg-muted/40 flex items-center justify-between"
              onClick={() => {
                onTogglePreviousDetails();
                onToggleMenu();
              }}
            >
              <span>{isPreviousDetailsOpen ? "Hide last session" : "Show last session"}</span>
              <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l2.5 2.5" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6a9 9 0 100 12 9 9 0 000-12z" />
              </svg>
            </button>
          )}
          <button
            type="button"
            className="w-full rounded-xl px-3 py-2 text-left text-sm text-foreground hover:bg-muted/40 flex items-center justify-between"
            onClick={() => {
              onToggleNoteEditor();
              onToggleMenu();
            }}
          >
            <span>{hasExerciseNote ? "Edit note" : "Add note"}</span>
            <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M16 3h3a2 2 0 012 2v3m0 6v3a2 2 0 01-2 2h-3m-6 0H7a2 2 0 01-2-2v-3M5 8V5a2 2 0 012-2h3"
              />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h3" />
            </svg>
          </button>
          <button
            type="button"
            className="w-full rounded-xl px-3 py-2 text-left text-sm text-foreground hover:bg-muted/40 flex items-center justify-between"
            onClick={() => {
              onRenameExercise();
              onToggleMenu();
            }}
          >
            <span>Rename exercise</span>
            <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L7.5 20.036H4v-3.536L16.732 3.732z" />
            </svg>
          </button>
          <button
            type="button"
            className="w-full rounded-xl px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10 flex items-center justify-between"
            onClick={() => {
              onDeleteExercise();
              onToggleMenu();
            }}
          >
            <span>Delete exercise</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

type PreviousSessionDetailsProps = {
  info: PreviousExerciseInfo;
  sessionDateLabel: string;
  sessionTimeLabel: string;
};

function PreviousSessionDetails({ info, sessionDateLabel, sessionTimeLabel }: PreviousSessionDetailsProps) {
  return (
    <div className="px-6 pb-4">
      <div className="rounded-2xl border border-border bg-surface-elevated p-4 shadow-2xl shadow-black/30 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Last time</p>
          <p className="text-base font-semibold text-foreground">
            {sessionDateLabel}
            {sessionTimeLabel ? ` • ${sessionTimeLabel}` : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            {info.planName}
            {info.workoutDayName ? ` • ${info.workoutDayName}` : ""}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          {info.completedSets.length} completed set{info.completedSets.length === 1 ? "" : "s"}
          {info.totalSets > 0
            ? ` out of ${info.totalSets} logged set${info.totalSets === 1 ? "" : "s"}.`
            : " recorded."}
        </p>
        {info.completedSets.length > 0 ? (
          <div className="space-y-2">
            {info.completedSets.map((set, idx) => (
              <div
                key={`${info.sessionId}-set-${idx}`}
                className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3 py-2"
              >
                <span className="text-xs uppercase tracking-wide text-muted-foreground">Set {idx + 1}</span>
                <div className="text-sm text-foreground">
                  <span className="font-semibold">{set.reps} reps</span>
                  {set.weight > 0 && <span className="text-muted-foreground ml-2">@ {set.weight} kg</span>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No sets were logged for this exercise last time. Complete a set to build a history.
          </p>
        )}
      </div>
    </div>
  );
}

type ExerciseNoteEditorProps = {
  noteValue: string;
  onUpdateValue: (value: string) => void;
  onSave: () => void;
  onClose: () => void;
};

function ExerciseNoteEditor({ noteValue, onUpdateValue, onSave, onClose }: ExerciseNoteEditorProps) {
  return (
    <div className="px-6 pb-4">
      <div className="rounded-2xl border border-border bg-surface-elevated p-4 shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-foreground">Exercise note</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
            aria-label="Close note editor"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <textarea
          value={noteValue}
          onChange={(e) => onUpdateValue(e.target.value)}
          placeholder="Remind yourself about tempo, cues, or any pain points."
          className="min-h-[100px] w-full rounded-2xl border border-border bg-muted/40 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/30"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onSave}>
            Save Note
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

type ExerciseRenameFormProps = {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
};

function ExerciseRenameForm({ value, onChange, onSave, onCancel }: ExerciseRenameFormProps) {
  return (
    <div className="px-6 pb-4 space-y-3">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Exercise name"
        className="w-full rounded-2xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
      />
      <div className="flex flex-wrap gap-3">
        <Button type="button" size="sm" onClick={onSave} disabled={!value.trim()}>
          Save Name
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

type ExerciseSetsProps = {
  exercise: ExerciseRecord;
  exerciseIndex: number;
  editingSet: EditingSetState;
  tempReps: string;
  tempWeight: string;
  addSetLabel: string;
  addSetSubLabel: string | null;
  actions: ExerciseActions;
};

function ExerciseSets({
  exercise,
  exerciseIndex,
  editingSet,
  tempReps,
  tempWeight,
  addSetLabel,
  addSetSubLabel,
  actions,
}: ExerciseSetsProps) {
  return (
    <div className="px-6 pb-6 space-y-4">
      {exercise.sets.length > 0 && (
        <div className="space-y-3">
          {exercise.sets.map((set, setIndex) => {
            const isEditing =
              editingSet?.exerciseIndex === exerciseIndex && editingSet?.setIndex === setIndex;
            const isCompleted = set.completed;

            return (
              <div
                key={setIndex}
                className={`rounded-xl border p-3.5 ${
                  isCompleted
                    ? "border-primary/50 bg-primary/10"
                    : isEditing
                    ? "border-primary bg-primary/5"
                    : "border-border bg-surface"
                }`}
              >
                {isEditing ? (
                  <SetEditingForm
                    exerciseIndex={exerciseIndex}
                    setIndex={setIndex}
                    tempReps={tempReps}
                    tempWeight={tempWeight}
                    isCompleted={isCompleted}
                    actions={actions}
                  />
                ) : (
                  <SetDisplayRow
                    exerciseIndex={exerciseIndex}
                    setIndex={setIndex}
                    reps={set.reps}
                    weight={set.weight}
                    isCompleted={isCompleted}
                    actions={actions}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <button
        onClick={() => actions.addSet(exerciseIndex)}
        className="w-full rounded-xl border-2 border-dashed border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/10 px-6 py-4 text-foreground font-semibold transition-all flex items-center justify-center gap-2"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        <div className="text-left">
          <span className="block">{addSetLabel}</span>
          {addSetSubLabel && <span className="block text-xs text-muted-foreground">{addSetSubLabel}</span>}
        </div>
      </button>
    </div>
  );
}

type SetEditingFormProps = {
  exerciseIndex: number;
  setIndex: number;
  tempReps: string;
  tempWeight: string;
  isCompleted: boolean;
  actions: ExerciseActions;
};

function SetEditingForm({
  exerciseIndex,
  setIndex,
  tempReps,
  tempWeight,
  isCompleted,
  actions,
}: SetEditingFormProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium font-display text-foreground">
          Set {setIndex + 1}
        </span>
        <button
          onClick={actions.cancelEditingSet}
          className="min-h-10 min-w-10 inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label="Cancel editing set"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-muted-foreground mb-1.5">Reps</label>
          <input
            type="number"
            inputMode="numeric"
            value={tempReps}
            onChange={(e) => actions.setTempReps(e.target.value)}
            placeholder="0"
            className="input-field font-mono tabular-nums text-lg text-center"
            autoFocus
          />
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1.5">Weight (kg)</label>
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            value={tempWeight}
            onChange={(e) => actions.setTempWeight(e.target.value)}
            placeholder="0"
            className="input-field font-mono tabular-nums text-lg text-center"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => actions.saveSet(exerciseIndex, setIndex)} size="md" className="flex-1">
          Log set
        </Button>
        {isCompleted && (
          <Button onClick={() => actions.deleteSet(exerciseIndex, setIndex)} variant="danger" size="md">
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}

type SetDisplayRowProps = {
  exerciseIndex: number;
  setIndex: number;
  reps: number;
  weight: number;
  isCompleted: boolean;
  actions: ExerciseActions;
};

function SetDisplayRow({
  exerciseIndex,
  setIndex,
  reps,
  weight,
  isCompleted,
  actions,
}: SetDisplayRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-12">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-xs font-mono tabular-nums text-muted-foreground w-10 shrink-0">
          #{setIndex + 1}
        </span>
        {isCompleted ? (
          <div className="font-mono tabular-nums min-w-0">
            <span className="text-base font-semibold text-foreground">{reps}</span>
            <span className="text-xs text-muted-foreground ml-1">reps</span>
            {weight > 0 && (
              <>
                <span className="text-muted-foreground mx-1.5">·</span>
                <span className="text-base font-semibold text-foreground">{weight}</span>
                <span className="text-xs text-muted-foreground ml-1">kg</span>
              </>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground/70">Not logged</span>
        )}
      </div>
      <button
        onClick={() => actions.startEditingSet(exerciseIndex, setIndex)}
        className={`min-h-10 px-4 rounded-[var(--radius)] text-sm font-semibold font-display transition-colors shrink-0 ${
          isCompleted
            ? "bg-muted/40 hover:bg-muted text-foreground"
            : "bg-primary text-primary-foreground"
        }`}
      >
        {isCompleted ? "Edit" : "Log"}
      </button>
    </div>
  );
}
