import { useState } from "react";

export default function ReviewerWelcomeGate({
  onSubmitCode,
  onSuccess,
  onExploreDemo,
}) {
  const [accessCode, setAccessCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!accessCode.trim() || isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmitCode(accessCode.trim());
      onSuccess();
    } catch (err) {
      setError(err.message || "Invalid reviewer access code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Reviewer authentication"
      className="mx-auto my-6 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:my-10 sm:p-8"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
          <svg
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.9}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Welcome to Ziza Mail
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Personalized Email Campaign — Live Gmail SMTP &amp; Demo Portal
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        Enter your{" "}
        <span className="font-medium text-slate-900 dark:text-white">
          Reviewer Access Code
        </span>{" "}
        to unlock{" "}
        <span className="font-medium text-emerald-700 dark:text-emerald-400">
          Live Gmail SMTP Mode
        </span>{" "}
        for real email delivery, or explore the interactive demo without signing in.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="welcome-access-code"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Reviewer Access Code
          </label>
          <input
            id="welcome-access-code"
            type="password"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Enter reviewer access code..."
            autoComplete="current-password"
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
          <button
            type="submit"
            disabled={isSubmitting || !accessCode.trim()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Verifying...
              </>
            ) : (
              "Access Application"
            )}
          </button>

          <button
            type="button"
            onClick={onExploreDemo}
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Explore Demo
          </button>
        </div>
      </form>
    </section>
  );
}
