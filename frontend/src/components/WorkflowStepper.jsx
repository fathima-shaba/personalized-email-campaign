const STEPS = [
  { id: 1, label: "Upload CSV" },
  { id: 2, label: "Validate & Preview" },
  { id: 3, label: "Send Campaign" },
  { id: 4, label: "Results" },
];

export default function WorkflowStepper({ currentStep }) {
  return (
    <nav
      aria-label="Campaign workflow"
      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-4"
    >
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STEPS.map((step) => {
          const isCompleted = step.id < currentStep;
          const isCurrent = step.id === currentStep;

          return (
            <li
              key={step.id}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                isCurrent
                  ? "border-indigo-200 bg-indigo-50/80 text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : isCompleted
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-slate-100 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  isCurrent
                    ? "bg-indigo-600 text-white"
                    : isCompleted
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {isCompleted ? (
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  step.id
                )}
              </span>
              <span className="truncate">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
