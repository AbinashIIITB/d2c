// Paste this file into the Google Sheet's Apps Script project as Code.gs.
// See docs/GOOGLE_SHEETS.md for deployment and Script Properties.
const LEAD_COLUMNS = {
  id: ["ID", "Lead ID"],
  submittedAt: ["Submitted At", "Timestamp", "Date", "Created At"],
  leadType: ["Lead Type", "Form Type", "Type"],
  name: ["Student Name", "Name", "Full Name"],
  phone: ["Phone", "Phone Number", "Mobile", "Mobile Number"],
  email: ["Email", "Email Address"],
  interestedCollege: ["Interested College", "College"],
  message: ["Message"],
  status: ["Status"],
  notes: ["Counselor Notes", "Notes"],
};

function doGet() {
  return jsonResponse({ success: false, error: "Use the authenticated POST endpoint." });
}

function doPost(event) {
  let request;
  try {
    request = JSON.parse(event.postData.contents);
  } catch {
    return jsonResponse({ success: false, error: "Invalid request." });
  }

  const settings = PropertiesService.getScriptProperties();
  const secret = settings.getProperty("GOOGLE_SHEETS_WEBHOOK_SECRET");
  if (!secret || !request || request.secret !== secret) {
    return jsonResponse({ success: false, error: "Unauthorized." });
  }
  if (!["list", "create", "update", "delete"].includes(request.action)) {
    return jsonResponse({ success: false, error: "Unknown action." });
  }
  if (request.action !== "list" && (typeof request.id !== "string" || !request.id.trim())) {
    return jsonResponse({ success: false, error: "A lead ID is required." });
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const { sheet, headerRow, columns, width } = openLeadsSheet(settings);
    const rowCount = sheet.getLastRow() - headerRow;
    const rows = rowCount > 0 ? sheet.getRange(headerRow + 1, 1, rowCount, width).getDisplayValues() : [];
    const rowOffset = rows.findIndex((row) => row[columns.id - 1].trim() === request.id);

    if (request.action === "list") {
      const leads = [];
      const seenIds = new Set();
      rows.forEach((row, index) => {
        if (!row[columns.name - 1] && !row[columns.phone - 1]) return;
        const rowNumber = headerRow + 1 + index;
        const lead = {};
        Object.keys(columns).forEach((key) => { lead[key] = row[columns[key] - 1]; });
        lead.id = lead.id.trim();
        if (!lead.id || seenIds.has(lead.id)) {
          lead.id = "sheet_" + Utilities.getUuid();
          sheet.getRange(rowNumber, columns.id).setValue(lead.id);
        }
        seenIds.add(lead.id);
        lead.status = lead.status || "New";
        leads.push(lead);
      });
      return jsonResponse({ success: true, leads: leads.reverse() });
    }

    if (request.action === "create") {
      if (rowOffset < 0) {
        const row = Array(width).fill("");
        Object.keys(columns).forEach((key) => { row[columns[key] - 1] = cellText(request[key]); });
        sheet.appendRow(row);
      }
      return jsonResponse({ success: true });
    }

    if (rowOffset < 0) return jsonResponse({ success: true, found: false });

    const rowNumber = headerRow + 1 + rowOffset;
    if (request.action === "delete") {
      sheet.deleteRow(rowNumber);
    } else {
      ["status", "notes"].forEach((field) => {
        if (typeof request[field] === "string") {
          sheet.getRange(rowNumber, columns[field]).setValue(cellText(request[field]));
        }
      });
    }
    return jsonResponse({ success: true, found: true });
  } catch (error) {
    return jsonResponse({ success: false, error: error.message });
  } finally {
    if (lock.hasLock()) {
      try {
        SpreadsheetApp.flush();
      } finally {
        lock.releaseLock();
      }
    }
  }
}

function openLeadsSheet(settings) {
  const spreadsheetId = settings.getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("Set the SPREADSHEET_ID script property.");
  const tabName = settings.getProperty("LEADS_SHEET_NAME") || "Leads";
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(tabName);
  if (!sheet) throw new Error("The configured leads tab was not found.");

  const keys = Object.keys(LEAD_COLUMNS);
  if (!sheet.getLastRow()) sheet.appendRow(keys.map((key) => LEAD_COLUMNS[key][0]));

  let width = sheet.getLastColumn();
  const headerCandidates = sheet.getRange(1, 1, Math.min(2, sheet.getLastRow()), width).getDisplayValues();
  const aliases = {};
  keys.forEach((key) => { aliases[key] = LEAD_COLUMNS[key].map(normalizeHeader); });

  const headerIndex = headerCandidates.findIndex((row) => {
    const labels = row.map(normalizeHeader);
    return aliases.name.some((name) => labels.includes(name)) && aliases.phone.some((name) => labels.includes(name));
  });
  if (headerIndex < 0) throw new Error("Expected Name and Phone headers in row 1 or 2 of the leads tab.");

  const labels = headerCandidates[headerIndex].map(normalizeHeader);
  const headerRow = headerIndex + 1;
  const columns = {};
  keys.forEach((key) => {
    const index = labels.findIndex((label) => aliases[key].includes(label));
    if (index >= 0) {
      columns[key] = index + 1;
    } else {
      if (width === sheet.getMaxColumns()) sheet.insertColumnAfter(width);
      width += 1;
      columns[key] = width;
      sheet.getRange(headerRow, width).setValue(LEAD_COLUMNS[key][0]);
    }
  });
  return { sheet, headerRow, columns, width };
}

function normalizeHeader(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function cellText(value) {
  const text = String(value ?? "");
  return /^[=+\-@'\s]/.test(text) ? "'" + text : text;
}

function jsonResponse(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
