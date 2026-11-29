"use client";

export type AnalysisSection = "overview" | "progress" | "adherence";

const SECTIONS: { id: AnalysisSection; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "progress", label: "Progress" },
  { id: "adherence", label: "Adherence" },
];

interface AnalysisTabsProps {
  activeSection: AnalysisSection;
  onSectionChange: (section: AnalysisSection) => void;
}

export default function AnalysisTabs({
  activeSection,
  onSectionChange,
}: AnalysisTabsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
      {SECTIONS.map((section) => (
        <button
          key={section.id}
          onClick={() => onSectionChange(section.id)}
          className={`shrink-0 px-4 h-10 rounded-xl text-sm font-medium font-display transition-colors min-h-10 ${
            activeSection === section.id
              ? "bg-primary text-primary-foreground"
              : "bg-surface border border-border text-foreground hover:bg-muted"
          }`}
        >
          {section.label}
        </button>
      ))}
    </div>
  );
}
