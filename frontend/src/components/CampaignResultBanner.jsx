function escapeCsvCell(value) {
  let str = String(value ?? "");
  // Prevent spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function CampaignResultBanner({
  result,
  recipients = [],
  deliveryMap = {},
  isDemoMode = false,
  onReset,
}) {
  if (!result) return null;

  const items = result.results || [];
  const sentLabel = isDemoMode ? "Simulated" : "SMTP Accepted";

  const handleDownloadResults = () => {
    const header = ["Row", "Name", "Email ID", "Validation", "Delivery Status", "Details"];
    const rows =
      recipients.length > 0
        ? recipients.map((recipient) => {
            const delivery =
              recipient.status === "valid"
                ? deliveryMap[recipient.email.toLowerCase()]
                : null;
            const deliveryStatus =
              recipient.status === "valid"
                ? delivery?.status === "sent"
                  ? sentLabel
                  : delivery?.status === "failed"
                  ? "Failed"
                  : "Pending"
                : recipient.status === "duplicate"
                ? "Skipped (Duplicate)"
                : "Skipped (Invalid)";
            const details = delivery?.error || recipient.error || "";

            return [
              escapeCsvCell(recipient.row_number),
              escapeCsvCell(recipient.name),
              escapeCsvCell(recipient.email),
              escapeCsvCell(recipient.status),
              escapeCsvCell(deliveryStatus),
              escapeCsvCell(details),
            ];
          })
        : items.map((item, idx) => [
            escapeCsvCell(idx + 1),
            escapeCsvCell(item.name),
            escapeCsvCell(item.email),
            escapeCsvCell("valid"),
            escapeCsvCell(item.status === "sent" ? sentLabel : item.status),
            escapeCsvCell(item.error || ""),
          ]);

    const csvText = [header.join(","), ...rows.map((r) => r.join(","))].join(
      "\n"
    );
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campaign_results.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Campaign results"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Campaign Delivery Results
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isDemoMode ? (
              <>
                Demo Mode — Simulated results for {result.total_attempted} valid{" "}
                {result.total_attempted === 1 ? "recipient" : "recipients"}. No real
                emails were sent.
              </>
            ) : (
              <>
                Processed {result.total_attempted} valid{" "}
                {result.total_attempted === 1 ? "recipient" : "recipients"}.
                &ldquo;SMTP Accepted&rdquo; means Gmail SMTP accepted the message for
                delivery (not confirmed inbox placement).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
            {sentLabel}: {result.sent_count}
          </span>
          <span className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300">
            Failed: {result.failed_count}
          </span>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mt-4 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {items.map((item, index) => (
            <div
              key={`${item.email}-${index}`}
              className="flex flex-col justify-between gap-2 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {item.name || "Unknown"}
                </span>{" "}
                <span className="break-all text-slate-500 dark:text-slate-400">
                  ({item.email})
                </span>
                {item.error && (
                  <p className="mt-0.5 text-rose-600 dark:text-rose-400">
                    {item.error}
                  </p>
                )}
              </div>

              <span
                className={`inline-flex w-fit shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  item.status === "sent"
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : item.status === "failed"
                    ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {item.status === "sent"
                  ? sentLabel
                  : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handleDownloadResults}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Download Results CSV
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          Start New Campaign
        </button>
      </div>
    </section>
  );
}
