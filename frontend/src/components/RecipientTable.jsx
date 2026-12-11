import { useMemo, useState } from "react";

const VALIDATION_BADGES = {
  valid:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  duplicate:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
  invalid:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
};

const DELIVERY_BADGES = {
  sent: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
  failed:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
  skipped:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  pending:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
};

function getDeliveryInfo(recipient, deliveryMap, hasResult, isDemoMode) {
  if (!hasResult) {
    return {
      key: recipient.status === "valid" ? "pending" : "skipped",
      label: recipient.status === "valid" ? "Ready" : "Excluded",
      error: null,
    };
  }

  if (recipient.status !== "valid") {
    return { key: "skipped", label: "Skipped", error: recipient.error };
  }

  const record = deliveryMap[recipient.email.toLowerCase()];
  if (!record) {
    return { key: "pending", label: "Pending", error: null };
  }
  if (record.status === "sent") {
    return {
      key: "sent",
      label: isDemoMode ? "Simulated" : "SMTP Accepted",
      error: null,
    };
  }
  if (record.status === "failed") {
    return { key: "failed", label: "Failed", error: record.error };
  }
  return { key: "skipped", label: "Skipped", error: record.error };
}

export default function RecipientTable({
  recipients,
  selectedIndex,
  onSelectRecipient,
  deliveryMap,
  hasResult,
  isDemoMode = false,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const indexedRecipients = useMemo(
    () => recipients.map((r, index) => ({ ...r, originalIndex: index })),
    [recipients]
  );

  const filteredRecipients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return indexedRecipients.filter((recipient) => {
      const matchesSearch =
        !query ||
        recipient.name.toLowerCase().includes(query) ||
        recipient.email.toLowerCase().includes(query);

      if (!matchesSearch) return false;
      if (statusFilter === "all") return true;
      if (statusFilter === "sent" || statusFilter === "failed") {
        const delivery = getDeliveryInfo(recipient, deliveryMap, hasResult, isDemoMode);
        return delivery.key === statusFilter;
      }
      return recipient.status === statusFilter;
    });
  }, [indexedRecipients, searchQuery, statusFilter, deliveryMap, hasResult, isDemoMode]);

  if (!recipients.length) {
    return (
      <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
              d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          No Recipients Loaded
        </h3>
        <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
          Upload a CSV file above to inspect recipient names, email validation,
          and duplicate checks.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recipients ({filteredRecipients.length} of {recipients.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a recipient to preview their personalized email.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <svg
                className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or email..."
                aria-label="Search recipients"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-indigo-400 sm:w-48"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter recipients by status"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="valid">Valid</option>
              <option value="duplicate">Duplicate</option>
              <option value="invalid">Invalid</option>
              {hasResult && (
                <option value="sent">
                  {isDemoMode ? "Simulated" : "SMTP Accepted"}
                </option>
              )}
              {hasResult && <option value="failed">Failed</option>}
            </select>
          </div>
        </div>
      </div>

      {filteredRecipients.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No recipients match your current search or filter.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden max-h-[420px] overflow-y-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/90 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Email ID</th>
                  <th className="px-4 py-2.5 font-medium">Validation</th>
                  <th className="px-4 py-2.5 font-medium">Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecipients.map((recipient) => {
                  const isSelected = recipient.originalIndex === selectedIndex;
                  const delivery = getDeliveryInfo(
                    recipient,
                    deliveryMap,
                    hasResult,
                    isDemoMode
                  );
                  const validationLabel =
                    recipient.status.charAt(0).toUpperCase() +
                    recipient.status.slice(1);

                  return (
                    <tr
                      key={`${recipient.row_number}-${recipient.email}`}
                      tabIndex={0}
                      onClick={() => onSelectRecipient(recipient.originalIndex)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectRecipient(recipient.originalIndex);
                        }
                      }}
                      className={`cursor-pointer transition-colors focus:outline-none ${
                        isSelected
                          ? "bg-indigo-50/80 dark:bg-indigo-950/40"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {recipient.row_number}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {recipient.name || (
                          <span className="italic text-slate-400">Missing</span>
                        )}
                      </td>
                      <td className="px-4 py-3 break-all text-slate-600 dark:text-slate-300">
                        {recipient.email || (
                          <span className="italic text-slate-400">Missing</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          title={recipient.error || ""}
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            VALIDATION_BADGES[recipient.status] ||
                            VALIDATION_BADGES.invalid
                          }`}
                        >
                          {validationLabel}
                        </span>
                        {recipient.error && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {recipient.error}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          title={delivery.error || ""}
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            DELIVERY_BADGES[delivery.key]
                          }`}
                        >
                          {delivery.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout (< 768px) */}
          <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800 md:hidden">
            {filteredRecipients.map((recipient) => {
              const isSelected = recipient.originalIndex === selectedIndex;
              const delivery = getDeliveryInfo(
                recipient,
                deliveryMap,
                hasResult,
                isDemoMode
              );
              const validationLabel =
                recipient.status.charAt(0).toUpperCase() +
                recipient.status.slice(1);

              return (
                <button
                  key={`${recipient.row_number}-${recipient.email}`}
                  type="button"
                  onClick={() => onSelectRecipient(recipient.originalIndex)}
                  className={`w-full p-4 text-left transition-colors ${
                    isSelected
                      ? "bg-indigo-50/80 dark:bg-indigo-950/40"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {recipient.name || (
                          <span className="italic text-slate-400">Missing Name</span>
                        )}
                      </p>
                      <p className="mt-0.5 break-all text-xs text-slate-600 dark:text-slate-300">
                        {recipient.email || (
                          <span className="italic text-slate-400">Missing Email</span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      #{recipient.row_number}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        VALIDATION_BADGES[recipient.status] ||
                        VALIDATION_BADGES.invalid
                      }`}
                    >
                      {validationLabel}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        DELIVERY_BADGES[delivery.key]
                      }`}
                    >
                      {delivery.label}
                    </span>
                  </div>

                  {recipient.error && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {recipient.error}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
