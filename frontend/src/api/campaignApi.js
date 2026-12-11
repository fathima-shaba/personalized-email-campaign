const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "An unexpected server error occurred.");
  }
  return data;
}

export async function checkHealth() {
  const response = await fetch(`${API_BASE_URL}/health/`);
  return handleResponse(response);
}

export async function parseCsvFile(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/parse-csv/`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(response);
}

export async function sendCampaignEmails(recipients) {
  const response = await fetch(`${API_BASE_URL}/send-emails/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipients }),
  });
  return handleResponse(response);
}
