import { useEffect, useRef, useState } from "react";

export default function ReviewerLoginModal({
  isOpen,
  onSuccess,
  onCancel,
  onSubmitCode,
}) {
  const [accessCode, setAccessCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setAccessCode("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!accessCode.trim() || isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmitCode(accessCode.trim());
      onSuccess();
    } catch (err) {
      setError(err.message || "Invalid access code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reviewer-login-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <h3
          id="reviewer-login-title"
          className="text-base font-semibold text-slate-900 dark:text-white"
        >
          Reviewer Access — Unlock Live SMTP
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter the reviewer access code to enable real Gmail SMTP email sending.
          Unauthenticated visitors continue using Demo Mode.
        </p>

        <div className="mt-4">
          <label
            htmlFor="reviewer-access-code"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Access Code
          </label>
          <input
            ref={inputRef}
            id="reviewer-access-code"
            type="password"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Enter reviewer access code..."
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !accessCode.trim()}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting ? "Verifying..." : "Unlock Live Mode"}
          </button>
        </div>
      </form>
    </div>
  );
}
