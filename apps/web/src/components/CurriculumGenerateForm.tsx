"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Goal } from "@/lib/types";
import { GenerateCurriculumRequest } from "@/lib/types";
import { cn } from "@/lib/utils";
import { X, Brain, Clock, DollarSign, Palette } from "lucide-react";

const generateSchema = z.object({
  user_background: z.string().max(3000).optional(),
  learning_style: z.enum(["visual", "hands_on", "reading", "mixed"]).default("mixed"),
  hours_per_week: z.number().min(1).max(40).default(10),
  budget: z.enum(["free", "low", "medium", "unlimited"]).default("free"),
  preferences: z.record(z.unknown()).default({}),
});

type GenerateFormData = z.infer<typeof generateSchema>;

interface CurriculumGenerateFormProps {
  goal: Goal;
  onSubmit: (data: GenerateCurriculumRequest) => void;
  onCancel: () => void;
}

const LEARNING_STYLES = [
  { value: "mixed", label: "Mixed (Recommended)", icon: Brain, desc: "Balanced approach" },
  { value: "visual", label: "Visual", icon: Palette, desc: "Diagrams, videos, charts" },
  { value: "hands_on", label: "Hands-on", icon: Clock, desc: "Projects, coding, practice" },
  { value: "reading", label: "Reading", icon: Brain, desc: "Books, articles, docs" },
] as const;

const BUDGET_OPTIONS = [
  { value: "free", label: "Free only", desc: "No cost resources" },
  { value: "low", label: "Low (<$50)", desc: "Budget-friendly" },
  { value: "medium", label: "Medium ($50-200)", desc: "Quality courses/books" },
  { value: "unlimited", label: "No limit", desc: "Best available resources" },
] as const;

export function CurriculumGenerateForm({ goal, onSubmit, onCancel }: CurriculumGenerateFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<GenerateFormData>({
    resolver: zodResolver(generateSchema),
    defaultValues: {
      learning_style: "mixed",
      hours_per_week: 10,
      budget: "free",
      preferences: {},
    },
  });

  const handleSubmit = async (data: GenerateFormData) => {
    setIsSubmitting(true);
    try {
      onSubmit({
        goal_id: goal.id,
        ...data,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-2xl bg-card rounded-xl border border-border shadow-xl max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="p-6 border-b border-border flex items-center justify-between sticky top-0 bg-card/95 backdrop-blur z-10">
          <h2 className="text-2xl font-bold text-foreground">Generate Curriculum for "{goal.title}"</h2>
          <button onClick={onCancel} className="p-2 hover:bg-accent rounded-lg transition-colors" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="p-6 space-y-6">
          {/* Background */}
          <div>
            <label htmlFor="background" className="block text-sm font-medium text-foreground mb-2">
              Your Background (Optional)
            </label>
            <textarea
              {...form.register("user_background")}
              id="background"
              rows={3}
              placeholder="e.g., I know Python and basic HTML/CSS, but never used React. I learn best by building projects."
              className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent resize-none"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              The more context you provide, the more personalized your curriculum will be.
            </p>
          </div>

          {/* Learning Style */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2 flex items-center gap-2">
              <Palette className="h-4 w-4" />
              Learning Style
            </label>
            <div className="grid grid-cols-2 gap-3">
              {LEARNING_STYLES.map((style) => (
                <button
                  type="button"
                  onClick={() => form.setValue("learning_style", style.value)}
                  className={cn(
                    "p-4 border-2 rounded-lg transition-all text-left",
                    form.watch("learning_style") === style.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <style.icon className="h-5 w-5 text-primary" />
                    <span className="font-medium">{style.label}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{style.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Hours per Week */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2 flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Hours per Week: <span className="font-normal text-muted-foreground">{form.watch("hours_per_week")} hrs</span>
            </label>
            <input
              type="range"
              min="1"
              max="40"
              {...form.register("hours_per_week", { valueAsNumber: true })}
              className="w-full h-2 bg-muted rounded-lg appearance-none accent-primary"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>1 hr</span>
              <span>40 hrs</span>
            </div>
          </div>

          {/* Budget */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2 flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Budget for Resources
            </label>
            <div className="grid grid-cols-2 gap-3">
              {BUDGET_OPTIONS.map((budget) => (
                <button
                  type="button"
                  onClick={() => form.setValue("budget", budget.value as "free" | "low" | "medium" | "unlimited")}
                  className={cn(
                    "p-4 border-2 rounded-lg transition-all text-left",
                    form.watch("budget") === budget.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <span className="font-medium">{budget.label}</span>
                  <p className="text-xs text-muted-foreground">{budget.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 px-4 py-3 border border-border text-foreground rounded-lg font-medium hover:bg-accent transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isSubmitting ? "Generating..." : "Generate Curriculum"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}