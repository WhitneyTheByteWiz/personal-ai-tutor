"use client";

import { Goal } from "@/lib/types";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { Plus, ChevronRight, Pencil, Trash2, CheckCircle, PauseCircle, Clock, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface GoalListProps {
  goals: Goal[];
  isLoading: boolean;
  error: Error | null;
  selectedGoal: Goal | null;
  onSelectGoal: (goal: Goal) => void;
  onEditGoal: (goal: Goal) => void;
  onDeleteGoal: (goalId: string) => void;
  onNewGoal: () => void;
}

const statusIcons = {
  active: { icon: Clock, color: "text-blue-500", label: "Active" },
  paused: { icon: PauseCircle, color: "text-amber-500", label: "Paused" },
  completed: { icon: CheckCircle, color: "text-green-500", label: "Completed" },
  abandoned: { icon: XCircle, color: "text-gray-500", label: "Abandoned" },
};

export function GoalList({
  goals,
  isLoading,
  error,
  selectedGoal,
  onSelectGoal,
  onEditGoal,
  onDeleteGoal,
  onNewGoal,
}: GoalListProps) {
  if (isLoading) {
    return (
      <div className="bg-card rounded-xl border border-border p-6 space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-20 animate-pulse bg-muted rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card rounded-xl border border-border p-6 text-center text-destructive">
        <p>Failed to load goals</p>
        <button onClick={() => window.location.reload()} className="mt-2 text-sm underline">
          Retry
        </button>
      </div>
    );
  }

  const activeGoals = goals.filter((g) => g.status === "active");
  const otherGoals = goals.filter((g) => g.status !== "active");

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground">Your Goals</h3>
        <button onClick={onNewGoal} className="p-2 hover:bg-accent rounded-lg transition-colors" aria-label="New goal">
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Active Goals */}
      {(activeGoals.length > 0 || otherGoals.length > 0) && (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {activeGoals.length > 0 && (
            <>
              <h4 className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Active ({activeGoals.length})
              </h4>
              {activeGoals.map((goal) => (
                <GoalItem
                  key={goal.id}
                  goal={goal}
                  isSelected={selectedGoal?.id === goal.id}
                  onClick={() => onSelectGoal(goal)}
                  onEdit={() => onEditGoal(goal)}
                  onDelete={() => onDeleteGoal(goal.id)}
                />
              ))}
            </>
          )}

          {otherGoals.length > 0 && (
            <>
              <h4 className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Other ({otherGoals.length})
              </h4>
              {otherGoals.map((goal) => (
                <GoalItem
                  key={goal.id}
                  goal={goal}
                  isSelected={selectedGoal?.id === goal.id}
                  onClick={() => onSelectGoal(goal)}
                  onEdit={() => onEditGoal(goal)}
                  onDelete={() => onDeleteGoal(goal.id)}
                />
              ))}
            </>
          )}
        </div>
      )}

      {/* Empty State */}
      {goals.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
          <svg className="h-12 w-12 mb-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
          <p className="text-sm">No goals yet</p>
          <p className="text-xs mt-1">Create your first learning goal</p>
          <button onClick={onNewGoal} className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90">
            Create Goal
          </button>
        </div>
      )}
    </div>
  );
}

function GoalItem({
  goal,
  isSelected,
  onClick,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  isSelected: boolean;
  onClick: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const statusConfig = statusIcons[goal.status];

  return (
    <div className="group relative">
      <button
        onClick={onClick}
        className={cn(
          "w-full text-left p-3 rounded-lg transition-all",
          isSelected
            ? "bg-primary/10 border border-primary/50"
            : "hover:bg-accent"
        )}
      >
        <div className="flex items-start gap-3">
          <div className={cn("flex-shrink-0 mt-0.5", statusConfig.color)}>
            <statusConfig.icon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-medium text-foreground truncate">{goal.title}</h4>
            {goal.description && (
              <p className="text-sm text-muted-foreground truncate mt-1">{goal.description}</p>
            )}
            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
              {goal.target_date && (
                <span className="flex items-center gap-1">
                  <span className="h-3 w-3" />
                  {formatDate(goal.target_date)}
                </span>
              )}
              {goal.curriculum_count && goal.curriculum_count > 0 && (
                <span className="flex items-center gap-1">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                  {goal.curriculum_count} curriculum{goal.curriculum_count > 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>
          {isSelected && <ChevronRight className="flex-shrink-0 h-5 w-5 text-primary" />}
        </div>
      </button>

      {/* Action Menu */}
      <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
        <button
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Edit goal"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-destructive transition-colors"
          aria-label="Delete goal"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}