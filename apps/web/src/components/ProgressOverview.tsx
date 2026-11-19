"use client";

import { CurriculumGraph, GoalProgress } from "@/lib/types";
import { cn, formatDuration, getProgressColor, getProgressBgColor } from "@/lib/utils";

interface ProgressOverviewProps {
  progress: GoalProgress;
  curriculum: CurriculumGraph;
}

export function ProgressOverview({ progress, curriculum }: ProgressOverviewProps) {
  const completedNodes = progress.nodes_completed;
  const totalNodes = progress.nodes_total;
  const progressPercent = totalNodes > 0 ? completedNodes / totalNodes : 0;

  return (
    <div className="border-b border-border bg-muted/30 px-4 py-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Overall Progress */}
        <div className="md:col-span-2">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16">
              <svg className="w-16 h-16 transform -rotate-90">
                <circle
                  className="text-muted"
                  strokeWidth="3"
                  stroke="currentColor"
                  fill="transparent"
                  r="26"
                  cx="32"
                  cy="32"
                />
                <circle
                  className={cn("transition-all duration-500", getProgressColor(progressPercent * 100))}
                  strokeWidth="3"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - progressPercent)}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="26"
                  cx="32"
                  cy="32"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-foreground">
                  {Math.round(progressPercent * 100)}%
                </span>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Overall Progress</p>
              <p className="text-2xl font-bold text-foreground">
                {completedNodes} of {totalNodes} nodes completed
              </p>
              <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn("h-full transition-all duration-500", getProgressBgColor(progressPercent * 100))}
                  style={{ width: `${progressPercent * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Time Stats */}
        <div>
          <p className="text-sm text-muted-foreground">Time Invested</p>
          <p className="text-2xl font-bold text-foreground">{formatDuration(progress.hours_spent)}</p>
          <p className="text-xs text-muted-foreground">
            ~{formatDuration(progress.estimated_hours_remaining)} remaining
          </p>
        </div>

        {/* Streak */}
        <div>
          <p className="text-sm text-muted-foreground">Current Streak</p>
          <p className="text-2xl font-bold text-foreground">{progress.current_streak_days} days</p>
          <p className="text-xs text-muted-foreground">Best: {progress.longest_streak_days} days</p>
        </div>
      </div>

      {/* Next Milestone */}
      {progress.next_milestone && (
        <div className="mt-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <svg className="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Next Milestone</p>
              <p className="font-medium text-foreground">{progress.next_milestone.title}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}