export default function SummaryCards({ summary }) {
  const stats = summary || {
    total: 0,
    valid: 0,
    duplicates: 0,
    invalid: 0,
  };

  const cards = [
    {
      label: "Total Recipients",
      value: stats.total,
      cardClass:
        "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
      valueClass: "text-slate-900 dark:text-white",
      iconWrap:
        "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
        />
      ),
    },
    {
      label: "Valid Recipients",
      value: stats.valid,
      cardClass:
        "border-emerald-200/80 bg-white dark:border-emerald-900/50 dark:bg-slate-900",
      valueClass: "text-emerald-700 dark:text-emerald-400",
      iconWrap:
        "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      ),
    },
    {
      label: "Duplicate Recipients",
      value: stats.duplicates,
      cardClass:
        "border-amber-200/80 bg-white dark:border-amber-900/50 dark:bg-slate-900",
      valueClass: "text-amber-700 dark:text-amber-400",
      iconWrap:
        "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
        />
      ),
    },
    {
      label: "Invalid Recipients",
      value: stats.invalid,
      cardClass:
        "border-rose-200/80 bg-white dark:border-rose-900/50 dark:bg-slate-900",
      valueClass: "text-rose-700 dark:text-rose-400",
      iconWrap:
        "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      ),
    },
  ];

  return (
    <section
      aria-label="Campaign summary statistics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className={`flex items-center justify-between rounded-xl border p-4 shadow-xs transition-colors ${card.cardClass}`}
        >
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {card.label}
            </p>
            <p className={`mt-1 text-2xl font-bold tracking-tight ${card.valueClass}`}>
              {card.value}
            </p>
          </div>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.iconWrap}`}
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
              aria-hidden="true"
            >
              {card.icon}
            </svg>
          </div>
        </div>
      ))}
    </section>
  );
}
