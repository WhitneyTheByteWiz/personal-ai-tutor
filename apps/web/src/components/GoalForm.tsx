"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Calendar, Target } from "lucide-react";
import { cn } from "@/lib/utils";

const goalSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().max(2000).optional(),
  target_date: z.string().optional(),
});

type GoalFormData = z.infer<typeof goalSchema>;

interface GoalFormProps {
  initialData?: {
    id: string;
    title: string;
    description?: string;
    target_date?: string;
  } | null;
  onSubmit: (data: GoalFormData) => void;
  onCancel: () => void;
}

export function GoalForm({ initialData, onSubmit, onCancel }: GoalFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<GoalFormData>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      title: initialData?.title || "",
      description: initialData?.description || "",
      target_date: initialData?.target_date ? new Date(initialData.target_date).toISOString().split("T")[0] : "",
    },
  });

  const handleSubmit = async (data: GoalFormData) => {
    setIsSubmitting(true);
    try {
      const submitData = {
        ...data,
        target_date: data.target_date ? new Date(data.target_date).toISOString() : undefined,
      };
      onSubmit(submitData);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-md bg-card rounded-xl border border-border shadow-xl p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-foreground">
            {initialData ? "Edit Goal" : "Create New Goal"}
          </h2>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-accent rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-foreground mb-1">
              Goal Title <span className="text-destructive">*</span>
            </label>
            <input
              {...form.register("title")}
              id="title"
              type="text"
              placeholder="e.g., Learn React in 30 days"
              className={cn(
                "w-full px-4 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent",
                form.formState.errors.title && "border-destructive"
              )}
              aria-invalid={!!form.formState.errors.title}
            />
            {form.formState.errors.title && (
              <p className="mt-1 text-sm text-destructive" role="alert">
                {form.formState.errors.title.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-foreground mb-1">
              Description
            </label>
            <textarea
              {...form.register("description")}
              id="description"
              rows={3}
              placeholder="What do you want to achieve? Any specific focus areas?"
              className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent resize-none"
            />
          </div>

          <div>
            <label htmlFor="target_date" className="block text-sm font-medium text-foreground mb-1 flex items-center gap-2">
              <Target className="h-4 w-4" />
              Target Date (Optional)
            </label>
            <input
              {...form.register("target_date")}
              id="target_date"
              type="date"
              className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 px-4 py-2 border border-border text-foreground rounded-lg font-medium hover:bg-accent transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Saving..." : initialData ? "Update Goal" : "Create Goal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}