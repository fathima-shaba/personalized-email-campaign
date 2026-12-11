import { useEffect, useRef } from "react";

export default function ConfirmSendModal({
  isOpen,
  recipientCount,
  senderEmail,
  isDemoMode = false,
  isSending,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousFocus = document.activeElement;
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSending) {
        onCancel();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }
    };
  }, [isOpen, isSending, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-send-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.9}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <h3
              id="confirm-send-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Confirm Email Campaign
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {isDemoMode ? (
                <>
                  You are about to simulate sending{" "}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {recipientCount}
                  </span>{" "}
                  individual personalized{" "}
                  {recipientCount === 1 ? "email" : "emails"} in{" "}
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    Demo Mode
                  </span>
                  . No real emails will be sent.
                </>
              ) : (
                <>
                  You are about to send{" "}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {recipientCount}
                  </span>{" "}
                  individual personalized{" "}
                  {recipientCount === 1 ? "email" : "emails"} via Gmail SMTP
                  {senderEmail ? (
                    <>
                      {" "}
                      from{" "}
                      <span className="break-all font-medium text-slate-900 dark:text-white">
                        {senderEmail}
                      </span>
                    </>
                  ) : null}
                  .
                </>
              )}
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Duplicate and invalid rows are automatically excluded. Each valid
              recipient will receive a separate email.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            disabled={isSending}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSending}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSending ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Sending...
              </>
            ) : (
              "Confirm & Send"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
