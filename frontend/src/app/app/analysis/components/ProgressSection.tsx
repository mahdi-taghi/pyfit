"use client";

import { useState } from "react";
import type { WorkoutSession } from "@/utils/workoutSessions";
import {
  computeExerciseAnalysis,
  type ExerciseAnalysis as ExerciseAnalysisType,
  type ExerciseDataPoint,
  type VolumePerWeek,
} from "@/utils/exerciseAnalysis";
import { Card, EmptyState } from "@/components/ui";

const CHART_WIDTH = 320;
const CHART_HEIGHT = 160;
const PADDING = { top: 12, right: 12, bottom: 24, left: 36 };

function SimpleLineChart({
  dataPoints,
  valueKey,
  label,
}: {
  dataPoints: ExerciseDataPoint[];
  valueKey: "maxWeight" | "volume";
  label: string;
}) {
  if (dataPoints.length === 0) return null;

  const values = dataPoints.map((p) => p[valueKey]);
  const minVal = Math.min(...values, 0);
  const maxVal = Math.max(...values, 1);
  const range = maxVal - minVal || 1;
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  const getX = (i: number) =>
    PADDING.left +
    (dataPoints.length === 1
      ? innerWidth / 2
      : (i / (dataPoints.length - 1)) * innerWidth);
  const getY = (v: number) =>
    PADDING.top + innerHeight - ((v - minVal) / range) * innerHeight;

  const pathD = dataPoints
    .map((p, i) => {
      const x = getX(i);
      const y = getY(p[valueKey]);
      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  const points = dataPoints.map((p, i) => ({
    x: getX(i),
    y: getY(p[valueKey]),
    label: p.date,
    value: p[valueKey],
  }));

  return (
    <div className="w-full">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <svg
        width="100%"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="max-w-full h-auto"
        preserveAspectRatio="xMidYMid meet"
      >
        <text
          x={PADDING.left - 6}
          y={PADDING.top}
          textAnchor="end"
          className="fill-[var(--muted-foreground)] text-[10px]"
        >
          {maxVal.toFixed(0)}
        </text>
        <text
          x={PADDING.left - 6}
          y={PADDING.top + innerHeight}
          textAnchor="end"
          className="fill-[var(--muted-foreground)] text-[10px]"
        >
          {minVal.toFixed(0)}
        </text>
        <path
          d={pathD}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((pt, i) => (
          <g key={i}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r="4"
              className="fill-[var(--primary)] stroke-[var(--background)] stroke-[2]"
            />
            <title>
              {pt.label}:{" "}
              {valueKey === "maxWeight"
                ? `${pt.value} kg`
                : `${Math.round(pt.value)} kg volume`}
            </title>
          </g>
        ))}
        {dataPoints.length > 0 && (
          <>
            <text
              x={getX(0)}
              y={CHART_HEIGHT - 6}
              textAnchor="middle"
              className="fill-[var(--muted-foreground)] text-[10px]"
            >
              {dataPoints[0].date.slice(0, 7)}
            </text>
            {dataPoints.length > 1 && (
              <text
                x={getX(dataPoints.length - 1)}
                y={CHART_HEIGHT - 6}
                textAnchor="middle"
                className="fill-[var(--muted-foreground)] text-[10px]"
              >
                {dataPoints[dataPoints.length - 1].date.slice(0, 7)}
              </text>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

function VolumePerWeekChart({ data }: { data: VolumePerWeek[] }) {
  if (data.length === 0) return null;

  const values = data.map((p) => p.volume);
  const minVal = 0;
  const maxVal = Math.max(...values, 1);
  const range = maxVal - minVal || 1;
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
  const innerHeight = 140 - PADDING.top - PADDING.bottom;

  const getX = (i: number) =>
    PADDING.left +
    (data.length === 1
      ? innerWidth / 2
      : (i / Math.max(data.length - 1, 1)) * innerWidth);
  const getY = (v: number) =>
    PADDING.top + innerHeight - ((v - minVal) / range) * innerHeight;

  const pathD = data
    .map((p, i) => {
      const x = getX(i);
      const y = getY(p.volume);
      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  return (
    <div className="w-full">
      <p className="text-xs text-muted-foreground mb-1">Volume per week (kg)</p>
      <svg
        width="100%"
        viewBox={`0 0 ${CHART_WIDTH} 140`}
        className="max-w-full h-auto"
        preserveAspectRatio="xMidYMid meet"
      >
        <text
          x={PADDING.left - 6}
          y={PADDING.top}
          textAnchor="end"
          className="fill-[var(--muted-foreground)] text-[10px]"
        >
          {maxVal.toFixed(0)}
        </text>
        <text
          x={PADDING.left - 6}
          y={PADDING.top + innerHeight}
          textAnchor="end"
          className="fill-[var(--muted-foreground)] text-[10px]"
        >
          0
        </text>
        <path
          d={pathD}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {data.map((p, i) => (
          <g key={i}>
            <circle
              cx={getX(i)}
              cy={getY(p.volume)}
              r="4"
              className="fill-[var(--primary)] stroke-[var(--background)] stroke-[2]"
            />
            <title>
              {p.weekLabel}: {Math.round(p.volume)} kg
            </title>
          </g>
        ))}
        {data.length > 0 && (
          <>
            <text
              x={getX(0)}
              y={139}
              textAnchor="middle"
              className="fill-[var(--muted-foreground)] text-[10px]"
            >
              {data[0].weekLabel.slice(0, 7)}
            </text>
            {data.length > 1 && (
              <text
                x={getX(data.length - 1)}
                y={139}
                textAnchor="middle"
                className="fill-[var(--muted-foreground)] text-[10px]"
              >
                {data[data.length - 1].weekLabel.slice(0, 7)}
              </text>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

function ExerciseProgressCard({
  analysis,
}: {
  analysis: ExerciseAnalysisType;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasData = analysis.dataPoints.length > 0;
  const stronger = (analysis.strengthChangePercent ?? 0) > 0;
  const weaker = (analysis.strengthChangePercent ?? 0) < 0;
  const hasBestSet = !!analysis.bestSet;
  const hasVolume = analysis.volumePerWeek.length > 0;
  const hasRange = !!analysis.rangeCompliance;
  const hasProgression = !!analysis.progressionSuggestion?.message;

  return (
    <Card
      className="p-5 cursor-pointer hover:border-primary/30 transition-all"
      onClick={() => setExpanded((e) => !e)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-foreground text-lg truncate">
            {analysis.exerciseName}
          </h3>
          {hasData && analysis.strengthChangePercent != null && (
            <p className="mt-1 text-sm text-foreground/90">
              {analysis.periodLabel}{" "}
              {stronger && (
                <span className="text-primary">
                  got {analysis.strengthChangePercent}% stronger
                </span>
              )}
              {weaker && (
                <span className="text-amber-400/90">
                  got {Math.abs(analysis.strengthChangePercent)}% weaker
                </span>
              )}
              {!stronger && !weaker && (
                <span className="text-muted-foreground">no significant change</span>
              )}
            </p>
          )}
          {hasData &&
            analysis.strengthChangePercent == null &&
            analysis.dataPoints.length < 2 && (
              <p className="mt-1 text-sm text-muted-foreground">
                Complete more sessions to see progress trend
              </p>
            )}
          <div className="mt-2 flex flex-wrap gap-2">
            {hasData && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                Max:{" "}
                {Math.max(...analysis.dataPoints.map((p) => p.maxWeight))} kg
              </span>
            )}
            {analysis.avgWeight > 0 && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                Avg: {analysis.avgWeight} kg
              </span>
            )}
            {hasBestSet && analysis.bestSet && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                Best: {analysis.bestSet.weight}kg × {analysis.bestSet.reps} (e1RM{" "}
                {analysis.bestSet.e1RM}kg)
              </span>
            )}
            {hasRange && analysis.rangeCompliance && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                Range: {analysis.rangeCompliance.percent}% in target
              </span>
            )}
            {hasProgression && (
              <span
                className={`text-xs px-2 py-1 rounded-lg ${
                  analysis.progressionSuggestion?.action === "increase_weight"
                    ? "text-primary bg-primary/10"
                    : analysis.progressionSuggestion?.action === "decrease_weight"
                    ? "text-amber-400/90 bg-amber-400/10"
                    : "text-muted-foreground bg-muted"
                }`}
              >
                {analysis.progressionSuggestion?.message}
              </span>
            )}
          </div>
        </div>
        <span
          className={`transition-transform flex-shrink-0 ${expanded ? "rotate-180" : ""}`}
          aria-hidden
        >
          <svg
            className="w-5 h-5 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </span>
      </div>

      {expanded && (
        <div className="mt-5 pt-5 border-t border-border space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Max weight per session
              </h4>
              <SimpleLineChart
                dataPoints={analysis.dataPoints}
                valueKey="maxWeight"
                label=""
              />
            </div>
            <div>
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Volume per session
              </h4>
              <SimpleLineChart
                dataPoints={analysis.dataPoints}
                valueKey="volume"
                label=""
              />
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Best Set (by e1RM)
              </h4>
              {hasBestSet && analysis.bestSet ? (
                <div className="text-foreground">
                  <p className="font-medium">
                    {analysis.bestSet.weight} kg × {analysis.bestSet.reps} reps
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    e1RM: {analysis.bestSet.e1RM} kg · Volume:{" "}
                    {Math.round(analysis.bestSet.volume)} kg
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {analysis.bestSet.date}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No completed sets with weight
                </p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Volume per Week
              </h4>
              {hasVolume ? (
                <div>
                  <VolumePerWeekChart data={analysis.volumePerWeek} />
                  <div className="mt-2 flex gap-2 text-xs text-muted-foreground">
                    <span>
                      Total:{" "}
                      {Math.round(
                        analysis.volumePerWeek.reduce((s, w) => s + w.volume, 0)
                      )}{" "}
                      kg
                    </span>
                    {analysis.volumeChangePercent != null && (
                      <span
                        className={
                          analysis.volumeChangePercent >= 0
                            ? "text-primary"
                            : "text-amber-400/90"
                        }
                      >
                        {analysis.volumeChangePercent >= 0 ? "+" : ""}
                        {analysis.volumeChangePercent}% vs first half
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No volume data</p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Range Compliance
              </h4>
              {hasRange && analysis.rangeCompliance ? (
                <div>
                  <p className="text-foreground font-medium">
                    {analysis.rangeCompliance.percent}%
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {analysis.rangeCompliance.inRange} of{" "}
                    {analysis.rangeCompliance.total} sets within target (
                    {analysis.rangeCompliance.rangeLabel} reps)
                  </p>
                  <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{
                        width: `${analysis.rangeCompliance.percent}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No rep range defined for this exercise in your plan
                </p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <h4 className="text-sm font-medium text-foreground/90 mb-2">
                Progression Suggestion
              </h4>
              {hasProgression && analysis.progressionSuggestion ? (
                <p
                  className={`text-sm ${
                    analysis.progressionSuggestion.action === "increase_weight"
                      ? "text-primary"
                      : analysis.progressionSuggestion.action === "decrease_weight"
                      ? "text-amber-400/90"
                      : "text-muted-foreground"
                  }`}
                >
                  {analysis.progressionSuggestion.message}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Complete 2+ sessions with a rep range to get suggestions
                </p>
              )}
              <p className="text-xs text-muted-foreground/70 mt-2">
                Based on last 2 sessions vs target rep range
              </p>
            </div>
          </div>
          {hasData && (
            <div className="flex flex-wrap gap-4 text-sm">
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-2">
                <span className="text-muted-foreground">Total volume (3 months): </span>
                <span className="text-foreground font-medium">
                  {Math.round(
                    analysis.dataPoints.reduce((s, p) => s + p.volume, 0)
                  )}{" "}
                  kg
                </span>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-2">
                <span className="text-muted-foreground">Total reps (3 months): </span>
                <span className="text-foreground font-medium">
                  {analysis.totalReps}
                </span>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-2">
                <span className="text-muted-foreground">Avg weight: </span>
                <span className="text-foreground font-medium">
                  {analysis.avgWeight > 0
                    ? `${analysis.avgWeight} kg`
                    : "—"}
                </span>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-2">
                <span className="text-muted-foreground">Avg reps: </span>
                <span className="text-foreground font-medium">
                  {(
                    analysis.dataPoints.reduce((s, p) => s + p.avgReps, 0) /
                    analysis.dataPoints.length
                  ).toFixed(1)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

type SortOption =
  | "positive-first"
  | "negative-first"
  | "name"
  | "e1rm"
  | "volume"
  | "compliance";

function sortAnalysis(
  list: ExerciseAnalysisType[],
  sortBy: SortOption
): ExerciseAnalysisType[] {
  const sorted = [...list];
  const getChange = (a: ExerciseAnalysisType) => a.strengthChangePercent ?? 0;

  switch (sortBy) {
    case "positive-first":
      sorted.sort((a, b) => getChange(b) - getChange(a));
      break;
    case "negative-first":
      sorted.sort((a, b) => getChange(a) - getChange(b));
      break;
    case "name":
      sorted.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
      break;
    case "e1rm":
      sorted.sort(
        (a, b) => (b.bestSet?.e1RM ?? 0) - (a.bestSet?.e1RM ?? 0)
      );
      break;
    case "volume":
      sorted.sort(
        (a, b) =>
          (b.volumePerWeek.reduce((s, w) => s + w.volume, 0) ?? 0) -
          (a.volumePerWeek.reduce((s, w) => s + w.volume, 0) ?? 0)
      );
      break;
    case "compliance":
      sorted.sort(
        (a, b) =>
          (b.rangeCompliance?.percent ?? -1) -
          (a.rangeCompliance?.percent ?? -1)
      );
      break;
  }
  return sorted;
}

interface ProgressSectionProps {
  sessions: WorkoutSession[];
}

export default function ProgressSection({ sessions }: ProgressSectionProps) {
  const [sortBy, setSortBy] = useState<SortOption>("positive-first");

  const completedSessions = sessions.filter((s) => s.endTime);
  const analysisList = computeExerciseAnalysis(completedSessions, {
    lastDays: 90,
  });
  const withData = analysisList.filter(
    (a) =>
      a.dataPoints.length > 0 ||
      a.bestSet ||
      a.volumePerWeek.length > 0 ||
      a.rangeCompliance ||
      a.progressionSuggestion
  );
  const sortedList = sortAnalysis(withData, sortBy);

  if (sortedList.length === 0) {
    return (
      <EmptyState
        icon={
          <svg
            className="w-16 h-16 text-muted-foreground/70"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
            />
          </svg>
        }
        title="No progress data yet"
        description="Finish workout sessions for this plan and come back to see progress per exercise"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Based on {completedSessions.length} completed session
          {completedSessions.length !== 1 ? "s" : ""} in the last 3 months ·{" "}
          {sortedList.length} exercise{sortedList.length !== 1 ? "s" : ""} with
          data
        </p>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="px-4 py-2 rounded-xl bg-muted/40 border border-border text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50"
        >
          <option value="positive-first">Strongest progress first</option>
          <option value="negative-first">Biggest decline first</option>
          <option value="name">Sort by name</option>
          <option value="e1rm">Sort by e1RM</option>
          <option value="volume">Sort by volume</option>
          <option value="compliance">Sort by range compliance</option>
        </select>
      </div>
      {sortedList.map((analysis) => (
        <ExerciseProgressCard key={analysis.exerciseName} analysis={analysis} />
      ))}
    </div>
  );
}
