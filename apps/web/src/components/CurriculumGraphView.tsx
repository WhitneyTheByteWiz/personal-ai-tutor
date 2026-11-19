"use client";

import { useState } from "react";
import { CurriculumGraph, CurriculumNode, NodeProgress, GoalProgress } from "@/lib/types";
import { cn, formatDuration, DIFFICULTY_LABELS } from "@/lib/utils";
import { NODE_TYPE_CONFIG } from "@/lib/types";
import { ChevronDown, ChevronRight, ExternalLink, CheckCircle, PlayCircle, Clock, BookOpen, Code, Flag, FolderKanban, ClipboardCheck, Star, Target } from "lucide-react";

interface CurriculumGraphViewProps {
  curriculum: CurriculumGraph;
  progress: GoalProgress | undefined;
  expandedNodes: Set<string>;
  onToggleNode: (nodeId: string) => void;
  onUpdateProgress: (nodeId: string, updates: Partial<NodeProgress>) => void;
}

const typeIcons = {
  concept: BookOpen,
  skill: Code,
  milestone: Flag,
  project: FolderKanban,
  assessment: ClipboardCheck,
};

const statusIcons = {
  not_started: { icon: null, color: "text-muted-foreground", bg: "bg-muted" },
  in_progress: { icon: PlayCircle, color: "text-blue-500", bg: "bg-blue-100 dark:bg-blue-900/30" },
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-100 dark:bg-green-900/30" },
  skipped: { icon: Target, color: "text-gray-500", bg: "bg-gray-100 dark:bg-gray-900/30" },
};

export function CurriculumGraphView({
  curriculum,
  progress,
  expandedNodes,
  onToggleNode,
  onUpdateProgress,
}: CurriculumGraphViewProps) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  // Build progress map
  const progressMap = new Map<string, NodeProgress>();
  progress?.nodes_completed; // This is a number, we need the actual progress records
  // Note: The progress API returns aggregated data, not individual node progress
  // In a real app, you'd fetch node progress separately or include it in the response

  // For now, we'll use a mock progress map based on the aggregated data
  // This is a limitation of the current API design

  const nodesByOrder = [...curriculum.nodes].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-3">
      {nodesByOrder.map((node, index) => (
        <CurriculumNodeCard
          key={node.id}
          node={node}
          index={index}
          isExpanded={expandedNodes.has(node.id)}
          isHovered={hoveredNode === node.id}
          onToggle={() => onToggleNode(node.id)}
          onHoverChange={(hovered) => setHoveredNode(hovered ? node.id : null)}
          onUpdateProgress={onUpdateProgress}
          typeConfig={NODE_TYPE_CONFIG[node.type]}
          typeIcon={typeIcons[node.type]}
        />
      ))}

      {/* Summary */}
      <div className="mt-6 p-4 bg-muted/30 rounded-lg border border-border">
        <h3 className="font-medium text-foreground mb-3">Curriculum Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <StatItem label="Total Nodes" value={curriculum.nodes.length} />
          <StatItem
            label="Estimated Hours"
            value={curriculum.nodes.reduce((sum, n) => sum + n.estimated_hours, 0).toFixed(1)}
          />
          <StatItem
            label="Projects"
            value={curriculum.nodes.filter((n) => n.type === "project").length}
          />
          <StatItem
            label="Milestones"
            value={curriculum.nodes.filter((n) => n.type === "milestone").length}
          />
        </div>
      </div>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="text-center">
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function CurriculumNodeCard({
  node,
  index,
  isExpanded,
  isHovered,
  onToggle,
  onHoverChange,
  onUpdateProgress,
  typeConfig,
  typeIcon: TypeIcon,
}: {
  node: CurriculumNode;
  index: number;
  isExpanded: boolean;
  isHovered: boolean;
  onToggle: () => void;
  onHoverChange: (hovered: boolean) => void;
  onUpdateProgress: (nodeId: string, updates: Partial<NodeProgress>) => void;
  typeConfig: { label: string; color: string; icon: string };
  typeIcon: React.ComponentType<{ className?: string }>;
}) {
  const [localProgress, setLocalProgress] = useState<{
    status: "not_started" | "in_progress" | "completed" | "skipped";
    timeSpent: number;
    selfAssessment?: number;
  }>({
    status: "not_started",
    timeSpent: 0,
  });

  const config = statusIcons[localProgress.status];
  const IconComponent = config.icon;

  const handleStatusChange = (status: "not_started" | "in_progress" | "completed" | "skipped") => {
    setLocalProgress((prev) => ({ ...prev, status }));
    onUpdateProgress(node.id, { status });
    if (status === "in_progress" && localProgress.status === "not_started") {
      onUpdateProgress(node.id, { started_at: new Date().toISOString() });
    } else if (status === "completed" && localProgress.status !== "completed") {
      onUpdateProgress(node.id, { completed_at: new Date().toISOString() });
    }
  };

  const handleTimeSpentChange = (minutes: number) => {
    setLocalProgress((prev) => ({ ...prev, timeSpent: prev.timeSpent + minutes }));
    onUpdateProgress(node.id, { time_spent_minutes: minutes });
  };

  return (
    <div
      className={cn(
        "bg-card border border-border rounded-xl overflow-hidden transition-all",
        "hover:border-primary/50 hover:shadow-lg",
        isHovered && "border-primary/50 shadow-lg"
      )}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      {/* Main Node Row */}
      <button
        onClick={onToggle}
        className="w-full p-4 flex items-start gap-4 hover:bg-accent/50 transition-colors text-left"
        aria-expanded={isExpanded}
      >
        {/* Status Indicator */}
        <div className="flex-shrink-0 mt-1">
          <div
            className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center",
              config.bg,
              config.color
            )}
          >
            {IconComponent ? (
              <IconComponent className="h-5 w-5" />
            ) : (
              <span className="text-xs font-medium">{index + 1}</span>
            )}
          </div>
        </div>

        {/* Type Badge */}
        <div className="flex-shrink-0 mt-1">
          <span className={cn("px-2 py-1 rounded-full text-xs font-medium", typeConfig.color + "/20 text-" + typeConfig.color.replace("bg-", "").replace("-500", "-700"))}>
            <TypeIcon className="inline h-3 w-3 mr-1" />
            {typeConfig.label}
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2 mb-1">
            <h4 className="font-semibold text-foreground flex-1 truncate">{node.title}</h4>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span className="px-1.5 py-0.5 bg-muted rounded">
                {DIFFICULTY_LABELS[node.difficulty as keyof typeof DIFFICULTY_LABELS] || `Level ${node.difficulty}`}
              </span>
              <span className="px-1.5 py-0.5 bg-muted rounded">{formatDuration(node.estimated_hours)}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground line-clamp-2">{node.description}</p>

          {/* Prerequisites */}
          {node.prerequisites.length > 0 && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground">
              <span>Requires:</span>
              {node.prerequisites.map((prereqId) => {
                const prereqNode = curriculum.nodes.find((n) => n.id === prereqId);
                return prereqNode ? (
                  <span key={prereqId} className="px-2 py-0.5 bg-muted rounded text-foreground">
                    {prereqNode.title}
                  </span>
                ) : null;
              })}
            </div>
          )}
        </div>

        {/* Expand/Collapse */}
        <div className="flex-shrink-0">
          {isExpanded ? (
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t border-border bg-muted/30 p-4 space-y-4 animate-slide-up">
          {/* Resources */}
          {node.resources.length > 0 && (
            <div>
              <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Resources ({node.resources.length})
              </h5>
              <div className="space-y-2">
                {node.resources.map((resource) => (
                  <ResourceLink key={resource.id} resource={resource} />
                ))}
              </div>
            </div>
          )}

          {/* Exercises */}
          {node.exercises.length > 0 && (
            <div>
              <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                <Code className="h-4 w-4" />
                Exercises ({node.exercises.length})
              </h5>
              <div className="space-y-2">
                {node.exercises.map((exercise) => (
                  <ExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    nodeId={node.id}
                    onUpdateProgress={onUpdateProgress}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Progress Controls */}
          <div className="pt-4 border-t border-border">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="text-sm text-muted-foreground">Status:</span>
              <div className="flex gap-2">
                {(["not_started", "in_progress", "completed", "skipped"] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => handleStatusChange(status)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                      localProgress.status === status
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted hover:bg-accent"
                    )}
                  >
                    {status.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {localProgress.status === "in_progress" && (
              <div className="mt-3 flex items-center gap-4 flex-wrap">
                <span className="text-sm text-muted-foreground">Add time:</span>
                <div className="flex gap-2">
                  {[15, 30, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => handleTimeSpentChange(mins)}
                      className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-accent transition-colors"
                    >
                      +{mins}min
                    </button>
                  ))}
                </div>
                <span className="text-sm text-foreground">
                  Total: {formatDuration(localProgress.timeSpent / 60)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ResourceLink({ resource }: { resource: any }) {
  const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    article: BookOpen,
    video: Code, // placeholder
    course: Code,
    documentation: BookOpen,
    book: BookOpen,
    tool: Code,
    other: BookOpen,
  };

  const Icon = typeIcons[resource.type] || BookOpen;

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 p-3 bg-background border border-border rounded-lg hover:border-primary/50 transition-colors group"
    >
      <div className="p-2 bg-muted rounded-lg">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">{resource.title}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="px-1.5 py-0.5 bg-muted rounded capitalize">{resource.type}</span>
          {resource.duration_minutes && <span>{resource.duration_minutes} min</span>}
          {resource.difficulty && <span>Difficulty: {resource.difficulty}/10</span>}
          {resource.is_free !== undefined && (
            <span className={cn("px-1.5 py-0.5 rounded text-xs", resource.is_free ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700")}>
              {resource.is_free ? "Free" : "Paid"}
            </span>
          )}
        </div>
      </div>
      <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
    </a>
  );
}

function ExerciseCard({ exercise, nodeId, onUpdateProgress }: { exercise: any; nodeId: string; onUpdateProgress: (nodeId: string, updates: Partial<NodeProgress>) => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    coding: Code,
    writing: BookOpen,
    multiple_choice: ClipboardCheck,
    project: FolderKanban,
    reflection: BookOpen,
    debugging: Code,
  };

  const Icon = typeIcons[exercise.type] || Code;

  const handleComplete = (exerciseScore: number) => {
    setScore(exerciseScore);
    onUpdateProgress(nodeId, {
      exercise_scores: [{
        exercise_id: exercise.id,
        score: exerciseScore,
        completed_at: new Date().toISOString(),
      }],
      status: "completed",
      completed_at: new Date().toISOString(),
    });
  };

  return (
    <div className="bg-background border border-border rounded-lg p-4">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-muted rounded-lg flex-shrink-0">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h6 className="font-medium text-foreground">{exercise.title}</h6>
          <p className="text-sm text-muted-foreground mt-1">{exercise.description}</p>
          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
            <span className="px-1.5 py-0.5 bg-muted rounded capitalize">{exercise.type}</span>
            <span>{exercise.estimated_minutes} min</span>
            <span>Difficulty: {exercise.difficulty}/10</span>
          </div>

          {isExpanded && (
            <div className="mt-3 space-y-3">
              {exercise.starter_code && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Starter Code:</p>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto"><code>{exercise.starter_code}</code></pre>
                </div>
              )}

              {exercise.rubric && exercise.rubric.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Rubric:</p>
                  <ul className="space-y-1 text-sm">
                    {exercise.rubric.map((r: any, i: number) => (
                      <li key={i} className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-4 h-4 border border-border rounded flex items-center justify-center text-xs">
                          {Math.round(r.weight * 100)}%
                        </span>
                        <span>{r.criterion}: {r.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!score && (
                <div className="flex gap-2 pt-2">
                  {[0.25, 0.5, 0.75, 1.0].map((s) => (
                    <button
                      key={s}
                      onClick={() => handleComplete(s)}
                      className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-accent transition-colors"
                    >
                      {Math.round(s * 100)}%
                    </button>
                  ))}
                </div>
              )}

              {score !== null && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="h-4 w-4" />
                  <span className="font-medium">Completed with {Math.round(score * 100)}% score</span>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-2 text-sm text-primary hover:underline flex items-center gap-1"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {isExpanded ? "Hide Details" : "Show Details"}
          </button>
        </div>
      </div>
    </div>
  );
}