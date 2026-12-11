const EMAIL_SUBJECT = "Welcome to Ziza's First Coding Round!";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 200;

function sanitizeName(name) {
  return String(name || "")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function renderPersonalizedEmail(name) {
  const cleanName = sanitizeName(name) || "Participant";
  return (
    `Dear ${cleanName},\n\n` +
    "Welcome to Ziza's First Coding Round!\n\n" +
    "We are excited to have you participate. Best of luck!\n\n" +
    "Regards,\n" +
    "Team Ziza"
  );
}

function parseCsvLines(text) {
  const rows = [];
  let currentRow = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export async function checkHealthDemo() {
  return {
    status: "ok",
    demo_mode: true,
    smtp_configured: false,
    sender_email: null,
  };
}

export async function parseCsvFileDemo(file) {
  if (!file || !file.name.toLowerCase().endsWith(".csv")) {
    throw new Error("Only .csv files are supported.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("CSV file size must be under 5 MB.");
  }

  const rawText = await file.text();
  const cleanText = rawText.replace(/^\uFEFF/, "");
  const rows = parseCsvLines(cleanText);

  if (!rows.length) {
    throw new Error("The uploaded CSV file is empty or missing a header row.");
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const nameIdx = headers.indexOf("name");
  const emailIdx = headers.indexOf("email id");

  if (nameIdx === -1 || emailIdx === -1) {
    throw new Error("CSV must contain 'Name' and 'Email ID' columns.");
  }

  const recipients = [];
  const seenEmails = new Set();
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const name = sanitizeName(row[nameIdx] || "");
    const email = String(row[emailIdx] || "").trim();
    const normalizedEmail = email.toLowerCase();

    if (!name && !email) continue;

    let isValid = true;
    let isDuplicate = false;
    let errorReason = null;

    if (!name) {
      isValid = false;
      errorReason = "Name is required.";
    } else if (!EMAIL_REGEX.test(email)) {
      isValid = false;
      errorReason = "Invalid email address.";
    } else if (seenEmails.has(normalizedEmail)) {
      isValid = false;
      isDuplicate = true;
      errorReason = "Duplicate email address.";
    }

    if (isDuplicate) {
      duplicateCount += 1;
    } else if (isValid) {
      seenEmails.add(normalizedEmail);
      validCount += 1;
    } else {
      invalidCount += 1;
    }

    recipients.push({
      row_number: i + 1,
      name,
      email,
      is_valid: isValid,
      is_duplicate: isDuplicate,
      status: isDuplicate ? "duplicate" : isValid ? "valid" : "invalid",
      error: errorReason,
      preview_subject: EMAIL_SUBJECT,
      preview_body: name ? renderPersonalizedEmail(name) : "",
    });
  }

  if (!recipients.length) {
    throw new Error("No recipient rows found in the CSV file.");
  }

  if (recipients.length > MAX_RECIPIENTS) {
    throw new Error(
      `CSV exceeds the maximum limit of ${MAX_RECIPIENTS} recipients per campaign.`
    );
  }

  return {
    recipients,
    summary: {
      total: recipients.length,
      valid: validCount,
      invalid: invalidCount,
      duplicates: duplicateCount,
    },
  };
}

export async function sendCampaignEmailsDemo(recipients) {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const seenEmails = new Set();
  const results = [];
  let sentCount = 0;

  for (const item of recipients) {
    const name = sanitizeName(item.name || "");
    const email = String(item.email || "").trim();
    const normalizedEmail = email.toLowerCase();

    if (!name || !EMAIL_REGEX.test(email)) {
      results.push({
        name,
        email,
        status: "failed",
        error: "Invalid name or email address.",
      });
      continue;
    }

    if (seenEmails.has(normalizedEmail)) {
      results.push({
        name,
        email,
        status: "skipped",
        error: "Duplicate email address.",
      });
      continue;
    }

    seenEmails.add(normalizedEmail);
    sentCount += 1;
    results.push({
      name,
      email,
      status: "sent",
      error: null,
    });
  }

  return {
    total_attempted: sentCount,
    sent_count: sentCount,
    failed_count: 0,
    is_demo: true,
    results,
  };
}
