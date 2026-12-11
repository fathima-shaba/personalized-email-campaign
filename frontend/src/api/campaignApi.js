import {
  checkHealthDemo,
  parseCsvFileDemo,
  sendCampaignEmailsDemo,
} from "./demoService";

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";
export const HAS_API_URL = Boolean(import.meta.env.VITE_API_BASE_URL);

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

const TOKEN_KEY = "ziza-reviewer-token";

export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function safeFetch(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(
      "Cannot connect to the Ziza Mail backend API. Please check your connection and retry."
    );
  }
}

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "An unexpected server error occurred.");
  }
  return data;
}

export async function loginReviewer(accessCode) {
  const response = await safeFetch(`${API_BASE_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ access_code: accessCode }),
  });
  const data = await handleResponse(response);
  if (data.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function verifyReviewerToken() {
  const token = getAuthToken();
  if (!token) return { authenticated: false };
  const response = await safeFetch(`${API_BASE_URL}/auth/verify/`, {
    headers: { ...getAuthHeaders() },
  });
  if (!response.ok) {
    clearAuthToken();
    return { authenticated: false };
  }
  return response.json();
}

export async function checkHealth() {
  if (IS_DEMO_MODE && !HAS_API_URL) return checkHealthDemo();
  const response = await safeFetch(`${API_BASE_URL}/health/`, {
    headers: { ...getAuthHeaders() },
  });
  return handleResponse(response);
}

export async function parseCsvFile(file, useDemo = false) {
  if (useDemo) return parseCsvFileDemo(file);
  const formData = new FormData();
  formData.append("file", file);

  const response = await safeFetch(`${API_BASE_URL}/parse-csv/`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(response);
}

export async function sendCampaignEmails(recipients, useDemo = false) {
  if (useDemo) return sendCampaignEmailsDemo(recipients);
  const response = await safeFetch(`${API_BASE_URL}/send-emails/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ recipients }),
  });
  return handleResponse(response);
}
