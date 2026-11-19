"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Goal, GenerateCurriculumRequest } from "@/lib/types";
import { GoalForm } from "@/components/GoalForm";
import { GoalList } from "@/components/GoalList";
import { CurriculumViewer } from "@/components/CurriculumViewer";
import { toast } from "react-hot-toast";

export default function HomePage() {
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [generatingCurriculum, setGeneratingCurriculum] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Fetch goals
  const { data: goalsData, isLoading: goalsLoading, error: goalsError } = useQuery({
    queryKey: ["goals"],
    queryFn: () => api.getGoals(),
  });

  // Create goal mutation
  const createGoalMutation = useMutation({
    mutationFn: (data: { title: string; description?: string; target_date?: string }) => api.createGoal(data),
    onSuccess: (newGoal) => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      setSelectedGoal(newGoal);
      setShowGoalForm(false);
      toast.success("Goal created! Now let's generate your curriculum.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to create goal");
    },
  });

  // Generate curriculum mutation
  const generateCurriculumMutation = useMutation({
    mutationFn: ({ goalId, data }: { goalId: string; data: GenerateCurriculumRequest }) =>
      api.generateCurriculum({ goal_id: goalId, ...data }),
    onSuccess: (_, { goalId }) => {
      queryClient.invalidateQueries({ queryKey: ["curriculum", "goal", goalId] });
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      setGeneratingCurriculum(null);
      toast.success("Curriculum generated! 🎉");
    },
    onError: (error) => {
      setGeneratingCurriculum(null);
      toast.error(error instanceof Error ? error.message : "Failed to generate curriculum");
    },
  });

  const handleCreateGoal = (data: { title: string; description?: string; target_date?: string }) => {
    createGoalMutation.mutate(data);
  };

  const handleGenerateCurriculum = (goalId: string, data: GenerateCurriculumRequest) => {
    setGeneratingCurriculum(goalId);
    generateCurriculumMutation.mutate({ goalId, data });
  };

  const handleEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setShowGoalForm(true);
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (!confirm("Delete this goal and all its curricula? This cannot be undone.")) return;
    try {
      await api.deleteGoal(goalId);
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      if (selectedGoal?.id === goalId) {
        setSelectedGoal(null);
      }
      toast.success("Goal deleted");
    } catch {
      toast.error("Failed to delete goal");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <svg className="h-8 w-8 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
              <h1 className="text-xl font-bold text-foreground">Personal AI Tutor</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowGoalForm(true)}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
              >
                New Goal
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-4 gap-6">
          {/* Sidebar - Goals List */}
          <aside className="lg:col-span-1">
            <GoalList
              goals={goalsData?.goals || []}
              isLoading={goalsLoading}
              error={goalsError}
              selectedGoal={selectedGoal}
              onSelectGoal={setSelectedGoal}
              onEditGoal={handleEditGoal}
              onDeleteGoal={handleDeleteGoal}
              onNewGoal={() => setShowGoalForm(true)}
            />
          </aside>

          {/* Main Content Area */}
          <div className="lg:col-span-3">
            {showGoalForm && (
              <GoalForm
                initialData={editingGoal}
                onSubmit={editingGoal
                  ? (data) => {
                      // Update goal - would need update mutation
                      setShowGoalForm(false);
                      setEditingGoal(null);
                    }
                  : handleCreateGoal}
                onCancel={() => {
                  setShowGoalForm(false);
                  setEditingGoal(null);
                }}
              />
            )}

            {selectedGoal && !showGoalForm && (
              <CurriculumViewer
                goal={selectedGoal}
                onGenerateCurriculum={handleGenerateCurriculum}
                isGenerating={generatingCurriculum === selectedGoal.id}
              />
            )}

            {!selectedGoal && !showGoalForm && (
              <div className="text-center py-16">
                <svg className="mx-auto h-16 w-16 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
                <h2 className="mt-4 text-2xl font-semibold text-foreground">Welcome to Personal AI Tutor</h2>
                <p className="mt-2 text-muted-foreground max-w-md mx-auto">
                  Create a learning goal and let AI generate a personalized curriculum with prerequisites, resources, exercises, and milestones.
                </p>
                <button
                  onClick={() => setShowGoalForm(true)}
                  className="mt-6 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
                >
                  Create Your First Goal
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}