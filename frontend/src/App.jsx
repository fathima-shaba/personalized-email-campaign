import { useEffect, useMemo, useState } from "react";
import {
  HAS_API_URL,
  IS_DEMO_MODE,
  checkHealth,
  clearAuthToken,
  loginReviewer,
  parseCsvFile,
  sendCampaignEmails,
  verifyReviewerToken,
} from "./api/campaignApi";
import CampaignResultBanner from "./components/CampaignResultBanner";
import ConfirmSendModal from "./components/ConfirmSendModal";
import CsvUpload from "./components/CsvUpload";
import EmailPreview from "./components/EmailPreview";
import Header from "./components/Header";
import RecipientTable from "./components/RecipientTable";
import ReviewerLoginModal from "./components/ReviewerLoginModal";
import ReviewerWelcomeGate from "./components/ReviewerWelcomeGate";
import SummaryCards from "./components/SummaryCards";
import WorkflowStepper from "./components/WorkflowStepper";

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem("ziza-theme") === "dark";
    } catch {
      return false;
    }
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [isParsing, setIsParsing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isReviewerAuthenticated, setIsReviewerAuthenticated] = useState(false);
  const [demoExplored, setDemoExplored] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [campaignResult, setCampaignResult] = useState(null);
  const [smtpStatus, setSmtpStatus] = useState(undefined);

  const reviewerAuthRequired = Boolean(smtpStatus?.reviewer_auth_required);
  const showWelcomeGate =
    reviewerAuthRequired && !isReviewerAuthenticated && !demoExplored;
  const effectiveDemoMode =
    (IS_DEMO_MODE && !HAS_API_URL) ||
    (reviewerAuthRequired && !isReviewerAuthenticated && demoExplored);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("ziza-theme", darkMode ? "dark" : "light");
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [darkMode]);

  const refreshHealth = () => {
    checkHealth()
      .then(setSmtpStatus)
      .catch(() => setSmtpStatus(null));
  };

  useEffect(() => {
    verifyReviewerToken()
      .then((res) => setIsReviewerAuthenticated(Boolean(res.authenticated)))
      .catch(() => setIsReviewerAuthenticated(false))
      .finally(refreshHealth);
  }, []);

  const validRecipients = useMemo(
    () => recipients.filter((r) => r.is_valid && !r.is_duplicate),
    [recipients]
  );

  const deliveryMap = useMemo(() => {
    if (!campaignResult?.results) return {};
    const map = {};
    for (const item of campaignResult.results) {
      if (item.email) {
        map[item.email.toLowerCase()] = item;
      }
    }
    return map;
  }, [campaignResult]);

  const currentStep = useMemo(() => {
    if (campaignResult) return 4;
    if (isSending || isConfirmOpen) return 3;
    if (recipients.length > 0) return 2;
    return 1;
  }, [campaignResult, isSending, isConfirmOpen, recipients.length]);

  const handleReset = () => {
    setSelectedFile(null);
    setRecipients([]);
    setSummary(null);
    setSelectedIndex(0);
    setErrorMessage("");
    setCampaignResult(null);
    setIsConfirmOpen(false);
  };

  const handleAuthenticatedSuccess = () => {
    handleReset();
    setDemoExplored(false);
    setIsReviewerAuthenticated(true);
    setIsLoginOpen(false);
    refreshHealth();
  };

  const handleLogout = () => {
    clearAuthToken();
    handleReset();
    setIsReviewerAuthenticated(false);
    setDemoExplored(false);
    refreshHealth();
  };

  const handleFileSelected = async (file) => {
    setErrorMessage("");
    setCampaignResult(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setRecipients([]);
      setSummary(null);
      setErrorMessage("Invalid file format. Please select a .csv file.");
      return;
    }

    setSelectedFile(file);
    setIsParsing(true);

    try {
      const data = await parseCsvFile(file, effectiveDemoMode);
      const parsedRecipients = data.recipients || [];
      setRecipients(parsedRecipients);
      setSummary(data.summary || null);
      const firstValidIndex = parsedRecipients.findIndex((r) => r.is_valid);
      setSelectedIndex(firstValidIndex >= 0 ? firstValidIndex : 0);
    } catch (err) {
      setRecipients([]);
      setSummary(null);
      setErrorMessage(err.message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!validRecipients.length || isSending) return;
    setErrorMessage("");
    setCampaignResult(null);
    setIsSending(true);

    try {
      const payload = validRecipients.map((r) => ({
        name: r.name,
        email: r.email,
      }));
      const result = await sendCampaignEmails(payload, effectiveDemoMode);
      setCampaignResult(result);
      setIsConfirmOpen(false);
    } catch (err) {
      setErrorMessage(err.message);
      setIsConfirmOpen(false);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 transition-colors dark:bg-slate-950">
      <Header
        smtpStatus={smtpStatus}
        isDemoMode={effectiveDemoMode}
        reviewerAuthRequired={reviewerAuthRequired}
        isReviewerAuthenticated={isReviewerAuthenticated}
        onOpenReviewerLogin={() => setIsLoginOpen(true)}
        onLogoutReviewer={handleLogout}
        onRetryHealth={() => {
          setSmtpStatus(undefined);
          refreshHealth();
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {smtpStatus === undefined ? (
          <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <span className="mr-2.5 h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            Connecting to Ziza Mail...
          </div>
        ) : showWelcomeGate ? (
          <ReviewerWelcomeGate
            onSubmitCode={loginReviewer}
            onSuccess={handleAuthenticatedSuccess}
            onExploreDemo={() => {
              handleReset();
              setDemoExplored(true);
            }}
          />
        ) : (
          <>
            <WorkflowStepper currentStep={currentStep} />

            {smtpStatus === null && !effectiveDemoMode && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200 sm:flex-row sm:items-center"
              >
                <span>
                  Unable to reach the Ziza Mail backend API. Please verify the server is running or retry your connection.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSmtpStatus(undefined);
                    refreshHealth();
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-800 dark:text-amber-200 dark:hover:bg-slate-700"
                >
                  Retry Connection
                </button>
              </div>
            )}

            <SummaryCards summary={summary} />

            <CsvUpload
              onFileSelected={handleFileSelected}
              onRemoveFile={handleReset}
              isLoading={isParsing}
              selectedFile={selectedFile}
              disabled={isSending}
            />

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage("")}
                  aria-label="Dismiss error"
                  className="shrink-0 text-xs font-medium underline hover:no-underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <CampaignResultBanner
              result={campaignResult}
              recipients={recipients}
              deliveryMap={deliveryMap}
              isDemoMode={effectiveDemoMode}
              onReset={handleReset}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <RecipientTable
                  recipients={recipients}
                  selectedIndex={selectedIndex}
                  onSelectRecipient={setSelectedIndex}
                  deliveryMap={deliveryMap}
                  hasResult={Boolean(campaignResult)}
                  isDemoMode={effectiveDemoMode}
                />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <EmailPreview recipient={recipients[selectedIndex]} />
              </div>
            </div>

            {recipients.length > 0 && (
              <section
                aria-label="Send campaign action"
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  {validRecipients.length > 0 ? (
                    <>
                      Ready to {effectiveDemoMode ? "simulate sending" : "send"}{" "}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {validRecipients.length}
                      </span>{" "}
                      individual personalized{" "}
                      {validRecipients.length === 1 ? "email" : "emails"}.
                    </>
                  ) : (
                    <span className="text-rose-600 dark:text-rose-400">
                      No valid recipients available to send. Please fix or replace your CSV.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsConfirmOpen(true)}
                  disabled={isSending || isParsing || validRecipients.length === 0}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {isSending ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      {effectiveDemoMode ? "Simulating..." : "Sending Individual Emails..."}
                    </>
                  ) : (
                    `${effectiveDemoMode ? "Simulate Campaign" : "Send Campaign"} (${validRecipients.length})`
                  )}
                </button>
              </section>
            )}
          </>
        )}
      </main>

      <ConfirmSendModal
        isOpen={isConfirmOpen}
        recipientCount={validRecipients.length}
        senderEmail={smtpStatus?.sender_email}
        isDemoMode={effectiveDemoMode}
        isSending={isSending}
        onConfirm={handleConfirmSend}
        onCancel={() => setIsConfirmOpen(false)}
      />

      <ReviewerLoginModal
        isOpen={isLoginOpen}
        onSubmitCode={loginReviewer}
        onSuccess={handleAuthenticatedSuccess}
        onCancel={() => setIsLoginOpen(false)}
      />
    </div>
  );
}
