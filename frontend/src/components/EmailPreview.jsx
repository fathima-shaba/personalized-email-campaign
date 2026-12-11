export default function EmailPreview({ recipient }) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Personalized Email Preview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact message rendered for the selected recipient
          </p>
        </div>
        {recipient && (
          <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            Row #{recipient.row_number}
          </span>
        )}
      </div>

      {!recipient ? (
        <div className="flex flex-1 min-h-[220px] flex-col items-center justify-center p-8 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Upload a CSV and select a recipient to preview their personalized email.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-4 p-4 text-sm">
          <dl className="space-y-2 rounded-lg border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap gap-1.5">
              <dt className="font-semibold text-slate-700 dark:text-slate-300">
                Recipient:
              </dt>
              <dd className="text-slate-600 dark:text-slate-200">
                {recipient.name || "—"}
              </dd>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <dt className="font-semibold text-slate-700 dark:text-slate-300">
                To:
              </dt>
              <dd className="break-all text-slate-600 dark:text-slate-200">
                {recipient.email || "—"}
              </dd>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <dt className="font-semibold text-slate-700 dark:text-slate-300">
                Subject:
              </dt>
              <dd className="text-slate-800 dark:text-slate-100">
                {recipient.preview_subject}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-100">
              {recipient.preview_body || "No preview available (missing name)."}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
