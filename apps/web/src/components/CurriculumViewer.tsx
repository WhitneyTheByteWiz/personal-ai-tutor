"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Goal, CurriculumNode, GenerateCurriculumRequest, NodeProgress, CurriculumGraph } from "@/lib/types";
import { CurriculumGraphView } from "./CurriculumGraphView";
import { CurriculumGenerateForm } from "./CurriculumGenerateForm";
import { ProgressOverview } from "./ProgressOverview";
import { toast } from "react-hot-toast";
import { cn, formatDuration } from "@/lib/utils";
import { RefreshCw, Download, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";

interface CurriculumViewerProps {
  goal: Goal;
  onGenerateCurriculum: (goalId: string, data: GenerateCurriculumRequest) => void;
  isGenerating: boolean;
}

export function CurriculumViewer({ goal, onGenerateCurriculum, isGenerating }: CurriculumViewerProps) {
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  // Fetch latest curriculum
  const { data: curriculum, isLoading: curriculumLoading, error: curriculumError } = useQuery({
    queryKey: ["curriculum", "goal", goal.id, "latest"],
    queryFn: () => api.getLatestCurriculumForGoal(goal.id),
    enabled: !!goal.id,
  });

  // Fetch progress
  const { data: progress } = useQuery({
    queryKey: ["curriculum", "goal", goal.id, "progress"],
    queryFn: () => api.getGoalProgress(goal.id),
    enabled: !!goal.id,
  });

  // Fetch curriculum versions
  const { data: versions } = useQuery({
    queryKey: ["curriculum", "goal", goal.id, "versions"],
    queryFn: () => api.getCurriculumVersions(goal.id),
    enabled: !!goal.id,
  });

  // Update node progress mutation
  const updateProgressMutation = useMutation({
    mutationFn: ({ nodeId, data }: { nodeId: string; data: Partial<NodeProgress> }) =>
      api.updateNodeProgress(nodeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["curriculum", "goal", goal.id, "progress"] });
    },
  });

  const handleGenerateCurriculum = (data: GenerateCurriculumRequest) => {
    onGenerateCurriculum(goal.id, data);
    setShowGenerateForm(false);
  };

  const handleNodeProgressUpdate = (nodeId: string, updates: Partial<NodeProgress>) => {
    updateProgressMutation.mutate({ nodeId, data: updates });
  };

  const handleToggleNode = (nodeId: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  if (curriculumLoading && !curriculum) {
    return (
      <div className="bg-card rounded-xl border border-border p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (curriculumError && !curriculum) {
    return (
      <div className="bg-card rounded-xl border border-border p-8 text-center">
        <div className="max-w-md mx-auto">
          <h3 className="text-lg font-semibold text-foreground mb-2">No Curriculum Yet</h3>
          <p className="text-muted-foreground mb-6">
            Generate a personalized curriculum for "{goal.title}" to get started.
          </p>
          <button
            onClick={() => setShowGenerateForm(true)}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            Generate Curriculum
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden flex flex-col h-[calc(100vh-200px)] min-h-[600px]">
      {/* Header */}
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">{goal.title}</h2>
          <p className="text-sm text-muted-foreground mt-1">{goal.description || "No description"}</p>
        </div>
        <div className="flex items-center gap-2">
          {curriculum && versions && versions.length > 1 && (
            <select
              value={curriculum.version}
              onChange={(e) => {
                const version = versions.find((v) => v.version === parseInt(e.target.value));
                if (version) {
                  // Would need to fetch specific version
                }
              }}
              className="px-3 py-1.5 border border-input bg-background rounded-lg text-sm"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version}>
                  Version {v.version} - {new Date(v.generated_at).toLocaleDateString()}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => setShowGenerateForm(true)}
            disabled={isGenerating}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Regenerate
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress Overview */}
      {progress && curriculum && (
        <ProgressOverview progress={progress} curriculum={curriculum} />
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {showGenerateForm ? (
          <CurriculumGenerateForm
            goal={goal}
            onSubmit={handleGenerateCurriculum}
            onCancel={() => setShowGenerateForm(false)}
          />
        ) : curriculum ? (
          <CurriculumGraphView
            curriculum={curriculum}
            progress={progress}
            expandedNodes={expandedNodes}
            onToggleNode={handleToggleNode}
            onUpdateProgress={handleNodeProgressUpdate}
          />
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No curriculum generated yet</p>
            <button
              onClick={() => setShowGenerateForm(true)}
              className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90"
            >
              Generate Curriculum
            </button>
          </div>
        )}
      </div>
    </div>
  );
}