"use client";

import { useRouter } from "next/navigation";
import { PenLine, Sparkles, Upload } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { Card, PageHeader } from "@/components/ui";

const creationOptions = [
  {
    id: "ai",
    title: "Create with AI",
    description: "Describe goals — get a draft plan",
    path: "/app/create/ai",
    icon: Sparkles,
    featured: true,
  },
  {
    id: "manual",
    title: "Build manually",
    description: "Add exercises, sets, and reps yourself",
    path: "/app/create/manual",
    icon: PenLine,
    featured: false,
  },
  {
    id: "import",
    title: "Import plan",
    description: "Upload notes or a photo of your routine",
    path: "/app/create/import",
    icon: Upload,
    featured: false,
  },
];

export default function CreatePlanLandingPage() {
  const router = useRouter();

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <AppHeader />
      <PageHeader
        title="Create plan"
        description="Pick how you want to build it"
        compact
      />

      <div className="space-y-2.5">
        {creationOptions.filter((option) => option.id !== "import" || process.env.NEXT_PUBLIC_PLAN_IMPORT === "true").map((option) => {
          const Icon = option.icon;
          return (
            <Card
              key={option.id}
              onClick={() => router.push(option.path)}
              className={`p-4 ${
                option.featured ? "border-primary/40 bg-primary/5" : ""
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    option.featured
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-elevated border border-border"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold font-display">{option.title}</h2>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {option.description}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
