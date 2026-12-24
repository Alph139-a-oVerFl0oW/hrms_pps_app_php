import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import AIAgentsHub, { canUseAIAgents } from "./AIAgentsHub.jsx";
import MyReports from "./MyReports.jsx";
import TaxReceipts from "./TaxReceipts.jsx";
import DocumentTemplates from "./DocumentTemplates.jsx";

// ── Firebase Cloud Messaging ──────────────────────────────────
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyDE-xxKatcZMWFLbL23necbIqRFT4Gdv38",
  authDomain:        "pps-office-25396.firebaseapp.com",
  projectId:         "pps-office-25396",
  storageBucket:     "pps-office-25396.firebasestorage.app",
  messagingSenderId: "772242101806",
  appId:             "1:772242101806:web:7629f61501b6f5bc3971bf"
};
const VAPID_KEY = "BLk9AiYAKfeI4kH5BFziunhTc3ACofF7YVXDPApozIcQazQLpZcVeZThP_pAJeul5o9XUv4ffnRGCi9h0wlczUE";

// ── cPanel API Configuration ──────────────────────────────────
// NOTE: The API key is visible in client-side code. Mitigate by:
// (1) IP-allowlisting the API endpoint in cPanel, (2) rotating key regularly,
// (3) always serving over HTTPS.
// Backend address comes from .env.local when testing locally (see LOCAL-TESTING.md);
// without it, the app uses the live server exactly as before.
const API_BASE = import.meta.env.VITE_API_BASE || "https://premiers.com.bd/office-api/api.php";
const API_KEY  = import.meta.env.VITE_API_KEY  || "pps-office-2026-key";

// ── eProcure Organizations — Ministry of Energy, Power and Mineral Resources ──
// departmentId values captured from eProcure's Department Tree (ComboServlet).
// Used by the "Load New Task" bulk-import feature on Work Station.
const EPROCURE_ORGS = [
  { id: "137", name: "Ashuganj Power Station Company Ltd." },
  { id: "1210", name: "B-R Powergen Ltd." },
  { id: "76", name: "Bakhrabad Gas Distribution Company Limited" },
  { id: "109", name: "Bangladesh Energy Regulatory Commission" },
  { id: "1319", name: "Bangladesh Energy and Power Research Council" },
  { id: "236", name: "Bangladesh Gas Fields Company Limited" },
  { id: "1392", name: "Bangladesh India Friendship Power Company Pvt. Limited (BIFPCL)" },
  { id: "733", name: "Bangladesh Oil, Gas & Mineral Corporation (Petrobangla)" },
  { id: "27", name: "Bangladesh Petroleum Corporation" },
  { id: "233", name: "Bangladesh Petroleum Exploration and Production Company Limited (BAPEX)" },
  { id: "184", name: "Bangladesh Petroleum Institute" },
  { id: "18", name: "Bangladesh Power Development Board" },
  { id: "1594", name: "Bangladesh Power Equipment Manufacturing Company Ltd." },
  { id: "1445", name: "Bangladesh-China Power Company (Pvt.) Limited" },
  { id: "1569", name: "Bangladesh-India Friendship Power Company Limited (BIFPCL)" },
  { id: "202", name: "Barapukuria Coal Mining Company Limited" },
  { id: "1301", name: "Bureau of Mineral Development (BMD)" },
  { id: "1308", name: "Department of Explosives" },
  { id: "37", name: "Dhaka Electric Supply Company LTD (DESCO)" },
  { id: "19", name: "Dhaka Power Distribution Company Ltd. (DPDC)" },
  { id: "1453", name: "Eastern Lubricants Blenders Limited" },
  { id: "610", name: "Eastern Refinery PLC." },
  { id: "66", name: "Electricity Generation Bangladesh PLC" },
  { id: "1119", name: "Energy & Mineral Resources Division" },
  { id: "33", name: "Gas Transmission Company Limited (GTCL)" },
  { id: "1299", name: "Geological Survey of Bangladesh" },
  { id: "65", name: "Hydrocarbon Unit" },
  { id: "74", name: "Jalalabad Gas Transmission & Distribution System Ltd." },
  { id: "471", name: "Jamuna Oil Company Limited" },
  { id: "229", name: "Karnaphuli Gas Distribution Company Limited" },
  { id: "1342", name: "LP Gas Limited" },
  { id: "230", name: "Maddhapara Granite Mining Company Limited (MGMCL)" },
  { id: "948", name: "Meghna Petroleum Limited" },
  { id: "106", name: "North-West Power Generation Company Limited" },
  { id: "1104", name: "Northern Electricity Supply Company Ltd." },
  { id: "1304", name: "Office of the Electrical Advisor and Chief Electric Inspector" },
  { id: "458", name: "Padma Oil Company Limited" },
  { id: "110", name: "Pashchimanchal Gas Company Limited" },
  { id: "1590", name: "Petroleum Transmission Company PLC (PTC PLC)" },
  { id: "269", name: "Power Cell" },
  { id: "1111", name: "Power Division" },
  { id: "24", name: "Power Grid Bangladesh PLC" },
  { id: "1599", name: "RPCL-NORINCO INTL POWER LIMITED" },
  { id: "241", name: "Rupantarita Prakritik Gas Company Limited (RPGCL)" },
  { id: "13", name: "Rural Electrification Board (REB)" },
  { id: "71", name: "Rural Power company Ltd." },
  { id: "1274", name: "Standard Asiatic Oil Company Limited" },
  { id: "591", name: "Sundarban Gas Company Limited" },
  { id: "265", name: "Sustainable and Renewable Energy Development Authority (SREDA)" },
  { id: "67", name: "Sylhet Gas Fields Limited" },
  { id: "232", name: "The Coal Power Generation Company Bangladesh Limited (CPGCBL)" },
  { id: "128", name: "Titas Gas Transmission & Distribution PLC" },
  { id: "88", name: "West Zone Power Distribution Company Ltd (WZPDCL)" },

  // ── Ministry of Industries ──
  { id: "223", name: "Bangladesh Accreditation Board (BAB)" },
  { id: "112", name: "Bangladesh Chemical Industries Corporation (BCIC)" },
  { id: "133", name: "Bangladesh Industrial Technical Assistance Center (BITAC)" },
  { id: "331", name: "Bangladesh Institute of Management (BIM)" },
  { id: "179", name: "Bangladesh Small & Cottage Industries Corporation (BSCIC)" },
  { id: "121", name: "Bangladesh Standards and Testing Institution (BSTI)" },
  { id: "132", name: "Bangladesh Steel & Engineering Corporation (BSEC)" },
  { id: "134", name: "Bangladesh Sugar and Food Industries Corporation (BSFIC)" },
  { id: "216", name: "Department of Patents, Designs & Trademarks (DPDT)" },
  { id: "131", name: "Ministry of Industries (Org.)" },
  { id: "224", name: "National Productivity Organization (NPO)" },
  { id: "217", name: "Office of the Chief Inspector of Boilers" },
  { id: "1449", name: "Shahjalal Fertilizer Company Limited (SFCL)" },
  { id: "1063", name: "Small & Medium Enterprise Foundation (SME Foundation)" },
  { id: "1442", name: "Training Institute for Chemical Industries (TICI)" },
  { id: "1447", name: "TSP Complex Limited" },

  // ── Ministry of Textiles & Jute ──
  { id: "199", name: "Bangladesh Handloom Board (BHB)" },
  { id: "777", name: "Bangladesh Jute Mills Corporation (BJMC)" },
  { id: "352", name: "Bangladesh Sericulture Development Board" },
  { id: "253", name: "Bangladesh Sericulture Research & Training Institute" },
  { id: "189", name: "Bangladesh Textile Mills Corporation (BTMC)" },
  { id: "1045", name: "Department of Jute" },
  { id: "1538", name: "Department of Textiles" },
  { id: "191", name: "Directorate of Textiles" },
  { id: "1099", name: "Jute Diversification Promotion Centre (JDPC)" },
  { id: "108", name: "Ministry of Textiles & Jute (Org.)" },
];

const PK = { payroll:"user_id", user_profiles:"user_id", payroll_payments:"id" };
// Set to true the first time we detect the backend "tasks" table doesn't have a
// task_type column yet — lets saveTask skip straight to the fallback afterwards
// instead of failing once per save while waiting for the DB migration.
let TASK_TYPE_COLUMN_MISSING = false;
// Same idea for contract_currency and ait_percent/vat_percent columns — set once
// we detect the database doesn't have them yet, so saves fall back gracefully.
let CONTRACT_CURRENCY_COLUMN_MISSING = false;
let AIT_VAT_COLUMN_MISSING = false;
let GOODS_DELIVERED_COLUMN_MISSING = false;

// Registers (or refreshes) this device's push-notification token for the given user id.
// Called both on fresh login AND on every session restore (page reload / browser back) —
// previously this only ran inside login(), so a long-lived restored session (which is
// now the common case since sessions persist across reloads) would never get a push
// token registered or refreshed, silently breaking notifications over time.
// Returns a short status string so callers/UI can report what happened.
// registerPush() can legitimately run more than once per page load (login,
// session restore, a manual re-enable from Settings) — but messaging.onMessage()
// does NOT replace a previous listener when called again, it just adds another
// one alongside it. So a 2nd call was silently stacking a 2nd listener, and
// every incoming push then fired BOTH — showing two native popups for the same
// single notification. This flag makes sure the listener is attached exactly
// once per page load, regardless of how many times registerPush() itself runs.
let onMessageListenerAttached = false;
async function registerPush(uid) {
  try {
    if (!("Notification" in window)) return "unsupported";
    if (!navigator.serviceWorker) return "unsupported";
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission !== "granted") { console.warn("[FCM] Permission not granted"); return "denied"; }

    // NOTE: navigator.serviceWorker.getRegistration() expects a SCOPE ("/"), not the
    // script's file path — passing the file path here meant it could never actually
    // find an existing registration, so this always fell through to register() anyway.
    // register() is a safe no-op if an identical worker is already active at this scope,
    // so we just register directly instead of the broken lookup-then-fallback.
    const reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    await navigator.serviceWorker.ready;

    // Load Firebase compat once
    await new Promise((resolve, reject) => {
      if (window.firebase?.messaging) { resolve(); return; }
      const s1 = document.createElement("script");
      s1.src = "https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js";
      s1.onload = () => {
        const s2 = document.createElement("script");
        s2.src = "https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js";
        s2.onload = resolve;
        s2.onerror = reject;
        document.head.appendChild(s2);
      };
      s1.onerror = reject;
      document.head.appendChild(s1);
    });
    let fbApp;
    try { fbApp = window.firebase.app(); } catch(e) { fbApp = window.firebase.initializeApp(FIREBASE_CONFIG); }
    const messaging = window.firebase.messaging();

    // Try reusing the existing subscription/token first. Previously this always called
    // unsubscribe()+deleteToken() before getting a new one — on EVERY login and EVERY
    // session restore (i.e. basically every page load). That needlessly tore down a
    // perfectly working subscription each time and opened a brief window where the
    // stored token was invalid right as a notification might be sent — a likely cause
    // of notifications "sometimes coming, sometimes not". Now we only force a full
    // resubscribe if reusing the current one actually fails.
    let token = null;
    try {
      token = await messaging.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    } catch (e) {
      console.warn("[FCM] Reusing existing token failed, will resubscribe fresh:", e.message);
    }

    if (!token) {
      const vapidKey = VAPID_KEY;
      const padding = "=".repeat((4 - vapidKey.length % 4) % 4);
      const base64 = (vapidKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const applicationServerKey = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; i++) applicationServerKey[i] = rawData.charCodeAt(i);

      let sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      console.log("[FCM] Push subscription endpoint:", sub.endpoint.slice(0,60));
      try { await messaging.deleteToken(); } catch(e) {}
      token = await messaging.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    }
    console.log("[FCM] Token:", token?.slice(0,50), "Has colon:", token?.includes(":"), "Length:", token?.length);

    if (!token) return "error";

    // A device's push token is tied to the BROWSER, not to whoever is logged into the
    // app — so on a shared office computer, the same token can end up sitting in
    // several different people's fcm_token lists over time (whoever used that PC
    // before, never having it cleaned up). That's the actual cause of "everyone gets
    // notified": the shared device keeps getting pinged for every different person who
    // once registered on it. Fix: this token belongs to whoever is CURRENT on this
    // device — strip it from anyone else's record before saving it to this user.
    try {
      const allUsers = await db.get("users");
      for (const other of (allUsers || [])) {
        if (Number(other.id) === Number(uid) || !other.fcm_token) continue;
        let otherTokens = [];
        try { otherTokens = JSON.parse(other.fcm_token); if (!Array.isArray(otherTokens)) otherTokens = [other.fcm_token]; }
        catch { otherTokens = [other.fcm_token]; }
        if (otherTokens.includes(token)) {
          const cleaned = otherTokens.filter(tk => tk !== token);
          await fetch(`${API_BASE}?table=users&id=eq.${other.id}&apikey=${API_KEY}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fcm_token: JSON.stringify(cleaned) })
          });
          console.log(`[FCM] Removed stale shared-device token from user ${other.id} (now registering to ${uid} instead)`);
        }
      }
    } catch(e) { console.warn("[FCM] Token cleanup skipped:", e.message); }

    // Merge this device's token into the user's token list rather than overwriting it.
    // The "fcm_token" column previously held exactly one token, so registering on a 2nd
    // device/browser silently disabled push for the 1st — the most likely cause of
    // "sometimes notifications come, sometimes not" for anyone using more than one
    // device. We store up to the last 5 device tokens as a JSON array in that same column.
    let tokens = [];
    try {
      const rows = await db.get("users", `id=eq.${uid}`);
      const existing = rows?.[0]?.fcm_token || "";
      try { tokens = JSON.parse(existing); if (!Array.isArray(tokens)) tokens = existing ? [existing] : []; }
      catch { tokens = existing ? [existing] : []; }
    } catch (e) { tokens = []; }
    if (!tokens.includes(token)) tokens.push(token);
    tokens = tokens.slice(-5);

    await fetch(`${API_BASE}?table=users&id=eq.${uid}&apikey=${API_KEY}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fcm_token: JSON.stringify(tokens) })
    });
    console.log("[FCM] ✅ Token saved for user", uid, `(${tokens.length} device(s) registered)`);
    if (!onMessageListenerAttached) {
      onMessageListenerAttached = true;
      messaging.onMessage((payload) => {
        const title = payload.notification?.title || "PPS Office";
        const body  = payload.notification?.body  || "New notification";
        new Notification(title, { body, icon: "/favicon.ico" });
      });
    }
    return "granted";
  } catch(e) {
    console.error("[FCM] Error:", e.message, e);
    return "error";
  }
}

const db = {
  async get(table, filters = "") {
    // Build URL manually to avoid encoding issues
    let url = `${API_BASE}?table=${table}&apikey=${API_KEY}`;
    if (filters) {
      // Parse filters and append each one
      filters.split("&").forEach(f => {
        const idx = f.indexOf("=");
        if (idx === -1) return;
        const k = f.slice(0, idx);
        const v = f.slice(idx + 1);
        if (k && v) url += `&${k}=${encodeURIComponent(decodeURIComponent(v))}`;
      });
    }
    try {
      const res = await fetch(url);
      if (!res.ok) { console.error(`db.get HTTP error ${table}:`, res.status); return []; }
      const text = await res.text();
      if (!text || text.trim() === "") { return []; }
      const data = JSON.parse(text);
      if (!Array.isArray(data)) { console.error(`db.get error ${table}:`, data); return []; }
      return data;
    } catch(e) { console.error("db.get failed:", table, e); return []; }
  },
  async insert(table, data) {
    try {
      const res = await fetch(`${API_BASE}?table=${table}&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      const text = await res.text();
      let parsed = null;
      try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON response (e.g. a PHP/SQL error page) */ }
      if (!res.ok) {
        console.error(`db.insert HTTP error ${table}:`, res.status, text);
        return { error: true, status: res.status, message: (parsed && parsed.error) || text || `HTTP ${res.status}` };
      }
      return parsed;
    } catch(e) { console.error("db.insert failed:", e); return { error: true, message: e.message }; }
  },
  async update(table, id, data, idCol = "id") {
    const pk = PK[table] || idCol;
    try {
      const res = await fetch(`${API_BASE}?table=${table}&${pk}=eq.${encodeURIComponent(id)}&apikey=${API_KEY}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      const text = await res.text();
      let parsed = null;
      try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON response (e.g. a PHP/SQL error page) */ }
      if (!res.ok) {
        console.error(`db.update HTTP error ${table}:`, res.status, text);
        return { error: true, status: res.status, message: (parsed && parsed.error) || text || `HTTP ${res.status}` };
      }
      return parsed;
    } catch(e) { console.error("db.update failed:", e); return { error: true, message: e.message }; }
  },
  async delete(table, id, idCol = "id") {
    const pk = PK[table] || idCol;
    try {
      await fetch(`${API_BASE}?table=${table}&${pk}=eq.${encodeURIComponent(id)}&apikey=${API_KEY}`, {
        method: "DELETE"
      });
    } catch(e) { console.error("db.delete failed:", e); }
  }
};

// Remembers the month a project was awarded / completed, for the Profit & Loss agent (AI Agents).
// Kept in the same companies row as the agent's typed-in rates (entity_type "pnl_rates"), so no new column is needed.
// It never blocks or fails the main action.
async function stampProjectMonth(taskId, kind) {
  try {
    const d = new Date();
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const rows = await db.get("companies", "entity_type=eq.pnl_rates");
    const row = rows[0];
    let data = {}; try { data = JSON.parse(row?.note || "{}") || {}; } catch (e) { data = {}; }
    const id = String(taskId ?? "").replace(/\s+/g, "");
    if (!id) return;
    data[id] = { ...(data[id] || {}), [kind]: month };
    if (row) await db.update("companies", row.id, { note: JSON.stringify(data) });
    else await db.insert("companies", { id: Math.floor(Math.random() * 2000000000), entity_type: "pnl_rates", company_name: "Profit & Loss exchange rates", note: JSON.stringify(data), created_at: new Date().toISOString() });
  } catch (e) { console.warn("Could not save the project month for Profit & Loss:", e); }
}

// ── Payroll edit access ──
// Managers need the CEO's permission to edit Payroll. A grant is stored with an expiry 24h ahead and is
// checked against the clock, so access closes automatically one day after it is given (no cron needed).
const PAYROLL_ACCESS_MS = 24 * 60 * 60 * 1000;
async function loadPayrollAccess() {
  try {
    const rows = await db.get("companies", "entity_type=eq.payroll_edit_access");
    const row = rows[0];
    let data = {}; try { data = JSON.parse(row?.note || "{}") || {}; } catch (e) { data = {}; }
    return { rowId: row?.id || null, grants: data.grants || {}, requests: data.requests || [] };
  } catch (e) { return { rowId: null, grants: {}, requests: [] }; }
}
async function savePayrollAccess(rowId, grants, requests) {
  const note = JSON.stringify({ grants, requests });
  if (rowId) await db.update("companies", rowId, { note });
  else await db.insert("companies", { id: Math.floor(Math.random() * 2000000000), entity_type: "payroll_edit_access", company_name: "Payroll edit access", note, created_at: new Date().toISOString() });
}


// Save office config (shifts, weekends, holidays) to DB as a special companies record
// Fixed, well-known ID for the singleton office_config row in `companies`.
// Using a stable ID (instead of Date.now()) prevents duplicate config rows
// from being created on repeated saves, which was causing edits to appear
// to revert after navigating away and back.
const OFFICE_CONFIG_ID = 999999999;

async function saveOfficeConfig(config) {
  const allCo = await db.get("companies");
  const configRows = (allCo || []).filter(c => c.entity_type === "__config__" && c.company_name === "office_config");
  // Merge into what is already stored so keys the caller doesn't know about (e.g. autoLoad, which the
  // server-side loader reads) are never wiped by an unrelated settings save.
  let stored = {};
  configRows.forEach(c => {
    try { stored = { ...stored, ...(typeof c.note === "string" ? JSON.parse(c.note) : c.note) }; } catch (e) { /* ignore unreadable row */ }
  });
  const payload = { entity_type: "__config__", company_name: "office_config", note: JSON.stringify({ ...stored, ...config }) };
  let result;
  if (configRows.length > 0) {
    // Update the first config row found (in case duplicates exist from before this fix)
    result = await db.update("companies", configRows[0].id, payload);
  } else {
    result = await db.insert("companies", { id: OFFICE_CONFIG_ID, ...payload });
  }
  if (!result || result.error) {
    console.error("saveOfficeConfig failed:", result?.error || result);
  }
  return result;
}

const ROLES = { CEO:"ceo", ADMIN:"admin", MANAGER:"manager", ACCOUNTANT:"accountant", ASST_ENGINEER:"asst_engineer", EXEC_ENGINEER:"exec_engineer", EMPLOYEE:"employee" };
const isCEO = (r) => r === "ceo";
// Short display names for the "Assign To" columns — full names take up a lot of
// horizontal table space, so we show a nickname there while everywhere else
// (profile, notifications, etc.) still uses the full name.
const NICKNAMES = {
  "Jahid Al Mamun": "Mamun",
  "Amir Sohel": "Amir",
  "Sadik Hasan": "Sadik",
  "Habibur Rahman Porosh": "Porosh",
  "Zakaria Jubery": "Jubery",
};
const nickName = (name) => NICKNAMES[name] || name;

// ── Office geofence — attendance auto-approval ────────────────────────────
// Office coordinates: 23°46'45.7"N 90°23'36.1"E
const OFFICE_LAT = 23.77936;
const OFFICE_LNG = 90.39335;
const ATTENDANCE_AUTO_APPROVE_RADIUS_KM = 0.6; // 600 meters
function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = d => d * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
const isManagerOrCEO = (r) => ["ceo","admin","manager"].includes(r);
const SHIFTS = {
  morning: { label: "Morning Shift", start: "08:00", end: "16:00", color: "#f59e0b" },
  evening: { label: "Evening Shift", start: "14:00", end: "22:00", color: "#86efac" },
  night:   { label: "Night Shift",   start: "22:00", end: "06:00", color: "#1d4ed8" },
};

// Merge built-in SHIFTS with any custom/overridden shifts from officeConfig
function resolveShifts(officeConfig) {
  const custom = officeConfig?.shifts || {};
  return { ...SHIFTS, ...custom };
}

// Check if a date string (YYYY-MM-DD) is a weekend or holiday
// userObj optional — if provided, uses their individual weekends setting if available
function isWeekendOrHoliday(dateStr, officeConfig, userObj = null) {
  if (!dateStr) return false;
  const d = new Date(dateStr + "T00:00:00");
  const dayName = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][d.getDay()];
  // Per-user weekends override global
  let weekends = officeConfig?.weekends || ["friday","saturday"];
  if (userObj) {
    try {
      const uw = userObj.weekends ? JSON.parse(userObj.weekends) : null;
      if (uw) weekends = uw;
    } catch {}
  }
  if (weekends.includes(dayName)) return true;
  const holidays = officeConfig?.holidays || [];
  return holidays.some(h => h.date === dateStr);
}
// ── Meshy-inspired colour palette ────────────────────────────
const DARK_COLORS = {
  primary: "#c8f135", primaryLight: "#d9f76b", primaryBg: "#1a2000",
  sidebar: "#111111", text: "#f1f1f1", textMuted: "#6b7280",
  border: "#2a2a2a", card: "#1a1a1a", bg: "#111111",
  danger: "#f43f5e", warning: "#f59e0b", success: "#10b981",
  info: "#c8f135", pink: "#f472b6",
  dangerBg: "#1f0a0a", warningBg: "#1f1600", successBg: "#0a2000", infoBg: "#1a1f00",
};
const LIGHT_COLORS = {
  primary: "#5a9e0f", primaryLight: "#76c41a", primaryBg: "#f0f9e0",
  sidebar: "#ffffff", text: "#1a1a1a", textMuted: "#6b7280",
  border: "#e2e8f0", card: "#f8fafc", bg: "#f1f5f9",
  danger: "#ef4444", warning: "#f59e0b", success: "#16a34a",
  info: "#5a9e0f", pink: "#db2777",
  dangerBg: "#fef2f2", warningBg: "#fffbeb", successBg: "#f0fdf4", infoBg: "#f0f9e0",
};
// "Glass" theme — translucent frosted panels floating over a vivid colorful
// backdrop (see the fixed gradient wallpaper rendered in App), inspired by
// iOS's Liquid Glass look. Every surface color here is intentionally
// semi-transparent (rgba) so the .card/.sidebar/.top-bar/.modal-inner
// backdrop-filter blur (defined once, globally, further down) has real
// color behind it to blur — on the opaque dark/light palettes that same
// blur rule is a harmless no-op since there's nothing translucent to show.
const GLASS_COLORS = {
  primary: "#c8f135", primaryLight: "#d9f76b", primaryBg: "rgba(200,241,53,0.20)",
  sidebar: "rgba(22,20,36,0.72)", text: "#f5f5f7", textMuted: "rgba(245,245,247,0.70)",
  border: "rgba(255,255,255,0.16)", card: "rgba(38,34,54,0.60)", bg: "rgba(14,12,22,0.60)",
  danger: "#ff6b81", warning: "#ffb454", success: "#34d399",
  info: "#7dd3fc", pink: "#f472b6",
  dangerBg: "rgba(255,107,129,0.18)", warningBg: "rgba(255,180,84,0.18)",
  successBg: "rgba(52,211,153,0.18)", infoBg: "rgba(125,211,252,0.18)",
  isGlass: true,
};
// Fixed colourful backdrop the Glass theme's translucent panels blur against —
// without this behind them, semi-transparent panels would just look like a
// flat dim tint instead of actual frosted glass.
const GLASS_WALLPAPER = `
  radial-gradient(at 15% 15%, #7c3aed 0%, transparent 55%),
  radial-gradient(at 85% 10%, #db2777 0%, transparent 55%),
  radial-gradient(at 10% 85%, #2563eb 0%, transparent 55%),
  radial-gradient(at 85% 90%, #f59e0b 0%, transparent 55%),
  radial-gradient(at 50% 50%, #059669 0%, transparent 60%),
  #0d0c18
`;
// Mutable global — App.assign() updates this on every render so all components see the active theme
let COLORS = { ...DARK_COLORS };
const roleColor = (role) => ({ ceo:"#c8f135", admin:"#d9f76b", manager:"#86efac", accountant:"#f59e0b", asst_engineer:"#67e8f9", exec_engineer:"#a5f3fc", employee:"#c8f135" }[role] || "#6b7280");
// Friendly fallback labels for each system role (used only when a user has no custom Designation set)
const ROLE_LABELS = { ceo:"CEO", admin:"Admin", manager:"Manager", accountant:"Accountant", asst_engineer:"Assistant Engineer", exec_engineer:"Executive Engineer", employee:"Employee" };
// Designation is purely a display label — it never affects permissions, which are
// always driven by the actual `role` field. If no custom designation has been set,
// fall back to a friendly version of the role name.
const displayTitle = (u) => (u && u.designation && u.designation.trim()) ? u.designation : (ROLE_LABELS[u?.role] || u?.role || "");

function ThemeToggle({ theme, setTheme, compact = false }) {
  const opts = [
    { id: "light", icon: "☀️", label: "Light" },
    { id: "dark",  icon: "🌙", label: "Dark" },
    { id: "glass", icon: "🧊", label: "Glass" },
  ];
  return (
    <div style={{ display:"flex", alignItems:"center", gap:3, padding:3, borderRadius:99, background: COLORS.isGlass ? "rgba(255,255,255,0.06)" : COLORS.bg, border:`1px solid ${COLORS.border}`, width:"fit-content", maxWidth:"100%", flexShrink:0 }}>
      {opts.map(o => {
        const active = theme === o.id;
        return (
          <div key={o.id} onClick={() => setTheme(o.id)} title={o.label}
            style={{ display:"flex", alignItems:"center", gap:5, padding: compact ? "4px 7px" : "4px 9px", borderRadius:99, cursor:"pointer", transition:"all 0.2s",
              background: active ? (COLORS.isGlass ? "rgba(255,255,255,0.14)" : COLORS.card) : "transparent",
              boxShadow: active ? `0 0 0 1px ${COLORS.border}` : "none" }}>
            <span style={{ fontSize:12 }}>{o.icon}</span>
            {!compact && <span style={{ fontSize:11, fontWeight:600, color: active ? COLORS.text : COLORS.textMuted }}>{o.label}</span>}
          </div>
        );
      })}
    </div>
  );
}
// FIX #10: Shared time parser — replaces the 3+ duplicated inline copies.
// Parses "08:30 AM", "08:30 PM", "14:30" → minutes since midnight. Returns null if unparseable.
function parseTimeMins(str) {
  if (!str) return null;
  try {
    const s = String(str).trim();
    const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampm) {
      let h = parseInt(ampm[1]), m = parseInt(ampm[2]);
      const period = ampm[3].toUpperCase();
      if (period === "AM" && h === 12) h = 0;
      if (period === "PM" && h !== 12) h += 12;
      return h * 60 + m;
    }
    const hhmm = s.match(/^(\d{1,2}):(\d{2})$/);
    if (hhmm) return parseInt(hhmm[1]) * 60 + parseInt(hhmm[2]);
  } catch {}
  return null;
}
// Parses a date copied from elsewhere (bank letters, spreadsheets, emails —
// where "06-Jul-2026" style dates are common) into the yyyy-mm-dd a native
// <input type="date"> needs. Native date inputs silently reject pasted text
// that isn't already in that exact format, so callers pair this with an
// onPaste handler that intercepts the clipboard text and sets state directly.
function parseFlexibleDate(str) {
  if (!str) return null;
  const s = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; // already ISO
  const months = { jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12" };
  // 06-Jul-2026 / 06 Jul 2026 / 06/Jul/2026
  let m = s.match(/^(\d{1,2})[\s\-\/]([A-Za-z]{3,})[\s\-\/,]*(\d{4})$/);
  if (m) { const mon = months[m[2].slice(0,3).toLowerCase()]; if (mon) return `${m[3]}-${mon}-${m[1].padStart(2,"0")}`; }
  // Jul-06-2026 / Jul 06, 2026
  m = s.match(/^([A-Za-z]{3,})[\s\-\/,]+(\d{1,2})[\s\-\/,]*(\d{4})$/);
  if (m) { const mon = months[m[1].slice(0,3).toLowerCase()]; if (mon) return `${m[3]}-${mon}-${m[2].padStart(2,"0")}`; }
  // dd/mm/yyyy or dd-mm-yyyy (day-first, matches local convention)
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
  return null;
}
// Drop-in onPaste handler: pass the field's setter (e.g. v => setForm(p=>({...p, bg_po_date:v}))).
function makeDatePasteHandler(setField) {
  return (e) => {
    const text = (e.clipboardData || window.clipboardData).getData("text");
    const parsed = parseFlexibleDate(text);
    if (parsed) { e.preventDefault(); setField(parsed); }
  };
}

function today() {
  // IMPORTANT: do NOT use new Date().toISOString() here — that converts to UTC, which
  // in Bangladesh (UTC+6) silently rolls the calendar date back by one until 6:00 AM
  // local time. That bug made the app think "today" was still yesterday every morning
  // before 6 AM, so it kept showing yesterday's completed Check-In/Check-Out (and an
  // "Update" button) instead of starting today's fresh Check-In.
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// Formats a stored due_date ("YYYY-MM-DD", "YYYY-MM-DDTHH:MM...", or
// "YYYY-MM-DD HH:MM" — data has both a "T" and a plain-space separator in the
// wild) for display as "DD-MM-YYYY" (with " HH:MM" appended if a time was
// included). Centralized here so every task table/card is consistent.
function fmtDueDate(dueDate) {
  if (!dueDate) return "—";
  const m = String(dueDate).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!m) return dueDate; // fallback for anything unexpected
  const [, y, mo, da, time] = m;
  const formatted = `${da}-${mo}-${y}`;
  return time ? `${formatted} ${time}` : formatted;
}
// Fixed to "en-US" on purpose — without this, the format depends on whichever
// device/browser creates the notification (some produce MM/DD/YYYY, others
// DD/MM/YYYY). Since sorting later re-parses this string with `new Date(...)`,
// which always assumes MM/DD/YYYY, an ambiguous date like "10/07/2026" meant as
// 10th July can get misread as October 7th — a future date — and stay stuck
// at the top of the list forever. Forcing one fixed format prevents that.
function nowStr() { return new Date().toLocaleString("en-US"); }

// Maps a notification's message to where clicking it should take you. Message text is
// the only signal we have (notifications don't store a structured type/link), so this is
// a best-effort keyword match on the same emoji/wording addNotif() already uses everywhere.
function resolveNotifTarget(msg) {
  const m = String(msg || "");
  if (m.includes("performance review")) return { tab: "myreports" };
  if (m.includes("Site visit")) return { tab: "sitevisit" };
  if (m.includes("Advance Salary")) return { tab: "payroll" };
  if (m.includes("Emergency") || m.startsWith("[EA]")) return { tab: "projects", section: "tasks", subTab: "emergency" };
  if (m.includes("🏆") || m.includes("Awarded task")) return { tab: "projects", section: "tasks", subTab: "awarded" };
  if (m.includes("📝") || m.includes("edit") && m.includes("task")) return { tab: "projects", section: "tasks", subTab: "active" };
  if (m.includes("📋") || m.includes("assigned")) return { tab: "projects", section: "tasks", subTab: "active" };
  if (m.includes("💸") || m.includes("Owed") || m.includes("Paid")) return { tab: "expenses" };
  if (m.includes("expense") || m.includes("Expense") || m.includes("💰") || m.includes("📨") || m.includes("debit")) return { tab: "expenses" };
  if (m.includes("leave") || m.includes("Leave")) return { tab: "leaves" };
  return null; // no confident match — stay on the Alerts list
}

// Compute overtime minutes for a single attendance record.
// Overtime only starts counting `graceMin` minutes after the shift's scheduled end time,
// and the grace period itself is NOT paid — only the minutes worked beyond it are OT.
// e.g. shift ends 5:00 PM, 60-min grace, checkout 6:10 PM (70 min late) -> 70-60 = 10 min OT.
// No overtime for still-open records (no check-out).
// Handles overnight shifts (e.g. night shift 22:00–06:00) by adding 24h when end < start.
function calcOvertimeMinutes(checkOutStr, shiftEnd, graceMin = 60) {
  if (!checkOutStr || !shiftEnd) return 0;
  const outMins = parseTimeMins(checkOutStr);
  const [eh, em] = shiftEnd.split(":").map(Number);
  let shiftEndMins = eh * 60 + em;
  if (outMins === null) return 0;
  let diff = outMins - shiftEndMins;
  // Overnight shift wrap-around: if checkout time appears "earlier" than shift end,
  // assume it rolled past midnight (e.g. shift ends 06:00, checkout logged as 01:30 next day window)
  if (diff < -600) diff += 24 * 60; // only treat as wrap if the gap is large (>10h), to avoid false positives
  if (diff <= graceMin) return 0;
  return diff - graceMin; // only the minutes beyond the grace period are paid as overtime
}

function formatMinsAsHours(mins) {
  if (!mins || mins <= 0) return "0h";
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// Hand-rolled Lucide-style line icons (no new dependency — renders identically
// everywhere, unlike emoji which vary a lot by OS/browser and can't be recolored).
// Only the set actually used in the sidebar nav for now; add more names here as
// other emoji get swapped out elsewhere in the app.
const ICON_PATHS = {
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></>,
  attendance: <><path d="M12 21s-7-6.5-7-11a7 7 0 0 1 14 0c0 4.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></>,
  projects: <><path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></>,
  expenses: <><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></>,
  payroll: <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></>,
  leaves: <><path d="M11 20A7 7 0 0 1 4 13c0-6 7-11 15-11 0 8-5 15-11 15-1.5 0-3-.5-4-1.3"/><path d="M4 13c3 0 6-1 8-3"/></>,
  bgstatus: <><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 21 8 3 8"/></>,
  database: <><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 5v14c0 1.7-4 3-9 3s-9-1.3-9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/></>,
  profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></>,
  accounting: <><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2-3 2-3-2z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/></>,
  admin: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
  notifications: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></>,
  sitevisit: <><path d="M2 21V9l6 4V9l6 4V4h4v17z"/><line x1="2" y1="21" x2="22" y2="21"/></>,
  revolving: <><path d="M17.65 6.35A8 8 0 1 0 20 12"/><polyline points="20 3 20 8 15 8"/></>,
  taxreceipts: <><path d="M4 2v20l2-1.5L8 22l2-1.5L12 22l2-1.5L16 22l2-1.5L20 22V2l-2 1.5L16 2l-2 1.5L12 2l-2 1.5L8 2 6 3.5 4 2z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="13" y2="15"/></>,
  documents: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></>,
  myreports: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="17" x2="8" y2="14"/><line x1="12" y1="17" x2="12" y2="11"/><line x1="16" y1="17" x2="16" y2="13"/></>,
  aiagent: <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4"/><circle cx="12" cy="3" r="1"/><circle cx="9" cy="14" r="1.2"/><circle cx="15" cy="14" r="1.2"/><path d="M2 13v3M22 13v3"/></>,
};
function Icon({ name, size = 16, color = "currentColor" }) {
  const path = ICON_PATHS[name];
  if (!path) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {path}
    </svg>
  );
}
function Avatar({ initials, size = 36, color = COLORS.primary, photo = null }) {
  if (photo) {
    return <img src={photo} alt={initials} style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", border: `1.5px solid ${color}66`, flexShrink: 0, display:"block" }}/>;
  }
  return <div style={{ width: size, height: size, borderRadius: "50%", background: `linear-gradient(135deg, ${color}33, ${color}11)`, color, fontSize: size * 0.38, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${color}55`, flexShrink: 0, boxShadow: `0 0 10px ${color}22` }}>{initials}</div>;
}

// Global profile photo lookup - updated by App via _profiles ref, used everywhere
// FIX #5: Still module-level for global access, but now explicitly updated on every loadAll()
let _profiles = [];
function getPhoto(userId) {
  const p = _profiles.find(p => Number(p.user_id) === Number(userId));
  return p?.photo || null;
}
function Badge({ label, color = COLORS.primary }) {
  return <span style={{ background: color + "20", color, fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, border: `1px solid ${color}44`, letterSpacing: "0.3px" }}>{label}</span>;
}
// Animated shimmer placeholder — shown in place of content while it's loading,
// instead of a blank area or bare "Loading…" text. `width`/`height` accept any
// CSS size; `circle` renders a round placeholder for avatars.
function Skeleton({ width = "100%", height = 14, circle = false, style = {} }) {
  return (
    <div style={{
      width, height, borderRadius: circle ? "50%" : 6,
      background: COLORS.isGlass ? "rgba(255,255,255,0.08)" : COLORS.border,
      backgroundImage: `linear-gradient(90deg, transparent, ${COLORS.isGlass ? "rgba(255,255,255,0.14)" : COLORS.card}, transparent)`,
      backgroundSize: "200% 100%", animation: "skeleton-shimmer 1.4s ease-in-out infinite",
      flexShrink: 0, ...style,
    }} />
  );
}
// A handful of stacked skeleton rows, shaped like a typical table/list row —
// use this for "this whole panel is loading" states instead of "Loading…" text.
function SkeletonRows({ rows = 4 }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      {Array.from({length:rows}).map((_,i) => (
        <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 2px" }}>
          <Skeleton width={36} height={36} circle/>
          <div style={{ flex:1, display:"flex", flexDirection:"column", gap:6 }}>
            <Skeleton width={`${60-i*5}%`} height={13}/>
            <Skeleton width={`${35-i*3}%`} height={11}/>
          </div>
        </div>
      ))}
    </div>
  );
}
// Consistent "nothing here" state — icon + message + optional short subtext —
// instead of a single line of muted text with no visual weight.
function EmptyState({ icon = "📭", title, subtitle, action = null }) {
  return (
    <div style={{ textAlign:"center", padding:"40px 20px", color:COLORS.textMuted }}>
      <div style={{ fontSize:34, marginBottom:10 }}>{icon}</div>
      <div style={{ fontSize:14, fontWeight:700, color:COLORS.text, marginBottom:subtitle?4:0 }}>{title}</div>
      {subtitle && <div style={{ fontSize:12.5 }}>{subtitle}</div>}
      {action && <div style={{ marginTop:14 }}>{action}</div>}
    </div>
  );
}
function Card({ children, style = {}, className = "", onClick }) {
  const shadow = COLORS.isGlass
    ? "0 8px 32px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.10)"
    : COLORS.bg === "#111111" ? "0 4px 24px rgba(200,241,53,0.05)" : "0 2px 12px rgba(0,0,0,0.06)";
  return <div className={"card " + className} onClick={onClick} style={{ background: COLORS.card, borderRadius: 14, border: `1px solid ${COLORS.border}`, padding: "18px 20px", boxShadow: shadow, ...style }}>{children}</div>;
}
function Input({ label, ...props }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
    {label && <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted, letterSpacing: "0.3px" }}>{label}</label>}
    <input style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, outline: "none", color: COLORS.text, background: COLORS.card, fontFamily: "'Inter', 'DM Sans', sans-serif", transition: "border-color 0.2s", width: "100%", boxSizing: "border-box" }} {...props} />
  </div>;
}
function Select({ label, options, ...props }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {label && <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted, letterSpacing: "0.3px" }}>{label}</label>}
    <select style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, outline: "none", color: COLORS.text, background: COLORS.card, fontFamily: "'Inter', 'DM Sans', sans-serif" }} {...props}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>;
}

// Parses common human-typed/pasted date-time formats — including "26-Jul-2026 14:00" —
// into the app's internal "YYYY-MM-DDTHH:mm" format. Returns null if it can't be read.
const MONTH_ABBR = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function parseFlexibleDateTime(raw) {
  if (!raw) return null;
  const str = raw.trim();
  if (!str) return null;

  // Already ISO-ish: "2026-07-26T14:00" or "2026-07-26 14:00"
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}T${m[4].padStart(2,"0")}:${m[5]}`;

  // "26-Jul-2026 14:00", "26 Jul 2026, 14:00", "26/Jul/2026 14:00"
  m = str.match(/^(\d{1,2})[-\/\s]([A-Za-z]{3,})[-\/\s](\d{4})[,\s]+(\d{1,2}):(\d{2})/);
  if (m) {
    const mon = MONTH_ABBR.indexOf(m[2].toLowerCase().slice(0,3)) + 1;
    if (mon) return `${m[3]}-${String(mon).padStart(2,"0")}-${m[1].padStart(2,"0")}T${m[4].padStart(2,"0")}:${m[5]}`;
  }

  // Date only, no time: "26-Jul-2026" — defaults to 00:00
  m = str.match(/^(\d{1,2})[-\/\s]([A-Za-z]{3,})[-\/\s](\d{4})$/);
  if (m) {
    const mon = MONTH_ABBR.indexOf(m[2].toLowerCase().slice(0,3)) + 1;
    if (mon) return `${m[3]}-${String(mon).padStart(2,"0")}-${m[1].padStart(2,"0")}T00:00`;
  }

  // Fall back to whatever the browser's own Date parser can make of it
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const pad = n => String(n).padStart(2,"0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return null;
}
function formatFlexibleDateTime(iso) {
  if (!iso) return "";
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${m[3]}-${MONTH_NAMES[parseInt(m[2],10)-1]}-${m[1]} ${m[4]}:${m[5]}`;
}
// Free-text date/time field — accepts typing OR pasting in everyday formats like
// "26-Jul-2026 14:00", not just the native mm/dd/yyyy picker format.
function FlexibleDateTimeInput({ label, value, onChange }) {
  const [text, setText] = useState(formatFlexibleDateTime(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { setText(formatFlexibleDateTime(value)); }, [value]);
  function handleChange(e) {
    const v = e.target.value;
    setText(v);
    if (v.trim() === "") { setInvalid(false); onChange(""); return; }
    const parsed = parseFlexibleDateTime(v);
    if (parsed) { setInvalid(false); onChange(parsed); }
    else setInvalid(true);
  }
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:6, minWidth:0 }}>
      {label && <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px" }}>{label}</label>}
      <input type="text" value={text} onChange={handleChange} placeholder="e.g. 26-Jul-2026 14:00"
        style={{ border:`1px solid ${invalid?COLORS.danger:COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, outline:"none", color:COLORS.text, background:COLORS.card, fontFamily:"'Inter','DM Sans',sans-serif", width:"100%", boxSizing:"border-box" }}/>
      {invalid && <div style={{ fontSize:11, color:COLORS.danger }}>Couldn't read that date — try "26-Jul-2026 14:00" or "2026-07-26 14:00".</div>}
    </div>
  );
}
function Btn({ children, onClick, variant = "primary", style = {}, disabled = false }) {
  const bg = { primary: "linear-gradient(135deg, #c8f135, #a8cc1f)", danger: COLORS.danger, ghost: "transparent", warning: COLORS.warning, info: COLORS.info }[variant];
  const color = variant === "ghost" ? COLORS.textMuted : variant === "primary" ? "#111111" : "#fff";
  const shadow = variant === "primary" ? "0 0 16px rgba(200,241,53,0.35)" : "none";
  return <button onClick={onClick} disabled={disabled} style={{ background: disabled ? COLORS.border : bg, color: disabled ? COLORS.textMuted : color, border: variant === "ghost" ? `1px solid ${COLORS.border}` : "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", fontFamily: "'Inter', 'DM Sans', sans-serif", boxShadow: disabled ? "none" : shadow, transition: "all 0.2s", ...style }}>{children}</button>;
}
// Same as Btn, but manages its own "in progress" state — the moment you click, it
// disables itself and swaps its label for a spinner, so it's obvious the click
// registered even while waiting on a slow request (approve/reject-type actions
// that hit the server and then reload data). onClick may return a promise or not.
function AsyncBtn({ children, onClick, variant = "primary", style = {}, busyLabel = "⏳", disabled = false }) {
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      variant={variant}
      disabled={disabled || busy}
      style={style}
      onClick={async () => {
        setBusy(true);
        try { await onClick(); }
        finally { setBusy(false); }
      }}
    >
      {busy ? busyLabel : children}
    </Btn>
  );
}
function Modal({ open, onClose, title, subtitle = "Fill in the details below", hideHeader = false, children, width = 520 }) {
  if (!open) return null;
  // On the Glass theme, the usual near-opaque black scrim would sit BEHIND the
  // translucent modal panel — so its backdrop-filter blur would just be blurring
  // blackness, not your colourful wallpaper, which is exactly why it looked flat
  // and opaque instead of glassy. A lighter, tinted scrim lets the wallpaper (and
  // therefore the blur) actually show through.
  const scrimBg = COLORS.isGlass ? "rgba(12,10,20,0.38)" : "rgba(0,0,0,0.75)";
  const innerShadow = COLORS.isGlass
    ? "0 -8px 60px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12)"
    : `0 -8px 60px rgba(200,241,53,0.18), 0 -1px 0 ${COLORS.border}`;
  return <div className="modal-wrap" style={{ position: "fixed", inset: 0, background: scrimBg, zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 0, backdropFilter: "blur(4px)" }} onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="modal-inner" style={{ background: COLORS.card, borderRadius: "20px 20px 0 0", width: "100%", maxWidth: width, maxHeight: "92vh", overflowY: "auto", overflowX: "hidden", boxShadow: innerShadow, position: "relative" }}>
      {!hideHeader && (
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, background: COLORS.card, zIndex: 1 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: COLORS.text }}>{title}</h2>
            {subtitle && <p style={{ margin: "2px 0 0", fontSize: 13, color: COLORS.textMuted }}>{subtitle}</p>}
          </div>
          <button onClick={onClose} style={{ background: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 16, cursor: "pointer", color: COLORS.textMuted, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
        </div>
      )}
      <div style={{ padding: hideHeader ? 0 : "24px" }}>{children}</div>
    </div>
  </div>;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState("login");
  // While true, we're still trying to restore a previously-logged-in session from
  // localStorage. Keeps the app from flashing the Sign In page on every refresh.
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  // When a notification is clicked, this carries "which sub-tab to land on" down to
  // whichever tab it routes to (e.g. Task Management's Active tab). Cleared once consumed.
  const [navHint, setNavHint] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [users, setUsers] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [expenseRequests, setExpenseRequests] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [advanceRequests, setAdvanceRequests] = useState([]);
  const [taskEditRequests, setTaskEditRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [salaryGenStatus, setSalaryGenStatus] = useState({}); // persisted across tab switches
  const [bgStatus, setBgStatus] = useState([]); // raw bg_status rows
  const [rfBg, setRfBg] = useState([]);         // Revolving Facility — Bank Guarantee entries (linked to bg_status by tender_id)
  const [rfLc, setRfLc] = useState([]);         // Revolving Facility — Letter of Credit entries
  const [rfSod, setRfSod] = useState([]);       // Revolving Facility — SOD entries
  const [rfEarnest, setRfEarnest] = useState([]); // Revolving Facility — Earnest Money entries
  const [rfLtr, setRfLtr] = useState([]);       // Revolving Facility — LTR entries
  const [rfLimits, setRfLimits] = useState([]); // Revolving Facility — editable per-category limits
  const [siteVisits, setSiteVisits] = useState([]); // Site Visits — planned/scheduled/visited customer plants
  const [lunchMarks, setLunchMarks] = useState([]); // Lunch — who marked in for lunch, per day
  const [lunchRates, setLunchRates] = useState([]); // Lunch — per-day rate (BDT), set by Accountant
  const [lunchGuests, setLunchGuests] = useState([]); // Lunch — guest orders (not tied to a user_id), per day
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [officeConfig, setOfficeConfig] = useState({ shifts: {}, weekends: ["friday","saturday"], holidays: [], graceTime: 15, latesPerDeduction: 3, overtimeRatePerHour: 0, overtimeGraceMinutes: 60, overtimeEnabled: true, overtimeMinHours: 20, checkinRadiusMeters: 600, requireApprovalForAll: false });
  const [manualOverrides, setManualOverrides] = useState({}); // payroll manual overrides — shared between Payroll calc and Settings > Payroll Settings panel

  const isFetchingRef = React.useRef(false);
  const pollFailureCountRef = React.useRef(0); // consecutive failed poll cycles — drives backoff

  // Tasks whose due date has passed — with a 1-day grace period — but which are
  // still sitting in a non-terminal status, are automatically flipped to
  // "Expired". Runs every loadAll() cycle (every 5s while the app is open) so
  // it stays in sync without anyone having to manually mark tasks as expired.
  // "completed" must be here: finishing an awarded task sets status "completed", and without it an overdue
  // completed task was flipped to "Expired" within seconds.
  const TERMINAL_TASK_STATUSES = ["done","cancelled","submitted","awarded","completed","expired","on evaluation","noa to others","re-tendered"];
  const EXPIRY_GRACE_MS = 24 * 60 * 60 * 1000; // 1 day
  const EXPIRY_BATCH_SIZE = 5; // max tasks to expire per loadAll cycle — keeps requests gentle on shared hosting
  async function autoExpireOverdueTasks(taskList) {
    const now = new Date();
    const candidates = (taskList || []).filter(t =>
      t.due_date &&
      t.task_type !== "Upcoming" &&
      !TERMINAL_TASK_STATUSES.includes(String(t.status || "").toLowerCase()) &&
      (new Date(t.due_date).getTime() + EXPIRY_GRACE_MS) < now.getTime()
    );
    if (!candidates.length) return;
    // Process a small batch sequentially (not all at once) — if there's a large
    // backlog (e.g. right after a bulk import), it catches up gradually over
    // several 5s cycles instead of firing hundreds of requests in one burst.
    const batch = candidates.slice(0, EXPIRY_BATCH_SIZE);
    const expiredIds = [];
    for (const t of batch) {
      const result = await db.update("tasks", t.id, { status: "Expired" });
      if (!result?.error) expiredIds.push(t.id);
    }
    if (expiredIds.length) {
      const idSet = new Set(expiredIds);
      setTasks(prev => prev.map(t => idSet.has(t.id) ? { ...t, status: "Expired" } : t));
    }
  }

  async function loadAll(force = false) {
    if (isFetchingRef.current && !force) return; // FIX #6: prevent overlapping poll requests (but allow forced reloads)
    isFetchingRef.current = true;
    try {
      // Canary: fetch "users" first, outside db.get's always-resolve-to-[] contract,
      // so we can tell "the API is actually down / rate-limited" apart from
      // "this table is genuinely empty". If the API is unreachable, bail out of
      // the whole cycle without touching any state — better to keep showing the
      // last-known-good data than to flash everything to zero every time the
      // shared host hiccups.
      let u;
      try {
        const res = await fetch(`${API_BASE}?table=users&apikey=${API_KEY}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        u = text ? JSON.parse(text) : [];
        if (!Array.isArray(u)) throw new Error("Unexpected response shape");
      } catch (canaryErr) {
        pollFailureCountRef.current += 1;
        console.warn(`loadAll: API unreachable, skipping this cycle (failure #${pollFailureCountRef.current}):`, canaryErr.message);
        return;
      }
      pollFailureCountRef.current = 0;

      const [a, t, e, er, l, p, n, pr, co, bgRows, adv, ter, rfBgRows, rfLcRows, rfSodRows, rfEarnestRows, rfLtrRows, rfLimitRows, lunchMarkRows, lunchRateRows, lunchGuestRows, siteVisitRows] = await Promise.all([
        db.get("attendance"), db.get("tasks"),
        db.get("expenses"), db.get("expense_requests"), db.get("leaves"),
        db.get("payroll"), db.get("notifications"), db.get("user_profiles"),
        db.get("companies"), db.get("bg_status"), db.get("advance_requests"),
        db.get("task_edit_requests"),
        db.get("rf_bank_guarantee"), db.get("rf_lc"), db.get("rf_sod"), db.get("rf_earnest_money"), db.get("rf_ltr"), db.get("rf_limits"),
        db.get("lunch_marks"), db.get("lunch_rates"), db.get("lunch_guests"),
        db.get("site_visits")
      ]);
      setUsers(u || []); setAttendance(a || []); setTasks(t || []);
      setExpenses(e || []); setExpenseRequests(er || []); setLeaves(l || []);
      setPayroll(p || []); setNotifications(n || []); setProfiles(pr || []);
      setAdvanceRequests(adv || []);
      setTaskEditRequests(ter || []);
      autoExpireOverdueTasks(t || []);
      // BG Status — raw rows sorted by sn
      setBgStatus((bgRows || []).filter(r => r.sn != null).slice().sort((x,y) => (x.sn||0)-(y.sn||0)));
      // Revolving Facility — five independent entry tables + editable limits
      setRfBg(rfBgRows || []); setRfLc(rfLcRows || []); setRfSod(rfSodRows || []);
      setRfEarnest(rfEarnestRows || []); setRfLtr(rfLtrRows || []);
      setRfLimits(rfLimitRows || []);
      // Lunch — daily opt-in marks + per-day rate + guest orders, kept entirely separate from the Expenses ledger
      setLunchMarks(lunchMarkRows || []); setLunchRates(lunchRateRows || []); setLunchGuests(lunchGuestRows || []);
      setSiteVisits(siteVisitRows || []);
      // Salary generation status — stored in companies table as entity_type="salary_status"
      const allCo = co || [];
      setCompanies(allCo.filter(c => !["__config__","salary_status","bid_calc","exec_cost","acc_account","att_approval","pnl_rates","perf_report","lunch_edit_approval","payroll_edit_access","doc_record"].includes(c.entity_type)));
      const genMap = {};
      allCo.filter(c => c.entity_type === "salary_status").forEach(c => {
        const month = c.company_name; // e.g. "2026-06"
        const noteStr = String(c.note||"");
        if (noteStr.includes("|||")) {
          const parts = noteStr.split("|||");
          genMap[month] = { byName: parts[0]||"", generatedAt: parts[1]||"" };
        } else {
          try { const parsed = JSON.parse(noteStr); genMap[month] = parsed; } catch { genMap[month] = { byName:"", generatedAt:"" }; }
        }
      });
      setSalaryGenStatus(prev => ({ ...prev, ...genMap }));
      // Office config — parse from companies table.
      // NOTE: previously this picked a single "best" row (the one with the longest
      // note string) and only kept shifts/weekends/holidays — any other saved field
      // (graceTime, latesPerDeduction, overtime settings) was silently dropped on
      // every 5s poll, which made settings (including weekends) appear to "reset".
      // Fix: merge every __config__ row found, so no field is ever lost, with the
      // canonical OFFICE_CONFIG_ID row applied last so it always wins on conflicts.
      const cfgRows = allCo.filter(c => c.entity_type === "__config__" && c.company_name === "office_config");
      if (cfgRows.length) {
        let merged = {};
        const ordered = [...cfgRows].sort((a,b) => (a.id===OFFICE_CONFIG_ID?1:0) - (b.id===OFFICE_CONFIG_ID?1:0));
        ordered.forEach(c => {
          try {
            const parsed = typeof c.note === "string" ? JSON.parse(c.note) : c.note;
            merged = { ...merged, ...parsed };
          } catch (e) {
            console.error("Failed to parse office_config row:", c.note, e);
          }
        });
        setOfficeConfig({
          shifts: merged.shifts && Object.keys(merged.shifts).length ? merged.shifts : {},
          weekends: merged.weekends || ["friday","saturday"],
          holidays: merged.holidays || [],
          graceTime: merged.graceTime ?? 15,
          latesPerDeduction: merged.latesPerDeduction ?? 3,
          overtimeRatePerHour: merged.overtimeRatePerHour ?? 0,
          overtimeGraceMinutes: merged.overtimeGraceMinutes ?? 60,
          overtimeEnabled: merged.overtimeEnabled ?? true,
          overtimeMinHours: merged.overtimeMinHours ?? 20,
          checkinRadiusMeters: merged.checkinRadiusMeters ?? 600,
          requireApprovalForAll: merged.requireApprovalForAll ?? false,
          autoLoad: merged.autoLoad || null,
        });
      }
      _profiles = pr || [];
    } finally {
      isFetchingRef.current = false;
    }
  }

  // Adaptive polling: normally refreshes every 5s for near-live updates. If a
  // cycle fails (server down/rate-limited), the delay backs off exponentially
  // (10s, 20s, 40s... capped at 2 min) instead of retrying immediately, so a
  // struggling host gets room to recover rather than being hit continuously.
  // It resets straight back to 5s the moment a request succeeds again.
  useEffect(() => {
    if (page !== "app") return;
    let cancelled = false;
    let timeoutId;
    async function poll() {
      await loadAll();
      if (cancelled) return;
      const failures = pollFailureCountRef.current;
      const delay = failures === 0 ? 5000 : Math.min(5000 * Math.pow(2, failures), 120000);
      timeoutId = setTimeout(poll, delay);
    }
    poll();
    return () => { cancelled = true; clearTimeout(timeoutId); };
  }, [page]);

  // Restore a previously-logged-in session after a page reload / browser back-nav,
  // instead of always dropping back to Sign In. We only ever store the user's id
  // (never the password) in localStorage, then re-fetch that user's current record
  // from the server so role/permission changes still take effect immediately.
  useEffect(() => {
    (async () => {
      const savedId = localStorage.getItem("pps_session_user_id");
      if (!savedId) { setAuthChecking(false); return; }
      try {
        const rows = await db.get("users", `id=eq.${savedId}`);
        if (Array.isArray(rows) && rows.length > 0) {
          setCurrentUser(rows[0]);
          setPage("app");
          setTimeout(() => { registerPush(rows[0].id); }, 1500);
        } else {
          localStorage.removeItem("pps_session_user_id");
        }
      } catch (e) {
        console.error("Session restore failed:", e);
      }
      setAuthChecking(false);
    })();
  }, []);

  // Fix 1: Ensure correct iOS viewport — prevent zoom-out on iOS Safari
  useEffect(() => {
    // Remove any existing viewport meta and inject the correct one
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
    vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  }, []);

  async function login(username, password) {
    // FIX #3: Use server-side login endpoint — never fetch all users for auth
    try {
      const res = await fetch(`${API_BASE}?action=login&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: String(username).trim(), password: String(password).trim() })
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setCurrentUser(data[0]);
        localStorage.setItem("pps_session_user_id", String(data[0].id));
        setPage("app");
        setActiveTab("dashboard");
        // Register/refresh this device's push notification token
        const uid = data[0].id;
        setTimeout(() => { registerPush(uid); }, 1500);
        return true;
      }
      return false;
    } catch(e) {
      console.error("Login error:", e);
      return false;
    }
  }

  async function register(form) {
    const avatar = form.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    // FIX #2: Password is hashed server-side in api.php on insert
    const data = await db.insert("users", { username: form.username, password: form.password, name: form.name, role: form.role, shift: "morning", avatar });
    if (data && data[0]) {
      // FIX #9: salary defaults to 0 — admin should set it in Payroll tab
      await db.insert("payroll", { user_id: data[0].id, salary: 0, bonus: 0 });
      return true;
    }
    return false;
  }

  async function addNotif(userId, msg) {
    const id = typeof crypto !== "undefined" && crypto.randomUUID
      ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
      : Math.floor(Math.random() * 2147483647);
    await db.insert("notifications", { id, user_id: parseInt(userId), msg, read: 0, time: nowStr() });

    // Keep only the most recent 15 notifications per person — prune anything older.
    // Not awaited: this is background housekeeping, not something the caller (who's
    // usually mid-approval-click) should ever have to wait on.
    (async () => {
      try {
        const rows = await db.get("notifications", `user_id=eq.${parseInt(userId)}`);
        const sorted = (rows||[]).slice().sort((a,b) => new Date(b.time).getTime() - new Date(a.time).getTime());
        const excess = sorted.slice(15);
        await Promise.all(excess.map(n => db.delete("notifications", n.id)));
      } catch(e) {}
    })();

    // Send push notification to the recipient device if they have an FCM token
    try {
      const targetUser = (users || []).find(u => Number(u.id) === Number(userId));
      if (targetUser?.fcm_token) {
        // Pick a smart title based on message content
        let pushTitle = "PPS Office";
        if (msg.includes("assigned") || msg.includes("📋")) pushTitle = "📋 Task Assigned";
        else if (msg.includes("Emergency") || msg.includes("[EA]")) pushTitle = "🚨 Emergency Assignment";
        else if (msg.includes("Awarded") || msg.includes("🏆")) pushTitle = "🏆 Task Awarded";
        else if (msg.includes("approved") || msg.includes("✅")) pushTitle = "✅ Request Approved";
        else if (msg.includes("rejected") || msg.includes("❌")) pushTitle = "❌ Request Rejected";
        else if (msg.includes("forwarded") || msg.includes("📨")) pushTitle = "📨 Request Forwarded to CEO";
        else if (msg.includes("Advance Salary")) pushTitle = "💵 Advance Salary Request";
        else if (msg.includes("New expense request") || msg.includes("💰")) pushTitle = "💰 New Expense Request";
        // fcm_token may hold a single legacy token (old format) or a JSON array of
        // tokens (multi-device). Send to every registered device for this user.
        let deviceTokens = [];
        try { deviceTokens = JSON.parse(targetUser.fcm_token); if (!Array.isArray(deviceTokens)) deviceTokens = [targetUser.fcm_token]; }
        catch { deviceTokens = [targetUser.fcm_token]; }
        deviceTokens.forEach(tok => {
          fetch(`${API_BASE.replace("api.php", "send-push.php")}?apikey=${API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: tok, title: pushTitle, msg })
          }).catch(() => {});
        });
      }
    } catch(e) {}
    // No reload() here — every caller already reloads right after calling addNotif(),
    // so this used to mean a full 12-table refetch happened twice per action. Removing
    // it is the single biggest speed win for Approve/Reject-style buttons.
  }

  function logout() { setCurrentUser(null); setPage("login"); localStorage.removeItem("pps_session_user_id"); }

  // Click-to-navigate: mark the notification read and jump to whatever it's about,
  // instead of just sitting on the Alerts list.
  async function goToNotif(n) {
    if (!Number(n.read)) await db.update("notifications", n.id, { read: 1 });
    const target = resolveNotifTarget(n.msg);
    if (target) {
      setNavHint(target);
      setActiveTab(target.tab);
    }
    await loadAll();
  }

  const unreadNotifs = notifications.filter(n => Number(n.user_id) === Number(currentUser?.id) && !Number(n.read)).length;

  // Native app-icon badge (the little red number on the home screen icon), for anyone
  // who's installed this as an app (Add to Home Screen / installed PWA). Only works
  // while this page is actually loaded — background/closed-app updates would additionally
  // need the same call added inside firebase-messaging-sw.js.
  useEffect(() => {
    if (!("setAppBadge" in navigator)) return;
    try {
      if (unreadNotifs > 0) navigator.setAppBadge(unreadNotifs).catch(()=>{});
      else navigator.clearAppBadge().catch(()=>{});
    } catch(e) {}
  }, [unreadNotifs]);

  const [theme, setTheme] = useState(() => localStorage.getItem("pps_theme") || "glass");

  // Sync global COLORS object on every render so all components pick up the change.
  // Keys are cleared first, not just overwritten — otherwise switching AWAY from
  // Glass would leave its `isGlass: true` marker stuck on COLORS forever, since
  // DARK_COLORS/LIGHT_COLORS have no such key to overwrite it with.
  const activePalette = theme === "dark" ? DARK_COLORS : theme === "glass" ? GLASS_COLORS : LIGHT_COLORS;
  Object.keys(COLORS).forEach(k => delete COLORS[k]);
  Object.assign(COLORS, activePalette);

  // Apply body background so page edges match the theme. Glass theme gets a fixed,
  // vivid multi-colour gradient "wallpaper" instead of a flat colour — that's what
  // the translucent .card/.sidebar/.top-bar panels blur against to actually look
  // like frosted glass, rather than just a dim flat tint.
  React.useEffect(() => {
    document.body.style.background = theme === "glass" ? GLASS_WALLPAPER : COLORS.bg;
    document.body.style.backgroundAttachment = theme === "glass" ? "fixed" : "scroll";
    document.body.style.color = COLORS.text;
    localStorage.setItem("pps_theme", theme);
  }, [theme]);

  if (authChecking) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: COLORS.bg }}>
        <div style={{ width: 40, height: 40, border: `3px solid ${COLORS.border}`, borderTopColor: COLORS.primary, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } } @keyframes skeleton-shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>
      </div>
    );
  }

  if (page === "login" || page === "register") {
    return <AuthPage page={page} setPage={setPage} onLogin={login} onRegister={register} />;
  }

  const tabs = [
    { id: "dashboard",     label: "Dashboard",    icon: "dashboard", color: "#ec4899", colorDark: "#db2777" },
    { id: "attendance",    label: "Attendance",   icon: "attendance", color: "#3b82f6", colorDark: "#2563eb" },
    { id: "projects",      label: "Projects",     icon: "projects", color: "#22c55e", colorDark: "#16a34a" },
    { id: "expenses",      label: "Expenses", icon: "expenses", color: "#f59e0b", colorDark: "#d97706" },
    { id: "payroll",       label: "Payroll",      icon: "payroll", color: "#a855f7", colorDark: "#9333ea" },
    { id: "leaves",        label: "Leaves",       icon: "leaves", color: "#f43f5e", colorDark: "#e11d48" },
    { id: "sitevisit",     label: "Site Visits",  icon: "sitevisit", color: "#14b8a6", colorDark: "#0d9488" },
    { id: "bgstatus",      label: "Banking & Finance",    icon: "bgstatus", color: "#06b6d4", colorDark: "#0891b2" },
    { id: "database",      label: "Database",     icon: "database", color: "#f97316", colorDark: "#ea580c" },
    ...(canUseAIAgents(currentUser.role) ? [{ id: "aiagent", label: "AI Agents", icon: "aiagent", color: "#6366f1", colorDark: "#4f46e5" }] : []),
    // Income Tax Receipt — awarded projects with AIT/VAT and a receipt upload. Available to every logged-in employee.
    { id: "taxreceipts", label: "Income Tax Receipt", icon: "taxreceipts", color: "#0d9488", colorDark: "#0f766e" },
    // Documents — generate Bill / Commercial Invoice / Warranty templates on the PPS letterhead.
    { id: "documents", label: "Document Templates", icon: "documents", color: "#dc2626", colorDark: "#b91c1c" },
    // Performance reviews the CEO sent from AI Agents → Employee Performance (each person sees only their own).
    ...(!isCEO(currentUser.role) ? [{ id: "myreports", label: "My Reports", icon: "myreports", color: "#0ea5e9", colorDark: "#0284c7" }] : []),
    { id: "profile",       label: "My Profile",   icon: "profile", color: "#8b5cf6", colorDark: "#7c3aed" },
    ...(isCEO(currentUser.role) ? [{ id: "accounting", label: "Accounting", icon: "accounting", color: "#10b981", colorDark: "#059669" }] : []),
    { id: "admin", label: "Settings", icon: "admin", color: "#ec4899", colorDark: "#db2777" },
    { id: "notifications", label: `Notifications${unreadNotifs ? ` (${unreadNotifs})` : ""}`, icon: "notifications", color: "#eab308", colorDark: "#ca8a04" },
  ];

  const bottomTabs = tabs.slice(0, 5);
  const moreTabs = tabs.slice(5);

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", fontFamily: "'Inter', 'DM Sans', sans-serif", background: COLORS.bg }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <style>{`
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        html { margin: 0; padding: 0; width: 100%; height: 100%; }
        body { margin: 0; padding: 0; width: 100%; min-height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-text-size-adjust: 100%; -webkit-overflow-scrolling: touch; }
        #root { display: block; width: 100%; min-width: 100%; overflow-x: hidden; }
        input, select, textarea, button { font-family: 'Inter', 'DM Sans', sans-serif; font-size: 16px; }
        input[type="text"], input[type="password"], input[type="email"], input[type="number"],
        input[type="date"], input[type="time"], input[type="month"], select, textarea {
          font-size: 16px !important;
          -webkit-appearance: none;
        }
        .card { transition: none; }
        /* Glassmorphism: blur whatever's behind these surfaces. On the Dark/Light
           themes their backgrounds are fully opaque solid colours, so this has no
           visible effect there — it only does anything once the Glass theme makes
           .card/.sidebar/.top-bar/.modal-inner backgrounds translucent (rgba). */
        .card, .sidebar, .top-bar, .modal-inner {
          backdrop-filter: blur(24px) saturate(150%);
          -webkit-backdrop-filter: blur(24px) saturate(150%);
        }
        /* Fix 1: Copy protection ONLY for DatabaseTab */
        .db-protected { -webkit-user-select: none; -moz-user-select: none; user-select: none; }
        .db-protected input, .db-protected textarea { -webkit-user-select: text !important; user-select: text !important; }
        /* Attendance Details: table on desktop/tablet, single-column card list on phone (no horizontal scroll) */
        .attendance-detail-cards { display: none; }
        .attendance-detail-table { display: block; }
        /* Team Monthly Overview: matrix+table on desktop only — hidden on phone,
           where the original per-employee detail cards below it are kept instead */
        .team-monthly-desktop { display: block; }
        @media (max-width: 767px) {
          .attendance-detail-cards { display: block; }
          .attendance-detail-table { display: none; }
          .team-monthly-desktop { display: none; }
        }
        /* Task Management: on phone, the person can pick Table (frozen ID/Title) / Cards / Compact.
           Desktop always shows the normal table regardless of this choice. */
        .task-view-switcher { display: none; }
        .task-table-wrap.hide-on-mobile { }
        .task-mobile-alt { display: none; }
        @media (max-width: 767px) {
          .task-view-switcher { display: flex !important; }
          .task-table-wrap.hide-on-mobile { display: none !important; }
          .task-mobile-alt { display: block; }
        }
        /* Active tab filter row on phone: Status + User selects share one line,
           and the Due-in-5-days/Overdue legend (redundant on phone — Compact view
           already color-codes due dates) is hidden to save space. */
        .filter-legend-desktop { }
        @media (max-width: 767px) {
          .filter-status-select, .filter-user-select { flex: 1 1 calc(50% - 5px) !important; min-width: 0 !important; }
          .filter-legend-desktop { display: none !important; }
        }
        /* Site Visits: on phone each visit becomes its own card — plant name, date, then ONE row
           holding [status badge] [Transfer] [Mark Visited] [delete]. Desktop layout is untouched. */
        .sv-badge-actions { display: none; }
        .sv-state-select { display: none; }
        @media (max-width: 767px) {
          .sv-chip { display: none !important; }
          .sv-state-select { display: block; }
          .sv-filters { flex-wrap: nowrap !important; }
          .sv-state-select, .sv-user-select { flex: 1 1 0 !important; min-width: 0 !important; width: 100% !important; margin-left: 0 !important; }
          .sv-group { padding: 10px !important; }
          .sv-visit { border: 1px solid rgba(128,128,128,0.28) !important; border-radius: 14px; background: rgba(128,128,128,0.07); padding: 12px 8px !important; margin-bottom: 10px; }
          .sv-row { flex-direction: column !important; align-items: stretch !important; gap: 10px !important; }
          .sv-info { flex: 0 0 auto !important; text-align: center; }
          .sv-title { font-size: 16px !important; }
          .sv-meta { justify-content: center !important; margin-top: 6px !important; }
          .sv-badge-top { display: none; }
          .sv-badge-actions { display: inline-flex; }
          .sv-actions { justify-content: center !important; align-items: center !important; gap: 6px !important; }
          .sv-actions button { padding: 6px 10px !important; }
        }
        @media (min-width: 768px) {
          .sidebar { display: flex !important; }
          .bottom-nav { display: none !important; }
          .top-bar { display: none !important; }
          .main-content:not(.is-dashboard) { margin-left: 220px !important; padding: 28px 32px !important; padding-bottom: 28px !important; width: calc(100% - 220px) !important; }
          .main-content.is-dashboard { margin-left: 220px !important; padding: 28px 32px !important; padding-bottom: 28px !important; }
          .modal-inner { border-radius: 16px !important; align-self: center !important; max-height: 90vh !important; }
          .modal-wrap { align-items: center !important; padding: 16px !important; }
        }
        @media (min-width: 1600px) {
          .main-content:not(.is-dashboard) { padding: 28px 48px !important; }
          .main-content:not(.is-dashboard) .card table { font-size: 14px !important; }
        }
        @media (max-width: 767px) {
          .sidebar { display: none !important; }
          .main-content { margin-left: 0 !important; padding: 10px !important; padding-top: 66px !important; padding-bottom: 88px !important; }
          .stat-grid { grid-template-columns: repeat(2,1fr) !important; gap: 10px !important; }
          .dash-stats { display: grid !important; grid-template-columns: repeat(2,1fr) !important; gap: 10px !important; }
          .two-col { grid-template-columns: 1fr !important; }
          .dash-main-row { grid-template-columns: 1fr !important; }
          /* CEO only, phone only: show Team Today before the attendance calendar */
          .ceo-mobile-order .dash-stats { order: 0; }
          .ceo-mobile-order .dash-team-today { order: 1; }
          .ceo-mobile-order .dash-calendar { order: 2; }
          .ceo-mobile-order .dash-leave-summary { order: 3; }
          .bid-modal-grid { grid-template-columns: 1fr !important; }
          .four-col { grid-template-columns: repeat(2,1fr) !important; }
          .three-col { grid-template-columns: repeat(2,1fr) !important; }
          .overflow-table { overflow-x: auto; -webkit-overflow-scrolling: touch; width: 100%; }
          table { min-width: 520px; font-size: 12px !important; }
          th, td { padding: 8px 8px !important; }
          h1 { font-size: 20px !important; }
          h3 { font-size: 14px !important; }
          .card { padding: 14px 14px !important; margin-bottom: 10px; }
          input, select, textarea { font-size: 16px !important; }
          button { min-height: 40px; }
          .payroll-card { padding: 14px !important; }
          video { max-height: 200px !important; object-fit: cover; }
        }
      `}</style>

      {/* TOP BAR - mobile only */}
      <div className="top-bar" style={{ position: "fixed", top: 0, left: 0, right: 0, height: 56, background: COLORS.sidebar, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", zIndex: 200, boxShadow: `0 1px 0 ${COLORS.border}, 0 4px 20px rgba(0,0,0,0.3)`, borderBottom: `1px solid ${COLORS.border}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar initials={currentUser.avatar} size={32} color="#c8f135" photo={getPhoto(currentUser.id)} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text, lineHeight: 1.2 }}>{currentUser.name}</div>
            <div style={{ fontSize: 10, color: COLORS.textMuted, textTransform: "capitalize" }}>{displayTitle(currentUser)}</div>
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <ThemeToggle theme={theme} setTheme={setTheme} compact />
          <button onClick={logout} style={{ background: "none", border: "none", color: COLORS.textMuted, fontSize: 20, cursor: "pointer", padding: 4 }}>🚪</button>
        </div>
      </div>

      {/* SIDEBAR - desktop only */}
      <aside className="sidebar" style={{ width: 220, background: COLORS.sidebar, flexDirection: "column", position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 100, borderRight: `1px solid ${COLORS.border}` }}>
        <div style={{ padding: "24px 20px 16px", borderBottom: `1px solid ${COLORS.border}` }}>
          <div style={{ fontSize: 15, fontWeight: 800, background: "linear-gradient(135deg, #c8f135, #f472b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", lineHeight: 1.3, fontFamily: "'Space Grotesk', sans-serif" }}>Premier Power<br/>Solutions</div>
          <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 3, letterSpacing: "0.5px" }}>Office Management</div>
        </div>
        <div style={{ padding: "16px 12px", borderBottom: `1px solid ${COLORS.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar initials={currentUser.avatar} size={36} color="#c8f135" photo={getPhoto(currentUser.id)} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.text }}>{currentUser.name}</div>
              <div style={{ fontSize: 11, color: COLORS.textMuted, textTransform: "capitalize" }}>{displayTitle(currentUser)}</div>
            </div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "12px 8px", overflowY: "auto" }}>
          {tabs.map(t => {
            const isDark = theme === "dark";
            const iconColor = isDark ? t.colorDark : t.color;
            // Dark mode: neumorphic "soft UI" badge. A flat color + single soft
            // shadow read as flat, not 3D — what actually sells the pop is: (1) a
            // subtle gradient across the surface itself (simulates a curved/domed
            // face catching light), (2) an OUTER dual shadow that lifts it off the
            // sidebar, and (3) an INNER dual shadow that bevels the surface's own
            // edges. All three stacked together is what the reference image is
            // doing. The icon glyph keeps its native color.
            const iconBadgeStyle = isDark
              ? {
                  width: 32, height: 32, flexShrink: 0, borderRadius: 11,
                  background: "linear-gradient(145deg, #1c1c1c, #0a0a0a)",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15,
                  boxShadow: [
                    "5px 5px 10px rgba(0,0,0,0.65)",              // outer lift — dark falloff
                    "-4px -4px 9px rgba(255,255,255,0.05)",       // outer lift — light catch
                    "inset 1px 1px 2px rgba(255,255,255,0.09)",   // inner bevel — top-left rim
                    "inset -2px -2px 3px rgba(0,0,0,0.55)",       // inner bevel — bottom-right rim
                  ].join(", "),
                }
              : { width: 28, height: 28, flexShrink: 0, borderRadius: 8, background: iconColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, boxShadow: `0 2px 6px ${iconColor}55` };
            return (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 12px", borderRadius: 8, border: "none", cursor: "pointer", background: activeTab === t.id ? COLORS.primaryBg : "transparent", color: activeTab === t.id ? COLORS.primary : COLORS.textMuted, fontSize: 13, fontWeight: activeTab === t.id ? 600 : 400, textAlign: "left", fontFamily: "'Inter', sans-serif", marginBottom: 2, transition: "all 0.15s", boxShadow: activeTab === t.id ? `inset 0 0 0 1px ${COLORS.primary}33` : "none" }}>
              <span style={iconBadgeStyle}><Icon name={t.icon} size={isDark ? 16 : 15} color={isDark ? iconColor : "#fff"} /></span>{t.label}
            </button>
            );
          })}
        </nav>
        <div style={{ padding: "12px 8px", borderTop: `1px solid ${COLORS.border}` }}>
          <div style={{ padding:"8px 12px", marginBottom:4, display:"flex", flexDirection:"column", alignItems:"center" }}>
            <div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, marginBottom:8, textTransform:"uppercase", letterSpacing:"0.5px", textAlign:"center" }}>Theme</div>
            <ThemeToggle theme={theme} setTheme={setTheme} compact />
          </div>
          <button onClick={logout} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer", background: "transparent", color: COLORS.textMuted, fontSize: 13, fontFamily: "'Inter', sans-serif" }}>🚪 Logout</button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className={"main-content" + (activeTab === "dashboard" ? " is-dashboard" : "")} style={{ flex: 1, minHeight: "100vh", background: COLORS.bg, color: COLORS.text, transition: "background 0.3s, color 0.3s" }} ref={el => {
        if (el) {
          const handler = (e) => { setActiveTab(e.detail); setShowMore(false); };
          el.addEventListener && document.addEventListener("setTab", handler);
        }
      }}>
        {activeTab === "dashboard" && <DashboardTab user={currentUser} users={users} attendance={attendance} tasks={tasks} expenses={expenses} leaves={leaves} notifications={notifications} expenseRequests={expenseRequests} officeConfig={officeConfig} />}
        {activeTab === "attendance" && <AttendanceTab user={currentUser} users={users} attendance={attendance} leaves={leaves} reload={loadAll} officeConfig={officeConfig} addNotif={addNotif} />}
        {activeTab === "projects" && <ProjectsTab user={currentUser} users={users} tasks={tasks} reload={loadAll} addNotif={addNotif} allNotifications={notifications} taskEditRequests={taskEditRequests} navHint={navHint} setNavHint={setNavHint} />}
        {activeTab === "expenses" && <ExpensesTab user={currentUser} expenses={expenses} expenseRequests={expenseRequests} reload={loadAll} addNotif={addNotif} users={users} lunchMarks={lunchMarks} lunchRates={lunchRates} lunchGuests={lunchGuests} />}
        {activeTab === "payroll" && <PayrollTab user={currentUser} users={users} payroll={payroll} reload={loadAll} leaves={leaves} attendance={attendance} officeConfig={officeConfig} salaryGenStatus={salaryGenStatus} setSalaryGenStatus={setSalaryGenStatus} bgStatus={bgStatus} manualOverrides={manualOverrides} setManualOverrides={setManualOverrides} advanceRequests={advanceRequests} addNotif={addNotif} />}
        {activeTab === "leaves" && <LeavesTab user={currentUser} users={users} leaves={leaves} reload={loadAll} addNotif={addNotif} />}
        {activeTab === "sitevisit" && <SiteVisitTab user={currentUser} users={users} siteVisits={siteVisits} reload={loadAll} addNotif={addNotif} />}
        {activeTab === "admin" && <AdminTab user={currentUser} users={users} reload={loadAll} officeConfig={officeConfig} manualOverrides={manualOverrides} setManualOverrides={setManualOverrides} />}
        {activeTab === "myreports" && !isCEO(currentUser.role) && <MyReports user={currentUser} apiBase={API_BASE} apiKey={API_KEY} ui={{ Card, Btn, COLORS }} />}
        {activeTab === "taxreceipts" && <TaxReceipts user={currentUser} users={users} tasks={tasks} apiBase={API_BASE} apiKey={API_KEY} ui={{ Card, Btn, COLORS }} />}
        {activeTab === "documents" && <DocumentTemplates user={currentUser} users={users} tasks={tasks} companies={companies} ui={{ Card, Btn, COLORS }} store={{
          list: async () => (await db.get("companies", "entity_type=eq.doc_record")) || [],
          save: async (id, note) => id ? db.update("companies", id, { note }) : db.insert("companies", { id: Math.floor(Math.random() * 2000000000), entity_type: "doc_record", company_name: "Commercial document", note, created_by: currentUser.id, created_at: new Date().toISOString() }),
          remove: async (id) => db.delete("companies", id),
        }} />}
        {activeTab === "profile" && <ProfileTab user={currentUser} users={users} profiles={profiles} reload={loadAll} />}
        {activeTab === "accounting" && isCEO(currentUser.role) && <AccountingTab user={currentUser} />}
        {activeTab === "database" && <DatabaseTab user={currentUser} companies={companies} reload={loadAll} />}
        {activeTab === "aiagent" && canUseAIAgents(currentUser.role) && <AIAgentsHub user={currentUser} users={users} expenses={expenses} lunchMarks={lunchMarks} lunchRates={lunchRates} lunchGuests={lunchGuests} tasks={tasks} attendance={attendance} leaves={leaves} profiles={profiles} officeConfig={officeConfig} helpers={{ getUserMonthlyStats }} apiBase={API_BASE} apiKey={API_KEY} ui={{ Card, Btn, AsyncBtn, Input, COLORS }} />}
        {activeTab === "notifications" && <NotificationsTab user={currentUser} notifications={notifications} reload={loadAll} goToNotif={goToNotif} />}
        {activeTab === "bgstatus" && <BgStatusTab user={currentUser} bgStatus={bgStatus} rfBg={rfBg} rfLc={rfLc} rfSod={rfSod} rfEarnest={rfEarnest} rfLtr={rfLtr} rfLimits={rfLimits} reload={loadAll} />}
      </main>

      {/* BOTTOM NAV - mobile only */}
      <nav className="bottom-nav" style={{ position: "fixed", left: 14, right: 14, bottom: 12, height: 62, background: "#111318", display: "flex", alignItems: "center", zIndex: 200, borderRadius: 999, boxShadow: "0 8px 28px rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.06)", paddingLeft: 58 }}>
        {/* Profile bubble — overlaps the left edge of the pill, like the app-logo bump in the reference */}
        <button onClick={() => { setActiveTab("profile"); setShowMore(false); }}
          style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", width: 54, height: 54, borderRadius: "50%",
            background: "#1c1f26", border: "3px solid #111318", display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", padding: 0, zIndex: 2, boxShadow: activeTab === "profile" ? "0 0 0 2px #c8f135" : "none" }}>
          <Avatar initials={currentUser.avatar} size={40} color="#c8f135" photo={getPhoto(currentUser.id)} />
        </button>
        {bottomTabs.map(t => {
          const active = activeTab === t.id;
          return (
            <button key={t.id} onClick={() => { setActiveTab(t.id); setShowMore(false); }}
              style={{ flex: 1, position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, background: "none", border: "none", cursor: "pointer", padding: "8px 2px", color: active ? "#c8f135" : "#6b7280" }}>
              {active && (
                <span style={{ position: "absolute", inset: "2px 6px", borderRadius: 20, background: "rgba(200,241,53,0.12)", boxShadow: "0 0 16px rgba(200,241,53,0.35)" }} />
              )}
              <span style={{ fontSize: 18, display: "flex", position: "relative" }}><Icon name={t.icon} size={18} color={active ? "#c8f135" : "#6b7280"} /></span>
              <span style={{ fontSize: 9, fontWeight: active ? 700 : 400, fontFamily: "'Inter','DM Sans',sans-serif", whiteSpace: "nowrap", position: "relative" }}>{t.label.length > 8 ? t.label.slice(0,7)+"…" : t.label}</span>
              {active && <span style={{ position: "absolute", bottom: 2, width: 4, height: 4, borderRadius: "50%", background: "#c8f135" }} />}
            </button>
          );
        })}
        {moreTabs.length > 0 && (() => {
          const active = moreTabs.some(t => t.id === activeTab);
          return (
            <button onClick={() => setShowMore(s => !s)}
              style={{ flex: 1, position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, background: "none", border: "none", cursor: "pointer", padding: "8px 2px", color: active ? "#c8f135" : "#6b7280" }}>
              {active && (
                <span style={{ position: "absolute", inset: "2px 6px", borderRadius: 20, background: "rgba(200,241,53,0.12)", boxShadow: "0 0 16px rgba(200,241,53,0.35)" }} />
              )}
              <span style={{ fontSize: 18, position: "relative" }}>☰</span>
              <span style={{ fontSize: 9, fontFamily: "'Inter','DM Sans',sans-serif", position: "relative" }}>More</span>
              {active && <span style={{ position: "absolute", bottom: 2, width: 4, height: 4, borderRadius: "50%", background: "#c8f135" }} />}
            </button>
          );
        })()}
        {/* More menu popup */}
        {showMore && (
          <div style={{ position: "absolute", bottom: 74, right: 0, background: COLORS.card, borderRadius: 16, padding: "8px 0", minWidth: 180, boxShadow: "0 -4px 30px rgba(200,241,53,0.15)", border: `1px solid ${COLORS.border}` }}>
            {moreTabs.map(t => (
              <button key={t.id} onClick={() => { setActiveTab(t.id); setShowMore(false); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 20px", background: "none", border: "none", cursor: "pointer", color: activeTab === t.id ? "#c8f135" : "#6b7280", fontSize: 14, fontFamily: "'Inter',sans-serif", fontWeight: activeTab === t.id ? 600 : 400 }}>
                <span style={{ display: "flex" }}><Icon name={t.icon} size={16} color={activeTab === t.id ? "#c8f135" : "#6b7280"} /></span>{t.label}
              </button>
            ))}
            <button onClick={logout} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 20px", background: "none", border: "none", cursor: "pointer", color: "#4b5563", fontSize: 14, fontFamily: "'Inter',sans-serif", borderTop: `1px solid ${COLORS.border}` }}>
              🚪 Logout
            </button>
          </div>
        )}
      </nav>
    </div>
  );
}

function AuthPage({ page, setPage, onLogin, onRegister }) {
  const [form, setForm] = useState({ username: "", password: "", name: "", role: ROLES.EMPLOYEE });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  async function handleLogin() {
    setLoading(true); setErr("");
    const ok = await onLogin(form.username, form.password);
    if (!ok) setErr("Invalid username or password");
    setLoading(false);
  }

  async function handleRegister() {
    if (!form.name || !form.username || !form.password) { setErr("All fields required"); return; }
    setLoading(true);
    const ok = await onRegister(form);
    if (ok) { setPage("login"); setErr("Registered! Please login."); }
    else setErr("Username already taken.");
    setLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#000", fontFamily: "'Inter', 'DM Sans', sans-serif", position: "relative", overflow: "hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <div style={{ position: "absolute", top: "-20%", left: "-10%", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(200,241,53,0.12) 0%, transparent 70%)", pointerEvents: "none" }}/>
      <div style={{ position: "absolute", bottom: "-20%", right: "-10%", width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(200,241,53,0.10) 0%, transparent 70%)", pointerEvents: "none" }}/>
      <div style={{ background: COLORS.card, borderRadius: 20, padding: "32px 24px", width: "100%", maxWidth: 420, margin: "16px", boxShadow: "0 0 60px rgba(200,241,53,0.15), 0 40px 80px rgba(0,0,0,0.5)", border: `1px solid ${COLORS.border}`, position: "relative", zIndex: 1 }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAAEsCAYAAAB5fY51AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAXYaVRYdFhNTDpjb20uYWRvYmUueG1wAAAAAAA8P3hwYWNrZXQgYmVnaW49J++7vycgaWQ9J1c1TTBNcENlaGlIenJlU3pOVGN6a2M5ZCc/Pg0KPHg6eG1wbWV0YSB4bWxuczp4PSJhZG9iZTpuczptZXRhLyI+DQoJPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4NCgkJPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6QXR0cmliPSJodHRwOi8vbnMuYXR0cmlidXRpb24uY29tL2Fkcy8xLjAvIj4NCgkJCTxBdHRyaWI6QWRzPg0KCQkJCTxyZGY6U2VxPg0KCQkJCQk8cmRmOmxpIHJkZjpwYXJzZVR5cGU9IlJlc291cmNlIj4NCgkJCQkJCTxBdHRyaWI6Q3JlYXRlZD4yMDI2LTAzLTI5PC9BdHRyaWI6Q3JlYXRlZD4NCgkJCQkJCTxBdHRyaWI6RGF0YT57ImRvYyI6IkRBSEZUNW5kRWdZIiwidXNlciI6IlVBRlVLcWdna0ZBIiwiYnJhbmQiOiJCQUZVS2hCSTJLZyJ9PC9BdHRyaWI6RGF0YT4NCgkJCQkJCTxBdHRyaWI6RXh0SWQ+NWQxYjhlYzgtOTM1Ny00YmE4LWEwYjctOTM1YjFlNGRiYmNmPC9BdHRyaWI6RXh0SWQ+DQoJCQkJCQk8QXR0cmliOkZiSWQ+NTI1MjY1OTE0MTc5NTgwPC9BdHRyaWI6RmJJZD4NCgkJCQkJCTxBdHRyaWI6VG91Y2hUeXBlPjI8L0F0dHJpYjpUb3VjaFR5cGU+DQoJCQkJCTwvcmRmOmxpPg0KCQkJCTwvcmRmOlNlcT4NCgkJCTwvQXR0cmliOkFkcz4NCgkJPC9yZGY6RGVzY3JpcHRpb24+DQoJCTxyZGY6RGVzY3JpcHRpb24gcmRmOmFib3V0PSIiIHhtbG5zOmRjPSJodHRwOi8vcHVybC5vcmcvZGMvZWxlbWVudHMvMS4xLyI+DQoJCQk8ZGM6dGl0bGU+DQoJCQkJPHJkZjpBbHQ+DQoJCQkJCTxyZGY6bGkgeG1sOmxhbmc9IngtZGVmYXVsdCI+Q29weSBvZiBDb3B5IG9mIENvcHkgb2YgUHJlbWllciBUcmFkZSBTeW5kaWNhdGUgLSAxPC9yZGY6bGk+DQoJCQkJPC9yZGY6QWx0Pg0KCQkJPC9kYzp0aXRsZT4NCgkJPC9yZGY6RGVzY3JpcHRpb24+DQoJCTxyZGY6RGVzY3JpcHRpb24gcmRmOmFib3V0PSIiIHhtbG5zOnBkZj0iaHR0cDovL25zLmFkb2JlLmNvbS9wZGYvMS4zLyI+DQoJCQk8cGRmOkF1dGhvcj5KYWhpZCBBbCBNYW11bjwvcGRmOkF1dGhvcj4NCgkJPC9yZGY6RGVzY3JpcHRpb24+DQoJCTxyZGY6RGVzY3JpcHRpb24gcmRmOmFib3V0PSIiIHhtbG5zOnhtcD0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wLyI+DQoJCQk8eG1wOkNyZWF0b3JUb29sPkNhbnZhIChSZW5kZXJlcikgZG9jPURBSEZUNW5kRWdZIHVzZXI9VUFGVUtxZ2drRkEgYnJhbmQ9QkFGVUtoQkkyS2c8L3htcDpDcmVhdG9yVG9vbD4NCgkJPC9yZGY6RGVzY3JpcHRpb24+DQoJCTxyZGY6RGVzY3JpcHRpb24geG1sbnM6dGlmZj0iaHR0cDovL25zLmFkb2JlLmNvbS90aWZmLzEuMC8iPjx0aWZmOk9yaWVudGF0aW9uPjE8L3RpZmY6T3JpZW50YXRpb24+PC9yZGY6RGVzY3JpcHRpb24+PC9yZGY6UkRGPg0KPC94OnhtcG1ldGE+DQo8P3hwYWNrZXQgZW5kPSd3Jz8+xZE7cgAAAE5lWElmTU0AKgAAAAgABAEaAAUAAAABAAAAPgEbAAUAAAABAAAARgEoAAMAAAABAAIAAAITAAMAAAABAAEAAAAAAAAAAAEsAAAAAQAAASwAAAABm2JwLAAAUatJREFUeF7tnXl4VNX5x7/n3jtkJQkQCCCiIKC4oKhoC65Yi1ataPXnWreqVaoiFEVxwaWutQKuVWup1dZdW6y1VnErIELZKsoma1giJCxZZ7n3nN8f7zmZm2GSzCRzJ3cm5/M890nmZpLMzD33e97znndhQggBF5FIxP1Qo9FoOoxAINDksdHkkUaj0fgYLVgajSZjYHpJGAfGYs/EP6fRpIqmt2Hz5zoZsUvCzi1YSoTUV8NoXZj0INKkkkTGG+fR791fOwGdW7AYiw4Q02z6M85pIITDQF0dWEMD0NAABIP0NRwGbBvMtgHb7lSDRuMBjAGWBWFZgGUBXboAublAXh6QmwuRnw/k5wM5OfRcI8Z74zj0VYisHoudT7CUSLkFinMSnT17wCorwcrLwTZvBr7/HqyyEti+HWzXLhIp9VzHic526mtrs6NG0xxqXCqr3jRJuORX0a0b0KsXRGkpUFYG0a8fxL770uOSEnquW8TU+Mwy8eocghUrUkIAkQjYli1g330Htm4dsH492MaNJFB1dUBtLRD73t2CpMVJ4yXu21B9zxh9HwgABQVAQQEJ1v77Q+y/P8SAARCDB0Pssw9ZaGqMZpF4Za9gxROp+nqwtWvBli6F8fXXYKtWATt2kDjZdvT34PJfuWc999/WaLwmVrRiLXr3cyyLloy9ekEMGQI+bBjEEUdADBpE57NEvLJPsJTAKPM4HAZbvRrGwoXAf/8LY+VKoKoKCIXo50qM1O8okVIXOEMvrCZLcY9Lt4i5hUwI8n/16AF+4IHAiBHgI0ZADB5MPjBIN4h6bgaRPYLFyGnZ+HDrVrAFC8DmzAFbtgxs+3YSKbePwDSj4pRhF06jaYIaw0KQFeX2sebkQPTsCTFsGMTxx0MccwwtGxUZtGmU+YLlFirHAfv2WxiffEJCtX49+aMgLSnlxNQCpcl21Bh3HBIkZU0VFpK/67jjwEePhjjkkKjbJAOEK3MFS1lJjAG2DeOrr8A+/BBs/nywrVvpw3eLlGH4/mJoNJ6gxEuF4HBOO499+kD84AcQp50GfuyxdK8okfPpvZKZgmUYjbOCsWgR2N//DuOLL4CKCvq5imWJjVXRaDTR0JxIhMSsd2/wE06AOPts8KOOouc4TtSx7yMyS7Bcyz/23Xcw3nkHxocfAlu30owQCESFyqczhEbjCxjbW7j69gUfMwb83HNpdxH+WyZmjmCpZV11NYxZs2C8/TbY6tU0EwQCdGjflEaTHOqeiUToME2IAw8EP/dc8LPPBrp2jS4nfYD/BctlVRlffQX28ssw5s2j2KlAIJqqoIVKo2k76h4KhUicCgrAR42CuPRS8m/BH9aWvwVLWVU7d8J4/XWYb78NlJfTuZwc+nkHf4AaTVbBGK1aQiFaMvbvD+e888D/7/+Abt3onMpb7AD8K1jyhRmLFoG9+CKMOXMo8Tg3t0m8lUaj8QDGaIko7zl+/PEQv/gF+JFH0s87SBf8J1hqCWjbMN56C8ZLL4GtXUvWVG6udqhrNOlCOeaDQYBziEGDwC+7DPy88+h+7IAlor8ES4YrsMpKGC++COOtt4Ddu6nERiCQ9g9Ho9FI4QqHSbi6dQM/7zzwX/wCokePtIc/+EewLAtgDGz5cpjPPgv2+edkdublaV+VRtPRKN9WQwMFnY4eDWfcOIihQ9O6i+gPwZIvgv3nPzBnzABbtozO5ebGPlOj0XQ0wSBg2xDDh8MZPx5i5Eg6nwat6HjBUs71f/wDxlNPgX33HZXD0I51jcafqCViQwPEkCFwbroJ4rTT6Gce60XHCpYSq9deg/nMMxSxXliol4Aajd9RS8TaWoh+/cBvuIGc8fBWtDpOsKQT3fjzn2E++yzVqCoo0GKl0WQKLtFC795wfvUr8AsvjIZEeEDHCFYgAHAOY+ZMmL//Pe0EFhbSG9VoNJmFECRaPXqQaP3855454mMFy/vyBirN5i9/IbHas0eLlUaTyTBG93BVFcxnnoHx5pvReEqP8VawZOiC8dZb5LPas4eWgVqsNJrMRolWZSXMJ56AMWtWWkTLO8FSYvXPf8J84gmgslKLlUaTTSjRqqiAOX062CefeC5a3giWrAzK5syBOX067QZqsdJosg/G6N7euBHm44+DLVxI5zwqppn6vypfLFu+HObvfgesXUsq7NEb0Gg0HYxhAIWFYCtWwHz8cWDNmmg58xSTehWxLDIRn3wS7OuvtVhpNJ0Bi/oksoULYT79NLBzpydLw9QqiWUBoRDMmTPBPvtMl4bRaDoLQpYsz8mB8eGHMF95hWK2Unz/p06wlJP9vfei25xduuigUI2mM5GTQzGXf/kLjH//m3RAtRVLAakRLCabky5dCvP55ymoLC8v9lkav6Ouo/peo2kL+fkUo/Xss8DKleQSStF4So1gWRawYwfM554D1q0jsUrRC9SkASVU9fXArl2UibBnD5n0+jpqkkXtHK5YQQbM7t0pWxq2X7AsasZovPMOjM8/J79VCk1AjccwRvW8ZbqUGDUKfOxYiCOPpOV8B9bz1mQwlgV06QLj3/+G8f770XPtpH25hIyCxNiyZTAnTgTbvJmUVZM51NcDjIGPHAl+zjnAQQdRq6cdO2DMnEl9IE1TT0Ka5BECqKuDGDwY9rRpwJAhSZdZTm0uoWkCtbUwXn4ZbNMmXYAv06irA4qKwK+/HvyuuyDOPBNi0CCIsjKIQw+lTPzi4qQHme9RS+BMPDIJxoDcXLA1a2C++irV1GrnxNd2C0u25DLeew/m3XfTskILVmYgBJW+7doVzvjxVNcoNzfa0olJy7m8HNY111CrtS5dMu+GiYd67x5UFkgZ7s9ZOazVIfsgND4nnpj5bXIJBoGuXWE/+ijEiScmVRc+1sJqu2AFAkBFBayJEykcv6BAB4hmAozRDSsE+LhxcK67jq6l24pSgrVkCaybbqIgwJyc2L+UeQhBY7SoCEKF3Pjt5pavhwkRnUDcLeYjETIOlG9RvQf13iyLrqcMM2q8JzvyfXIO1NWBjx4N5+GHqd9hgjqTGsFS1tWLL1IovmE0VhPV+BjGaLaLRMAvugjOhAlAScneSz5ZVNH44x8pcV0KWMYTiQBFRXCuuw7ioIM69iZuDik+TMgNj0iEvqouNsEgWG0t+R7r64GaGmDPHrCqKqC6mn62Zw9NSkrUZEBno4h1xPsOhwHDgHPXXeDnn59wg9b2C5YavGvXwrrppmhN9mxYLmQzLFqXm59zDvikSRBlZXuLFeQA37ED1s03gy1aFO0PmemEQkBpKewnn4QYNiz2p5mFI7s1B4NgDQ0U+1hbC7ZnD1BRAbZtG7B1K9imTWAVFVQtJRSicZCfT9c4neIlpAP+iCNgz5gB9OmTkJXVfsGSYQzm9Okwnn+efBvZMPtmO7YN1NeDjxkDftttEPvuG9+XYBiAYYB9+imsW26hQd6lS9PnZCqhENCjB/lSfvADev/pumHbSqyvKvZ8c0QiYLt3Azt2gFVUgK1ZA6xaBbZiBVh5OQlcTg6JV7qaFUciAOfgt9wC5/LL6X+2YmW1T7CUdbViBQLjxwObNukg0UxA1uEWxx8P5847IQYNii9WkBOSbcN89FEYf/5zdCmRDcQTrHifQSYjJ5x49yTbvh3YuBFs+XIY8+eDLV0KbN9OE1I6wpGEoGXswQcjMn06sN9+8S18F7GClZydb5oA5zD/+U8Sq2zZOcpmOCexGjECzi23kFhx3vyNyhjFYC1aRN+3cxtak2ZiHfTKBwZA9OoFMWIE+JVXwrnrLjhTp0KMHQsUFVHgsG17u/RnMr941SqYs2eTUCU5vhJ/dcokLS+H8emndC7Jf6ZJM0IANTUQhx0G59ZbIQ45pGVnp1wasKVLgQ0bon4OTWbDeVMBE4Jadf3kJ3CmTIEzZQpZnMEgWUBeYpqA41Bi9I4dSY+vxAVL7hyZn30GrF+vrSu/IwRQXQ0xeDCcSZMo1aYlsYIUrEgExvz5FFTq5Wyr6TiUBeY4ED17gp9zDu3eXXAB3edeipZhkHasXAk2f37SVlbiI5IxYNcuGB9/7L3pqGkf0rLCvvvC+fWvIY47LiEHJxgDvv8expIl9L2+xtmNsrw4hxg6FM7EiXCuuYb80g0Nsc9OHVIUzY8+SnpiTOyZ7qXCihW0VEjin2jSiJA943r1Ap8wAeLUU+lca5Hd8hobixZRZLteDnYeHIfGR7du4NdeC37llbTREg7HPjM1GBTgypYsAVu1is4lONYSUx3DAMJhmJ98QjN3EiacJs3U1QElJXBuugnO2WcnJlaQ1zgUgjFvHs2uekLqXAhB1lZuLpzLLwc/4wx6nMjYaQuWBVRVUYUX205YU1oflS5nO1u4kAayHsz+pK4OKCiAc911FE0M6a9oDXmN2bZtYMuXN2YyaDohtg0UF8O5+mqqrhAKtRh20GZUNsW8eRTUmjILSy0VFiwAtmyJhvdr/EV9PRAIgF95Jfill9KAaCmmzo1a8i9aRNfY9KbjiSYDEDKHcdAgSorPyUls0ksWxsjtsG4d2P/+R/83gUkygWcYQF0d7RxFIgn9UU0aYTI/kDHwSy6Bc9VVNMgSFSvIaxwMwvjyS/pb+hq3nUDAuyNdE4ncnHFOPRVi8OBWgzvbjNKWefMacw1bo+VnqA9n40awb76hDyzBtaYmTcjMfX7eeVR5obAwObFS13jzZmrLppeDbYcxoKYGbMOGth0bN4KVl4Nt2UL5f1VV5DNWzm/DVY0h4PHGlxBAWRn4qFH0uLUd5rZgUES+sXRpwsvCllNz1B987TWYDz1E5wK6KoMvYLK0cSgEftZZcCZPBppLZm4JOWsbr78O88EH6Xez9Rp7mZqj7pW5c8FmzqS/m2xKE5OhJAFZHiYnh0IM8vOB4mKKVO/dGygthejXL9roJZkJKlEYZTkYX3wB89ZbyT/qRU5pOAzk5MB++GGIH/1oryyM2NSclgVLbm1a99wD9s47ul67X2DRygvixz+GfdttQP/+bbsBAwGgvh7WHXeAffAB3STZeo29FizDgPHOOzAnTqSJI9kbXFkYTFZRYK6EZ8uimvvFxUDv3hAHH0z19485hgQt2YkqEQIBoLwcgZtuAlatorGRgBWUFDKIlV9zDZwbb2zMZVXEClbLNiVjVLxt9erGGUTTwTBGM2pdHcSoUXAmTmy7WKnrWV5Ou4OGrGapaTtdulCBuu7d6WsyR0kJHcXFdBQVUX39wkISi/p6Khczdy7VorvzTupUtXOnd/6t7t3JqvOqsoUhN3y+/baxv0BLNC9Y8hfZunVgW7d694FoksO2SaxGjKCUm5YqL7SGHCzGwoVARYUWKz+hrCvmKoucl0ci1qMHCdmWLTCeew7GBx8kvMuWFEKQxdOzZ9TqSzXqva1fTzW84JpI49D8OzQMwHHAVq4kx5/bPNV0DFxWXjj0UPBbboE47LC91vxJYRg0a8+fn5IGARqPEa5yyKZJ1lgkAkMFdHshWIxBdO9O/88LwQIJFNu1i4qBqqVwMzT/Dg2Kbmdr1iS85ajxECErLwwaBGfSJPCjj249mbkllAW9YQOZ43p3MDPJyaEVUHU1PW7hZm8TjDrfKGvcEwwDaGgg46iVPOXmfwJQjej16/VysKNRYrXvvuATJ0Icfzyda6tYQQ4SzsEWLqTCbtq6ylwcp31joSXUktRL1Fhcu7YxprA54r8SNfvK8qpasDqYujqIXr3Ax48HHzOGxKq90cdyOWgsWEBOfC1YmQdjJFTFxd5WDA2HW12qtQsmC0Vu2UINNNS5ODQvWEJQVdG6uug5TfqprQWKi8FvuIE6M6dCrNSEtG4dBQRblvezqCY1MJcvub4eCAbBhw8n0VL+rVShdKC6uu1+0kRhDGznTrL2WyD+KJXKzTZtosx9LVYdQ10dkJ8P55prqAszEkxmbg1pghsLF1KEsbauUosSlVQeaqIKhWgS270b4BziuOPgjB1L4RSpXhYyqQM7dtDfZh7pgHqP9fVkJHHe7P9qXrA4p+Wgly9U0zwNDUAgAH755eCXX04ik6qIZoNyuNiCBXR9tXWVOmTYCWpr6WvsIdtxtXjU1NBRXU1LpN276byqnFBcTDvFl18O5847gYMP9i5Oqq4uWsrYSx1glBPLtm5tUXPij1RGkdRs587oY036CAYBAPyCC6gCZLLJzC0hryX77juwFSu0fzLVqMDRHj0oeLRHj6ZHaWnTo2fP6NGrF6VX9e0L9OsHDBgAMWQIxGGHQRx3HMRPfwp+xRXgt94K56GH4Nx+O8TQoSSSqV6yqXGyeTNYOip4MGnNVVa26C/bOzXHtsmn8f33sCZMAFuyhG4YPQt7j5xlYNvgY8fCufVWGuSpEitEG4eYzz8P44kn6Fonm/OWqXiZmiMtEFZeTmV6hIyVUjde7A3oPu/+3pCBlAHq1ixycyklp2tX8lPl5zf5MykdG27kazf++leYDz9Mr83LceI45I87/XQ4Dz5I7zMS2Ss1p3nBWr8e1vXXkx/LixwiTVOYzA8MhSBOOw327bcn3B03KQIBYM8eWL/+NdicOdnT1TkRvBQshdeJ4ypQ2Ivln5tAAKipgXXrrWCffur9OOGcxv6xx8J+7DGyPm0bgRiRbPYVsGAQLBSKPa3xAibzAxsaII47DvaECSRWqXCwu5EDjq1ZQ8tBXYwx9aiywqk4Iq7WXOrwylflRo4TY/FiWmF5vRyEy9Lcs6fRJRKPvQVLvbBwOOqt9/rFdmaUWNXX0+xyyy3AgAE0YFM9MA1KtzK++ooSZg2d0O4JKrygvUdHYZrA7t0w3nyTHP6B9DUkYXV1LRpKewuWQgmWxlschwJDhw2DM2kSMHSod7MoY5S9sHAh/X0vTXxNZhIIAELAnDWLXAbpitFzG0otdOtp/pXYHuw8aJqikpmHDKHKC8OHe+NXQXRAsFWrwFav1stBzd5I/xv74gsqQhgMeu+Tc8MonArKwoozPpsXLC9meE0UIciyUs1OR46kc16IFaSZb9u0HNy9Wy8HNVGYbAghBNi8eTB/+1sKZcjLS/8Y4bK5azM0L1jpMAM7K1KsUFYG5+abqTSsSEHKTUtIhyb7739pUOjodg1kJVPLokDi99+Hef/9VDWhoCD9YqUsrDYJFuKbZJp2osSqpATODTdAJNPstK2o5eCKFVQuSC8HOzfKolJW1YYNMJ97DuZvfkMVE7p27ZjxoTYb2iRYHfGCOwMNDdTs9Je/BL/gAjrnpVghuhxk8+dHl4OazoXh6rhjWUAkArZlC9WgnzIFxvPPg+3Z0zGWlYK5ciabcUnpkZtO6uuBLl2o2elll9EF8lqsIAfCrl0wFi2ix3o5mP24BSogexoKAezaBfbttxTBPmUKzPvuo5xS1aGno8RK0UpIhxasdCEblPKLL4Zz7bU0iFqYSVKGChZdvpzMfb0czHyYK4XHLUruQwlUbS1YRQXY11+TNfXoozAnToT58MNgc+fSc4qKMmYS04KVDmSWPf/Zz+CMG0dpDukQK8jBHQ7T7mB1tV4Oeo3KA/TysCz6P+paysBjtmsXidPatTDmz4fx9tswn34a5t13w5wwAea998J4802wDRsoSbuoiP5eBrF3LqHjAKYJ9tVXsH79a2DXLjIXNW0jHAYiEfCf/AT89tshevVKn1hBxtZUVMC68Ubq7Ox1Tpif8TqXUC7xWX197E+SRy2NVN4g59F0nWCQBEqWomE7d1LmQlUVsH07dZ/ZvRts9+5oPTvTJJFKR5pNWwmHgYIC2A88AHHKKQDnCMRYflqwvIJF8wP56NHgd9wB0b9/esVKLhvYxx/Duu02GujJNvfMJrwULLlMY4sWwXjjDbrGbVlmxRMo2wYLBml3WVbzQDgMJpvpor6+aQ0p93LRzwIVixasDsRxSKx+8APwu++m/oHpFCvIGJtIBOYjj8B45RW6jjHZ750KLwXLkJ2f330X5qRJ9LdTNTkowXF/VYG/SpzcopQpAhVLAoLVSdcGHsM5zXrDhlH/QNXsNJ1ixWTSemUlZdzLG0rjMYEAxTGpjs2pOAoKmh75+bS0z8mh/6fESx1ZjB7BqYZzMt0PPBDOrbdSs9NUzuSJIgcu+9//wDZubOqk1XiLWzxSeWi0YKUUIahMzP77w7nlFvBjjiGhSrdYQS5RQiHaHayr02KlyQr0KE4VQqbc9OkDZ8IE8BNOIKFyUtzJJBHUjFxZCbZ0KX3fFgewRuMztGClAiFot6ZHD8oPPO00EomOECtIwRICbOlSKnEd65TVaDIULVipQOUHXncd+Lnn0vKrhQROzzGMaLBoXZ22rjRZgxas9tLQAHTpAueqq8AvvpjEoSPFSi0Hv/8ebPFi+l77rzRZgh7J7UHlB156KfgvfkFbzB0pVoguB43Fi8E2b9bLQU1WoQWrraj8wPPPh3P99dH8wI7GNIFQiDLwGxr0clCTVWjBagvhMGDbEGedBefGGylIMN1R7PFQltS2bTCWLtWxV5qsQ4/mZIlEgHAY4pRT4EyYQJ2Z/SBWkILFOdW9Skd7cY0mzWjBSgbbBoJBiJEjqcuNanbqB7GCXA6Gw7QclP41jSab0CM6UWQyszjySDi33QYxcGD68wNbQllSmzfD+PprvRxsCZUAbsqKBqk4lDWrfYaeokd0IsiUGwwdCmfyZIiDDuqY/MCWcC8Ht27Vy8HmUGEeqvW7HadFfFsO9ffUJOGXiSzL0OVlWkOl3AwYAPuuuyCOO67jUm5aIhAAGhqoocAHH9A107N9U2wbyM8H/9GPIPbZh86lSljk5MDWrIHx6ac0RvTnnxwJlJfRgtUSKpm5d284d94Z7R/oN7FiDLAssFWrYN14I7B5M10zbWHtjRAUkqIK5aUay+q890t7SUCw9JKwOdQysLQUzoQJEKNH03m/iRVkKg7n1CR12za9HGwJJnvydelCwpLqw+rEBRLTgBas5mhoALp2hfOrX0GccQaJgO2DwNB4uEvJhMPa2d4aqXS2xx56GegpemTHo6EByMmBc+214D/7mT9SbppD+U7WrQP79lu9O6jJavTIjiUYBEwT/IorwC+9lMx8v1pWiFkOfv89zfKdbTkoYjrMaLIWLVhuwmFACPALL4RzzTVUO9v2UWBoPAwDaGiAsWBB0231TEeJkBIitTOrDplxgHCYnOjqCAbpZ36+Zpo2kyWjOwXImBx+zjlwbriBiv/7XazUcnDtWloOGhnQaCKeELnFqCUhUkcoRO+zoADo3h1in30ghgyBOPpoiEMOofN+3BzRtBsd1gApVqEQxGmnwb7jDqCszH+BofGwLIBzmDNnwpg2LepM7ijcQ0l9r8QJMT334v3MNGmsqY4wOTkQeXlASQlQUgJRXAxRUkIdi+VjFBfT165d6fccB2zePFjTplFj0UCg8y2RM5UEwhq0YNk2pdycdBLsu+8G9t03M8QKMli0pgbWpElgn3/uXVfnRIUo9lA/M00gL6/J9r8oKCCxKSkB3MLj+oriYnpeTg6FIahdOEP24jNke6tY6uthTp4M46OP6Hf1zl1moAWrFRyHAkNHjIB9773A4MGZI1bypmWLF8OaMAGorEz+OjW99HuLkXA5st0ipL43jKhFJA9RUNDE+kFJCYTbIioqArp1o+epeCjTTEyIFPFei/pe7uiad94J4+9/14KVSWjBagFO/QPFYYfBnjoVOPzwzBEryOWg48B88UUYM2ZE44AU7ssa+71bhJoTJLcQuS2ibt2iX9XyTAlTSQlEfj6JkBIiy2q/EKnHrSEj/lFZicCNNwJLl9Lrb+l/avyDFqxmEAKorYU44AA499xDbcuV4zdTCASAPXtg3Xwz2Jw5tORCjJ/IfdMrIQ4E6CbOy4NQolRU1ChAjT4iKUyNy7auXUm43ELktoxaEoXmhCgREUoGKYzGnDkwb7kFqKlJXbt4jfdowYqDoGRm0a8f5QeefDKdyySxUsvB//yHcgerqkiw8vKailHXriQ23brRckz5i+TXxmVbXl58ITJbSfGJFR+vhChR1HLw0UdhvPyyXg5mGlqw4lBXB/TsCef228FPP51ufr9GsTeHdKyzzz6D8eGHEKWlQGlp425aoxgVFJAQudNG3FZRczQnQh0lRImgEsBXrIA1fjwlgOfmxj5L42e0YMVQXw907Qo+aRKcn/2MbuJMEys3wSBZhu4dtNYsingi5GchShRZXsd64AGwt97S1lUmkoBgtTDNZhkNDUBeHvi4cXDGjs18sQIouLWkhCLyAwGympQvzl1Uzn3YdjRIU/m5Mp1AABACxt/+BvbPfyYm3JqMpHMIlsoPvOoqOBdcQLNvposVZAyZW4iUGGWLECWCXNoan3wC87nnaMmvHe1ZS/YLVjgMAOCXXALnssui+YGazEdtPixbBnPGDOoUlJfX8kaBJqPJbsFS+YHnngvnl7+kHTG/5wdqEoNRwwe2cSPMxx8Hvv2WJqOWNhM0GU/2Xl2bWnLxn/wEzk03Ad27a7HKFtSOYFUVjBkzwL78ksRK+62ynuwULJVy86Mfgf/610CvXlqssgUVzd7QAOO556jhRiDQNMpfk7Vkn2A5DgWGjhwJ55ZbqDuKFqvsQQqT8de/wnjjDTqXLWE3mlbJrjgszinlZvhwOPfeC3HwwZmVH6hpGYuqqRqzZsF86CFg506qfZUMQjYXsW3/O+fdr0+Ipo8NWftMHa0FA2cCCcRhZY9gCQHU1EAcdBCcqVMhRozIvPxATfOoHcE5c2Ddey+wcSOJVTKi4zhUUWLkSIg+ffwX/uEO5FVjV24csVCIYgkbGihHMhhsLHLI6uspnIPz6OdhyjSrTKoH1mkES8hk5v33h3PXXRAnnKDFKptQYrViBcy77gJbupSCZpO1KEIhoEcP2A89BHH44f4SK4V6TW7hEgJMBfuqeLtQiCzF2lqwPXuAqiqwykqgshJsyxbg++/Bdu8Gdu+m3zNkKSA/C1inEazaWoiyMjhTpkCcfjpdaB1rlR2oHcFt22Deey/Y7NkUa9UWJ3soBJSWwp42DeLII2N/mtkoEQsGwerqgOpqsG3bgA0bqIT26tVg5eV0PzNGeZaBQOxf6Vg6hWDV1wPFxXBuvRV87FiaSbRYZQdqR7CujiowvPYaRbG39UZTFtajj1JJoUz2bzK29xGPcBioqQHbvZtawS1dCvbf/4KtWgVUV0drnvmBBAQrSZvaZzQ0APn5cG64AfynP6V1uxar7MGimvXGSy/BeOcdur5tFatsw+3ncqdouVO1OCeB79ED4oADwE89Fc64cXAefpg2pc46i/yAe/Y0ZoT4ncwVrGAQCATAr7kG/LzzGmshabIEFb7w3nsw//QnuqH8YglkAkLWeHOLGOdUcmjAAPCzz4YzZQqcBx6A+PGP6Xdqa2P/iu/ITMEKhQAA/LLL4Fx6Kfk0tFhlDwZVMGVz58J86ilyS+Tnxz5LkyxuARMCoqwM/Mc/hnPXXXAmTAD69aNloo+XyZknWOEw5QdecAGcq66i0r16GZg9MJkjuHIlzOnTgfXrSaya89Fo2oZaRnIO0bcv+M9/DvueeyCOOIJCJHy6w55ZghWR/QPHjoVz/fU6PzAbsSyw7dthPPEE2JIl5GPROYLeoayuLl0gTjgBzt13Qxx1FG1m+dDSyhzBsm3KDzz1VDg33kj5gY6jxSqbCASA+noYv/89jNmzyWfVlvAFTfKoZeKwYXB+/WvggANoU8tn91dmCJYj8wNPPBHOpEkQ/fpl9pa0Zm8sCxACxiuvwHjzTfJjdeniuxsmq5E7i2LECDjXXkvBuT7bPfS/YKn8wGOOgXPrrRADB2qxyjZUjuA//gHzj3+kTRXVtkyTXqTvio8ZAzF6ND32kT/L34KlUm4OPRTO5MkQBx1EQqXFKnswqZUY+/JLmE8+SR2sk01o9hOxwZztOToKxwEKCihcqGdPX/mJ/StYSqwOOIAsqyOOiAbKabIDxgDDoBzBxx8H1q2jZUhH3qztxZIt1VJxBALxj2RzKJNFGgT8sMMohclHvmJ/puZIscI++8CeMoUC23R+YHbBZNrNtm2w7rsP7KOPyLKyyJflCV6m5kiriG3YADZ/Pv3dZHc3pYA3ilWXLtTkNi8v2p27e/em0f5exR9Ky9d4802Yv/kNnbM83gBJIDXHn4JVVwd06wbnttsoP1CLVfYRCAC1tdEcwZwc753sXgqWDHY13n8f5tSpNF6T7d4jRU+o+lZuSys/H+jZE7ysDOjfHzj4YPDDDyeRT+X7UMgJhX3zDaybbgIqKuj9eGn9JiBYHtuWbaCuDigshHPjjeBnnUXntFhlF5YFOM7eOYJeilU6YIzGal1d246aGqqysHs3WGUl2LZtYJs2ga1ZQ0nLs2fDfP11mE8+CWPqVFj33w+2aBF9fslac60hr4Xo04eq9nJ/1A7zj2AxRsFqOTngv/wl+Pnn00XwyuTVdAyW3BF8912YM2fS9c2mHUHLImuooIC+JnMUFESPwkLK4igqoma53brR45wcIBymygtvvAHzN78BW7w4Wnk0lQhBr6tXL/peC5aEMQpSU81OL72UzE8tVtmF8ot89hnlCO7Zk9k7gs2hbu5UH8rvl59PIpaXB7Z4MYy//Y2Wu14IlmlC9OhBf1towSKCQYBz8IsugnPllXRB9DIwu5AWAPv6axjTpwPl5dkpVulACZh0yhvffEPi70U4BGNk5WnBkh+GrEvNx47VzU6zFUYJzSgvhzl9OtjXX7etxLFmbwyDKizU1cX+JHUE/FNWuWNHTCQCNDSAn346+A03+C5ITZMiLAvYvRvmM8+AffGFTmhONe2pwpoIqd6BbAcdJ1gyP5CfdBL4xInR/EAtVtlFIACEwzD/+EfytXh9c3UWGKN7JRike6e4mM6n+v4Rsi0a576wiDvmFXBOLbmOOQZ80iSIAQN0yk02IgMNjbfegvHKK3R9c3JSf1N1BpR/Si3NwmHqy1hYCD5mDFmtqb5/pCiynTt9k2GSfsHiHKiuhjj8cMoPHDqUzvnkA9GkCBm+wD7+GOazz1LmQn4nqRoau7uX7KEmb5V4bNvRfoS7dtERCkEMHQrnppvAf/xjEpdU3kNKHMNhyu/0CekVLCGbnQ4ZovMDsxlV4njJEqoaunUrWQA+cdx6SjhMO3a7d9PX6urEj5oaOmpr6aivJ6GS9exF794QhxwCIX2+zm9+A37llbSB4dWuelUVtQvzIs6rDaQvNUeKFfr3h33HHRR6L3TKTdYhY4XYunUw77kHbO5cuqH84GRPR2rOV19Fl7/SygTk5xLvq0JZNIYBoVJycnJIqAoLgW7dIHr2pADSsjKIvn2jv+tFvKIKQ/n0U1iTJ5NwJptqlCwJpOakT7AaGoDu3al/4Nlna7HKRqRYYccOWA8/DDZrFi0DvUxoTgYvBQvy/YdC1Im5JWGK91h9NYxoLqFKgG5O7L0QKoVMnzIfewzGn/5EGtDc60gVCQhWemy8cBjIyYFz7bXUP1CLVXZiWUBDA8wXXwR7/3262fwiVulAUCqL6NuXcvD69KFlnPsoK2t69OpFR8+edPToQVZUURGlLJlm1K9lx/Qf9Apl7W3ZAmPu3EbLzw94/yocKnIvTjwR/Nxz6c1rsco+LNn09PXXYbz6Kg3wzrgjGCsqqThsO70hP9KqMT74gLoWdZrAUSHoA+/ZE87FF1PypnawZx8qR/CDD2A+/zylWummp5mJ2jBZvhzmu+/S/er1UjAJvBUsuQPIR42iHUF1TpM9mCY5ZxcsgPnEE8D27Z0nfCHbYDKFavt2mM89R9aV1zWwksRbwXIcoLgY/NRT6Y1r6yq7UDtJa9ZQiePvvsv8EsedFUNWOt21C+bzz4N9/HF6HO1J4p1gCQE4DsTAgRCHH06DWFtX2YOcjVlFBcwZM8AWLqRYK584ZzVJEAiQMG3dCvOpp8gHyZj3YQxtwLvRxalCoRg4kGr3aLILywJqa2G88ALVY8/La0zF0WQIliy/DIAtXkzlqv/6V7p38/LS5+RPAu8Ey41KdlVdP9p7qMC62MOUpWJVVK50IDYemtRgWYBtw3j1VRhvvEGfuQ9nY00cDCN6H8mmGcaf/gRz6lQY771HP8/P96VYwdPAUblDKPr3Bx83DmL//WmgKyFxC4v6PuariHfer8IT7wKrc+6ftfS8TEBeC+Pvf4f5wAOZVTXU68BRP6JiqNxL9UiESiwvWQL20UcwFiygNKCuXen6dtR4TCBw1DvBUkQi1KKorAwIBEiEYq2iWEtJmaqxz1FRv5ZFf8eU0cCxfyPmsVDn3AKpLmQ8UYwVUvl9YwRy7N9pK6FQZll/8r2zuXNhTp0KtnFjZjnZs12w1LiMdz2CQbCKCrCNG8GWLAG++grGt99SDmN+PoWhdJRQKXwhWACpdygUe7bpB8tkfR91LvZDdz9uTlxiH8cTGvfzYkVSiVuiR0A2tQwEoqKofqb+jzK/1WPLgmAMKC6mfDD1MyM9q/M2Iz87tmoVzDvuoEFfVLT3dfIz6RCsVExAsb/f3D3RHJyDqcoOVVVg5eXUeWflSrDVq6lll22TUOXkRO+9jsY3ghX7QTf34SR6XsQpydHc+eZ+Ho9YAY2luXOxQhgrkO6vnEMwBn799ZSmZEorLd7f9gtMJjRv2UIJzZ984p+E5mRIh2BZroRnL5CZI4hEwEIhCtKtq6Nc3epqGFVVJEgVFWDl5cCWLWCVlbR0d5zGOvCN1665e6Ej8I1geU17B0hLF625n7nPx4pjPIFUR10dMGQI7GefhTjoIG9umlQixQq7d8P87W/JyZ6bS5ZhpuGlYMlJh1VUACtW0LlkrWb3OFFll2SqjxEO00olGCRxqq8H6uvBqquBqirqZ1hfHy1Po9LfDJkipQJA/WJNxaPTCJZfiRVSmRfm3HAD+PXX0zm/51UGZInjF16A8fTT9J4ydTx4KVjSsjb+9S+Y999Pf7stoq5uRxkWBMdVxC8cjo4X96QI18SiXBVKnPwsULEkIFhJTgGapIidMcNhiP3286ZCpBeYtGNk/O1vMP74R3oPmSpW6SIYpAqdO3bQ12SOqioqe7xzJxUArK6O+n+FoM/e3WC1uDjaZLWkhH6Wk0PiqSbLTBGrBNGClS6kOPFTTwUGDowKmV+RPrfGpqc1NTpHMBEsK9q52d3JOZEjthN0Xh4JUE5O080ZZTkp3BNjlqMFK11EIkC/fhCnn06Dzs/WlVzesG++gTljRrTEsSYx3ALS3kPTBC1Y6UD6SvjJJ0MMGuTvwchkjmB5Oczf/Q5YvpzEKtYfp9F0AFqw0kEkApSVwTnzTDLt/WpdKcdtVRXMp54C+89/mm6BazQdjBYsr5E7PPyEE4ChQ/1tXVmyxPHMmVSPXflONBqfoAXLayIRoLQU/Kyz/F0TzKKmA8bbb1PXF8gW6BqNj9CC5SXKuho1imqC+dW6ktH2xuzZ1PS0oYGWghqNz9CC5SW2DXTvTtZVbq4/rSu5Vc4WLYIxfboucazxNVqwvEJaV+KYYyCOPJLO+c26UnmP69fDfPxxSozVO4IaH6MFyytsGygshHPGGSQCfrOuZPgCtm+HOX062FdfkWWVbP6bRpNG9Oj0Ak5NL8VRR0Ece6z/8rlU+EJNDeUI/utftGS1dIljjb/RguUFstaQc+aZlPPlpLEJZiJYFhAOU9PT11+nx3pHUJMBaMFKNUJQkvNhh0GMGkVLLD+JlUpo/te/qOlpONy5EpoZi+6Amq4Ci+09VF0z9Vn66ZpnEVqwUo1tA7m5ZF116xYtE+IHVI7gl1/CmDGDSgd1pvAFRq3m2KZNYOvXU13z9etTc6xbB7ZuHbBtW/R/aVKOroeVSoQA6ushhg+HPWMGUFZGAuYHwZJVT9nKlTDvvBNs2TLaDOhMTnYhANOE6NaNfHZeUF8PtmsX/S8tWsmRQD0sLVipJBIBOIczeTL4JZfQgPXD7qBysm/bBmvq1GiJ484kVgohqL6UV4UTAwF9v7SVBASrE45Yj5C+KwwZAn7yyeTTSFU1y/agxGr3bkpo/uwzWgZ2RrGC/Dxyc0mwvTi0WHlKJx21HmDbgGmCn3Ya0KePf3xXKqH5pZdgvPtu1Ems0WQgWrBSgaCmsRg4kMofW5Y/rCtLdmieNQvGSy/ROR2+oMlgtGClAscBGAM/9VSIffclAeto60qW0mWffw7zmWeoW09urnYEazIaLVipIBIB9t0XfMyYxjItHYraEVy2DOa0abTVrhOaNVmAFqz2IsMW+MknQxxwAJ3rSOtKihU2baKE5lWryMmuLStNFqAFq71EIkCfPuBnnEHO7I60rlRC886dlND85ZdkWekSx5osQQtWe5DNJcQJJ1AXZ8jE547CsoC6OhgvvADjgw/Iwa7FSpNFaMFqD5EI0KuXP8ofBwLU0vz112H+9a9kbekdQU2WoQWrrTjUQlyMGgV+6KF0rqOsK5XQ/O9/U0JzKKQDGDVZiRastqLKH595ZseWP1YJzfPnw5g2jdqc5+drJ7smK9GC1RY4ByIRiGOPBVfljzvCulI7gqtXw5w2DWzjRh2+oMlqtGC1hUgEKCoi6yo/v2OsKyVW338Pa9o0sCVLOneOoKZToEd3sijr6phjwI89NnounajwhZoaSmj+5BNd4ljTKdCClSzu5hKFhR1jXVkWEArBUAnNlqUTmjWdAi1YyaCsqyOOgBg5srGCZVpRHZpnzYL50kv0//WOoKaToAUrGRwHyMkBP/10oLg4/WIl64azL76A+fTTQHW1d5UzNRofogUrUTin5hKHHgp+4onk3E6nYKnwhWXLYD7+OLB1a+eqx67RaMFKAs6BQICsq9LS9BboU072zZspR3DlSr0j6CdUOSHO6ZBBxbDtxA71fPX7fihP5FP0iE8EVf74wAPBR49Ov3VlWcCuXbBmzACbO5eWgTpHsGNQwuQ4FN4SDtMRCu19qJ+5nxN7rrXfVYKWzgnSx+gmFIkgZ0JnwgTwq65Kb3OJQAAIBmE++SSMmTPpf3f265Fu3CLltoBMk3aK8/OBvDzqxtOtG0R+PnUk6tIF6NIFwrIaCyo2/j3HAYtESPRCIeq2U1MD7NoFtns3EAxS0cX6evqfjDW6BRqPbMtmSKAJhRas1hACaGgABg9G5IkngAEDGmtgeU4gANg2jL/8Beb06TSItd8qfSiRsm36Pi8P6N4dYr/9IAYMgOjXD9hnH4hevSBKSki8unSh66aW64w1LyxK+JQgKvGqqQHbuRNs+3Zg82aw8nLqe7hlC92P4TBZ3aYZFa9sQAtWClDW1fXXg193HQ2SdFhXMgjU+OADmA88AFRV6UJ86UKJRyRCn/l++4EPGwYxfDjEQQdB9OkTrTNmWa1fk+Ymt9Z+zy2YNTUkXN9+C7ZkCYyvv6aNF9uOlhHKdOHSgtVOBPWwE/37w37ySWDw4PRYVzLthi1YAOuuu4B162j2bm2Aa9qHEirbpqXdkUeCn3wy+IgRQK9edB+4byC3Xyn2a1tR11hZZrEWmm0DoRB1r543D8Znn4EtX05LR9URKVPHSQKCleGS7DHSZ8FPOQXYf/+o+e4ljHYE2Zo1sB5/nMSqoCBzB2GmYNt00+fng595JuyHH4b98MPg555L115VwLDtqPXlxc6ee4morCsloo5Dk1lBAcTQoeCXXQZ72jTY990Hcfzx9LP6+vSsADoILVjNIWTrrr59wX/yk/SUP2ay6emOHeSz0gnN6SEYBMJhiGOPhX3//XCmToU46SSgqKipSDlOakSpLbhFTL0WywJKSyHOOAP2I4/AmTwZYsiQxveTjeg7oTnkzMlPOgkYNCh1M2hLyBLH5rPPgs2eTb4JndDsHUKQRVJQAOfqq2E/8gjEmDEkVG5h8Pq6twXOo0IKAD16gF9wAexHHwU/+2wS2mAw9rcyHi1Y8VDWVVkZNZfIyfHeupI7guZLL8F4802yqnRCs3coserTB/bkyeDjxgF9+0avPU9jnF17UeJqmsDQoXDuuAPOddfRMrahIfbZGY0WrHhI05sfdxzEwQfTOS9nWcsChIDx97/D+NOfaPDpHEHvUGLVvz+cKVMgxo6lm1v5iTIV9fqLi8GvvBLOjTfSZk1Dg7fjN41owYqH7Sp/nJfn7SCWAYDsP/+hhObdu7VYeYkQtFQqLYUzcSJtqFgWTRLZcFOrpWJ+PvgFF8C55hpaIWSJT0sLVixyZ4aPHAlxxBF0zqvlgdoRXL6cOjSXl9NMr53s3hEOA126wLn6avAf/Yg+a+UHyhaEINHKzQW/+GLwc86JhmxkOPrOiMW2yaQ+6yxvyx/LHUG2eTN1aF6+XIuV16jJ6LTTwM87r7E1WlaiRKuwEM4vfgFx5JEk1l5NvmlC3x1upDnNR4yAOPro6LlUo8IXqqupxPHcuXsHJWpSi5BBwAMHwrniCqBrV+8mI7+gQiH69aP3XFKS8QKtBctNJAIUFpJ1VVjojVhBOtltG8Yf/gD23nv0WDc99RaHMjj42LHAkCHRmzkdxEatx0ave4kUZTFqFPjJJ9PjdL1vD9CCpZDWlTjiCIgf/pDOeTEDBwIA5zBeew3mK6/Q/+2sqU/pgsviiwceSGEq6cgHVVZ0IEBf4x2BAL0Wr8VLOeHPPZdSjDJ4g0ELlkI5Kc84w7vyx3LJZ3z8McznnqPyIXpH0Hs4BwyDapn17k03q5c3rBIpzilh+csvYbz/Poy33oLxzjsw/vUvsEWLwCoqyGepBMwr5HsVhx5KeZEZbGXp5GdE43LE0UfDnj4d6Nkz9Wt9ldC8aBGsu+8GVq+mHEHtZPcW6btCWRnsGTMghg2jyckLwVJWVTgM4/PPwT7/HGzFCmDnTjBVjE8+R+TkAGVlEMOGgY8eDXHMMfQ3Uj3uFLKaA5s1C9bUqfRa/BaYrJOfE8RxgC5dyLrq2TP1s48KX1i3juqxa7FKH1wGAR9yCMQBB9A5D8WKrV8P8777YEydCuPtt8G++QZs2zZg505qGrJnD1BVBbZlC9iiRTD+/GeYt90GY8YMisFTtbRi/V3tPZSVddRREPvvT4KV6nGeBvQdI6j8sRg6lJySSLHvislZt7ISxowZYAsX6oTmdMI5WTSHH07Lby9uUnmN2XffwXzgARhvvglWWUnXPS+vsSJpk0OdYwysvBzmCy/AfOwxEi1VZyuVh7JUevemzyKdmw4pRC8JpQPSmTAB/Mor6VyqBEuJVSgE83e/g/HyyyRU2fx5+o1wGCgqgv3gg1SBIdX+GyYbhFRVwZw6Fcb770dFyWXZNAuTvS2DQWpycvbZJCjqfCqRr8eYO5e6havX7hcSWBJ2bsESVP5YHHgg7CeeAPbbL7U+hECABsiLL8J86im6INrJnj6k9YyyMtiPP06ZC6n2X6lJ6fvvYd1xB9jnn5MoqmUdov0kG88ZcWqyM0ZjjzHvK8sKGVSays8hFWjBagVblj8eNw78+utpENl27LPahkWlc41Zs2A++CB9jgUFsc/SeIlyuO+zD+zp0yEOOcSbG1VaLqy8HGzZMrC1a4EdO2hZWFlJ1pPshMMistNOKBR9Lczla1LR6ErUTDNqBannxCOZ96R2Mf1GuwRrwQISrJ07s1OwBCXBigEDqPzxAQekbjCrHcF582hHZsMGXeK4I1AWVu/esKdN83aHUIkLQOEqwSBYKERi5eqAwxoaqHpCbS09rquj7+vqwKRDHrW19PsNDfR77hIxKgyiPTFcXrz/VBAOA4WFJFijRycpWAsXkmBVVWWnYDkOEA6DX301nPHj6eKnwrqSSwS2ciXMu+4CW7KExEo72TuGcBgoKaHifCNHkvWSat+QgkmfUGsiIqTDW1r4sKkQH1OWVzBITSeqq8lgkNYaq6gAtmyhXcadO+m9GbJuWk5O6//X74TDQNeu5G+UUfmJC9bixbAmTCCTNtsES1pX6NePWncNHZqamVeJ1bZtMO+5h6qG5uf70/zuLEi/kHP77eD/9390jVK1qZIo7iWf+3EiKCuxoYEsrtpaYPt2sA0bwNasAVu1Cti4kZafjkP3aqaKVyhEGySPPAJxwglxBav5aT+bLQI5y4oTT6SloEhB5LMUK9TWwnjmGbBPPyUHuxarjsUwyHf0v/9FneHpRllUjquFfUQ2soh32K5uzwAJUEkJRJ8+EIMHU17gRRfBuflmOA89BOeRR+DcfDPEKadQM9eaGlpKemVJeomyUpuh+asnncYpuZn9hIiWP3bOOIOSjlMx41qUimH+6U8w3n2XHuuE5o7HpAhvY/FisPXr6ZzfrQ+3wMUTNy47QZeUQOy/P8Txx4NfdRWcqVPhPPQQdSffd18SrkwrkWwYLd43ewuWEifVnDHbkANBnHACxNChdK69giytKOPNN6nEsU15iRqfYFnApk0w/vY3uv6ZbvXGChnnQG4uxD77QJxwApwbb4T9yCPgl11G/tPq6syxtgyjxXtnb8GSiEAAogWly0iEjD8pLaUSMrm57beupJOVzZ4N85lnKPVCt5P3F/IaGbNmkV8R0UkmK3BkEwolXl27Qhx1FJzx4+FMnQoceihZW+0d616ijAbLivrM4xgSzQoWcnNJnbNpScipTKwYNQr8sMOi59oKoyBAtnQpzCeeoB0cHb7gPxijm6CyEuaTT4J99VXU55htKPFyHKCkhJrCqkardXW+Fy2Rn0+J4c3QvGDl5QHdu2ePWCnrqls3ai7R3vLHasBv2ABz+nSwb77RHZr9DKMIcrZyJcxHHoExezady+TW7i0hJ2cIATFsGHUHOvZY6hbUnknaK5Rh1L073ZvNsLdgqV/MzYXo0SN7LCxBznYxYgT48OF0rj0XzrKAnTupxPG8eSTw2ThjZxOmSaL19dcwH3yQapJt20bXTVVJyDZsqsoghgyBM3EiMHAghQ/47Z4WtNEgevSIZoTEeY3xr5AQdHG7d4/uFGY6NhXk52ee2f563oEAEA7D/MMfYPzzn/RY5g1qfIwQJE4FBeSEf+YZWHfdBeOdd4Dt22nMq2sZm+uXyTjUvVocdRScCy6g95eKIOlUou6dHj3oGjVzLzUvWIYB0acP+bKa+eWMQfmujjoK/Ac/iJ5rC2pH8NVXYbz6Kn02Lay5NT5Djm107UrxWZ99BvPRR2FNmQLzxRfBFi0iB7UpS7woAVNLR3VkGlKg+JgxVBcsFYHSqUQIoEsXiLIyuj7NvLbmBcs0Ifr3p6VOM7+cMcgwA37WWdQ5pK1ipXab/vlPmM8/T05MvSOYueTn0ybJrl1gn30G46mnYN59N6y774bx+9/D+PhjsNWrqUYV5GSlDreQBWQysd/FTAigVy+I4cPp+7beB14gBJCXR5pjms1qzt6pORFZ4sKygO++gzVuHNjmzZkb7s85lZA59ljY06aRydmW2UUGILIFC2BOnQq2Zg3N0pn4mWiawlw1qdT4z8uD6N6dKtD27QteVgaUldEN360b0K0bREkJCV5eXovBjs0iRONyLS3IZa7xxhswH36Y/nfAB2WShQzmLi2F/fTTTapqBGJeX3zBgvTT7NwJa8IEsAULSLAy0SkpB6Bzxx3gF1xAAzNZ/5WqvrB6Ncy77wb77391QnM2oiaf2KBMVSEhJweioIAss/x88vGWlIAXFdHkVVREFnxhIaC253NySMxyc+n3c3Lo+9zc+CLnTslJNQaVrGGffgrr9ttphRDvNaQbzqln5LBhVJeurIw+eyAJwbKomL75wAMwXn+dPuBMi3yX1hUOP5ySnHv3bpt1FQgA27fDuv9+sA8+IKdtC45BjQ9J1hJWz1dLJ0fmAapDCZn7UM0lcnOjy8SALAOTmxsti5yfDxQUgBcUkOiVlUGUlUEMHAiUlrZtUk0ENfHOm0eVWGpq/CFYjgM0NICfcw6ce+6hzyhpwZLWg/HKK1RrGvLGzSTkDMknTYJz5ZVtGwiBAFBfTyWOX3mFHufkaLHKJAR1RWpc7rWFeL/HeVTQOKcbzZQ9D9V59Ty3w17tQBqUNycKCig6fcAAiDPPBD/1VBpnyY7V1lAW1pw5sG65hSo/+EGwZLK3M3485UGa0VJPiQsWk51e5s+HNXEi5SN16RL/wvkRQeWPcdBBsJ98EmLffZO3rqQVZbzwApU4tm3tZM80RDRER+TkREUmFah7QfrAWEUFiWK8CU3IeMbYQ1lrwSBQWwtx9tnkay0qarQyUoYULOP992Hecw/FY/nBCAmHgfx82L/9LZWVURNAUoIFaV1UVMD61a8okjs3N3P8NjYVRuPjx8O55ho6l8yMJXd9jHfeIQflnj1kymeKYGsI2wYsC/yXvwQ/9ti9hSQVSMEyZs+GMXMm/c+uXelnzf2/GLFDdTVQVARn8mTq0KwstVQid9/M556D8fTT0dCNjkTIyr9DhsB++mmgX78mQp2cYEk/lnXffWBvvZU5fixlXR1wAOynnoIYMCA560ruCBpz5sCcOhXYuJFmPE3mIScu5+abwa+9NvanqWXXLhKDV1+lUIiCgujueuxEpywsVTK5Xz84114LftFFZCjIJVFKke4Na/JksH//2x/3s/Qz87PPhnPvvU38V4gjWC2bS5xTg9Fhw+iDV2tyvyNfJz/1VIrrUIMjEdQ6/9tvYUyfTmJVWBj7LE2mYBhk/cydS41AELMLmKrDcYBu3eCMGwfnttvAf/hDmvD37KEyxzt30v/ftYvKju/aRVZVYSH4mDFwpk4Fv/hicrt4IVZKMDdvpiqlclLucBxqYowENaZlC4vJeKwVKxC44QbKu2qhVo0vkCYm+vUj6+rAAxO3rtT73byZrMpPPtEljrMB1dzgsccgRo1q4iNJKWr8AGCrVoEtXgz27bckErt2kbCBKoiK0lKgf3+IYcMghg8nHyvkRpEXqKDnl1+G+eij9Fr94L8KhYCePcnPfNhhe92rsRZWy4IFaUbW1pIZ+fHHZLL5QZmbw3GAYBD8iivg3HJLkx2HVgkEgD17YD76KIw33ohuT2syGzUmLr4Yzh13JDcm2oKKegeomURlJYUQuAQLRUUQPXtGN3F4G3awkyEQAHbvprhKlazf0fexXA6Kk06C/dvfxt1oiBWs1l8x50B+PjksvdhqTSVCFuzv04eSnC0qW5wQ0m9gvvQSVaYMyJQLTeajdse++AJs5cr4PqVUopacQkTDFYYNgzjqKDoOPTSa9sZlGRgv7yvpp2Lz5oEtW0bjuqPFClJbTBN8xAhyuyRwr7b+qjkFyPGjjwZ69fL2g20vcpbiJ55IS0GRYL6UMuPffhvGSy/Re/T70leTOIyRn2TzZphvv00CkQ5ncyK+snTcT4YBVFXBfOstim73i4vDtoGePSGOOabR19garQuWWjHutx+1+lZxI35EfgD8zDNpgCbyOuXans2eDfPpp8kRqmOtsg+1mfLhh7QkYi13Z8ka5Hs033sPbOFCf1lXtg1xxBEU4Y8WQkBcJPbKHQfIz4dz0kl0M3u5/m8r6gMYNYqSJxOxruROCVu2DOaMGWC6xHH2whhZzZWVMF98kcpZq4jzbEWJ9OLFMP7yF3KX+MXN4ThAXh6ck0+m8I8ELc3EBItTaoEYMYIqFqr1uZ+IRIDiYjhnnUU7e62JFZP12DdsgDltGgXGarHKbqRosa++ItGqrfXP8ijVKAtyyxZqjrJhAxkbfhjfQlZnGDiQNIXJ4NkESEywIP9Jr17gJ59Myp2gIqYF6bgUxx5LtX7UueZQ2887dlCJ47lzSeU7wxKhs2NZgGnCeOstGH/+c9Tq8MONnCoMWV1ixw6YTz8N9p//+CtLRWoHP+kkqsyQhPGT+DtwqIW98+MfR8Pnk/hHnhKJAIWFcH7608R2GywLCAZhzpwJ9o9/kL/LL6ayxntyc6kSyYsvUh9J5Yj2yw3dHkwTME2wbdtgPvVUtKmvX8a3sq722QfOmDH02pIwfhK/QkJGiw8cCH7iif5xvkvrih99NO02oJWcQUsmNL/+Ooy//pVm1njJqprsJj8fqK2F+eyzZGWXl9PN7pcbO1mYDAQ1DLBvvonGEkIKtF9w7eRj0KCoriRI4oIFKQSBAPgZZwB9+vjDyrKpggI/80yguLhlEVU7gh98QB1T6uv1jmBnpqAACAZhzJwJ88EHYcyZE10iZopwKaGyLKC6GsZ778G87z6wWbPIYszzUYlzZV317h2Nk2zJuIhDcoIl1VAccgj5sjrayuIcCIcpKG/kSDrX3AegdkwWLIA5YwZ1SVHthDSdl/x8WkJ9+CHMqVPJ5/PNNzS2lHD5camorEHLAhoaaCPhscdgPvAAhS8UFPjLsoLLujr5ZIhDD03aukJCqTmxSIc1W7IE1vjxwI4d9MF0hNNSvlZnyhTwCy+kNx9PsAxZaXHtWipxPH8+lf/w40DUpB+1S1VTA1gWRaKfcgr4yJEQgwc3beypxliSN1q7Ubt+7vts1y4YK1eCff452Kefgq1dS8/x40QsZI5vaSnsJ56gzbEEcnxjU3OSFyxIP5BtUwfdP/85WmkxnQiqItlYB1otUWNRAvv99zAefBDG++/rhGZNfBijJWFdHSUoDx4MccwxECNGQAwcCNGvX3wXgrIUeAqKA6rYMHXEwKqrgfJySq5esADGwoXApk30vwsLG320vsORZZAvuwzO5MmNGtIaqREsFRawahWsm24C27Ah/cXtZFqDM3Ei+C9+QefifQABSt42p03TJY41ieEWLsMASkvBBw0CDjmERGy//agWe/fuEF27ejf5hUJgNTVUjqaqCmz9ehKqb74BW7+eStQoi8qvQgWXcbH//mRcJFFBJTWCBVdFzhdegPn44/Q4XY5KQYXPxODBsJ98Eth///gfgHTqGTNnkt+Ky7rbsc/TaOKhlooNDSRgjFGVhdJSajK8776UC9ezJ7WPKyqCyJMtv3Jyoj4mtZRTE7qyxuQONyKRxhZjrK6O0sMqK8G2bydfa3k52PffU9WHujr6G7nUhQdG801HfUM4HDUurr6azsUzLuKQOsGCq4TypElgX31FSp8Ov5BMKnWuvRb8ppvof8Z+ADLtxvj732E++GC0AqRGkyxKaOQmD0IhWuIw2UgiL498onl5EEpICgrocU4OiZbc9AFcrbwiEbBwmHar6+rIogoG6XFtLYmYWm5a1GasySaA34UK8jOrq6O+oI89Rp2rktCY1AqWdGYbH38Mc8oUmhncDkqvCIeB0lJEpk8Hjjhib+tK5QjOmwfrzjuB8vJojW2Npj24rSR12NT1BbYdtZzc7pHmXCVqzAoRtcBk4Ccs2WEa8j5zPz+TqK+nlLmHHgIfPTrpyIJYwWqfOSSdjPzEE8HHjo2auF4it0bFoEGU1xiLEquVK2mpummTLnGsSR1KpCCFyKBWXcjPjzZS7d4d6NaNvi8pofjAeIf6ufv5XbvS3wrIdCHGmv7PTEIKOB87FvyEE+g9JCFW8WifYCEaTOpccgnE4YfTet/LD1fQtrLo2TO6xFP/T5rLbPVqmI89BrZ0KT2nuRlOo0kVbosrWYGJ/b1kftevCOlnHj4cziWXNPqT20v7BUup5n77UVeSHj1ItLxCzmpsx46oAzIgA/wiEQqge/BBsM8+awwK1Gg0aaa+HujRgzShf//G1Vh7aZ8Py41F5YjNadNg/OEPUSdhCl5kE4QM3CsogHPVVdR4MS8PqK0FmzsX5ptvAmvX0jJQi5VGk14Yo80C2wa/7jo4zW2KJUisDyt1ggXXruE994DNnu2thROJAIEAxAEHkD+gqgpszRrawdF1rTSajsFxgLq6xtZl6NWrXX5tbwWLyYDS5cth3Xkn2PLlJB5ehDowRuKkfGaGEXVWptqq02g0rcM5UFsLcfjhsO+/Hzj44L138JMkVrBSqyTKn3XooXBuvBHo2zfqZ0o1QtDuTEkJ7bAUF/s72lejyWaEoHu9Xz9aBh58cMr8Vm5SK1iQJqEQEKecAuf660lI6utjn5U6RBbtrGg0mUp9PVBSAudXv4I48cSorznFpF6wEA275+efD/7zn5Pl4+XOoUaj6Tjq64FAAPzKK8F/9jM610Yne2t4I1iQL9iy4Fx1Ffj559O5YFA7wzWabCIYBEwT/KKL4FxxBfmS2+MHbwXvBEvIlIWuXcFvuAHipz+lNW0wGPtMjUaTicgNL37uuXB+9Sva9PLIslJ4J1iIipbo0QPOzTdDnH46vSEtWhpNZiPFSvz0p+Djx9PmVzt3BBPBW8GCS7T69IEzaRLET35Clpb2aWk0mYm8d/k558CZOBGitDQtYoWUx2G1hIzRYhUVMKZNg/HeeyRc6ajuoNFo2o+gQnywLPDzzoMzfjwlbnsoVrFxWOkTLLgCS6uqYD79NIy336blYbqrlWo0msRhjEIU6uuB/HzwCy+Mhix5KFbocMGCS7Tq66mR5csvAzt3+r/Mq0bTGWGMRKm+HigthXPFFeBXXEF5wh6LFXwhWIpAAOAcxmuvwXjxRbBNmyiJWafWaDT+QKW/hUIQAweCX3MN+Hnn0c/SpBP+ESxI0QLAPv8c5jPPUP0qw6B61ZlQq1qjyUaYrGUvSzSLo4+GM25ctPdnGjXCX4KFaDMLtmoVjOefh/Hxx7QLkZsbLRGr0WjSA2MkSA0NFEN52mngV18NMXBgY7XfdOI/wUK0Njyqq2mJ+OqrYJs3kwWmmrRqa0uj8Q63VeU4EPvtB37JJeAXXECumjT4q+LhT8FSyBdnfPEF2MyZMP77X2o4oTqPaDQab4hEGu81PnIkxBVXgP/gB9GfdRD+FixEl4jYvh3Ga6/BfPddYOtWssJycsgS6wCl12iyDrUDGArRPdW/P5zzzyfHevfujUHfHYn/BQuu0AcAxty5YK+9BuPLL6mNWEDWb9fCpdG0DRVXJRucorgY/PjjIS68EHzECHpOBy0BY8kMwVLIll2oqYHx/vsw3noLbNUq+qAt2WlaC5dGkxjKolJHbi74YYdBnHce+Jgx5KvqAMd6S2SWYKGptcU2bgR7/30Ys2eDffcdOQi1cGk0zaM2rByHfFGOA+TnQxx4IPiYMeCnn07dmOEfq8pN5gmWwi1cmzbB+PBDsI8+Alu9mrZg3d1y9a6iprOjdv2UNcU5UFAAcfDBEKedBv6jH0H4WKgUmStYkBfBMBqbWrDNm8na+ve/wVaupPQB9RzV8luLl6az4LamlEgBFE91yCHAmDHgo0dD9OpF55NsG98RZLZgKWKFa/t2GHPnAnPmgC1bBrZ9e3QrVgmXYdDvaQHTZAtqLAvZ/EUJEOdATg5E374Qw4dDjBoF/sMf0s4fMkOoFNkhWAolQKr3YSgEtnIljPnzgYULYaxZQ4nVamtWiZyyvNQBV7t7jcaPuMepEij3ARnHWFoKfuCBwIgRFE81aFA0hjGDhEqRXYLlRgkR5EWtqYGxciXYokVgS5eCrV0LVFVFq526BSvGYmscHOprLFrcNKmgtfGlvipRUkLl/ll+PtCzJ8SQIeDDhkEcfTSJVEFB9O/72EfVGtkrWIpYq4tzoK4ObMMGsK+/Blu9Gmz9erCtWymuq64uuo3rFir3YIodWLGPNZq2ECsi7sfKknKfCwRIiIqLabk3YADEgQdCDBsG0b9/tGgAou329vofGUb2C5abWMtJzVB79oBVVJCIbdoEtm0bsGUL+b5qa2nXMRgkP5h7RmPSZ6AFS5MK4o0p06QGwbm5dBQVQfTuDdG3L9C3L0S/fhADB5LjXHVVV7+bJSLlpnMJlptYywsx/oC6OrCaGqCqCqyiAqisBKurI/GybRoM6siiAaHpQJgM1TGMaEhOXh5EURHVSS8rA7p3hygsjC7x1OQL1wScZSLlpvMKlpvYpZ97ECCOOZ6lg0HjM9zjMt6YdFv7nWRMasFqCfeAifdVEftYo2kLsaITO0HGfu2EaMHSaDQZQ6xged+XUKPRaFKEFiyNRpMx/D8rM7e4PAsW6gAAAABJRU5ErkJggg==" alt="Premier Power Solutions" style={{ width: 64, height: 64, borderRadius: 16, margin: "0 auto 14px", display: "block", boxShadow: "0 0 24px rgba(200,241,53,0.35), 0 0 0 1px rgba(200,241,53,0.25)", objectFit: "cover" }} />
          <div style={{ fontSize: 22, fontWeight: 800, color: "#f1f1f1", fontFamily: "'Space Grotesk', sans-serif" }}>Premier Power Solutions</div>
          <div style={{ fontSize: 13, color: "#6b7280", marginTop: 6 }}>{page === "login" ? "Sign in to your workspace" : "Create a new account"}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {page === "register" && <>
            <Input label="Full Name" placeholder="Your full name" value={form.name} onChange={f("name")} />
            <Select label="Role" value={form.role} onChange={f("role")} options={[{ value: "employee", label: "Employee" }, { value: "manager", label: "Manager" }, { value: "accountant", label: "Accountant" }]} />
          </>}
          <Input label="Username" placeholder="Enter username" value={form.username} onChange={f("username")} />
          <Input label="Password" type="password" placeholder="Enter password" value={form.password} onChange={f("password")} onKeyDown={e => e.key === "Enter" && (page === "login" ? handleLogin() : handleRegister())} />
          {err && <div style={{ fontSize: 13, color: err.includes("Registered") ? COLORS.success : COLORS.danger, textAlign: "center", padding: "8px 12px", borderRadius: 8, background: err.includes("Registered") ? "#10b98120" : "#f43f5e20", border: `1px solid ${err.includes("Registered") ? "#10b98133" : "#f43f5e33"}` }}>{err}</div>}
          <Btn onClick={page === "login" ? handleLogin : handleRegister} disabled={loading} style={{ padding: "12px", fontSize: 14, borderRadius: 10 }}>
            {loading ? "Please wait..." : page === "login" ? "Sign In" : "Create Account"}
          </Btn>
          {page === "login" && <div style={{ background: "#1a2000", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#6b7280", border: "1px solid #1e2a00" }}>
            <b style={{ color: "#c8f135" }}>Office Management System</b> 
          </div>}
        </div>
      </div>
    </div>
  );
}

function DashboardTab({ user, users, attendance, tasks, expenses, leaves, notifications, expenseRequests, setActiveTab, officeConfig = {} }) {
  const todayAtt = attendance.filter(a => a.date === today());
  const checkedIn = todayAtt.find(a => Number(a.user_id) === Number(user.id) && !a.check_out);
  const myTasks = tasks.filter(t => Number(t.assign_to) === Number(user.id));
  const pendingTasks = myTasks.filter(t => t.status === "pending" || t.status === "in-progress");
  const myLeaves = leaves.filter(l => Number(l.user_id) === Number(user.id));
  const allTasks = isManagerOrCEO(user.role) ? tasks : myTasks;
  const awardedTasks = allTasks.filter(t => t.status === "awarded" || t.status === "Awarded");
  // Matches the Projects > Task Management > "Active" tab definition exactly:
  // must be assigned, not in a terminal/submitted state, and not an Upcoming-type task.
  const activeTasks = allTasks.filter(t =>
    (t.assign_to && String(t.assign_to) !== "" && String(t.assign_to) !== "null" && t.assign_to !== null) &&
    !["awarded","expired","Awarded","Expired","Submitted","submitted","On Evaluation","NOA to Others","completed","Completed","Re-Tendered"].includes(t.status) &&
    t.task_type !== "Upcoming"
  );
  // Overdue is always a subset of Active — a task can't be "overdue" if it
  // isn't even counted as active, so this filters activeTasks rather than
  // recomputing separately (which previously let the two numbers disagree).
  const overdueTasks = activeTasks.filter(t => t.due_date && new Date(t.due_date) < new Date());
  // Same idea, but for the "Due in 5 days" figure shown on the Active Tasks
  // card — due today through 5 days out, not yet overdue. Matches the
  // Task Management "Due in 5 days" filter's own window exactly.
  const dueSoonTasks = activeTasks.filter(t => {
    if (!t.due_date) return false;
    const diff = (new Date(t.due_date) - new Date()) / 86400000;
    return diff >= 0 && diff <= 5;
  });
  const greeting = () => { const h = new Date().getHours(); if(h<12) return "Good morning"; if(h<17) return "Good afternoon"; return "Good evening"; };

  // Role-based stat calculations
  const isMgrCEO = isManagerOrCEO(user.role);

  // CEO/Manager: expense balance (accountant's central office ledger).
  // This mirrors the "Closing Balance" shown on the Accountant/CEO Expenses page
  // for the current month — everything dated up through the end of this month,
  // credits minus debits. Personal "+ Add Balance" credits (category "Balance
  // Added") that managers / asst. engineers / employees add from their own
  // "Expense Request" page are excluded — those only belong in that individual's
  // own "My Balance" and must not inflate the shared office Expense Balance figure.
  // Debits (approved expense requests) still count, since those are real money
  // paid out by the office.
  const curMonthNextStart = (() => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 1); // first day of next month
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  })();
  const expenseBalance = (expenses || [])
    .filter(e => e.category !== "Balance Added" && e.date && e.date < curMonthNextStart)
    .reduce((s, e) => e.type === "credit" ? s + Number(e.amount) : s - Number(e.amount), 0);
  const expenseBalanceMonthLabel = new Date().toLocaleString("default", { month: "long", year: "numeric" });

  // CEO/Manager: pending expense requests count
  const pendingExpReqs = (expenseRequests||[]).filter(r=>r.status==="pending").length;

  // CEO/Manager: pending leave requests count, company-wide
  const pendingLeaves = leaves.filter(l => l.status === "pending");

  // Employee: tasks expiring soon (due in ≤5 days, not overdue)
  const expiringSoonTasks = myTasks.filter(t => {
    if (!t.due_date) return false;
    const diff = (new Date(t.due_date) - new Date()) / 86400000;
    return diff >= 0 && diff <= 5 && !["done","awarded","expired","cancelled"].includes(t.status);
  });

  // Employee: unread notifications count
  const unreadAlerts = (notifications||[]).filter(n => Number(n.user_id)===Number(user.id) && !Number(n.read)).length;

  // Employee: late-in count this month
  const thisMonth = today().slice(0,7);
  const lateInCount = (attendance||[]).filter(a => {
    if (Number(a.user_id) !== Number(user.id)) return false;
    if (!a.date?.startsWith(thisMonth)) return false;
    const shiftUser = users.find(u=>Number(u.id)===Number(user.id));
    const [sH,sM] = (shiftUser?.shift_start || resolveShifts(officeConfig)[shiftUser?.shift]?.start||"08:00").split(":").map(Number);
    const inMins = parseTimeMins(a.check_in);
    return inMins!==null && (inMins-(sH*60+sM))>15;
  }).length;

  return (
    <div>
      {/* Stats row - role-based */}
      {(() => {
        // Small, self-contained month tally for the glance figures shown in
        // the calendar's own legend (Present/Late/Absent counts).
        // Full current month, day-by-day, for the logged-in user.
        const now = new Date();
        const year = now.getFullYear(), month = now.getMonth();
        const daysInMonth = new Date(year, month+1, 0).getDate();
        const firstWeekday = new Date(year, month, 1).getDay(); // 0=Sun
        const monthLabel = now.toLocaleDateString("en-US", { month:"long", year:"numeric" });
        const todayStr = today();
        const shifts = resolveShifts(officeConfig);
        const userShift = shifts[user.shift] || shifts.morning || Object.values(shifts)[0] || { start:"09:00" };
        const [sH, sM] = String(userShift.start||"09:00").split(":").map(Number);
        const GRACE = officeConfig?.graceTime ?? 15;
        const weekendNames = (() => {
          try { return user.weekends ? JSON.parse(user.weekends) : null; } catch { return null; }
        })() || officeConfig?.weekends || ["friday","saturday"];

        // FIX: compact time formatter for tiny calendar cells — "08:15 AM" -> "8:15a", "17:05" -> "5:05p"
        const shortTime = (str) => {
          if (!str) return "";
          const s = String(str).trim();
          const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
          if (ampm) return `${parseInt(ampm[1])}:${ampm[2]}${ampm[3][0].toLowerCase()}`;
          const hhmm = s.match(/^(\d{1,2}):(\d{2})$/);
          if (hhmm) {
            let h = parseInt(hhmm[1]);
            const period = h >= 12 ? "p" : "a";
            h = h % 12 || 12;
            return `${h}:${hhmm[2]}${period}`;
          }
          return s;
        };

        const dayCells = Array.from({length:daysInMonth}, (_, idx) => {
          const dayNum = idx+1;
          const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(dayNum).padStart(2,"0")}`;
          const dayName = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][new Date(year,month,dayNum).getDay()];
          const isWeekend = weekendNames.includes(dayName);
          const isHoliday = !isWeekend && (officeConfig?.holidays||[]).some(h=>h.date===dateStr);
          const isFuture = dateStr > todayStr;
          let status = "blank";
          let checkIn = null, checkOut = null;
          if (!isWeekend && !isHoliday && !isFuture) {
            // A day can have more than one attendance row (e.g. a correction or a
            // second check-in/out cycle) — prefer whichever row actually has a
            // checkout instead of just taking the first match, so check-out never
            // silently disappears behind an earlier, still-open row.
            const recs = attendance.filter(a => Number(a.user_id)===Number(user.id) && a.date===dateStr);
            const rec = recs.find(a => a.check_out) || recs[0];
            if (rec && rec.check_in) {
              const inMins = parseTimeMins(rec.check_in);
              status = (inMins!=null && (inMins-(sH*60+sM))>GRACE) ? "late" : "present";
              checkIn = rec.check_in;
              checkOut = rec.check_out || null;
            } else {
              status = "absent";
            }
          }
          return { day:dayNum, dateStr, isWeekend, isHoliday, status, checkIn, checkOut, isToday: dateStr===todayStr };
        });
        const presentCount = dayCells.filter(d=>d.status==="present").length;
        const lateCount = dayCells.filter(d=>d.status==="late").length;
        const absentCount = dayCells.filter(d=>d.status==="absent").length;
        const weekendCount = dayCells.filter(d=>d.isWeekend).length;
        const holidayCount = dayCells.filter(d=>d.isHoliday).length;
        const STATUS_COLORS = { present:"#1C7A1C", late:"#F2C230", absent:"#E8261A" };
        const BLANK_BG = COLORS.isGlass ? "rgba(255,255,255,0.04)" : COLORS.bg;
        const WEEKEND_BG = COLORS.isGlass ? "rgba(139,47,224,0.20)" : "rgba(139,47,224,0.13)";
        const HOLIDAY_BG = COLORS.isGlass ? "rgba(21,51,214,0.20)" : "rgba(21,51,214,0.13)";

        // Task status breakdown — same categorization used elsewhere on this page
        const submittedCount = allTasks.filter(t=>["Submitted","submitted","On Evaluation","NOA to Others"].includes(t.status)).length;
        const completedCount = allTasks.filter(t=>["done","Done","completed","Completed"].includes(t.status)).length;
        const expiredCount   = allTasks.filter(t=>["expired","Expired"].includes(t.status)).length;
        const segments = [
          { label:"Active", value:activeTasks.length, color:"#3b82f6" },
          { label:"Submitted", value:submittedCount, color:"#a855f7" },
          { label:"Awarded", value:awardedTasks.length, color:"#22c55e" },
          { label:"Completed", value:completedCount, color:COLORS.textMuted },
          { label:"Expired", value:expiredCount, color:"#ef4444" },
        ].filter(s=>s.value>0);
        const segTotal = segments.reduce((s,x)=>s+x.value,0) || 1;

        return (
          <>
            {/* Main row — stats stacked narrow, calendar, Team Today, Leave Summary side by side */}
            <div className={"dash-main-row" + (isCEO(user.role) ? " ceo-mobile-order" : "")} style={{ display:"grid", gridTemplateColumns:"220px 1.3fr 1fr 1fr", gap:14, marginBottom:14, alignItems:"stretch" }}>
              <div className="dash-stats" style={{ display:"flex", flexDirection:"column", gap:8, justifyContent:"space-between" }}>
                {isMgrCEO ? <>
                  {/* CEO / Manager: Active Tasks */}
                  <Card style={{ borderTop:`3px solid ${COLORS.info}`, padding:"10px 12px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                      <div>
                        <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Active Tasks</div>
                        <div style={{ fontSize:20, fontWeight:800, color:COLORS.info, lineHeight:1.1, marginTop:2 }}>{activeTasks.length}</div>
                        <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>{dueSoonTasks.length} due in 5 days</div>
                      </div>
                      <span style={{ fontSize:16, opacity:.5 }}>📋</span>
                    </div>
                  </Card>
                  {/* CEO / Manager: Expense Balance */}
                  <Card style={{ borderTop:`3px solid ${COLORS.success}`, padding:"10px 12px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                      <div>
                        <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Expense Balance</div>
                        <div style={{ fontSize:15, fontWeight:800, color:expenseBalance>=0?COLORS.success:COLORS.danger, lineHeight:1.1, marginTop:2 }}>৳{Math.abs(Math.round(expenseBalance)).toLocaleString()}</div>
                        <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>closing balance · {new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"})}</div>
                      </div>
                      <span style={{ fontSize:16, opacity:.5 }}>💰</span>
                    </div>
                  </Card>
                  {/* CEO / Manager: Expense Requests pending */}
                  <Card style={{ borderTop:`3px solid ${COLORS.warning}`, padding:"10px 12px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                      <div>
                        <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Expense Request</div>
                        <div style={{ fontSize:20, fontWeight:800, color:COLORS.warning, lineHeight:1.1, marginTop:2 }}>{pendingExpReqs}</div>
                        <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>pending approval</div>
                      </div>
                      <span style={{ fontSize:16, opacity:.5 }}>💳</span>
                    </div>
                  </Card>
                  {/* CEO / Manager: Pending Leaves */}
                  <Card style={{ borderTop:`3px solid ${COLORS.primary}`, padding:"10px 12px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                      <div>
                        <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Pending Leaves</div>
                        <div style={{ fontSize:20, fontWeight:800, color:COLORS.primary, lineHeight:1.1, marginTop:2 }}>{pendingLeaves.length}</div>
                        <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>awaiting approval</div>
                      </div>
                      <span style={{ fontSize:16, opacity:.5 }}>🌿</span>
                    </div>
                  </Card>
                </> : <>
          {/* Employee: Active Tasks */}
          <Card style={{ borderTop:`3px solid ${COLORS.info}`, padding:"10px 12px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div>
                <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Active Tasks</div>
                <div style={{ fontSize:20, fontWeight:800, color:COLORS.info, lineHeight:1.1, marginTop:2 }}>{activeTasks.length}</div>
                <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>{dueSoonTasks.length} due in 5 days</div>
              </div>
              <span style={{ fontSize:16, opacity:.5 }}>📋</span>
            </div>
          </Card>
          {/* Employee: Expiring Soon */}
          <Card style={{ borderTop:`3px solid ${COLORS.warning}`, padding:"10px 12px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div>
                <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Expiring Soon</div>
                <div style={{ fontSize:20, fontWeight:800, color:COLORS.warning, lineHeight:1.1, marginTop:2 }}>{expiringSoonTasks.length}</div>
                <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>due in ≤5 days</div>
              </div>
              <span style={{ fontSize:16, opacity:.5 }}>⏰</span>
            </div>
          </Card>
          {/* Employee: Alerts (unread notifications) */}
          <Card style={{ borderTop:`3px solid ${COLORS.danger}`, padding:"10px 12px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div>
                <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Notifications</div>
                <div style={{ fontSize:20, fontWeight:800, color:COLORS.danger, lineHeight:1.1, marginTop:2 }}>{unreadAlerts}</div>
                <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>unread notifications</div>
              </div>
              <span style={{ fontSize:16, opacity:.5 }}>🔔</span>
            </div>
          </Card>
          {/* Employee: Late-In this month */}
          <Card style={{ borderTop:`3px solid #ea580c`, padding:"10px 12px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div>
                <div style={{ fontSize:8.5, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.3px" }}>Late-In</div>
                <div style={{ fontSize:20, fontWeight:800, color:"#ea580c", lineHeight:1.1, marginTop:2 }}>{lateInCount}</div>
                <div style={{ fontSize:9.5, color:COLORS.textMuted, marginTop:1 }}>times this month</div>
              </div>
              <span style={{ fontSize:16, opacity:.5 }}>🕐</span>
            </div>
          </Card>
        </>}
              </div>

              <Card className="dash-calendar" style={{ padding:"12px 14px", height:"100%", display:"flex", flexDirection:"column" }}>
                <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:9 }}>
                  <div style={{ width:22, height:22, borderRadius:6, background:`linear-gradient(135deg, ${COLORS.primary}, #6d28d9)`,
                    display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, flexShrink:0 }}>📅</div>
                  <div style={{ fontSize:13, fontWeight:700 }}>My Attendance — {monthLabel}</div>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:3, marginBottom:4 }}>
                  {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
                    <div key={d} style={{ textAlign:"center", fontSize:9, fontWeight:700, color:COLORS.textMuted }}>{d}</div>
                  ))}
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gridAutoRows:"58px", gap:3 }}>
                  {Array.from({length:firstWeekday}).map((_,i) => <div key={"pad"+i}/>)}
                  {dayCells.map(d => {
                    const isTimed = d.status==="present" || d.status==="late";
                    const cellBg = isTimed
                      ? (d.status==="late" ? "rgba(242,194,48,0.18)" : "rgba(28,122,28,0.16)")
                      : d.status==="absent" ? "rgba(232,38,26,0.16)"
                      : d.isHoliday ? HOLIDAY_BG : d.isWeekend ? WEEKEND_BG : BLANK_BG;
                    const dayNumColor = d.status!=="blank" ? COLORS.text : COLORS.textMuted;
                    const ringStyle = d.isToday ? { boxShadow:`0 0 0 2px ${COLORS.primary}` } : {};
                    // Status badge — icon + tint, same treatment for every cell type.
                    const badge = d.status==="present" ? { icon:"✓", color:STATUS_COLORS.present }
                      : d.status==="late" ? { icon:"🕐", color:STATUS_COLORS.late }
                      : d.status==="absent" ? { icon:"✕", color:STATUS_COLORS.absent }
                      : d.isHoliday ? { icon:"🌴", color:"#1533D6" }
                      : d.isWeekend ? { icon:"☕", color:"#8B2FE0" }
                      : null;
                    const isDayOff = d.isHoliday || d.isWeekend;
                    return (
                      <div key={d.day} title={d.isHoliday ? "Holiday" : d.isWeekend ? "Weekend" : d.status}
                        style={{ borderRadius:6, display:"flex", flexDirection:"column",
                          padding:"3px 4px 2px", background:cellBg, overflow:"hidden", ...ringStyle }}>
                        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between" }}>
                          <span style={{ fontSize:11, fontWeight: d.isToday?800:700, color:dayNumColor }}>{d.day}</span>
                          {badge && !isDayOff && (
                            <span style={{ fontSize:8, lineHeight:1, color:badge.color, background:`${badge.color}26`,
                              borderRadius:"50%", width:13, height:13, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                              {badge.icon}
                            </span>
                          )}
                        </div>
                        {isDayOff ? (
                          <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center" }}>
                            <span style={{ fontSize:20, lineHeight:1, opacity:0.9 }}>{badge.icon}</span>
                          </div>
                        ) : (
                          <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"flex-start", gap:0, marginTop:2 }}>
                            <div style={{ display:"flex", alignItems:"center", gap:2, lineHeight:1 }}>
                              <span style={{ fontSize:8.5, color:"#22c55e", flexShrink:0, lineHeight:1 }}>✓</span>
                              <span style={{ fontSize:9.5, fontWeight:700, color:COLORS.text, whiteSpace:"nowrap", lineHeight:1 }}>
                                {d.checkIn ? shortTime(d.checkIn) : "–"}
                              </span>
                            </div>
                            <div style={{ display:"flex", alignItems:"center", gap:2, lineHeight:1, marginTop:1 }}>
                              <span style={{ fontSize:8.5, color:"#f59e0b", flexShrink:0, lineHeight:1 }}>✓</span>
                              <span style={{ fontSize:9.5, fontWeight:700, color:COLORS.text, whiteSpace:"nowrap", lineHeight:1 }}>
                                {d.checkOut ? shortTime(d.checkOut) : "–"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display:"flex", flexWrap:"wrap", alignItems:"center", gap:"4px 10px", marginTop:"auto", paddingTop:8 }}>
                  {[
                    {label:"Present", color:STATUS_COLORS.present, count:presentCount},
                    {label:"Late", color:STATUS_COLORS.late, count:lateCount},
                    {label:"Absent", color:STATUS_COLORS.absent, count:absentCount},
                    {label:"Weekend", color:"#8B2FE0", count:weekendCount},
                    {label:"Holiday", color:"#1533D6", count:holidayCount},
                  ].map(l => (
                    <div key={l.label} style={{ display:"flex", alignItems:"center", gap:4, fontSize:10.5 }}>
                      <span style={{ width:9, height:9, borderRadius:3, background:l.color, flexShrink:0 }}/>
                      <span style={{ color:COLORS.textMuted }}>{l.label}</span>
                      <span style={{ fontWeight:700 }}>{l.count}</span>
                    </div>
                  ))}
                  <span style={{ display:"flex", alignItems:"center", gap:4, fontSize:10.5, marginLeft:"auto" }}>
                    <span style={{ color:"#22c55e" }}>✓</span><span style={{ color:COLORS.textMuted }}>Check-in</span>
                  </span>
                  <span style={{ display:"flex", alignItems:"center", gap:4, fontSize:10.5 }}>
                    <span style={{ color:"#f59e0b" }}>✓</span><span style={{ color:COLORS.textMuted }}>Check-out</span>
                  </span>
                </div>
              </Card>

  {/* Team Today */}
          <Card className="dash-team-today" style={{ padding:"16px 18px", height:"100%" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <span style={{ background:COLORS.primaryBg, borderRadius:8, padding:"4px 10px", fontSize:14 }}>👥</span>
              <h3 style={{ margin:0, fontSize:14, fontWeight:700 }}>Team Today</h3>
            </div>
            {users.map(u => {
              const att = todayAtt.filter(a => Number(a.user_id)===Number(u.id)).slice(-1)[0];
              const [sH,sM] = (u.shift_start || resolveShifts(officeConfig)[u.shift]?.start||"08:00").split(":").map(Number);
              // Distinct, professional color per status — previously Absent/Late-In shared red
              // and Left/Late-Out shared amber, making the whole list look one color.
              let label="Absent", color="#ef4444";
              if (att && att.approval_status === "pending") {
                label = "Pending Approval"; color = "#f59e0b";
              } else if (att && att.check_in) {
                const inMins = parseTimeMins(att.check_in);
                const isLate = inMins!==null && (inMins-(sH*60+sM))>15;
                if (att.check_out) {
                  label = isLate ? "Late-Out" : "Left";
                  color = isLate ? "#a78bfa" : "#3b82f6";
                } else {
                  label = isLate ? "Late-In" : "Present";
                  color = isLate ? "#f59e0b" : "#22c55e";
                }
              }
              return (
                <div key={u.id} style={{ display:"grid", gridTemplateColumns:"28px 76px 90px 1fr", alignItems:"center", gap:10, padding:"8px 0", borderBottom:`1px solid ${COLORS.border}` }}>
                  <Avatar initials={u.avatar} size={28} color={roleColor(u.role)} photo={getPhoto(u.id)}/>
                  <div style={{ fontSize:13, fontWeight:500, textAlign:"left", textTransform:"uppercase", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{nickName(u.name).toUpperCase()}</div>
                  <span style={{ background:color+"18", color, fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:20, border:`1px solid ${color}33`, whiteSpace:"nowrap", textAlign:"center" }}>{label}</span>
                  <span style={{ fontSize:10, color:COLORS.textMuted, whiteSpace:"nowrap", textAlign:"right" }}>
                    In <b style={{ color:COLORS.text }}>{att?.check_in || "—"}</b> · Out <b style={{ color:COLORS.text }}>{att?.check_out || "—"}</b>
                  </span>
                </div>
              );
            })}
          </Card>
  {/* Leave Summary */}
          <Card className="dash-leave-summary" style={{ padding:"16px 18px", height:"100%" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <span style={{ background:COLORS.primaryBg, borderRadius:8, padding:"4px 10px", fontSize:14 }}>🌿</span>
              <h3 style={{ margin:0, fontSize:14, fontWeight:700 }}>My Leave Summary</h3>
            </div>
            {[
              { label:"Annual", taken:myLeaves.filter(l=>l.leave_type==="paid"&&l.status==="approved").length, total:20, color:COLORS.primary },
              { label:"Sick",   taken:myLeaves.filter(l=>l.leave_type==="sick"&&l.status==="approved").length,  total:14, color:COLORS.danger },
              { label:"Unpaid", taken:myLeaves.filter(l=>l.leave_type==="unpaid"&&l.status==="approved").length,total:30, color:COLORS.warning },
            ].map(l => (
              <div key={l.label} style={{ marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:3 }}>
                  <span style={{ fontWeight:500 }}>{l.label} Leave</span>
                  <span style={{ color:COLORS.textMuted }}>{l.taken}/{l.total} days</span>
                </div>
                <div style={{ background:COLORS.border, borderRadius:99, height:5, overflow:"hidden" }}>
                  <div style={{ width:`${Math.min(100,(l.taken/l.total)*100)}%`, height:"100%", background:l.color, borderRadius:99 }}/>
                </div>
              </div>
            ))}
            <div style={{ marginTop:10, display:"flex", gap:10, fontSize:12 }}>
              <span style={{ color:COLORS.warning, fontWeight:600 }}>⏳ Pending: {myLeaves.filter(l=>l.status==="pending").length}</span>
              <span style={{ color:COLORS.success, fontWeight:600 }}>✓ Approved: {myLeaves.filter(l=>l.status==="approved").length}</span>
            </div>
          </Card>
            </div>

            <Card style={{ padding:"16px 18px", marginBottom:14 }}>
              <div style={{ fontSize:14, fontWeight:700, marginBottom:14 }}>📊 {isMgrCEO ? "Task Status Breakdown" : "My Task Status"}</div>
              {segments.length === 0 ? (
                <EmptyState icon="📋" title="No tasks yet" />
              ) : (
                <>
                  <div style={{ borderRadius:8, overflow:"hidden", height:16 }}>
                    <svg viewBox="0 0 100 10" style={{ width:"100%", height:16, display:"block" }} preserveAspectRatio="none">
                      {(() => { let acc=0; return segments.map((s,i) => {
                        const w = (s.value/segTotal)*100, x = acc; acc += w;
                        return <rect key={i} x={x} y={0} width={w} height={10} fill={s.color}/>;
                      }); })()}
                    </svg>
                  </div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 14px", marginTop:12 }}>
                    {segments.map((s,i) => (
                      <div key={i} style={{ display:"flex", alignItems:"center", gap:5, fontSize:11.5 }}>
                        <span style={{ width:8, height:8, borderRadius:2, background:s.color, flexShrink:0 }}/>
                        <span style={{ color:COLORS.textMuted }}>{s.label}</span>
                        <span style={{ fontWeight:700 }}>{s.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>

            <div className="two-col" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
  {/* My Follow-up Tasks */}
          <Card style={{ padding:"16px 18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <span style={{ background:COLORS.successBg, borderRadius:8, padding:"4px 10px", fontSize:14 }}>✓</span>
              <h3 style={{ margin:0, fontSize:14, fontWeight:700 }}>My Follow-up Tasks</h3>
              <span style={{ marginLeft:"auto", fontSize:11, background:COLORS.primaryBg, color:COLORS.primary, borderRadius:20, padding:"2px 8px", fontWeight:700 }}>{pendingTasks.length}</span>
            </div>
            <style>{`
              /* Floating task cards: raised with a soft shadow, drift gently, lift on hover */
              .fu-float { transition:transform .22s ease, box-shadow .22s ease; box-shadow:0 8px 22px rgba(0,0,0,.30), 0 1px 0 rgba(255,255,255,.05) inset; animation:fuFloat 5.5s ease-in-out infinite; }
              .fu-float:hover { transform:translateY(-4px); box-shadow:0 16px 32px rgba(0,0,0,.42), 0 1px 0 rgba(255,255,255,.07) inset; }
              @keyframes fuFloat { 0%,100% { translate:0 0; } 50% { translate:0 -3px; } }
              /* Highlighter-pen effect behind the task text; works across wrapped lines */
              .fu-mark { padding:1px 5px; border-radius:3px; -webkit-box-decoration-break:clone; box-decoration-break:clone; }
              @media (prefers-reduced-motion: reduce) { .fu-float { animation:none; } }
            `}</style>

            {/* Emergency Assignments — shown first, above regular tasks */}
            {(() => {
              const EA_PREFIX = "[EA]::";
              const myEAs = (notifications||[]).filter(n =>
                Number(n.user_id) === Number(user.id) && String(n.msg||"").startsWith(EA_PREFIX)
              );
              if (myEAs.length === 0) return null;
              return (
                <div style={{ marginBottom:10 }}>
                  <div style={{ fontSize:10, fontWeight:700, color:COLORS.danger, letterSpacing:"0.5px", textTransform:"uppercase", marginBottom:6 }}>🚨 Emergency Assignments</div>
                  {[...myEAs].reverse().map((n, i) => {
                    const raw = String(n.msg).replace(EA_PREFIX, "");
                    const fromMatch = raw.match(/^From: (.+?) \| (.*)$/s);
                    const fromName = fromMatch ? fromMatch[1] : "Unknown";
                    const message  = fromMatch ? fromMatch[2] : raw;
                    return (
                      <div key={n.id} className="fu-float" style={{ padding:"13px 14px 13px 16px", borderRadius:14, marginBottom:12, background:`linear-gradient(135deg, ${COLORS.dangerBg}, ${COLORS.card})`, border:`1px solid ${COLORS.danger}55`, borderLeft:`4px solid ${COLORS.danger}`, display:"flex", gap:12, alignItems:"flex-start", animationDelay:`${i*0.8}s` }}>
                        <span style={{ fontSize:22, flexShrink:0 }}>🚨</span>
                        <div style={{ flex:1, minWidth:0 }}>
                          <span style={{ display:"inline-block", fontSize:10.5, fontWeight:700, color:COLORS.danger, background:`${COLORS.danger}1f`, border:`1px solid ${COLORS.danger}44`, borderRadius:20, padding:"2px 10px" }}>From: {fromName}</span>
                          <div style={{ fontSize:16, fontWeight:800, color:COLORS.text, marginTop:8, lineHeight:1.65, whiteSpace:"pre-wrap", wordBreak:"break-word" }}>
                            <span className="fu-mark" style={{ background:`linear-gradient(transparent 58%, ${COLORS.danger}55 58%)` }}>{message}</span>
                          </div>
                          <div style={{ fontSize:10, color:COLORS.textMuted, marginTop:5 }}>{n.time}</div>
                          <button onClick={async () => { await db.delete("notifications", n.id); await reload(); }}
                            style={{ marginTop:6, fontSize:11, padding:"3px 12px", borderRadius:6, border:`1px solid ${COLORS.success}55`, background:COLORS.successBg, color:COLORS.success, cursor:"pointer", fontWeight:600 }}>
                            ✅ Done
                          </button>
                        </div>
                        {!Number(n.read) && <div style={{ width:7, height:7, borderRadius:"50%", background:COLORS.danger, flexShrink:0, marginTop:3 }}/>}
                      </div>
                    );
                  })}
                  {pendingTasks.length > 0 && <div style={{ borderTop:`1px solid ${COLORS.border}`, margin:"8px 0" }}/>}
                </div>
              );
            })()}

            {pendingTasks.length===0
              ? <div style={{ color:COLORS.textMuted, fontSize:13, textAlign:"center", padding:"20px 0" }}>No active tasks 🎉</div>
              : pendingTasks.slice(0,6).map((t, idx) => {
                  const isOverdue = t.due_date && new Date(t.due_date)<new Date();
                  const dueIn5 = t.due_date && !isOverdue && (new Date(t.due_date)-new Date())/86400000<=5;
                  const accent = isOverdue ? COLORS.danger : dueIn5 ? COLORS.warning : COLORS.primary;
                  return (
                    <div key={t.id} className="fu-float" style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:10, padding:"11px 13px 11px 15px", borderRadius:14, marginBottom:10, background:isOverdue?COLORS.dangerBg:dueIn5?COLORS.warningBg:COLORS.card, border:`1px solid ${isOverdue?"#f43f5e33":dueIn5?"#f59e0b33":COLORS.border}`, borderLeft:`4px solid ${accent}`, animationDelay:`${idx*0.7}s` }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:14.5, fontWeight:800, lineHeight:1.6, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>
                          <span className="fu-mark" style={{ background:`linear-gradient(transparent 58%, ${accent}44 58%)` }}>{t.title}</span>
                        </div>
                        <div style={{ fontSize:10.5, marginTop:2, color:isOverdue?COLORS.danger:dueIn5?COLORS.warning:COLORS.textMuted, fontWeight:isOverdue||dueIn5?700:400 }}>
                          {t.due_date ? (isOverdue?"⚠️ Overdue":dueIn5?"⏰ Due soon":`Due: ${fmtDueDate(t.due_date)}`) : "No due date"}
                        </div>
                      </div>
                      <Badge label={t.status} color={t.status==="in-progress"?COLORS.warning:COLORS.textMuted}/>
                    </div>
                  );
                })}
            {pendingTasks.length>6 && <div style={{ fontSize:11, color:COLORS.info, textAlign:"center", marginTop:6 }}>+{pendingTasks.length-6} more</div>}
          </Card>
  {/* Recent Expenses */}
          <Card style={{ padding:"16px 18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <span style={{ background:COLORS.dangerBg, borderRadius:8, padding:"4px 10px", fontSize:14 }}>💳</span>
              <h3 style={{ margin:0, fontSize:14, fontWeight:700 }}>Recent Expenses</h3>
            </div>
            {(expenses||[]).length===0
              ? <div style={{ color:COLORS.textMuted, fontSize:12, textAlign:"center", padding:"16px 0" }}>No expenses yet</div>
              : [...(expenses||[])].reverse().slice(0,5).map(e=>{
                const creator = users.find(u => Number(u.id) === Number(e.user_id));
                // The approver's name is embedded in the note as "(Approved by X)" when an
                // expense request gets approved — pull it out so the top line stays clean
                // and both names can be shown highlighted together on the line below.
                const approvedMatch = (e.note||"").match(/^(.*?)\s*\(Approved by (.+?)\)\s*$/);
                const noteText = approvedMatch ? approvedMatch[1] : e.note;
                const approverName = approvedMatch ? approvedMatch[2] : null;
                return (
                <div key={e.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"6px 0", borderBottom:`1px solid ${COLORS.border}` }}>
                  <div>
                    <div style={{ fontSize:12, fontWeight:500 }}>{noteText}</div>
                    <div style={{ fontSize:10, color:COLORS.textMuted }}>
                      {e.date} · {e.category}
                      {creator && <> · Created by <b style={{ color:COLORS.primary, fontWeight:700 }}>{nickName(creator.name)}</b></>}
                      {approverName && <> · Approved by <b style={{ color:COLORS.info, fontWeight:700 }}>{nickName(approverName)}</b></>}
                    </div>
                  </div>
                  <div style={{ fontSize:12, fontWeight:700, color:e.type==="credit"?COLORS.success:COLORS.danger, whiteSpace:"nowrap" }}>
                    {e.type==="credit"?"+":"-"}৳{Number(e.amount).toLocaleString()}
                  </div>
                </div>
                );
              })}
          </Card>
            </div>
          </>
        );
      })()}
    </div>
  );
}

// Shared by MonthlyUserCard (single-employee detail) and TeamMonthlyOverview
// (all-employees matrix + summary) so both always agree on what counts as
// On Time / Late / Absent / Weekend / Holiday / LWP for a given day.
function getUserMonthlyStats(u, yr, mo, daysInMonth, attendance, leaves, officeConfig = {}) {
  const allShifts = resolveShifts(officeConfig);
  const shift = allShifts[u.shift] || allShifts.morning || SHIFTS.morning;
  const [sH, sM] = shift.start.split(":").map(Number);
  const GRACE = officeConfig?.graceTime ?? 15;
  const OT_GRACE = officeConfig?.overtimeGraceMinutes ?? 60;
  const shiftEnd = u.shift_end || shift.end || "16:00";

  const dayRows = [];
  let onTimeCount=0, lateCount=0, lwpCount=0, weekendCount=0, holidayCount=0, absentCount=0, pendingCount=0, totalOtMins=0;

  for (let d = daysInMonth; d >= 1; d--) {
    const dateStr = `${yr}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const date = new Date(yr, mo-1, d);
    const isFuture = date > new Date();
    if (isFuture) continue;

    const isWkHol = isWeekendOrHoliday(dateStr, officeConfig, u);
    const holEntry = (officeConfig?.holidays || []).find(h => h.date === dateStr);
    const dayName = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][date.getDay()];
    let effectiveWeekends = officeConfig?.weekends || ["friday","saturday"];
    try {
      const uw = u.weekends ? JSON.parse(u.weekends) : null;
      if (uw) effectiveWeekends = uw;
    } catch {}
    const isWknd = effectiveWeekends.includes(dayName);

    const rec = attendance.find(a => Number(a.user_id)===Number(u.id) && a.date===dateStr);
    const onLeave = leaves.find(l =>
      Number(l.user_id)===Number(u.id) && l.status==="approved" &&
      dateStr >= l.from_date && dateStr <= l.to_date
    );

    let status="", statusColor="", dot="", dayOtMins=0;
    if (holEntry) {
      status=`Holiday: ${holEntry.name||"Holiday"}`; statusColor="#a78bfa"; dot="●"; holidayCount++;
    } else if (isWknd) {
      status="Weekend"; statusColor="#6b7280"; dot="●"; weekendCount++;
    } else if (onLeave) {
      status="LWP"; statusColor="#3b82f6"; dot="●"; lwpCount++;
    } else if (rec && rec.check_in) {
      const inMins = parseTimeMins(rec.check_in);
      const isLate = inMins!==null && (inMins-(sH*60+sM))>GRACE;
      if (isLate) { status="Late"; statusColor="#f59e0b"; dot="●"; lateCount++; }
      else { status="On Time"; statusColor="#22c55e"; dot="●"; onTimeCount++; }
      if (rec.check_out && !isLate) { dayOtMins = calcOvertimeMinutes(rec.check_out, shiftEnd, OT_GRACE); totalOtMins += dayOtMins; }
    } else if (rec && rec.approval_status === "pending") {
      status="Pending Approval"; statusColor="#f59e0b"; dot="●"; pendingCount++;
    } else {
      status="Absent"; statusColor="#ef4444"; dot="●"; absentCount++;
    }
    dayRows.push({ dateStr, rec, status, statusColor, dot, isWknd: isWkHol, otMins: dayOtMins });
  }

  return { dayRows, shift, onTimeCount, lateCount, lwpCount, weekendCount, holidayCount, absentCount, pendingCount, totalOtMins };
}

function MonthlyAttendanceView({ users, user, attendance, leaves, isManager, monthlyMonth, monthlyUser, setMonthlyMonth, setMonthlyUser, officeConfig = {} }) {
  const [yr, mo] = monthlyMonth.split("-").map(Number);
  const monthLabel = new Date(yr, mo-1, 1).toLocaleString("en-US", { month:"long", year:"numeric" });
  const daysInMonth = new Date(yr, mo, 0).getDate();

  const viewUsers = isManager
    ? (monthlyUser === "all" ? users : users.filter(u => String(u.id) === monthlyUser))
    : users.filter(u => Number(u.id) === Number(user.id));

  return (
    <div>
      <div style={{ display:"flex", gap:10, marginBottom:18, flexWrap:"wrap", alignItems:"center" }}>
        <input type="month" value={monthlyMonth} onChange={e=>setMonthlyMonth(e.target.value)}
          style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
        {isManager && (
          <select value={monthlyUser} onChange={e=>setMonthlyUser(e.target.value)}
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
            <option value="all">All Employees</option>
            {users.map(u=><option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </select>
        )}
      </div>

      {/* Team-wide overview (matrix + summary on desktop, strip cards on phone) —
          sits above the original per-employee detail list, doesn't replace it.
          Clicking a row/card there filters the list below to that employee. */}
      {isManager && (
        <div style={{ marginBottom:28 }}>
          <TeamMonthlyOverview users={users} attendance={attendance} leaves={leaves||[]} officeConfig={officeConfig}
            yr={yr} mo={mo} daysInMonth={daysInMonth} onSelectUser={id=>setMonthlyUser(String(id))} />
        </div>
      )}

      {viewUsers.map(u => (
        <MonthlyUserCard key={u.id} u={u} yr={yr} mo={mo} monthLabel={monthLabel}
          daysInMonth={daysInMonth} attendance={attendance} leaves={leaves||[]} officeConfig={officeConfig} />
      ))}
    </div>
  );
}

// Team-wide monthly overview for CEO/Manager: a color matrix (all employees ×
// all days) plus per-row summary counts and attendance %, all in one table —
// clicking a row links into MonthlyUserCard's detail via onSelectUser.
// Desktop only; on phone this is hidden and the original per-employee detail
// cards below it (unchanged) are the whole view, via the .team-monthly-desktop CSS.
function TeamMonthlyOverview({ users, attendance, leaves, officeConfig, yr, mo, daysInMonth, onSelectUser }) {
  const stats = users.map(u => ({ u, ...getUserMonthlyStats(u, yr, mo, daysInMonth, attendance, leaves, officeConfig) }));

  function pctFor(s) {
    const required = s.onTimeCount + s.lateCount + s.absentCount;
    return required > 0 ? Math.round(((s.onTimeCount + s.lateCount) / required) * 100) : 100;
  }
  function pctColor(pct) { return pct >= 90 ? "#22c55e" : pct >= 75 ? "#f59e0b" : "#ef4444"; }
  function dayColor(row) {
    if (!row) return COLORS.border;
    return row.statusColor;
  }

  return (
    <div>
      {/* ── Desktop: one matrix table — employee, summary counts, then day-by-day cells ── */}
      <div className="team-monthly-desktop">
        <Card style={{ padding:"16px 18px", marginBottom:18 }}>
          <div style={{ fontSize:14, fontWeight:700, marginBottom:12 }}>Team Attendance Matrix</div>
          <div style={{ overflowX:"auto" }}>
            <table style={{ borderCollapse:"collapse", fontSize:11, width:"100%" }}>
              <thead>
                <tr>
                  <th style={{ padding:"4px 10px 4px 0", textAlign:"left", color:COLORS.textMuted, position:"sticky", left:0, background:COLORS.card, minWidth:130 }}>Employee</th>
                  <th style={{ padding:"4px 8px", textAlign:"center", color:COLORS.textMuted, fontWeight:700, whiteSpace:"nowrap" }}>On Time</th>
                  <th style={{ padding:"4px 8px", textAlign:"center", color:COLORS.textMuted, fontWeight:700, whiteSpace:"nowrap" }}>Late</th>
                  <th style={{ padding:"4px 8px", textAlign:"center", color:COLORS.textMuted, fontWeight:700, whiteSpace:"nowrap" }}>Absent</th>
                  <th style={{ padding:"4px 8px", textAlign:"center", color:COLORS.textMuted, fontWeight:700, whiteSpace:"nowrap" }}>LWP</th>
                  <th style={{ padding:"4px 8px", textAlign:"center", color:COLORS.textMuted, fontWeight:700, whiteSpace:"nowrap", borderRight:`1px solid ${COLORS.border}` }}>Attendance</th>
                  {Array.from({length:daysInMonth}, (_,i)=>i+1).map(d => (
                    <th key={d} style={{ padding:"2px", textAlign:"center", color:COLORS.textMuted, fontWeight:500, minWidth:16 }}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.map(({ u, dayRows, onTimeCount, lateCount, absentCount, lwpCount }) => {
                  const byDate = {}; dayRows.forEach(r => { byDate[r.dateStr] = r; });
                  const pct = pctFor({ onTimeCount, lateCount, absentCount });
                  return (
                    <tr key={u.id} onClick={()=>onSelectUser(u.id)} style={{ cursor:"pointer" }}>
                      <td style={{ padding:"4px 10px 4px 0", whiteSpace:"nowrap", position:"sticky", left:0, background:COLORS.card, color:COLORS.text }}>{u.name}</td>
                      <td style={{ padding:"4px 8px", textAlign:"center", color:"#22c55e", fontWeight:700 }}>{onTimeCount}</td>
                      <td style={{ padding:"4px 8px", textAlign:"center", color:"#f59e0b", fontWeight:700 }}>{lateCount}</td>
                      <td style={{ padding:"4px 8px", textAlign:"center", color:"#ef4444", fontWeight:700 }}>{absentCount}</td>
                      <td style={{ padding:"4px 8px", textAlign:"center", color:"#3b82f6", fontWeight:700 }}>{lwpCount}</td>
                      <td style={{ padding:"4px 8px", borderRight:`1px solid ${COLORS.border}`, minWidth:100 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                          <div style={{ flex:1, height:6, background:COLORS.border, borderRadius:3, overflow:"hidden" }}>
                            <div style={{ height:"100%", width:`${pct}%`, background:pctColor(pct) }}/>
                          </div>
                          <span style={{ fontWeight:700, minWidth:28, textAlign:"right" }}>{pct}%</span>
                        </div>
                      </td>
                      {Array.from({length:daysInMonth}, (_,i)=>i+1).map(d => {
                        const dateStr = `${yr}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
                        const row = byDate[dateStr];
                        return (
                          <td key={d} style={{ padding:2 }} title={row?.status || ""}>
                            <div style={{ width:13, height:13, borderRadius:3, background:dayColor(row), margin:"0 auto" }}/>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {stats.length===0 && <tr><td colSpan={6+daysInMonth} style={{ padding:20, textAlign:"center", color:COLORS.textMuted }}>No employees found</td></tr>}
              </tbody>
            </table>
          </div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:14, marginTop:12, paddingTop:10, borderTop:`1px solid ${COLORS.border}`, fontSize:11, color:COLORS.textMuted }}>
            {[["On Time","#22c55e"],["Late","#f59e0b"],["Absent","#ef4444"],["Weekend","#6b7280"],["Holiday","#a78bfa"],["LWP","#3b82f6"]].map(([l,c]) => (
              <span key={l} style={{ display:"flex", alignItems:"center", gap:5 }}><span style={{ width:9, height:9, borderRadius:3, background:c }}/>{l}</span>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MonthlyUserCard({ u, yr, mo, monthLabel, daysInMonth, attendance, leaves, officeConfig = {} }) {
  const { dayRows, shift, onTimeCount, lateCount, lwpCount, weekendCount, holidayCount, totalOtMins } =
    getUserMonthlyStats(u, yr, mo, daysInMonth, attendance, leaves, officeConfig);
  const totalDays = onTimeCount + lateCount + lwpCount;

  return (
    <div style={{ marginBottom:32 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
        <Avatar initials={u.avatar} size={36} color={roleColor(u.role)}/>
        <div>
          <div style={{ fontWeight:700, fontSize:15 }}>{u.name}</div>
          <div style={{ fontSize:12, color:COLORS.textMuted, textTransform:"capitalize" }}>{displayTitle(u)} · {shift.label}</div>
        </div>
      </div>

      <div style={{ textAlign:"center", fontSize:13, color:COLORS.textMuted, fontWeight:500, marginBottom:10 }}>{monthLabel}</div>

      <Card style={{ marginBottom:14, padding:"16px 20px", maxWidth:480, margin:"0 auto 14px" }}>
        <div style={{ fontSize:15, fontWeight:700, marginBottom:14, textAlign:"center" }}>Attendance Summary</div>
        {[
          { label:"On Time",        count:onTimeCount,  color:"#22c55e" },
          { label:"Late",           count:lateCount,    color:"#f59e0b" },
          { label:"Leave With Pay", count:lwpCount,     color:"#3b82f6" },
          { label:"Weekend",        count:weekendCount, color:"#6b7280" },
          { label:"Holidays",       count:holidayCount, color:"#a78bfa" },
        ].map(s => (
          <div key={s.label} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", marginBottom:6, background:COLORS.bg, borderRadius:8, border:`1px solid ${COLORS.border}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ color:s.color, fontSize:16 }}>●</span>
              <span style={{ fontSize:13, fontWeight:500 }}>{s.label}</span>
            </div>
            <span style={{ fontSize:13, fontWeight:700, color:s.color }}>{s.count} day(s)</span>
          </div>
        ))}
        <div style={{ marginTop:12, textAlign:"center", fontSize:13, color:COLORS.textMuted, fontWeight:600 }}>
          Total {totalDays} day(s){totalOtMins>0?` · OT: ${formatMinsAsHours(totalOtMins)}`:""}
        </div>
        {totalOtMins > 0 && (
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", marginTop:6, background:COLORS.primaryBg, borderRadius:8, border:`1px solid ${COLORS.primary}33` }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ color:COLORS.primary, fontSize:16 }}>⏱</span>
              <span style={{ fontSize:13, fontWeight:500 }}>Total Overtime</span>
            </div>
            <span style={{ fontSize:13, fontWeight:700, color:COLORS.primary }}>{formatMinsAsHours(totalOtMins)}</span>
          </div>
        )}
      </Card>

      <Card style={{ padding:0 }}>
        <div style={{ padding:"14px 18px 10px", fontSize:14, fontWeight:700, textAlign:"center", borderBottom:`1px solid ${COLORS.border}` }}>
          Attendance Details
        </div>

        {/* Desktop / tablet: table layout */}
        <div className="attendance-detail-table" style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:COLORS.bg }}>
                {["PUNCH DATE","IN TIME","OUT TIME","OVERTIME","STATUS"].map(h=>(
                  <th key={h} style={{ padding:"10px 16px", textAlign:"left", fontSize:11, fontWeight:700, color:COLORS.textMuted, letterSpacing:"0.5px", borderBottom:`1px solid ${COLORS.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dayRows.map(({ dateStr, rec, status, statusColor, otMins }) => (
                <tr key={dateStr} style={{ borderBottom:`1px solid ${COLORS.border}` }}>
                  <td style={{ padding:"10px 16px", fontWeight:500 }}>{dateStr}</td>
                  <td style={{ padding:"10px 16px", color:COLORS.textMuted, fontFamily:"monospace", fontSize:12 }}>
                    {rec?.check_in || "—"}
                  </td>
                  <td style={{ padding:"10px 16px", color:COLORS.textMuted, fontFamily:"monospace", fontSize:12 }}>
                    {rec?.check_out || "—"}
                  </td>
                  <td style={{ padding:"10px 16px" }}>
                    {otMins > 0
                      ? <span style={{ color:COLORS.primary, fontWeight:700, fontSize:12 }}>⏱ {formatMinsAsHours(otMins)}</span>
                      : <span style={{ color:COLORS.textMuted, fontSize:12 }}>—</span>}
                  </td>
                  <td style={{ padding:"10px 16px" }}>
                    <span style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"3px 9px", borderRadius:20, fontSize:11, fontWeight:700, color:statusColor, background:statusColor+"22", whiteSpace:"nowrap" }}>
                      <span style={{ fontSize:9 }}>●</span>{status}
                    </span>
                  </td>
                </tr>
              ))}
              {dayRows.length===0 && (
                <tr><td colSpan={5} style={{ padding:"20px", textAlign:"center", color:COLORS.textMuted }}>No records for this month</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Phone: single-column card list, no horizontal scrolling */}
        <div className="attendance-detail-cards">
          {dayRows.map(({ dateStr, rec, status, statusColor, otMins }) => {
            const d = new Date(dateStr + "T00:00:00");
            const niceDate = d.toLocaleDateString("en-US", { weekday:"short", day:"2-digit", month:"short" });
            return (
              <div key={dateStr} style={{ padding:"12px 16px", borderBottom:`1px solid ${COLORS.border}` }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, marginBottom:6 }}>
                  <span style={{ fontWeight:600, fontSize:13 }}>{niceDate}</span>
                  <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 9px", borderRadius:20, fontSize:11, fontWeight:700, color:statusColor, background:statusColor+"22", whiteSpace:"nowrap" }}>
                    <span style={{ fontSize:9 }}>●</span>{status}
                  </span>
                </div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:"4px 16px", fontSize:12, color:COLORS.textMuted }}>
                  <span>IN: <b style={{ color:COLORS.text, fontFamily:"monospace", fontWeight:500 }}>{rec?.check_in || "—"}</b></span>
                  <span>OUT: <b style={{ color:COLORS.text, fontFamily:"monospace", fontWeight:500 }}>{rec?.check_out || "—"}</b></span>
                  {otMins > 0 && <span style={{ color:COLORS.primary, fontWeight:700 }}>⏱ OT: {formatMinsAsHours(otMins)}</span>}
                </div>
              </div>
            );
          })}
          {dayRows.length===0 && (
            <div style={{ padding:"20px", textAlign:"center", color:COLORS.textMuted, fontSize:13 }}>No records for this month</div>
          )}
        </div>
      </Card>
    </div>
  );
}


function AttendanceTab({ user, users, attendance, leaves, reload, officeConfig = {}, addNotif }) {
  const [action, setAction] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState(null);
  const [locErr, setLocErr] = useState("");
  const [gettingLoc, setGettingLoc] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filterDate, setFilterDate] = useState(today());
  const [filterUser, setFilterUser] = useState("all");
  const [attView, setAttView] = useState("daily");
  const [monthlyMonth, setMonthlyMonth] = useState(() => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; });
  const [monthlyUser, setMonthlyUser] = useState("all");
  const videoRef = useRef(); const canvasRef = useRef(); const streamRef = useRef();
  const [nowTick, setNowTick] = useState(Date.now());

  // Live ticker — re-renders every 30s so the "time elapsed since check-in" stays fresh
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // FIX: use Number() coercion — user.id from login may be string, a.user_id from DB is int
  const myToday = attendance.filter(a => Number(a.user_id) === Number(user.id) && a.date === today());
  const checkedIn = myToday.find(a => !a.check_out);                    // checked in, no checkout yet
  const completedRecord = myToday.find(a => a.check_out);               // already has a checkout
  const alreadyDone = !!completedRecord && !checkedIn;                  // done but allow update
  const isManager = isManagerOrCEO(user.role);

  // ── Out-of-office check-in approval queue ─────────────────────────────
  // IMPORTANT: these live in the generic "companies" table (entity_type="att_approval"),
  // NOT as extra columns on "attendance" — the attendance table has a fixed schema on
  // the server, and adding unknown columns there silently broke every check-in
  // (both in-range and out-of-range) because the insert was rejected. Keeping
  // "attendance" writes to their original known-good shape fixes that, and this
  // queue keeps the pending workflow entirely separate until a CEO approves it —
  // only then does a normal, schema-safe row get written to "attendance".
  const [pendingReqs, setPendingReqs] = useState([]);
  async function loadPendingReqs() {
    const rows = (await db.get("companies", "entity_type=eq.att_approval")) || [];
    const parsed = rows.map(r => {
      let data = {};
      try { data = JSON.parse(r.note || "{}"); } catch { data = {}; }
      return { rowId: r.id, ...data };
    }).filter(r => r.status === "pending");
    setPendingReqs(parsed);
  }
  useEffect(() => { loadPendingReqs(); }, []);

  const myPendingCheckin = pendingReqs.find(r => Number(r.user_id) === Number(user.id) && r.date === today() && (r.att_type||"checkin") === "checkin");
  const myPendingCheckout = pendingReqs.find(r => Number(r.user_id) === Number(user.id) && r.date === today() && r.att_type === "checkout");
  const myPendingToday = myPendingCheckin || myPendingCheckout; // kept for existing "disable the button" checks below
  const pendingApprovals = isCEO(user.role) ? pendingReqs.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")) : [];

  async function approveAttendanceRequest(r) {
    if (r.att_type === "checkout") {
      await db.update("attendance", r.target_record_id, {
        check_out: r.check_out_time, check_out_photo: r.photo,
        check_out_location: r.location, check_out_location_display: r.location_display, check_out_maps_url: r.location_maps_url
      });
      await db.delete("companies", r.rowId);
      if (addNotif) await addNotif(r.user_id, `✅ Your ${r.date} check-out (outside office range) was approved by ${user.name}.`);
      await loadPendingReqs(); await reload();
      return;
    }
    const newId = typeof crypto !== "undefined" && crypto.randomUUID
      ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
      : Math.floor(Math.random() * 2147483647);
    await db.insert("attendance", {
      id: newId, user_id: r.user_id, date: r.date,
      check_in: r.check_in_time, check_out: null, photo: r.photo,
      location: r.location, location_display: r.location_display, location_maps_url: r.location_maps_url
    });
    await db.delete("companies", r.rowId);
    if (addNotif) await addNotif(r.user_id, `✅ Your ${r.date} check-in (outside office range) was approved by ${user.name} — it now counts as Present.`);
    await loadPendingReqs(); await reload();
  }
  async function rejectAttendanceRequest(r) {
    await db.delete("companies", r.rowId);
    if (r.att_type === "checkout") {
      if (addNotif) await addNotif(r.user_id, `❌ Your ${r.date} check-out (outside office range) was rejected by ${user.name}.`);
    } else {
      if (addNotif) await addNotif(r.user_id, `❌ Your ${r.date} check-in (outside office range) was rejected by ${user.name} — it will be marked Absent.`);
    }
    await loadPendingReqs();
  }

  function startCamera() {
    navigator.mediaDevices.getUserMedia({ video: true }).then(stream => {
      streamRef.current = stream; videoRef.current.srcObject = stream; setCapturing(true);
    }).catch(() => setLocErr("Camera access denied."));
  }
  function stopCamera() { streamRef.current?.getTracks().forEach(t => t.stop()); setCapturing(false); }
  function capturePhoto() {
    const c = canvasRef.current;
    // Scale down for storage: max 320px wide, JPEG 0.3 quality
    const maxW = 320;
    const vw = videoRef.current.videoWidth, vh = videoRef.current.videoHeight;
    const scale = Math.min(maxW / vw, 1);
    c.width = Math.round(vw * scale); c.height = Math.round(vh * scale);
    c.getContext("2d").drawImage(videoRef.current, 0, 0, c.width, c.height);
    setPhoto(c.toDataURL("image/jpeg", 0.3)); stopCamera();
  }
  function getLocation() {
    setGettingLoc(true); setLocErr("");
    navigator.geolocation.getCurrentPosition(pos => {
      setLocation({ lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) }); setGettingLoc(false);
    }, () => { setLocErr("Location denied. Please allow location access."); setGettingLoc(false); });
  }

  async function reverseGeocode(lat, lng) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
      const data = await res.json();
      if (data && data.display_name) {
        // Shorten: take first 2 meaningful parts
        const parts = data.display_name.split(",");
        return parts.slice(0, 3).join(", ").trim();
      }
    } catch {}
    return `${lat}°N, ${lng}°E`;
  }

  async function submitAttendance() {
    if (!photo || !location) { setLocErr("Both photo and location are required."); return; }
    setSubmitting(true);
    const locName = await reverseGeocode(location.lat, location.lng);
    const locCoords = `${location.lat},${location.lng}`;
    const mapsUrl = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
    const checkOutTime = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    if (action === "checkin") {
      // Don't trust the locally-loaded `attendance` state for this decision — it
      // can be stale (e.g. the tab/app was left open since this morning and
      // never refetched), which was letting a second, later check-in silently
      // create a whole separate row instead of being recognized as a checkout
      // for the record that already exists. Ask the server directly, right now.
      const freshToday = (await db.get("attendance", `user_id=eq.${user.id}&date=eq.${today()}`)) || [];
      if (freshToday.length > 0) {
        const existingRecord = freshToday.find(a => !a.check_out) || freshToday[0];
        if (!existingRecord.check_out) {
          // Already checked in today (just not reflected in this session yet) —
          // treat this tap as the checkout for that record, not a new check-in.
          await db.update("attendance", existingRecord.id, {
            check_out: checkOutTime, check_out_photo: photo,
            check_out_location: locCoords, check_out_location_display: locName, check_out_maps_url: mapsUrl
          });
          alert(`You already checked in today at ${existingRecord.check_in} — recorded this as your check-out instead of a new check-in.`);
        } else {
          alert(`You already have a complete check-in/check-out for today (${existingRecord.check_in} – ${existingRecord.check_out}). Use "Update" from the Attendance tab if you need to correct today's checkout time.`);
        }
        await reload(); setPhoto(null); setLocation(null); setAction(null); setLocErr(""); setSubmitting(false);
        return;
      }
      const newId = typeof crypto !== "undefined" && crypto.randomUUID
        ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
        : Math.floor(Math.random() * 2147483647);
      const checkInTime = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
      // Geofence check — radius and the "always require approval" override both
      // come from Settings > Attendance, not hardcoded. Outside the allowed
      // radius (or when approval is forced for everyone), nothing is written to
      // "attendance" yet — it goes into the companies-table pending queue
      // instead, and only becomes a real attendance row once a CEO approves it
      // (see approveAttendanceRequest).
      const radiusKm = (officeConfig?.checkinRadiusMeters ?? 600) / 1000;
      const forceApproval = officeConfig?.requireApprovalForAll === true;
      const dist = distanceKm(Number(location.lat), Number(location.lng), OFFICE_LAT, OFFICE_LNG);
      const withinRange = !forceApproval && dist <= radiusKm;
      if (withinRange) {
        await db.insert("attendance", {
          id: newId, user_id: user.id, date: today(),
          check_in: checkInTime,
          check_out: null, photo,
          location: locCoords,
          location_display: locName,
          location_maps_url: mapsUrl
        });
      } else {
        await db.insert("companies", {
          id: newId, entity_type: "att_approval",
          company_name: `${user.name} — ${today()}`,
          note: JSON.stringify({
            att_type: "checkin", user_id: user.id, date: today(), check_in_time: checkInTime,
            photo, location: locCoords, location_display: locName, location_maps_url: mapsUrl,
            distance_km: dist.toFixed(2), status: "pending"
          }),
          created_by: user.id, created_at: new Date().toISOString()
        });
        const ceos = (users||[]).filter(u => isCEO(u.role));
        const reason = forceApproval ? "app check-ins currently require approval for everyone" : `outside the ${Math.round(radiusKm*1000)}m range`;
        await Promise.all(ceos.map(c => addNotif && addNotif(c.id, `📍 ${user.name} checked in (${reason}) — needs your approval to count for today.`)));
        alert(forceApproval
          ? `Check-ins currently require CEO approval for everyone. Your check-in was sent to the CEO and will count once approved (it'll be marked Absent otherwise).`
          : `You're ${dist.toFixed(1)}km from the office — outside the ${Math.round(radiusKm*1000)}m auto-approve range. Your check-in was sent to the CEO for approval and will count once approved (it'll be marked Absent otherwise).`);
        await loadPendingReqs();
      }
    } else {
      // action === "checkout" (also covers the "Update" correction flow, which
      // reuses this same branch) — target = open record (checkedIn) OR an
      // already-completed record (completedRecord) being corrected.
      const targetRecord = checkedIn || completedRecord;
      const radiusKm = (officeConfig?.checkinRadiusMeters ?? 600) / 1000;
      const forceApproval = officeConfig?.requireApprovalForAll === true;
      const dist = distanceKm(Number(location.lat), Number(location.lng), OFFICE_LAT, OFFICE_LNG);
      const withinRange = !forceApproval && dist <= radiusKm;
      if (withinRange) {
        await db.update("attendance", targetRecord.id, {
          check_out: checkOutTime,
          check_out_photo: photo,
          check_out_location: locCoords,
          check_out_location_display: locName,
          check_out_maps_url: mapsUrl
        });
      } else {
        const newId = typeof crypto !== "undefined" && crypto.randomUUID
          ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
          : Math.floor(Math.random() * 2147483647);
        await db.insert("companies", {
          id: newId, entity_type: "att_approval",
          company_name: `${user.name} — ${today()} (checkout)`,
          note: JSON.stringify({
            att_type: "checkout", user_id: user.id, date: today(), target_record_id: targetRecord.id,
            check_out_time: checkOutTime, photo, location: locCoords, location_display: locName, location_maps_url: mapsUrl,
            distance_km: dist.toFixed(2), status: "pending"
          }),
          created_by: user.id, created_at: new Date().toISOString()
        });
        const ceos = (users||[]).filter(u => isCEO(u.role));
        const reason = forceApproval ? "app check-outs currently require approval for everyone" : `outside the ${Math.round(radiusKm*1000)}m range`;
        await Promise.all(ceos.map(c => addNotif && addNotif(c.id, `📍 ${user.name} checked out (${reason}) — needs your approval to count for today.`)));
        alert(forceApproval
          ? `Check-outs currently require CEO approval for everyone. Your check-out was sent to the CEO and will apply once approved.`
          : `You're ${dist.toFixed(1)}km from the office — outside the ${Math.round(radiusKm*1000)}m auto-approve range. Your check-out was sent to the CEO for approval and will apply once approved.`);
        await loadPendingReqs();
      }
    }
    await reload(); setPhoto(null); setLocation(null); setAction(null); setLocErr(""); setSubmitting(false);
  }

  // FIX #10: parseTimeMins is now defined at module level — shared across all tabs

  // Compute attendance status for a record
  function getAttendanceStatus(a, userShift, dateStr) {
    const allShifts = resolveShifts(officeConfig);
    const shift = allShifts[userShift] || allShifts.morning || SHIFTS.morning;
    const [shiftH, shiftM] = shift.start.split(":").map(Number);
    const [shiftEndH, shiftEndM] = shift.end.split(":").map(Number);
    const GRACE = officeConfig?.graceTime ?? 15;

    // Check weekend/holiday first
    if (dateStr && isWeekendOrHoliday(dateStr, officeConfig, a._userObj)) {
      if (!a || !a.check_in) return { label: "Weekend/Holiday", color: "#6b7280", bg: COLORS.card };
    }

    if (!a || !a.check_in) {
      if (a && a.approval_status === "pending") return { label: "Pending Approval", color: COLORS.warning, bg: COLORS.warningBg };
      return { label: "Absent", color: "#f43f5e", bg: COLORS.dangerBg };
    }

    const inMins = parseTimeMins(a.check_in);
    const outMins = a.check_out ? parseTimeMins(a.check_out) : null;

    const shiftStartMins = shiftH * 60 + shiftM;
    const shiftEndMins = shiftEndH * 60 + shiftEndM;
    const isLate = inMins !== null && (inMins - shiftStartMins) > GRACE;
    const isEarlyOut = outMins !== null && outMins < shiftEndMins - 15;

    if (isLate && isEarlyOut) return { label: "Late & Early-Out", color: "#9333ea", bg: "#faf5ff" };
    if (isLate) return { label: "Late-In", color: "#f59e0b", bg: COLORS.warningBg };
    if (isEarlyOut) return { label: "Early-Out", color: "#ea580c", bg: "#fff7ed" };
    if (a.check_out) return { label: "On-Time", color: "#10b981", bg: "#0f1a12" };
    return { label: "In Office", color: "#86efac", bg: "#1a1f00" };
  }

  const records = attendance.filter(a => (filterDate === "" || a.date === filterDate) && (filterUser === "all" || Number(a.user_id) === parseInt(filterUser)));
  const displayRecords = isManager ? records : records.filter(a => Number(a.user_id) === Number(user.id));

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"flex-end", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div style={{ display:"flex", gap:6, background:COLORS.card, borderRadius:10, padding:4 }}>
          {["daily","monthly"].map((v,i,arr)=>(
            <React.Fragment key={v}>
              <button onClick={()=>setAttView(v)} style={{ padding:"7px 18px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:attView===v?700:400, background:attView===v?"#c8f135":"transparent", color:attView===v?"#111111":"#7a7a8a", transition:"background 0.15s,color 0.15s" }}>
                {v === "daily" ? "📅 Daily" : "📊 Monthly"}
              </button>
              {i < arr.length-1 && attView!==v && attView!==arr[i+1] && <span style={{ color:COLORS.border, fontSize:14, userSelect:"none", flexShrink:0 }}>|</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {isCEO(user.role) && pendingApprovals.length > 0 && (
        <Card style={{ marginBottom:18, border:`1px solid ${COLORS.warning}` }}>
          <div style={{ fontSize:14, fontWeight:700, color:COLORS.warning, marginBottom:12 }}>⏳ Attendance Approvals Needed ({pendingApprovals.length})</div>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {pendingApprovals.map(a => {
              const u = users.find(x => Number(x.id) === Number(a.user_id));
              return (
                <div key={a.rowId} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 12px", borderRadius:10, background:COLORS.bg, flexWrap:"wrap" }}>
                  <Avatar initials={u?.avatar} size={32} color={roleColor(u?.role)} photo={getPhoto(u?.id)} />
                  <div style={{ flex:1, minWidth:180 }}>
                    <div style={{ fontWeight:600, fontSize:13.5 }}>
                      {u?.name || "Unknown"} <span style={{ fontWeight:400, color:COLORS.textMuted }}>— {a.date}</span>
                      <span style={{ marginLeft:8, fontSize:10.5, fontWeight:700, padding:"1px 8px", borderRadius:20, background:a.att_type==="checkout"?`${COLORS.info}22`:`${COLORS.warning}22`, color:a.att_type==="checkout"?COLORS.info:COLORS.warning }}>
                        {a.att_type==="checkout" ? "CHECK-OUT" : "CHECK-IN"}
                      </span>
                    </div>
                    <div style={{ fontSize:11.5, color:COLORS.textMuted, marginTop:2 }}>
                      {a.att_type==="checkout" ? `Checked out ${a.check_out_time}` : `Checked in ${a.check_in_time}`} · {a.distance_km}km from office
                      {a.location_maps_url && <> · <a href={a.location_maps_url} target="_blank" rel="noopener noreferrer" style={{ color:COLORS.primary }}>{a.location_display || "View location"}</a></>}
                    </div>
                  </div>
                  <div style={{ display:"flex", gap:8 }}>
                    <AsyncBtn onClick={()=>approveAttendanceRequest(a)} style={{ padding:"6px 14px", fontSize:12 }}>✓ Approve</AsyncBtn>
                    <Btn variant="ghost" onClick={()=>rejectAttendanceRequest(a)} style={{ padding:"6px 14px", fontSize:12 }}>✕ Reject</Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {!action && attView === "daily" && (() => {
        const nowD = new Date(nowTick);
        const hour = nowD.getHours();
        const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
        const firstName = (user.name || "").split(" ")[0];
        const timeLabel = nowD.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
        const [timeNum, timeAmPm] = timeLabel.split(" ");
        const dateLabel = nowD.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

        // Status pill for the info row (On-Time / Late-In / Absent / In Office)
        const statusInfo = checkedIn ? getAttendanceStatus(checkedIn, user.shift, today())
          : completedRecord ? getAttendanceStatus(completedRecord, user.shift, today())
          : null;

        const checkInPhoto = checkedIn?.photo || completedRecord?.photo || null;
        const checkOutPhoto = completedRecord?.check_out_photo || null;
        const checkInTime = checkedIn?.check_in || completedRecord?.check_in || myPendingToday?.check_in_time || "00:00";
        const checkOutTime = completedRecord?.check_out || "00:00";
        const checkInLink = checkedIn?.location_maps_url || completedRecord?.location_maps_url || null;
        const checkOutLink = completedRecord?.check_out_maps_url || null;
        const checkInLocName = checkedIn?.location_display || completedRecord?.location_display || myPendingToday?.location_display || "Link";
        const checkOutLocName = completedRecord?.check_out_location_display || "Link";

        const mainAction = !checkedIn && !alreadyDone ? "checkin" : "checkout";
        const mainLabel = myPendingToday ? "Pending Approval" : !checkedIn && !alreadyDone ? "Check In" : alreadyDone ? "Update" : "Check Out";

        return (
        <div style={{ marginBottom: 24, maxWidth: 420, marginLeft: "auto", marginRight: "auto" }}>
          {/* Greeting header */}
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:18 }}>
            <Avatar initials={user.avatar} size={48} color={COLORS.primary} photo={getPhoto(user.id)} />
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:18, fontWeight:700, color:COLORS.text }}>{greeting}, {firstName} 👋</div>
              <div style={{ fontSize:13, color:COLORS.textMuted }}>Have a productive day</div>
            </div>
          </div>

          {myPendingCheckin && (
            <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:12, padding:"12px 14px", marginBottom:16, fontSize:12.5, color:COLORS.text }}>
              <div style={{ fontWeight:700, color:COLORS.warning, marginBottom:3 }}>⏳ Check-in Pending CEO Approval</div>
              You checked in at {myPendingCheckin.check_in_time}, about {myPendingCheckin.distance_km}km from the office. This won't count as Present until the CEO approves it; if it's rejected (or never reviewed), today will be marked Absent.
            </div>
          )}
          {myPendingCheckout && (
            <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:12, padding:"12px 14px", marginBottom:16, fontSize:12.5, color:COLORS.text }}>
              <div style={{ fontWeight:700, color:COLORS.warning, marginBottom:3 }}>⏳ Check-out Pending CEO Approval</div>
              You checked out at {myPendingCheckout.check_out_time}, about {myPendingCheckout.distance_km}km from the office. It won't be recorded until the CEO approves it.
            </div>
          )}

          {/* Big time pill */}
          <div style={{ background: COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:18, padding:"12px 0", textAlign:"center", marginBottom:16 }}>
            <div style={{ fontSize:30, fontWeight:800, color:COLORS.text, letterSpacing:"0.5px" }}>
              {timeNum} <span style={{ fontSize:16, fontWeight:700 }}>{timeAmPm}</span>
            </div>
            <div style={{ fontSize:13, color:COLORS.textMuted, marginTop:2 }}>{dateLabel}</div>
          </div>

          {/* Check-in / Check-out picture row */}
          <div style={{ display:"flex", gap:10, marginBottom:10 }}>
            {["in","out"].map(kind => {
              const ph = kind === "in" ? checkInPhoto : checkOutPhoto;
              return (
                <div key={kind} style={{ flex:1, background:COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:14, padding:"14px 10px", textAlign:"center", minHeight:64, display:"flex", alignItems:"center", justifyContent:"center", overflow:"hidden" }}>
                  {ph ? (
                    <img src={ph} alt={`Check-${kind}`} style={{ width:44, height:44, borderRadius:10, objectFit:"cover" }}/>
                  ) : (
                    <div style={{ fontSize:13, fontWeight:700, color:COLORS.text, lineHeight:1.3 }}>
                      Check-{kind === "in" ? "In" : "Out"}<br/>Picture
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Check-in / status / check-out info row */}
          <div style={{ display:"flex", alignItems:"stretch", gap:10, background:COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:14, padding:"10px 12px", marginBottom:24 }}>
            <div style={{ flex:1, minWidth:0, textAlign:"left" }}>
              <div style={{ fontSize:12, fontWeight:700, color:COLORS.text }}>Check In</div>
              <div style={{ fontSize:11, color:COLORS.textMuted }}>🕐 {checkInTime}</div>
              <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>Location:</div>
              {checkInLink ? <a href={checkInLink} target="_blank" rel="noreferrer" style={{ fontSize:11, color:COLORS.info, lineHeight:1.3 }}>{checkInLocName}</a> : <div style={{ fontSize:11, color:COLORS.textMuted }}>—</div>}
            </div>
            <div style={{ display:"flex", alignItems:"center" }}>
              <Badge label={statusInfo ? statusInfo.label : "Not Started"} color={statusInfo ? statusInfo.color : COLORS.textMuted}/>
            </div>
            <div style={{ flex:1, minWidth:0, textAlign:"right" }}>
              <div style={{ fontSize:12, fontWeight:700, color:COLORS.text }}>Check Out</div>
              <div style={{ fontSize:11, color:COLORS.textMuted }}>🕐 {checkOutTime}</div>
              <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>Location:</div>
              {checkOutLink ? <a href={checkOutLink} target="_blank" rel="noreferrer" style={{ fontSize:11, color:COLORS.info, lineHeight:1.3 }}>{checkOutLocName}</a> : <div style={{ fontSize:11, color:COLORS.textMuted }}>—</div>}
            </div>
          </div>

          {/* Big circular check-in/out button */}
          <div style={{ display:"flex", justifyContent:"center" }}>
            <div onClick={() => { if (myPendingToday) return; setAction(mainAction); getLocation(); startCamera(); }}
              style={{ width:200, height:200, borderRadius:"50%", background:`${COLORS.primary}14`, display:"flex", alignItems:"center", justifyContent:"center", cursor: myPendingToday ? "not-allowed" : "pointer", opacity: myPendingToday ? 0.55 : 1 }}>
              <div style={{ width:148, height:148, borderRadius:"50%", background:`${COLORS.primary}22`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <div style={{ width:96, height:96, borderRadius:"50%", background:`linear-gradient(135deg, ${COLORS.primary}, ${COLORS.primaryLight})`, display:"flex", alignItems:"center", justifyContent:"center", boxShadow:`0 8px 24px ${COLORS.primary}55`, textAlign:"center" }}>
                  <span style={{ fontSize:14, fontWeight:800, color:"#111111" }}>{mainLabel}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {action && (
        <Card style={{ marginBottom: 24 }}>
          <h3 style={{ margin: "0 0 16px", fontWeight: 700 }}>
            {action === "checkin" ? "📥 Check In" : alreadyDone ? "🔄 Update Check-Out" : "📤 Check Out"} — Camera & Location Required
          </h3>
          <div className="two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>📸 Take Photo</div>
              {!photo ? <>
                <video ref={videoRef} autoPlay style={{ width: "100%", borderRadius: 10, background: "#000", minHeight: 180 }} />
                <canvas ref={canvasRef} style={{ display: "none" }} />
                {capturing ? <Btn onClick={capturePhoto} style={{ marginTop: 10, width: "100%" }}>Capture Photo</Btn> : <Btn onClick={startCamera} style={{ marginTop: 10, width: "100%" }}>Open Camera</Btn>}
              </> : <>
                <img src={photo} alt="captured" style={{ width: "100%", borderRadius: 10 }} />
                <Btn onClick={() => { setPhoto(null); startCamera(); }} variant="ghost" style={{ marginTop: 10, width: "100%" }}>Retake</Btn>
              </>}
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>📍 Location</div>
              {gettingLoc ? <div style={{ padding: 20, textAlign: "center", color: COLORS.textMuted }}>Getting location…</div> :
                location ? <div style={{ background: COLORS.primaryBg, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.success }}>✓ Location Captured</div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6 }}>Lat: {location.lat}</div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted }}>Lng: {location.lng}</div>
                  <Btn onClick={getLocation} variant="ghost" style={{ marginTop: 10, padding: "6px 12px", fontSize: 12 }}>Refresh</Btn>
                </div> : <div style={{ background: COLORS.dangerBg, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 13, color: COLORS.danger }}>Location not captured</div>
                  <Btn onClick={getLocation} style={{ marginTop: 10 }}>Get Location</Btn>
                </div>}
              {locErr && <div style={{ fontSize: 12, color: COLORS.danger, marginTop: 8 }}>{locErr}</div>}
              <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Btn onClick={submitAttendance} disabled={!photo || !location || submitting} style={{ flex: 1 }}>
                  {submitting ? "Saving…" : action === "checkin" ? "✓ Confirm Check In" : alreadyDone ? "🔄 Update Check-Out" : "✓ Confirm Check Out"}
                </Btn>
                <Btn onClick={() => { setAction(null); stopCamera(); setPhoto(null); setLocation(null); setLocErr(""); }} variant="ghost">Cancel</Btn>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* MONTHLY VIEW - per your reference image */}
      {attView === "monthly" && (
        <MonthlyAttendanceView
          users={users} user={user} attendance={attendance||[]} leaves={leaves||[]}
          isManager={isManager} monthlyMonth={monthlyMonth} monthlyUser={monthlyUser}
          setMonthlyMonth={setMonthlyMonth} setMonthlyUser={setMonthlyUser} officeConfig={officeConfig}
        />
      )}

      {attView === "daily" && <Card>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Attendance Records</h3>
          <div style={{ display: "flex", gap: 10 }}>
            <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "7px 12px", fontSize: 13, fontFamily: "'Inter','DM Sans',sans-serif" }} />
            {isManager && <select value={filterUser} onChange={e => setFilterUser(e.target.value)} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "7px 12px", fontSize: 13, fontFamily: "'Inter','DM Sans',sans-serif" }}>
              <option value="all">All Employees</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>}
          </div>
        </div>
        {isManager ? (
          // CEO & Manager: unchanged — full table on every screen size (their own scroll behavior preserved)
          <div className="overflow-table" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: COLORS.bg }}>
                  {["Employee", "Date", "Check In", "Location In", "Photo", "Check Out", "Location Out", "Hours", "Overtime", "Status"].map(h => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayRecords.map(a => {
                  const u = users.find(u => u.id === a.user_id);
                  const hrs = a.check_out && a.check_in ? (() => { try { return ((new Date(`2000-01-01 ${a.check_out}`) - new Date(`2000-01-01 ${a.check_in}`)) / 3600000).toFixed(1); } catch { return "-"; } })() : "-";
                  return (
                    <tr key={a.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                      <td style={{ padding: "10px 12px" }}><div style={{ display: "flex", alignItems: "center", gap: 8 }}><Avatar initials={u?.avatar || "?"} size={26} color={roleColor(u?.role)} photo={getPhoto(u?.id)} /><span style={{ fontWeight: 500 }}>{u?.name || "Unknown"}</span></div></td>
                      <td style={{ padding: "10px 12px", color: COLORS.textMuted }}>{a.date}</td>
                      <td style={{ padding: "10px 12px", fontWeight: 500 }}>{a.check_in}</td>
                      <td style={{ padding: "10px 12px" }}>
                        {a.location_display
                          ? <a href={a.location_maps_url || `https://www.google.com/maps?q=${a.location}`} target="_blank" rel="noreferrer"
                              style={{ fontSize: 11, color: COLORS.info, textDecoration: "none", display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                              📍 <span style={{ textDecoration: "underline", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block" }}>{a.location_display}</span>
                            </a>
                          : "—"}
                      </td>
                      <td style={{ padding: "10px 12px" }}>{a.photo && <img src={a.photo} alt="in" style={{ width: 34, height: 34, borderRadius: 6, objectFit: "cover" }} />}</td>
                      <td style={{ padding: "10px 12px" }}>{a.check_out || "—"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        {a.check_out_location_display
                          ? <a href={a.check_out_maps_url || `https://www.google.com/maps?q=${a.check_out_location}`} target="_blank" rel="noreferrer"
                              style={{ fontSize: 11, color: COLORS.info, textDecoration: "none", display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                              📍 <span style={{ textDecoration: "underline", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block" }}>{a.check_out_location_display}</span>
                            </a>
                          : "—"}
                      </td>
                      <td style={{ padding: "10px 12px", fontWeight: 500 }}>{hrs !== "-" ? `${hrs}h` : "—"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        {(() => {
                          const u2 = users.find(u => u.id === a.user_id);
                          const shiftKey = u2?.shift || "morning";
                          const shiftStart = u2?.shift_start || resolveShifts(officeConfig)[shiftKey]?.start || "08:00";
                          const shiftEnd = u2?.shift_end || resolveShifts(officeConfig)[shiftKey]?.end || "16:00";
                          const [shS, shM] = shiftStart.split(":").map(Number);
                          const GRACE = officeConfig?.graceTime ?? 15;
                          const inMins = parseTimeMins(a.check_in);
                          const isLateToday = inMins !== null && (inMins-(shS*60+shM)) > GRACE;
                          // Late-in days don't earn overtime.
                          const otMins = isLateToday ? 0 : calcOvertimeMinutes(a.check_out, shiftEnd, officeConfig?.overtimeGraceMinutes ?? 60);
                          return otMins > 0
                            ? <span style={{ color:COLORS.primary, fontWeight:700, fontSize:12 }}>⏱ {formatMinsAsHours(otMins)}</span>
                            : <span style={{ color:COLORS.textMuted, fontSize:12 }}>—</span>;
                        })()}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {(() => {
                          const u2 = users.find(u => u.id === a.user_id);
                          const st = getAttendanceStatus(a, u2?.shift || "morning", a.date || selectedDate);
                          return <span style={{ background: st.bg, color: st.color, fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 20, border: `1px solid ${st.color}33`, whiteSpace: "nowrap" }}>{st.label}</span>;
                        })()}
                      </td>
                    </tr>
                  );
                })}
                {displayRecords.length === 0 && <tr><td colSpan={10} style={{ padding: "24px", textAlign: "center", color: COLORS.textMuted }}>No records for selected date</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            {/* Everyone except CEO/Manager: table on desktop, single-screen card list on phone (no horizontal scroll) */}
            <div className="attendance-detail-table" style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: COLORS.bg }}>
                    {["Date", "Check In", "Location In", "Check Out", "Location Out", "Hours", "Overtime", "Status"].map(h => (
                      <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayRecords.map(a => {
                    const u2 = users.find(u => u.id === a.user_id);
                    const hrs = a.check_out && a.check_in ? (() => { try { return ((new Date(`2000-01-01 ${a.check_out}`) - new Date(`2000-01-01 ${a.check_in}`)) / 3600000).toFixed(1); } catch { return "-"; } })() : "-";
                    const shiftKey = u2?.shift || "morning";
                    const shiftStart = u2?.shift_start || resolveShifts(officeConfig)[shiftKey]?.start || "08:00";
                    const shiftEnd = u2?.shift_end || resolveShifts(officeConfig)[shiftKey]?.end || "16:00";
                    const [shS, shM] = shiftStart.split(":").map(Number);
                    const GRACE = officeConfig?.graceTime ?? 15;
                    const inMins = parseTimeMins(a.check_in);
                    const isLateToday = inMins !== null && (inMins-(shS*60+shM)) > GRACE;
                    const otMins = isLateToday ? 0 : calcOvertimeMinutes(a.check_out, shiftEnd, officeConfig?.overtimeGraceMinutes ?? 60);
                    const st = getAttendanceStatus(a, shiftKey, a.date || selectedDate);
                    return (
                      <tr key={a.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                        <td style={{ padding: "10px 12px", color: COLORS.textMuted }}>{a.date}</td>
                        <td style={{ padding: "10px 12px", fontWeight: 500 }}>{a.check_in}</td>
                        <td style={{ padding: "10px 12px" }}>
                          {a.location_display
                            ? <a href={a.location_maps_url || `https://www.google.com/maps?q=${a.location}`} target="_blank" rel="noreferrer"
                                style={{ fontSize: 11, color: COLORS.info, textDecoration: "none", display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                                📍 <span style={{ textDecoration: "underline", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block" }}>{a.location_display}</span>
                              </a>
                            : "—"}
                        </td>
                        <td style={{ padding: "10px 12px" }}>{a.check_out || "—"}</td>
                        <td style={{ padding: "10px 12px" }}>
                          {a.check_out_location_display
                            ? <a href={a.check_out_maps_url || `https://www.google.com/maps?q=${a.check_out_location}`} target="_blank" rel="noreferrer"
                                style={{ fontSize: 11, color: COLORS.info, textDecoration: "none", display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                                📍 <span style={{ textDecoration: "underline", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block" }}>{a.check_out_location_display}</span>
                              </a>
                            : "—"}
                        </td>
                        <td style={{ padding: "10px 12px", fontWeight: 500 }}>{hrs !== "-" ? `${hrs}h` : "—"}</td>
                        <td style={{ padding: "10px 12px" }}>
                          {otMins > 0
                            ? <span style={{ color:COLORS.primary, fontWeight:700, fontSize:12 }}>⏱ {formatMinsAsHours(otMins)}</span>
                            : <span style={{ color:COLORS.textMuted, fontSize:12 }}>—</span>}
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <span style={{ background: st.bg, color: st.color, fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 20, border: `1px solid ${st.color}33`, whiteSpace: "nowrap" }}>{st.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                  {displayRecords.length === 0 && <tr><td colSpan={8} style={{ padding: "24px", textAlign: "center", color: COLORS.textMuted }}>No records for selected date</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="attendance-detail-cards">
              {displayRecords.map(a => {
                const u2 = users.find(u => u.id === a.user_id);
                const hrs = a.check_out && a.check_in ? (() => { try { return ((new Date(`2000-01-01 ${a.check_out}`) - new Date(`2000-01-01 ${a.check_in}`)) / 3600000).toFixed(1); } catch { return "-"; } })() : "-";
                const shiftKey = u2?.shift || "morning";
                const shiftStart = u2?.shift_start || resolveShifts(officeConfig)[shiftKey]?.start || "08:00";
                const shiftEnd = u2?.shift_end || resolveShifts(officeConfig)[shiftKey]?.end || "16:00";
                const [shS, shM] = shiftStart.split(":").map(Number);
                const GRACE = officeConfig?.graceTime ?? 15;
                const inMins = parseTimeMins(a.check_in);
                const isLateToday = inMins !== null && (inMins-(shS*60+shM)) > GRACE;
                const otMins = isLateToday ? 0 : calcOvertimeMinutes(a.check_out, shiftEnd, officeConfig?.overtimeGraceMinutes ?? 60);
                const st = getAttendanceStatus(a, shiftKey, a.date || selectedDate);
                return (
                  <div key={a.id} style={{ padding:"12px 16px", borderBottom:`1px solid ${COLORS.border}` }}>
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, marginBottom:6 }}>
                      <span style={{ fontWeight:600, fontSize:13 }}>{a.date}</span>
                      <span style={{ background: st.bg, color: st.color, fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 20, border: `1px solid ${st.color}33`, whiteSpace: "nowrap" }}>{st.label}</span>
                    </div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:"4px 16px", fontSize:12, color:COLORS.textMuted }}>
                      <span>IN: <b style={{ color:COLORS.text, fontFamily:"monospace", fontWeight:500 }}>{a.check_in || "—"}</b></span>
                      <span>OUT: <b style={{ color:COLORS.text, fontFamily:"monospace", fontWeight:500 }}>{a.check_out || "—"}</b></span>
                      <span>Hours: <b style={{ color:COLORS.text, fontWeight:500 }}>{hrs !== "-" ? `${hrs}h` : "—"}</b></span>
                      {otMins > 0 && <span style={{ color:COLORS.primary, fontWeight:700 }}>⏱ OT: {formatMinsAsHours(otMins)}</span>}
                    </div>
                    {(a.location_display || a.check_out_location_display) && (
                      <div style={{ display:"flex", flexWrap:"wrap", gap:"4px 14px", fontSize:11, marginTop:6 }}>
                        {a.location_display && (
                          <a href={a.location_maps_url || `https://www.google.com/maps?q=${a.location}`} target="_blank" rel="noreferrer"
                            style={{ color: COLORS.info, textDecoration: "underline" }}>📍 In: {a.location_display}</a>
                        )}
                        {a.check_out_location_display && (
                          <a href={a.check_out_maps_url || `https://www.google.com/maps?q=${a.check_out_location}`} target="_blank" rel="noreferrer"
                            style={{ color: COLORS.info, textDecoration: "underline" }}>📍 Out: {a.check_out_location_display}</a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {displayRecords.length === 0 && (
                <div style={{ padding:"20px", textAlign:"center", color:COLORS.textMuted, fontSize:13 }}>No records for selected date</div>
              )}
            </div>
          </>
        )}
      </Card>}
    </div>
  );
}

const AWARDED_STATUSES = [
  "Waiting for PG & CS",
  "Payment Pending",
  "Waiting for L/C",
  "Goods Ready at Factory",
  "On the way to Warehouse",
  "Ready for Shipment",
  "Goods Shipped",
  "Waiting for Custom Clearance",
  "Delivered at Plant Store",
  "Waiting for PLI",
  "Waiting for R&I",
  "Bill Submitted",
  "10% Bill Remain",
  "Completed",
];

const inlineInput = {
  border: `1.5px solid #94a3b8`,
  borderRadius: 6,
  padding: "5px 7px",
  fontSize: 13,
  fontFamily: "'Inter', 'DM Sans', sans-serif",
  background: COLORS.card,
  width: "100%",
  boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  color: COLORS.text,
};

// Free-text "Note" cell on the Active Tasks table — anyone can write one, no
// approval needed. Local draft + explicit save (rather than autosave per
// keystroke) to avoid firing a request on every character typed.
// Phone-only view switcher for Task Management's lists (Work Station, Active,
// Submitted, Awarded, Completed, Expired, Upcoming). Invisible on desktop/tablet
// (CSS-gated via .task-view-switcher) — the normal table is always used there.
function TaskViewSwitcher({ mode, setMode }) {
  const opts = [
    { id: "table", label: "📊 Table" },
    { id: "cards", label: "🗂️ Cards" },
    { id: "compact", label: "📋 Compact" },
  ];
  return (
    <div className="task-view-switcher" style={{ gap:6, marginBottom:12, flexWrap:"wrap" }}>
      {opts.map(o => (
        <button key={o.id} onClick={()=>setMode(o.id)}
          style={{ padding:"6px 12px", borderRadius:20, border:`1.5px solid ${mode===o.id?COLORS.primary:COLORS.border}`, background:mode===o.id?COLORS.primary:COLORS.card, color:mode===o.id?"#111111":COLORS.text, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// "Cards" mode — every task fully expanded, label:value stacked top-to-bottom.
// Best when you want to read everything without any taps, at the cost of more scrolling.
function MobileTaskCards({ tasks, fields, renderActions, renderStatus, emptyText }) {
  if (!tasks.length) return <div style={{ padding:"24px", textAlign:"center", color:COLORS.textMuted }}>{emptyText}</div>;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
      {tasks.map(t => (
        <div key={t.id} style={{ border:`1px solid ${COLORS.border}`, borderRadius:10, padding:14, background:COLORS.card }}>
          <div style={{ marginBottom:8 }}>
            <div style={{ fontSize:11, color:COLORS.primary, fontWeight:700 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }}>{t.id} 🔗</a></div>
            <div style={{ fontSize:14, fontWeight:600, wordBreak:"break-word" }}>{t.title}</div>
            {renderStatus && <div style={{ marginTop:4 }}>{renderStatus(t)}</div>}
          </div>
          {fields.map(f => (
            <div key={f.label} style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"5px 0", borderBottom:`1px solid ${COLORS.border}` }}>
              <span style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, flexShrink:0 }}>{f.label}</span>
              <span style={{ fontSize:13, textAlign:"right", wordBreak:"break-word", minWidth:0 }}>{f.value(t)}</span>
            </div>
          ))}
          {renderActions && <div style={{ marginTop:10, display:"flex", justifyContent:"flex-end", flexWrap:"wrap", gap:6 }}>{renderActions(t)}</div>}
        </div>
      ))}
    </div>
  );
}

// "Compact" mode — just ID + Title + a chevron per task; tap to expand the rest.
// Best for scanning a long list quickly, one thing open at a time.
function MobileTaskCompact({ tasks, fields, renderActions, renderStatus, emptyText }) {
  const [openId, setOpenId] = useState(null);
  if (!tasks.length) return <div style={{ padding:"24px", textAlign:"center", color:COLORS.textMuted }}>{emptyText}</div>;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      {tasks.map(t => {
        const open = openId === t.id;
        return (
          <div key={t.id} style={{ border:`1px solid ${COLORS.border}`, borderRadius:10, background:COLORS.card, overflow:"hidden" }}>
            <div onClick={()=>setOpenId(open?null:t.id)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 12px", cursor:"pointer", gap:10 }}>
              <div style={{ minWidth:0, flex:1 }}>
                <div style={{ fontSize:11, color:COLORS.primary, fontWeight:700 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }}>{t.id} 🔗</a></div>
                <div style={{ fontSize:13, fontWeight:600, ...(open ? { whiteSpace:"normal", wordBreak:"break-word" } : { overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }) }}>{t.title}</div>
                {renderStatus && <div onClick={e=>e.stopPropagation()} style={{ marginTop:4 }}>{renderStatus(t)}</div>}
              </div>
              <span style={{ fontSize:16, color:COLORS.textMuted, flexShrink:0 }}>{open ? "▲" : "▼"}</span>
            </div>
            {open && (
              <div style={{ padding:"0 12px 12px" }}>
                {fields.map(f => (
                  <div key={f.label} style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"5px 0", borderBottom:`1px solid ${COLORS.border}` }}>
                    <span style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, flexShrink:0 }}>{f.label}</span>
                    <span style={{ fontSize:13, textAlign:"right", wordBreak:"break-word", minWidth:0 }}>{f.value(t)}</span>
                  </div>
                ))}
                {renderActions && <div style={{ marginTop:10, display:"flex", justifyContent:"flex-end", flexWrap:"wrap", gap:6 }}>{renderActions(t)}</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TaskNoteCell({ t, onSave }) {
  const [draft, setDraft] = useState(t.note || "");
  const [savingNote, setSavingNote] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dirty = draft !== (t.note || "");
  async function commit() {
    if (!dirty) return;
    setSavingNote(true);
    await onSave(t.id, draft);
    setSavingNote(false);
  }
  return (
    <div style={{ display:"flex", gap:4, alignItems:"flex-start", minWidth:140 }}>
      <textarea value={draft} onChange={e=>setDraft(e.target.value)}
        onFocus={()=>setExpanded(true)}
        onBlur={()=>setExpanded(false)}
        rows={expanded ? 4 : 1}
        title={draft || undefined}
        placeholder="Add a note…"
        style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 7px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text, minHeight:28, transition:"min-height 0.15s" }}/>
      {dirty && (
        <button onMouseDown={e=>e.preventDefault()} onClick={commit} disabled={savingNote} title="Save note" style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, opacity:savingNote?0.5:1 }}>
          {savingNote ? "…" : "💾"}
        </button>
      )}
    </div>
  );
}

// Wide task tables. The table box is sized to the SCREEN: from where it starts on the page down to the bottom of
// the window. That keeps its sideways scrollbar (at the bottom of the box) on screen on every tab, whatever the
// height of the header above it (Awarded has a summary bar, Active has filters, ...). Re-measured after every
// render and on window resize. Only as tall as needed when there are few rows.
function HScrollWrap({ children, className = "" }) {
  const outerRef = useRef(null);
  const mainRef = useRef(null);
  const fit = () => {
    const o = outerRef.current, m = mainRef.current;
    if (!o || !m) return;
    const top = o.getBoundingClientRect().top + window.pageYOffset; // distance from the very top of the page
    m.style.maxHeight = Math.max(320, window.innerHeight - top - 36) + "px";
  };
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(fit); // every render: picks up a header above that grew or shrank
  return (
    <div ref={outerRef} className={className}>
      <div ref={mainRef} style={{ overflowX: "auto", overflowY: "auto", maxHeight: "max(320px, calc(100vh - 460px))" }}>
        {children}
      </div>
    </div>
  );
}

// ── Awarded-task payment types ───────────────────────────────────────────────
// GENERAL: AIT and VAT are taken on the whole contract value.
//          Remaining = Contract − Received − AIT − VAT.
// BP     : paid in two stages.
//   1st  = BP_FIRST_PCT% of the contract against shipping documents — AIT/VAT are deducted from THIS amount.
//   2nd  = the rest — AIT/VAT deducted from this amount, and ALSO BP_RETENTION_PCT% of the TOTAL contract
//          value is held back as retention.
//          Remaining = (net of stage 1 + net of stage 2) − Received. Retention is shown separately: it is
//          held by the customer, so it is not counted as money still to be received.
// The 70 / 10 below are only the DEFAULTS. Each task can have its own split (tasks.bp_first_percent and
// tasks.bp_retention_percent); a blank/NULL value means "use the default".
const BP_FIRST_PCT = 70;
const BP_RETENTION_PCT = 10;
function bpPct(x, dflt) {
  if (x === null || x === undefined || x === "" || isNaN(Number(x))) return dflt;
  return Math.min(100, Math.max(0, Number(x)));
}
function calcBill(contract, aitPct, vatPct, received, type, firstPct, retPct) {
  const C = Number(contract) || 0;
  const a = (Number(aitPct) || 0) / 100;
  const v = (Number(vatPct) || 0) / 100;
  const rec = Number(received) || 0;
  if (type === "bp") {
    const fp = bpPct(firstPct, BP_FIRST_PCT), rp = bpPct(retPct, BP_RETENTION_PCT);
    const g1 = C * fp / 100;
    const g2 = C - g1;
    const retention = C * rp / 100;
    const s1 = { gross: g1, ait: g1 * a, vat: g1 * v };
    s1.net = s1.gross - s1.ait - s1.vat;
    const s2 = { gross: g2, ait: g2 * a, vat: g2 * v, retention };
    s2.net = s2.gross - s2.ait - s2.vat - retention;
    const netReceivable = s1.net + s2.net;
    return { type: "bp", firstPct: fp, retPct: rp, contract: C, aitTotal: s1.ait + s2.ait, vatTotal: s1.vat + s2.vat, retention, stage1: s1, stage2: s2, netReceivable, remaining: C > 0 ? netReceivable - rec : 0 };
  }
  const ait = C * a, vat = C * v;
  return { type: "general", contract: C, aitTotal: ait, vatTotal: vat, retention: 0, netReceivable: C - ait - vat, remaining: C > 0 ? C - rec - ait - vat : 0 };
}

function AwardedRow({ t, users, reload, addNotif, isManager, user, mobile = false, compact = false }) {
  const [localStatus, setLocalStatus] = useState(t.awarded_status || AWARDED_STATUSES[0]);
  const [localReceivedBill, setLocalReceivedBill] = useState(String(t.received_bill || ""));
  const [localAit, setLocalAit] = useState(String(t.ait_percent || ""));
  const [localVat, setLocalVat] = useState(String(t.vat_percent || ""));
  const [localRmrDate, setLocalRmrDate] = useState(t.rmr_date || "");
  const [localPayType, setLocalPayType] = useState(t.payment_type === "bp" ? "bp" : "general");
  const [showBp, setShowBp] = useState(false);
  const [localBpFirst, setLocalBpFirst] = useState(String(bpPct(t.bp_first_percent, BP_FIRST_PCT)));
  const [localBpRet, setLocalBpRet] = useState(String(bpPct(t.bp_retention_percent, BP_RETENTION_PCT)));
  const [localGoodsDelivered, setLocalGoodsDelivered] = useState(t.goods_delivered_date || "");
  const [localDeliveryDate, setLocalDeliveryDate] = useState(t.delivery_date || "");
  const [rowSaving, setRowSaving] = useState(false);
  const u = users.find(u => Number(u.id) === Number(t.assign_to));

  // Contract Amount editing — lets a Manager fix a mistake (e.g. a contract entered
  // as ৳ BDT that should actually have been $ USD) without redoing the whole Awarded flow.
  const [editingContract, setEditingContract] = useState(false);
  const [contractAmtDraft, setContractAmtDraft] = useState(String(t.contract_amount || ""));
  const [contractCurDraft, setContractCurDraft] = useState(t.contract_currency || "BDT");
  const [contractSaving, setContractSaving] = useState(false);

  const contractNum = parseFloat(t.contract_amount) || 0;
  const receivedNum = parseFloat(localReceivedBill) || 0;
  // AIT/VAT/Remaining depend on the payment type (General or BP) — see calcBill above
  const bill = calcBill(contractNum, localAit, localVat, receivedNum, localPayType, localBpFirst, localBpRet);
  const aitAmt = bill.aitTotal;
  const vatAmt = bill.vatTotal;
  const autoRemaining = bill.remaining;
  const curSym = (t.contract_currency || "BDT") === "USD" ? "$" : (t.contract_currency || "BDT") === "EUR" ? "€" : "৳";
  const fm = n => `${curSym}${Math.round(n).toLocaleString()}`;

  // Saved straight away (like the Status dropdown). Uses the STORED received/AIT/VAT so the saved
  // remaining_bill never mixes in numbers the person has typed but not saved yet.
  async function changePayType(val) {
    const prev = localPayType;
    setLocalPayType(val);
    const nb = calcBill(contractNum, t.ait_percent, t.vat_percent, t.received_bill, val, t.bp_first_percent, t.bp_retention_percent);
    const res = await db.update("tasks", t.id, { payment_type: val, remaining_bill: nb.remaining });
    if (res?.error) {
      setLocalPayType(prev);
      alert(/payment_type/i.test(res.message || "")
        ? "The database is missing the \"payment_type\" column.\n\nRun this once in phpMyAdmin → SQL:\n\n  ALTER TABLE tasks ADD COLUMN payment_type VARCHAR(10) NOT NULL DEFAULT 'general';"
        : `Failed to save the payment type: ${res.message || "Unknown error"}`);
      return;
    }
    await reload();
  }

  async function saveContractAmount() {
    setContractSaving(true);
    const amt = parseFloat(contractAmtDraft) || 0;
    let result = CONTRACT_CURRENCY_COLUMN_MISSING
      ? await db.update("tasks", t.id, { contract_amount: amt })
      : await db.update("tasks", t.id, { contract_amount: amt, contract_currency: contractCurDraft });

    // Backend table doesn't have contract_currency yet — retry without it so the
    // amount still saves (as BDT, the prior default) instead of silently failing.
    if (result?.error && /contract_currency/i.test(result.message || "")) {
      CONTRACT_CURRENCY_COLUMN_MISSING = true;
      result = await db.update("tasks", t.id, { contract_amount: amt });
    }

    setContractSaving(false);
    if (result?.error) {
      alert(`Failed to save: ${result.message || "Unknown error"}`);
      return;
    }
    if (CONTRACT_CURRENCY_COLUMN_MISSING && contractCurDraft === "USD") {
      alert(`⚠️ Amount saved, but the database is missing the "contract_currency" column needed to remember USD vs BDT — it saved as the default (৳ BDT) display.\n\nAsk whoever manages the database to run:\n\n  ALTER TABLE tasks ADD COLUMN contract_currency VARCHAR(10) DEFAULT 'BDT';\n\nOnce that's added, edit this amount again and pick USD — it'll stick correctly.`);
    }
    await reload();
    setEditingContract(false);
  }

  const statusColor = {
    "Payment Pending":"#dc2626","Waiting for L/C":"#d97706","Goods Ready at Factory":"#2563eb",
    "On the way to Warehouse":"#a8cc1f","Ready for Shipment":"#0891b2","Goods Shipped":"#059669",
    "Waiting for Custom Clearance":"#ea580c","Delivered at Plant Store":"#16a34a",
    "Waiting for PLI":"#dc2626","Waiting for R&I":"#b45309","Bill Submitted":"#2563eb","10% Bill Remain":"#f59e0b",
    "Completed":"#16a34a",
  }[localStatus] || "#a8cc1f";

  async function save(statusOverride) {
    const statusToSave = statusOverride !== undefined ? statusOverride : localStatus;
    setRowSaving(true);
    const updates = {
      awarded_status: statusToSave,
      received_bill: receivedNum,
      ait_percent: parseFloat(localAit) || 0,
      vat_percent: parseFloat(localVat) || 0,
      remaining_bill: autoRemaining,
      rmr_date: localRmrDate,
      goods_delivered_date: localGoodsDelivered,
      delivery_date: localDeliveryDate,
    };
    const movingToCompleted = statusToSave === "Completed" && t.status !== "completed";
    if (movingToCompleted && isManager) {
      updates.status = "completed";
    }

    // Attempt the full save. If ait_percent/vat_percent/goods_delivered_date columns
    // don't exist yet in the database, we get a silent error — catch it and retry
    // without those fields so the rest still saves correctly.
    let workingUpdates = updates;
    if (AIT_VAT_COLUMN_MISSING) {
      const { ait_percent, vat_percent, ...rest } = workingUpdates;
      workingUpdates = rest;
    }
    if (GOODS_DELIVERED_COLUMN_MISSING) {
      const { goods_delivered_date, ...rest } = workingUpdates;
      workingUpdates = rest;
    }
    if (AIT_VAT_COLUMN_MISSING || GOODS_DELIVERED_COLUMN_MISSING) {
      await db.update("tasks", t.id, workingUpdates);
    } else {
      const result = await db.update("tasks", t.id, updates);
      if (result?.error && /goods_delivered_date/i.test(result.message || "")) {
        GOODS_DELIVERED_COLUMN_MISSING = true;
        const { goods_delivered_date, ...rest } = updates;
        const retry = await db.update("tasks", t.id, rest);
        if (retry?.error && /ait_percent|vat_percent/i.test(retry.message || "")) {
          AIT_VAT_COLUMN_MISSING = true;
          const { ait_percent, vat_percent, ...rest2 } = rest;
          const retry2 = await db.update("tasks", t.id, rest2);
          if (retry2?.error) { setRowSaving(false); alert(`Failed to save: ${retry2.message || "Unknown error"}`); return; }
        } else if (retry?.error) {
          setRowSaving(false);
          alert(`Failed to save: ${retry.message || "Unknown error"}`);
          return;
        }
        alert(`⚠️ Saved (except Goods Delivered date) — the database is missing the "goods_delivered_date" column.\n\nAsk your database admin to run:\n\n  ALTER TABLE tasks ADD COLUMN goods_delivered_date DATE NULL;\n\nOnce added, this field will save correctly.`);
      } else if (result?.error && /ait_percent|vat_percent/i.test(result.message || "")) {
        AIT_VAT_COLUMN_MISSING = true;
        const { ait_percent, vat_percent, ...rest } = updates;
        const retry = await db.update("tasks", t.id, rest);
        if (retry?.error) {
          setRowSaving(false);
          alert(`Failed to save: ${retry.message || "Unknown error"}`);
          return;
        }
        alert(`⚠️ Saved (except AIT/VAT) — the database is missing the "ait_percent" and "vat_percent" columns.\n\nAsk your database admin to run:\n\n  ALTER TABLE tasks ADD COLUMN ait_percent DECIMAL(5,2) DEFAULT 0;\n  ALTER TABLE tasks ADD COLUMN vat_percent DECIMAL(5,2) DEFAULT 0;\n\nOnce added, AIT and VAT values will save correctly.`);
      } else if (result?.error) {
        setRowSaving(false);
        alert(`Failed to save: ${result.message || "Unknown error"}`);
        return;
      }
    }

    if (movingToCompleted && isManager) await stampProjectMonth(t.id, "completed");

    if (movingToCompleted && !isManager && user) {
      const result = await db.insert("task_edit_requests", {
        id: Date.now(), task_id: t.id, task_title: t.title,
        requested_by: user.id, requested_by_name: user.name,
        changes: JSON.stringify({ status: "completed" }),
        status: "pending", date: today()
      });
      if (!result?.error) {
        const managers = (users||[]).filter(u => isManagerOrCEO(u.role));
        await Promise.all(managers.map(m => addNotif(m.id, `✅ ${user.name} marked task "${t.title}" as Completed — awaiting your approval to move it to Completed.`)));
        alert(`Marked as Completed. A manager needs to approve before it moves to the Completed tab — it'll stay here in Awarded until then.`);
      }
    }

    await reload();
    setRowSaving(false);
  }

  const assignField = isManager ? (
    <select value={t.assign_to||""} onChange={async e=>{ const id=parseInt(e.target.value); await db.update("tasks",t.id,{assign_to:id}); await addNotif(id,`🏆 Awarded task: "${t.title}"`); await reload(); }} style={{ ...inlineInput, minWidth:90, border:`1.5px solid #94a3b8` }}>
      <option value="">— Assign —</option>
      {users.map(u=><option key={u.id} value={u.id}>{nickName(u.name)}</option>)}
    </select>
  ) : (u ? <div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={u.avatar} size={20} color={roleColor(u.role)} photo={getPhoto(u.id)}/><span style={{fontSize:12}}>{nickName(u.name)}</span></div> : "—");

  const contractField = editingContract ? (
    <div style={{ display:"flex", gap:4, alignItems:"center" }}>
      <select value={contractCurDraft} onChange={e=>setContractCurDraft(e.target.value)}
        style={{ border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 6px", fontSize:12, background:COLORS.card, color:COLORS.primary, fontWeight:700, fontFamily:"'Inter','DM Sans',sans-serif" }}>
        <option value="BDT">৳</option>
        <option value="USD">$</option>
      </select>
      <input type="number" value={contractAmtDraft} onChange={e=>setContractAmtDraft(e.target.value)} placeholder="0"
        style={{ width:90, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 8px", fontSize:12, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
      <button onClick={saveContractAmount} disabled={contractSaving} title="Save" style={{ background:COLORS.primary, border:"none", borderRadius:6, width:26, height:26, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, flexShrink:0 }}>{contractSaving?"…":"💾"}</button>
      <button onClick={()=>{ setEditingContract(false); setContractAmtDraft(String(t.contract_amount||"")); setContractCurDraft(t.contract_currency||"BDT"); }} title="Cancel" style={{ background:"none", border:"none", cursor:"pointer", fontSize:13, color:COLORS.textMuted, flexShrink:0 }}>✕</button>
    </div>
  ) : (
    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
      <span style={{ fontWeight:700, color:COLORS.success, whiteSpace:"nowrap" }}>
        {t.contract_amount ? `${t.contract_currency==="USD"?"$":"৳"}${Number(t.contract_amount).toLocaleString()}` : "—"}
      </span>
      {isManager && (
        <button onClick={()=>setEditingContract(true)} title="Edit amount / currency" style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:COLORS.textMuted, flexShrink:0 }}>✏️</button>
      )}
    </div>
  );

  const statusField = (
    <select value={localStatus} disabled={rowSaving} onChange={e=>{ const val = e.target.value; setLocalStatus(val); save(val); }}
      style={{ ...inlineInput, color:statusColor, fontWeight:700, border:`1.5px solid ${statusColor}`, background:COLORS.card, opacity:rowSaving?0.6:1 }}>
      {AWARDED_STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
    </select>
  );

  // Saved when the person leaves either box. Uses the STORED received/AIT/VAT for remaining_bill, like changePayType.
  async function saveBpPcts() {
    const first = bpPct(localBpFirst, BP_FIRST_PCT), ret = bpPct(localBpRet, BP_RETENTION_PCT);
    setLocalBpFirst(String(first)); setLocalBpRet(String(ret));
    if (first === bpPct(t.bp_first_percent, BP_FIRST_PCT) && ret === bpPct(t.bp_retention_percent, BP_RETENTION_PCT)) return;
    const nb = calcBill(contractNum, t.ait_percent, t.vat_percent, t.received_bill, "bp", first, ret);
    const res = await db.update("tasks", t.id, { bp_first_percent: first, bp_retention_percent: ret, remaining_bill: nb.remaining });
    if (res?.error) {
      alert(/bp_first_percent|bp_retention_percent/i.test(res.message || "")
        ? "The database is missing the BP percentage columns.\n\nRun this once in phpMyAdmin → SQL:\n\n  ALTER TABLE tasks ADD COLUMN bp_first_percent DECIMAL(5,2) NULL, ADD COLUMN bp_retention_percent DECIMAL(5,2) NULL;"
        : `Failed to save the BP percentages: ${res.message || "Unknown error"}`);
      return;
    }
    await reload();
  }

  const payTypeField = (
    <select value={localPayType} onChange={e => changePayType(e.target.value)}
      title="General: AIT/VAT on the whole contract.  BP: first part against shipping documents, the rest later with retention held back (percentages are set per task)."
      style={{ ...inlineInput, minWidth: 0, width: "100%", fontSize: 11, padding: "3px 4px", fontWeight: 700, color: localPayType === "bp" ? "#a78bfa" : COLORS.textMuted }}>
      <option value="general">General</option>
      <option value="bp">BP</option>
    </select>
  );

  // The two per-task percentages: share of the contract paid first, and retention as % of the TOTAL contract
  const pctBox = { ...inlineInput, minWidth: 0, width: 64, boxSizing: "border-box", fontSize: 13, padding: "5px 6px", textAlign: "center" };
  const bpPctFields = localPayType === "bp" && (
    <div style={{ marginTop: 4 }} title="1st payment % of the contract  ·  Retention % of the total contract">
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        <input type="number" min="0" max="100" step="0.01" value={localBpFirst} onChange={e => setLocalBpFirst(e.target.value)} onBlur={saveBpPcts} style={pctBox} />
        <input type="number" min="0" max="100" step="0.01" value={localBpRet} onChange={e => setLocalBpRet(e.target.value)} onBlur={saveBpPcts} style={pctBox} />
      </div>
      <div style={{ fontSize: 9, color: COLORS.textMuted, marginTop: 2, whiteSpace: "nowrap" }}>1st % · Retention %</div>
    </div>
  );

  const bpExtras = localPayType === "bp" && contractNum > 0 && (
    <>
      <div style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 2 }}>Retention held {fm(bill.retention)}</div>
      <button onClick={() => setShowBp(true)} style={{ background: "none", border: "none", cursor: "pointer", color: "#a78bfa", fontSize: 10, padding: 0, marginTop: 2, fontFamily: "'Inter','DM Sans',sans-serif" }}>📊 BP breakdown</button>
    </>
  );

  const bpModal = localPayType === "bp" && showBp && createPortal(
    <Modal open={showBp} onClose={() => setShowBp(false)} title="BP payment breakdown" subtitle={`Tender ${t.id}`} width={860}>
      {(() => {
        // nowrap keeps "−৳1,389,000" on ONE line; the table scrolls sideways on a narrow screen instead of wrapping
        const th = { padding: "8px 12px", fontSize: 11, color: COLORS.textMuted, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap", borderBottom: `1px solid ${COLORS.border}` };
        const td = { padding: "8px 12px", fontSize: 13, textAlign: "right", whiteSpace: "nowrap", borderBottom: `1px solid ${COLORS.border}` };
        const lbl = { ...td, textAlign: "left", fontWeight: 600, whiteSpace: "normal", minWidth: 150 };
        const b = bill;
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontSize: 12.5, color: COLORS.textMuted }}>
              Contract {fm(b.contract)} · AIT {Number(localAit) || 0}% · VAT {Number(localVat) || 0}%. AIT and VAT are taken from each stage's amount;
              {" "}{bill.retPct}% of the total contract is held back from the final payment.
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", minWidth: 720, borderCollapse: "collapse" }}>
                <thead><tr>
                  <th style={{ ...th, textAlign: "left" }}>Stage</th><th style={th}>Bill amount</th><th style={th}>AIT</th><th style={th}>VAT</th><th style={th}>Retention</th><th style={th}>You receive</th>
                </tr></thead>
                <tbody>
                  <tr><td style={lbl}>1st — {b.firstPct}% (shipping documents)</td><td style={td}>{fm(b.stage1.gross)}</td><td style={td}>−{fm(b.stage1.ait)}</td><td style={td}>−{fm(b.stage1.vat)}</td><td style={td}>—</td><td style={{ ...td, fontWeight: 700 }}>{fm(b.stage1.net)}</td></tr>
                  <tr><td style={lbl}>2nd — {Math.round((100 - b.firstPct) * 100) / 100}% (final)</td><td style={td}>{fm(b.stage2.gross)}</td><td style={td}>−{fm(b.stage2.ait)}</td><td style={td}>−{fm(b.stage2.vat)}</td><td style={td}>−{fm(b.stage2.retention)}</td><td style={{ ...td, fontWeight: 700 }}>{fm(b.stage2.net)}</td></tr>
                  <tr><td style={{ ...lbl, borderBottom: "none" }}>Total</td><td style={{ ...td, borderBottom: "none" }}>{fm(b.contract)}</td><td style={{ ...td, borderBottom: "none" }}>−{fm(b.aitTotal)}</td><td style={{ ...td, borderBottom: "none" }}>−{fm(b.vatTotal)}</td><td style={{ ...td, borderBottom: "none" }}>−{fm(b.retention)}</td><td style={{ ...td, borderBottom: "none", fontWeight: 800 }}>{fm(b.netReceivable)}</td></tr>
                </tbody>
              </table>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13, background: COLORS.bg, borderRadius: 10, padding: "12px 14px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ color: COLORS.textMuted }}>Received so far</div><div style={{ textAlign: "right", fontWeight: 600 }}>{fm(receivedNum)}</div>
              <div style={{ color: COLORS.textMuted }}>Remaining to receive</div><div style={{ textAlign: "right", fontWeight: 800, color: b.remaining > 0 ? COLORS.danger : COLORS.success }}>{fm(b.remaining)}</div>
              <div style={{ color: COLORS.textMuted }}>Retention held by customer</div><div style={{ textAlign: "right", fontWeight: 600 }}>{fm(b.retention)}</div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><Btn variant="ghost" onClick={() => setShowBp(false)}>Close</Btn></div>
          </div>
        );
      })()}
    </Modal>,
    document.body
  );

  const saveActions = (
    <div style={{ display:"flex", gap:6, alignItems:"center" }}>
      <Btn onClick={()=>save()} disabled={rowSaving} style={{ padding:"5px 12px", fontSize:11, whiteSpace:"nowrap" }}>
        {rowSaving ? "…" : "💾 Save"}
      </Btn>
      {localStatus !== "Completed" ? (
        <Btn onClick={() => { setLocalStatus("Completed"); save("Completed"); }} disabled={rowSaving}
          style={{ padding:"5px 12px", fontSize:11, whiteSpace:"nowrap", background:COLORS.success }}
          title={isManager ? "Move this task to the Completed tab" : "Request manager approval to move this task to Completed"}>
          ✅ Completed
        </Btn>
      ) : (!isManager && t.status !== "completed") && (
        <span style={{ fontSize:11, color:COLORS.warning, fontWeight:700, padding:"5px 10px", whiteSpace:"nowrap" }}>⏳ Awaiting manager approval</span>
      )}
    </div>
  );

  // Phone card/compact layout — same state and save() logic as the table row above,
  // just arranged vertically instead of across table columns.
  if (mobile) {
    const baseRows = [
      { label:"Assign To", value: assignField },
      { label:"Delivery Date", value: <input type="date" value={localDeliveryDate} onChange={e=>setLocalDeliveryDate(e.target.value)} style={{ ...inlineInput }}/> },
      { label:"Goods Delivered at Site", value: <input type="date" value={localGoodsDelivered} onChange={e=>setLocalGoodsDelivered(e.target.value)} style={{ ...inlineInput }}/> },
      { label:"Contract Amount", value: contractField },
      { label:"Payment Type", value: <div style={{ width: 110 }}>{payTypeField}</div> },
      ...(localPayType === "bp" ? [{ label:"BP: 1st % · Retention %", value: bpPctFields }] : []),
      { label:"Received Bill (৳)", value: <input type="number" value={localReceivedBill} onChange={e=>setLocalReceivedBill(e.target.value)} placeholder="0" style={{ ...inlineInput, minWidth:90 }}/> },
      { label:"AIT (%)", value: <input type="number" value={localAit} onChange={e=>setLocalAit(e.target.value)} placeholder="%" min="0" max="100" step="0.01" style={{ ...inlineInput, minWidth:60 }}/> },
      { label:"VAT (%)", value: <input type="number" value={localVat} onChange={e=>setLocalVat(e.target.value)} placeholder="%" min="0" max="100" step="0.01" style={{ ...inlineInput, minWidth:60 }}/> },
      { label:`Remaining Bill (${(t.contract_currency||"BDT")==="USD"?"$":(t.contract_currency||"BDT")==="EUR"?"€":"৳"})`, value: <div><span style={{ fontWeight:700, color:autoRemaining>0?COLORS.danger:COLORS.success }}>{contractNum > 0 ? `${(t.contract_currency||"BDT")==="USD"?"$":(t.contract_currency||"BDT")==="EUR"?"€":"৳"}${Math.round(autoRemaining).toLocaleString()}` : "—"}</span>{localPayType !== "bp" && contractNum > 0 && (aitAmt > 0 || vatAmt > 0) && <div style={{ fontSize:10, color:COLORS.textMuted }}>{aitAmt > 0 && `AIT ${fm(aitAmt)} `}{vatAmt > 0 && `VAT ${fm(vatAmt)}`}</div>}{bpExtras}{bpModal}</div> },
      { label:"RMR Date", value: <input type="date" value={localRmrDate} onChange={e=>setLocalRmrDate(e.target.value)} style={{ ...inlineInput }}/> },
    ];
    // Card view: Status stays as a normal row in its usual place (unchanged).
    // Compact view: Status sits right under the title instead, visible without expanding.
    const rows = compact ? baseRows : [...baseRows.slice(0,3), { label:"Status", value: statusField }, ...baseRows.slice(3)];
    return (
      <div style={{ border:`1px solid ${COLORS.border}`, borderRadius:10, padding:14, background:COLORS.card, marginBottom:12 }}>
        <div style={{ fontSize:11, color:"#a8cc1f", fontWeight:700 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"#a8cc1f", textDecoration:"none" }}>{t.id} 🔗</a></div>
        <div style={{ fontSize:14, fontWeight:600, marginBottom:compact?4:8 }}>{t.title}</div>
        {compact && <div style={{ marginBottom:8 }}>{statusField}</div>}
        {rows.map(r => (
          <div key={r.label} style={{ display:"flex", justifyContent:"space-between", gap:10, padding:"5px 0", borderBottom:`1px solid ${COLORS.border}` }}>
            <span style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, flexShrink:0 }}>{r.label}</span>
            <span style={{ fontSize:13, textAlign:"right", minWidth:0 }}>{r.value}</span>
          </div>
        ))}
        <div style={{ marginTop:10, display:"flex", justifyContent:"flex-end" }}>{saveActions}</div>
      </div>
    );
  }

  return (
    <tr style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
      {/* Tender ID */}
      <td style={{ padding:"9px 10px", fontWeight:700, color:"#a8cc1f", whiteSpace:"nowrap", position:"sticky", left:0, background:COLORS.card, zIndex:1 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
      {/* Title */}
      <td style={{ padding:"9px 10px", fontWeight:600, minWidth:200, wordBreak:"break-word", whiteSpace:"normal" }}>{t.title}</td>
      {/* Assign To */}
      <td style={{ padding:"9px 10px" }}>{assignField}</td>
      {/* Delivery Date - editable (Manager can correct the date set at award time) */}
      <td style={{ padding:"9px 10px" }}>
        <input type="date" value={localDeliveryDate} onChange={e=>setLocalDeliveryDate(e.target.value)} style={{ ...inlineInput }}/>
      </td>
      {/* Goods Delivered at Site - inline editable date */}
      <td style={{ padding:"9px 10px" }}>
        <input type="date" value={localGoodsDelivered} onChange={e=>setLocalGoodsDelivered(e.target.value)} style={{ ...inlineInput }}/>
      </td>
      {/* Contract Amount - editable by Manager (fixes wrong-currency mistakes etc.) */}
      <td style={{ padding:"9px 10px", fontSize:12 }}>
        {contractField}
        <div style={{ marginTop: 4, width: 84 }}>{payTypeField}</div>
        {bpPctFields}
      </td>
      {/* Status - inline dropdown */}
      <td style={{ padding:"9px 10px", minWidth:180 }}>{statusField}</td>
      {/* Received Bill - inline editable */}
      <td style={{ padding:"9px 10px", minWidth:110 }}>
        <input type="number" value={localReceivedBill} onChange={e=>setLocalReceivedBill(e.target.value)}
          placeholder="0" style={{ ...inlineInput, minWidth:90 }}/>
      </td>
      {/* AIT % - inline editable, percentage of Contract Amount */}
      <td style={{ padding:"9px 10px", minWidth:70 }}>
        <input type="number" value={localAit} onChange={e=>setLocalAit(e.target.value)}
          placeholder="%" min="0" max="100" step="0.01"
          style={{ ...inlineInput, minWidth:55 }}/>
      </td>
      {/* VAT % - inline editable, percentage of Contract Amount */}
      <td style={{ padding:"9px 10px", minWidth:70 }}>
        <input type="number" value={localVat} onChange={e=>setLocalVat(e.target.value)}
          placeholder="%" min="0" max="100" step="0.01"
          style={{ ...inlineInput, minWidth:55 }}/>
      </td>
      {/* Remaining Bill - auto calculated: Contract - (Received + AIT + VAT) */}
      <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>
        {(() => {
          const cur = t.contract_currency || "BDT";
          const sym = cur === "USD" ? "$" : cur === "EUR" ? "€" : "৳";
          return <>
            <div style={{ fontSize:12, fontWeight:700, color:autoRemaining>0?COLORS.danger:COLORS.success }}>
              {contractNum > 0 ? `${sym}${Math.round(autoRemaining).toLocaleString()}` : "—"}
            </div>
            {/* General tasks: show the AIT / VAT amounts as before. BP tasks show retention + breakdown instead. */}
            {localPayType !== "bp" && contractNum > 0 && (aitAmt > 0 || vatAmt > 0) && (
              <div style={{ fontSize:10, color:COLORS.textMuted, marginTop:2 }}>
                {aitAmt > 0 && <span>AIT {sym}{Math.round(aitAmt).toLocaleString()} </span>}
                {vatAmt > 0 && <span>VAT {sym}{Math.round(vatAmt).toLocaleString()}</span>}
              </div>
            )}
            {bpExtras}
            {bpModal}
          </>;
        })()}
      </td>
      {/* RMR Date - inline editable */}
      <td style={{ padding:"9px 10px", minWidth:120 }}>
        <input type="date" value={localRmrDate} onChange={e=>setLocalRmrDate(e.target.value)}
          style={{ ...inlineInput }}/>
      </td>
      {/* Save button + explicit Move to Completed action */}
      <td style={{ padding:"9px 10px" }}>{saveActions}</td>
    </tr>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Send Inquiry — "✉️ message box" on the Active tab.
// Ports the production app's Send Inquiry feature. It talks to four backend
// endpoints (same folder as api.php): tender-forms.php, find-suppliers.php,
// gmail-draft.php. ("Load from eGP" reads tables the "PPS eGP Helper" Chrome
// extension saved to tender-forms.php; "Read items" parses what's pasted.)
// ─────────────────────────────────────────────────────────────────────────────
const inqEndpoint = (file) => API_BASE.replace(/api\.php.*$/, file);

// Parse a Technical-Specifications table (tab/newline text copied from eGP).
// Each row → { no, name, brand }. Brand comes from a "Brand: X" anywhere in the row.
function parseTechTable(text) {
  const out = [];
  String(text || "").split(/\r?\n/).forEach((line) => {
    const cells = line.split("\t").map((c) => c.trim());
    if (!cells.some(Boolean)) return;
    const joined = cells.join(" ");
    // skip header rows
    if (/item\s*no|name of goods|description of (item|goods)|technical specification/i.test(joined) && !/^\d/.test(cells[0])) return;
    const m0 = cells[0].match(/^0*(\d{1,3})\b/);
    const no = m0 ? m0[1] : "";
    const bm = joined.match(/brand\s*:?\s*([^\t|;]+?)(?:\s{2,}|$|\t|\||;)/i);
    const brand = bm ? bm[1].trim() : "";
    // name = the longest non-numeric, non-brand cell
    let name = "";
    cells.forEach((c, i) => {
      if (i === 0) return;
      const clean = c.replace(/brand\s*:?.*/i, "").trim();
      if (clean.length > name.length && !/^\d[\d,.\s]*$/.test(clean)) name = clean;
    });
    if (!name && cells[1]) name = cells[1];
    if (no || name) out.push({ no, name, brand });
  });
  return out;
}

// Parse a Price-Schedule table → { no → quantity }.
function parsePriceTable(text) {
  const map = {};
  String(text || "").split(/\r?\n/).forEach((line) => {
    const cells = line.split("\t").map((c) => c.trim());
    if (!cells.some(Boolean)) return;
    const m0 = cells[0].match(/^0*(\d{1,3})\b/);
    if (!m0) return;
    const no = m0[1];
    // quantity = first integer-looking cell after the first that isn't a huge/price number
    let qty = "";
    for (let i = 1; i < cells.length; i++) {
      const v = cells[i].replace(/,/g, "");
      if (/^\d{1,6}(\.\d+)?$/.test(v)) { qty = v.replace(/\.0+$/, ""); break; }
    }
    if (qty) map[no] = qty;
  });
  return map;
}

function SendInquiryModal({ task, onClose }) {
  const open = !!task;
  const tenderId = String(task?.id || "").replace(/\D/g, "");
  const [tech, setTech] = useState("");
  const [price, setPrice] = useState("");
  const [items, setItems] = useState([]);          // [{no,name,brand,qty}]
  const [brand, setBrand] = useState("");
  const [loadingEgp, setLoadingEgp] = useState(false);
  const [egpMsg, setEgpMsg] = useState("");
  const [suppliers, setSuppliers] = useState([]);  // [{id,name,country,website,contact_url,note,checked,emails:[]}]
  const [searching, setSearching] = useState(false);
  const [gettingEmails, setGettingEmails] = useState(false);
  const [supMsg, setSupMsg] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftMsg, setDraftMsg] = useState("");
  const [cfg, setCfg] = useState({ supplier: null, gmail: null });

  useEffect(() => {
    if (!open) return;
    // reset per tender
    setTech(""); setPrice(""); setItems([]); setBrand(""); setEgpMsg("");
    setSuppliers([]); setSupMsg(""); setDraftMsg("");
    setSubject(`Price inquiry — ${task?.title || "Tender " + tenderId}`);
    setBody(`Dear Sir/Madam,\n\nWe are preparing a quotation for the following requirement and would like to request your best price, delivery time and warranty for the items listed below.\n\n(Items listed below)\n\nPlease share your quotation at your earliest convenience.\n\nBest regards,\nPremier Power Solutions`);
    // status checks (best-effort)
    (async () => {
      try {
        const r = await fetch(inqEndpoint("find-suppliers.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "status" }) });
        const d = await r.json();
        setCfg((c) => ({ ...c, supplier: d }));
      } catch (e) { setCfg((c) => ({ ...c, supplier: { error: true } })); }
      try {
        const r = await fetch(inqEndpoint("gmail-draft.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "status" }) });
        const d = await r.json();
        setCfg((c) => ({ ...c, gmail: d }));
      } catch (e) { setCfg((c) => ({ ...c, gmail: { error: true } })); }
    })();
  }, [open, tenderId]);

  function readItems(techText, priceText) {
    const techRows = parseTechTable(techText);
    const qtyMap = parsePriceTable(priceText);
    const merged = techRows.map((r) => ({ ...r, qty: qtyMap[r.no] || "" }));
    // if tech was empty but price had rows, still show them
    if (!merged.length && Object.keys(qtyMap).length) {
      Object.keys(qtyMap).forEach((no) => merged.push({ no, name: "", brand: "", qty: qtyMap[no] }));
    }
    setItems(merged);
    if (!brand) { const b = merged.find((m) => m.brand); if (b) setBrand(b.brand); }
    return merged;
  }

  async function loadFromEgp() {
    if (!tenderId) { setEgpMsg("No tender number on this task."); return; }
    setLoadingEgp(true); setEgpMsg("");
    try {
      const r = await fetch(inqEndpoint("tender-forms.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "get", tender_id: tenderId }) });
      const d = await r.json();
      if (d.error) { setEgpMsg("⚠️ " + d.error); return; }
      const t = d.tech?.text || "", p = d.price?.text || "";
      if (!t && !p) { setEgpMsg("Nothing saved from eGP yet for this tender. Use the “PPS eGP Helper” Chrome button on the tender page, or paste the tables below."); return; }
      if (t) setTech(t);
      if (p) setPrice(p);
      readItems(t, p);
      setEgpMsg(`Loaded from eGP${d.tech ? " · tech " + (d.tech.at || "") : ""}${d.price ? " · price " + (d.price.at || "") : ""}`);
    } catch (e) {
      setEgpMsg("⚠️ Could not reach tender-forms.php");
    } finally { setLoadingEgp(false); }
  }

  const productList = items.map((i) => i.name).filter(Boolean);

  async function findSuppliers() {
    if (!brand && !productList.length) { setSupMsg("Read the items first (or type a brand) so there's something to search for."); return; }
    setSearching(true); setSupMsg(""); setSuppliers([]);
    try {
      const r = await fetch(inqEndpoint("find-suppliers.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "search", brand, products: productList.slice(0, 12), count: 30 }) });
      const d = await r.json();
      if (d.error) { setSupMsg("⚠️ " + d.error); return; }
      const list = (d.companies || []).map((c, i) => ({ id: "s" + i, ...c, checked: true, emails: [] }));
      setSuppliers(list);
      setSupMsg(list.length ? `${list.length} companies found${d.filtered ? " (AI-filtered)" : " (unfiltered — check them)"}.` : "No companies found.");
    } catch (e) {
      setSupMsg("⚠️ Could not reach find-suppliers.php");
    } finally { setSearching(false); }
  }

  async function getEmails() {
    const chosen = suppliers.filter((s) => s.checked).slice(0, 8);
    if (!chosen.length) { setSupMsg("Tick at least one company first."); return; }
    setGettingEmails(true); setSupMsg("");
    try {
      const r = await fetch(inqEndpoint("find-suppliers.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "emails", companies: chosen.map((c) => ({ id: c.id, website: c.website, contact_url: c.contact_url })) }) });
      const d = await r.json();
      if (d.error) { setSupMsg("⚠️ " + d.error); return; }
      const byId = {}; (d.results || []).forEach((x) => { byId[x.id] = (x.emails || []).map((e) => e.email); });
      setSuppliers((prev) => prev.map((s) => ({ ...s, emails: byId[s.id] || s.emails })));
      const total = Object.values(byId).reduce((a, b) => a + b.length, 0);
      setSupMsg(total ? `Found ${total} email address${total === 1 ? "" : "es"}.` : "No published email addresses were found on those sites.");
    } catch (e) {
      setSupMsg("⚠️ Could not reach find-suppliers.php");
    } finally { setGettingEmails(false); }
  }

  const allEmails = Array.from(new Set(suppliers.filter((s) => s.checked).flatMap((s) => s.emails)));

  async function createDraft() {
    if (!allEmails.length) { setDraftMsg("No recipient email addresses yet — find suppliers and get their emails first."); return; }
    setDrafting(true); setDraftMsg("");
    const itemLines = items.map((i) => `${i.no ? i.no + ". " : ""}${i.name}${i.brand ? " (Brand: " + i.brand + ")" : ""}${i.qty ? " — Qty: " + i.qty : ""}`).join("\n");
    const fullBody = body.replace("(Items listed below)", itemLines || "(see attached)");
    try {
      const r = await fetch(inqEndpoint("gmail-draft.php"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ apikey: API_KEY, action: "create", bcc: allEmails, subject, body: fullBody }) });
      const d = await r.json();
      if (d.error) { setDraftMsg("⚠️ " + d.error); return; }
      setDraftMsg(`Draft created in ${d.email || "Gmail"} — opening…`);
      if (d.url) window.open(d.url, "_blank", "noopener");
    } catch (e) {
      setDraftMsg("⚠️ Could not reach gmail-draft.php");
    } finally { setDrafting(false); }
  }

  if (!open) return null;

  const sectionTitle = { fontSize: 14, fontWeight: 700, margin: "18px 0 8px" };
  const ta = { width: "100%", minHeight: 110, padding: "10px 12px", borderRadius: 10, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" };
  const lbl = { fontSize: 12, fontWeight: 700, color: COLORS.textMuted, marginBottom: 4, display: "block" };
  const smallBtn = { background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", color: COLORS.text };

  return createPortal(
    <Modal open={open} onClose={onClose} title="✉️ Send Inquiry" subtitle={`Tender ${tenderId} — ${task?.title || ""}`} width={720}>
      <div style={{ padding: "4px 20px 20px" }}>
        {/* STEP 1 — the two tender forms */}
        <div style={sectionTitle}>1. Paste the two tender forms</div>
        <div style={{ fontSize: 12.5, color: COLORS.textMuted, marginBottom: 12, lineHeight: 1.5 }}>
          <b>A. Technical Specifications</b> gives item names, details and the manufacturer (the “Brand: …” in each item); <b>B. Price Schedule</b> gives the quantities. Or click <b>Load from eGP</b> if you captured them with the Chrome helper.
        </div>
        <label style={lbl}>A. Technical Specifications and Compliance of Goods</label>
        <textarea style={ta} value={tech} onChange={(e) => setTech(e.target.value)} placeholder="Paste the Technical Specifications table here…" />
        <label style={{ ...lbl, marginTop: 12 }}>B. Price Schedule for Goods (quantities)</label>
        <textarea style={ta} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Paste the Price Schedule table here…" />
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <button style={smallBtn} onClick={() => readItems(tech, price)}>📋 Read items</button>
          <button style={smallBtn} onClick={loadFromEgp} disabled={loadingEgp}>{loadingEgp ? "⏳ Loading…" : "📥 Load from eGP"}</button>
          {egpMsg && <span style={{ fontSize: 12, color: COLORS.textMuted }}>{egpMsg}</span>}
        </div>

        {/* parsed items */}
        {items.length > 0 && (
          <div style={{ marginTop: 14, border: `1px solid ${COLORS.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "8px 12px", background: COLORS.bgSoft || COLORS.card, fontSize: 12, fontWeight: 700 }}>{items.length} item{items.length === 1 ? "" : "s"}</div>
            <div style={{ maxHeight: 180, overflowY: "auto" }}>
              {items.map((it, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "28px 1fr 120px 60px", gap: 8, padding: "7px 12px", borderTop: `1px solid ${COLORS.border}`, fontSize: 12.5, alignItems: "center" }}>
                  <span style={{ color: COLORS.textMuted }}>{it.no || "•"}</span>
                  <span>{it.name || <em style={{ color: COLORS.textMuted }}>(no name)</em>}</span>
                  <span style={{ color: COLORS.textMuted }}>{it.brand || "—"}</span>
                  <span style={{ textAlign: "right" }}>{it.qty || "—"}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2 — suppliers */}
        <div style={sectionTitle}>2. Find suppliers</div>
        {cfg.supplier && !cfg.supplier.error && cfg.supplier.configured === false && (
          <div style={{ fontSize: 12, color: COLORS.danger, marginBottom: 8 }}>Supplier search isn’t set up on the server yet (missing Tavily key in ai-config.php).</div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "end" }}>
          <div>
            <label style={lbl}>Brand (manufacturer named in the tender — “or equivalent”)</label>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Vertiv, Riello, APC…" style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <button style={{ ...smallBtn, borderColor: COLORS.primary, color: COLORS.primary, fontWeight: 700 }} onClick={findSuppliers} disabled={searching}>{searching ? "⏳ Searching…" : "🔎 Find Suppliers"}</button>
        </div>
        {supMsg && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 8 }}>{supMsg}</div>}

        {suppliers.length > 0 && (
          <div style={{ marginTop: 10, border: `1px solid ${COLORS.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ maxHeight: 240, overflowY: "auto" }}>
              {suppliers.map((s) => (
                <div key={s.id} style={{ display: "flex", gap: 10, padding: "9px 12px", borderTop: `1px solid ${COLORS.border}`, fontSize: 12.5, alignItems: "flex-start" }}>
                  <input type="checkbox" checked={s.checked} onChange={(e) => setSuppliers((prev) => prev.map((x) => x.id === s.id ? { ...x, checked: e.target.checked } : x))} style={{ marginTop: 3 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{s.name} {s.country && <span style={{ color: COLORS.textMuted, fontWeight: 400 }}>· {s.country}</span>}</div>
                    {s.website && <a href={s.website} target="_blank" rel="noopener noreferrer" style={{ color: COLORS.primary, fontSize: 12, wordBreak: "break-all" }}>{s.website}</a>}
                    {s.note && <div style={{ color: COLORS.textMuted, fontSize: 11.5, marginTop: 2 }}>{s.note}</div>}
                    {s.emails?.length > 0 && <div style={{ marginTop: 3, color: COLORS.success, fontSize: 12 }}>✉ {s.emails.join(", ")}</div>}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ padding: "8px 12px", borderTop: `1px solid ${COLORS.border}`, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button style={smallBtn} onClick={getEmails} disabled={gettingEmails}>{gettingEmails ? "⏳ Reading sites…" : "📧 Get emails"}</button>
              <span style={{ fontSize: 12, color: COLORS.textMuted }}>{allEmails.length} recipient{allEmails.length === 1 ? "" : "s"} selected</span>
            </div>
          </div>
        )}

        {/* STEP 3 — the email */}
        <div style={sectionTitle}>3. Inquiry email</div>
        {cfg.gmail && !cfg.gmail.error && cfg.gmail.configured === false && (
          <div style={{ fontSize: 12, color: COLORS.danger, marginBottom: 8 }}>Gmail drafts aren’t set up on the server yet (Google sign-in missing).</div>
        )}
        <label style={lbl}>Subject</label>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, fontSize: 13, boxSizing: "border-box", marginBottom: 10 }} />
        <label style={lbl}>Message (the item list replaces “(Items listed below)” automatically)</label>
        <textarea style={{ ...ta, minHeight: 150 }} value={body} onChange={(e) => setBody(e.target.value)} />
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
          <Btn onClick={createDraft} disabled={drafting}>{drafting ? "Creating…" : "✉️ Create Gmail draft"}</Btn>
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
          {draftMsg && <span style={{ fontSize: 12.5, color: draftMsg.startsWith("⚠️") ? COLORS.danger : COLORS.textMuted }}>{draftMsg}</span>}
        </div>
        <div style={{ fontSize: 11.5, color: COLORS.textMuted, marginTop: 8 }}>The draft opens in Gmail with your sender and signature. Recipients go in <b>Bcc</b>. Nothing is sent automatically.</div>
      </div>
    </Modal>,
    document.body
  );
}

// "Projects" combines two complete modules under one nav item, switched via an
// internal sub-tab bar: Task Management (the full Tasks module, unchanged) and
// Project Analysis (the full project-accounts module, unchanged).
function ProjectsTab({ user, users, tasks, reload, addNotif, allNotifications, taskEditRequests, navHint, setNavHint }) {
  const [section, setSection] = useState("tasks"); // "tasks" | "analysis"

  // A notification click can ask us to land on a specific section (e.g. Task Management).
  useEffect(() => {
    if (navHint?.tab === "projects" && navHint?.section) {
      setSection(navHint.section);
    }
  }, [navHint]);

  const sectionBtn = (id, label, icon) => (
    <button
      onClick={() => setSection(id)}
      style={{
        padding: "10px 20px",
        borderRadius: 10,
        border: "none",
        cursor: "pointer",
        fontFamily: "'Inter','DM Sans',sans-serif",
        fontSize: 14,
        fontWeight: 700,
        background: section === id ? "#c8f135" : COLORS.card,
        color: section === id ? "#111111" : COLORS.text,
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span>{icon}</span>{label}
    </button>
  );

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
        {sectionBtn("tasks", "Task Management", "✓")}
        {sectionBtn("analysis", "Project Analysis", "🧮")}
      </div>
      {section === "tasks"
        ? <TasksTab user={user} users={users} tasks={tasks} reload={reload} addNotif={addNotif} allNotifications={allNotifications} taskEditRequests={taskEditRequests} navHint={navHint} setNavHint={setNavHint} />
        : <ProjectAccountsTab user={user} tasks={tasks} reload={reload} />}
    </div>
  );
}

function TasksTab({ user, users, tasks, reload, addNotif, allNotifications, taskEditRequests = [], navHint, setNavHint }) {
  const [subTab, setSubTab] = useState("workstation");
  // Exchange rates for multi-currency Remaining Bill summary (editable by user)
  const [awardedUsdRate, setAwardedUsdRate] = useState(125);
  const [awardedEurRate, setAwardedEurRate] = useState(145);
  // A notification click can ask us to land on a specific sub-tab (e.g. Active, Awarded).
  useEffect(() => {
    if (navHint?.tab === "projects" && navHint?.section === "tasks" && navHint?.subTab) {
      setSubTab(navHint.subTab);
      setNavHint(null); // consumed — clear so it doesn't re-fire or leak into other tabs
    }
  }, [navHint]);
  const [showModal, setShowModal] = useState(false);
  const [inquiryTask, setInquiryTask] = useState(null);   // Active-tab "✉️ Send Inquiry"
  const [showAwardedModal, setShowAwardedModal] = useState(false);
  const [awardedTask, setAwardedTask] = useState(null);
  const [editTask, setEditTask] = useState(null);
  const [editRequiresApproval, setEditRequiresApproval] = useState(false); // true only when editing from the Active table as a non-manager
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterUser, setFilterUser] = useState("all"); // user filter across all tabs
  const [saving, setSaving] = useState(false);
  const [fetchingTender, setFetchingTender] = useState(false);
  const [fetchTenderMsg, setFetchTenderMsg] = useState("");

  // ── Auto-fetch tender info from eProcure ─────────────────────
  async function autoFetchTender(tenderId) {
    const id = String(tenderId || "").trim();
    if (!id || !/^\d{5,10}$/.test(id)) return;
    setFetchingTender(true);
    setFetchTenderMsg("🔍 Fetching from eProcure...");
    try {
      const proxyUrl = API_BASE.replace("api.php", "fetch-tender.php");
      const res = await fetch(`${proxyUrl}?id=${id}&apikey=${API_KEY}`);
      const data = await res.json();
      if (data.error) {
        setFetchTenderMsg(`⚠️ ${data.error}`);
        setTimeout(() => setFetchTenderMsg(""), 4000);
        return;
      }
      setForm(prev => ({
        ...prev,
        title:      data.title                                      || prev.title,
        due_date:   data.due_date                                   || prev.due_date,
        t_security: data.t_security_bdt != null ? String(data.t_security_bdt) : prev.t_security,
        category:   data.category                                   || prev.category,
        budget:     data.budget_bdt != null ? String(data.budget_bdt) : prev.budget,
        task_type:  "Live",
      }));
      setFetchTenderMsg(data.budget_bdt != null ? "✅ Auto-filled from eProcure (incl. Budget)" : "✅ Auto-filled from eProcure (Budget not found)");
      setTimeout(() => setFetchTenderMsg(""), 4000);
    } catch (e) {
      setFetchTenderMsg("⚠️ Could not reach fetch-tender.php");
      setTimeout(() => setFetchTenderMsg(""), 5000);
    } finally {
      setFetchingTender(false);
    }
  }

  // ── "Load New Task" — bulk-import Live tenders from selected eProcure orgs ──
  const [showUpdateTasksModal, setShowUpdateTasksModal] = useState(false);
  const [selectedOrgIds, setSelectedOrgIds] = useState([]);
  const [orgSearchQuery, setOrgSearchQuery] = useState("");
  const [updateTasksRunning, setUpdateTasksRunning] = useState(false);
  const [updateTasksResult, setUpdateTasksResult] = useState(null);
  const [includeBudgetLookup, setIncludeBudgetLookup] = useState(false);

  function toggleOrg(id) {
    setSelectedOrgIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function runUpdateTasks() {
    if (selectedOrgIds.length === 0) return;
    setUpdateTasksRunning(true);
    setUpdateTasksResult(null);
    try {
      const orgProxy = API_BASE.replace("api.php", "fetch-org-tenders.php");
      const res = await fetch(orgProxy, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deptIds: selectedOrgIds, apikey: API_KEY }),
      });
      const data = await res.json();
      if (data.error) {
        setUpdateTasksResult({ error: data.error });
        setUpdateTasksRunning(false);
        return;
      }

      const existingIds = new Set(tasks.map(t => String(t.id).trim()));
      const foundTenders = data.tenders || [];
      const newTenders = foundTenders.filter(t => !existingIds.has(String(t.id).trim()));
      const skippedCount = foundTenders.length - newTenders.length;

      let addedCount = 0;
      const budgetFailures = [];

      for (const t of newTenders) {
        const taskData = {
          id: t.id,
          title: t.title || `Tender ${t.id}`,
          status: "Pending",
          task_type: "Live",
        };

        try {
          const tenderProxy = API_BASE.replace("api.php", "fetch-tender.php");
          const skipParam = includeBudgetLookup ? "" : "&skipBudget=1";
          const tRes = await fetch(`${tenderProxy}?id=${t.id}&apikey=${API_KEY}${skipParam}`);
          const tData = await tRes.json();
          if (!tData.error) {
            if (tData.title) taskData.title = tData.title;
            if (tData.due_date) taskData.due_date = tData.due_date;
            if (tData.t_security_bdt != null) taskData.t_security = String(tData.t_security_bdt);
            if (tData.category) taskData.category = tData.category;
            if (includeBudgetLookup) {
              if (tData.budget_bdt != null) taskData.budget = String(tData.budget_bdt);
              else budgetFailures.push(t.id);
            }
          }
        } catch (e) {
          if (includeBudgetLookup) budgetFailures.push(t.id);
        }
        await new Promise(r => setTimeout(r, 400));

        const result = await db.insert("tasks", taskData);
        if (!result?.error) addedCount++;
      }

      if (addedCount > 0) await reload(true);

      setUpdateTasksResult({
        tendersFound: foundTenders.length,
        added: addedCount,
        skipped: skippedCount,
        budgetFailures: budgetFailures.length,
        orgErrors: data.orgErrors || [],
        orgsQueried: data.orgsQueried || selectedOrgIds.length,
      });
    } catch (e) {
      setUpdateTasksResult({ error: "Could not reach fetch-org-tenders.php" });
    } finally {
      setUpdateTasksRunning(false);
    }
  }

  // "mobileViewMode !== 'table'" / "=== 'compact'" checks below still work unchanged.
  const mobileViewMode = "compact";
  // ── Emergency Assignment ───────────────────────────────────
  // ── Expired → Work Station resubmission ─────────────────────────────────
  const [resubmitTask, setResubmitTask] = useState(null);
  const [resubmitForm, setResubmitForm] = useState({ due_date: "" });
  const [resubmitSaving, setResubmitSaving] = useState(false);
  function openResubmit(t) { setResubmitTask(t); setResubmitForm({ due_date: t.due_date || "" }); }
  async function submitResubmit() {
    if (!resubmitTask) return;
    setResubmitSaving(true);
    const changes = { status: "Pending", assign_to: null, due_date: resubmitForm.due_date || null };
    if (isManager) {
      await db.update("tasks", resubmitTask.id, changes);
    } else {
      await db.insert("task_edit_requests", {
        id: Date.now(), task_id: resubmitTask.id, task_title: resubmitTask.title,
        requested_by: user.id, requested_by_name: user.name,
        changes: JSON.stringify(changes), status: "pending", date: today()
      });
      const managers = (users||[]).filter(u => isManagerOrCEO(u.role));
      await Promise.all(managers.map(m => addNotif(m.id, `↩️ ${user.name} requested to move expired task "${resubmitTask.title}" back to Work Station — awaiting your approval.`)));
      alert("Request submitted. This task will move back to Work Station once a manager approves it.");
    }
    await reload();
    setResubmitSaving(false);
    setResubmitTask(null);
  }

  const [showEAModal, setShowEAModal] = useState(false);
  const [eaForm, setEaForm] = useState({ to: "", message: "" });
  const [eaSaving, setEaSaving] = useState(false);
  const [eaSent, setEaSent] = useState(false);
  const emptyForm = { id: "", title: "", assign_to: "", due_date: "", planned_date: "", budget: 0, credit_line: "", t_security: 0, category: "", description: "", task_type: "Live" };
  const [form, setForm] = useState(emptyForm);
  const [awardedForm, setAwardedForm] = useState({ delivery_date: "", contract_amount: "", contract_currency: "BDT" });
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const af = k => e => setAwardedForm(p => ({ ...p, [k]: e.target.value }));
  const isManager = isManagerOrCEO(user.role);
  const canAssignWorkStation = true; // everyone can assign tasks in Work Station

  const estimate = form.t_security ? (parseFloat(form.t_security) / 0.025).toFixed(0) : 0;



  const [searchQuery, setSearchQuery] = useState("");
  const [submittedStatusFilter, setSubmittedStatusFilter] = useState("all"); // Submitted tab: all | On Evaluation | NOA to Others
  function matchesSearch(t) {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return String(t.id).toLowerCase().includes(q) || String(t.title||"").toLowerCase().includes(q);
  }

  // Work Station = tasks with no assign_to yet (drafts/unassigned), excluding Upcoming-type tasks
  const workStationTasks = tasks.filter(t =>
    (!t.assign_to || String(t.assign_to) === "" || String(t.assign_to) === "null" || t.assign_to === null) &&
    t.task_type !== "Upcoming" &&
    !["awarded","Awarded","expired","Expired","completed","Completed","Submitted","submitted","On Evaluation","NOA to Others","Re-Tendered"].includes(t.status)
  ).filter(matchesSearch);
  // Active = tasks with assign_to set and not in terminal states, excluding Upcoming-type tasks
  const activeTasks = tasks.filter(t =>
    (t.assign_to && String(t.assign_to) !== "" && String(t.assign_to) !== "null" && t.assign_to !== null) &&
    !["awarded","expired","Awarded","Expired","Submitted","submitted","On Evaluation","NOA to Others","completed","Completed","Re-Tendered"].includes(t.status) &&
    t.task_type !== "Upcoming"
  );
  const submittedTasks = tasks.filter(t => ["Submitted","submitted","On Evaluation","NOA to Others"].includes(t.status));
  // Re-Tenders: tasks set to "Re-Tendered" from the Submitted tab. Final — they never move anywhere else.
  const retenderTasks = tasks.filter(t => String(t.status || "").toLowerCase() === "re-tendered");
  const awardedTasks = tasks.filter(t => t.status === "awarded" || t.status === "Awarded");
  const completedTasks = tasks.filter(t => t.status === "completed" || t.status === "Completed");
  const expiredTasks = tasks.filter(t => t.status === "expired" || t.status === "Expired");
  // Upcoming = tasks explicitly marked "Upcoming" at creation — held out of the normal
  // Work Station/Active flow until someone edits the task and switches it back to "Live".
  const upcomingTasks = tasks.filter(t => t.task_type === "Upcoming");

  // Apply user + search filters
  function applyUserFilter(list) {
    let out = list;
    if (filterUser !== "all") out = out.filter(t => String(t.assign_to) === filterUser);
    return out.filter(matchesSearch);
  }

  const filteredActive = applyUserFilter(activeTasks)
    .filter(t => filterStatus === "all" || t.status === filterStatus)
    .slice()
    .sort((a,b) => {
      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;  // no due date sinks to the bottom
      if (!b.due_date) return -1;
      return new Date(a.due_date) - new Date(b.due_date); // earliest first
    });
  const filteredSubmitted = applyUserFilter(submittedTasks)
    .filter(t => submittedStatusFilter === "all" || (submittedStatusFilter === "NOA to Others" ? t.status === "NOA to Others" : t.status !== "NOA to Others"))
    .slice()
    .sort((a,b) => (b.submitted_at||"").localeCompare(a.submitted_at||"") || Number(b.id)-Number(a.id));
  const filteredRetender = applyUserFilter(retenderTasks)
    .slice()
    .sort((a,b) => (b.retendered_at||"").localeCompare(a.retendered_at||"") || Number(b.id)-Number(a.id));
  const filteredAwarded = applyUserFilter(awardedTasks);
  const filteredCompleted = applyUserFilter(completedTasks);
  const filteredExpired = applyUserFilter(expiredTasks);
  const filteredUpcoming = applyUserFilter(upcomingTasks);
  // Work Station doesn't filter by user (unassigned tasks have no user)

  // "Overdue"/"Due soon" status is theme-independent, but the actual colors used to
  // show it must adapt — the old #1f0a0a/#1f1600 dark tints were hardcoded regardless
  // of theme, so in Light mode they rendered as near-black rows with unreadable text.
  function getRowStatus(dueDate) {
    if (!dueDate) return "normal";
    const diff = (new Date(dueDate) - new Date()) / 86400000;
    if (diff < 0) return "overdue";
    if (diff <= 5) return "dueSoon";
    return "normal";
  }
  function getRowBg(dueDate) {
    // Row-level color highlighting removed per request — the due-date text itself
    // (colored via getRowStatus below) and the ⏰ Due soon / ⚠️ Overdue label are
    // enough of a signal; a tinted row on top of that was too much.
    return "transparent";
  }
  function getRowBorderLeft(dueDate) {
    return "none";
  }

  function openNew() { setForm({ ...emptyForm }); setEditTask(null); setEditRequiresApproval(false); setShowModal(true); }
  function openEdit(t, requiresApproval = false) { setForm({ ...t }); setEditTask(t.id); setEditRequiresApproval(requiresApproval && !isManager); setShowModal(true); }

  async function saveTask() {
    if (!form.title || !form.id) { alert("Task ID and Title are required"); return; }
    if (!editTask && tasks.find(t => String(t.id).trim() === String(form.id).trim())) { alert(`Task ID "${form.id}" already exists. Use a unique ID.`); return; }
    setSaving(true);
    const basePayload = { title: form.title, assign_to: parseInt(form.assign_to)||null, due_date: form.due_date||null, planned_date: form.planned_date||null, budget: parseFloat(form.budget)||0, credit_line: form.credit_line, t_security: parseFloat(form.t_security)||0, estimate: parseFloat(estimate)||0, category: form.category, description: form.description };
    const wantsUpcoming = (form.task_type || "Live") === "Upcoming";

    // Non-managers editing an Active task don't save directly — their proposed
    // changes go to a manager for approval, and only get applied once approved.
    if (editTask && editRequiresApproval) {
      const payload = { ...basePayload, task_type: form.task_type || "Live" };
      const original = tasks.find(t => t.id === editTask);
      const result = await db.insert("task_edit_requests", {
        id: Date.now(), task_id: editTask, task_title: original?.title || form.title,
        requested_by: user.id, requested_by_name: user.name,
        changes: JSON.stringify(payload), status: "pending", date: today()
      });
      setSaving(false);
      if (result?.error) {
        alert(`Failed to submit edit for approval: ${result.message || "Unknown error"}`);
        return;
      }
      const managers = (users||[]).filter(u => isManagerOrCEO(u.role));
      await Promise.all(managers.map(m => addNotif(m.id, `📝 ${user.name} submitted edits to task "${original?.title || form.title}" — awaiting your approval.`)));
      alert("Your edit was submitted for manager approval. The task will update once approved.");
      await reload(); setShowModal(false); setEditRequiresApproval(false);
      return;
    }

    async function attemptSave(p) {
      return editTask
        ? await db.update("tasks", editTask, p)
        : await db.insert("tasks", { id: form.id, ...p, status: "Pending", created_by: user.id, created_at: nowStr() });
    }

    let usedFallback = TASK_TYPE_COLUMN_MISSING;
    let payload = usedFallback ? basePayload : { ...basePayload, task_type: form.task_type || "Live" };
    let result = await attemptSave(payload);

    // Backend table doesn't have task_type yet — retry without it so the task still
    // saves (as Live by default) instead of being blocked entirely on a DB migration.
    if (result?.error && /task_type/i.test(result.message || "") && payload.task_type !== undefined) {
      TASK_TYPE_COLUMN_MISSING = true;
      usedFallback = true;
      payload = basePayload;
      result = await attemptSave(payload);
    }

    if (!result?.error) {
      const original = editTask ? tasks.find(t => t.id === editTask) : null;
      const justGotAssigned = editTask
        ? (form.assign_to && (!original?.assign_to || String(original.assign_to) === "" || original.assign_to === null))
        : !!form.assign_to;
      if (justGotAssigned) {
        await addNotif(parseInt(form.assign_to), editTask ? `📋 Task assigned to you: "${form.title}"` : `📋 New task assigned to you: "${form.title}"`);
      }
    }

    setSaving(false);
    if (result?.error) {
      // Don't close the modal or wipe the form — let the user see what went wrong and retry.
      alert(`Failed to save task: ${result.message || "Unknown error"}\n\nThis usually means the backend "tasks" table is missing a column the form is trying to save. Ask whoever manages the database to add it, then try again.`);
      return;
    }
    if (usedFallback && wantsUpcoming) {
      alert(`⚠️ Task saved as "Live" — the database is missing the "task_type" column needed for the Upcoming feature.\n\nAsk whoever manages the database to run:\n\n  ALTER TABLE tasks ADD COLUMN task_type VARCHAR(20) DEFAULT 'Live';\n\nOnce that's added, edit this task and switch it to "Upcoming" again.`);
    }
    await reload(); setShowModal(false); setEditRequiresApproval(false);
  }

  // ── Task Edit Approvals (manager-only) ──────────────────────────────────
  const pendingEditRequests = (taskEditRequests||[]).filter(r=>r.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id));
  const myEditRequests = (taskEditRequests||[]).filter(r=>Number(r.requested_by)===Number(user.id)).sort((a,b)=>Number(b.id)-Number(a.id));

  async function approveEditRequest(r) {
    let changes;
    try { changes = JSON.parse(r.changes); } catch(e) { alert("Could not read the proposed changes for this request."); return; }
    const result = await db.update("tasks", r.task_id, changes);
    if (result?.error) { alert(`Failed to apply the change: ${result.message || "Unknown error"}`); return; }
    await db.update("task_edit_requests", r.id, { status:"approved", approved_by:user.name, approved_at:today() });
    if (String(changes?.status || "").toLowerCase() === "completed") await stampProjectMonth(r.task_id, "completed");
    if (String(changes?.status || "").toLowerCase() === "awarded") await stampProjectMonth(r.task_id, "awarded");
    await addNotif(r.requested_by, `✅ Your edit to task "${r.task_title}" was approved by ${user.name}.`);
    await reload();
  }

  async function rejectEditRequest(r) {
    await db.update("task_edit_requests", r.id, { status:"rejected", rejected_by:user.name });
    await addNotif(r.requested_by, `❌ Your edit to task "${r.task_title}" was rejected by ${user.name}.`);
    await reload();
  }

  // ── Note field (Active tasks) — free text, saved directly by anyone, no approval needed
  async function saveTaskNote(taskId, note) {
    await db.update("tasks", taskId, { note });
    await reload();
  }

  const RETENDER_SQL = "ALTER TABLE tasks ADD COLUMN retendered_at VARCHAR(40) NULL, ADD COLUMN republished TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN republished_at VARCHAR(40) NULL, ADD COLUMN republished_by VARCHAR(100) NULL;";
  const retenderFailAlert = (what, res) => alert(
    /retendered_at|republished|Unknown column/i.test(res.message || "")
      ? `The database is missing the Re-Tender columns, so nothing was changed.\n\nRun this once in phpMyAdmin → SQL:\n\n  ${RETENDER_SQL}`
      : `Failed to ${what}: ${res.message || "Unknown error"}`);

  // Re-Tenders: record that the tender has been re-published
  async function markRepublished(t) {
    if (!window.confirm(`Mark tender ${t.id} as Re-Published?`)) return;
    const res = await db.update("tasks", t.id, { republished: 1, republished_at: new Date().toISOString(), republished_by: user.name });
    if (res?.error) { retenderFailAlert("mark it Re-Published", res); return; }
    await reload();
  }

  async function updateStatus(taskId, status, task) {
    if (status === "Awarded" || status === "awarded") {
      setAwardedTask(task); setAwardedForm({ delivery_date: "", contract_amount: "", contract_currency: "BDT" }); setShowAwardedModal(true);
      return;
    }
    if (status === "Re-Tendered") {
      if (!window.confirm("Move this tender to Re-Tenders?\n\nOnce a task is in Re-Tenders it stays there permanently — it cannot be moved to any other module.")) { await reload(); return; }
      const res = await db.update("tasks", taskId, { status: "Re-Tendered", retendered_at: new Date().toISOString() });
      if (res?.error) { retenderFailAlert("move the task to Re-Tenders", res); await reload(); return; }
      await reload();
      return;
    }
    const updates = { status };
    // Stamp when a task actually became Submitted, so the Submitted tab can show
    // "last come first" — there's no other reliable timestamp for that transition.
    if ((status === "Submitted" || status === "submitted") && task?.status !== "Submitted" && task?.status !== "submitted") {
      updates.submitted_at = new Date().toISOString();
    }
    await db.update("tasks", taskId, updates);
    await reload();
  }

  async function confirmAwarded() {
    if (!awardedTask) return;
    setSaving(true);
    const payload = { status: "awarded", delivery_date: awardedForm.delivery_date, contract_amount: parseFloat(awardedForm.contract_amount)||0 };
    let result = CONTRACT_CURRENCY_COLUMN_MISSING
      ? await db.update("tasks", awardedTask.id, payload)
      : await db.update("tasks", awardedTask.id, { ...payload, contract_currency: awardedForm.contract_currency||"BDT" });

    // Backend table doesn't have contract_currency yet — retry without it so marking
    // the task Awarded still succeeds (just defaults to BDT display) instead of
    // silently failing and leaving the task stuck, unawarded, with no error shown.
    if (result?.error && /contract_currency/i.test(result.message || "")) {
      CONTRACT_CURRENCY_COLUMN_MISSING = true;
      result = await db.update("tasks", awardedTask.id, payload);
    }

    setSaving(false);
    if (result?.error) {
      alert(`Failed to mark as Awarded: ${result.message || "Unknown error"}`);
      return;
    }
    await stampProjectMonth(awardedTask.id, "awarded");
    await reload(); setShowAwardedModal(false); setAwardedTask(null);
  }

  async function deleteTask(id) { await db.delete("tasks", id); await reload(); }
  async function moveToExpired(t) {
    if (!window.confirm(`Move "${t.title}" to Expired? This tender is not suitable and will be moved out of Work Station.`)) return;
    const result = await db.update("tasks", t.id, { status: "Expired" });
    if (result?.error) { alert(`Failed to move task: ${result.message || "Unknown error"}`); return; }
    await reload(true);
  }

  // Re-run the eProcure lookup for an EXISTING task (numeric Tender IDs only) —
  // fills in any of Title/Due Date/T.Security/Category/Budget that came back
  // empty the first time, without touching fields the task already has good
  // data for, and without needing to delete and recreate the task.
  const [refreshingTaskId, setRefreshingTaskId] = useState(null);
  async function refreshTaskFromEprocure(t) {
    const id = String(t.id || "").trim();
    if (!/^\d{5,10}$/.test(id)) { alert("Refresh only works for numeric Tender IDs (from eProcure)."); return; }
    setRefreshingTaskId(t.id);
    try {
      const tenderProxy = API_BASE.replace("api.php", "fetch-tender.php");
      const res = await fetch(`${tenderProxy}?id=${id}&apikey=${API_KEY}`);
      const data = await res.json();
      if (data.error) { alert(`Refresh failed: ${data.error}`); return; }
      const updates = {};
      if (!t.title || t.title === `Tender ${id}`) { if (data.title) updates.title = data.title; }
      if (!t.due_date && data.due_date) updates.due_date = data.due_date;
      if ((!t.t_security || Number(t.t_security) === 0) && data.t_security_bdt != null) updates.t_security = String(data.t_security_bdt);
      if (!t.category && data.category) updates.category = data.category;
      if ((!t.budget || Number(t.budget) === 0) && data.budget_bdt != null) updates.budget = String(data.budget_bdt);
      if (Object.keys(updates).length === 0) {
        alert("Nothing new found — eProcure didn't return any additional data for the fields that were missing.");
        return;
      }
      const result = await db.update("tasks", t.id, updates);
      if (result?.error) { alert(`Failed to save refreshed data: ${result.message || "Unknown error"}`); return; }
      await reload(true);
    } catch (e) {
      alert("Could not reach fetch-tender.php to refresh this task.");
    } finally {
      setRefreshingTaskId(null);
    }
  }

  // Promote an Upcoming task into the normal Live flow (Work Station/Active per its
  // current assign_to), without needing to open the full edit modal.
  async function activateUpcomingTask(t) {
    await db.update("tasks", t.id, { task_type: "Live" });
    await reload();
  }

  // ── Emergency Assignment helpers ───────────────────────────
  const EA_PREFIX = "[EA]::";
  const myEAs = (allNotifications||[]).filter(n =>
    Number(n.user_id) === Number(user.id) && String(n.msg||"").startsWith(EA_PREFIX)
  );
  const unreadEAs = myEAs.filter(n => !Number(n.read)).length;

  async function sendEmergencyAssignment() {
    if (!eaForm.to || !eaForm.message.trim()) return;
    setEaSaving(true);
    const recipients = eaForm.to === "all"
      ? users.filter(u => Number(u.id) !== Number(user.id))
      : [users.find(u => String(u.id) === eaForm.to)].filter(Boolean);
    const msg = `[EA]::From: ${user.name} | ${eaForm.message.trim()}`;
    for (const recipient of recipients) {
      const id = Math.floor(Math.random() * 2000000000);
      await fetch(`${API_BASE}?table=notifications&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, user_id: parseInt(recipient.id), msg, read: 0, time: nowStr() })
      });
      // Send push notification — to every registered device for this recipient
      if (recipient.fcm_token) {
        let deviceTokens = [];
        try { deviceTokens = JSON.parse(recipient.fcm_token); if (!Array.isArray(deviceTokens)) deviceTokens = [recipient.fcm_token]; }
        catch { deviceTokens = [recipient.fcm_token]; }
        deviceTokens.forEach(tok => {
          fetch(`${API_BASE.replace("api.php", "send-push.php")}?apikey=${API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: tok, title: "🚨 Emergency Assignment", msg: `From ${user.name}: ${eaForm.message.trim()}` })
          }).catch(() => {});
        });
      }
    }
    // Close modal immediately — don't block on loadAll
    setEaSaving(false);
    setShowEAModal(false);
    setEaForm({ to: "", message: "" });
    setEaSent(true); // show inline confirmation
    setTimeout(() => setEaSent(false), 3000);
    loadAll(); // fire-and-forget refresh
  }

  async function markEARead(notifId) {
    await db.update("notifications", notifId, { read: 1 });
    await reload();
  }

  async function dismissEA(notifId) {
    await db.delete("notifications", notifId);
    await reload();
  }

  const statusColors = {
    "Pending": COLORS.textMuted,
    "In-Progress": COLORS.warning,
    "Issues": "#ef4444",
    "Ready to Bid": "#3b82f6",
    "Not Submitted": "#f97316",
    "Doc Preparing": "#a855f7",
    "Done": COLORS.success,
    "Cancelled": "#78716c",
    "Submitted": "#06b6d4",
    "Doc Not Complied": "#e11d48",
    "DNA": "#64748b",
    "Awarded": "#a8cc1f",
    "Expired": "#991b1b",
  };
  // Submitted tab's own 3-option dropdown (Awarded / On Evaluation / NOA to Others)
  const submittedStatusColors = { "Awarded": "#a8cc1f", "On Evaluation": "#3b82f6", "NOA to Others": "#ef4444", "Re-Tendered": "#a78bfa" };
  const SUBMITTED_STATUS_OPTIONS = ["Awarded", "On Evaluation", "NOA to Others", "Re-Tendered"];

  // Shared user filter dropdown UI
  const UserFilterSelect = ({ className } = {}) => (
    <select className={className} value={filterUser} onChange={e=>setFilterUser(e.target.value)}
      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
      <option value="all">All Users</option>
      {users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
    </select>
  );

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700, color:COLORS.text }}>Task Management</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>{isManager?"Assign and track all tasks":"Your assigned tasks"}</p>
        </div>
        {(subTab === "workstation" || subTab === "upcoming") && (
          <div style={{ display:"flex", gap:8 }}>
            {subTab === "workstation" && (
              <Btn variant="ghost" onClick={() => { setShowUpdateTasksModal(true); setUpdateTasksResult(null); }}>🔄 Load New Task</Btn>
            )}
            <Btn onClick={openNew}>+ New Task</Btn>
          </div>
        )}
      </div>

      {/* Sub-tabs: Work Station is first/leftmost */}
      <div style={{ display:"flex", gap:0, marginBottom:16, background:COLORS.card, borderRadius:10, padding:4, overflowX:"auto", border:`1px solid ${COLORS.border}`, alignItems:"center" }}>
        {[
          { id:"workstation", label:`🗂️ Work Station (${workStationTasks.length})` },
          { id:"active",      label:`📋 Active (${activeTasks.length})` },
          { id:"submitted",   label:`📨 Submitted (${submittedTasks.length})` },
          { id:"retender",    label:`🔁 Re-Tenders (${retenderTasks.length})` },
          { id:"awarded",     label:`🏆 Awarded (${awardedTasks.length})` },
          { id:"completed",   label:`✅ Completed (${completedTasks.length})` },
          { id:"expired",     label:`⏰ Expired (${expiredTasks.length})` },
          { id:"upcoming",    label:`🗓️ Upcoming (${upcomingTasks.length})` },
          { id:"emergency",   label:`🚨 Emergency (${myEAs.length})${unreadEAs > 0 ? ` ●` : ""}` },
        ].map((t,i,arr) => (
          <React.Fragment key={t.id}>
            <button onClick={()=>setSubTab(t.id)} style={{ flex:"0 0 auto", padding:"7px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:subTab===t.id?700:400, background:subTab===t.id?COLORS.primary:"transparent", color:subTab===t.id?"#111111":COLORS.textMuted, whiteSpace:"nowrap", transition:"background 0.15s,color 0.15s" }}>
              {t.label}
            </button>
            {i < arr.length-1 && subTab!==t.id && subTab!==arr[i+1]?.id && <span style={{ color:COLORS.border, fontSize:14, userSelect:"none", flexShrink:0 }}>|</span>}
          </React.Fragment>
        ))}
      </div>

      {/* Mobile view is Compact-only now — no switcher needed since it's the only style. */}

      {/* WORK STATION — unassigned draft tasks */}
      {subTab === "workstation" && (
        <Card>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
            <div>
              <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.primary }}>🗂️ Work Station</h3>
            </div>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220 }}/>
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13, minWidth:860 }}>
              <thead>
                <tr style={{ background:COLORS.card, position:"sticky", top:0, zIndex:3 }}>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:90, position:"sticky", left:0, background:COLORS.card, zIndex:4 }}>Tender ID</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, minWidth:220 }}>Title</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:105, whiteSpace:"nowrap" }}>Due Date</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:80 }}>Budget</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:80 }}>T.Security</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:90 }}>Estimate</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:150 }}>Assign To</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:60 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {workStationTasks.map(t => {
                  const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null);
                  return (
                    <tr key={t.id} style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                      <td style={{ padding:"9px 10px", fontWeight:700, color:COLORS.primary, position:"sticky", left:0, background:COLORS.card, zIndex:1 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"9px 10px" }}>
                        <div style={{ fontWeight:500, wordBreak:"break-word", whiteSpace:"normal" }}>{t.title}</div>
                        {t.description && <div style={{ fontSize:11, color:COLORS.textMuted }}>{t.description.slice(0,50)}{t.description.length>50?"…":""}</div>}
                      </td>
                      <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>
                        {t.due_date ? (
                          <span style={{ fontSize:12, fontWeight:600 }}>
                            {fmtDueDate(t.due_date)}
                          </span>
                        ) : <span style={{ color:COLORS.textMuted, fontSize:12 }}>—</span>}
                      </td>
                      <td style={{ padding:"9px 10px" }}>{t.budget?`৳${Number(t.budget).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px" }}>{t.t_security?Number(t.t_security).toLocaleString():"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.success, fontWeight:600 }}>{est?`৳${Number(est).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px" }}>
                        {canAssignWorkStation ? (
                          <select defaultValue="" onChange={async e => {
                            const id = parseInt(e.target.value);
                            if (!id) return;
                            const result = await db.update("tasks", t.id, { assign_to: id });
                            if (result?.error) { alert(`Failed to assign task: ${result.message || "Unknown error"}`); return; }
                            await addNotif(id, `📋 Task assigned to you: "${t.title}"`);
                            await reload(true);
                          }} style={{ border:`1.5px solid ${COLORS.primary}`, borderRadius:6, padding:"5px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, width:90, color:COLORS.primary, fontWeight:600, boxShadow:"0 1px 3px rgba(0,0,0,0.08)" }}>
                            <option value="">➤ Assign…</option>
                            {users.map(u=><option key={u.id} value={u.id}>{nickName(u.name)}</option>)}
                          </select>
                        ) : <span style={{ color:COLORS.textMuted, fontSize:12 }}>Unassigned</span>}
                      </td>
                      <td style={{ padding:"9px 10px" }}>
                        <div style={{ display:"flex", gap:4, alignItems:"center" }}>
                          {isManager && <>
                            <button onClick={()=>openEdit(t)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>✏️</button>
                            <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>🗑️</button>
                          </>}
                          {/^\d{5,10}$/.test(String(t.id||"").trim()) && (!t.due_date || !t.t_security || !t.budget || !t.category) && (
                            <button onClick={()=>refreshTaskFromEprocure(t)} disabled={refreshingTaskId===t.id} title="Re-fetch missing data from eProcure"
                              style={{ background:"none", border:`1px solid ${COLORS.primary}`, borderRadius:6, cursor:refreshingTaskId===t.id?"not-allowed":"pointer", fontSize:11, padding:"4px 8px", color:COLORS.primary, fontWeight:600, whiteSpace:"nowrap", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                              {refreshingTaskId===t.id ? "⏳" : "🔄"} Refresh
                            </button>
                          )}
                          <button onClick={()=>moveToExpired(t)} title="Move to Expired — not suitable for us"
                            style={{ background:"none", border:`1px solid ${COLORS.danger}`, borderRadius:6, cursor:"pointer", fontSize:11, padding:"4px 8px", color:COLORS.danger, fontWeight:600, whiteSpace:"nowrap", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                            ⏰ Expire
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {workStationTasks.length===0 && (
                  <tr><td colSpan={8} style={{ padding:"32px", textAlign:"center", color:COLORS.textMuted }}>
                    No tasks in Work Station. Click <b>+ New Task</b> to add one.
                  </td></tr>
                )}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const fields = [
              { label:"Due Date", value: t => t.due_date ? (fmtDueDate(t.due_date)) : "—" },
              { label:"Budget", value: t => t.budget ? `৳${Number(t.budget).toLocaleString()}` : "—" },
              { label:"T.Security", value: t => t.t_security ? Number(t.t_security).toLocaleString() : "—" },
              { label:"Estimate", value: t => { const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null); return est ? `৳${Number(est).toLocaleString()}` : "—"; } },
              { label:"Assign To", value: t => canAssignWorkStation ? (
                  <select defaultValue="" onChange={async e => { const id=parseInt(e.target.value); if(!id) return; const result = await db.update("tasks", t.id, {assign_to:id}); if (result?.error) { alert(`Failed to assign task: ${result.message || "Unknown error"}`); return; } await addNotif(id, `📋 Task assigned to you: "${t.title}"`); await reload(true); }}
                    style={{ border:`1.5px solid ${COLORS.primary}`, borderRadius:6, padding:"5px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.primary, fontWeight:600 }}>
                    <option value="">➤ Assign…</option>
                    {users.map(u=><option key={u.id} value={u.id}>{nickName(u.name)}</option>)}
                  </select>
                ) : <span style={{ color:COLORS.textMuted }}>Unassigned</span> },
            ];
            const renderActions = t => (
              <>
                {isManager && <>
                  <button onClick={()=>openEdit(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>✏️ Edit</button>
                  <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>🗑️ Delete</button>
                </>}
                {/^\d{5,10}$/.test(String(t.id||"").trim()) && (!t.due_date || !t.t_security || !t.budget || !t.category) && (
                  <button onClick={()=>refreshTaskFromEprocure(t)} disabled={refreshingTaskId===t.id} style={{ background:"none", border:`1px solid ${COLORS.primary}`, borderRadius:6, cursor:refreshingTaskId===t.id?"not-allowed":"pointer", fontSize:12, padding:"5px 10px", color:COLORS.primary, fontWeight:600 }}>
                    {refreshingTaskId===t.id ? "⏳" : "🔄"} Refresh
                  </button>
                )}
                <button onClick={()=>moveToExpired(t)} style={{ background:"none", border:`1px solid ${COLORS.danger}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px", color:COLORS.danger, fontWeight:600 }}>⏰ Expire</button>
              </>
            );
            const Comp = mobileViewMode === "cards" ? MobileTaskCards : MobileTaskCompact;
            return <div className="task-mobile-alt"><Comp tasks={workStationTasks} fields={fields} renderActions={renderActions} emptyText="No tasks in Work Station. Tap + New Task to add one."/></div>;
          })()}
        </Card>
      )}

      {/* Task edit requests awaiting manager approval — only non-managers' edits
          on Active tasks go through this; managers still edit directly. */}
      {isManager && pendingEditRequests.length > 0 && (
        <Card style={{ marginBottom:16, border:`1px solid ${COLORS.warning}44`, background:COLORS.warningBg }}>
          <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700, color:COLORS.warning }}>
            📝 Task Edit Requests Awaiting Approval ({pendingEditRequests.length})
          </h3>
          {pendingEditRequests.map(r=>{
            let changes = {};
            try { changes = JSON.parse(r.changes); } catch(e) {}
            const original = tasks.find(t=>t.id===r.task_id);
            const fieldLabels = { title:"Title", assign_to:"Assign To", due_date:"Due Date", planned_date:"Planned Date", budget:"Budget", credit_line:"Credit Line", t_security:"T.Security", estimate:"Estimate", category:"Category", description:"Description", task_type:"Task Type", status:"Status" };
            const changedFields = Object.keys(changes).filter(k => original ? String(original[k]??"") !== String(changes[k]??"") : true);
            return (
              <div key={r.id} style={{ padding:"12px 0", borderBottom:`1px solid ${COLORS.border}` }}>
                <div style={{ fontWeight:600, fontSize:14 }}>{r.task_title} <span style={{ fontWeight:400, fontSize:12, color:COLORS.textMuted }}>— requested by {r.requested_by_name} on {r.date}</span></div>
                <div style={{ marginTop:6, display:"flex", flexDirection:"column", gap:3 }}>
                  {changedFields.length === 0 && <div style={{ fontSize:12, color:COLORS.textMuted }}>No field-level changes detected.</div>}
                  {changedFields.map(k => {
                    let oldV = original ? original[k] : undefined;
                    let newV = changes[k];
                    if (k === "assign_to") {
                      oldV = users.find(u=>Number(u.id)===Number(oldV))?.name || "— Unassigned —";
                      newV = users.find(u=>Number(u.id)===Number(newV))?.name || "— Unassigned —";
                    }
                    return (
                      <div key={k} style={{ fontSize:12 }}>
                        <span style={{ color:COLORS.textMuted }}>{fieldLabels[k]||k}: </span>
                        <span style={{ color:COLORS.danger, textDecoration:"line-through" }}>{String(oldV??"—")}</span>
                        {" → "}
                        <span style={{ color:COLORS.success, fontWeight:600 }}>{String(newV??"—")}</span>
                      </div>
                    );
                  })}
                </div>
                <div style={{ display:"flex", gap:6, marginTop:10 }}>
                  <AsyncBtn onClick={()=>approveEditRequest(r)} style={{ padding:"6px 14px", fontSize:12 }}>✓ Approve</AsyncBtn>
                  <AsyncBtn onClick={()=>rejectEditRequest(r)} variant="danger" style={{ padding:"6px 14px", fontSize:12 }}>✗ Reject</AsyncBtn>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Non-managers: quick visibility into their own pending edit requests */}
      {!isManager && myEditRequests.filter(r=>r.status==="pending").length > 0 && (
        <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:8, padding:"10px 14px", fontSize:12, color:COLORS.warning, marginBottom:16 }}>
          ⏳ You have {myEditRequests.filter(r=>r.status==="pending").length} task edit(s) awaiting manager approval.
        </div>
      )}

      {/* ACTIVE TASKS */}
      {subTab === "active" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            <select className="filter-status-select" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)} style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
              {[{v:"all",l:"All Status"},{v:"Pending",l:"Pending"},{v:"In-Progress",l:"In-Progress"},{v:"Issues",l:"Issues"},{v:"Ready to Bid",l:"Ready to Bid"},{v:"Not Submitted",l:"Not Submitted"},{v:"Doc Preparing",l:"Doc Preparing"},{v:"Done",l:"Done"},{v:"Cancelled",l:"Cancelled"},{v:"Submitted",l:"Submitted"},{v:"Doc Not Complied",l:"Doc Not Complied"},{v:"DNA",l:"DNA"}].map(s=><option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
            <UserFilterSelect className="filter-user-select" />
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:"1 1 220px" }}/>
            <div className="filter-legend-desktop" style={{ display:"flex", gap:8, fontSize:11, marginLeft:"auto" }}>
              <span style={{ background:COLORS.warningBg, border:"1px solid #d97706", borderRadius:4, padding:"2px 8px", color:"#d97706" }}>■ Due in 5 days</span>
              <span style={{ background:COLORS.dangerBg, border:"1px solid #dc2626", borderRadius:4, padding:"2px 8px", color:"#dc2626" }}>■ Overdue</span>
            </div>
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:"0 8px", fontSize:13, minWidth:1270 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", width:70, position:"sticky", left:0, background:COLORS.bg, zIndex:4 }}>ID</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, minWidth:430 }}>Title</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:90 }}>Assign To</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:95, whiteSpace:"nowrap" }}>Due Date</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70 }}>Budget</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:65 }}>T.Sec</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70 }}>Estimate</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:85 }}>Credit Line</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:105 }}>Status</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:130 }}>Note</th>
                  <th style={{ padding:"9px 8px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:55 }}>Act.</th>
                </tr>
              </thead>
              <tbody>
                {filteredActive.map(t => {
                  const assignedUser = users.find(u => Number(u.id) === Number(t.assign_to));
                  const rowBg = getRowBg(t.due_date);
                  const rowStatus = getRowStatus(t.due_date);
                  const rowBorderLeft = getRowBorderLeft(t.due_date);
                  const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null);
                  return (
                    <tr key={t.id} style={{ background:"transparent" }}>
                      <td style={{ padding:"10px 10px", fontWeight:700, color:COLORS.primary, whiteSpace:"nowrap", position:"sticky", left:0, background:COLORS.card, zIndex:1, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}`, borderLeft:`1px solid ${COLORS.border}`, borderTopLeftRadius:12, borderBottomLeftRadius:12 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        <div style={{ fontWeight:500, wordBreak:"break-word", whiteSpace:"normal", minWidth:430 }}>{t.title}</div>
                        {t.description && <div style={{ fontSize:11, color:COLORS.textMuted }}>{t.description.slice(0,40)}{t.description.length>40?"…":""}</div>}
                      </td>
                      <td style={{ padding:"10px 10px", width:90, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        {isManager ? (
                          <select value={t.assign_to||""} onChange={async e=>{ const id=parseInt(e.target.value); await db.update("tasks",t.id,{assign_to:id}); await addNotif(id,`📋 Task re-assigned: "${t.title}"`); await reload(); }} style={{ border:`1.5px solid #94a3b8`, borderRadius:6, padding:"5px 6px", fontSize:12.5, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, width:90, maxWidth:90, color:COLORS.text, boxShadow:"0 1px 3px rgba(0,0,0,0.08)" }}>
                            <option value="">— Assign —</option>
                            {users.map(u=><option key={u.id} value={u.id}>{nickName(u.name)}</option>)}
                          </select>
                        ) : (assignedUser?<div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={assignedUser.avatar} size={22} color={roleColor(assignedUser.role)} photo={getPhoto(assignedUser.id)}/><span>{nickName(assignedUser.name)}</span></div>:"—")}
                      </td>
                      <td style={{ padding:"10px 10px", whiteSpace:"nowrap", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        {t.due_date ? (
                          <div>
                            <div style={{ color:rowStatus==="overdue"?COLORS.danger:rowStatus==="dueSoon"?COLORS.warning:COLORS.text, fontWeight:600, fontSize:12 }}>
                              {fmtDueDate(t.due_date)}
                            </div>
                            {rowStatus==="overdue" && <div style={{ fontSize:10, color:COLORS.danger, fontWeight:700 }}>⚠️ Overdue</div>}
                            {rowStatus==="dueSoon" && <div style={{ fontSize:10, color:COLORS.warning, fontWeight:700 }}>⏰ Due soon</div>}
                          </div>
                        ) : <span style={{ color:COLORS.textMuted, fontSize:12 }}>—</span>}
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.budget?`৳${Number(t.budget).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.t_security?Number(t.t_security).toLocaleString():"—"}</td>
                      <td style={{ padding:"10px 10px", color:COLORS.success, fontWeight:600, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{est?`৳${Number(est).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"10px 10px", color:COLORS.info, fontWeight:600, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.credit_line||"—"}</td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        {(() => {
                          const sc = statusColors[t.status] || COLORS.text;
                          return (
                            <select value={t.status} onChange={e=>updateStatus(t.id,e.target.value,t)}
                              style={{ border:`1.5px solid ${sc}`, borderRadius:6, padding:"5px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", color:sc, fontWeight:700, background:COLORS.card, minWidth:130, boxShadow:"0 1px 3px rgba(0,0,0,0.08)" }}>
                              {[{v:"Pending",l:"Pending"},{v:"In-Progress",l:"In-Progress"},{v:"Issues",l:"Issues"},{v:"Ready to Bid",l:"Ready to Bid"},{v:"Not Submitted",l:"Not Submitted"},{v:"Doc Preparing",l:"Doc Preparing"},{v:"Done",l:"Done"},{v:"Cancelled",l:"Cancelled"},{v:"Submitted",l:"Submitted"},{v:"Doc Not Complied",l:"Doc Not Complied"},{v:"DNA",l:"DNA"},{v:"Awarded",l:"Awarded"},{v:"Expired",l:"Expired"}].map(s=><option key={s.v} value={s.v} style={{ color:statusColors[s.v], background:COLORS.card, fontWeight:700 }}>{s.l}</option>)}
                            </select>
                          );
                        })()}
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        <TaskNoteCell t={t} onSave={saveTaskNote} />
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderRight:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}`, borderTopRightRadius:12, borderBottomRightRadius:12 }}>
                        <div style={{display:"flex",gap:4}}>
                          <button onClick={()=>setInquiryTask(t)} title="Send Inquiry" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>✉️</button>
                          <button onClick={()=>openEdit(t, true)} title="Edit" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>✏️</button>
                          {isManager && <button onClick={()=>deleteTask(t.id)} title="Delete" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>🗑️</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredActive.length===0 && <tr><td colSpan={11}><EmptyState icon="📋" title="No active tasks" subtitle="Tasks assigned to you (or the team) will show up here."/></td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const dueDateNode = t => {
              if (!t.due_date) return <span style={{ color:COLORS.textMuted }}>—</span>;
              const rowStatus = getRowStatus(t.due_date);
              return <span style={{ color:rowStatus==="overdue"?COLORS.danger:rowStatus==="dueSoon"?COLORS.warning:COLORS.text, fontWeight:600 }}>{fmtDueDate(t.due_date)}</span>;
            };
            const statusSelect = t => {
              const sc = statusColors[t.status] || COLORS.text;
              return (
                <select value={t.status} onChange={e=>updateStatus(t.id,e.target.value,t)}
                  style={{ border:`1.5px solid ${sc}`, borderRadius:6, padding:"5px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", color:sc, fontWeight:700, background:COLORS.card }}>
                  {[{v:"Pending",l:"Pending"},{v:"In-Progress",l:"In-Progress"},{v:"Issues",l:"Issues"},{v:"Ready to Bid",l:"Ready to Bid"},{v:"Not Submitted",l:"Not Submitted"},{v:"Doc Preparing",l:"Doc Preparing"},{v:"Done",l:"Done"},{v:"Cancelled",l:"Cancelled"},{v:"Submitted",l:"Submitted"},{v:"Doc Not Complied",l:"Doc Not Complied"},{v:"DNA",l:"DNA"},{v:"Awarded",l:"Awarded"},{v:"Expired",l:"Expired"}].map(s=><option key={s.v} value={s.v} style={{ color:statusColors[s.v], background:COLORS.card, fontWeight:700 }}>{s.l}</option>)}
                </select>
              );
            };
            const assignField = t => {
              const assignedUser = users.find(u => Number(u.id) === Number(t.assign_to));
              return isManager ? (
                <select value={t.assign_to||""} onChange={async e=>{ const id=parseInt(e.target.value); await db.update("tasks",t.id,{assign_to:id}); await addNotif(id,`📋 Task re-assigned: "${t.title}"`); await reload(); }}
                  style={{ border:`1.5px solid #94a3b8`, borderRadius:6, padding:"5px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, width:90 }}>
                  <option value="">— Assign —</option>
                  {users.map(u=><option key={u.id} value={u.id}>{nickName(u.name)}</option>)}
                </select>
              ) : (assignedUser ? nickName(assignedUser.name) : "—");
            };
            const commonFields = [
              { label:"Assign To", value: assignField },
              { label:"Budget", value: t => t.budget?`৳${Number(t.budget).toLocaleString()}`:"—" },
              { label:"T.Sec", value: t => t.t_security?Number(t.t_security).toLocaleString():"—" },
              { label:"Estimate", value: t => { const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null); return est?`৳${Number(est).toLocaleString()}`:"—"; } },
              { label:"Credit Line", value: t => t.credit_line || "—" },
              { label:"Note", value: t => <TaskNoteCell t={t} onSave={saveTaskNote} /> },
            ];
            // Card view: Status stays as a normal field row (unchanged from before), plus Due Date in its usual spot.
            const cardFields = [
              ...commonFields.slice(0,1),
              { label:"Due Date", value: dueDateNode },
              ...commonFields.slice(1,5),
              { label:"Status", value: statusSelect },
              ...commonFields.slice(5),
            ];
            // Compact view: Status + Due Date sit together right under the title instead, so they're
            // visible without expanding — everything else stays inside the expandable section.
            const renderActions = t => (
              <>
                <button onClick={()=>setInquiryTask(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>✉️ Inquiry</button>
                <button onClick={()=>openEdit(t, true)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>✏️ Edit</button>
                {isManager && <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>🗑️ Delete</button>}
              </>
            );
            if (mobileViewMode === "cards") {
              return <div className="task-mobile-alt"><MobileTaskCards tasks={filteredActive} fields={cardFields} renderActions={renderActions} emptyText="No tasks found"/></div>;
            }
            const renderStatus = t => (
              <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                {statusSelect(t)}
                <span style={{ fontSize:12 }}>{dueDateNode(t)}</span>
              </div>
            );
            return <div className="task-mobile-alt"><MobileTaskCompact tasks={filteredActive} fields={commonFields} renderActions={renderActions} renderStatus={renderStatus} emptyText="No tasks found"/></div>;
          })()}
        </Card>
      )}

      {/* SUBMITTED TASKS */}
      {subTab === "submitted" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.info }}>📨 Submitted Tasks</h3>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:1 }}/>
            <select value={submittedStatusFilter} onChange={e=>setSubmittedStatusFilter(e.target.value)}
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
              <option value="all">All Status</option>
              <option value="On Evaluation">On Evaluation</option>
              <option value="NOA to Others">NOA to Others</option>
            </select>
            <UserFilterSelect />
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:"0 8px", fontSize:13 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  {["Tender ID","Title","Assign To","Due Date","Budget","T.Security","Estimate","Credit Line","Status","Actions"].map((h,i)=>(
                    <th key={h} style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", ...(i===0?{position:"sticky",left:0,background:COLORS.bg,zIndex:4}:{}) }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredSubmitted.map(t => {
                  const assignedUser = users.find(u => Number(u.id) === Number(t.assign_to));
                  const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null);
                  return (
                    <tr key={t.id} style={{ background:"transparent" }}>
                      <td style={{ padding:"10px 10px", fontWeight:700, color:COLORS.info, position:"sticky", left:0, background:COLORS.card, zIndex:1, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}`, borderLeft:`1px solid ${COLORS.border}`, borderTopLeftRadius:12, borderBottomLeftRadius:12 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"10px 10px", fontWeight:500, wordBreak:"break-word", whiteSpace:"normal", minWidth:180, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        <div>{t.title}</div>
                        {t.description && <div style={{ fontSize:11, color:COLORS.textMuted }}>{t.description.slice(0,40)}{t.description.length>40?"…":""}</div>}
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        {assignedUser
                          ? <div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={assignedUser.avatar} size={22} color={roleColor(assignedUser.role)} photo={getPhoto(assignedUser.id)}/><span>{assignedUser.name}</span></div>
                          : "—"}
                      </td>
                      <td style={{ padding:"10px 10px", fontSize:12, color:COLORS.textMuted, whiteSpace:"nowrap", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        {t.due_date ? (fmtDueDate(t.due_date)) : "—"}
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.budget?`৳${Number(t.budget).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.t_security?Number(t.t_security).toLocaleString():"—"}</td>
                      <td style={{ padding:"10px 10px", color:COLORS.success, fontWeight:600, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{est?`৳${Number(est).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"10px 10px", color:COLORS.info, fontWeight:600, background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>{t.credit_line||"—"}</td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}` }}>
                        <select value={SUBMITTED_STATUS_OPTIONS.includes(t.status) ? t.status : "On Evaluation"} onChange={e => updateStatus(t.id, e.target.value, t)}
                          style={{ border:`1px solid ${submittedStatusColors[t.status]||COLORS.border}`, borderRadius:6, padding:"4px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", color:submittedStatusColors[t.status]||COLORS.info, fontWeight:700, background:COLORS.card }}>
                          {SUBMITTED_STATUS_OPTIONS.map(s=><option key={s} value={s} style={{ color:submittedStatusColors[s], background:COLORS.card, fontWeight:700 }}>{s}</option>)}
                        </select>
                      </td>
                      <td style={{ padding:"10px 10px", background:COLORS.card, borderTop:`1px solid ${COLORS.border}`, borderRight:`1px solid ${COLORS.border}`, borderBottom:`1px solid ${COLORS.border}`, borderTopRightRadius:12, borderBottomRightRadius:12 }}>
                        {isManager && <div style={{display:"flex",gap:4}}>
                          <button onClick={()=>openEdit(t)} style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>✏️</button>
                          <button onClick={()=>deleteTask(t.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>🗑️</button>
                        </div>}
                      </td>
                    </tr>
                  );
                })}
                {filteredSubmitted.length===0 && <tr><td colSpan={10}><EmptyState icon="📨" title="No submitted tasks" subtitle="Tasks move here once submitted for evaluation."/></td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const dueDateNode = t => t.due_date ? (fmtDueDate(t.due_date)) : "—";
            const statusSelect = t => (
              <select value={SUBMITTED_STATUS_OPTIONS.includes(t.status) ? t.status : "On Evaluation"} onChange={e => updateStatus(t.id, e.target.value, t)}
                style={{ border:`1px solid ${submittedStatusColors[t.status]||COLORS.border}`, borderRadius:6, padding:"4px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", color:submittedStatusColors[t.status]||COLORS.info, fontWeight:700, background:COLORS.card }}>
                {SUBMITTED_STATUS_OPTIONS.map(s=><option key={s} value={s} style={{ color:submittedStatusColors[s], background:COLORS.card, fontWeight:700 }}>{s}</option>)}
              </select>
            );
            const commonFields = [
              { label:"Assign To", value: t => { const u = users.find(u => Number(u.id) === Number(t.assign_to)); return u ? nickName(u.name) : "—"; } },
              { label:"Budget", value: t => t.budget?`৳${Number(t.budget).toLocaleString()}`:"—" },
              { label:"T.Security", value: t => t.t_security?Number(t.t_security).toLocaleString():"—" },
              { label:"Estimate", value: t => { const est = t.estimate || (t.t_security ? (Number(t.t_security)/0.025).toFixed(0) : null); return est?`৳${Number(est).toLocaleString()}`:"—"; } },
              { label:"Credit Line", value: t => t.credit_line || "—" },
            ];
            // Card view: Status stays as a normal field row (unchanged), with Due Date in its usual spot.
            const cardFields = [
              ...commonFields.slice(0,1),
              { label:"Due Date", value: dueDateNode },
              ...commonFields.slice(1),
              { label:"Status", value: statusSelect },
            ];
            const renderActions = t => isManager ? (
              <>
                <button onClick={()=>openEdit(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>✏️ Edit</button>
                <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>🗑️ Delete</button>
              </>
            ) : null;
            if (mobileViewMode === "cards") {
              return <div className="task-mobile-alt"><MobileTaskCards tasks={filteredSubmitted} fields={cardFields} renderActions={renderActions} emptyText="No submitted tasks found"/></div>;
            }
            // Compact view: Status + Due Date sit together right under the title instead.
            const renderStatus = t => (
              <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                {statusSelect(t)}
                <span style={{ fontSize:12, color:COLORS.textMuted }}>{dueDateNode(t)}</span>
              </div>
            );
            return <div className="task-mobile-alt"><MobileTaskCompact tasks={filteredSubmitted} fields={commonFields} renderActions={renderActions} renderStatus={renderStatus} emptyText="No submitted tasks found"/></div>;
          })()}
        </Card>
      )}

      {/* AWARDED TASKS */}
      {subTab === "retender" && (() => {
        const fmtDay = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); };
        const canRepublish = t => isManager || Number(t.assign_to) === Number(user.id);
        // Status cell: waiting -> button to mark it Re-Published; done -> a permanent "Re-Published" stamp
        const republishNode = t => Number(t.republished) === 1
          ? (
            <div>
              <Badge label="✅ Re-Published" color={COLORS.success} />
              <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 3 }}>{[t.republished_at ? fmtDay(t.republished_at) : "", t.republished_by].filter(Boolean).join(" · ")}</div>
            </div>
          )
          : canRepublish(t)
            ? <AsyncBtn onClick={() => markRepublished(t)} style={{ padding: "5px 12px", fontSize: 12 }}>🔁 Re-Published</AsyncBtn>
            : <Badge label="⏳ Not yet re-published" color={COLORS.warning} />;
        const cell = { padding: "10px 10px", background: COLORS.card, borderTop: `1px solid ${COLORS.border}`, borderBottom: `1px solid ${COLORS.border}` };
        const dueDateNode = t => t.due_date ? fmtDueDate(t.due_date) : "—";
        return (
          <Card>
            <div style={{ display: "flex", gap: 10, marginBottom: 6, flexWrap: "wrap", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#a78bfa" }}>🔁 Re-Tenders</h3>
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
                style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "7px 12px", fontSize: 13, fontFamily: "'Inter','DM Sans',sans-serif", background: COLORS.card, color: COLORS.text, minWidth: 220, flex: 1 }} />
              <UserFilterSelect />
            </div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 12 }}>Tenders that are being re-tendered. A task stays in this module permanently.</div>
            <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode !== "table" ? " hide-on-mobile" : ""}`}>
              <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "0 8px", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: COLORS.bg, position: "sticky", top: 0, zIndex: 3 }}>
                    {["Tender ID", "Title", "Assign To", "Due Date", "Budget", "T.Security", "Estimate", "Re-Publish", "Actions"].map((h, i) => (
                      <th key={h} style={{ padding: "9px 10px", textAlign: "left", fontWeight: 600, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap", ...(i === 0 ? { position: "sticky", left: 0, background: COLORS.bg, zIndex: 4 } : {}) }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRetender.map(t => {
                    const assignedUser = users.find(u => Number(u.id) === Number(t.assign_to));
                    const est = t.estimate || (t.t_security ? (Number(t.t_security) / 0.025).toFixed(0) : null);
                    return (
                      <tr key={t.id}>
                        <td style={{ ...cell, fontWeight: 700, color: "#a78bfa", position: "sticky", left: 0, zIndex: 1, borderLeft: `1px solid ${COLORS.border}`, borderTopLeftRadius: 12, borderBottomLeftRadius: 12 }}>{t.id}</td>
                        <td style={{ ...cell, fontWeight: 500, wordBreak: "break-word", whiteSpace: "normal", minWidth: 180 }}>{t.title}</td>
                        <td style={cell}>
                          {assignedUser
                            ? <div style={{ display: "flex", alignItems: "center", gap: 5 }}><Avatar initials={assignedUser.avatar} size={22} color={roleColor(assignedUser.role)} photo={getPhoto(assignedUser.id)} /><span>{assignedUser.name}</span></div>
                            : "—"}
                        </td>
                        <td style={{ ...cell, fontSize: 12, color: COLORS.textMuted, whiteSpace: "nowrap" }}>{dueDateNode(t)}</td>
                        <td style={cell}>{t.budget ? `৳${Number(t.budget).toLocaleString()}` : "—"}</td>
                        <td style={cell}>{t.t_security ? Number(t.t_security).toLocaleString() : "—"}</td>
                        <td style={{ ...cell, color: COLORS.success, fontWeight: 600 }}>{est ? `৳${Number(est).toLocaleString()}` : "—"}</td>
                        <td style={cell}>{republishNode(t)}</td>
                        <td style={{ ...cell, borderRight: `1px solid ${COLORS.border}`, borderTopRightRadius: 12, borderBottomRightRadius: 12 }}>
                          {isManager && <div style={{ display: "flex", gap: 4 }}>
                            <button onClick={() => openEdit(t)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 14 }}>✏️</button>
                            <button onClick={() => deleteTask(t.id)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 14 }}>🗑️</button>
                          </div>}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRetender.length === 0 && <tr><td colSpan={9}><EmptyState icon="🔁" title="No re-tenders yet" subtitle="Choose “Re-Tendered” in a Submitted task's status to move it here." /></td></tr>}
                </tbody>
              </table>
            </HScrollWrap>
            {mobileViewMode !== "table" && (() => {
              const commonFields = [
                { label: "Assign To", value: t => { const u = users.find(u => Number(u.id) === Number(t.assign_to)); return u ? nickName(u.name) : "—"; } },
                { label: "Budget", value: t => t.budget ? `৳${Number(t.budget).toLocaleString()}` : "—" },
                { label: "T.Security", value: t => t.t_security ? Number(t.t_security).toLocaleString() : "—" },
                { label: "Estimate", value: t => { const e = t.estimate || (t.t_security ? (Number(t.t_security) / 0.025).toFixed(0) : null); return e ? `৳${Number(e).toLocaleString()}` : "—"; } },
              ];
              const renderActions = t => isManager ? (
                <>
                  <button onClick={() => openEdit(t)} style={{ background: "none", border: `1px solid ${COLORS.border}`, borderRadius: 6, cursor: "pointer", fontSize: 12, padding: "5px 10px" }}>✏️ Edit</button>
                  <button onClick={() => deleteTask(t.id)} style={{ background: "none", border: `1px solid ${COLORS.border}`, borderRadius: 6, cursor: "pointer", fontSize: 12, padding: "5px 10px" }}>🗑️ Delete</button>
                </>
              ) : null;
              if (mobileViewMode === "cards") {
                const cardFields = [commonFields[0], { label: "Due Date", value: dueDateNode }, ...commonFields.slice(1), { label: "Re-Publish", value: republishNode }];
                return <div className="task-mobile-alt"><MobileTaskCards tasks={filteredRetender} fields={cardFields} renderActions={renderActions} emptyText="No re-tenders found" /></div>;
              }
              const renderStatus = t => (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {republishNode(t)}
                  <span style={{ fontSize: 12, color: COLORS.textMuted }}>{dueDateNode(t)}</span>
                </div>
              );
              return <div className="task-mobile-alt"><MobileTaskCompact tasks={filteredRetender} fields={commonFields} renderActions={renderActions} renderStatus={renderStatus} emptyText="No re-tenders found" /></div>;
            })()}
          </Card>
        );
      })()}

      {subTab === "awarded" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:12, flexWrap:"wrap", alignItems:"center" }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:"#a8cc1f" }}>🏆 Awarded Tasks</h3>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:1 }}/>
            <UserFilterSelect />
          </div>

          {/* ── Multi-currency Remaining Bill Summary ── */}
          {(()=>{
            // Separate tasks by currency
            const bdtTasks  = filteredAwarded.filter(t => !t.contract_currency || t.contract_currency === "BDT");
            const usdTasks  = filteredAwarded.filter(t => t.contract_currency === "USD");
            const eurTasks  = filteredAwarded.filter(t => t.contract_currency === "EUR");

            const calcRemaining = (tasks) => tasks.reduce((s,t) =>
              s + calcBill(t.contract_amount, t.ait_percent, t.vat_percent, t.received_bill, t.payment_type, t.bp_first_percent, t.bp_retention_percent).remaining, 0);

            const remBDT = calcRemaining(bdtTasks);
            const remUSD = calcRemaining(usdTasks);
            const remEUR = calcRemaining(eurTasks);
            const totalInBDT = remBDT + remUSD * awardedUsdRate + remEUR * awardedEurRate;
            const hasMulti = usdTasks.length > 0 || eurTasks.length > 0;

            return (
              <div style={{ background:COLORS.bg, border:`1px solid ${COLORS.border}`, borderRadius:12, padding:"12px 16px", marginBottom:14 }}>
                {/* Top row: Total */}
                <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom: hasMulti ? 10 : 0 }}>
                  <div style={{ flex:1, minWidth:200 }}>
                    <span style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.5px" }}>Total Remaining Bill: </span>
                    <span style={{ fontSize:16, fontWeight:800, color: totalInBDT > 0 ? COLORS.danger : COLORS.success }}>
                      BDT. ৳{Math.round(totalInBDT).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize:11, color:COLORS.textMuted }}>{filteredAwarded.length} task{filteredAwarded.length!==1?"s":""}</div>
                </div>

                {/* Breakdown row */}
                {hasMulti && (
                  <div style={{ fontSize:12, color:COLORS.textMuted, display:"flex", flexWrap:"wrap", gap:6, alignItems:"center" }}>
                    <span style={{ color:COLORS.text, fontWeight:600 }}>
                      (BDT: ৳{Math.round(remBDT).toLocaleString()}
                    </span>
                    {usdTasks.length > 0 && <>
                      <span>+</span>
                      <span style={{ color:"#60a5fa", fontWeight:600 }}>USD: ${remUSD.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</span>
                      <span style={{ color:COLORS.textMuted, display:"flex", alignItems:"center", gap:4 }}>
                        @ 1$=৳
                        <input
                          type="number" min="1" value={awardedUsdRate}
                          onChange={e=>setAwardedUsdRate(parseFloat(e.target.value)||1)}
                          style={{ width:60, padding:"2px 6px", borderRadius:6, border:`1px solid ${COLORS.border}`, background:COLORS.card, color:COLORS.text, fontSize:12, fontFamily:"'Inter',sans-serif" }}
                        />
                      </span>
                    </>}
                    {eurTasks.length > 0 && <>
                      <span>+</span>
                      <span style={{ color:"#a78bfa", fontWeight:600 }}>EUR: €{remEUR.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</span>
                      <span style={{ color:COLORS.textMuted, display:"flex", alignItems:"center", gap:4 }}>
                        @ 1€=৳
                        <input
                          type="number" min="1" value={awardedEurRate}
                          onChange={e=>setAwardedEurRate(parseFloat(e.target.value)||1)}
                          style={{ width:60, padding:"2px 6px", borderRadius:6, border:`1px solid ${COLORS.border}`, background:COLORS.card, color:COLORS.text, fontSize:12, fontFamily:"'Inter',sans-serif" }}
                        />
                      </span>
                    </>}
                    <span style={{ color:COLORS.text, fontWeight:600 }}>)</span>
                  </div>
                )}
              </div>
            );
          })()}
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:0, fontSize:13, minWidth:1000 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", width:90, position:"sticky", left:0, background:COLORS.bg, zIndex:4 }}>Tender ID</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, minWidth:220 }}>Title</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110 }}>Assign To</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Delivery Date</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:120, whiteSpace:"nowrap" }}>Goods Delivered</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110, whiteSpace:"nowrap" }}>Contract Amount</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:160 }}>Status</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Received Bill (৳)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70, whiteSpace:"nowrap" }}>AIT (%)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70, whiteSpace:"nowrap" }}>VAT (%)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Remaining Bill (৳)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110, whiteSpace:"nowrap" }}>RMR Date</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:50 }}>Save</th>
                </tr>
              </thead>
              <tbody>
                {filteredAwarded.map(t=>(
                  <AwardedRow key={t.id} t={t} users={users} reload={reload} addNotif={addNotif} isManager={isManager} user={user} />
                ))}
                {filteredAwarded.length===0 && <tr><td colSpan={13}><EmptyState icon="🏆" title="No awarded tasks yet" subtitle="Won tenders will appear here."/></td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (
            <div className="task-mobile-alt">
              {filteredAwarded.length===0
                ? <div style={{ padding:"24px", textAlign:"center", color:COLORS.textMuted }}>No awarded tasks found</div>
                : filteredAwarded.map(t => <AwardedRow key={t.id} t={t} users={users} reload={reload} addNotif={addNotif} isManager={isManager} user={user} mobile compact={mobileViewMode==="compact"} />)}
            </div>
          )}
        </Card>
      )}

      {/* COMPLETED TASKS */}
      {subTab === "completed" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.success }}>✅ Completed Tasks</h3>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:1 }}/>
            <UserFilterSelect />
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:0, fontSize:13, minWidth:900 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", width:90, position:"sticky", left:0, background:COLORS.bg, zIndex:4 }}>Tender ID</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, minWidth:220 }}>Title</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110 }}>Assign To</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Delivery Date</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110, whiteSpace:"nowrap" }}>Contract Amount</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Received Bill (৳)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70, whiteSpace:"nowrap" }}>AIT (%)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:70, whiteSpace:"nowrap" }}>VAT (%)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:100, whiteSpace:"nowrap" }}>Remaining Bill (৳)</th>
                  <th style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, width:110, whiteSpace:"nowrap" }}>RMR Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompleted.map(t => {
                  const u = users.find(u => Number(u.id) === Number(t.assign_to));
                  return (
                    <tr key={t.id} style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                      <td style={{ padding:"9px 10px", fontWeight:700, color:COLORS.success, whiteSpace:"nowrap", position:"sticky", left:0, background:COLORS.card, zIndex:1 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"9px 10px", fontWeight:600, minWidth:200, wordBreak:"break-word" }}>{t.title}</td>
                      <td style={{ padding:"9px 10px" }}>
                        {u ? <div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={u.avatar} size={20} color={roleColor(u.role)} photo={getPhoto(u.id)}/><span style={{fontSize:12}}>{u.name}</span></div> : "—"}
                      </td>
                      <td style={{ padding:"9px 10px", color:COLORS.textMuted, fontSize:12, whiteSpace:"nowrap" }}>{t.delivery_date||"—"}</td>
                      <td style={{ padding:"9px 10px", fontWeight:700, color:COLORS.success, fontSize:12, whiteSpace:"nowrap" }}>{t.contract_amount ? `${t.contract_currency==="USD"?"$":"৳"}${Number(t.contract_amount).toLocaleString()}` : "—"}</td>
                      <td style={{ padding:"9px 10px", fontSize:12 }}>{hasNum(t.received_bill) ? `৳${Number(t.received_bill).toLocaleString()}` : "—"}</td>
                      <td style={{ padding:"9px 10px", fontSize:12 }}>{hasNum(t.ait_percent) ? `${Number(t.ait_percent)}%` : "—"}</td>
                      <td style={{ padding:"9px 10px", fontSize:12 }}>{hasNum(t.vat_percent) ? `${Number(t.vat_percent)}%` : "—"}</td>
                      <td style={{ padding:"9px 10px", fontSize:12 }}>{hasNum(t.remaining_bill) ? `৳${Number(t.remaining_bill).toLocaleString()}` : "—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.textMuted, fontSize:12, whiteSpace:"nowrap" }}>{t.rmr_date||"—"}</td>
                    </tr>
                  );
                })}
                {filteredCompleted.length===0 && <tr><td colSpan={10} style={{padding:"24px",textAlign:"center",color:COLORS.textMuted}}>No completed tasks yet</td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const fields = [
              { label:"Assign To", value: t => { const u = users.find(u => Number(u.id) === Number(t.assign_to)); return u ? nickName(u.name) : "—"; } },
              { label:"Delivery Date", value: t => t.delivery_date||"—" },
              { label:"Contract Amount", value: t => t.contract_amount ? `${t.contract_currency==="USD"?"$":"৳"}${Number(t.contract_amount).toLocaleString()}` : "—" },
              { label:"Received Bill (৳)", value: t => hasNum(t.received_bill) ? `৳${Number(t.received_bill).toLocaleString()}` : "—" },
              { label:"AIT (%)", value: t => hasNum(t.ait_percent) ? `${Number(t.ait_percent)}%` : "—" },
              { label:"VAT (%)", value: t => hasNum(t.vat_percent) ? `${Number(t.vat_percent)}%` : "—" },
              { label:"Remaining Bill (৳)", value: t => hasNum(t.remaining_bill) ? `৳${Number(t.remaining_bill).toLocaleString()}` : "—" },
              { label:"RMR Date", value: t => t.rmr_date||"—" },
            ];
            const Comp = mobileViewMode === "cards" ? MobileTaskCards : MobileTaskCompact;
            return <div className="task-mobile-alt"><Comp tasks={filteredCompleted} fields={fields} emptyText="No completed tasks yet"/></div>;
          })()}
        </Card>
      )}

      {/* EXPIRED TASKS */}
      {subTab === "expired" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.danger }}>⏰ Expired Tasks</h3>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:1 }}/>
            <UserFilterSelect />
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:0, fontSize:13 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  {["Tender ID","Title","Assign To","Due Date","Budget","T.Security","Estimate","Remark","Description","Actions"].map((h,i)=>(
                    <th key={h} style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", ...(i===0?{position:"sticky",left:0,background:COLORS.bg,zIndex:4}:{}) }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredExpired.map(t=>{
                  const u = users.find(u=>Number(u.id)===Number(t.assign_to));
                  const est = t.estimate||(t.t_security?(Number(t.t_security)/0.025).toFixed(0):null);
                  return (
                    <tr key={t.id} style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                      <td style={{ padding:"9px 10px", fontWeight:700, color:COLORS.danger, position:"sticky", left:0, background:COLORS.card, zIndex:1 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"9px 10px", fontWeight:500, wordBreak:"break-word", whiteSpace:"normal", minWidth:180 }}>{t.title}</td>
                      <td style={{ padding:"9px 10px" }}>{u?<div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={u.avatar} size={22} color={roleColor(u.role)} photo={getPhoto(u.id)}/><span>{u.name}</span></div>:"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.danger, fontWeight:700 }}>{t.due_date?fmtDueDate(t.due_date):"—"}</td>
                      <td style={{ padding:"9px 10px" }}>{t.budget?`৳${Number(t.budget).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px" }}>{t.t_security?Number(t.t_security).toLocaleString():"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.success, fontWeight:600 }}>{est?`৳${Number(est).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.textMuted }}>{t.remark||"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.textMuted, maxWidth:140 }}>{t.description?t.description.slice(0,60)+(t.description.length>60?"…":""):"—"}</td>
                      <td style={{ padding:"9px 10px" }}>
                        <button onClick={()=>openResubmit(t)} title={isManager ? "Edit and move back to Work Station" : "Request to move back to Work Station (needs manager approval)"}
                          style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px", whiteSpace:"nowrap" }}>↩️ Edit</button>
                      </td>
                    </tr>
                  );
                })}
                {filteredExpired.length===0 && <tr><td colSpan={10}><EmptyState icon="✅" title="Nothing expired" subtitle="Good sign - every tracked task is still on time."/></td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const fields = [
              { label:"Assign To", value: t => { const u = users.find(u=>Number(u.id)===Number(t.assign_to)); return u ? nickName(u.name) : "—"; } },
              { label:"Due Date", value: t => t.due_date?fmtDueDate(t.due_date):"—" },
              { label:"Budget", value: t => t.budget?`৳${Number(t.budget).toLocaleString()}`:"—" },
              { label:"T.Security", value: t => t.t_security?Number(t.t_security).toLocaleString():"—" },
              { label:"Estimate", value: t => { const est = t.estimate||(t.t_security?(Number(t.t_security)/0.025).toFixed(0):null); return est?`৳${Number(est).toLocaleString()}`:"—"; } },
              { label:"Remark", value: t => t.remark||"—" },
              { label:"Description", value: t => t.description||"—" },
            ];
            const renderActions = t => (
              <button onClick={()=>openResubmit(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>↩️ Edit &amp; Move to Work Station</button>
            );
            const Comp = mobileViewMode === "cards" ? MobileTaskCards : MobileTaskCompact;
            return <div className="task-mobile-alt"><Comp tasks={filteredExpired} fields={fields} renderActions={renderActions} emptyText="No expired tasks found"/></div>;
          })()}
        </Card>
      )}

      {/* Resubmit Expired task → Work Station */}
      <Modal open={!!resubmitTask} onClose={()=>setResubmitTask(null)} title="Move Back to Work Station" subtitle={isManager ? "Fix what needs fixing and move it back." : "This will need manager approval before it moves."} width={440}>
        {resubmitTask && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div style={{ fontSize:13, color:COLORS.textMuted }}>{resubmitTask.title}</div>
            {!isManager && (
              <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.warning }}>
                ⚠️ You're not a manager — this will be sent as a request. It only moves to Work Station once approved.
              </div>
            )}
            <FlexibleDateTimeInput label="New Due Date" value={resubmitForm.due_date} onChange={v=>setResubmitForm({due_date:v})}/>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn onClick={()=>setResubmitTask(null)} variant="ghost">Cancel</Btn>
              <Btn onClick={submitResubmit} disabled={resubmitSaving}>{resubmitSaving ? "Saving…" : isManager ? "Move to Work Station" : "Submit for Approval"}</Btn>
            </div>
          </div>
        )}
      </Modal>

      {/* UPCOMING TASKS — created with Task Type = Upcoming; held out of the normal
          Work Station/Active flow until switched back to "Live" */}
      {subTab === "upcoming" && (
        <Card>
          <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap", alignItems:"center" }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.primary }}>🗓️ Upcoming Tasks</h3>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="🔍 Search by title or ID..."
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, minWidth:220, flex:1 }}/>
            <UserFilterSelect />
          </div>
          <div style={{ background:COLORS.card, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.primary, marginBottom:14 }}>
            💡 These tasks won't appear in Work Station or Active until they're switched to <b>Live</b> — either by editing the task, or with the ▶ Activate button below.
          </div>
          <HScrollWrap className={`overflow-table task-table-wrap${mobileViewMode!=="table"?" hide-on-mobile":""}`}>
            <table style={{ width:"100%", borderCollapse:"separate", borderSpacing:0, fontSize:13 }}>
              <thead>
                <tr style={{ background:COLORS.bg, position:"sticky", top:0, zIndex:3 }}>
                  {["Tender ID","Title","Assign To","Due Date","Budget","T.Security","Estimate","Remark","Act."].map((h,i)=>(
                    <th key={h} style={{ padding:"9px 10px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap", ...(i===0?{position:"sticky",left:0,background:COLORS.bg,zIndex:4}:{}) }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUpcoming.map(t=>{
                  const u = users.find(u=>Number(u.id)===Number(t.assign_to));
                  const est = t.estimate||(t.t_security?(Number(t.t_security)/0.025).toFixed(0):null);
                  return (
                    <tr key={t.id} style={{ borderBottom:`1px solid ${COLORS.border}` }}>
                      <td style={{ padding:"9px 10px", fontWeight:700, color:COLORS.primary, position:"sticky", left:0, background:COLORS.bg, zIndex:1 }}><a href={`https://www.eprocure.gov.bd/resources/common/ViewTender.jsp?id=${t.id}`} target="_blank" rel="noopener noreferrer" style={{ color:"inherit", textDecoration:"none" }} onMouseEnter={e=>e.currentTarget.style.textDecoration="underline"} onMouseLeave={e=>e.currentTarget.style.textDecoration="none"}>{t.id}</a></td>
                      <td style={{ padding:"9px 10px", fontWeight:500, wordBreak:"break-word", whiteSpace:"normal", minWidth:180 }}>{t.title}</td>
                      <td style={{ padding:"9px 10px" }}>{u?<div style={{display:"flex",alignItems:"center",gap:5}}><Avatar initials={u.avatar} size={22} color={roleColor(u.role)} photo={getPhoto(u.id)}/><span>{u.name}</span></div>:"—"}</td>
                      <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{fmtDueDate(t.due_date)}</td>
                      <td style={{ padding:"9px 10px" }}>{t.budget?`৳${Number(t.budget).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px" }}>{t.t_security?Number(t.t_security).toLocaleString():"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.success, fontWeight:600 }}>{est?`৳${Number(est).toLocaleString()}`:"—"}</td>
                      <td style={{ padding:"9px 10px", color:COLORS.textMuted, wordBreak:"break-word", whiteSpace:"normal", minWidth:140 }}>{t.remark||"—"}</td>
                      <td style={{ padding:"9px 10px" }}>
                        <div style={{display:"flex",gap:4,alignItems:"center"}}>
                          <button onClick={()=>activateUpcomingTask(t)} title="Switch to Live" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>▶️</button>
                          {isManager && <button onClick={()=>openEdit(t)} title="Edit" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>✏️</button>}
                          {isManager && <button onClick={()=>deleteTask(t.id)} title="Delete" style={{background:"none",border:"none",cursor:"pointer",fontSize:14}}>🗑️</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredUpcoming.length===0 && <tr><td colSpan={9} style={{padding:"24px",textAlign:"center",color:COLORS.textMuted}}>No upcoming tasks</td></tr>}
              </tbody>
            </table>
          </HScrollWrap>
          {mobileViewMode !== "table" && (() => {
            const fields = [
              { label:"Assign To", value: t => { const u = users.find(u=>Number(u.id)===Number(t.assign_to)); return u ? nickName(u.name) : "—"; } },
              { label:"Due Date", value: t => fmtDueDate(t.due_date) },
              { label:"Budget", value: t => t.budget?`৳${Number(t.budget).toLocaleString()}`:"—" },
              { label:"T.Security", value: t => t.t_security?Number(t.t_security).toLocaleString():"—" },
              { label:"Estimate", value: t => { const est = t.estimate||(t.t_security?(Number(t.t_security)/0.025).toFixed(0):null); return est?`৳${Number(est).toLocaleString()}`:"—"; } },
              { label:"Remark", value: t => t.remark||"—" },
            ];
            const renderActions = t => (
              <>
                <button onClick={()=>activateUpcomingTask(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>▶️ Switch to Live</button>
                {isManager && <button onClick={()=>openEdit(t)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>✏️ Edit</button>}
                {isManager && <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:12, padding:"5px 10px" }}>🗑️ Delete</button>}
              </>
            );
            const Comp = mobileViewMode === "cards" ? MobileTaskCards : MobileTaskCompact;
            return <div className="task-mobile-alt"><Comp tasks={filteredUpcoming} fields={fields} renderActions={renderActions} emptyText="No upcoming tasks"/></div>;
          })()}
        </Card>
      )}

      {/* EMERGENCY ASSIGNMENT TAB */}
      {subTab === "emergency" && (
        <Card>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:10 }}>
            <div>
              <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.danger }}>🚨 My Emergency Assignments</h3>
              <p style={{ margin:"4px 0 0", fontSize:12, color:COLORS.textMuted }}>Urgent notes and task reminders sent to you by your team</p>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              {eaSent && (
                <div style={{ background:COLORS.successBg, border:`1px solid ${COLORS.success}`, borderRadius:8, padding:"6px 14px", fontSize:12, color:COLORS.success, fontWeight:600 }}>
                  ✅ Sent successfully!
                </div>
              )}
              <Btn onClick={() => setShowEAModal(true)} variant="danger">+ Send Emergency Assignment</Btn>
            </div>
          </div>
          {myEAs.length === 0
            ? <div style={{ textAlign:"center", padding:"40px 0", color:COLORS.textMuted, fontSize:14 }}>No emergency assignments received 🎉</div>
            : [...myEAs].reverse().map(n => {
                const raw = String(n.msg).replace("[EA]::", "");
                const fromMatch = raw.match(/^From: (.+?) \| (.*)$/s);
                const fromName = fromMatch ? fromMatch[1] : "Unknown";
                const message  = fromMatch ? fromMatch[2] : raw;
                const isUnread = !Number(n.read);
                return (
                  <div key={n.id} style={{ display:"flex", gap:14, padding:"14px 16px", borderRadius:10, marginBottom:10, background:isUnread?COLORS.dangerBg:COLORS.card, border:`1px solid ${isUnread?COLORS.danger+"55":COLORS.border}`, position:"relative" }}>
                    {isUnread && <div style={{ position:"absolute", top:10, right:14, width:8, height:8, borderRadius:"50%", background:COLORS.danger }}/>}
                    <div style={{ fontSize:26, flexShrink:0 }}>🚨</div>
                    <div style={{ flex:1 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:6 }}>
                        <div style={{ fontSize:13, fontWeight:700, color:COLORS.danger }}>From: {fromName}</div>
                        <div style={{ fontSize:11, color:COLORS.textMuted }}>{n.time}</div>
                      </div>
                      <div style={{ marginTop:6, fontSize:13, color:COLORS.text, lineHeight:1.6, whiteSpace:"pre-wrap" }}>{message}</div>
                      <div style={{ marginTop:10 }}>
                        <Btn onClick={() => dismissEA(n.id)} variant="ghost" style={{ fontSize:12, padding:"5px 16px", background:COLORS.successBg, color:COLORS.success, border:`1px solid ${COLORS.success}55` }}>
                          ✅ Done
                        </Btn>
                      </div>
                    </div>
                  </div>
                );
              })
          }
        </Card>
      )}

      {/* SEND INQUIRY MODAL (Active tab) */}
      <SendInquiryModal task={inquiryTask} onClose={() => setInquiryTask(null)} />

      {/* EMERGENCY ASSIGNMENT SEND MODAL */}
      <Modal open={showEAModal} onClose={() => { setShowEAModal(false); setEaForm({ to:"", message:"" }); }} title="🚨 Send Emergency Assignment" width={480}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ background:COLORS.dangerBg, border:`1px solid ${COLORS.danger}33`, borderRadius:8, padding:"10px 14px", fontSize:12, color:COLORS.danger }}>
            ⚡ This will appear on the recipient's Dashboard under "My Follow-up Tasks" as an urgent note. Use for important reminders or urgent task info only.
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Send To *</label>
            <select value={eaForm.to} onChange={e => setEaForm(p=>({...p, to:e.target.value}))}
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"10px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}>
              <option value="">— Select recipient —</option>
              <option value="all">📢 Everyone (Broadcast)</option>
              {users.filter(u => Number(u.id) !== Number(user.id)).map(u => (
                <option key={u.id} value={String(u.id)}>{u.name} ({u.role})</option>
              ))}
            </select>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Message / Note *</label>
            <textarea value={eaForm.message} onChange={e => setEaForm(p=>({...p, message:e.target.value}))}
              placeholder="Write the urgent note or task reminder here…"
              rows={5} style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"10px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, resize:"vertical" }}/>
            <div style={{ fontSize:11, color:COLORS.textMuted, textAlign:"right" }}>{eaForm.message.length}/500</div>
          </div>
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <Btn onClick={() => { setShowEAModal(false); setEaForm({ to:"", message:"" }); }} variant="ghost">Cancel</Btn>
            <Btn onClick={sendEmergencyAssignment} disabled={eaSaving || !eaForm.to || !eaForm.message.trim()} variant="danger">
              {eaSaving ? "Sending…" : "🚨 Send Emergency Assignment"}
            </Btn>
          </div>
        </div>
      </Modal>

      {/* CREATE/EDIT MODAL */}
      <Modal open={showModal} onClose={()=>{ setShowModal(false); setEditRequiresApproval(false); }} title={editTask?(editRequiresApproval?"Edit Task (needs manager approval)":"Edit Task"):"Create New Task"} width={560}>
        {editRequiresApproval && (
          <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.warning, marginBottom:12 }}>
            ⚠️ You're not a manager, so these changes won't apply immediately — they'll be sent to a manager for approval first.
          </div>
        )}
        <div className="two-col" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Tender ID * <span style={{ fontSize:11, color:COLORS.textMuted }}>(unique)</span></label>
            {(() => {
              const dupTask = !editTask ? tasks.find(t => String(t.id).trim() === String(form.id).trim()) : null;
              const isDuplicate = !!(form.id && String(form.id).trim() && dupTask);
              let dupMsg = "";
              if (isDuplicate) {
                const moduleName = dupTask.task_type === "Upcoming" ? "Upcoming"
                  : (dupTask.status === "awarded" || dupTask.status === "Awarded") ? "Awarded"
                  : (dupTask.status === "completed" || dupTask.status === "Completed") ? "Completed"
                  : (dupTask.status === "expired" || dupTask.status === "Expired") ? "Expired"
                  : dupTask.status === "Re-Tendered" ? "Re-Tenders"
                  : ["Submitted","submitted","On Evaluation","NOA to Others"].includes(dupTask.status) ? "Submitted"
                  : (!dupTask.assign_to || String(dupTask.assign_to) === "" || String(dupTask.assign_to) === "null") ? "Work Station"
                  : "Active";
                const assignee = (users||[]).find(u => Number(u.id) === Number(dupTask.assign_to));
                dupMsg = assignee
                  ? `Tender ID "${form.id}" is already assigned to ${assignee.name} in ${moduleName}.`
                  : `Tender ID "${form.id}" already exists in ${moduleName} (unassigned).`;
              }
              const canFetch = !editTask && /^\d{5,10}$/.test(String(form.id || "").trim());
              return (
                <>
                  <div style={{ display:"flex", gap:6 }}>
                    <input value={form.id} onChange={f("id")}
                      onBlur={e => { if (!editTask) autoFetchTender(e.target.value); }}
                      placeholder="e.g. 1287391" readOnly={!!editTask}
                      style={{ flex:1, border:`1px solid ${isDuplicate?COLORS.danger:editTask?COLORS.border:COLORS.primary}`, borderRadius:8, padding:"11px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }} />
                    {canFetch && (
                      <button onClick={() => autoFetchTender(form.id)} disabled={fetchingTender}
                        title="Auto-fill from eProcure"
                        style={{ padding:"0 14px", borderRadius:8, border:`1px solid ${COLORS.primary}`, background:fetchingTender?COLORS.card:COLORS.primaryBg, color:COLORS.primary, cursor:fetchingTender?"not-allowed":"pointer", fontSize:18, flexShrink:0 }}>
                        {fetchingTender ? "⏳" : "🔗"}
                      </button>
                    )}
                  </div>
                  {isDuplicate && <div style={{ fontSize:11, color:COLORS.danger }}>⚠️ {dupMsg} Use a different one.</div>}
                  {fetchTenderMsg && !isDuplicate && (
                    <div style={{ fontSize:11, fontWeight:600, color:fetchTenderMsg.startsWith("✅")?COLORS.success:fetchTenderMsg.startsWith("🔍")?COLORS.primary:COLORS.warning }}>
                      {fetchTenderMsg}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
          <Input label="Title *" value={form.title} onChange={f("title")} placeholder="Task title"/>
          <Select label="Task Type" value={form.task_type || "Live"} onChange={f("task_type")} options={[{value:"Live",label:"🟢 Live"},{value:"Upcoming",label:"🗓️ Upcoming"}]}/>
          <Select label="Assign To (leave blank to keep in Work Station)" value={form.assign_to} onChange={f("assign_to")} options={[{value:"",label:"— Unassigned (Work Station) —"},...users.map(u=>({value:u.id,label:u.name}))]}/>
          <FlexibleDateTimeInput label="Due Date" value={form.due_date} onChange={v=>setForm(p=>({ ...p, due_date: v }))}/>
          <Input label="Budget (৳)" type="number" value={form.budget} onChange={f("budget")}/>
          <Input label="Credit Line" value={form.credit_line} onChange={f("credit_line")}/>
          <Input label="T. Security" type="number" value={form.t_security} onChange={f("t_security")}/>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Estimate <span style={{ fontSize:11, color:COLORS.success }}>(= T.Security ÷ 0.025)</span></label>
            <div style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"11px 12px", fontSize:14, background:COLORS.primaryBg, color:COLORS.primary, fontWeight:700 }}>
              {estimate?`৳${Number(estimate).toLocaleString()}`:"—"}
            </div>
          </div>
          <Input label="Category" value={form.category} onChange={f("category")} placeholder="e.g. Tender"/>
        </div>
        <div style={{ marginTop:12, display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ background:COLORS.card, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.primary }}>
            💡 <b>Live</b>: if no one is assigned, the task stays in <b>Work Station</b>; assign someone to move it to <b>Active</b> — the normal flow. <b>Upcoming</b>: the task goes straight to the <b>Upcoming</b> tab instead, until it's switched back to Live.
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={{fontSize:13,fontWeight:500}}>Description</label>
            <textarea value={form.description} onChange={f("description")} rows={2} style={{border:`1px solid ${COLORS.border}`,borderRadius:8,padding:"9px 12px",fontSize:14,fontFamily:"'Inter','DM Sans',sans-serif",resize:"vertical", background:COLORS.card, color:COLORS.text}} placeholder="Task description..."/>
          </div>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <Btn onClick={()=>{ setShowModal(false); setEditRequiresApproval(false); }} variant="ghost">Cancel</Btn>
            <Btn onClick={saveTask} disabled={saving || (!editTask && form.id && tasks.some(t => String(t.id).trim() === String(form.id).trim()))}>{saving?"Saving…":editRequiresApproval?"Submit for Approval":editTask?"Update Task":"Create Task"}</Btn>
          </div>
        </div>
      </Modal>

      {/* LOAD NEW TASK — bulk import Live tenders from selected eProcure organizations */}
      <Modal open={showUpdateTasksModal} onClose={()=>{ if (!updateTasksRunning) setShowUpdateTasksModal(false); }} title="🔄 Load New Task from eProcure" width={640}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ fontSize:12, color:COLORS.textMuted, background:COLORS.bg, borderRadius:8, padding:"10px 14px", border:`1px solid ${COLORS.border}` }}>
            Select one or more organizations below. Live tenders not already in your task list will be added to <b>Work Station</b> automatically.
          </div>

          <input
            value={orgSearchQuery}
            onChange={e => setOrgSearchQuery(e.target.value)}
            placeholder="🔍 Search organizations..."
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}
          />

          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:12 }}>
            <span style={{ color:COLORS.textMuted }}>{selectedOrgIds.length} selected</span>
            <div style={{ display:"flex", gap:10 }}>
              <span onClick={() => {
                const visible = EPROCURE_ORGS.filter(o => o.name.toLowerCase().includes(orgSearchQuery.toLowerCase())).map(o => o.id);
                setSelectedOrgIds(prev => Array.from(new Set([...prev, ...visible])));
              }} style={{ color:COLORS.primary, cursor:"pointer", fontWeight:600 }}>Select all visible</span>
              <span onClick={() => setSelectedOrgIds([])} style={{ color:COLORS.danger, cursor:"pointer", fontWeight:600 }}>Clear</span>
            </div>
          </div>

          <div style={{ maxHeight:280, overflowY:"auto", border:`1px solid ${COLORS.border}`, borderRadius:8, background:COLORS.bg }}>
            {EPROCURE_ORGS.filter(o => o.name.toLowerCase().includes(orgSearchQuery.toLowerCase())).map(org => (
              <label key={org.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", fontSize:13, cursor:"pointer", borderBottom:`1px solid ${COLORS.border}`, background: selectedOrgIds.includes(org.id) ? "#1a2000" : "transparent" }}>
                <input type="checkbox" checked={selectedOrgIds.includes(org.id)} onChange={() => toggleOrg(org.id)} />
                <span style={{ color: selectedOrgIds.includes(org.id) ? "#a8cc1f" : COLORS.text }}>{org.name}</span>
              </label>
            ))}
            {EPROCURE_ORGS.filter(o => o.name.toLowerCase().includes(orgSearchQuery.toLowerCase())).length === 0 && (
              <div style={{ padding:16, fontSize:13, color:COLORS.textMuted, textAlign:"center" }}>No organizations match your search.</div>
            )}
          </div>

          <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:12, color:COLORS.textMuted, cursor:"pointer" }}>
            <input type="checkbox" checked={includeBudgetLookup} onChange={e => setIncludeBudgetLookup(e.target.checked)} />
            Also look up Budget for each new tender <span style={{ color:COLORS.warning }}>(Title/Due Date/T.Security/Category always filled — this adds Budget, but is slower and may not always find a match)</span>
          </label>

          {updateTasksRunning && (
            <div style={{ fontSize:13, color:COLORS.primary, fontWeight:600, textAlign:"center", padding:"10px 0" }}>
              ⏳ Fetching tenders from {selectedOrgIds.length} organization{selectedOrgIds.length !== 1 ? "s" : ""}... this may take a moment.
            </div>
          )}

          {updateTasksResult && !updateTasksResult.error && (
            <div style={{ background:COLORS.successBg, border:`1px solid ${COLORS.success}44`, borderRadius:8, padding:"12px 14px", fontSize:13 }}>
              <div style={{ fontWeight:700, color:COLORS.success, marginBottom:6 }}>✅ Done</div>
              <div>Found <b>{updateTasksResult.tendersFound}</b> live tender(s) across {updateTasksResult.orgsQueried} organization(s).</div>
              <div>Added <b style={{ color:COLORS.success }}>{updateTasksResult.added}</b> new task(s) to Work Station.</div>
              {updateTasksResult.skipped > 0 && <div>Skipped <b>{updateTasksResult.skipped}</b> already-existing tender(s).</div>}
              {includeBudgetLookup && updateTasksResult.budgetFailures > 0 && (
                <div style={{ color:COLORS.warning }}>⚠️ Budget not found for {updateTasksResult.budgetFailures} tender(s) — fill manually if needed.</div>
              )}
              {updateTasksResult.orgErrors?.length > 0 && (
                <div style={{ color:COLORS.danger, marginTop:6 }}>
                  ⚠️ {updateTasksResult.orgErrors.length} organization(s) could not be reached — try again later.
                </div>
              )}
            </div>
          )}

          {updateTasksResult?.error && (
            <div style={{ background:COLORS.dangerBg, border:`1px solid ${COLORS.danger}44`, borderRadius:8, padding:"12px 14px", fontSize:13, color:COLORS.danger }}>
              ⚠️ {updateTasksResult.error}
            </div>
          )}

          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <Btn variant="ghost" onClick={() => setShowUpdateTasksModal(false)} disabled={updateTasksRunning}>Close</Btn>
            <Btn onClick={runUpdateTasks} disabled={updateTasksRunning || selectedOrgIds.length === 0}>
              {updateTasksRunning ? "Fetching…" : `🔄 Load New Task (${selectedOrgIds.length})`}
            </Btn>
          </div>
        </div>
      </Modal>

      {/* AWARDED CONFIRMATION MODAL */}
      <Modal open={showAwardedModal} onClose={()=>setShowAwardedModal(false)} title="🏆 Mark as Awarded" width={420}>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{background:COLORS.successBg,borderRadius:8,padding:"10px 14px",fontSize:13,color:COLORS.success,fontWeight:500}}>
            Task: <b>{awardedTask?.title}</b>
          </div>
          <Input label="Delivery Date" type="date" value={awardedForm.delivery_date} onChange={af("delivery_date")}/>
          <div>
            <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px", marginBottom:6, display:"block" }}>Contract Amount</label>
            <div style={{ display:"flex", gap:8 }}>
              <select value={awardedForm.contract_currency||"BDT"} onChange={af("contract_currency")}
                style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 10px", fontSize:14, background:COLORS.card, color:COLORS.primary, fontWeight:700, fontFamily:"'Inter','DM Sans',sans-serif", flexShrink:0 }}>
                <option value="BDT">৳ BDT</option>
                <option value="USD">$ USD</option>
              </select>
              <input type="number" value={awardedForm.contract_amount} onChange={af("contract_amount")} placeholder="0"
                style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
            </div>
          </div>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <Btn onClick={()=>setShowAwardedModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={confirmAwarded} disabled={saving} style={{background:COLORS.primary}}>{saving?"Saving…":"Confirm Awarded"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}



function ExpensesTab({ user, expenses, expenseRequests, reload, addNotif, users, lunchMarks, lunchRates, lunchGuests }) {
  const isCEO = user.role === ROLES.CEO;
  const isAccountant = user.role === ROLES.ACCOUNTANT;
  const isAccountantOrCEO = isCEO || isAccountant;
  const [pageTab, setPageTab] = useState("expenses"); // "expenses" | "lunch"

  // All state declarations first
  const [showAdd, setShowAdd] = useState(false);
  const [showReq, setShowReq] = useState(false);
  const [showAddBalance, setShowAddBalance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ amount: "", note: "", category: "", date: today() });
  const [reqForm, setReqForm] = useState({ category: "", date: today(), noteLines: [{ text: "", amount: "" }] });
  const [balanceForm, setBalanceForm] = useState({ amount: "", note: "", date: today() });
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const rf = k => e => setReqForm(p => ({ ...p, [k]: e.target.value }));
  const bf = k => e => setBalanceForm(p => ({ ...p, [k]: e.target.value }));
  function updateNoteLine(idx, val) { setReqForm(p => { const lines = [...p.noteLines]; lines[idx] = { ...lines[idx], text: val }; return { ...p, noteLines: lines }; }); }
  function updateLineAmount(idx, val) { setReqForm(p => { const lines = [...p.noteLines]; lines[idx] = { ...lines[idx], amount: val }; return { ...p, noteLines: lines }; }); }
  function addNoteLine() { setReqForm(p => ({ ...p, noteLines: [...p.noteLines, { text: "", amount: "" }] })); }
  function removeNoteLine(idx) { setReqForm(p => ({ ...p, noteLines: p.noteLines.filter((_,i) => i !== idx) })); }
  const reqTotal = (reqForm.noteLines || []).reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);

  async function addBalance() {
    if (!balanceForm.amount || !balanceForm.note) return;
    setSaving(true);
    await db.insert("expenses", {
      id: Date.now(), type: "credit", user_id: user.id,
      amount: parseFloat(balanceForm.amount),
      note: balanceForm.note.trim(),
      category: "Balance Added",
      date: balanceForm.date || today()
    });
    setBalanceForm({ amount: "", note: "", date: today() });
    setShowAddBalance(false);
    await reload(); setSaving(false);
  }

  // Personal "+ Add Balance" entries (category "Balance Added") are only ever
  // created by non-accountant, non-CEO users from their own "Expense Request" page,
  // and represent that individual's own personal float — not central office money.
  // They must never be mixed into the Accountant/CEO's combined "Office Balance"
  // ledger, so they're excluded here. They still appear correctly below in each
  // person's own "My Balance" because that branch is filtered to their own user_id.
  const myExpenses = isAccountantOrCEO
    ? (expenses || []).filter(e => e.category !== "Balance Added")
    // FIX: Number() coercion — user.id from login may be a string while e.user_id
    // from the DB is an int. A strict === here silently matched nothing, so
    // Add Balance / Add Credit / approved debits never showed up in My Balance.
    : (expenses || []).filter(e => Number(e.user_id) === Number(user.id));

  const totalCredit = myExpenses.filter(e => e.type === "credit").reduce((s, e) => s + Number(e.amount), 0);
  const totalDebit  = myExpenses.filter(e => e.type === "debit").reduce((s, e) => s + Number(e.amount), 0);
  const balance = totalCredit - totalDebit;

  // ── Monthly view — Accountant only ──────────────────────────────────────
  // The CEO keeps the all-time combined ledger above (totalCredit/totalDebit/balance);
  // regular employees keep their personal all-time ledger. The Accountant's view of
  // the same data is instead calculated and browsed month-by-month: an Opening
  // Balance carried forward from everything before the selected month, this month's
  // Credit/Debit, and a Closing Balance — rather than one giant running list.
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const monthOptions = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthOptions.push({ value: val, label: d.toLocaleString("default", { month: "long", year: "numeric" }) });
  }
  function shiftMonth(delta) {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const monthLabel = monthOptions.find(o => o.value === selectedMonth)?.label || selectedMonth;
  const monthStart = `${selectedMonth}-01`;
  const monthEndExclusive = (() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m, 1); // first day of the next month
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  })();
  const sortedAllExpenses = [...myExpenses].sort((a, b) => (a.date || "").localeCompare(b.date || "") || Number(a.id) - Number(b.id));
  // Everything dated before this month rolls into the Opening Balance, so the
  // monthly numbers still reconcile correctly against the full history.
  const openingBalance = sortedAllExpenses
    .filter(e => e.date && e.date < monthStart)
    .reduce((s, e) => e.type === "credit" ? s + Number(e.amount) : s - Number(e.amount), 0);
  const monthExpenses = sortedAllExpenses.filter(e => e.date && e.date >= monthStart && e.date < monthEndExclusive);
  const monthCredit = monthExpenses.filter(e => e.type === "credit").reduce((s, e) => s + Number(e.amount), 0);
  const monthDebit  = monthExpenses.filter(e => e.type === "debit").reduce((s, e) => s + Number(e.amount), 0);
  const closingBalance = openingBalance + monthCredit - monthDebit;
  // Monthly view now applies to everyone — Accountant/CEO see the combined office
  // ledger month-by-month, and regular employees see their own personal ledger and
  // request history the same way, instead of one long unbroken list.
  const showMonthlyView = true;

  // Pending requests: accountant sees requests from regular users (status=pending)
  // CEO sees requests forwarded to them (status=forwarded) + direct accountant requests (status=pending, from_role=accountant)
  const allReqs = expenseRequests || [];
  const pendingForMe = isCEO
    ? allReqs.filter(r => r.status === "forwarded" || (r.status === "pending" && r.from_role === "accountant"))
    : isAccountant
    ? allReqs.filter(r => r.status === "pending" && r.from_role !== "accountant")
    : [];

  // Same Number() coercion fix as myExpenses above — user.id can be a string.
  const myRequests = allReqs.filter(r => Number(r.user_id) === Number(user.id));
  // The itemized list below is browsed month-by-month (same selector as the ledger),
  // but "pending" and "Owed" badges stay all-time totals — an approved-but-unpaid
  // request from an earlier month is still money owed today, so it shouldn't quietly
  // disappear from the badge just because you're looking at a different month.
  const monthRequests = myRequests.filter(r => r.date && r.date >= monthStart && r.date < monthEndExclusive);

  // ── Owed Money ────────────────────────────────────────────────────────
  // An approved request is money the company owes that person until the
  // Accountant explicitly marks it Paid. Grouped per person so approving
  // several requests in a row just adds up into one running total, and
  // clicking "Paid" settles all of that person's outstanding requests at
  // once — the next approved request then starts counting from zero again.
  const unpaidApproved = allReqs.filter(r => r.status === "approved" && !r.paid);
  const owedByUser = {};
  unpaidApproved.forEach(r => {
    const uid = String(r.user_id);
    if (!owedByUser[uid]) owedByUser[uid] = { user_id: r.user_id, user_name: r.user_name, total: 0, requests: [] };
    owedByUser[uid].total += Number(r.amount);
    owedByUser[uid].requests.push(r);
  });
  const owedList = Object.values(owedByUser).sort((a,b) => b.total - a.total);
  const myOwedTotal = unpaidApproved.filter(r => Number(r.user_id) === Number(user.id)).reduce((s,r) => s + Number(r.amount), 0);
  // Payments the Accountant says they made to ME, waiting for my Yes/No — grouped by the payment (pay_batch)
  const myBatches = {};
  unpaidApproved.filter(r => Number(r.user_id) === Number(user.id) && r.pay_confirm === "awaiting")
    .forEach(r => { const k = String(r.pay_batch || r.id); (myBatches[k] = myBatches[k] || []).push(r); });
  const myBatchList = Object.entries(myBatches).map(([key, reqs]) => ({ key, reqs, total: reqs.reduce((sm, r) => sm + Number(r.amount), 0), by: reqs[0].pay_sent_by || "The Accountant", at: reqs[0].pay_sent_at }));

  const PAY_CONFIRM_SQL = "ALTER TABLE expense_requests ADD COLUMN pay_confirm VARCHAR(12) NULL, ADD COLUMN pay_batch VARCHAR(30) NULL, ADD COLUMN pay_sent_by VARCHAR(100) NULL, ADD COLUMN pay_sent_at VARCHAR(40) NULL, ADD COLUMN pay_responded_at VARCHAR(40) NULL;";
  const payFailAlert = (what, failed) => alert(
    /pay_confirm|pay_batch|pay_sent|pay_responded|Unknown column/i.test(`${failed.message || ""}${failed.error || ""}`)
      ? `The database is missing the payment-confirmation columns, so nothing was changed.\n\nRun this once in phpMyAdmin → SQL:\n\n  ${PAY_CONFIRM_SQL}`
      : `Failed to ${what}: ${failed.message || failed.error}`);

  // Payment needs the EMPLOYEE'S confirmation. "Mark as Paid" no longer settles anything by itself: it sends
  // "did you receive this amount?" to the employee. A request becomes Paid only when they tap Yes; if they tap No
  // it comes back to the Accountant as pending, marked "declined".
  //   markPaid(uid)          -> send every request of that person that isn't already waiting for their answer
  //   markPaid(uid, request) -> send just that one
  async function markPaid(uid, only = null) {
    const entry = owedByUser[String(uid)];
    if (!entry) return;
    const pool = entry.requests.filter(r => r.pay_confirm !== "awaiting");
    const targets = only ? pool.filter(r => r.id === only.id) : pool;
    if (!targets.length) return;
    const amount = targets.reduce((sum, r) => sum + Number(r.amount), 0);
    const what = only
      ? `৳${amount.toLocaleString()} (${String(only.note || only.category || "request").split("\n")[0].slice(0, 40)})`
      : `ALL ${targets.length} request${targets.length > 1 ? "s" : ""} — ৳${amount.toLocaleString()}`;
    if (!window.confirm(`Send ${what} to ${entry.user_name} for confirmation?\n\nThey will be asked "Did you receive this amount?". It counts as Paid only after they tap Yes.`)) return;
    const batch = String(Date.now());
    const results = await Promise.all(targets.map(r => db.update("expense_requests", r.id, {
      pay_confirm: "awaiting", pay_batch: batch, pay_sent_by: user.name, pay_sent_at: nowStr(), pay_responded_at: null,
    })));
    const failed = results.find(r => r?.error);
    if (failed) { payFailAlert("send the payment for confirmation", failed); await reload(); return; }
    await addNotif(uid, `💸 ${user.name} says ৳${amount.toLocaleString()} was paid to you. Open Expenses and tap Yes if you received it, or No if you did not.`);
    await reload();
  }

  // Take a request back out of "awaiting confirmation" (sent by mistake) — it simply returns to pending.
  async function withdrawPayment(r) {
    if (!window.confirm(`Withdraw the confirmation request for ৳${Number(r.amount).toLocaleString()}? It goes back to pending.`)) return;
    const res = await db.update("expense_requests", r.id, { pay_confirm: null, pay_batch: null, pay_sent_by: null, pay_sent_at: null });
    if (res?.error) { payFailAlert("withdraw the payment", res); return; }
    await reload();
  }

  // The employee's answer. Yes -> every request in that payment becomes Paid. No -> they go back to the Accountant
  // as pending (flagged "declined" so the Accountant sees why).
  async function respondPayment(batchReqs, received) {
    const total = batchReqs.reduce((sum, r) => sum + Number(r.amount), 0);
    const results = await Promise.all(batchReqs.map(r => db.update("expense_requests", r.id, received
      ? { paid: 1, paid_by: r.pay_sent_by || "Accountant", paid_at: today(), pay_confirm: "confirmed", pay_responded_at: nowStr() }
      : { pay_confirm: "declined", pay_responded_at: nowStr() })));
    const failed = results.find(r => r?.error);
    if (failed) { payFailAlert("save your answer", failed); await reload(); return; }
    const msg = received
      ? `💸 ${user.name} confirmed receiving ৳${total.toLocaleString()} — marked Paid.`
      : `💸 ${user.name} says they did NOT receive ৳${total.toLocaleString()}. It is back in Owed Money — please check with them.`;
    for (const a of (users || []).filter(u => u.role === ROLES.ACCOUNTANT && Number(u.id) !== Number(user.id))) await addNotif(a.id, msg);
    await reload();
  }

  async function addCredit() {
    if (!form.amount || !form.note) return;
    setSaving(true);
    await db.insert("expenses", { id: Date.now(), type: "credit", user_id: user.id, amount: parseFloat(form.amount), note: form.note.trim(), category: form.category || "General", date: form.date || today() });
    setForm({ amount: "", note: "", category: "", date: today() });
    setShowAdd(false);
    await reload(); setSaving(false);
  }

  async function submitRequest() {
    const validLines = (reqForm.noteLines || []).filter(l => l.text && l.text.trim());
    const combinedNote = validLines.map((l, i) => `${i+1}. ${l.text.trim()}: ৳${(parseFloat(l.amount)||0).toLocaleString()}`).join("\n");
    if (!reqTotal || !combinedNote) return;
    setSaving(true);
    // Accountant requests go directly to CEO; everyone else goes to Accountant first
    const goesToCEO = isAccountant;
    const initialStatus = "pending";
    await db.insert("expense_requests", {
      id: Date.now(), user_id: user.id, user_name: user.name,
      amount: reqTotal, note: combinedNote,
      category: reqForm.category, status: initialStatus,
      from_role: user.role, date: reqForm.date || today(),
      route_to: goesToCEO ? "ceo" : "accountant"
    });
    if (goesToCEO) {
      const ceo = (users||[]).find(u=>u.role==="ceo");
      if (ceo) await addNotif(ceo.id, `💰 New expense request from Accountant ${user.name}: ৳${reqTotal.toLocaleString()} — ${combinedNote}`);
    } else {
      const acc = (users||[]).find(u=>u.role==="accountant");
      if (acc) await addNotif(acc.id, `💰 New expense request from ${user.name}: ৳${reqTotal.toLocaleString()} — ${combinedNote}`);
    }
    setReqForm({ category: "", date: today(), noteLines: [{ text: "", amount: "" }] });
    await reload(); setSaving(false); setShowReq(false);
  }

  // Fix 3: Idempotent approve — check if already approved before inserting debit
  async function approveRequest(r) {
    // Reload latest to check current status
    const latest = await db.get("expense_requests", `id=eq.${r.id}`);
    const current = Array.isArray(latest) ? latest[0] : null;
    if (!current || current.status === "approved") {
      alert("This request has already been approved."); await reload(); return;
    }
    // Mark the request approved FIRST and stop if that fails. Before, a failed update was ignored
    // and the ledger debit was written anyway — leaving a debit in the person's ledger while the
    // request stayed "pending", so it never showed up under Owed Money.
    const upd = await db.update("expense_requests", r.id, { status: "approved", approved_by: user.name, approved_at: today() });
    if (upd && upd.error) {
      alert(`Could not approve this request, so nothing was changed:\n\n${upd.message || "Unknown error"}\n\nPlease try again.`);
      await reload(); return;
    }
    const ins = await db.insert("expenses", { id: Date.now(), type: "debit", user_id: r.user_id, amount: r.amount, note: `${r.note} (Approved by ${user.name})`, category: r.category || "Approved Request", date: today() });
    if (ins && ins.error) {
      // roll the status back so the request can be approved again cleanly
      await db.update("expense_requests", r.id, { status: "pending", approved_by: null, approved_at: null });
      alert(`Could not record the debit, so the approval was undone:\n\n${ins.message || "Unknown error"}\n\nPlease try again.`);
      await reload(); return;
    }
    await addNotif(r.user_id, `✅ Your debit request for ৳${Number(r.amount).toLocaleString()} was approved by ${user.name}!`);
    await reload();
  }

  async function forwardRequest(r) {
    // Accountant forwards to CEO
    await db.update("expense_requests", r.id, { status: "forwarded", forwarded_by: user.name });
    const ceo = (users||[]).find(u=>u.role==="ceo");
    if (ceo) await addNotif(ceo.id, `📨 Expense request forwarded by Accountant ${user.name}: ৳${Number(r.amount).toLocaleString()} from ${r.user_name} — ${r.note}`);
    await reload();
  }

  async function rejectRequest(r) {
    await db.update("expense_requests", r.id, { status: "rejected", rejected_by: user.name });
    await addNotif(r.user_id, `❌ Your debit request for ৳${Number(r.amount).toLocaleString()} was rejected by ${user.name}.`);
    await reload();
  }

  const reqNote = isAccountant
    ? "Your debit requests go directly to the CEO for approval."
    : "Your request goes to the Accountant first, who can approve, forward to CEO, or reject.";

  return (
    <div>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:18 }}>
        {[{key:"expenses",label:"Expenses"},{key:"lunch",label:"Lunch"}].map(t => (
          <button key={t.key} onClick={()=>setPageTab(t.key)}
            style={{ padding:"8px 16px", borderRadius:8, border:`1px solid ${pageTab===t.key?COLORS.primary:COLORS.border}`,
              background: pageTab===t.key ? COLORS.primary : COLORS.card, color: pageTab===t.key ? "#fff" : COLORS.text,
              fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
            {t.label}
          </button>
        ))}
      </div>

      {pageTab==="lunch" ? (
        <LunchSection user={user} users={users} lunchMarks={lunchMarks} lunchRates={lunchRates} lunchGuests={lunchGuests} reload={reload} addNotif={addNotif} />
      ) : (
      <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>{isAccountantOrCEO ? "Office Expenses Ledger" : "My Expenses"}</h1>
          <p style={{ margin: "4px 0 0", color: COLORS.textMuted, fontSize: 14 }}>
            {showMonthlyView ? "Calculated monthly — opening balance, this month's credit/debit, closing balance" : isAccountantOrCEO ? "Individual ledgers + approve/reject requests" : "Your personal ledger"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {isAccountantOrCEO && !isCEO && <Btn onClick={() => setShowAdd(true)}>+ Add Credit</Btn>}
          {!isCEO && !isAccountant && <Btn onClick={() => setShowAddBalance(true)} style={{ background: COLORS.success }}>+ Add Balance</Btn>}
          {!isCEO && <Btn onClick={() => setShowReq(true)} variant="warning">+ Request Debit</Btn>}
        </div>
      </div>

      {/* Monthly navigator + summary cards — Accountant only */}
      {showMonthlyView && (
        <Card style={{ marginBottom: 20, padding: "14px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
            <button onClick={() => shiftMonth(-1)} style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, width: 34, height: 34, cursor: "pointer", fontSize: 14, color: COLORS.text }}>◀</button>
            <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}
              style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "8px 14px", fontSize: 14, fontFamily: "'Inter','DM Sans',sans-serif", fontWeight: 700, background: COLORS.card, color: COLORS.text, minWidth: 180, textAlign: "center" }}>
              {monthOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <button onClick={() => shiftMonth(1)} style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, width: 34, height: 34, cursor: "pointer", fontSize: 14, color: COLORS.text }}>▶</button>
          </div>
        </Card>
      )}

      {/* Balance summary cards */}
      {showMonthlyView ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }} className="two-col">
          <Card style={{ borderLeft: `4px solid ${COLORS.textMuted}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Opening Balance</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: openingBalance >= 0 ? COLORS.text : COLORS.danger }}>৳{openingBalance.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>carried from before {monthLabel}</div>
          </Card>
          <Card style={{ borderLeft: `4px solid ${COLORS.success}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Credit — {monthLabel}</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: COLORS.success }}>৳{monthCredit.toLocaleString()}</div>
          </Card>
          <Card style={{ borderLeft: `4px solid ${COLORS.danger}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Debit — {monthLabel}</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: COLORS.danger }}>৳{monthDebit.toLocaleString()}</div>
          </Card>
          <Card style={{ borderLeft: `4px solid ${closingBalance >= 0 ? COLORS.primary : COLORS.danger}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Closing Balance</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: closingBalance >= 0 ? COLORS.primary : COLORS.danger }}>৳{closingBalance.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>as of end of {monthLabel}</div>
          </Card>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
          <Card style={{ borderLeft: `4px solid ${COLORS.success}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Total Credit</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: COLORS.success }}>৳{totalCredit.toLocaleString()}</div>
          </Card>
          <Card style={{ borderLeft: `4px solid ${COLORS.danger}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>Total Debit</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: COLORS.danger }}>৳{totalDebit.toLocaleString()}</div>
          </Card>
          <Card style={{ borderLeft: `4px solid ${balance >= 0 ? COLORS.primary : COLORS.danger}` }}>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>
              {isAccountantOrCEO ? "Office Balance" : "My Balance"}
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: balance >= 0 ? COLORS.primary : COLORS.danger }}>৳{balance.toLocaleString()}</div>
          </Card>
        </div>
      )}

      {/* Pending approval requests for accountant/CEO */}
      {pendingForMe.length > 0 && (
        <Card style={{ marginBottom: 20, border: `1px solid ${COLORS.warning}44`, background:COLORS.warningBg }}>
          <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700, color: COLORS.warning }}>
            ⏳ {isCEO ? "Requests Awaiting Your Approval" : "Pending Requests from Employees"} ({pendingForMe.length})
          </h3>
          {pendingForMe.map(r => (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: `1px solid ${COLORS.border}`, flexWrap:"wrap" }}>
              <Avatar initials={(users||[]).find(u=>Number(u.id)===Number(r.user_id))?.avatar||"?"} size={34} color={COLORS.info} photo={getPhoto(r.user_id)}/>
              <div style={{ flex: 1, minWidth:160 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{r.user_name} — <span style={{ color:COLORS.danger }}>৳{Number(r.amount).toLocaleString()}</span></div>
                <div style={{ fontSize: 12, color: COLORS.textMuted, whiteSpace: "pre-line" }}>{r.note}</div>
                <div style={{ fontSize: 11, color: COLORS.textMuted }}>{r.category} · {r.date}</div>
                {r.status === "forwarded" && <div style={{ fontSize:11, color:COLORS.info, marginTop:2 }}>📨 Forwarded by {r.forwarded_by}</div>}
              </div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                <AsyncBtn onClick={() => approveRequest(r)} style={{ padding: "6px 14px", fontSize: 12 }}>✓ Approve</AsyncBtn>
                {isAccountant && (
                  <AsyncBtn onClick={() => forwardRequest(r)} style={{ padding: "6px 14px", fontSize: 12, background: COLORS.info }}>→ Forward to CEO</AsyncBtn>
                )}
                <AsyncBtn onClick={() => rejectRequest(r)} variant="danger" style={{ padding: "6px 14px", fontSize: 12 }}>✗ Reject</AsyncBtn>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Employee: the Accountant says they paid me — did I receive it? */}
      {myBatchList.length > 0 && (
        <Card style={{ marginBottom: 20, border: `2px solid ${COLORS.warning}`, background: COLORS.warning + "14" }}>
          <h3 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: COLORS.warning }}>💸 Please confirm — did you receive this payment?</h3>
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 6 }}>It is marked Paid only after you tap Yes. If you tap No, it goes back to the Accountant as pending.</div>
          {myBatchList.map(b => (
            <div key={b.key} style={{ padding: "12px 0", borderTop: `1px solid ${COLORS.border}` }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{b.by} says ৳{b.total.toLocaleString()} was paid to you <span style={{ fontWeight: 500, color: COLORS.textMuted, fontSize: 12 }}>· {b.reqs.length} request{b.reqs.length > 1 ? "s" : ""}{b.at ? ` · ${b.at}` : ""}</span></div>
              <div style={{ margin: "6px 0 10px", textAlign: "left" }}>
                {b.reqs.map(r => (
                  <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, padding: "3px 0" }}>
                    <span style={{ whiteSpace: "pre-line", minWidth: 0 }}>{r.note || r.category || "—"} <span style={{ color: COLORS.textMuted }}>· {r.date}</span></span>
                    <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>৳{Number(r.amount).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <AsyncBtn onClick={() => respondPayment(b.reqs, true)}>✅ Yes, I received ৳{b.total.toLocaleString()}</AsyncBtn>
                <AsyncBtn variant="danger" onClick={() => respondPayment(b.reqs, false)}>❌ No, I did not</AsyncBtn>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Owed Money — approved requests not yet paid out, grouped per person */}
      {isAccountant && owedList.length > 0 && (
        <Card style={{ marginBottom: 20, border: `1px solid ${COLORS.info}44`, background:COLORS.infoBg }}>
          <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700, color: COLORS.info }}>
            💸 Owed Money — Awaiting Payment
          </h3>
          {owedList.map(entry => {
            const awaiting = entry.requests.filter(r => r.pay_confirm === "awaiting");
            const sendable = entry.requests.filter(r => r.pay_confirm !== "awaiting");
            const awaitingTotal = awaiting.reduce((sm, r) => sm + Number(r.amount), 0);
            const multi = sendable.length > 1;
            const firstName = String(entry.user_name || "").split(" ")[0] || "them";
            return (
              <div key={entry.user_id} style={{ padding: "12px 0", borderBottom: `1px solid ${COLORS.border}` }}>
                {/* Header: who, the running total, and a button that sends everything for confirmation */}
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <Avatar initials={(users||[]).find(u=>Number(u.id)===Number(entry.user_id))?.avatar||"?"} size={34} color={COLORS.info} photo={getPhoto(entry.user_id)}/>
                  <div style={{ flex: 1, minWidth:160 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{entry.user_name} — <span style={{ color:COLORS.info }}>৳{entry.total.toLocaleString()}</span></div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted }}>
                      {entry.requests.length} approved request{entry.requests.length>1?"s":""} not yet paid
                      {awaiting.length > 0 && ` · ৳${awaitingTotal.toLocaleString()} awaiting ${firstName}'s confirmation`}
                    </div>
                  </div>
                  {sendable.length > 0
                    ? <AsyncBtn onClick={() => markPaid(entry.user_id)} style={{ padding: "6px 14px", fontSize: 12 }}>{multi ? "✓ Mark All as Paid" : "✓ Mark as Paid"}</AsyncBtn>
                    : <Badge label={`⏳ Waiting for ${firstName} to confirm`} color={COLORS.warning} />}
                </div>
                {/* Breakdown — each approved request on its own line */}
                <div style={{ marginTop: 10, textAlign: "left" }}>
                  {[...entry.requests].sort((x, y) => String(x.date || "").localeCompare(String(y.date || ""))).map(r => (
                    <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderTop: `1px dashed ${COLORS.border}`, fontSize: 12, flexWrap: "wrap" }}>
                      <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                        <div style={{ fontWeight: 600, whiteSpace: "pre-line" }}>{r.note || r.category || "—"}</div>
                        <div style={{ color: COLORS.textMuted, marginTop: 1 }}>{[r.category, r.date, r.approved_by ? `approved by ${r.approved_by}` : ""].filter(Boolean).join(" · ")}</div>
                        {r.pay_confirm === "declined" && (
                          <div style={{ color: COLORS.danger, marginTop: 2, fontWeight: 600 }}>❌ {firstName} said they did NOT receive this{r.pay_responded_at ? ` (${r.pay_responded_at})` : ""} — please check, then send again</div>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                        <span style={{ fontWeight: 700, color: COLORS.info, whiteSpace: "nowrap" }}>৳{Number(r.amount).toLocaleString()}</span>
                        {r.pay_confirm === "awaiting"
                          ? <>
                              <Badge label="⏳ Awaiting" color={COLORS.warning} />
                              <AsyncBtn variant="ghost" onClick={() => withdrawPayment(r)} style={{ padding: "4px 8px", fontSize: 11 }}>↩ Withdraw</AsyncBtn>
                            </>
                          : multi && <AsyncBtn onClick={() => markPaid(entry.user_id, r)} style={{ padding: "4px 10px", fontSize: 11 }}>✓ Paid</AsyncBtn>}
                      </div>
                    </div>
                  ))}
                  {entry.requests.length > 1 && (
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0 0", borderTop: `1px solid ${COLORS.border}`, fontSize: 12, fontWeight: 700 }}>
                      <span>Total ({entry.requests.length} requests)</span>
                      <span style={{ color: COLORS.info }}>৳{entry.total.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Non-CEO: my request history — browsed month by month, same selector as the ledger below */}
      {user.role !== "ceo" && (
        <Card style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap:"wrap" }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>My Expense Requests (Debit) — {monthLabel}</h3>
            {myRequests.filter(r => r.status === "pending" || r.status === "forwarded").length > 0 && (
              <span style={{ fontSize: 11, fontWeight: 700, color: COLORS.warning, background: COLORS.warning + "20", border: `1px solid ${COLORS.warning}44`, borderRadius: 20, padding: "2px 9px" }}>
                ⏳ {myRequests.filter(r => r.status === "pending" || r.status === "forwarded").length} pending
              </span>
            )}
            {myOwedTotal > 0 && (
              <span style={{ fontSize: 11, fontWeight: 700, color: COLORS.info, background: COLORS.info + "20", border: `1px solid ${COLORS.info}44`, borderRadius: 20, padding: "2px 9px" }}>
                💸 Owed: ৳{myOwedTotal.toLocaleString()}
              </span>
            )}
          </div>
          {monthRequests.length === 0
            ? <div style={{ color: COLORS.textMuted, textAlign: "center", padding: "24px" }}>No requests in {monthLabel}.</div>
            : [...monthRequests].reverse().map(r => {
              // A request stays "pending" in the requester's own view all the way through
              // approval: Accountant-pending → (optionally) forwarded to CEO → approved/rejected.
              // Nothing here is final, and My Balance is untouched, until status is "approved" or "rejected".
              const statusInfo = r.status === "approved"
                ? (r.paid
                    ? { label: "💸 Paid", color: COLORS.success }
                    : r.pay_confirm === "awaiting"
                      ? { label: "⏳ Payment sent — please confirm", color: COLORS.warning }
                      : r.pay_confirm === "declined"
                        ? { label: "❌ You said not received — pending", color: COLORS.danger }
                        : { label: "💰 Approved — Payment Pending", color: COLORS.info })
                : {
                    rejected: { label: "❌ Rejected", color: COLORS.danger },
                    forwarded: { label: "⏳ Pending (with CEO)", color: COLORS.warning },
                  }[r.status] || { label: "⏳ Pending", color: COLORS.warning };
              return (
                <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: `1px solid ${COLORS.border}` }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>৳{Number(r.amount).toLocaleString()}</div>
                    <div style={{ fontWeight: 500, fontSize: 13, whiteSpace: "pre-line", marginTop: 2 }}>{r.note}</div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>{r.category} · {r.date}</div>
                    {r.status === "forwarded" && <div style={{ fontSize:11, color:COLORS.info }}>📨 Forwarded to CEO by {r.forwarded_by} — awaiting their approval</div>}
                  </div>
                  <Badge label={statusInfo.label} color={statusInfo.color} />
                </div>
              );
            })}
        </Card>
      )}

      {/* Ledger table */}
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>
          {showMonthlyView ? `Transactions — ${monthLabel}` : (isAccountantOrCEO ? "All Transactions" : "My Transactions")}
        </h3>
        <div className="overflow-table" style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: COLORS.bg }}>
                {[...(isAccountantOrCEO ? ["Person"] : []), "Date", "Category", "Note", "Credit", "Debit", "Balance"].map(h => (
                  <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {showMonthlyView && (
                <tr style={{ borderBottom: `1px solid ${COLORS.border}`, background: COLORS.bg }}>
                  <td colSpan={isAccountantOrCEO ? 6 : 5} style={{ padding: "8px 12px", fontStyle: "italic", color: COLORS.textMuted }}>Opening balance (carried from before {monthLabel})</td>
                  <td style={{ padding: "8px 12px", fontWeight: 700, color: openingBalance >= 0 ? COLORS.primary : COLORS.danger }}>৳{openingBalance.toLocaleString()}</td>
                </tr>
              )}
              {(showMonthlyView ? monthExpenses : myExpenses).map((e, i) => {
                const list = showMonthlyView ? monthExpenses : myExpenses;
                const startBal = showMonthlyView ? openingBalance : 0;
                const bal = list.slice(0, i + 1).reduce((s, x) => x.type === "credit" ? s + Number(x.amount) : s - Number(x.amount), startBal);
                const person = (users||[]).find(u => Number(u.id) === Number(e.user_id));
                return (
                  <tr key={e.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                    {isAccountantOrCEO && (
                      <td style={{ padding: "10px 12px" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                          <Avatar initials={person?.avatar||"?"} size={26} color={roleColor(person?.role)} photo={getPhoto(e.user_id)}/>
                          <span style={{ fontSize:12 }}>{person?.name||"—"}</span>
                        </div>
                      </td>
                    )}
                    <td style={{ padding: "10px 12px", color: COLORS.textMuted, whiteSpace:"nowrap" }}>{e.date}</td>
                    <td style={{ padding: "10px 12px" }}><Badge label={e.category||"General"} color={COLORS.info}/></td>
                    <td style={{ padding: "10px 12px", color: COLORS.text, maxWidth:200, wordBreak:"break-word", whiteSpace:"pre-line" }}>{e.note}</td>
                    <td style={{ padding: "10px 12px", color: COLORS.success, fontWeight: 600 }}>{e.type==="credit" ? `৳${Number(e.amount).toLocaleString()}` : "—"}</td>
                    <td style={{ padding: "10px 12px", color: COLORS.danger, fontWeight: 600 }}>{e.type==="debit" ? `৳${Number(e.amount).toLocaleString()}` : "—"}</td>
                    <td style={{ padding: "10px 12px", fontWeight: 700, color: bal>=0?COLORS.primary:COLORS.danger }}>৳{bal.toLocaleString()}</td>
                  </tr>
                );
              })}
              {(showMonthlyView ? monthExpenses : myExpenses).length === 0 && (
                <tr><td colSpan={8} style={{ padding:"32px", textAlign:"center", color:COLORS.textMuted }}>{showMonthlyView ? `No transactions in ${monthLabel}` : "No transactions yet"}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Credit Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Credit Entry" width={440}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: COLORS.primaryBg, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: COLORS.primary, fontWeight: 500 }}>
            💡 This adds a credit (income/received amount) to the ledger.
          </div>
          <Input label="Amount (৳)" type="number" value={form.amount} onChange={f("amount")} placeholder="0" />
          <Input label="Date" type="date" value={form.date} onChange={f("date")} />
          <Input label="Category" value={form.category} onChange={f("category")} placeholder="e.g. Revenue, Received" />
          <Input label="Note / Description" value={form.note} onChange={f("note")} placeholder="Description" />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn onClick={() => setShowAdd(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={addCredit} disabled={saving}>{saving ? "Saving…" : "Add Credit"}</Btn>
          </div>
        </div>
      </Modal>

      {/* Add Balance Modal */}
      <Modal open={showAddBalance} onClose={() => setShowAddBalance(false)} title="➕ Add Balance" width={420}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: COLORS.successBg, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: COLORS.success, fontWeight: 500 }}>
            💡 Adds a credit balance directly to your ledger (e.g. received cash, reimbursement, deposit).
          </div>
          <Input label="Amount (৳)" type="number" value={balanceForm.amount} onChange={bf("amount")} placeholder="0" />
          <Input label="Date" type="date" value={balanceForm.date} onChange={bf("date")} />
          <Input label="Note / Description" value={balanceForm.note} onChange={bf("note")} placeholder="e.g. Received from client, Petty cash top-up" />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn onClick={() => setShowAddBalance(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={addBalance} disabled={saving} style={{ background: COLORS.success }}>{saving ? "Saving…" : "Add Balance"}</Btn>
          </div>
        </div>
      </Modal>

      {/* Request Debit Modal */}
      <Modal open={showReq} onClose={() => setShowReq(false)} title="Request Expense (Debit)" width={460}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: COLORS.warningBg, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: COLORS.warning, fontWeight: 500 }}>
            ⚠️ {reqNote}
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>Total Amount (৳)</label>
            <div style={{ marginTop: 6, border: `1.5px solid ${COLORS.primary}`, borderRadius: 8, padding: "11px 12px", fontSize: 20, fontWeight: 700, color: COLORS.primary, background: COLORS.card }}>
              ৳{reqTotal.toLocaleString()}
            </div>
            <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>Auto-calculated from the breakdown below</div>
          </div>
          <Input label="Category" value={reqForm.category} onChange={rf("category")} placeholder="e.g. Travel, Supplies" />
          <Input label="Date" type="date" value={reqForm.date} onChange={rf("date")} />
          <div>
            <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.textMuted, flex: 1 }}>Reason / Note</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.textMuted, width: 100 }}>Amount (৳)</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(reqForm.noteLines || [{ text:"", amount:"" }]).map((line, idx) => (
                <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: COLORS.textMuted, minWidth: 20 }}>{idx + 1}.</span>
                  <input
                    value={line.text}
                    onChange={e => updateNoteLine(idx, e.target.value)}
                    placeholder={"Explain the expense..."}
                    style={{ flex: 1, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, background: COLORS.card, color: COLORS.text, fontFamily: "'Inter','DM Sans',sans-serif", boxSizing: "border-box" }}
                  />
                  <input
                    type="number"
                    value={line.amount}
                    onChange={e => updateLineAmount(idx, e.target.value)}
                    placeholder="0"
                    style={{ width: 100, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, background: COLORS.card, color: COLORS.text, fontFamily: "'Inter','DM Sans',sans-serif", boxSizing: "border-box", flexShrink: 0 }}
                  />
                  {idx > 0 && (
                    <button onClick={() => removeNoteLine(idx)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, color: COLORS.danger, flexShrink: 0 }}>✕</button>
                  )}
                </div>
              ))}
            </div>
            <button onClick={addNoteLine} style={{ marginTop: 8, background: "none", border: `1px dashed ${COLORS.border}`, borderRadius: 8, padding: "7px 14px", fontSize: 12, color: COLORS.warning, cursor: "pointer", fontFamily: "'Inter','DM Sans',sans-serif", width: "100%" }}>+ Add Line</button>
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn onClick={() => setShowReq(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={submitRequest} disabled={saving || !reqTotal} variant="warning">{saving ? "Submitting…" : "Submit Request"}</Btn>
          </div>
        </div>
      </Modal>
      </>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// LUNCH — daily opt-in tracker. Any user marks whether they're eating
// lunch that day; Accountant sets that day's per-person rate (it varies
// day to day); Accountant/Manager/CEO see the daily and monthly totals.
// Storage: lunch_marks (one row per user per day they opted in),
// lunch_rates (one row per day, id = the date string, e.g. "2026-09-03").
// Deliberately NOT written into the "expenses" table — kept as its own
// separate ledger, never touching the main Office Expenses balance.
// ════════════════════════════════════════════════════════════════
// Makes lunch_marks for one date match `selectedIds` exactly: one row per
// selected person, nothing for anyone else. A plain "who's new / who's gone"
// comparison can't see DUPLICATE rows for someone who stays selected, so this
// walks the actual rows and deletes any extra copy as well. Returns an error
// result if the database rejects something, otherwise null.
async function applyLunchSelection(date, selectedIds, allMarks) {
  const selected = new Set(selectedIds.map(Number));
  const seen = new Set();
  const toDelete = [];
  for (const m of (allMarks||[]).filter(m => m.date === date)) {
    const uid = Number(m.user_id);
    if (!selected.has(uid) || seen.has(uid)) toDelete.push(m); // not selected, or an extra copy
    else seen.add(uid);
  }
  const toAdd = [...selected].filter(id => !seen.has(id));
  for (const m of toDelete) {
    const res = await db.delete("lunch_marks", m.id);
    if (res && res.error) return res;
  }
  for (const id of toAdd) {
    const res = await db.insert("lunch_marks", { id: Math.floor(Math.random()*2000000000), user_id: id, date });
    if (res && res.error) return res;
  }
  return null;
}

function LunchSection({ user, users, lunchMarks, lunchRates, lunchGuests, reload, addNotif }) {
  const isAccountant = user.role === ROLES.ACCOUNTANT;
  const isMgmt = isManagerOrCEO(user.role) || isAccountant;
  const todayStr = today();

  // One person can only have one lunch per day (guests are a separate table).
  // If a duplicate row ever exists, show it once so counts and amounts stay
  // right; the raw list is still used by the edit tools so they can clean it up.
  const uniqueMarks = (() => {
    const seen = new Set();
    return (lunchMarks||[]).filter(m => {
      const k = `${Number(m.user_id)}|${m.date}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  })();

  const myMark = uniqueMarks.find(m => Number(m.user_id)===Number(user.id) && m.date===todayStr);
  const [marking, setMarking] = useState(false);
  const markingRef = useRef(false);

  async function toggleMyLunch() {
    if (markingRef.current) return; // a second tap while the first is still saving
    markingRef.current = true;
    setMarking(true);
    // Look at the database itself rather than the on-screen list, which can be
    // a moment out of date (that gap is how a double tap could add two rows).
    const existing = await db.get("lunch_marks", `user_id=eq.${user.id}&date=eq.${todayStr}`);
    let res = null;
    if (existing.length > 0) {
      for (const m of existing) { res = await db.delete("lunch_marks", m.id); if (res && res.error) break; }
    } else {
      res = await db.insert("lunch_marks", { id: Math.floor(Math.random()*2000000000), user_id: user.id, date: todayStr });
    }
    markingRef.current = false;
    setMarking(false);
    if (res && res.error) {
      alert(`⚠️ Could not update — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "lunch_marks" table doesn't exist yet on the backend.`);
      return;
    }
    await reload();
  }

  // ── Guest lunch orders — anyone can order lunch for a guest (visitor,
  // client, etc.), same "today only" scope as self-marking. Stored separately
  // from lunch_marks since a guest isn't tied to a real user_id.
  const todaysGuestOrders = (lunchGuests||[]).filter(g => g.date === todayStr);
  const todaysGuestCount = todaysGuestOrders.reduce((s,g)=>s+(Number(g.guest_count)||0), 0);
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [guestQty, setGuestQty] = useState("1");
  const [guestNote, setGuestNote] = useState("");
  const [savingGuest, setSavingGuest] = useState(false);

  async function addGuestLunch() {
    const qty = Number(guestQty);
    if (!guestQty.trim() || isNaN(qty) || qty < 1) { alert("Enter a valid number of guests (1 or more)."); return; }
    setSavingGuest(true);
    const res = await db.insert("lunch_guests", {
      id: Math.floor(Math.random()*2000000000), date: todayStr,
      ordered_by: user.id, guest_count: qty, note: guestNote || null
    });
    setSavingGuest(false);
    if (res && res.error) {
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "lunch_guests" table doesn't exist yet on the backend.`);
      return;
    }
    setGuestQty("1"); setGuestNote(""); setShowAddGuest(false);
    await reload();
  }
  async function removeGuestOrder(id) {
    const res = await db.delete("lunch_guests", id);
    if (res && res.error) { alert(`⚠️ Could not remove — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await reload();
  }

  // ── Management summary (Accountant/Manager/CEO only) ──
  const [summaryDate, setSummaryDate] = useState(todayStr);
  const [rateInput, setRateInput] = useState("");
  const [savingRate, setSavingRate] = useState(false);
  const rateRow = (lunchRates||[]).find(r => r.id === summaryDate);
  useEffect(() => { setRateInput(rateRow ? String(rateRow.rate) : ""); }, [summaryDate, lunchRates]);

  const dayMarks = uniqueMarks.filter(m => m.date === summaryDate);
  const dayGuestOrders = (lunchGuests||[]).filter(g => g.date === summaryDate);
  const dayGuestCount = dayGuestOrders.reduce((s,g)=>s+(Number(g.guest_count)||0), 0);
  const dayCount = dayMarks.length + dayGuestCount;
  const dayRate = rateRow ? Number(rateRow.rate) : 0;
  const dayAmount = dayCount * dayRate;

  async function saveRate() {
    const val = Number(rateInput);
    if (!rateInput.trim() || isNaN(val) || val < 0) { alert("Enter a valid rate."); return; }
    setSavingRate(true);
    const res = rateRow
      ? await db.update("lunch_rates", summaryDate, { rate: val, updated_by: user.id })
      : await db.insert("lunch_rates", { id: summaryDate, rate: val, updated_by: user.id });
    setSavingRate(false);
    if (res && res.error) {
      alert(`⚠️ Could not save the rate — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "lunch_rates" table doesn't exist yet on the backend.`);
      return;
    }
    await reload();
  }

  // ── Pending lunch-edit approval queue — same companies-table pending-row
  // trick used for attendance check-in/out approvals, kept in its own
  // entity_type so it doesn't collide with that queue.
  const [pendingEdits, setPendingEdits] = useState([]);
  async function loadPendingEdits() {
    const rows = (await db.get("companies", "entity_type=eq.lunch_edit_approval")) || [];
    const parsed = rows.map(r => {
      let data = {};
      try { data = JSON.parse(r.note || "{}"); } catch { data = {}; }
      return { rowId: r.id, ...data };
    }).filter(r => r.status === "pending");
    setPendingEdits(parsed);
  }
  useEffect(() => { loadPendingEdits(); }, []);
  const isApprover = isManagerOrCEO(user.role); // Manager/CEO/admin approve; Accountant only requests

  // ── Accountant-only: correct which employees are marked for any date,
  // including back-dated ones. Regular users can only mark themselves in for
  // today, so this is how a missed/forgotten mark gets fixed after the fact.
  // A correction to TODAY applies immediately; a correction to any earlier
  // date is a request that needs Manager approval before it takes effect.
  const [showEditAttendees, setShowEditAttendees] = useState(false);
  const [attendeeSelection, setAttendeeSelection] = useState({}); // { [userId]: boolean }
  const [savingAttendees, setSavingAttendees] = useState(false);
  const isBackdated = summaryDate < todayStr;
  const myPendingEditForDate = pendingEdits.find(r => r.date === summaryDate);

  function openEditAttendees() {
    const selected = {};
    (myPendingEditForDate ? myPendingEditForDate.proposed_user_ids : dayMarks.map(m=>m.user_id)).forEach(id => { selected[id] = true; });
    setAttendeeSelection(selected);
    setShowEditAttendees(true);
  }

  async function saveAttendees() {
    setSavingAttendees(true);
    const selectedIds = Object.entries(attendeeSelection).filter(([,v]) => v).map(([id]) => Number(id));

    if (isBackdated) {
      // Send for Manager approval instead of applying directly.
      const payload = {
        entity_type: "lunch_edit_approval",
        company_name: `Lunch edit — ${summaryDate}`,
        note: JSON.stringify({
          date: summaryDate, proposed_user_ids: selectedIds,
          previous_user_ids: dayMarks.map(m=>Number(m.user_id)),
          requested_by: user.id, requested_by_name: user.name, status: "pending"
        }),
        created_by: user.id, created_at: new Date().toISOString()
      };
      const res = myPendingEditForDate
        ? await db.update("companies", myPendingEditForDate.rowId, { note: payload.note })
        : await db.insert("companies", { id: Math.floor(Math.random()*2000000000), ...payload });
      setSavingAttendees(false);
      if (res && res.error) { alert(`⚠️ Could not submit — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
      const managers = (users||[]).filter(u => isManagerOrCEO(u.role));
      if (addNotif) await Promise.all(managers.map(m => addNotif(m.id, `🍱 ${user.name} requested a lunch edit for ${summaryDate} — needs your approval.`)));
      alert("Sent for Manager approval. It'll apply once approved.");
      setShowEditAttendees(false);
      await loadPendingEdits();
      return;
    }

    // Today (or a future date) — apply immediately, no approval needed.
    const err = await applyLunchSelection(summaryDate, selectedIds, lunchMarks);
    setSavingAttendees(false);
    if (err) { alert(`⚠️ Could not save — the database rejected it:\n\n${err.message || "Unknown error"}`); return; }
    setShowEditAttendees(false);
    await reload();
  }

  async function approveLunchEdit(r) {
    // Read the date's rows fresh from the database, so approval acts on what is
    // really stored (including any duplicate rows) and not a stale on-screen copy.
    const freshMarks = await db.get("lunch_marks", `date=eq.${r.date}`);
    const err = await applyLunchSelection(r.date, r.proposed_user_ids || [], freshMarks);
    if (err) { alert(`⚠️ Could not apply the change — the database rejected it:\n\n${err.message || "Unknown error"}\n\nThe request is still pending.`); return; }
    await db.delete("companies", r.rowId);
    if (addNotif) await addNotif(r.requested_by, `✅ Your lunch edit for ${r.date} was approved by ${user.name}.`);
    await loadPendingEdits(); await reload();
  }
  async function rejectLunchEdit(r) {
    await db.delete("companies", r.rowId);
    if (addNotif) await addNotif(r.requested_by, `❌ Your lunch edit for ${r.date} was rejected by ${user.name}.`);
    await loadPendingEdits();
  }

  const [summaryMonth, setSummaryMonth] = useState(summaryDate.slice(0,7));
  const [ymon, mmon] = summaryMonth.split("-").map(Number);
  const daysInMonth = new Date(ymon, mmon, 0).getDate();
  const monthRows = Array.from({length:daysInMonth}, (_,i) => {
    const d = daysInMonth - i; // newest day first
    const dateStr = `${ymon}-${String(mmon).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const marks = uniqueMarks.filter(m=>m.date===dateStr);
    const guestOrders = (lunchGuests||[]).filter(g=>g.date===dateStr);
    const guestCount = guestOrders.reduce((s,g)=>s+(Number(g.guest_count)||0), 0);
    const rr = (lunchRates||[]).find(r=>r.id===dateStr);
    const rate = rr ? Number(rr.rate) : 0;
    const count = marks.length + guestCount;
    return { dateStr, marks, guestOrders, guestCount, count, rate, amount: count*rate };
  }).filter(r => r.count>0 || r.rate>0);
  const monthTotalCount = monthRows.reduce((s,r)=>s+r.count,0);
  const monthTotalAmount = monthRows.reduce((s,r)=>s+r.amount,0);
  const monthGuestCount = monthRows.reduce((s,r)=>s+r.guestCount,0);
  const monthGuestAmount = monthRows.reduce((s,r)=>s+(r.guestCount*r.rate),0);

  // Per-employee totals for the selected month — how many lunches each
  // person had, and what that cost at each day's own rate.
  const personMonthly = users.map(u => {
    const marks = monthRows.flatMap(r => r.marks.filter(m => Number(m.user_id)===Number(u.id)).map(m => ({ ...m, rate:r.rate })));
    return { u, count: marks.length, amount: marks.reduce((s,m)=>s+(m.rate||0),0) };
  }).filter(p => p.count > 0).sort((a,b) => b.count - a.count);

  return (
    <div>
      <style>{`
        .lunch-confirm-btn {
          position: relative; display:inline-flex; align-items:center; gap:9px;
          padding:11px 22px; border-radius:999px; border:none; cursor:pointer;
          font-family:'DM Sans','Inter',sans-serif; font-size:13.5px; font-weight:700;
          color:#fff; background:linear-gradient(135deg,#f59e0b,#ea580c);
          box-shadow:0 4px 14px rgba(245,158,11,0.35);
          transition:transform .15s ease, box-shadow .15s ease, background .2s ease;
          white-space:nowrap;
        }
        .lunch-confirm-btn:hover:not(:disabled) { transform:translateY(-1px) scale(1.02); box-shadow:0 6px 20px rgba(245,158,11,0.45); }
        .lunch-confirm-btn:active:not(:disabled) { transform:translateY(0) scale(0.98); }
        .lunch-confirm-btn:disabled { opacity:.7; cursor:default; }
        .lunch-confirm-btn[data-confirmed="true"] {
          background:linear-gradient(135deg,#22c55e,#15803d);
          box-shadow:0 4px 14px rgba(34,197,94,0.35);
          animation:lunchConfirmPop .4s ease;
        }
        .lunch-confirm-btn[data-confirmed="true"]:hover:not(:disabled) { box-shadow:0 6px 20px rgba(34,197,94,0.45); }
        .lunch-confirm-icon { font-size:17px; display:inline-flex; transition:transform .3s ease; }
        .lunch-confirm-btn[data-confirmed="true"] .lunch-confirm-icon { animation:lunchIconBounce .5s ease; }
        @keyframes lunchConfirmPop { 0%{transform:scale(.88);} 55%{transform:scale(1.06);} 100%{transform:scale(1);} }
        @keyframes lunchIconBounce { 0%{transform:scale(0) rotate(-20deg);} 60%{transform:scale(1.3) rotate(10deg);} 100%{transform:scale(1) rotate(0);} }
      `}</style>
      <Card style={{ padding:"16px 18px", marginBottom:18 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:12 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:700 }}>🍱 Today's Lunch — {todayStr}</div>
            <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:2 }}>
              {myMark ? "🎉 Lunch confirmed for today" : "You haven't confirmed lunch for today yet"}
            </div>
          </div>
          <button className="lunch-confirm-btn" data-confirmed={myMark ? "true" : "false"} onClick={toggleMyLunch} disabled={marking}>
            <span className="lunch-confirm-icon">{myMark ? "✅" : "🍽️"}</span>
            <span>{marking ? "Updating…" : myMark ? "Lunch Confirmed for Today" : "Confirm Lunch"}</span>
          </button>
        </div>

        <div style={{ borderTop:`1px solid ${COLORS.border}`, marginTop:14, paddingTop:14 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
            <div style={{ fontSize:12.5, color:COLORS.textMuted }}>
              👥 Guest lunches today: <b style={{ color:COLORS.text }}>{todaysGuestCount}</b>
            </div>
            <button onClick={()=>setShowAddGuest(true)}
              style={{ background:"none", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"6px 14px", fontSize:12.5, fontWeight:700, color:COLORS.primary, cursor:"pointer" }}>
              + Order Lunch for Guest
            </button>
          </div>
          {todaysGuestOrders.length > 0 && (
            <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:10 }}>
              {todaysGuestOrders.map(g => {
                const orderer = users.find(x=>Number(x.id)===Number(g.ordered_by));
                return (
                  <div key={g.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, fontSize:12, background:COLORS.bg, borderRadius:8, padding:"6px 10px" }}>
                    <span>
                      <b>{g.guest_count}</b> guest{g.guest_count>1?"s":""} — ordered by {orderer?nickName(orderer.name):`User ${g.ordered_by}`}
                      {g.note && <span style={{ color:COLORS.textMuted }}> ({g.note})</span>}
                    </span>
                    {(Number(g.ordered_by)===Number(user.id) || isMgmt) && (
                      <button onClick={()=>removeGuestOrder(g.id)} style={{ background:"none", border:"none", cursor:"pointer", color:COLORS.danger, fontSize:12, fontWeight:700 }}>Remove</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <Modal open={showAddGuest} onClose={()=>setShowAddGuest(false)} title="Order Lunch for Guest" subtitle="Adds extra lunch(es) for today, on top of employee marks" width={400}>
        <Input label="Number of Guests *" type="number" min={1} value={guestQty} onChange={e=>setGuestQty(e.target.value)} />
        <div style={{ marginTop:12 }}>
          <Input label="Note (optional)" value={guestNote} onChange={e=>setGuestNote(e.target.value)} placeholder="e.g. Client visit, Vendor meeting" />
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setShowAddGuest(false)}>Cancel</Btn>
          <Btn onClick={addGuestLunch} disabled={savingGuest}>{savingGuest?"Saving...":"Add"}</Btn>
        </div>
      </Modal>

      <Card style={{ padding:"16px 18px", marginBottom:18 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
              <div style={{ fontSize:14, fontWeight:700 }}>Lunch Summary</div>
              <input type="date" value={summaryDate} onChange={e=>setSummaryDate(e.target.value)}
                style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}/>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:12, marginBottom:14 }}>
              <div style={{ background:COLORS.bg, borderRadius:10, padding:"12px 14px" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:6 }}>
                  <div>
                    <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Total Lunches</div>
                    <div style={{ fontSize:22, fontWeight:800, marginTop:4 }}>{dayCount}</div>
                  </div>
                  {isAccountant && (
                    <button onClick={openEditAttendees} title="Edit who's marked for this date"
                      style={{ background:"none", border:`1px solid ${myPendingEditForDate?COLORS.warning:COLORS.border}`, borderRadius:6, padding:"3px 8px", fontSize:10.5, fontWeight:700, color: myPendingEditForDate?COLORS.warning:COLORS.primary, cursor:"pointer", whiteSpace:"nowrap" }}>
                      {myPendingEditForDate ? "⏳ Pending" : "✏️ Edit"}
                    </button>
                  )}
                </div>
              </div>
              <div style={{ background:COLORS.bg, borderRadius:10, padding:"12px 14px" }}>
                <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Rate (৳/person)</div>
                {isAccountant ? (
                  <div style={{ display:"flex", gap:6, marginTop:4, alignItems:"center" }}>
                    <input type="number" value={rateInput} onChange={e=>setRateInput(e.target.value)} placeholder="e.g. 70"
                      style={{ width:70, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 8px", fontSize:14, background:COLORS.card, color:COLORS.text }}/>
                    <button onClick={saveRate} disabled={savingRate}
                      style={{ background:COLORS.primary, border:"none", borderRadius:6, padding:"5px 10px", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                      {savingRate?"...":"Save"}
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize:22, fontWeight:800, marginTop:4 }}>৳{dayRate}</div>
                )}
              </div>
              <div style={{ background:COLORS.bg, borderRadius:10, padding:"12px 14px" }}>
                <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Total Amount (Day)</div>
                <div style={{ fontSize:22, fontWeight:800, marginTop:4, color:COLORS.primary }}>৳{dayAmount.toLocaleString()}</div>
              </div>
            </div>
            {dayCount>0 && (
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {dayMarks.map(m => {
                  const u = users.find(x=>Number(x.id)===Number(m.user_id));
                  return (
                    <span key={m.id} style={{ fontSize:11, background:`${COLORS.primary}18`, color:COLORS.primary, padding:"3px 9px", borderRadius:20, fontWeight:600 }}>
                      {u ? nickName(u.name) : `User ${m.user_id}`}
                    </span>
                  );
                })}
                {dayGuestOrders.map(g => {
                  const orderer = users.find(x=>Number(x.id)===Number(g.ordered_by));
                  return (
                    <span key={`g${g.id}`} style={{ fontSize:11, background:`${COLORS.warning}18`, color:COLORS.warning, padding:"3px 9px", borderRadius:20, fontWeight:600 }}>
                      👥 {g.guest_count} Guest{g.guest_count>1?"s":""} ({orderer?nickName(orderer.name):`User ${g.ordered_by}`})
                    </span>
                  );
                })}
              </div>
            )}
          </Card>

          <Modal open={showEditAttendees} onClose={()=>setShowEditAttendees(false)}
            title={`Edit Lunch Attendees — ${summaryDate}`}
            subtitle={isBackdated ? "This is a past date — your change will need Manager approval before it applies" : "Accountant only — corrects who's marked in for today"}
            width={420}>
            {isBackdated && (
              <div style={{ background:COLORS.warningBg, border:`1px solid ${COLORS.warning}`, borderRadius:8, padding:"8px 12px", fontSize:12, color:COLORS.text, marginBottom:14 }}>
                ⏳ Editing a past date sends a request to the Manager for approval — nothing changes until they approve it.
              </div>
            )}
            <div style={{ display:"flex", flexDirection:"column", gap:2, maxHeight:360, overflowY:"auto" }}>
              {users.map(u => (
                <label key={u.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 6px", cursor:"pointer", borderRadius:8 }}>
                  <input type="checkbox" checked={!!attendeeSelection[u.id]}
                    onChange={e=>setAttendeeSelection(p=>({ ...p, [u.id]: e.target.checked }))}
                    style={{ width:16, height:16, accentColor:COLORS.primary, cursor:"pointer" }}/>
                  <span style={{ fontSize:13.5 }}>{nickName(u.name)}</span>
                </label>
              ))}
            </div>
            <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
              <Btn variant="ghost" onClick={()=>setShowEditAttendees(false)}>Cancel</Btn>
              <Btn onClick={saveAttendees} disabled={savingAttendees}>
                {savingAttendees ? "Saving..." : isBackdated ? "Submit for Approval" : "Save"}
              </Btn>
            </div>
          </Modal>

          {isApprover && pendingEdits.length > 0 && (
            <Card style={{ padding:"16px 18px", marginBottom:18, border:`1px solid ${COLORS.warning}` }}>
              <div style={{ fontSize:14, fontWeight:700, color:COLORS.warning, marginBottom:12 }}>⏳ Lunch Edits Needing Approval ({pendingEdits.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {pendingEdits.map(r => (
                  <div key={r.rowId} style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap", padding:"10px 12px", background:COLORS.bg, borderRadius:10 }}>
                    <div style={{ flex:1, minWidth:200 }}>
                      <div style={{ fontWeight:700, fontSize:13.5 }}>{r.date} <span style={{ fontWeight:400, color:COLORS.textMuted }}>— requested by {r.requested_by_name}</span></div>
                      <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6 }}>
                        {(r.proposed_user_ids||[]).map(id => {
                          const u = users.find(x=>Number(x.id)===Number(id));
                          return <span key={id} style={{ fontSize:10.5, background:`${COLORS.primary}18`, color:COLORS.primary, padding:"2px 8px", borderRadius:20, fontWeight:600 }}>{u?nickName(u.name):`User ${id}`}</span>;
                        })}
                        {(r.proposed_user_ids||[]).length===0 && <span style={{ fontSize:11.5, color:COLORS.textMuted }}>No one marked in</span>}
                      </div>
                    </div>
                    <div style={{ display:"flex", gap:8 }}>
                      <button onClick={()=>approveLunchEdit(r)} style={{ background:COLORS.success, border:"none", borderRadius:6, padding:"6px 12px", fontSize:12, fontWeight:700, color:"#fff", cursor:"pointer" }}>Approve</button>
                      <button onClick={()=>rejectLunchEdit(r)} style={{ background:"none", border:`1px solid ${COLORS.danger}`, borderRadius:6, padding:"6px 12px", fontSize:12, fontWeight:700, color:COLORS.danger, cursor:"pointer" }}>Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card style={{ padding:0, marginBottom:18 }}>
            <div style={{ padding:"14px 18px", display:"flex", justifyContent:"space-between", alignItems:"center", borderBottom:`1px solid ${COLORS.border}`, flexWrap:"wrap", gap:10 }}>
              <div>
                <div style={{ fontSize:14, fontWeight:700 }}>Monthly Lunch Summary</div>
                {monthGuestCount > 0 && (
                  <div style={{ fontSize:11.5, color:COLORS.textMuted, marginTop:2 }}>
                    Includes {monthGuestCount} guest lunch{monthGuestCount>1?"es":""} (৳{monthGuestAmount.toLocaleString()})
                  </div>
                )}
              </div>
              <input type="month" value={summaryMonth} onChange={e=>setSummaryMonth(e.target.value)}
                style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}/>
            </div>
            <div style={{ overflowX:"auto" }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                <thead><tr style={{ background:COLORS.bg }}>
                  {["Date","Count","Rate","Amount"].map(h=>(
                    <th key={h} style={{ padding:"9px 14px", textAlign: h==="Date"?"left":"center", fontSize:11, fontWeight:700, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}` }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {monthRows.map(r => (
                    <tr key={r.dateStr} style={{ borderBottom:`1px solid ${COLORS.border}` }}>
                      <td style={{ padding:"9px 14px" }}>
                        <div style={{ display:"flex", alignItems:"center", flexWrap:"wrap", gap:8 }}>
                          <span style={{ flexShrink:0 }}>{r.dateStr}</span>
                          {r.marks.map(m => {
                            const u = users.find(x=>Number(x.id)===Number(m.user_id));
                            return (
                              <span key={m.id} style={{ fontSize:10.5, background:`${COLORS.primary}18`, color:COLORS.primary, padding:"2px 8px", borderRadius:20, fontWeight:600 }}>
                                {u ? nickName(u.name) : `User ${m.user_id}`}
                              </span>
                            );
                          })}
                          {r.guestOrders.map(g => {
                            const orderer = users.find(x=>Number(x.id)===Number(g.ordered_by));
                            return (
                              <span key={`g${g.id}`} style={{ fontSize:10.5, background:`${COLORS.warning}18`, color:COLORS.warning, padding:"2px 8px", borderRadius:20, fontWeight:600 }}>
                                👥 {g.guest_count} Guest{g.guest_count>1?"s":""} ({orderer?nickName(orderer.name):`User ${g.ordered_by}`})
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td style={{ padding:"9px 14px", textAlign:"center", verticalAlign:"top" }}>{r.count}</td>
                      <td style={{ padding:"9px 14px", textAlign:"center", verticalAlign:"top" }}>৳{r.rate}</td>
                      <td style={{ padding:"9px 14px", textAlign:"center", fontWeight:700, verticalAlign:"top" }}>৳{r.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {monthRows.length===0 && <tr><td colSpan={4} style={{ padding:20, textAlign:"center", color:COLORS.textMuted }}>No lunch activity this month</td></tr>}
                </tbody>
                {monthRows.length>0 && (
                  <tfoot><tr style={{ background:COLORS.bg, fontWeight:800 }}>
                    <td style={{ padding:"10px 14px" }}>Total</td>
                    <td style={{ padding:"10px 14px", textAlign:"center" }}>{monthTotalCount}</td>
                    <td/>
                    <td style={{ padding:"10px 14px", textAlign:"center", color:COLORS.primary }}>৳{monthTotalAmount.toLocaleString()}</td>
                  </tr></tfoot>
                )}
              </table>
            </div>
          </Card>

          <Card style={{ padding:0 }}>
            <div style={{ padding:"14px 18px", borderBottom:`1px solid ${COLORS.border}` }}>
              <div style={{ fontSize:14, fontWeight:700 }}>Monthly Totals by Employee</div>
              <div style={{ fontSize:11.5, color:COLORS.textMuted, marginTop:2 }}>How many lunches each person had in {summaryMonth}, and what it cost at each day's own rate</div>
            </div>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
              <thead><tr style={{ background:COLORS.bg }}>
                {["Employee","Lunches","Amount"].map(h=>(
                  <th key={h} style={{ padding:"9px 14px", textAlign: h==="Employee"?"left":"center", fontSize:11, fontWeight:700, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}` }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {personMonthly.map(p => (
                  <tr key={p.u.id} style={{ borderBottom:`1px solid ${COLORS.border}` }}>
                    <td style={{ padding:"9px 14px", fontWeight:500 }}>{nickName(p.u.name)}</td>
                    <td style={{ padding:"9px 14px", textAlign:"center" }}>{p.count}</td>
                    <td style={{ padding:"9px 14px", textAlign:"center", fontWeight:700 }}>৳{p.amount.toLocaleString()}</td>
                  </tr>
                ))}
                {personMonthly.length===0 && <tr><td colSpan={3} style={{ padding:20, textAlign:"center", color:COLORS.textMuted }}>No lunch activity this month</td></tr>}
              </tbody>
            </table>
          </Card>
    </div>
  );
}

function PaySalaryBtn({ userId, userName, amount, month, reload }) {
  const [payments, setPayments] = useState([]);
  const [paying, setPaying] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    db.get("payroll_payments", `user_id=eq.${userId}&month=eq.${month}`)
      .then(d => setPayments(Array.isArray(d) ? d : []));
  }, [userId, month]);

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const remaining = amount - totalPaid;
  const isPaidFull = remaining <= 0;

  async function markPaid(payAmount) {
    setPaying(true);
    await db.insert("payroll_payments", {
      id: typeof crypto !== "undefined" && crypto.randomUUID
        ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
        : Math.floor(Math.random() * 2147483647),
      user_id: userId, month, amount: payAmount,
      note: `Salary paid — ${userName}`, paid_at: new Date().toLocaleString()
    });
    const updated = await db.get("payroll_payments", `user_id=eq.${userId}&month=eq.${month}`);
    setPayments(Array.isArray(updated) ? updated : []);
    setPaying(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {isPaidFull
          ? <Badge label="✓ Fully Paid" color={COLORS.success} />
          : totalPaid > 0
          ? <Badge label={`Partial: ৳${totalPaid.toLocaleString()} paid`} color={COLORS.warning} />
          : null
        }
        {!isPaidFull && (
          <>
            <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, alignItems:"center" }}>
              <button onClick={() => markPaid(remaining)} disabled={paying}
                style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:paying?"not-allowed":"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:700, background:paying?COLORS.border:"#c8f135", color:paying?"#7a7a8a":"#111111", whiteSpace:"nowrap" }}>
                {paying ? "…" : `✓ Pay Full ৳${remaining.toLocaleString()}`}
              </button>
              {totalPaid === 0 && (<><span style={{ color:COLORS.border, fontSize:14, userSelect:"none" }}>|</span>
                <button onClick={() => { const half = Math.round(amount / 2); markPaid(half); }} disabled={paying}
                  style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:paying?"not-allowed":"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:400, background:"transparent", color:"#7a7a8a", whiteSpace:"nowrap" }}>
                  Pay Half
                </button></>
              )}
            </div>
          </>
        )}
        {payments.length > 0 && (
          <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}` }}>
            <button onClick={() => setShowHistory(h => !h)}
              style={{ padding:"5px 12px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:showHistory?700:400, background:showHistory?"#c8f135":"transparent", color:showHistory?"#111111":"#7a7a8a" }}>
              {showHistory ? "Hide History" : "📋 History"}
            </button>
          </div>
        )}
      </div>
      {showHistory && payments.length > 0 && (
        <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 12, minWidth: 240 }}>
          {payments.map(p => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: `1px solid ${COLORS.border}` }}>
              <span style={{ color: COLORS.textMuted }}>{p.paid_at}</span>
              <span style={{ fontWeight: 700, color: COLORS.success }}>৳{Number(p.amount).toLocaleString()}</span>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontWeight: 700 }}>
            <span>Total Paid</span>
            <span style={{ color: COLORS.primary }}>৳{totalPaid.toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}


function PayrollTab({ user, users, payroll, reload, leaves, attendance, officeConfig = {}, salaryGenStatus, setSalaryGenStatus, bgStatus = [], manualOverrides, setManualOverrides, advanceRequests = [], addNotif }) {
  const isManager = isManagerOrCEO(user.role);
  const isCEOUser = user.role === ROLES.CEO;
  const payAdmin = isCEOUser || user.role === "admin";   // can edit Payroll without asking, and approves others

  // Payroll edit access (managers must ask the CEO; a grant lasts 24h then auto-expires).
  const [payAccess, setPayAccess] = useState({ rowId: null, grants: {}, requests: [] });
  const loadAccess = async () => { try { setPayAccess(await loadPayrollAccess()); } catch (e) {} };
  useEffect(() => { loadAccess(); }, []);
  const nowMs = Date.now();
  const myGrantExp = Number(payAccess.grants[String(user.id)] || 0);
  const canEditPay = payAdmin || myGrantExp > nowMs;
  const myReqPending = payAccess.requests.some(r => String(r.userId) === String(user.id));
  const fmtWhen = (ms) => new Date(ms).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  async function requestPayEdit() {
    if (myReqPending) { window.alert("Your request to edit Payroll is already waiting for the CEO's approval."); return; }
    window.alert("Editing Payroll needs the CEO's permission.\n\nYour request has been sent to the CEO. Once the CEO approves, you can edit Payroll for 24 hours.");
    const requests = [...payAccess.requests.filter(r => String(r.userId) !== String(user.id)), { userId: Number(user.id), name: user.name, at: new Date().toISOString() }];
    try {
      await savePayrollAccess(payAccess.rowId, payAccess.grants, requests);
      const ceos = (users || []).filter(u => isCEO(u.role));
      await Promise.all(ceos.map(c => addNotif && addNotif(c.id, `${user.name} is requesting permission to edit Payroll.`)));
    } catch (e) {}
    loadAccess();
  }
  async function grantPayEdit(req) {
    const grants = { ...payAccess.grants, [String(req.userId)]: Date.now() + PAYROLL_ACCESS_MS };
    const requests = payAccess.requests.filter(r => String(r.userId) !== String(req.userId));
    try { await savePayrollAccess(payAccess.rowId, grants, requests); if (addNotif) await addNotif(req.userId, "The CEO approved your request. You can edit Payroll for the next 24 hours."); } catch (e) {}
    loadAccess();
  }
  async function denyPayEdit(req) {
    const requests = payAccess.requests.filter(r => String(r.userId) !== String(req.userId));
    try { await savePayrollAccess(payAccess.rowId, payAccess.grants, requests); if (addNotif) await addNotif(req.userId, "The CEO declined your request to edit Payroll."); } catch (e) {}
    loadAccess();
  }
  async function revokePayEdit(uid) {
    const grants = { ...payAccess.grants }; delete grants[String(uid)];
    try { await savePayrollAccess(payAccess.rowId, grants, payAccess.requests); } catch (e) {}
    loadAccess();
  }
  const activeGrants = Object.entries(payAccess.grants).filter(([, exp]) => Number(exp) > nowMs);

  // ── Advance Salary Request ──────────────────────────────────────────────
  // Employees request an advance; it always routes to the CEO only. CEO sets
  // (via the employee's chosen installment count) how many months the amount
  // is spread over. Once approved, the monthly installment is auto-deducted
  // from that employee's payroll starting the month right after approval.
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({ amount: "", installments: "1", reason: "" });
  const [advanceSaving, setAdvanceSaving] = useState(false);
  const af = k => e => setAdvanceForm(p => ({ ...p, [k]: e.target.value }));

  const myAdvanceRequests = (advanceRequests||[]).filter(r=>Number(r.user_id)===Number(user.id))
    .sort((a,b)=>Number(b.id)-Number(a.id));
  const pendingAdvanceForCEO = isCEOUser
    ? (advanceRequests||[]).filter(r=>r.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id))
    : [];

  // "YYYY-MM" difference in whole months (b - a)
  function monthsBetween(a, b) {
    const [ay, am] = String(a).split("-").map(Number);
    const [by, bm] = String(b).split("-").map(Number);
    if (!ay || !am || !by || !bm) return -1;
    return (by-ay)*12 + (bm-am);
  }
  // Next month string after a given "YYYY-MM" month
  function nextMonthOf(month) {
    const [y,m] = String(month).split("-").map(Number);
    const d = new Date(y, m, 1); // rolls into the next month
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  }

  // Advance-salary deduction due for a given user in a given month, based on
  // their approved advance requests. The final installment absorbs any
  // rounding remainder so the total deducted always equals the approved amount.
  function getAdvanceDeduction(userId, month) {
    const reqs = (advanceRequests||[]).filter(r=>r.status==="approved" && Number(r.user_id)===Number(userId) && r.start_month);
    let total = 0;
    reqs.forEach(r=>{
      const installments = Math.max(1, parseInt(r.installments)||1);
      const idx = monthsBetween(r.start_month, month);
      if (idx < 0 || idx >= installments) return;
      const per = Math.round(Number(r.amount) / installments);
      if (idx === installments - 1) total += Number(r.amount) - per*(installments-1);
      else total += per;
    });
    return total;
  }

  async function submitAdvanceRequest() {
    const amt = parseFloat(advanceForm.amount);
    const inst = Math.max(1, parseInt(advanceForm.installments) || 1);
    if (!amt || amt <= 0 || !advanceForm.reason.trim()) return;
    setAdvanceSaving(true);
    const result = await db.insert("advance_requests", {
      id: Date.now(), user_id: user.id, user_name: user.name,
      amount: amt, installments: inst, reason: advanceForm.reason.trim(),
      status: "pending", date: today()
    });
    if (result && result.error) {
      alert(`Could not send request: ${result.message || "unknown error"}\n\nMost likely the "advance_requests" table doesn't exist in the database yet — ask your admin to create it.`);
      setAdvanceSaving(false);
      return;
    }
    const ceo = (users||[]).find(u=>u.role==="ceo");
    if (ceo && addNotif) await addNotif(ceo.id, `💵 New Advance Salary request from ${user.name}: ৳${amt.toLocaleString()} over ${inst} month(s) — ${advanceForm.reason.trim()}`);
    setAdvanceForm({ amount:"", installments:"1", reason:"" });
    setShowAdvanceModal(false);
    await reload(); setAdvanceSaving(false);
  }

  async function approveAdvanceRequest(r) {
    const latest = await db.get("advance_requests", `id=eq.${r.id}`);
    const current = Array.isArray(latest) ? latest[0] : null;
    if (!current || current.status === "approved") { alert("This request has already been approved."); await reload(); return; }
    const startMonth = nextMonthOf(selectedMonth);
    const result = await db.update("advance_requests", r.id, { status:"approved", approved_by:user.name, approved_at:today(), start_month:startMonth });
    if (result && result.error) { alert(`Could not approve: ${result.message || "unknown error"}`); await reload(); return; }
    if (addNotif) await addNotif(r.user_id, `✅ Your Advance Salary request of ৳${Number(r.amount).toLocaleString()} was approved by ${user.name}. It will be deducted over ${r.installments} month(s), starting ${startMonth}.`);
    await reload();
  }

  async function rejectAdvanceRequest(r) {
    const result = await db.update("advance_requests", r.id, { status:"rejected", rejected_by:user.name });
    if (result && result.error) { alert(`Could not reject: ${result.message || "unknown error"}`); await reload(); return; }
    if (addNotif) await addNotif(r.user_id, `❌ Your Advance Salary request of ৳${Number(r.amount).toLocaleString()} was rejected by ${user.name}.`);
    await reload();
  }

  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ salary: 0, bonus: 0 });
  // Payroll cards default to compact (just the payable amount) — tap a card to expand
  // the full breakdown (base/bonus, deductions, overtime, etc). Remembered per user
  // for this browser session so re-generating salary or switching months doesn't
  // collapse a card you just opened.
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  function toggleExpand(uid) {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid); else next.add(uid);
      return next;
    });
  }
  // These now come from persisted officeConfig (saved via Settings > Payroll & Overtime Rules)
  const graceTime = officeConfig?.graceTime ?? 15;
  const latesPerDeduction = officeConfig?.latesPerDeduction ?? 3;
  const [showHowTo, setShowHowTo] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  });
  const [selectedUserId, setSelectedUserId] = useState("all");

  // Salary generation info — from companies table (entity_type=salary_status), via salaryGenStatus state
  function getSalaryGenInfo(month) {
    return salaryGenStatus?.[month] || null;
  }
  const isGenerated = (month) => !!salaryGenStatus?.[month];

  // Stable numeric ID for a month string e.g. "2026-06" → deterministic int
  function monthId(month) {
    return parseInt(month.replace("-","")) + 9000000;
  }

  async function generateAll() {
    const generatedAt = new Date().toLocaleString();
    const byName = user.name;
    const note = `${byName}|||${generatedAt}`;
    const today2 = today();

    // 1. Optimistic UI update
    setSalaryGenStatus(prev => ({ ...prev, [selectedMonth]: { generatedAt, byName } }));

    // 2. Check if record exists in companies table
    const existing = (await db.get("companies", `entity_type=eq.salary_status&company_name=eq.${selectedMonth}`)) || [];
    if (existing.length > 0) {
      await fetch(`${API_BASE}?table=companies&id=eq.${existing[0].id}&apikey=${API_KEY}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note, updated_at: today2 })
      });
    } else {
      await fetch(`${API_BASE}?table=companies&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: Math.floor(Math.random() * 2000000000),
          entity_type: "salary_status",
          company_name: selectedMonth, // e.g. "2026-06"
          note,
          created_by: user.id,
          created_at: today2,
          updated_at: today2
        })
      });
    }

    // 3. Confirm from DB
    const confirmed = await db.get("companies", `entity_type=eq.salary_status`);
    const genMap = {};
    (confirmed || []).forEach(c => {
      const month = c.company_name;
      const parts = String(c.note||"").split("|||");
      genMap[month] = { byName: parts[0]||"", generatedAt: parts[1]||"" };
    });
    if (Object.keys(genMap).length > 0) setSalaryGenStatus(prev => ({ ...prev, ...genMap }));
  }

  const LATE_GRACE = graceTime;
  const WORK_DAYS = 22;
  const allShifts = resolveShifts(officeConfig);

  function getStats(userId, userShift) {
    const [yrS, moS] = selectedMonth.split("-").map(Number);
    const dimS = new Date(yrS, moS, 0).getDate();
    if (!attendance || !Array.isArray(attendance) || !attendance.length)
      return { presentDays:0, absentDays:0, lateDays:0, halfDayDeductions:0, workingDaysInMonth:WORK_DAYS, daysInMonth:dimS, totalOtMins:0 };
    const uObj = (users||[]).find(u=>Number(u.id)===Number(userId));
    const shiftKey = uObj?.shift || userShift || "morning";
    const shiftStart = uObj?.shift_start || allShifts[shiftKey]?.start || "08:00";
    const shiftEnd = uObj?.shift_end || allShifts[shiftKey]?.end || "16:00";
    const [sH, sM] = shiftStart.split(":").map(Number);
    const OT_GRACE = officeConfig?.overtimeGraceMinutes ?? 60;
    const recs = attendance.filter(a => Number(a.user_id)===Number(userId) && a.date?.startsWith(selectedMonth));
    const [yr, mo] = selectedMonth.split("-").map(Number);
    const dim = new Date(yr, mo, 0).getDate();
    let present=0, absent=0, late=0, wDays=0, totalOtMins=0;
    for (let d=1; d<=dim; d++) {
      const dt = new Date(yr, mo-1, d);
      const ds = `${yr}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      if (isWeekendOrHoliday(ds, officeConfig, uObj)) continue;
      wDays++;
      if (dt > new Date()) continue;
      const rec = recs.find(a=>a.date===ds);
      if (!rec || !rec.check_in) {
        const onLeave = (leaves||[]).find(l=>Number(l.user_id)===Number(userId)&&l.status==="approved"&&ds>=l.from_date&&ds<=l.to_date);
        if (!onLeave) absent++;
      } else {
        present++;
        let isLateToday = false;
        try { const mins = parseTimeMins(rec.check_in); if(mins!==null&&(mins-(sH*60+sM))>LATE_GRACE) { late++; isLateToday = true; } } catch{}
        // Late-in days don't earn overtime, even if they checked out late.
        if (rec.check_out && !isLateToday) totalOtMins += calcOvertimeMinutes(rec.check_out, shiftEnd, OT_GRACE);
      }
    }
    // NOTE: lateDays resets to 0 every month automatically — `recs`/`late` are always
    // scoped to `selectedMonth` only, so unused lates never roll over to the next month.
    // Every `latesPerDeduction` lates (e.g. 3) now counts as HALF a day's deduction (not a full day).
    return { presentDays:present, absentDays:absent, lateDays:late, halfDayDeductions:Math.floor(late/latesPerDeduction)*0.5, workingDaysInMonth:wDays, daysInMonth:dim, totalOtMins };
  }

  function calcPayroll(p, userId, shift) {
    if (!p) return { presentDays:0,absentDays:0,lateDays:0,halfDayDeductions:0,workingDaysInMonth:0,daysInMonth:0,perDay:0,absentDeduction:0,lateDeduction:0,unpaidLeaves:0,unpaidDeduction:0,advanceDeduction:0,totalDeduction:0,overtimePay:0,overtimeQualifies:false,net:0,totalOtMins:0 };
    const sBase = getStats(userId, shift);
    const ov = manualOverrides[userId] || {};
    const s = {
      ...sBase,
      absentDays: ov.absent !== undefined ? Number(ov.absent) : sBase.absentDays,
      lateDays: ov.late !== undefined ? Number(ov.late) : sBase.lateDays,
      totalOtMins: ov.otMins !== undefined ? Number(ov.otMins) : sBase.totalOtMins,
    };
    // Deduction rule: per-day rate = salary ÷ total days in the month (working + off days),
    // then multiplied by total absent-equivalent days. Every `latesPerDeduction` lates
    // (e.g. 3) counts as HALF an absent day (0.5). Leftover lates (e.g. 2 out of 3) are dropped —
    // they do NOT carry into next month, since lateDays is always recomputed fresh per month.
    s.halfDayDeductions = Math.floor(s.lateDays / latesPerDeduction) * 0.5; // 0.5-day equivalent for lates
    const perDay = (p.salary||0) / (s.daysInMonth || 30);
    const absDed = s.absentDays*perDay;
    const lateDed = s.halfDayDeductions*perDay;
    const unpaid = (leaves||[]).filter(l=>Number(l.user_id)===Number(userId)&&l.status==="approved"&&l.leave_type==="unpaid"&&l.from_date?.startsWith(selectedMonth)).length;
    const unpaidDed = unpaid*perDay;
    // Advance Salary installment due this month (0 if no approved advance covers this month)
    const advanceDeduction = getAdvanceDeduction(userId, selectedMonth);
    const total = absDed+lateDed+unpaidDed+advanceDeduction;
    // Overtime pay: only counted when Overtime is switched ON in Settings, AND the
    // employee's total OT for the month reaches the configured minimum (default 20 hrs).
    // When OFF, or under the minimum, overtime pay is 0 and does not add to salary.
    const otHours = s.totalOtMins / 60;
    const overtimeEnabled = officeConfig?.overtimeEnabled ?? true;
    const otMinHours = officeConfig?.overtimeMinHours ?? 20;
    const overtimeQualifies = overtimeEnabled && otHours >= otMinHours;
    const configRate = officeConfig?.overtimeRatePerHour ?? 0;
    const hourlyBase = (p.salary||0) / (WORK_DAYS * 8); // 8-hour workday assumption
    const otRate = configRate > 0 ? configRate : hourlyBase * 1.5;
    const overtimePay = overtimeQualifies ? Math.round(otHours * otRate) : 0;
    const net = Math.max(0, (p.salary||0)+(p.bonus||0)+overtimePay-total);
    return { ...s, perDay, absentDeduction:absDed, lateDeduction:lateDed, unpaidLeaves:unpaid, unpaidDeduction:unpaidDed, advanceDeduction, totalDeduction:total, overtimePay, overtimeQualifies, net };
  }

  const safePayroll = Array.isArray(payroll) ? payroll : [];
  const displayPayroll = isManager
    ? (selectedUserId==="all" ? safePayroll : safePayroll.filter(p=>String(p.user_id)===selectedUserId))
    : safePayroll.filter(p=>Number(p.user_id)===Number(user.id));

  const monthOptions = [];
  for (let i=0;i<12;i++) {
    const d=new Date(); d.setMonth(d.getMonth()-i);
    const val=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    monthOptions.push({ value:val, label:d.toLocaleString("default",{month:"long",year:"numeric"}) });
  }

  async function saveEdit() {
    await db.update("payroll", editId, { salary:parseFloat(form.salary), bonus:parseFloat(form.bonus) }, "user_id");
    await reload(); setEditId(null);
  }

  // ── Print/Download payslip ─────────────────────────────────────────────────
  function printSlip(targetPayroll) {
    const monthLabel = monthOptions.find(o=>o.value===selectedMonth)?.label || selectedMonth;
    const rows = targetPayroll.map(p => {
      const u = users.find(u=>Number(u.id)===Number(p.user_id));
      if (!u) return "";
      const c = calcPayroll(p, p.user_id, u.shift);
      return `
        <div class="slip" style="border:2px solid #166534;border-radius:12px;padding:24px;margin-bottom:24px;page-break-inside:avoid;font-family:Arial,sans-serif;max-width:600px;margin-left:auto;margin-right:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #166534;padding-bottom:12px;margin-bottom:16px;">
            <div>
              <div style="font-size:20px;font-weight:700;color:#166534;">Premier Power Solutions</div>
              <div style="font-size:13px;color:#64748b;">Office Management System</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:14px;font-weight:700;">PAY SLIP</div>
              <div style="font-size:13px;color:#64748b;">${monthLabel}</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
            <div><b>Employee:</b> ${u.name}</div>
            <div><b>Designation:</b> ${displayTitle(u)}</div>
            <div><b>Username:</b> ${u.username}</div>
            <div><b>Shift:</b> ${allShifts[u.shift]?.label||"Morning Shift"}</div>
            <div><b>Working Days:</b> ${c.workingDaysInMonth}</div>
            <div><b>Present Days:</b> ${c.presentDays}</div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr style="background:#f0fdf4;"><td style="padding:8px;font-weight:700;border:1px solid #e2e8f0;">EARNINGS</td><td style="padding:8px;text-align:right;border:1px solid #e2e8f0;font-weight:700;">AMOUNT</td></tr>
            <tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Base Salary</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;">৳${p.salary?.toLocaleString()}</td></tr>
            <tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Bonus</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;">৳${(p.bonus||0).toLocaleString()}</td></tr>
            <tr style="background:#fef2f2;"><td style="padding:8px;font-weight:700;border:1px solid #e2e8f0;">DEDUCTIONS</td><td style="padding:8px;text-align:right;border:1px solid #e2e8f0;font-weight:700;">AMOUNT</td></tr>
            <tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Absent (${c.absentDays} days)</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;color:#dc2626;">-৳${Math.round(c.absentDeduction).toLocaleString()}</td></tr>
            <tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Late (${c.lateDays} times → ${c.halfDayDeductions} day(s) deducted)</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;color:#dc2626;">-৳${Math.round(c.lateDeduction).toLocaleString()}</td></tr>
            <tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Unpaid Leave (${c.unpaidLeaves} days)</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;color:#dc2626;">-৳${Math.round(c.unpaidDeduction).toLocaleString()}</td></tr>
            ${c.advanceDeduction>0 ? `<tr><td style="padding:7px 8px;border:1px solid #e2e8f0;">Advance Salary Installment</td><td style="padding:7px 8px;text-align:right;border:1px solid #e2e8f0;color:#dc2626;">-৳${Math.round(c.advanceDeduction).toLocaleString()}</td></tr>` : ""}
            <tr style="background:#f0fdf4;font-weight:700;font-size:15px;"><td style="padding:10px 8px;border:2px solid #166534;">NET PAY</td><td style="padding:10px 8px;text-align:right;border:2px solid #166534;color:#166534;">৳${Math.round(c.net).toLocaleString()}</td></tr>
          </table>
          <div style="margin-top:12px;font-size:11px;color:#64748b;text-align:center;">Generated on ${new Date().toLocaleDateString()} — Premier Power Solutions</div>
          <div style="margin-top:24px;display:flex;justify-content:space-between;align-items:flex-end;padding-top:12px;border-top:1px solid #e2e8f0;">
            <div style="text-align:center;min-width:160px;">
              <div style="border-top:1px solid #334155;padding-top:6px;font-size:11px;color:#64748b;">Authorized Signatory</div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">Premier Power Solutions</div>
            </div>
            <div style="text-align:center;min-width:160px;">
              <div style="border-top:1px solid #334155;padding-top:6px;font-size:11px;color:#64748b;">Signature of Receiver</div>
              <div style="font-size:12px;font-weight:600;color:#0f172a;margin-top:2px;">${u.name}</div>
            </div>
          </div>
        </div>`;
    }).join("");

    const win = window.open("","_blank");
    win.document.write(`<!DOCTYPE html><html><head><title>Pay Slip - ${monthLabel}</title><style>body{margin:20px;background:#f8fafc;}@media print{body{margin:0;}}</style></head><body><div style="text-align:center;margin-bottom:20px;"><button onclick="window.print()" style="background:#166534;color:#fff;border:none;padding:10px 24px;border-radius:8px;font-size:14px;cursor:pointer;margin-right:10px;">🖨️ Print</button><button onclick="window.close()" style="background:#e2e8f0;border:none;padding:10px 24px;border-radius:8px;font-size:14px;cursor:pointer;">Close</button></div>${rows}</body></html>`);
    win.document.close();
  }

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:12 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>Payroll</h1>
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
          {!isCEOUser && (
            <button onClick={()=>setShowAdvanceModal(true)}
              style={{ padding:"8px 18px", borderRadius:8, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:700, background:COLORS.warning, color:"#111111", whiteSpace:"nowrap" }}>
              💵 Request Advance Salary
            </button>
          )}
          {isManager && (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
              <button onClick={() => generateAll()}
                style={{ padding:"8px 18px", borderRadius:8, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:700, background: isGenerated(selectedMonth) ? COLORS.warning : "#c8f135", color:"#111111", whiteSpace:"nowrap" }}>
                {isGenerated(selectedMonth) ? "🔄 Re-Generate Salary" : "🧮 Generate Salary"}
              </button>
              {isGenerated(selectedMonth) && getSalaryGenInfo(selectedMonth)?.generatedAt && (
                <div style={{ fontSize:10, color:COLORS.textMuted, textAlign:"right" }}>
                  Generated by {getSalaryGenInfo(selectedMonth)?.byName} · {getSalaryGenInfo(selectedMonth)?.generatedAt}
                </div>
              )}
            </div>
          )}
          <select value={selectedMonth} onChange={e=>setSelectedMonth(e.target.value)} style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", fontWeight:600, background:COLORS.card, color:COLORS.text }}>
            {monthOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Payroll edit-access: CEO approval panel + manager status */}
      {payAdmin && payAccess.requests.length > 0 && (
        <div style={{ border:`1px solid ${COLORS.warning}`, background:COLORS.warning+"18", borderRadius:12, padding:"12px 16px", marginBottom:14 }}>
          <div style={{ fontWeight:700, color:COLORS.text, marginBottom:8 }}>🔔 Payroll edit requests</div>
          {payAccess.requests.map(req => (
            <div key={req.userId} style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", padding:"6px 0", borderTop:`1px solid ${COLORS.border}` }}>
              <span style={{ flex:1, minWidth:180, fontSize:13, color:COLORS.text }}><b>{req.name}</b> is requesting permission to edit Payroll.</span>
              <button onClick={()=>grantPayEdit(req)} style={{ padding:"6px 14px", borderRadius:8, border:"none", cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:700, background:"#16a34a", color:"#fff" }}>✅ Grant 24h access</button>
              <button onClick={()=>denyPayEdit(req)} style={{ padding:"6px 14px", borderRadius:8, border:`1px solid ${COLORS.border}`, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:600, background:COLORS.card, color:COLORS.danger }}>Deny</button>
            </div>
          ))}
        </div>
      )}
      {payAdmin && activeGrants.length > 0 && (
        <div style={{ border:`1px solid ${COLORS.border}`, background:COLORS.card, borderRadius:12, padding:"10px 16px", marginBottom:14 }}>
          <div style={{ fontWeight:700, color:COLORS.text, marginBottom:6, fontSize:13 }}>🟢 Active edit access</div>
          {activeGrants.map(([uid, exp]) => {
            const nm = (users||[]).find(u=>String(u.id)===String(uid))?.name || `User ${uid}`;
            return (
              <div key={uid} style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", padding:"4px 0", fontSize:12.5, color:COLORS.textMuted }}>
                <span style={{ flex:1, minWidth:160 }}><b style={{ color:COLORS.text }}>{nm}</b> — can edit until {fmtWhen(Number(exp))}</span>
                <button onClick={()=>revokePayEdit(uid)} style={{ padding:"4px 10px", borderRadius:7, border:`1px solid ${COLORS.border}`, cursor:"pointer", fontFamily:"inherit", fontSize:11, background:"transparent", color:COLORS.danger }}>Revoke</button>
              </div>
            );
          })}
        </div>
      )}
      {isManager && !payAdmin && (
        <div style={{ borderRadius:12, padding:"10px 16px", marginBottom:14, fontSize:13, fontWeight:600,
          ...(canEditPay ? { background:"#dcfce7", color:"#15803d" } : myReqPending ? { background:"#fef3c7", color:"#b45309" } : { background:COLORS.card, color:COLORS.textMuted, border:`1px solid ${COLORS.border}` }) }}>
          {canEditPay
            ? `✅ You can edit Payroll until ${fmtWhen(myGrantExp)}. Access closes automatically after that.`
            : myReqPending
              ? "⏳ Your request to edit Payroll is waiting for the CEO's approval."
              : "🔒 Editing Payroll needs the CEO's permission. Click 🔒 Edit on an employee to send a request."}
        </div>
      )}

      {isManager && (
        <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap", alignItems:"center", justifyContent:"space-between" }}>
          {/* Print buttons — left side */}
          <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, alignItems:"center" }}>
            <button onClick={()=>printSlip(selectedUserId==="all" ? safePayroll : safePayroll.filter(p=>String(p.user_id)===selectedUserId))}
              style={{ padding:"7px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:700, background:COLORS.primary, color:"#111111", whiteSpace:"nowrap" }}>
              🖨️ {selectedUserId==="all" ? "Print All Pay Slips" : "Print Pay Slip"}
            </button>
            {selectedUserId !== "all" && (<><span style={{ color:COLORS.border, fontSize:14, userSelect:"none" }}>|</span>
              <button onClick={()=>printSlip(safePayroll)}
                style={{ padding:"7px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:400, background:"transparent", color:"#7a7a8a", whiteSpace:"nowrap" }}>
                🖨️ Print All
              </button></>
            )}
          </div>
          {/* Employee selector — right side */}
          <select value={selectedUserId} onChange={e=>setSelectedUserId(e.target.value)}
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 14px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", minWidth:200, background:COLORS.card, color:COLORS.text }}>
            <option value="all">👥 All Employees</option>
            {users.map(u=><option key={u.id} value={String(u.id)}>{u.name} ({u.role})</option>)}
          </select>
        </div>
      )}

      {/* No payroll warning */}
      {displayPayroll.length === 0 && (
        <Card style={{ marginBottom:16, background:COLORS.dangerBg, border:`1px solid ${COLORS.danger}44` }}>
          <div style={{ fontSize:13, color:COLORS.danger, fontWeight:600 }}>⚠️ No payroll data found.</div>
          <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:6 }}>
            Run this SQL in your database: <code style={{ background:COLORS.card, padding:"2px 6px", borderRadius:4 }}>INSERT IGNORE INTO payroll (user_id,salary,bonus) SELECT id,35000,0 FROM users;</code>
          </div>
        </Card>
      )}

      {/* Advance Salary requests awaiting the CEO's approval — CEO only, per policy these never route through Manager/Admin/Accountant */}
      {isCEOUser && pendingAdvanceForCEO.length > 0 && (
        <Card style={{ marginBottom:16, border:`1px solid ${COLORS.warning}44`, background:COLORS.warningBg }}>
          <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700, color:COLORS.warning }}>
            💵 Advance Salary Requests Awaiting Your Approval ({pendingAdvanceForCEO.length})
          </h3>
          {pendingAdvanceForCEO.map(r=>{
            const per = Math.round(Number(r.amount) / Math.max(1, parseInt(r.installments)||1));
            return (
              <div key={r.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 0", borderBottom:`1px solid ${COLORS.border}`, flexWrap:"wrap" }}>
                <Avatar initials={(users||[]).find(u=>Number(u.id)===Number(r.user_id))?.avatar||"?"} size={34} color={COLORS.info} photo={getPhoto(r.user_id)}/>
                <div style={{ flex:1, minWidth:200 }}>
                  <div style={{ fontWeight:600, fontSize:14 }}>{r.user_name} — <span style={{ color:COLORS.danger }}>৳{Number(r.amount).toLocaleString()}</span></div>
                  <div style={{ fontSize:12, color:COLORS.textMuted }}>Over {r.installments} month(s) · ~৳{per.toLocaleString()}/month · Requested {r.date}</div>
                  <div style={{ fontSize:12, color:COLORS.text, marginTop:2 }}>{r.reason}</div>
                </div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  <AsyncBtn onClick={()=>approveAdvanceRequest(r)} style={{ padding:"6px 14px", fontSize:12 }}>✓ Approve</AsyncBtn>
                  <AsyncBtn onClick={()=>rejectAdvanceRequest(r)} variant="danger" style={{ padding:"6px 14px", fontSize:12 }}>✗ Reject</AsyncBtn>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Employee's own Advance Salary request history */}
      {!isCEOUser && myAdvanceRequests.length > 0 && (
        <Card style={{ marginBottom:16 }}>
          <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700 }}>💵 My Advance Salary Requests</h3>
          {myAdvanceRequests.map(r=>{
            const per = Math.round(Number(r.amount) / Math.max(1, parseInt(r.installments)||1));
            const statusColor = r.status==="approved" ? COLORS.success : r.status==="rejected" ? COLORS.danger : COLORS.warning;
            const statusLabel = r.status==="approved" ? "✅ Approved" : r.status==="rejected" ? "❌ Rejected" : "⏳ Pending CEO Approval";
            return (
              <div key={r.id} style={{ padding:"10px 0", borderBottom:`1px solid ${COLORS.border}` }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8 }}>
                  <div>
                    <div style={{ fontWeight:600, fontSize:14 }}>৳{Number(r.amount).toLocaleString()} — {r.installments} month(s) (~৳{per.toLocaleString()}/mo)</div>
                    <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:2 }}>{r.reason} · Requested {r.date}</div>
                    {r.status==="approved" && r.start_month && <div style={{ fontSize:12, color:COLORS.success, marginTop:2 }}>Deduction starts {r.start_month}</div>}
                  </div>
                  <Badge label={statusLabel} color={statusColor}/>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Banner shown to all users when salary is generated for selected month */}
      {isGenerated(selectedMonth) && !isManager && (
        <div style={{ marginBottom:16, padding:"12px 18px", borderRadius:12, background:COLORS.primaryBg, border:`1px solid ${COLORS.primary}44`, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
          <div>
            <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary }}>✅ Salary Generated for {monthOptions.find(m=>m.value===selectedMonth)?.label || selectedMonth}</div>
            {getSalaryGenInfo(selectedMonth)?.generatedAt && (
              <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>
                By {getSalaryGenInfo(selectedMonth)?.byName} · {getSalaryGenInfo(selectedMonth)?.generatedAt}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payroll cards */}
      {displayPayroll.map(p => {
        if (!p) return null;
        const u = (users||[]).find(u=>Number(u.id)===Number(p.user_id)); if (!u) return null;
        const c = calcPayroll(p, p.user_id, u.shift);
        const isEditing = editId === p.user_id;
        const isExpanded = expandedIds.has(p.user_id);
        return (
          <Card key={p.user_id} className="payroll-card" style={{ marginBottom:14 }}>
            <div onClick={()=>toggleExpand(p.user_id)} style={{ cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, flexWrap:"wrap" }}>
              <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                <Avatar initials={u.avatar} size={44} color={roleColor(u.role)} photo={getPhoto(u.id)}/>
                <div>
                  <div style={{ fontSize:16, fontWeight:700, display:"flex", alignItems:"center", gap:8 }}>
                    {u.name}
                    <span style={{ fontSize:12, color:COLORS.textMuted, transform:isExpanded?"rotate(180deg)":"none", transition:"transform 0.15s", display:"inline-block" }}>▼</span>
                  </div>
                  <div style={{ display:"flex", gap:8, marginTop:4, flexWrap:"wrap" }}>
                    <Badge label={displayTitle(u)} color={roleColor(u.role)}/>
                    <Badge label={allShifts[u.shift]?.label||"Morning"} color={allShifts[u.shift]?.color||COLORS.primary}/>
                  </div>
                </div>
              </div>
              <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8, minWidth:0 }} onClick={e=>e.stopPropagation()}>
                {isManager && (
                  <div style={{ flexShrink:0 }}>
                    {isEditing
                      ? <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, alignItems:"center" }}>
                          <button onClick={saveEdit} style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:700, background:COLORS.primary, color:"#111111", whiteSpace:"nowrap" }}>Save</button>
                          <span style={{ color:COLORS.border, fontSize:14, userSelect:"none" }}>|</span>
                          <button onClick={()=>setEditId(null)} style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:400, background:"transparent", color:"#7a7a8a", whiteSpace:"nowrap" }}>Cancel</button>
                        </div>
                      : <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, alignItems:"center" }}>
                          <button onClick={()=>{ if(!canEditPay){ requestPayEdit(); return; } setEditId(p.user_id);setForm({salary:p.salary,bonus:p.bonus});setExpandedIds(prev=>new Set(prev).add(p.user_id)); }} title={canEditPay ? "Edit salary & bonus" : "Editing Payroll needs the CEO's permission"} style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:400, background:"transparent", color:"#7a7a8a", whiteSpace:"nowrap" }}>{canEditPay ? "✏️ Edit" : "🔒 Edit"}</button>
                          <span style={{ color:COLORS.border, fontSize:14, userSelect:"none" }}>|</span>
                          <button onClick={()=>printSlip([p])} style={{ padding:"5px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:12, fontWeight:700, background:COLORS.primary, color:"#111111", whiteSpace:"nowrap" }}>🖨️ Slip</button>
                        </div>
                    }
                  </div>
                )}
                <div style={{ textAlign:"right", minWidth:0 }}>
                  <div style={{ fontSize:12, color:COLORS.textMuted, whiteSpace:"nowrap" }}>Net Pay</div>
                  {isGenerated(selectedMonth) ? (
                    <div style={{ fontSize:"clamp(18px, 6vw, 28px)", fontWeight:700, color:COLORS.primary, whiteSpace:"nowrap" }}>৳{Math.round(c.net).toLocaleString()}</div>
                  ) : (
                    <div style={{ fontSize:18, fontWeight:700, color:COLORS.border, marginTop:4, whiteSpace:"nowrap" }}>—</div>
                  )}
                </div>
              </div>
            </div>

            {isEditing && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginTop:14, padding:12, background:COLORS.card, borderRadius:10 }}>
                <div>
                  <label style={{ fontSize:12, fontWeight:500, color:COLORS.textMuted }}>Base Salary (৳)</label>
                  <input type="number" value={form.salary} onChange={e=>setForm(f=>({...f,salary:e.target.value}))} style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"8px 10px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                </div>
                <div>
                  <label style={{ fontSize:12, fontWeight:500, color:COLORS.textMuted }}>Bonus (৳)</label>
                  <input type="number" value={form.bonus} onChange={e=>setForm(f=>({...f,bonus:e.target.value}))} style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"8px 10px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                </div>
              </div>
            )}

            {isExpanded && (
            <>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginTop:14 }}>
              {[
                { label:"Base Salary", value:`৳${(p.salary||0).toLocaleString()}`, color:COLORS.text },
                { label:"Bonus", value:`৳${(p.bonus||0).toLocaleString()}`, color:COLORS.success },
                { label:"Working Days", value:`${c.workingDaysInMonth}d`, color:COLORS.info },
                { label:"Present Days", value:`${c.presentDays}d`, color:COLORS.success },
              ].map(s=>(
                <div key={s.label} style={{ background:COLORS.bg, borderRadius:8, padding:"10px 12px" }}>
                  <div style={{ fontSize:11, color:COLORS.textMuted }}>{s.label}</div>
                  <div style={{ fontSize:15, fontWeight:700, color:s.color, marginTop:3 }}>{s.value}</div>
                </div>
              ))}
            </div>

            {isGenerated(selectedMonth) ? (
              <>
                <div style={{ marginTop:12, background:COLORS.dangerBg, borderRadius:10, padding:"12px 16px" }}>
                  <div style={{ fontSize:13, fontWeight:700, color:COLORS.danger, marginBottom:10 }}>📉 Deductions</div>
                  <div style={{ display:"grid", gridTemplateColumns:`repeat(${c.advanceDeduction>0?5:4},1fr)`, gap:10 }} className="two-col">
                    <div><div style={{ fontSize:11, color:COLORS.textMuted }}>Absent</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.danger }}>{c.absentDays}d</div><div style={{ fontSize:11, color:COLORS.textMuted }}>-৳{Math.round(c.absentDeduction).toLocaleString()}</div></div>
                    <div><div style={{ fontSize:11, color:COLORS.textMuted }}>Late</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.warning }}>{c.lateDays}×</div><div style={{ fontSize:11, color:COLORS.textMuted }}>{c.halfDayDeductions>0?`-৳${Math.round(c.lateDeduction).toLocaleString()}`:"None yet"}</div></div>
                    <div><div style={{ fontSize:11, color:COLORS.textMuted }}>Unpaid Leave</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.warning }}>{c.unpaidLeaves}d</div><div style={{ fontSize:11, color:COLORS.textMuted }}>-৳{Math.round(c.unpaidDeduction).toLocaleString()}</div></div>
                    {c.advanceDeduction>0 && (
                      <div><div style={{ fontSize:11, color:COLORS.textMuted }}>Advance Salary</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.warning }}>💵</div><div style={{ fontSize:11, color:COLORS.textMuted }}>-৳{Math.round(c.advanceDeduction).toLocaleString()}</div></div>
                    )}
                    <div style={{ background:COLORS.dangerBg, borderRadius:8, padding:"8px 10px" }}><div style={{ fontSize:11, color:COLORS.textMuted }}>Total Deduction</div><div style={{ fontSize:17, fontWeight:700, color:COLORS.danger }}>-৳{Math.round(c.totalDeduction).toLocaleString()}</div></div>
                  </div>
                  {c.lateDays>0 && c.lateDays%latesPerDeduction!==0 && (
                    <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8, padding:"5px 10px", background:COLORS.card, borderRadius:6 }}>
                      💡 {c.lateDays%latesPerDeduction} late(s) counted — {latesPerDeduction-(c.lateDays%latesPerDeduction)} more until next 0.5 day deduction
                    </div>
                  )}
                </div>

                {/* Overtime Pay */}
                {(c.totalOtMins > 0 || c.overtimePay > 0) && (
                  <div style={{ marginTop:10, background:COLORS.primaryBg, borderRadius:10, padding:"12px 16px", border:`1px solid ${COLORS.primary}33` }}>
                    <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary, marginBottom:8 }}>⏱ Overtime Pay</div>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10 }}>
                      <div><div style={{ fontSize:11, color:COLORS.textMuted }}>OT Hours</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.primary }}>{formatMinsAsHours(c.totalOtMins)}</div></div>
                      <div><div style={{ fontSize:11, color:COLORS.textMuted }}>Rate / hr</div><div style={{ fontSize:15, fontWeight:700, color:COLORS.primary }}>৳{Math.round((officeConfig?.overtimeRatePerHour||0)>0 ? officeConfig.overtimeRatePerHour : ((p.salary||0)/(WORK_DAYS*8)*1.5)).toLocaleString()}</div></div>
                      <div style={{ background:COLORS.card, borderRadius:8, padding:"8px 10px" }}><div style={{ fontSize:11, color:COLORS.textMuted }}>OT Pay</div><div style={{ fontSize:17, fontWeight:700, color:COLORS.success }}>+৳{Math.round(c.overtimePay).toLocaleString()}</div></div>
                    </div>
                    {!(officeConfig?.overtimeEnabled ?? true) && (
                      <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8, padding:"5px 10px", background:COLORS.card, borderRadius:6 }}>
                        ⛔ Overtime is OFF in Settings → Payroll & Overtime Rules — hours logged but not paid.
                      </div>
                    )}
                    {(officeConfig?.overtimeEnabled ?? true) && !c.overtimeQualifies && c.totalOtMins > 0 && (
                      <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8, padding:"5px 10px", background:COLORS.card, borderRadius:6 }}>
                        ⏳ Needs {officeConfig?.overtimeMinHours ?? 20}h/month to qualify for OT pay — currently at {formatMinsAsHours(c.totalOtMins)}.
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:12, padding:"12px 16px", background:COLORS.primaryBg, borderRadius:10, flexWrap:"wrap", gap:12 }}>
                  <div style={{ fontSize:13, color:COLORS.textMuted }}>
                    ৳{(p.salary||0).toLocaleString()} + ৳{(p.bonus||0).toLocaleString()}{c.overtimePay>0?` + ৳${Math.round(c.overtimePay).toLocaleString()} (OT)`:""} − ৳{Math.round(c.totalDeduction).toLocaleString()} =
                    <span style={{ fontSize:18, fontWeight:700, color:COLORS.primary, marginLeft:8 }}>৳{Math.round(c.net).toLocaleString()}</span>
                  </div>
                  {isManager && <PaySalaryBtn userId={p.user_id} userName={u.name} amount={Math.round(c.net)} month={selectedMonth} reload={reload}/>}
                </div>
                {/* Show generation info to all users */}
                {getSalaryGenInfo(selectedMonth)?.generatedAt && (
                  <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, textAlign:"right" }}>
                    ✅ Salary generated by {getSalaryGenInfo(selectedMonth)?.byName} · {getSalaryGenInfo(selectedMonth)?.generatedAt}
                  </div>
                )}
              </>
            ) : (
              <div style={{ marginTop:12, padding:"12px 16px", background:COLORS.card, borderRadius:10, textAlign:"center" }}>
                <div style={{ fontSize:13, color:COLORS.textMuted, fontStyle:"italic" }}>
                  ⓘ <b style={{ color:COLORS.success }}> Payable salary will be visible once the salary generation process has been completed.</b>
                </div>
              </div>
            )}
            </>
            )}
          </Card>
        );
      })}

      {/* Advance Salary Request modal */}
      <Modal open={showAdvanceModal} onClose={()=>setShowAdvanceModal(false)} title="Request Advance Salary" subtitle="This request goes to the CEO only, for approval." width={480}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <Input label="Amount (৳) *" type="number" value={advanceForm.amount} onChange={af("amount")} placeholder="e.g. 15000"/>
          <div>
            <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Installments (months to deduct over) *</label>
            <select value={advanceForm.installments} onChange={af("installments")}
              style={{ width:"100%", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box" }}>
              {Array.from({length:12},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} month{n>1?"s":""}</option>)}
            </select>
            {advanceForm.amount>0 && (
              <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:6 }}>
                ≈ ৳{Math.round(parseFloat(advanceForm.amount||0) / Math.max(1,parseInt(advanceForm.installments)||1)).toLocaleString()} deducted from your salary each month, once approved.
              </div>
            )}
          </div>
          <Input label="Reason *" value={advanceForm.reason} onChange={af("reason")} placeholder="Why do you need the advance?"/>
          <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
            <Btn onClick={()=>setShowAdvanceModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={submitAdvanceRequest} disabled={advanceSaving || !advanceForm.amount || !advanceForm.reason.trim()}>
              {advanceSaving ? "Sending…" : "Send to CEO"}
            </Btn>
          </div>
        </div>
      </Modal>

      {/* ── How it works & Payroll Rules — buttons + panels at the bottom ── */}
      <div style={{ display:"flex", gap:0, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, alignItems:"center", width:"fit-content", marginBottom:16 }}>
        <button onClick={()=>setShowHowTo(h=>!h)} style={{ padding:"7px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:showHowTo?700:400, background:showHowTo?"#c8f135":"transparent", color:showHowTo?"#111111":"#7a7a8a", transition:"background 0.15s,color 0.15s", whiteSpace:"nowrap" }}>❓ How it works</button>
        <span style={{ color:COLORS.border, fontSize:14, userSelect:"none" }}>|</span>
        <button onClick={()=>setShowRules(h=>!h)} style={{ padding:"7px 14px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:showRules?700:400, background:showRules?"#c8f135":"transparent", color:showRules?"#111111":"#7a7a8a", transition:"background 0.15s,color 0.15s", whiteSpace:"nowrap" }}>⚙️ Payroll Rules</button>
      </div>

      {showHowTo && (
        <Card style={{ marginBottom:16, border:`1px solid ${COLORS.info}44`, background:COLORS.infoBg }}>
          <div style={{ display:"flex", justifyContent:"space-between" }}>
            <h3 style={{ margin:"0 0 12px", fontSize:15, fontWeight:700, color:COLORS.info }}>📖 How Salary is Generated</h3>
            <button onClick={()=>setShowHowTo(false)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18 }}>✕</button>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, fontSize:13 }}>
            {[
              ["Step 1 — Set Base Salary","Click ✏️ Edit on any employee card to set monthly salary and bonus."],
              ["Step 2 — Attendance tracked automatically","Every check-in/out is recorded. No manual entry needed."],
              ["Step 3 — Deductions calculated automatically","Per-day rate = Salary ÷ total days in month · Absent = 1 day deducted · 3 lates = 0.5 day deducted (unused lates reset to 0 next month) · Unpaid leave = 1 day per day"],
              ["Step 4 — Net Pay = Base + Bonus − Deductions","Click 'Pay Full' to mark as paid and record payment history."],
            ].map(([t,d])=>(
              <div key={t} style={{ background:COLORS.card, borderRadius:8, padding:"10px 14px" }}>
                <b>{t}</b><br/><span style={{ color:COLORS.textMuted }}>{d}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {showRules && (
        <Card style={{ marginBottom:16, background:COLORS.warningBg, border:`1px solid ${COLORS.warning}` }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:COLORS.warning }}>⚙️ Payroll Rules</h3>
            <button onClick={()=>setShowRules(false)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18 }}>✕</button>
          </div>
          <div style={{ display:"flex", gap:24, flexWrap:"wrap", fontSize:13 }}>
            <div>⏰ <b>Grace:</b> {LATE_GRACE} mins</div>
            <div>📅 <b>Absent:</b> 1 day deducted</div>
            <div>🕐 <b>Late:</b> Every {latesPerDeduction} = 0.5 day (resets next month)</div>
            <div>🌿 <b>Unpaid Leave:</b> 1 day each</div>
            <div>📆 <b>Per-Day Rate:</b> Salary ÷ total days in month</div>
            <div>⏱ <b>Overtime:</b> {(officeConfig?.overtimeEnabled ?? true) ? `ON · min ${officeConfig?.overtimeMinHours ?? 20}h/month` : "OFF"}</div>
          </div>
        </Card>
      )}
    </div>
  );
}

// Self-service password change — what regular employees see under "Settings"
function SelfChangePassword({ user }) {
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function changePassword() {
    setErr(""); setMsg("");
    if (!currentPw || !newPw || !confirmPw) { setErr("All fields are required."); return; }
    if (newPw.length < 4) { setErr("New password should be at least 4 characters."); return; }
    if (newPw !== confirmPw) { setErr("New password and confirmation don't match."); return; }
    setSaving(true);
    try {
      // Verify the current password is correct before allowing a change
      const res = await fetch(`${API_BASE}?action=login&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user.username, password: currentPw })
      });
      const data = res.ok ? await res.json() : null;
      if (!Array.isArray(data) || data.length === 0) {
        setErr("Current password is incorrect."); setSaving(false); return;
      }
      // Same endpoint managers use to reset credentials — bcrypts the password server-side
      await fetch(`${API_BASE}?action=change_password&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, new_password: newPw })
      });
      setMsg("✓ Password updated successfully.");
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
    } catch (e) {
      setErr("Something went wrong. Please try again.");
    }
    setSaving(false);
  }

  return (
    <div>
      <p style={{ margin: "0 0 16px", color: COLORS.textMuted, fontSize: 13 }}>Manage your account security</p>
      <Card style={{ maxWidth: 420 }}>
        <h3 style={{ margin: "0 0 16px", fontWeight: 700, fontSize: 15 }}>🔒 Change Password</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Input label="Current Password" type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} placeholder="Enter current password" />
          <Input label="New Password" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="Enter new password" />
          <Input label="Confirm New Password" type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} placeholder="Re-enter new password" />
          {err && <div style={{ fontSize: 12, color: COLORS.danger }}>{err}</div>}
          {msg && <div style={{ fontSize: 12, color: COLORS.success }}>{msg}</div>}
          <Btn onClick={changePassword} disabled={saving} style={{ marginTop: 4 }}>{saving ? "Saving…" : "Update Password"}</Btn>
        </div>
      </Card>
    </div>
  );
}

// Settings tab is visible to everyone — regular employees only get the password-change
// card above; the full admin console (below) is reserved for Managers/CEO.
// Visible to every role at the top of Settings — shows whether this device is
// actually registered for push notifications, and lets the person retry/enable it
// themselves (e.g. if permission was denied earlier, or registration silently failed).
function PushNotificationStatus({ user }) {
  const [status, setStatus] = useState("checking"); // checking | granted | denied | default | unsupported | registering | error
  const [registered, setRegistered] = useState(!!user?.fcm_token);

  useEffect(() => {
    if (!("Notification" in window) || !navigator.serviceWorker) { setStatus("unsupported"); return; }
    setStatus(Notification.permission); // "granted" | "denied" | "default"
  }, []);

  async function handleEnable() {
    setStatus("registering");
    const result = await registerPush(user.id);
    setRegistered(result === "granted");
    setStatus(result === "granted" ? "granted" : result);
  }

  const display = {
    unsupported: { color: COLORS.textMuted, label: "Not supported on this browser/device", icon: "⚠️" },
    denied:      { color: COLORS.danger,    label: "Blocked — re-enable it in your browser's site settings, then click Retry", icon: "🔕" },
    default:     { color: COLORS.warning ?? "#f59e0b", label: "Not enabled yet on this device", icon: "🔔" },
    checking:    { color: COLORS.textMuted, label: "Checking…", icon: "🔔" },
    registering: { color: COLORS.textMuted, label: "Enabling…", icon: "🔔" },
    error:       { color: COLORS.danger,    label: "Something went wrong while enabling — click Retry", icon: "❌" },
    granted:     registered
      ? { color: COLORS.success, label: "Enabled — this device will receive push alerts", icon: "✅" }
      : { color: COLORS.warning ?? "#f59e0b", label: "Permission granted, but not registered yet — click Enable", icon: "🔔" },
  }[status] || { color: COLORS.textMuted, label: status, icon: "🔔" };

  return (
    <Card style={{ marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 22 }}>{display.icon}</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Push Notifications</div>
          <div style={{ fontSize: 12, color: display.color, marginTop: 2 }}>{display.label}</div>
        </div>
      </div>
      {status !== "unsupported" && status !== "checking" && status !== "registering" && !(status === "granted" && registered) && (
        <Btn onClick={handleEnable}>{status === "denied" || status === "error" ? "🔄 Retry" : "🔔 Enable Push Notifications"}</Btn>
      )}
    </Card>
  );
}

// Lets each person turn the scheduled attendance/lunch reminders (sent by
// send_reminders.php) on or off for themselves. Unset (reminders_enabled is
// null, i.e. never touched) defaults to ON for everyone except the CEO, who
// defaults to OFF — matching the existing "CEO doesn't get reminders" rule.
// Once someone explicitly flips it, their own choice always wins from then on.
function ReminderSettingToggle({ user, reload }) {
  const isCeoUser = user.role === "ceo";
  const isUnset = user.reminders_enabled === null || user.reminders_enabled === undefined;
  const initial = isUnset ? !isCeoUser : !!Number(user.reminders_enabled);
  const [enabled, setEnabled] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    const res = await db.update("users", user.id, { reminders_enabled: next ? 1 : 0 });
    setSaving(false);
    if (res && res.error) {
      setEnabled(!next);
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "reminders_enabled" column doesn't exist yet on the backend.`);
      return;
    }
    if (reload) await reload();
  }

  return (
    <Card style={{ marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 22 }}>⏰</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Attendance & Lunch Reminders</div>
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>
            {enabled ? "On — a check-in reminder before your shift, and a 10:00 AM lunch reminder" : "Off — you won't receive these reminders"}
          </div>
        </div>
      </div>
      <label style={{ position:"relative", display:"inline-block", width:48, height:26, flexShrink:0, opacity: saving?0.6:1 }}>
        <input type="checkbox" checked={enabled} onChange={toggle} disabled={saving} style={{ opacity:0, width:0, height:0 }}/>
        <span onClick={()=>!saving && toggle()} style={{ position:"absolute", cursor: saving?"default":"pointer", inset:0, background:enabled?COLORS.primary:COLORS.border, borderRadius:26, transition:"0.2s" }}>
          <span style={{ position:"absolute", height:20, width:20, left:enabled?25:3, top:3, background:"#fff", borderRadius:"50%", transition:"0.2s" }}/>
        </span>
      </label>
    </Card>
  );
}

// Regular employees' Settings page: three separate tabs instead of one long
// stack — Notifications (push status), Attendance (reminders toggle), Security
// (change password). Managers/CEO/Admin get the fuller AdminTabFull console instead.
function EmployeeSettingsTabs({ user, reload }) {
  const [section, setSection] = useState("notifications");
  const tabs = [["notifications","🔔 Notifications"],["attendance","📍 Attendance"],["security","🔒 Security"]];
  return (
    <div>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Settings</h1>
      <p style={{ margin: "4px 0 16px", color: COLORS.textMuted, fontSize: 13 }}>Your notifications, attendance reminders and account security</p>
      <div style={{ display:"flex", gap:6, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}`, width:"fit-content", maxWidth:"100%", flexWrap:"wrap", marginBottom:20 }}>
        {tabs.map(([v,label],i)=>(
          <React.Fragment key={v}>
            <button onClick={()=>setSection(v)} style={{ padding:"7px 16px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:section===v?700:400, background:section===v?"#c8f135":"transparent", color:section===v?"#111111":"#7a7a8a", transition:"background 0.15s,color 0.15s", whiteSpace:"nowrap" }}>{label}</button>
            {i < tabs.length-1 && <span style={{ color:COLORS.border, fontSize:14, userSelect:"none", flexShrink:0, alignSelf:"center" }}>|</span>}
          </React.Fragment>
        ))}
      </div>
      {section === "notifications" && <PushNotificationStatus user={user} />}
      {section === "attendance" && <ReminderSettingToggle user={user} reload={reload} />}
      {section === "security" && <SelfChangePassword user={user} />}
    </div>
  );
}

const AUTOLOAD_DEFAULT_TIMES = ["06:00", "10:30", "15:00"];

// Settings → Projects: automatic "Load New Task". The schedule is stored in the office config
// (autoLoad) and carried out by auto-load-tasks.php on the server, so it runs even when no one has the app open.
function AutoLoadSettings({ officeConfig, reload }) {
  const saved = officeConfig?.autoLoad || {};
  const [enabled, setEnabled] = useState(!!saved.enabled);
  const [times, setTimes] = useState(Array.isArray(saved.times) && saved.times.length === 3 ? saved.times : AUTOLOAD_DEFAULT_TIMES);
  const [orgIds, setOrgIds] = useState(Array.isArray(saved.orgIds) ? saved.orgIds.map(String) : []);
  const [orgQuery, setOrgQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState([]);

  useEffect(() => {
    let alive = true;
    db.get("auto_load_log").then(rows => {
      if (alive) setLog([...(rows || [])].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 6));
    });
    return () => { alive = false; };
  }, []);

  const q = orgQuery.trim().toLowerCase();
  const shownOrgs = EPROCURE_ORGS.filter(o => !q || o.name.toLowerCase().includes(q));
  const toggleOrg = id => setOrgIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const setTime = (i, v) => setTimes(p => p.map((t, idx) => idx === i ? v : t));
  const fmt12 = t => { const [h, m] = String(t).split(":").map(Number); return Number.isNaN(h) ? t : `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

  async function save() {
    setMsg("");
    if (times.some(t => !/^\d{2}:\d{2}$/.test(t))) { setMsg("⚠️ Please fill in all three times."); return; }
    if (new Set(times).size !== times.length) { setMsg("⚠️ The three times must be different."); return; }
    if (enabled && orgIds.length === 0) { setMsg("⚠️ Choose at least one organization before switching auto-load ON."); return; }
    setSaving(true);
    const res = await saveOfficeConfig({ autoLoad: { enabled, times: [...times].sort(), orgIds } });
    await reload();
    setSaving(false);
    setMsg(res && res.error ? `⚠️ Could not save: ${res.message || "unknown error"}` : "✅ Saved.");
  }

  const statusColor = st => st === "ok" ? COLORS.success : st === "running" ? COLORS.warning : st === "partial" ? COLORS.warning : COLORS.danger;
  const inputStyle = { border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, fontFamily: "'Inter','DM Sans',sans-serif", background: COLORS.card, color: COLORS.text };

  return (
    <>
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 700 }}>🔄 Automatic Load New Task</h3>
        <p style={{ margin: "0 0 16px", fontSize: 12.5, color: COLORS.textMuted, maxWidth: 640 }}>
          Loads new live tenders into Work Station by itself, three times a day, from the organizations you choose below.
          It runs on the server, so it works even when nobody has the app open, and it looks up the <b>budget</b> for every new task. The manual <b>🔄 Load New Task</b> button on Work Station still works exactly as before.
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          {/* One plain button = one click handler. (A checkbox inside a label plus a click handler on its
              child fires twice per click — on, then straight back off — so the switch seemed dead.) */}
          <button type="button" role="switch" aria-checked={enabled} onClick={() => { setEnabled(v => !v); setMsg(""); }}
            style={{ position: "relative", width: 44, height: 24, minWidth: 44, minHeight: 24, padding: 0, border: "none", borderRadius: 24, cursor: "pointer", flexShrink: 0, background: enabled ? COLORS.primary : COLORS.border, transition: "0.2s" }}>
            <span style={{ position: "absolute", height: 18, width: 18, left: enabled ? 23 : 3, top: 3, background: "#fff", borderRadius: "50%", transition: "0.2s" }} />
          </button>
          <div onClick={() => { setEnabled(v => !v); setMsg(""); }} style={{ fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Auto-load is {enabled ? "ON" : "OFF"}</div>
        </div>

        <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 16, marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Times (Bangladesh time)</div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            {times.map((t, i) => (
              <div key={i}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6 }}>Run {i + 1}</label>
                <input type="time" value={t} onChange={e => setTime(i, e.target.value)} style={{ ...inputStyle, width: 150 }} />
              </div>
            ))}
            <Btn variant="ghost" onClick={() => setTimes(AUTOLOAD_DEFAULT_TIMES)} style={{ padding: "8px 12px", fontSize: 12 }}>Reset to default</Btn>
          </div>
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 8 }}>
            Default: {AUTOLOAD_DEFAULT_TIMES.map(fmt12).join(", ")}. Each time may start up to a few minutes late, depending on the server schedule.
          </div>
        </div>

        <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Organizations to load from <span style={{ color: COLORS.textMuted, fontWeight: 500 }}>({orgIds.length} selected)</span></div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn variant="ghost" onClick={() => setOrgIds(EPROCURE_ORGS.map(o => o.id))} style={{ padding: "6px 12px", fontSize: 12 }}>Select all</Btn>
              <Btn variant="ghost" onClick={() => setOrgIds([])} style={{ padding: "6px 12px", fontSize: 12 }}>Clear</Btn>
            </div>
          </div>
          <input value={orgQuery} onChange={e => setOrgQuery(e.target.value)} placeholder="🔍 Search organizations…" style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
          <div style={{ maxHeight: 280, overflowY: "auto", border: `1px solid ${COLORS.border}`, borderRadius: 8 }}>
            {shownOrgs.map(o => (
              <label key={o.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderBottom: `1px solid ${COLORS.border}`, cursor: "pointer", fontSize: 13, textAlign: "left" }}>
                <input type="checkbox" checked={orgIds.includes(o.id)} onChange={() => toggleOrg(o.id)} />
                <span>{o.name}</span>
              </label>
            ))}
            {shownOrgs.length === 0 && <div style={{ padding: 16, fontSize: 13, color: COLORS.textMuted }}>No organization matches your search.</div>}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Btn onClick={save} disabled={saving}>{saving ? "Saving…" : "💾 Save Projects Settings"}</Btn>
          {msg && <span style={{ fontSize: 13, color: msg.startsWith("✅") ? COLORS.success : COLORS.danger }}>{msg}</span>}
        </div>
      </Card>

      <Card>
        <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 700 }}>Recent automatic runs</h3>
        {log.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: COLORS.textMuted }}>No automatic run yet. After you switch it ON and the server job is set up, each run appears here.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {log.map(l => (
              <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "8px 0", borderTop: `1px solid ${COLORS.border}`, fontSize: 13, textAlign: "left" }}>
                <span>{String(l.slot_date).slice(0, 10)} · {l.slot_time}</span>
                <span style={{ color: COLORS.textMuted }}>found {l.found_count} · added {l.added_count} · already had {l.skipped_count}</span>
                <Badge label={l.status} color={statusColor(l.status)} />
                {l.error && <div style={{ width: "100%", fontSize: 11.5, color: COLORS.danger, wordBreak: "break-word" }}>{String(l.error).slice(0, 220)}</div>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function AdminTab(props) {
  if (!isManagerOrCEO(props.user.role)) {
    return <EmployeeSettingsTabs user={props.user} reload={props.reload} />;
  }
  return <AdminTabFull {...props} />;
}

function AdminTabFull({ user, users, reload, officeConfig = {}, manualOverrides = {}, setManualOverrides = () => {} }) {
  const [settingsSection, setSettingsSection] = useState("users"); // "users" | "payroll" | "attendance" | "notifications" | "data"
  const [editId, setEditId] = useState(null);
  const [editShift, setEditShift] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editDesignation, setEditDesignation] = useState("");

  // Danger zone — reset test data before going live
  const [resettingExpenses, setResettingExpenses] = useState(false);
  const [resetExpensesMsg, setResetExpensesMsg] = useState("");

  // Shifts: start from resolved (DB + built-in) shifts
  const [localShifts, setLocalShifts] = useState({ ...SHIFTS });
  const [addingShift, setAddingShift] = useState(false);
  const [newShift, setNewShift] = useState({ key:"", label:"", start:"06:00", end:"14:00" });
  const [editingShiftKey, setEditingShiftKey] = useState(null);
  const [shiftEditForm, setShiftEditForm] = useState({ label:"", start:"", end:"" });
  const [savingShifts, setSavingShifts] = useState(false);

  // Weekend + holiday settings
  const DAYS_OF_WEEK = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const [weekends, setWeekends] = useState(["friday","saturday"]);
  const [holidays, setHolidays] = useState([]);
  const [newHoliday, setNewHoliday] = useState({ date:"", name:"" });
  const [showHolidayForm, setShowHolidayForm] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  // Payroll / Attendance rules — now persisted via officeConfig instead of session-only state
  const [graceTime, setGraceTime] = useState(15);
  const [latesPerDeduction, setLatesPerDeduction] = useState(3);
  const [overtimeRatePerHour, setOvertimeRatePerHour] = useState(0); // ৳ per overtime hour; 0 = auto (1.5x of per-hour base salary)
  const [overtimeGraceMinutes, setOvertimeGraceMinutes] = useState(60); // minutes after shift-end before overtime starts counting
  const [overtimeEnabled, setOvertimeEnabled] = useState(true); // CEO/Manager toggle: when OFF, overtime pay never counts towards salary
  const [overtimeMinHours, setOvertimeMinHours] = useState(20); // minimum total monthly OT hours required before OT pay counts, when ON
  const [savingRules, setSavingRules] = useState(false);
  // Attendance geofence rules — how far from the office a check-in/out still
  // auto-counts, and whether to skip that check entirely and always require
  // CEO approval (e.g. no physical device on site, everyone checks in via app)
  const [checkinRadiusMeters, setCheckinRadiusMeters] = useState(600);
  const [requireApprovalForAll, setRequireApprovalForAll] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  // Per-user weekend overrides: { userId: ["friday","saturday"] } — if set, overrides global
  const [editingUserWeekend, setEditingUserWeekend] = useState(null);
  const getUserWeekend = (u) => {
    try { return u.weekends ? JSON.parse(u.weekends) : null; } catch { return null; }
  };

  // Sync from officeConfig whenever it loads or changes (fixes revert-on-navigate bug)
  useEffect(() => {
    const resolved = resolveShifts(officeConfig);
    // Only override if we actually have custom data from DB
    if (Object.keys(officeConfig?.shifts || {}).length > 0) {
      setLocalShifts(resolved);
    } else {
      setLocalShifts({ ...SHIFTS });
    }
    setWeekends(officeConfig?.weekends || ["friday","saturday"]);
    setHolidays(officeConfig?.holidays || []);
    setGraceTime(officeConfig?.graceTime ?? 15);
    setLatesPerDeduction(officeConfig?.latesPerDeduction ?? 3);
    setOvertimeRatePerHour(officeConfig?.overtimeRatePerHour ?? 0);
    setOvertimeGraceMinutes(officeConfig?.overtimeGraceMinutes ?? 60);
    setOvertimeEnabled(officeConfig?.overtimeEnabled ?? true);
    setOvertimeMinHours(officeConfig?.overtimeMinHours ?? 20);
    setCheckinRadiusMeters(officeConfig?.checkinRadiusMeters ?? 600);
    setRequireApprovalForAll(officeConfig?.requireApprovalForAll ?? false);
  }, [JSON.stringify(officeConfig)]);

  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUser, setNewUser] = useState({ name:"", username:"", password:"", role:"employee", shift:"morning", designation:"" });
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState("");
  const nu = k => e => setNewUser(p => ({ ...p, [k]: e.target.value }));
  const isCeoUser = user.role === "ceo";

  const [showCredModal, setShowCredModal] = useState(false);
  const [credUserId, setCredUserId] = useState(null);
  const [credForm, setCredForm] = useState({ username:"", password:"" });
  const [credSaving, setCredSaving] = useState(false);
  const [credErr, setCredErr] = useState("");

  function openEdit(u) {
    setEditId(u.id);
    setEditShift(u.shift);
    setEditRole(u.role);
    setEditDesignation(u.designation || "");
  }

  async function saveEdit(uid) {
    // Always fetch the freshest shift data from localShifts
    const shiftKey = editShift;
    const s = localShifts[shiftKey] || SHIFTS[shiftKey] || SHIFTS.morning;
    // Update user row with role, shift key, AND the actual start/end times.
    // designation is a separate display-only label and never changes the role/permissions.
    await db.update("users", uid, {
      shift: shiftKey,
      role: editRole,
      designation: editDesignation.trim(),
      shift_start: s.start,
      shift_end: s.end,
    });
    await reload(); setEditId(null);
  }

  async function deleteUser(u) {
    if (u.id === user.id) { alert("You cannot delete your own account."); return; }
    if (!window.confirm(`⚠️ Delete user "${u.name}"?

This will remove the user account. Their attendance, payroll, and task records will remain in the database but will no longer be linked to an active user.

This cannot be undone. Continue?`)) return;
    await db.delete("users", u.id);
    await reload();
  }

  // Save entire office config (shifts + weekends + holidays + payroll/overtime rules) to DB
  async function persistConfig(updatedShifts, updatedWeekends, updatedHolidays, extra = {}) {
    setSavingConfig(true);
    // Only save custom shifts (non-built-in, or overridden built-ins)
    const customShifts = {};
    for (const [k, v] of Object.entries(updatedShifts)) {
      const builtin = SHIFTS[k];
      if (!builtin || builtin.start !== v.start || builtin.end !== v.end || builtin.label !== v.label) {
        customShifts[k] = v;
      }
    }
    await saveOfficeConfig({
      shifts: customShifts, weekends: updatedWeekends, holidays: updatedHolidays,
      graceTime, latesPerDeduction, overtimeRatePerHour, overtimeGraceMinutes, overtimeEnabled, overtimeMinHours,
      ...extra,
    });
    await reload();
    setSavingConfig(false);
  }

  // Save just the payroll/overtime rules block (used by the new Payroll & Overtime Rules panel)
  async function savePayrollRules(updates) {
    setSavingRules(true);
    await saveOfficeConfig({
      shifts: officeConfig?.shifts || {}, weekends, holidays,
      graceTime: updates.graceTime ?? graceTime,
      latesPerDeduction: updates.latesPerDeduction ?? latesPerDeduction,
      overtimeRatePerHour: updates.overtimeRatePerHour ?? overtimeRatePerHour,
      overtimeGraceMinutes: updates.overtimeGraceMinutes ?? overtimeGraceMinutes,
      overtimeEnabled: updates.overtimeEnabled ?? overtimeEnabled,
      overtimeMinHours: updates.overtimeMinHours ?? overtimeMinHours,
    });
    await reload();
    setSavingRules(false);
  }

  // Save the attendance geofence rules (radius + the "always require approval" switch)
  async function saveAttendanceSettings(updates) {
    setSavingAttendance(true);
    await saveOfficeConfig({
      shifts: officeConfig?.shifts || {}, weekends, holidays,
      graceTime, latesPerDeduction, overtimeRatePerHour, overtimeGraceMinutes, overtimeEnabled, overtimeMinHours,
      checkinRadiusMeters: updates.checkinRadiusMeters ?? checkinRadiusMeters,
      requireApprovalForAll: updates.requireApprovalForAll ?? requireApprovalForAll,
    });
    await reload();
    setSavingAttendance(false);
  }

  async function handleSaveShift(key) {
    const updated = { ...localShifts, [key]: { ...localShifts[key], ...shiftEditForm } };
    setLocalShifts(updated);
    setEditingShiftKey(null);
    setSavingShifts(true);
    // Propagate new shift times to all users assigned to this shift
    const affectedUsers = users.filter(u => u.shift === key);
    await Promise.all(affectedUsers.map(u =>
      db.update("users", u.id, { shift_start: shiftEditForm.start, shift_end: shiftEditForm.end })
    ));
    await persistConfig(updated, weekends, holidays);
    setSavingShifts(false);
  }

  async function handleAddShift() {
    if (!newShift.key || !newShift.label) return;
    const colors = ["#f59e0b","#86efac","#1d4ed8","#16a34a","#dc2626","#9333ea","#0891b2"];
    const c = colors[Object.keys(localShifts).length % colors.length];
    const updated = { ...localShifts, [newShift.key]: { label:newShift.label, start:newShift.start, end:newShift.end, color:c } };
    setLocalShifts(updated);
    setAddingShift(false);
    setNewShift({ key:"", label:"", start:"06:00", end:"14:00" });
    await persistConfig(updated, weekends, holidays);
  }

  async function handleDeleteShift(key) {
    if (SHIFTS[key] && !window.confirm(`Delete the "${localShifts[key]?.label}" shift? Built-in shifts will revert to defaults.`)) return;
    const updated = { ...localShifts };
    delete updated[key];
    // If it was a built-in, restore default
    if (SHIFTS[key]) updated[key] = { ...SHIFTS[key] };
    setLocalShifts(updated);
    await persistConfig(updated, weekends, holidays);
  }

  async function handleSaveWeekends(newWknd) {
    setWeekends(newWknd);
    await persistConfig(localShifts, newWknd, holidays);
  }

  // Wipes all rows from "expenses" and "expense_requests" — for clearing out test/demo
  // data before going live. Double-confirms since this can't be undone.
  async function resetExpensesData() {
    const ok1 = window.confirm(
      "⚠️ This will permanently delete ALL expense records and ALL expense requests for EVERY user — credits, debits, and the full ledger history.\n\nThis cannot be undone. Continue?"
    );
    if (!ok1) return;
    const ok2 = window.confirm('Final check: type-confirm by clicking OK to permanently erase all Expenses data now.');
    if (!ok2) return;

    setResettingExpenses(true);
    setResetExpensesMsg("");
    try {
      const [allExpenses, allRequests] = await Promise.all([
        db.get("expenses"),
        db.get("expense_requests"),
      ]);
      await Promise.all([
        ...(allExpenses || []).map(e => db.delete("expenses", e.id)),
        ...(allRequests || []).map(r => db.delete("expense_requests", r.id)),
      ]);
      await reload();
      setResetExpensesMsg(`✅ Done — removed ${(allExpenses||[]).length} expense record(s) and ${(allRequests||[]).length} request(s).`);
    } catch (e) {
      console.error("resetExpensesData failed:", e);
      setResetExpensesMsg("❌ Something went wrong while resetting. Check the console for details.");
    }
    setResettingExpenses(false);
  }

  async function handleAddHoliday() {
    if (!newHoliday.date || !newHoliday.name) return;
    const updated = [...holidays.filter(h=>h.date!==newHoliday.date), { date:newHoliday.date, name:newHoliday.name }]
      .sort((a,b)=>a.date.localeCompare(b.date));
    setHolidays(updated);
    setNewHoliday({ date:"", name:"" });
    setShowHolidayForm(false);
    await persistConfig(localShifts, weekends, updated);
  }

  async function handleDeleteHoliday(date) {
    const updated = holidays.filter(h=>h.date!==date);
    setHolidays(updated);
    await persistConfig(localShifts, weekends, updated);
  }

  async function createUser() {
    setCreateErr("");
    if (!newUser.name || !newUser.username || !newUser.password) { setCreateErr("All fields required"); return; }
    setCreating(true);
    const avatar = newUser.name.split(" ").map(n => n[0]).join("").slice(0,2).toUpperCase();
    const result = await db.insert("users", { username: newUser.username, password: newUser.password, name: newUser.name, role: newUser.role, shift: newUser.shift, designation: newUser.designation.trim(), avatar });
    if (Array.isArray(result) && result.length > 0) {
      const newId = result[0].id;
      // FIX #9: salary defaults to 0 — set it in the Payroll tab after creation
      await db.insert("payroll", { user_id: newId, salary: 0, bonus: 0 });
      setNewUser({ name:"", username:"", password:"", role:"employee", shift:"morning", designation:"" });
      setShowCreateUser(false);
      await reload();
    } else {
      setCreateErr("Username may already exist. Try another.");
    }
    setCreating(false);
  }

  function openCredModal(u) {
    setCredUserId(u.id);
    setCredForm({ username: u.username, password:"" });
    setCredErr(""); setShowCredModal(true);
  }

  async function saveCredentials() {
    if (!credForm.username) { setCredErr("Username cannot be empty"); return; }
    setCredSaving(true);
    // FIX #2: Use dedicated change_password endpoint — password is hashed server-side
    const updateData = { username: credForm.username };
    await db.update("users", credUserId, updateData);
    if (credForm.password) {
      // Call the change_password action so api.php bcrypts it
      await fetch(`${API_BASE}?action=change_password&apikey=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: credUserId, new_password: credForm.password })
      });
    }
    await reload(); setCredSaving(false); setShowCredModal(false);
  }

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>{settingsSection === "users" ? "Users & Shift Management" : settingsSection === "payroll" ? "Payroll Settings" : settingsSection === "attendance" ? "Attendance Settings" : settingsSection === "projects" ? "Projects Settings" : settingsSection === "notifications" ? "Notifications" : "Data Management"}</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>{settingsSection === "users" ? "Manage employee roles and shift assignments" : settingsSection === "payroll" ? "Rules, overtime, and per-employee manual overrides" : settingsSection === "attendance" ? "Check-in/out allowed area and approval rules" : settingsSection === "projects" ? "Load new tenders into Work Station automatically" : settingsSection === "notifications" ? "Push alerts for this device" : "Reset or clear test data before going live"}</p>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
          <div style={{ display:"flex", gap:6, background:COLORS.card, borderRadius:10, padding:4, border:`1px solid ${COLORS.border}` }}>
            {[["users","👥 Users & Shift"],["payroll","💰 Payroll Settings"],["attendance","📍 Attendance"],["projects","🏗️ Projects"],["notifications","🔔 Notifications"],...(isCeoUser || user.role === "admin" ? [["data","🗑️ Data Management"]] : [])].map(([v,label],i,arr)=>(
              <React.Fragment key={v}>
                <button onClick={()=>setSettingsSection(v)} style={{ padding:"7px 16px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:settingsSection===v?700:400, background:settingsSection===v?"#c8f135":"transparent", color:settingsSection===v?"#111111":"#7a7a8a", transition:"background 0.15s,color 0.15s", whiteSpace:"nowrap" }}>{label}</button>
                {i < arr.length-1 && <span style={{ color:COLORS.border, fontSize:14, userSelect:"none", flexShrink:0 }}>|</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {settingsSection === "users" && (<>
      {/* Create User Form */}
      {showCreateUser && (
        <Card style={{ marginBottom:16, border:`1px solid ${COLORS.primary}44`, background:COLORS.primaryBg }}>
          <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700, color:COLORS.primary }}>👤 Create New User</h3>
          <div className="two-col" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
            <Input label="Full Name *" value={newUser.name} onChange={nu("name")} placeholder="e.g. Karim Hossain" />
            <Input label="Username *" value={newUser.username} onChange={nu("username")} placeholder="e.g. karim01" />
            <Input label="Password *" type="password" value={newUser.password} onChange={nu("password")} placeholder="Set a password" />
            <Select label="Role *" value={newUser.role} onChange={nu("role")} options={[
              { value:"ceo",           label:"👑 CEO (Full Access)" },
              { value:"manager",       label:"Manager" },
              { value:"accountant",    label:"Accountant" },
              { value:"exec_engineer", label:"Executive Engineer" },
              { value:"asst_engineer", label:"Assistant Engineer" },
              { value:"employee",      label:"Employee" },
            ]} />
            <Input label="Designation (optional)" value={newUser.designation} onChange={nu("designation")} placeholder="e.g. Senior Sales Officer" />
            <Select label="Shift" value={newUser.shift} onChange={nu("shift")} options={Object.entries(localShifts).map(([k,v])=>({ value:k, label:v.label }))} />
          </div>
          {createErr && <div style={{ fontSize:13, color:COLORS.danger, marginBottom:10 }}>{createErr}</div>}
          <div style={{ display:"flex", gap:10 }}>
            <Btn onClick={createUser} disabled={creating}>{creating ? "Creating…" : "✓ Create User"}</Btn>
            <Btn onClick={() => setShowCreateUser(false)} variant="ghost">Cancel</Btn>
          </div>
        </Card>
      )}

      <Card style={{ marginBottom: 20 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, flexWrap:"wrap", gap:10 }}>
          <h3 style={{ margin:0, fontSize:15, fontWeight:700 }}>Employees</h3>
          {(isCeoUser || user.role === "admin" || user.role === "manager") && (
            <Btn onClick={() => { setShowCreateUser(s => !s); setCreateErr(""); }} variant="ghost" style={{ padding:"6px 14px", fontSize:12 }}>+ Create New User</Btn>
          )}
        </div>
        <div style={{ overflowX:"auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: COLORS.bg }}>
              {["Employee", "Username", "Role", "Designation", "Shift", "Weekends", "Actions"].map(h => (
                <th key={h} style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}` }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map(u => {
              const isEditing = editId === u.id;
              return (
                <tr key={u.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                  <td style={{ padding: "10px 12px" }}><div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar initials={u.avatar} size={32} color={roleColor(u.role)} photo={getPhoto(u.id)} /><span style={{ fontWeight: 500 }}>{u.name}</span></div></td>
                  <td style={{ padding: "10px 12px", color: COLORS.textMuted, fontFamily: "monospace" }}>{u.username}</td>
                  <td style={{ padding: "10px 12px" }}>{isEditing ? <select value={editRole} onChange={e => setEditRole(e.target.value)} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: "4px 8px", fontSize: 13, fontFamily: "'Inter','DM Sans',sans-serif" }}>{[{v:"ceo",l:"👑 CEO"},{v:"manager",l:"Manager"},{v:"accountant",l:"Accountant"},{v:"exec_engineer",l:"Executive Engineer"},{v:"asst_engineer",l:"Assistant Engineer"},{v:"employee",l:"Employee"}].map(r => <option key={r.v} value={r.v}>{r.l}</option>)}</select> : <Badge label={u.role} color={roleColor(u.role)} />}</td>
                  <td style={{ padding: "10px 12px" }}>{isEditing
                    ? <input value={editDesignation} onChange={e => setEditDesignation(e.target.value)} placeholder="e.g. Senior Sales Officer" style={{ border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: "4px 8px", fontSize: 13, fontFamily: "'Inter','DM Sans',sans-serif", width: 160 }} />
                    : (u.designation ? <span>{u.designation}</span> : <span style={{ color: COLORS.textMuted, fontStyle:"italic" }}>—</span>)}</td>
                  <td style={{ padding:"10px 12px" }}>
                    {isEditing
                      ? <select value={editShift} onChange={e=>setEditShift(e.target.value)} style={{ border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"4px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
                          {Object.keys(localShifts).map(s=><option key={s} value={s}>{localShifts[s].label}</option>)}
                        </select>
                      : <Badge label={localShifts[u.shift]?.label || SHIFTS[u.shift]?.label||"Morning"} color={localShifts[u.shift]?.color || SHIFTS[u.shift]?.color||COLORS.primary}/>}
                  </td>
                  {/* Per-user Weekend cell */}
                  <td style={{ padding:"10px 12px", minWidth:160 }}>
                    {editingUserWeekend === u.id ? (
                      <div>
                        <div style={{ display:"flex", gap:4, flexWrap:"wrap", marginBottom:6 }}>
                          {DAYS_OF_WEEK.map(day => {
                            const cur = getUserWeekend(u) || weekends;
                            const isOn = cur.includes(day);
                            return (
                              <button key={day} onClick={async () => {
                                const next = isOn ? cur.filter(d=>d!==day) : [...cur, day];
                                await db.update("users", u.id, { weekends: JSON.stringify(next) });
                                await reload();
                              }} style={{ padding:"3px 7px", borderRadius:12, fontSize:10, fontWeight:600, cursor:"pointer", border:"1.5px solid", background:isOn?COLORS.primary:"transparent", color:isOn?"#fff":COLORS.textMuted, borderColor:isOn?COLORS.primary:COLORS.border, fontFamily:"'Inter','DM Sans',sans-serif", textTransform:"capitalize" }}>
                                {day.slice(0,3)}
                              </button>
                            );
                          })}
                        </div>
                        <button onClick={()=>setEditingUserWeekend(null)} style={{ fontSize:11, background:"none", border:"none", cursor:"pointer", color:COLORS.info, fontFamily:"'Inter','DM Sans',sans-serif" }}>✓ Done</button>
                      </div>
                    ) : (
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <span style={{ fontSize:11, color:COLORS.textMuted }}>
                          {(getUserWeekend(u) || weekends).map(d=>d.charAt(0).toUpperCase()+d.slice(1,3)).join(", ")}
                        </span>
                        <button onClick={()=>setEditingUserWeekend(u.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12 }} title="Set weekends for this user">✏️</button>
                      </div>
                    )}
                  </td>
                  <td style={{ padding:"10px 12px" }}>
                    {isEditing
                      ? <div style={{ display:"flex", gap:5 }}>
                          <Btn onClick={()=>saveEdit(u.id)} style={{ padding:"4px 10px", fontSize:11 }}>Save</Btn>
                          <Btn onClick={()=>setEditId(null)} variant="ghost" style={{ padding:"4px 10px", fontSize:11 }}>Cancel</Btn>
                        </div>
                      : <div style={{ display:"flex", gap:5, alignItems:"center" }}>
                          <button onClick={()=>openEdit(u)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15 }} title="Edit role & shift">✏️</button>
                          <button onClick={()=>openCredModal(u)} title="Change username/password"
                            style={{ background:COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:6, cursor:"pointer", fontSize:11, padding:"3px 8px", fontFamily:"'Inter','DM Sans',sans-serif", color:COLORS.textMuted }}>
                            🔑 Creds
                          </button>
                          {u.id !== user.id && (
                            <button onClick={()=>deleteUser(u)} title="Delete user"
                              style={{ background:"none", border:`1px solid ${COLORS.danger}55`, borderRadius:6, cursor:"pointer", fontSize:11, padding:"3px 8px", fontFamily:"'Inter','DM Sans',sans-serif", color:COLORS.danger }}>
                              🗑️
                            </button>
                          )}
                        </div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </Card>
      {/* ── Shift Schedule ───────────────────────────── */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, flexWrap:"wrap", gap:10 }}>
          <h3 style={{ margin:0, fontSize:15, fontWeight:700 }}>⏰ Shift Schedule</h3>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {savingConfig && <span style={{ fontSize:12, color:COLORS.textMuted }}>Saving…</span>}
            <Btn onClick={()=>setAddingShift(s=>!s)} variant="ghost" style={{ padding:"6px 14px", fontSize:12 }}>+ New Shift</Btn>
          </div>
        </div>

        {addingShift && (
          <div style={{ marginBottom:16, padding:14, background:COLORS.primaryBg, borderRadius:10, border:`1px solid ${COLORS.primary}33` }}>
            <div style={{ fontSize:13, fontWeight:600, color:COLORS.primary, marginBottom:10 }}>Create New Shift</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:10, marginBottom:10 }} className="four-col">
              <div>
                <label style={{ fontSize:12, fontWeight:500 }}>Shift Key (no spaces)</label>
                <input value={newShift.key} onChange={e=>setNewShift(s=>({...s,key:e.target.value.replace(/\s/g,"_").toLowerCase()}))}
                  placeholder="e.g. early_morning" style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
              </div>
              <div>
                <label style={{ fontSize:12, fontWeight:500 }}>Label</label>
                <input value={newShift.label} onChange={e=>setNewShift(s=>({...s,label:e.target.value}))}
                  placeholder="e.g. Early Morning" style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
              </div>
              <div>
                <label style={{ fontSize:12, fontWeight:500 }}>Start Time</label>
                <input type="time" value={newShift.start} onChange={e=>setNewShift(s=>({...s,start:e.target.value}))}
                  style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
              </div>
              <div>
                <label style={{ fontSize:12, fontWeight:500 }}>End Time</label>
                <input type="time" value={newShift.end} onChange={e=>setNewShift(s=>({...s,end:e.target.value}))}
                  style={{ width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
              </div>
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <Btn onClick={handleAddShift} style={{ padding:"6px 16px", fontSize:12 }}>✓ Add & Save Shift</Btn>
              <Btn onClick={()=>setAddingShift(false)} variant="ghost" style={{ padding:"6px 14px", fontSize:12 }}>Cancel</Btn>
            </div>
          </div>
        )}

        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }} className="three-col">
          {Object.entries(localShifts).map(([key, s]) => {
            const isEditingShift = editingShiftKey === key;
            const isBuiltin = !!SHIFTS[key];
            return (
              <div key={key} style={{ background:s.color+"15", borderRadius:10, padding:"14px 16px", borderLeft:`4px solid ${s.color}` }}>
                {isEditingShift ? (
                  <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                    <input value={shiftEditForm.label} onChange={e=>setShiftEditForm(f=>({...f,label:e.target.value}))}
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }} placeholder="Label"/>
                    <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                      <input type="time" value={shiftEditForm.start} onChange={e=>setShiftEditForm(f=>({...f,start:e.target.value}))}
                        style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
                      <span style={{ fontSize:11, color:COLORS.textMuted }}>–</span>
                      <input type="time" value={shiftEditForm.end} onChange={e=>setShiftEditForm(f=>({...f,end:e.target.value}))}
                        style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"5px 8px", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
                    </div>
                    <div style={{ display:"flex", gap:6 }}>
                      <Btn onClick={()=>handleSaveShift(key)} style={{ flex:1, padding:"5px 0", fontSize:11 }}>💾 Save</Btn>
                      <Btn onClick={()=>setEditingShiftKey(null)} variant="ghost" style={{ flex:1, padding:"5px 0", fontSize:11 }}>Cancel</Btn>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
                      <div style={{ fontSize:14, fontWeight:700, color:s.color }}>{s.label}</div>
                      <div style={{ display:"flex", gap:4 }}>
                        <button onClick={()=>{ setEditingShiftKey(key); setShiftEditForm({label:s.label,start:s.start,end:s.end}); }}
                          style={{ background:"none", border:"none", cursor:"pointer", fontSize:13 }} title="Edit">✏️</button>
                        {!isBuiltin && (
                          <button onClick={()=>handleDeleteShift(key)}
                            style={{ background:"none", border:"none", cursor:"pointer", fontSize:13 }} title="Delete">🗑️</button>
                        )}
                      </div>
                    </div>
                    <div style={{ fontSize:13, color:COLORS.textMuted }}>{s.start} – {s.end}</div>
                    <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:6 }}>{users.filter(u=>u.shift===key).length} employee(s)</div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* ── Weekend & Holidays ────────────────────────── */}
      <Card style={{ marginBottom:20 }}>
        <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700 }}>📅 Public Holidays</h3>
        <div style={{ fontSize:12, color:COLORS.textMuted, marginBottom:14 }}>
          Holiday dates are excluded from attendance and payroll calculations for all employees. Set individual weekends per employee in the table above.
        </div>

        {/* Holidays */}
        <div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
            <div style={{ fontSize:14, fontWeight:600 }}>Public Holidays</div>
            <Btn onClick={()=>setShowHolidayForm(f=>!f)} variant="ghost" style={{ padding:"5px 12px", fontSize:12 }}>+ Add Holiday</Btn>
          </div>

          {showHolidayForm && (
            <div style={{ marginBottom:12, padding:12, background:COLORS.bg, borderRadius:8, border:`1px solid ${COLORS.border}`, display:"flex", gap:10, flexWrap:"wrap", alignItems:"flex-end" }}>
              <div>
                <label style={{ fontSize:12, fontWeight:500 }}>Date</label>
                <input type="date" value={newHoliday.date} onChange={e=>setNewHoliday(h=>({...h,date:e.target.value}))}
                  style={{ display:"block", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
              </div>
              <div style={{ flex:1, minWidth:160 }}>
                <label style={{ fontSize:12, fontWeight:500 }}>Holiday Name</label>
                <input value={newHoliday.name} onChange={e=>setNewHoliday(h=>({...h,name:e.target.value}))}
                  placeholder="e.g. Eid ul-Fitr" style={{ display:"block", width:"100%", marginTop:4, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"7px 10px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
              </div>
              <div style={{ display:"flex", gap:8 }}>
                <Btn onClick={handleAddHoliday} style={{ padding:"7px 14px", fontSize:12 }}>✓ Add</Btn>
                <Btn onClick={()=>setShowHolidayForm(false)} variant="ghost" style={{ padding:"7px 12px", fontSize:12 }}>Cancel</Btn>
              </div>
            </div>
          )}

          {holidays.length === 0 ? (
            <div style={{ color:COLORS.textMuted, fontSize:13, padding:"12px 0" }}>No holidays added yet.</div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {holidays.map(h => (
                <div key={h.date} style={{ display:"flex", alignItems:"center", gap:12, padding:"9px 14px", background:COLORS.bg, borderRadius:8, border:`1px solid ${COLORS.border}` }}>
                  <span style={{ fontSize:16 }}>🎉</span>
                  <span style={{ fontWeight:600, fontSize:13, minWidth:100 }}>{h.date}</span>
                  <span style={{ flex:1, fontSize:13, color:COLORS.text }}>{h.name}</span>
                  <button onClick={()=>handleDeleteHoliday(h.date)}
                    style={{ background:"none", border:"none", cursor:"pointer", color:COLORS.danger, fontSize:14 }} title="Remove">✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
      </>)}

      {settingsSection === "payroll" && (<>
      {/* ── Payroll & Overtime Rules ────────────────────────── */}
      <Card style={{ marginBottom:20 }}>
        <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700 }}>⏱️ Payroll & Overtime Rules</h3>
        <div style={{ fontSize:12, color:COLORS.textMuted, marginBottom:14 }}>
          These rules control how attendance is graded and how overtime pay is calculated for every employee. Saved centrally — applies the same way for everyone, every month.
        </div>

        {/* Overtime On/Off — CEO & Manager can activate/deactivate overtime pay company-wide */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 14px", marginBottom:14, borderRadius:10, background:overtimeEnabled?COLORS.primaryBg:COLORS.card, border:`1px solid ${overtimeEnabled?COLORS.primary+"55":COLORS.border}` }}>
          <div>
            <div style={{ fontSize:13, fontWeight:700 }}>Overtime Pay {overtimeEnabled ? "— ON" : "— OFF"}</div>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>
              {overtimeEnabled
                ? "Overtime pay will be added to salary, but only for employees whose total OT for the month reaches the minimum hours below."
                : "Overtime pay will NOT be added to anyone's salary, even if OT hours were logged."}
            </div>
          </div>
          <button onClick={()=>setOvertimeEnabled(v=>!v)} role="switch" aria-checked={overtimeEnabled}
            style={{ flexShrink:0, marginLeft:14, width:48, height:26, borderRadius:13, border:"none", cursor:"pointer", position:"relative", background:overtimeEnabled?COLORS.primary:COLORS.border, transition:"background 0.15s" }}>
            <span style={{ position:"absolute", top:3, left:overtimeEnabled?25:3, width:20, height:20, borderRadius:"50%", background:"#fff", transition:"left 0.15s" }}/>
          </button>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }} className="two-col">
          <div>
            <label style={{ fontSize:13, fontWeight:600 }}>Grace Time (minutes)</label>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:6 }}>Check-in within this time of shift start = On-Time</div>
            <input type="number" value={graceTime} min={0} max={120} onChange={e=>setGraceTime(Number(e.target.value)||0)}
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box" }}/>
          </div>
          <div>
            <label style={{ fontSize:13, fontWeight:600 }}>Lates per Deduction</label>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:6 }}>How many late arrivals = 0.5 day salary deduction (resets to 0 next month)</div>
            <input type="number" value={latesPerDeduction} min={1} max={30} onChange={e=>setLatesPerDeduction(Number(e.target.value)||3)}
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box" }}/>
          </div>
          <div>
            <label style={{ fontSize:13, fontWeight:600 }}>Overtime Grace (minutes)</label>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:6 }}>Minutes after shift-end before overtime starts counting</div>
            <input type="number" value={overtimeGraceMinutes} min={0} max={120} onChange={e=>setOvertimeGraceMinutes(Number(e.target.value)||0)} disabled={!overtimeEnabled}
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box", opacity:overtimeEnabled?1:0.5 }}/>
          </div>
          <div>
            <label style={{ fontSize:13, fontWeight:600 }}>Overtime Rate (৳ / hour)</label>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:6 }}>Leave 0 to auto-calculate as 1.5× the employee's hourly base salary</div>
            <input type="number" value={overtimeRatePerHour} min={0} onChange={e=>setOvertimeRatePerHour(Number(e.target.value)||0)} disabled={!overtimeEnabled}
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box", opacity:overtimeEnabled?1:0.5 }}/>
          </div>
          <div>
            <label style={{ fontSize:13, fontWeight:600 }}>Minimum Overtime Hours / month</label>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:6 }}>Overtime pay only counts once total monthly OT reaches this many hours</div>
            <input type="number" value={overtimeMinHours} min={0} onChange={e=>setOvertimeMinHours(Number(e.target.value)||0)} disabled={!overtimeEnabled}
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, boxSizing:"border-box", opacity:overtimeEnabled?1:0.5 }}/>
          </div>
        </div>
        <div style={{ marginTop:14, display:"flex", justifyContent:"flex-end" }}>
          <Btn onClick={()=>savePayrollRules({ graceTime, latesPerDeduction, overtimeRatePerHour, overtimeGraceMinutes, overtimeEnabled, overtimeMinHours })} disabled={savingRules}>
            {savingRules ? "Saving…" : "💾 Save Rules"}
          </Btn>
        </div>
      </Card>

      {/* ── Manual Override (per-employee, per-month) ────────── */}
      <Card style={{ marginBottom:20, border:`1px solid ${COLORS.warning}44` }}>
        <h3 style={{ margin:"0 0 6px", fontSize:15, fontWeight:700 }}>⚙️ Manual Override</h3>
        <div style={{ fontSize:12, color:COLORS.textMuted, marginBottom:14 }}>
          Override auto-calculated values for a specific employee this month only. OT in minutes. Leave blank to use auto-calculation.
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, padding:"8px 12px", background:COLORS.bg, borderRadius:8, marginBottom:10 }}>
          <div style={{ fontSize:11, fontWeight:700, color:COLORS.textMuted }}>Grace: <span style={{ color:COLORS.text }}>{graceTime}m</span></div>
          <div style={{ fontSize:11, fontWeight:700, color:COLORS.textMuted }}>Lates/deduction: <span style={{ color:COLORS.text }}>{latesPerDeduction}×</span></div>
          <div style={{ fontSize:11, fontWeight:700, color:COLORS.textMuted }}>OT Rate: <span style={{ color:COLORS.primary }}>{(officeConfig?.overtimeRatePerHour||0)>0?`৳${officeConfig.overtimeRatePerHour}/hr`:"1.5× hourly"}</span></div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {users.map(u => {
            const ov = manualOverrides[u.id] || {};
            return (
              <div key={u.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", background:COLORS.card, borderRadius:8, border:`1px solid ${COLORS.border}` }}>
                <Avatar initials={u.avatar} size={28} color={roleColor(u.role)} photo={getPhoto(u.id)}/>
                <span style={{ flex:1, fontSize:13, fontWeight:500 }}>{u.name}</span>
                <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
                  <label style={{ fontSize:12, color:COLORS.textMuted }}>Absent:</label>
                  <input type="number" min={0} value={ov.absent ?? ""} placeholder="auto"
                    onChange={e=>setManualOverrides(m=>({...m,[u.id]:{...m[u.id],absent:e.target.value===""?undefined:Number(e.target.value)}}))}
                    style={{ width:56, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"4px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}/>
                  <label style={{ fontSize:12, color:COLORS.textMuted }}>Late:</label>
                  <input type="number" min={0} value={ov.late ?? ""} placeholder="auto"
                    onChange={e=>setManualOverrides(m=>({...m,[u.id]:{...m[u.id],late:e.target.value===""?undefined:Number(e.target.value)}}))}
                    style={{ width:56, border:`1px solid ${COLORS.border}`, borderRadius:6, padding:"4px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text }}/>
                  <label style={{ fontSize:12, color:COLORS.primary }}>OT (mins):</label>
                  <input type="number" min={0} value={ov.otMins ?? ""} placeholder="auto"
                    onChange={e=>setManualOverrides(m=>({...m,[u.id]:{...m[u.id],otMins:e.target.value===""?undefined:Number(e.target.value)}}))}
                    style={{ width:72, border:`1px solid ${COLORS.primary}55`, borderRadius:6, padding:"4px 8px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.primary }}/>
                  <button onClick={()=>setManualOverrides(m=>{const n={...m};delete n[u.id];return n;})}
                    style={{ padding:"3px 10px", borderRadius:6, border:"none", cursor:"pointer", fontSize:12, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.danger+"22", color:COLORS.danger }}>Reset</button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      </>)}

      {settingsSection === "attendance" && (<>
        <Card style={{ marginBottom:20 }}>
          <h3 style={{ margin:"0 0 6px", fontSize:15, fontWeight:700 }}>📍 Check-in / Check-out Area</h3>
          <p style={{ margin:"0 0 16px", fontSize:12.5, color:COLORS.textMuted }}>
            How close to the office someone needs to be for their check-in/out to count automatically.
          </p>
          <div style={{ display:"flex", alignItems:"flex-end", gap:12, marginBottom:20, flexWrap:"wrap" }}>
            <div>
              <label style={{ display:"block", fontSize:12, fontWeight:600, color:COLORS.textMuted, marginBottom:6 }}>Allowed distance (meters)</label>
              <input type="number" min={0} step={50} value={checkinRadiusMeters}
                onChange={e=>setCheckinRadiusMeters(e.target.value===""?"":Number(e.target.value))}
                disabled={requireApprovalForAll}
                style={{ width:140, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", background:requireApprovalForAll?COLORS.border:COLORS.card, color:COLORS.text }}/>
            </div>
            <span style={{ fontSize:12.5, color:COLORS.textMuted, paddingBottom:10 }}>≈ {(Number(checkinRadiusMeters||0)/1000).toFixed(2)} km from the office</span>
          </div>

          <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:16, marginBottom:16 }}>
            <div style={{ display:"flex", alignItems:"flex-start", gap:12 }}>
              <label style={{ position:"relative", display:"inline-block", width:44, height:24, flexShrink:0, marginTop:2 }}>
                <input type="checkbox" checked={requireApprovalForAll} onChange={e=>setRequireApprovalForAll(e.target.checked)}
                  style={{ opacity:0, width:0, height:0 }}/>
                <span onClick={()=>setRequireApprovalForAll(v=>!v)} style={{ position:"absolute", cursor:"pointer", inset:0, background:requireApprovalForAll?COLORS.primary:COLORS.border, borderRadius:24, transition:"0.2s" }}>
                  <span style={{ position:"absolute", height:18, width:18, left: requireApprovalForAll?23:3, top:3, background:"#fff", borderRadius:"50%", transition:"0.2s" }}/>
                </span>
              </label>
              <div>
                <div style={{ fontSize:13.5, fontWeight:700 }}>Turn off area allowance — require CEO approval for every check-in/out</div>
                <div style={{ fontSize:12.5, color:COLORS.textMuted, marginTop:3, maxWidth:560 }}>
                  When ON, the distance setting above is ignored — every check-in and check-out from the app (not a physical attendance device) is sent to the CEO for approval before it counts, no matter where it's from. When OFF, only check-ins/outs made outside the allowed distance need approval.
                </div>
              </div>
            </div>
          </div>

          <Btn onClick={()=>saveAttendanceSettings({ checkinRadiusMeters: Number(checkinRadiusMeters)||0, requireApprovalForAll })} disabled={savingAttendance}>
            {savingAttendance ? "Saving…" : "💾 Save Attendance Settings"}
          </Btn>
        </Card>

        <ReminderSettingToggle user={user} reload={reload} />
      </>)}

      {settingsSection === "projects" && <AutoLoadSettings officeConfig={officeConfig} reload={reload} />}

      {settingsSection === "notifications" && (
        <PushNotificationStatus user={user} />
      )}

      {settingsSection === "data" && (isCeoUser || user.role === "admin") && (
        <Card style={{ border:`1px solid ${COLORS.danger}55`, background:COLORS.dangerBg }}>
          <h3 style={{ margin:"0 0 6px", fontSize:16, fontWeight:700, color:COLORS.danger }}>⚠️ Danger Zone</h3>
          <p style={{ margin:"0 0 18px", fontSize:13, color:COLORS.textMuted }}>
            These actions permanently delete data and cannot be undone. Use this once, right before you start using the app for real — to wipe out anything entered for testing.
          </p>

          <div style={{ background:COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:10, padding:16 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:16, flexWrap:"wrap" }}>
              <div style={{ flex:1, minWidth:220 }}>
                <div style={{ fontSize:14, fontWeight:700 }}>Reset Expenses Data</div>
                <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:4 }}>
                  Permanently deletes every record in the Expenses ledger (all credits and debits, for every user) and every entry in Expense Requests (pending, approved, rejected). Salary, attendance, tasks, and projects are not affected.
                </div>
              </div>
              <Btn onClick={resetExpensesData} disabled={resettingExpenses} style={{ background:COLORS.danger, flexShrink:0 }}>
                {resettingExpenses ? "Resetting…" : "🗑️ Reset Expenses Data"}
              </Btn>
            </div>
            {resetExpensesMsg && (
              <div style={{ marginTop:12, fontSize:13, color: resetExpensesMsg.startsWith("✅") ? COLORS.success : COLORS.danger }}>{resetExpensesMsg}</div>
            )}
          </div>
        </Card>
      )}

      {/* Credential Change Modal */}
      <Modal open={showCredModal} onClose={()=>setShowCredModal(false)} title="🔑 Change Username & Password" width={420}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ background:COLORS.dangerBg, border:"1px solid #fecaca", borderRadius:8, padding:"10px 14px", fontSize:12, color:COLORS.danger }}>
            ⚠️ Changing credentials will require the user to login again with the new username/password.
          </div>
          <Input label="New Username" value={credForm.username} onChange={e=>setCredForm(f=>({...f,username:e.target.value}))} placeholder="Enter new username"/>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>New Password <span style={{ fontSize:11, color:COLORS.textMuted }}>(leave blank to keep current)</span></label>
            <input type="password" value={credForm.password} onChange={e=>setCredForm(f=>({...f,password:e.target.value}))}
              placeholder="Enter new password or leave blank"
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"11px 12px", fontSize:15, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
          </div>
          {credErr && <div style={{ fontSize:12, color:COLORS.danger }}>{credErr}</div>}
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <Btn onClick={()=>setShowCredModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={saveCredentials} disabled={credSaving}>{credSaving?"Saving…":"💾 Save Credentials"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// SITE VISITS
// Every employee has a yearly list of customer plants to visit (added by a
// manager with "+ Add Plant"). Each plant is one row in `site_visits`:
//   planned/scheduled -> visited (with a report)
// A scheduled visit can be transferred to another day, but only with a
// reason; every transfer is kept in `transfer_log` (JSON) so managers can
// see how often and why a visit slipped.
// ══════════════════════════════════════════════════════════════
const SITE_VISIT_YEAR = "2026-2027";
function svDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// Next Sunday on or after today (Sunday is a working day with the default Fri/Sat weekend)
function svNextSunday() {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return svDateStr(d);
}
function svFmt(s) {
  if (!s) return "—";
  const d = new Date(String(s).slice(0, 10) + "T12:00:00");
  if (isNaN(d)) return String(s);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}
function svParseLog(v) {
  try { const a = JSON.parse(v || "[]"); return Array.isArray(a) ? a : []; } catch { return []; }
}
function svState(v) {
  if (v.status === "visited") return "visited";
  const sd = v.scheduled_date ? String(v.scheduled_date).slice(0, 10) : "";
  if (!sd) return "unscheduled";
  const t = today();
  if (sd < t) return "overdue";
  if (sd === t) return "today";
  return "upcoming";
}
const SV_ROLE_ORDER = { ceo: 0, admin: 1, manager: 2, accountant: 3 }; // everyone else after these
const svRank = role => SV_ROLE_ORDER[role] ?? 4;
const svEmptyEntry = () => ({ department: "", contact: "", data: "", issues: "", followup: "" });
// A visit report is a list of per-department entries (report_entries, JSON) because one plant
// can be visited for several departments. Visits saved before that existed only have the
// single-report columns, so fall back to those.
function svEntries(v) {
  try {
    const a = JSON.parse(v.report_entries || "[]");
    if (Array.isArray(a) && a.length) return a;
  } catch { /* fall through to legacy columns */ }
  if (String(v.report_data ?? "").trim() || v.report_contact || v.report_issues || v.report_followup) {
    return [{ department: "", contact: String(v.report_contact || ""), data: String(v.report_data ?? ""), issues: String(v.report_issues || ""), followup: String(v.report_followup || "") }];
  }
  return [];
}

// Street address for a coordinate (OpenStreetMap, same service the attendance check-in uses).
// Returns "" on failure — the coordinates themselves are always stored as well.
async function svReverse(lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
    const d = await res.json();
    if (d && d.display_name) return d.display_name.split(",").slice(0, 4).join(", ").trim();
  } catch { /* fall back to coordinates only */ }
  return "";
}

function SiteVisitTab({ user, users, siteVisits, reload, addNotif }) {
  const isManager = isManagerOrCEO(user.role);
  const [filterUser, setFilterUser] = useState("all");
  const [filterState, setFilterState] = useState("all");
  const [modal, setModal] = useState(null); // { type, visit }
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [openHist, setOpenHist] = useState({});
  const [locBusy, setLocBusy] = useState(false);
  const [locErr, setLocErr] = useState("");
  const locToken = useRef(0); // lets a late GPS answer be ignored after the form was closed
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const newId = () => {
    const n = typeof crypto !== "undefined" && crypto.randomUUID
      ? parseInt(crypto.randomUUID().replace(/-/g, "").slice(0, 12), 16) % 2147483647
      : Math.floor(Math.random() * 2147483647);
    return n || 1;
  };

  const META = {
    visited:     { label: "Visited",       color: COLORS.success },
    overdue:     { label: "Overdue",       color: COLORS.danger },
    today:       { label: "Today",         color: COLORS.warning },
    upcoming:    { label: "Scheduled",     color: "#3b82f6" },
    unscheduled: { label: "Not scheduled", color: COLORS.textMuted },
  };
  const ORDER = { overdue: 0, today: 1, upcoming: 2, unscheduled: 3, visited: 4 };
  const fieldStyle = { border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, fontFamily: "'Inter','DM Sans',sans-serif", resize: "vertical", background: COLORS.card, color: COLORS.text, width: "100%", boxSizing: "border-box" };
  const btnSm = { padding: "6px 12px", fontSize: 12 };

  // Plain function (not a component) so typing never loses focus
  const ta = (label, key, rows, placeholder) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>{label}</label>
      <textarea value={form[key] || ""} onChange={f(key)} rows={rows} placeholder={placeholder} style={fieldStyle} />
    </div>
  );

  const setEntry = (i, k, val) => setForm(p => ({ ...p, entries: p.entries.map((en, idx) => idx === i ? { ...en, [k]: val } : en) }));
  const addEntry = () => setForm(p => ({ ...p, entries: [...(p.entries || []), svEmptyEntry()] }));
  const removeEntry = i => setForm(p => ({ ...p, entries: p.entries.filter((_, idx) => idx !== i) }));
  const taE = (i, label, key, rows, placeholder) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>{label}</label>
      <textarea value={form.entries?.[i]?.[key] || ""} onChange={e => setEntry(i, key, e.target.value)} rows={rows} placeholder={placeholder} style={fieldStyle} />
    </div>
  );

  const nameOf = (uid, fallback) => (users.find(u => Number(u.id) === Number(uid))?.name) || fallback || `#${uid}`;
  const roleOf = uid => users.find(u => Number(u.id) === Number(uid))?.role;
  const sortedUsers = [...users].sort((a, b) => (svRank(a.role) - svRank(b.role)) || String(a.name || "").localeCompare(String(b.name || "")));
  const canAct = v => isManager || Number(v.user_id) === Number(user.id);

  const mine = (siteVisits || [])
    .filter(v => isManager || Number(v.user_id) === Number(user.id))
    .map(v => ({ ...v, _state: svState(v) }));
  const count = s => mine.filter(v => v._state === s).length;

  const filtered = mine.filter(v =>
    (filterUser === "all" || String(v.user_id) === filterUser) &&
    (filterState === "all" || v._state === filterState)
  );
  const groups = {};
  filtered.forEach(v => { (groups[v.user_id] = groups[v.user_id] || []).push(v); });
  const groupIds = Object.keys(groups).sort((a, b) => (svRank(roleOf(a)) - svRank(roleOf(b))) || nameOf(a).localeCompare(nameOf(b)));
  groupIds.forEach(id => groups[id].sort((a, b) =>
    (ORDER[a._state] - ORDER[b._state]) || String(a.scheduled_date || "9999").localeCompare(String(b.scheduled_date || "9999"))
  ));

  async function notifyManagers(msg) {
    const targets = users.filter(u => ["ceo", "manager"].includes(u.role) && Number(u.id) !== Number(user.id));
    for (const t of targets) await addNotif(t.id, msg);
  }
  async function notifyOwnerIfOther(v, msg) {
    if (Number(v.user_id) !== Number(user.id)) await addNotif(v.user_id, msg);
  }
  function failed(res, what) {
    if (res && res.error) { alert(`⚠️ Could not ${what} — the database rejected it:\n\n${res.message || "Unknown error"}`); return true; }
    return false;
  }
  function close() { locToken.current++; setLocBusy(false); setLocErr(""); setModal(null); setForm({}); }

  // Exact GPS position of the person at the moment they report the visit.
  function captureLocation() {
    if (!navigator.geolocation) { setLocErr("This browser/device does not support location."); return; }
    const tok = ++locToken.current;
    setLocBusy(true); setLocErr("");
    navigator.geolocation.getCurrentPosition(async pos => {
      if (tok !== locToken.current) return;
      const lat = pos.coords.latitude.toFixed(6), lng = pos.coords.longitude.toFixed(6);
      const coords = `${lat},${lng}`;
      setForm(p => ({ ...p, loc: { coords, display: "", url: `https://www.google.com/maps?q=${coords}`, acc: Math.round(pos.coords.accuracy || 0) } }));
      setLocBusy(false);
      const display = await svReverse(lat, lng); // address fills in a moment later
      if (tok !== locToken.current) return;
      setForm(p => (p.loc && p.loc.coords === coords ? { ...p, loc: { ...p.loc, display } } : p));
    }, err => {
      if (tok !== locToken.current) return;
      setLocBusy(false);
      setLocErr(err && err.code === 1
        ? "Location permission is blocked. Allow location for this app in your phone/browser settings, then tap Retry."
        : "Could not get your location. Turn on GPS / go to an open area and tap Retry.");
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  function openVisitModal(v) {
    const editing = v.status === "visited";
    const loc = editing && v.visit_location
      ? { coords: String(v.visit_location), display: String(v.visit_location_display || ""), url: v.visit_maps_url || `https://www.google.com/maps?q=${v.visit_location}`, acc: 0 }
      : null;
    setLocErr("");
    setForm({
      visited_date: editing ? String(v.visited_date || today()).slice(0, 10) : today(),
      entries: svEntries(v).length ? svEntries(v) : [svEmptyEntry()],
      loc,
    });
    setModal({ type: "visit", visit: v });
    if (!editing) captureLocation(); // fresh visit: ask for the position straight away
  }

  // ── Actions ──────────────────────────────────────────────
  async function saveSchedule() {
    const v = modal.visit;
    if (!form.date) { alert("Please choose a date"); return; }
    setSaving(true);
    const res = await db.update("site_visits", v.id, {
      scheduled_date: form.date,
      original_date: v.original_date || form.date,
      status: "scheduled",
    });
    setSaving(false);
    if (failed(res, "save the schedule")) return;
    await notifyOwnerIfOther(v, `🏭 Site visit scheduled: ${v.plant_name} on ${svFmt(form.date)}.`);
    close(); await reload();
  }

  async function saveTransfer() {
    const v = modal.visit;
    const reason = (form.reason || "").trim();
    const cur = String(v.scheduled_date || "").slice(0, 10);
    if (!form.date) { alert("Please choose the new date"); return; }
    if (form.date === cur) { alert("The new date is the same as the current date"); return; }
    if (reason.length < 5) { alert("Please give a reason for the transfer (at least a few words)"); return; }
    setSaving(true);
    const log = [...svParseLog(v.transfer_log), { from: cur, to: form.date, reason, by: user.name, at: nowStr() }];
    const res = await db.update("site_visits", v.id, {
      scheduled_date: form.date,
      transfer_count: (Number(v.transfer_count) || 0) + 1,
      transfer_log: JSON.stringify(log),
      status: "scheduled",
    });
    setSaving(false);
    if (failed(res, "transfer the visit")) return;
    const msg = `🏭 Site visit transferred: ${v.user_name || nameOf(v.user_id)} moved ${v.plant_name} from ${svFmt(cur)} to ${svFmt(form.date)}. Reason: ${reason}`;
    await notifyManagers(msg);
    await notifyOwnerIfOther(v, msg);
    close(); await reload();
  }

  async function saveVisit() {
    const v = modal.visit;
    if (!form.visited_date) { alert("Please enter the visit date"); return; }
    if (locBusy) { alert("Still getting your location — please wait a moment"); return; }
    if (!form.loc || !form.loc.coords) { alert("Location is required. Tap \"Get location\" (allow location access) before saving the report."); return; }
    const t = x => String(x || "").trim();
    const all = (form.entries || []).map(e => ({ department: t(e.department), contact: t(e.contact), data: t(e.data), issues: t(e.issues), followup: t(e.followup) }));
    // drop untouched extra blocks (the first block is always kept so the data check below applies to it)
    const kept = all.filter((e, i) => i === 0 || e.department || e.contact || e.data || e.issues || e.followup);
    if (kept.some(e => !e.data)) { alert("Please write the data collected in every department block (or remove the empty one)"); return; }
    if (kept.length > 1 && kept.some(e => !e.department)) { alert("Please enter the department name for each report"); return; }
    const joinField = k => kept.map(e => e[k]).filter(Boolean).join("; ");
    setSaving(true);
    const res = await db.update("site_visits", v.id, {
      status: "visited",
      visited_date: form.visited_date,
      scheduled_date: v.scheduled_date || form.visited_date,
      original_date: v.original_date || v.scheduled_date || form.visited_date,
      report_entries: JSON.stringify(kept),
      visit_location: form.loc.coords,
      visit_location_display: form.loc.display || `${form.loc.coords} (address not available)`,
      visit_maps_url: form.loc.url || `https://www.google.com/maps?q=${form.loc.coords}`,
      // flat copies kept so older screens/exports that only know the single-report columns still show something
      report_data: kept.map(e => (e.department ? `[${e.department}] ` : "") + e.data).join("\n\n"),
      report_contact: joinField("contact"),
      report_issues: joinField("issues"),
      report_followup: joinField("followup"),
    });
    setSaving(false);
    if (failed(res, "save the report")) return;
    if (v.status !== "visited") {
      await notifyManagers(`🏭 Site visit report: ${v.user_name || nameOf(v.user_id)} visited ${v.plant_name} on ${svFmt(form.visited_date)}${kept.length > 1 ? ` (${kept.length} departments)` : ""}.`);
    }
    close(); await reload();
  }

  async function reopenVisit(v) {
    if (!window.confirm(`Mark "${v.plant_name}" as NOT visited again? The report is kept.`)) return;
    const res = await db.update("site_visits", v.id, { status: v.scheduled_date ? "scheduled" : "planned", visited_date: null });
    if (failed(res, "reopen the visit")) return;
    await reload();
  }

  async function addVisit() {
    if (!form.user_id || !(form.plant_name || "").trim()) { alert("Choose an employee and enter the plant name"); return; }
    setSaving(true);
    const u = users.find(x => String(x.id) === String(form.user_id));
    const res = await db.insert("site_visits", {
      id: newId(), user_id: parseInt(form.user_id), user_name: u?.name || "",
      plant_name: form.plant_name.trim(), plan_year: SITE_VISIT_YEAR, status: "planned",
      transfer_count: 0, created_by: user.id, created_at: nowStr(),
    });
    setSaving(false);
    if (failed(res, "add the plant")) return;
    close(); await reload();
  }

  async function deleteVisit(v) {
    if (!window.confirm(`Delete "${v.plant_name}" for ${v.user_name || nameOf(v.user_id)}? This also deletes its report.`)) return;
    await db.delete("site_visits", v.id);
    await reload();
  }

  // ── Render ───────────────────────────────────────────────
  const statCards = [
    { key: "all",         label: "Total plants",  value: mine.length,        color: COLORS.primary },
    { key: "visited",     label: "Visited",       value: count("visited"),   color: COLORS.success },
    { key: "overdue",     label: "Overdue",       value: count("overdue"),   color: COLORS.danger },
    { key: "unscheduled", label: "Not scheduled", value: count("unscheduled"), color: COLORS.textMuted },
  ];
  const chips = [["all", "All Visits"], ["overdue", "Overdue"], ["today", "Today"], ["upcoming", "Scheduled"], ["unscheduled", "Not scheduled"], ["visited", "Visited"]];
  const mv = modal?.visit;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Site Visits <span style={{ fontSize: 14, fontWeight: 500, color: COLORS.textMuted }}>({SITE_VISIT_YEAR})</span></h1>
          <p style={{ margin: "4px 0 0", color: COLORS.textMuted, fontSize: 13 }}>
            {isManager ? "Team plan — schedule, transfer and review customer site visits" : "Your customer site visits — one per week, any day that suits"}
          </p>
        </div>
        {isManager && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn onClick={() => { setForm({ user_id: "", plant_name: "" }); setModal({ type: "add" }); }}>+ Add Plant</Btn>
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 16 }} className="four-col">
        {statCards.map(c => (
          <Card key={c.key} onClick={() => setFilterState(c.key)} style={{ cursor: "pointer", padding: "14px 16px", outline: filterState === c.key ? `2px solid ${c.color}` : "none" }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: c.color }}>{c.value}</div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>{c.label}</div>
          </Card>
        ))}
      </div>

      <div className="sv-filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        {/* Phone: status shows as a dropdown (below) instead of chips */}
        <select className="sv-state-select" value={filterState} onChange={e => setFilterState(e.target.value)} style={{ ...fieldStyle, width: "auto", padding: "6px 10px", fontSize: 12 }}>
          {chips.map(([k, l]) => <option key={k} value={k}>{`${l} (${k === "all" ? mine.length : count(k)})`}</option>)}
        </select>
        {chips.map(([k, l]) => (
          <button key={k} className="sv-chip" onClick={() => setFilterState(k)} style={{ padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif", border: `1px solid ${filterState === k ? COLORS.primary : COLORS.border}`, background: filterState === k ? COLORS.primaryBg : "transparent", color: filterState === k ? COLORS.primary : COLORS.textMuted }}>{l}</button>
        ))}
        {isManager && (
          <select className="sv-user-select" value={filterUser} onChange={e => setFilterUser(e.target.value)} style={{ ...fieldStyle, width: "auto", padding: "6px 10px", fontSize: 12, marginLeft: "auto" }}>
            <option value="all">All employees</option>
            {sortedUsers.filter(u => (siteVisits || []).some(v => Number(v.user_id) === Number(u.id))).map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </select>
        )}
      </div>

      {groupIds.length === 0 && (
        <Card>
          <EmptyState icon="🏭" title={mine.length ? "No visits match this filter" : "No site visits planned yet"}
            subtitle={mine.length ? "Try another filter." : isManager ? "Use + Add Plant to add the plants for each employee." : "Your manager will assign your plants."} />
        </Card>
      )}

      {groupIds.map(uid => {
        const all = mine.filter(v => String(v.user_id) === uid);
        const done = all.filter(v => v._state === "visited").length;
        return (
          <Card key={uid} className="sv-group" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Avatar initials={(nameOf(uid, all[0]?.user_name) || "?").slice(0, 2).toUpperCase()} size={34} photo={getPhoto(uid)} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{nameOf(uid, all[0]?.user_name)}</div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted }}>{ROLE_LABELS[roleOf(uid)] ? `${ROLE_LABELS[roleOf(uid)]} · ` : ""}{done} of {all.length} visited</div>
                </div>
              </div>
              <div style={{ width: 120, height: 6, borderRadius: 4, background: COLORS.border, overflow: "hidden" }}>
                <div style={{ width: `${all.length ? (done / all.length) * 100 : 0}%`, height: "100%", background: COLORS.success }} />
              </div>
            </div>

            {groups[uid].map(v => {
              const m = META[v._state];
              const log = svParseLog(v.transfer_log);
              const tc = Number(v.transfer_count) || 0;
              return (
                <div key={v.id} className="sv-visit" style={{ borderTop: `1px solid ${COLORS.border}`, padding: "12px 0" }}>
                  <div className="sv-row" style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
                    <div className="sv-info" style={{ minWidth: 0, flex: "1 1 220px" }}>
                      <div className="sv-title" style={{ fontWeight: 600, fontSize: 14 }}>{v.plant_name}</div>
                      <div className="sv-meta" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 4, fontSize: 12, color: COLORS.textMuted }}>
                        <span className="sv-badge-top"><Badge label={m.label} color={m.color} /></span>
                        {v._state === "visited"
                          ? <span>Visited {svFmt(v.visited_date)}{svEntries(v).length > 1 ? ` · ${svEntries(v).length} departments` : ""}{v.visit_location ? <> · <a href={v.visit_maps_url || `https://www.google.com/maps?q=${v.visit_location}`} target="_blank" rel="noreferrer" style={{ color: COLORS.primary }}>📍 Map</a></> : null}</span>
                          : <span>📅 {v.scheduled_date ? svFmt(v.scheduled_date) : "No date set"}</span>}
                        {tc > 0 && (
                          <button onClick={() => setOpenHist(p => ({ ...p, [v.id]: !p[v.id] }))} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: COLORS.warning, fontSize: 12, fontWeight: 600, fontFamily: "'Inter',sans-serif" }}>
                            ↻ Transferred {tc}× {openHist[v.id] ? "▴" : "▾"}
                          </button>
                        )}
                      </div>
                    </div>
                    {canAct(v) && (
                      <div className="sv-actions" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <span className="sv-badge-actions"><Badge label={m.label} color={m.color} /></span>
                        {v._state === "visited" ? (<>
                          <Btn variant="ghost" style={btnSm} onClick={() => setModal({ type: "view", visit: v })}>📄 Report</Btn>
                          <Btn variant="ghost" style={btnSm} onClick={() => openVisitModal(v)}>Edit</Btn>
                          {isManager && <Btn variant="ghost" style={btnSm} onClick={() => reopenVisit(v)}>Reopen</Btn>}
                        </>) : (<>
                          {v._state === "unscheduled"
                            ? <Btn variant="info" style={btnSm} onClick={() => { setForm({ date: svNextSunday() }); setModal({ type: "schedule", visit: v }); }}>📅 Schedule</Btn>
                            : <Btn variant="warning" style={btnSm} onClick={() => { setForm({ date: "", reason: "" }); setModal({ type: "transfer", visit: v }); }}>↻ Transfer</Btn>}
                          <Btn style={btnSm} onClick={() => openVisitModal(v)}>✓ Mark Visited</Btn>
                        </>)}
                        {isManager && <Btn variant="ghost" style={{ ...btnSm, color: COLORS.danger }} onClick={() => deleteVisit(v)}>🗑</Btn>}
                      </div>
                    )}
                  </div>

                  {tc > 0 && openHist[v.id] && (
                    <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 8, background: COLORS.bg, fontSize: 12, color: COLORS.textMuted, textAlign: "left" }}>
                      {log.map((l, i) => (
                        <div key={i} style={{ padding: "4px 0", borderTop: i ? `1px dashed ${COLORS.border}` : "none" }}>
                          <b style={{ color: COLORS.text }}>{svFmt(l.from)} → {svFmt(l.to)}</b> · {l.reason}
                          <div style={{ fontSize: 11, opacity: 0.8 }}>by {l.by} · {l.at}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
        );
      })}

      {/* Schedule */}
      <Modal open={modal?.type === "schedule"} onClose={close} title="Schedule visit" subtitle={mv?.plant_name}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Input label="Visit date" type="date" value={form.date || ""} onChange={f("date")} />
          <div><Btn variant="ghost" style={btnSm} onClick={() => setForm(p => ({ ...p, date: svNextSunday() }))}>Next Sunday</Btn></div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn variant="ghost" onClick={close}>Cancel</Btn>
            <Btn onClick={saveSchedule} disabled={saving}>{saving ? "Saving…" : "Save"}</Btn>
          </div>
        </div>
      </Modal>

      {/* Transfer */}
      <Modal open={modal?.type === "transfer"} onClose={close} title="Transfer visit" subtitle={mv ? `${mv.plant_name} — currently ${svFmt(mv.scheduled_date)}` : ""}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Input label="New date" type="date" value={form.date || ""} onChange={f("date")} />
          <div><Btn variant="ghost" style={btnSm} onClick={() => setForm(p => ({ ...p, date: svNextSunday() }))}>Next Sunday</Btn></div>
          {ta("Reason for transfer *", "reason", 3, "e.g. Plant under shutdown, meeting rescheduled by customer…")}
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn variant="ghost" onClick={close}>Cancel</Btn>
            <Btn variant="warning" onClick={saveTransfer} disabled={saving}>{saving ? "Saving…" : "Transfer"}</Btn>
          </div>
        </div>
      </Modal>

      {/* Mark visited + report (one block per department) */}
      <Modal open={modal?.type === "visit"} onClose={close} title={mv?.status === "visited" ? "Edit visit report" : "Mark as visited"} subtitle={mv?.plant_name}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Input label="Date visited" type="date" value={form.visited_date || ""} onChange={f("visited_date")} />
          <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 10, border: `1px solid ${form.loc ? COLORS.success : COLORS.border}`, background: COLORS.bg }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>📍 Visit location *</div>
              <Btn variant="ghost" style={btnSm} onClick={captureLocation} disabled={locBusy}>{locBusy ? "Locating…" : locErr ? "Retry" : form.loc ? "↻ Refresh" : "Get location"}</Btn>
            </div>
            {locBusy && !form.loc && <div style={{ fontSize: 12, color: COLORS.textMuted }}>Getting your exact location… tap Allow if your phone asks.</div>}
            {locErr && <div style={{ fontSize: 12, color: COLORS.danger }}>{locErr}</div>}
            {!form.loc && !locBusy && !locErr && <div style={{ fontSize: 12, color: COLORS.textMuted }}>Location is required to save the report.</div>}
            {form.loc && (
              <div style={{ fontSize: 13 }}>
                <div>{form.loc.display || "Finding address…"}</div>
                <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>
                  {form.loc.coords}{form.loc.acc ? ` · ±${form.loc.acc} m` : ""} · <a href={form.loc.url} target="_blank" rel="noreferrer" style={{ color: COLORS.primary }}>Open map</a>
                </div>
              </div>
            )}
          </div>
          {(form.entries || []).map((en, i, arr) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 10, border: `1px solid ${COLORS.border}`, background: COLORS.bg }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: COLORS.primary }}>Department {i + 1}</div>
                {arr.length > 1 && (
                  <button onClick={() => removeEntry(i)} style={{ background: "none", border: "none", cursor: "pointer", color: COLORS.danger, fontSize: 12, fontWeight: 600, fontFamily: "'Inter',sans-serif" }}>✕ Remove</button>
                )}
              </div>
              <Input label={arr.length > 1 ? "Department *" : "Department"} value={en.department || ""} onChange={e => setEntry(i, "department", e.target.value)} placeholder="e.g. Mechanical, Electrical, Store, Procurement" />
              {taE(i, "Data collected *", "data", 4, "Readings, equipment status, spares in use, requirements, competitor info…")}
              <Input label="Person met (name / designation)" value={en.contact || ""} onChange={e => setEntry(i, "contact", e.target.value)} placeholder="e.g. Eng. Rahman, Manager (Maintenance)" />
              {taE(i, "Issues / opportunities", "issues", 2, "Anything the customer raised")}
              {taE(i, "Follow-up action", "followup", 2, "What needs to be done next")}
            </div>
          ))}
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <Btn variant="ghost" onClick={addEntry}>+ Add Department</Btn>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn variant="ghost" onClick={close}>Cancel</Btn>
              <Btn onClick={saveVisit} disabled={saving || locBusy || !form.loc}>{saving ? "Saving…" : "Save report"}</Btn>
            </div>
          </div>
        </div>
      </Modal>

      {/* View report */}
      <Modal open={modal?.type === "view"} onClose={close} title="Visit report" subtitle={mv ? `${mv.plant_name} · ${svFmt(mv.visited_date)}` : ""}>
        {mv && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 14 }}>
            <div>
              <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 2 }}>Visited by</div>
              <div>{mv.user_name || nameOf(mv.user_id)}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 2 }}>📍 Location</div>
              {mv.visit_location ? (<>
                <div>{mv.visit_location_display || mv.visit_location}</div>
                <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>
                  {mv.visit_location} · <a href={mv.visit_maps_url || `https://www.google.com/maps?q=${mv.visit_location}`} target="_blank" rel="noreferrer" style={{ color: COLORS.primary }}>Open in Google Maps</a>
                </div>
              </>) : <div style={{ color: COLORS.textMuted }}>Not recorded (report saved before location was required)</div>}
            </div>
            {svEntries(mv).length === 0 && <div style={{ color: COLORS.textMuted }}>No report details were saved.</div>}
            {svEntries(mv).map((en, i, arr) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 10, border: `1px solid ${COLORS.border}`, background: COLORS.bg }}>
                {(arr.length > 1 || en.department) && <div style={{ fontWeight: 700, fontSize: 13, color: COLORS.primary }}>{en.department || `Department ${i + 1}`}</div>}
                {[["Data collected", en.data], ["Person met", en.contact], ["Issues / opportunities", en.issues], ["Follow-up action", en.followup]].map(([l, val]) => (
                  <div key={l}>
                    <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 2 }}>{l}</div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{String(val ?? "").trim() || "—"}</div>
                  </div>
                ))}
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "flex-end" }}><Btn variant="ghost" onClick={close}>Close</Btn></div>
          </div>
        )}
      </Modal>

      {/* Add plant (manager) */}
      <Modal open={modal?.type === "add"} onClose={close} title="Add plant" subtitle={`Plan ${SITE_VISIT_YEAR}`}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Select label="Employee" value={form.user_id || ""} onChange={f("user_id")}
            options={[{ value: "", label: "Select employee…" }, ...sortedUsers.map(u => ({ value: String(u.id), label: `${u.name}${ROLE_LABELS[u.role] ? ` (${ROLE_LABELS[u.role]})` : ""}` }))]} />
          <Input label="Plant name" value={form.plant_name || ""} onChange={f("plant_name")} placeholder="e.g. Haripur (EGCB)" />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn variant="ghost" onClick={close}>Cancel</Btn>
            <Btn onClick={addVisit} disabled={saving}>{saving ? "Saving…" : "Add"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function LeavesTab({ user, users, leaves, reload, addNotif }) {
  const isManager = isManagerOrCEO(user.role);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterUser, setFilterUser] = useState("all");
  const emptyForm = { leave_type: "annual", from_date: today(), to_date: today(), reason: "" };
  const [form, setForm] = useState(emptyForm);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const myLeaves = leaves.filter(l => Number(l.user_id) === Number(user.id));
  const allLeaves = isManager ? leaves : myLeaves;
  const filtered = filterUser === "all" ? allLeaves : allLeaves.filter(l => String(l.user_id) === filterUser);

  const statusColor = { pending: COLORS.warning, approved: COLORS.success, rejected: COLORS.danger };
  const leaveTypeColor = { annual: "#2563eb", paid: COLORS.primary, sick: COLORS.danger, unpaid: COLORS.warning };

  function getDays(from, to) {
    if (!from || !to) return 0;
    const diff = (new Date(to) - new Date(from)) / 86400000;
    return Math.max(0, Math.round(diff) + 1);
  }

  async function applyLeave() {
    if (!form.from_date || !form.to_date || !form.reason) { alert("All fields are required"); return; }
    if (new Date(form.to_date) < new Date(form.from_date)) { alert("End date must be after start date"); return; }
    setSaving(true);
    const res = await db.insert("leaves", {
      id: typeof crypto !== "undefined" && crypto.randomUUID
        ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
        : Math.floor(Math.random() * 2147483647),
      user_id: user.id, user_name: user.name,
      leave_type: form.leave_type, from_date: form.from_date, to_date: form.to_date,
      reason: form.reason, status: "pending", applied_at: today()
    });
    setSaving(false);
    if (res && res.error) {
      alert(`⚠️ Could not submit — the database rejected it:\n\n${res.message || "Unknown error"}`);
      return;
    }
    // Notify manager/CEO
    const mgr = users.find(u => u.role === "ceo") || users.find(u => u.role === "manager");
    if (mgr) await addNotif(mgr.id, `🌿 Leave request from ${user.name}: ${form.leave_type} (${form.from_date} – ${form.to_date})`);
    setForm(emptyForm); setShowModal(false);
    await reload();
  }

  async function approve(l) {
    const res = await db.update("leaves", l.id, { status: "approved" });
    if (res && res.error) { alert(`⚠️ Could not approve — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await addNotif(l.user_id, `✅ Your ${l.leave_type} leave (${l.from_date} – ${l.to_date}) was approved.`);
    await reload();
  }

  async function reject(l) {
    const res = await db.update("leaves", l.id, { status: "rejected" });
    if (res && res.error) { alert(`⚠️ Could not reject — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await addNotif(l.user_id, `❌ Your ${l.leave_type} leave (${l.from_date} – ${l.to_date}) was rejected.`);
    await reload();
  }

  async function deleteLeave(id) {
    const res = await db.delete("leaves", id);
    if (res && res.error) { alert(`⚠️ Could not delete — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await reload();
  }

  const pendingCount = leaves.filter(l => l.status === "pending").length;
  const myApproved = myLeaves.filter(l => l.status === "approved");

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:12 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>Leave Management</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>
            {isManager ? `${pendingCount} pending approval` : "Apply and track your leaves"}
          </p>
        </div>
        <Btn onClick={()=>{ setForm(emptyForm); setShowModal(true); }}>+ Apply Leave</Btn>
      </div>

      {/* Summary Cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:20 }} className="four-col">
        {[
          { label:"Annual Leave",  taken: myApproved.filter(l=>l.leave_type==="annual").length, total:30, color:"#2563eb" },
          { label:"Paid Leave",    taken: myApproved.filter(l=>l.leave_type==="paid").length,   total:30, color:COLORS.primary },
          { label:"Sick Leave",    taken: myApproved.filter(l=>l.leave_type==="sick").length,   total:14, color:COLORS.danger },
          { label:"Unpaid Leave",  taken: myApproved.filter(l=>l.leave_type==="unpaid").length, total:30, color:COLORS.warning },
        ].map(s => (
          <Card key={s.label} style={{ padding:"16px 18px", borderLeft:`4px solid ${s.color}` }}>
            <div style={{ fontSize:12, color:COLORS.textMuted, marginBottom:4 }}>{s.label}</div>
            <div style={{ fontSize:24, fontWeight:700, color:s.color }}>{s.taken} <span style={{ fontSize:14, fontWeight:400, color:COLORS.textMuted }}>/ {s.total} days</span></div>
            <div style={{ background:COLORS.border, borderRadius:99, height:4, marginTop:8, overflow:"hidden" }}>
              <div style={{ width:`${Math.min(100,(s.taken/s.total)*100)}%`, height:"100%", background:s.color, borderRadius:99 }}/>
            </div>
          </Card>
        ))}
      </div>

      {/* Filters */}
      {isManager && (
        <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap" }}>
          <select value={filterUser} onChange={e=>setFilterUser(e.target.value)}
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
            <option value="all">All Employees</option>
            {users.map(u=><option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </select>
        </div>
      )}

      {/* Pending approvals for manager */}
      {isManager && filtered.filter(l=>l.status==="pending").length > 0 && (
        <Card style={{ marginBottom:16, border:`1px solid ${COLORS.warning}44`, background:COLORS.warningBg }}>
          <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700, color:COLORS.warning }}>⏳ Pending Approvals ({filtered.filter(l=>l.status==="pending").length})</h3>
          {filtered.filter(l=>l.status==="pending").map(l => {
            const u = users.find(u=>Number(u.id)===Number(l.user_id));
            return (
              <div key={l.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 0", borderBottom:`1px solid ${COLORS.border}`, flexWrap:"wrap" }}>
                <Avatar initials={u?.avatar||"?"} size={36} color={roleColor(u?.role)} photo={getPhoto(l.user_id)}/>
                <div style={{ flex:1, minWidth:180 }}>
                  <div style={{ fontWeight:600 }}>{u?.name || l.user_name} — <span style={{ color:leaveTypeColor[l.leave_type]||COLORS.primary, textTransform:"capitalize" }}>{l.leave_type} Leave</span></div>
                  <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:2 }}>{l.from_date} → {l.to_date} · {getDays(l.from_date,l.to_date)} day(s)</div>
                  <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:2, fontStyle:"italic" }}>"{l.reason}"</div>
                </div>
                <div style={{ display:"flex", gap:8 }}>
                  <AsyncBtn onClick={()=>approve(l)} style={{ padding:"6px 16px", fontSize:12 }}>✓ Approve</AsyncBtn>
                  <AsyncBtn onClick={()=>reject(l)} variant="danger" style={{ padding:"6px 16px", fontSize:12 }}>✗ Reject</AsyncBtn>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* All leaves table */}
      <Card>
        <h3 style={{ margin:"0 0 14px", fontSize:15, fontWeight:700 }}>{isManager ? "All Leave Requests" : "My Leave History"}</h3>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13, minWidth:600 }}>
            <thead>
              <tr style={{ background:COLORS.bg }}>
                {[...(isManager?["Employee"]:[]), "Leave Type","From","To","Days","Reason","Applied On","Status","Actions"].map(h=>(
                  <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...filtered].reverse().map(l => {
                const u = users.find(u=>Number(u.id)===Number(l.user_id));
                const sc = statusColor[l.status]||COLORS.textMuted;
                const tc = leaveTypeColor[l.leave_type]||COLORS.primary;
                return (
                  <tr key={l.id} style={{ borderBottom:`1px solid ${COLORS.border}` }}>
                    {isManager && (
                      <td style={{ padding:"10px 12px" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                          <Avatar initials={u?.avatar||"?"} size={26} color={roleColor(u?.role)} photo={getPhoto(l.user_id)}/>
                          <span style={{ fontWeight:500, fontSize:12 }}>{u?.name || l.user_name}</span>
                        </div>
                      </td>
                    )}
                    <td style={{ padding:"10px 12px" }}>
                      <span style={{ background:tc+"18", color:tc, fontSize:11, fontWeight:700, padding:"2px 8px", borderRadius:20, border:`1px solid ${tc}33`, textTransform:"capitalize" }}>{l.leave_type}</span>
                    </td>
                    <td style={{ padding:"10px 12px", fontWeight:500 }}>{l.from_date}</td>
                    <td style={{ padding:"10px 12px", fontWeight:500 }}>{l.to_date}</td>
                    <td style={{ padding:"10px 12px", fontWeight:700, color:COLORS.info }}>{getDays(l.from_date,l.to_date)}</td>
                    <td style={{ padding:"10px 12px", color:COLORS.textMuted, maxWidth:200, wordBreak:"break-word" }}>{l.reason}</td>
                    <td style={{ padding:"10px 12px", color:COLORS.textMuted, fontSize:12 }}>{l.applied_at||"—"}</td>
                    <td style={{ padding:"10px 12px" }}>
                      <span style={{ background:sc+"18", color:sc, fontSize:11, fontWeight:700, padding:"3px 9px", borderRadius:20, border:`1px solid ${sc}33`, textTransform:"capitalize" }}>{l.status}</span>
                    </td>
                    <td style={{ padding:"10px 12px" }}>
                      <div style={{ display:"flex", gap:4 }}>
                        {isManager && l.status==="pending" && (
                          <><button onClick={()=>approve(l)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, color:COLORS.success }} title="Approve">✓</button>
                            <button onClick={()=>reject(l)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, color:COLORS.danger }} title="Reject">✗</button></>
                        )}
                        {(isManager || (Number(l.user_id)===Number(user.id) && l.status==="pending")) && (
                          <button onClick={()=>deleteLeave(l.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, color:COLORS.textMuted }} title="Delete">🗑️</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length===0 && (
                <tr><td colSpan={10}><EmptyState icon="🌿" title="No leave records" subtitle="Applied leave requests will show up here."/></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Apply Leave Modal */}
      <Modal open={showModal} onClose={()=>setShowModal(false)} title="🌿 Apply for Leave" width={480}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <Select label="Leave Type" value={form.leave_type} onChange={f("leave_type")} options={[
            { value:"annual", label:"Annual Leave (30 days/year)" },
            { value:"paid",   label:"Paid Leave (30 days/year)" },
            { value:"sick",   label:"Sick Leave (14 days/year)" },
            { value:"unpaid", label:"Unpaid Leave" },
          ]}/>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }} className="two-col">
            <Input label="From Date" type="date" value={form.from_date} onChange={f("from_date")}/>
            <Input label="To Date" type="date" value={form.to_date} onChange={f("to_date")}/>
          </div>
          {form.from_date && form.to_date && (
            <div style={{ background:COLORS.primaryBg, borderRadius:8, padding:"8px 14px", fontSize:13, color:COLORS.primary, fontWeight:600 }}>
              📅 {getDays(form.from_date,form.to_date)} day(s) requested
            </div>
          )}
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Reason *</label>
            <textarea value={form.reason} onChange={f("reason")} rows={3}
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
              placeholder="Explain why you need this leave..."/>
          </div>
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <Btn onClick={()=>setShowModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={applyLeave} disabled={saving}>{saving?"Submitting…":"Submit Application"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ProfileTab({ user, users, profiles, reload }) {
  const isMgrOrCEO = isManagerOrCEO(user.role);
  const [selectedUserId, setSelectedUserId] = useState(String(user.id));
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const fileInputRef = useRef();

  // All users can view; manager/CEO can switch between users
  const viewUserId = isMgrOrCEO ? selectedUserId : String(user.id);
  const viewUser = users.find(u => String(u.id) === viewUserId) || user;
  const profile = (profiles||[]).find(p => String(p.user_id) === viewUserId) || {};
  const canEdit = isMgrOrCEO; // only manager/CEO can edit profile fields
  const isOwnProfile = String(viewUserId) === String(user.id);
  const canUploadPhoto = isOwnProfile || isMgrOrCEO; // own photo OR manager/CEO can upload for anyone

  const FIELDS = [
    { key:"full_name",       label:"Full Name",                 type:"text" },
    { key:"date_of_birth",   label:"Date of Birth",             type:"date" },
    { key:"nid_no",          label:"NID No.",                   type:"text" },
    { key:"bank_account",    label:"Salary Bank Account No.",   type:"text" },
    { key:"joining_date",    label:"Joining Date",              type:"date" },
    { key:"university",      label:"University Name",           type:"text" },
    { key:"college",         label:"College / Institute Name",  type:"text" },
    { key:"father_name",     label:"Father Name",               type:"text" },
    { key:"mother_name",     label:"Mother Name",               type:"text" },
    { key:"guardian_contact",label:"Guardian Contact Number",   type:"tel"  },
    { key:"present_address", label:"Present Address",           type:"textarea" },
    { key:"permanent_address",label:"Permanent Address",        type:"textarea" },
  ];

  const [form, setForm] = useState({});
  const [edited, setEdited] = useState(false);

  // Load profile into form when user changes
  useEffect(() => {
    const p = (profiles||[]).find(p => String(p.user_id) === viewUserId) || {};
    const f = {};
    const fieldKeys = ["full_name","date_of_birth","nid_no","bank_account","joining_date","university","college","father_name","mother_name","guardian_contact","present_address","permanent_address"];
    fieldKeys.forEach(key => { f[key] = p[key] || ""; });
    setForm(f); setEdited(false);
  }, [viewUserId, profiles.length]);

  function handleChange(key, val) {
    setForm(f => ({ ...f, [key]: val }));
    setEdited(true);
  }

  async function saveProfile() {
    setSaving(true);
    const existing = profiles.find(p => String(p.user_id) === viewUserId);
    const data = { ...form, user_id: parseInt(viewUserId), updated_at: new Date().toISOString() };
    if (existing) {
      await fetch(`${API_BASE}?table=user_profiles&user_id=eq.${viewUserId}&apikey=${API_KEY}`, {
        method:"PATCH",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify(data)
      });
    } else {
      await fetch(`${API_BASE}?table=user_profiles&apikey=${API_KEY}`, {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify(data)
      });
    }
    await reload(); setSaving(false); setEdited(false);
  }

  async function uploadPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024) { alert("Photo must be under 5KB. Please choose a smaller image or compress it first."); return; }
    setPhotoUploading(true);
    // Compress to max 5KB: resize to small canvas then reduce quality
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      // Scale down to max 80px width for tiny file size
      const maxDim = 80;
      const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL("image/jpeg", 0.4);
      const targetId = viewUserId;
      const existing = (profiles||[]).find(p => String(p.user_id) === String(targetId));
      if (existing) {
        await fetch(`${API_BASE}?table=user_profiles&user_id=eq.${targetId}&apikey=${API_KEY}`, {
          method:"PATCH",
          headers:{ "Content-Type":"application/json" },
          body: JSON.stringify({ photo: base64, user_id: parseInt(targetId), updated_at: new Date().toISOString() })
        });
      } else {
        await fetch(`${API_BASE}?table=user_profiles&apikey=${API_KEY}`, {
          method:"POST",
          headers:{ "Content-Type":"application/json" },
          body: JSON.stringify({ photo: base64, user_id: parseInt(targetId), updated_at: new Date().toISOString() })
        });
      }
      await reload(); setPhotoUploading(false);
    };
    img.src = url;
  }

  const ownProfile = (profiles||[]).find(p => String(p.user_id) === String(user.id)) || {};

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:12 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>Employee Profiles</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>
            {canEdit ? "View and edit employee information" : "Your profile information"}
          </p>
        </div>
        {isMgrOrCEO && (
          <select value={selectedUserId} onChange={e=>setSelectedUserId(e.target.value)}
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 14px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", minWidth:200 }}>
            {users.map(u=><option key={u.id} value={String(u.id)}>{u.name} ({u.role})</option>)}
          </select>
        )}
      </div>

      <div className="two-col" style={{ display:"grid", gridTemplateColumns:"260px 1fr", gap:16 }}>
        {/* Left: Photo + basic info */}
        <div>
          <Card style={{ padding:"24px", textAlign:"center", marginBottom:14 }}>
            {/* Profile photo */}
            <div style={{ position:"relative", display:"inline-block", marginBottom:14 }}>
              {((profiles||[]).find(p=>String(p.user_id)===viewUserId)?.photo) ? (
                <img src={(profiles||[]).find(p=>String(p.user_id)===viewUserId).photo} alt="Profile"
                  style={{ width:110, height:110, borderRadius:"50%", objectFit:"cover", border:`3px solid ${roleColor(viewUser.role)}` }}/>
              ) : (
                <div style={{ width:110, height:110, borderRadius:"50%", background:roleColor(viewUser.role)+"22", border:`3px solid ${roleColor(viewUser.role)}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:36, fontWeight:700, color:roleColor(viewUser.role), margin:"0 auto" }}>
                  {viewUser.avatar}
                </div>
              )}
              {/* Own profile or Manager/CEO can upload photo */}
              {canUploadPhoto && (
                <button onClick={()=>fileInputRef.current?.click()}
                  style={{ position:"absolute", bottom:4, right:4, background:COLORS.primary, border:"2px solid #fff", borderRadius:"50%", width:28, height:28, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13 }}>
                  📷
                </button>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display:"none" }} onChange={uploadPhoto}/>
            {photoUploading && <div style={{ fontSize:12, color:COLORS.textMuted }}>Uploading…</div>}
            <div style={{ fontSize:16, fontWeight:700, marginTop:4 }}>{viewUser.name}</div>
            <div style={{ marginTop:6 }}>
              <Badge label={displayTitle(viewUser)} color={roleColor(viewUser.role)}/>
            </div>
            <div style={{ marginTop:6 }}>
              <Badge label={viewUser.shift ? (viewUser.shift.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase())+" Shift") : "Morning Shift"} color={COLORS.info}/>
            </div>
            {canUploadPhoto && <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8 }}>
              {isOwnProfile ? "Click 📷 to update your photo" : "Click 📷 to upload photo for this employee"}
            </div>}
          </Card>

          {/* Quick info card */}
          <Card style={{ padding:"16px" }}>
            <div style={{ fontSize:13, fontWeight:700, marginBottom:10, color:COLORS.textMuted, textTransform:"uppercase", letterSpacing:"0.5px" }}>Quick Info</div>
            {[
              { label:"Username", value:viewUser.username },
              { label:"Joining Date", value:form.joining_date || "—" },
              { label:"Date of Birth", value:form.date_of_birth || "—" },
              { label:"NID No.", value:form.nid_no || "—" },
              { label:"Bank Account", value:form.bank_account || "—" },
            ].map(i => (
              <div key={i.label} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:`1px solid ${COLORS.border}`, fontSize:12 }}>
                <span style={{ color:COLORS.textMuted, fontWeight:500 }}>{i.label}</span>
                <span style={{ fontWeight:600, textAlign:"right", maxWidth:"55%" }}>{i.value}</span>
              </div>
            ))}
          </Card>
        </div>

        {/* Right: Editable fields */}
        <div>
          <Card>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18 }}>
              <h3 style={{ margin:0, fontSize:15, fontWeight:700 }}>Profile Information</h3>
              {!canEdit && <Badge label="View Only" color={COLORS.textMuted}/>}
            </div>

            {!canEdit && (
              <div style={{ background:COLORS.infoBg, border:`1px solid ${COLORS.info}44`, borderRadius:8, padding:"10px 14px", fontSize:12, color:COLORS.info, marginBottom:16 }}>
                ℹ️ This is your profile information. Only Manager or CEO can edit these details. You can update your profile photo from the left panel.
              </div>
            )}

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
              {FIELDS.map(field => (
                <div key={field.key} style={{ gridColumn: field.type==="textarea" ? "1 / -1" : "auto", display:"flex", flexDirection:"column", gap:5 }}>
                  <label style={{ fontSize:12, fontWeight:600, color:COLORS.textMuted }}>{field.label}</label>
                  {field.type === "textarea" ? (
                    <textarea value={form[field.key]||""} onChange={e=>handleChange(field.key,e.target.value)}
                      disabled={!canEdit} rows={2}
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
                      placeholder={canEdit ? `Enter ${field.label.toLowerCase()}…` : "—"}/>
                  ) : (
                    <input type={field.type} value={form[field.key]||""} onChange={e=>handleChange(field.key,e.target.value)}
                      disabled={!canEdit}
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", background:COLORS.card, color:COLORS.text, width:"100%" }}
                      placeholder={canEdit ? `Enter ${field.label.toLowerCase()}…` : "—"}/>
                  )}
                </div>
              ))}
            </div>

            {canEdit && edited && (
              <div style={{ display:"flex", gap:10, marginTop:18, justifyContent:"flex-end" }}>
                <Btn onClick={()=>{ const p=profiles.find(p=>String(p.user_id)===viewUserId)||{}; const f={}; FIELDS.forEach(fi=>{ f[fi.key]=p[fi.key]||""; }); setForm(f); setEdited(false); }} variant="ghost">Cancel</Btn>
                <Btn onClick={saveProfile} disabled={saving}>{saving?"Saving…":"💾 Save Profile"}</Btn>
              </div>
            )}

            {canEdit && !edited && (
              <div style={{ marginTop:14, fontSize:12, color:COLORS.textMuted, textAlign:"right" }}>
                {profiles.find(p=>String(p.user_id)===viewUserId)?.updated_at
                  ? `Last updated: ${new Date(profiles.find(p=>String(p.user_id)===viewUserId).updated_at).toLocaleDateString()}`
                  : "No profile data saved yet"}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}



// true for 0 and any number/numeric string; false for null/undefined/""
const hasNum = v => v !== null && v !== undefined && v !== "" && !isNaN(Number(v));

function DatabaseTab({ user, companies, reload }) {
  const canEdit = isManagerOrCEO(user.role);
  // Everyone can ADD entries. Editing/deleting stays with managers/CEO, plus the person who created that entry.
  const canModify = c => canEdit || (c.created_by != null && Number(c.created_by) === Number(user.id));
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [activeView, setActiveView] = useState("list"); // "list" | "input"
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    entity_type:"Client", company_name:"", phone:"", email:"",
    website:"", country:"", address:"", products:"", note:""
  };
  const [form, setForm] = useState(emptyForm);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const ENTITY_TYPES = ["Client","Manufacturer","Supplier","Distributor","Partner","Other"];

  const typeColors = {
    Client:"#2563eb", Manufacturer:"#a8cc1f", Supplier:"#16a34a",
    Distributor:"#d97706", Partner:"#0891b2", Other:"#64748b"
  };

  // Filter companies
  const filtered = (companies||[]).filter(c => {
    const matchType = filterType === "all" || c.entity_type === filterType;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      String(c.company_name??"").toLowerCase().includes(q) ||
      String(c.phone??"").toLowerCase().includes(q) ||
      String(c.email??"").toLowerCase().includes(q) ||
      String(c.country??"").toLowerCase().includes(q) ||
      String(c.products??"").toLowerCase().includes(q) ||
      String(c.address??"").toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  // Count by type
  const counts = {};
  ENTITY_TYPES.forEach(t => { counts[t] = (companies||[]).filter(c=>c.entity_type===t).length; });

  function openNew() {
    setForm(emptyForm); setEditId(null); setShowModal(true);
  }
  function openEdit(c) {
    setForm({ entity_type:c.entity_type||"Client", company_name:c.company_name||"", phone:c.phone||"", email:c.email||"", website:c.website||"", country:c.country||"", address:c.address||"", products:c.products||"", note:c.note||"" });
    setEditId(c.id); setShowModal(true);
  }

  async function save() {
    if (!form.company_name.trim()) return;
    setSaving(true);
    if (editId) {
      await db.update("companies", editId, { ...form, updated_at: new Date().toISOString() });
    } else {
      await db.insert("companies", { id: typeof crypto !== "undefined" && crypto.randomUUID
        ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
        : Math.floor(Math.random() * 2147483647),
        ...form, created_by: user.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    await reload(); setSaving(false); setShowModal(false);
  }

  async function deleteCompany(id) {
    if (!window.confirm("Delete this entry?")) return;
    await db.delete("companies", id);
    await reload();
  }

  return (
    <div className="db-protected" onContextMenu={e=>e.preventDefault()}>
      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>🗄️ Company Database</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>
            Client & Supplier directory — {(companies||[]).length} total entries
          </p>
        </div>
        <Btn onClick={openNew}>+ Add Entry</Btn>
      </div>

      {/* Summary cards */}
      <div className="stat-grid" style={{ display:"grid", gridTemplateColumns:"repeat(6,1fr)", gap:10, marginBottom:16 }}>
        {ENTITY_TYPES.map(t => (
          <button key={t} onClick={()=>setFilterType(filterType===t?"all":t)}
            style={{ background: filterType===t ? typeColors[t]+"25" : COLORS.card, border:`1.5px solid ${filterType===t?typeColors[t]:COLORS.border}`, borderRadius:10, padding:"10px 8px", cursor:"pointer", textAlign:"center", fontFamily:"'Inter','DM Sans',sans-serif", transition:"all .15s" }}>
            <div style={{ fontSize:20, fontWeight:800, color:typeColors[t] }}>{counts[t]||0}</div>
            <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2, fontWeight:500 }}>{t}</div>
          </button>
        ))}
      </div>

      {/* Search bar */}
      <Card style={{ marginBottom:14, padding:"12px 16px" }}>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"center" }}>
          <div style={{ flex:1, position:"relative", minWidth:200 }}>
            <span style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", color:COLORS.textMuted, fontSize:14 }}>🔍</span>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, phone, email, country, products..."
              style={{ width:"100%", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px 9px 32px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
          </div>
          {filterType !== "all" && (
            <button onClick={()=>setFilterType("all")} style={{ background:COLORS.bg, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:12, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", color:COLORS.textMuted }}>
              ✕ Clear filter
            </button>
          )}
          <div style={{ fontSize:12, color:COLORS.textMuted, whiteSpace:"nowrap" }}>
            {filtered.length} result{filtered.length!==1?"s":""}
          </div>
        </div>
      </Card>

      {/* Company cards grid */}
      {filtered.length === 0 ? (
        <Card style={{ textAlign:"center", padding:"40px 20px" }}>
          <div style={{ fontSize:32, marginBottom:8 }}>🗄️</div>
          <div style={{ fontSize:15, fontWeight:600, color:COLORS.textMuted }}>No entries found</div>
          <div style={{ fontSize:13, color:COLORS.textMuted, marginTop:4 }}>
            {search ? "Try a different search term" : "Click '+ Add Entry' to add your first client or supplier"}
          </div>
        </Card>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:14 }}>
          {filtered.map(c => {
            const color = typeColors[c.entity_type] || "#64748b";
            const tags = String(c.products??"").split(",").map(t=>t.trim()).filter(Boolean);
            return (
              <Card key={c.id} style={{ padding:0, overflow:"hidden", border:`1px solid ${COLORS.border}` }}>
                {/* Color top bar */}
                <div style={{ height:4, background:color }}/>
                <div style={{ padding:"16px 18px" }}>
                  {/* Header */}
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                        <span style={{ background:color+"18", color, fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:20, border:`1px solid ${color}33`, whiteSpace:"nowrap" }}>{c.entity_type}</span>
                      </div>
                      <div style={{ fontSize:15, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.company_name}</div>
                    </div>
                    {canModify(c) && (
                      <div style={{ display:"flex", gap:4, flexShrink:0, marginLeft:8 }}>
                        <button onClick={()=>openEdit(c)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, padding:4 }}>✏️</button>
                        <button onClick={()=>deleteCompany(c.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, padding:4 }}>🗑️</button>
                      </div>
                    )}
                  </div>
                  {/* Contact info */}
                  <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:10 }}>
                    {c.phone && <div style={{ fontSize:12, color:COLORS.textMuted, display:"flex", alignItems:"center", gap:6 }}><span>📞</span><span>{c.phone}</span></div>}
                    {c.email && <div style={{ fontSize:12, color:COLORS.info, display:"flex", alignItems:"center", gap:6 }}><span>✉️</span><a href={`mailto:${c.email}`} style={{ color:COLORS.info, textDecoration:"none" }}>{c.email}</a></div>}
                    {c.website && <div style={{ fontSize:12, color:COLORS.info, display:"flex", alignItems:"center", gap:6 }}><span>🌐</span><a href={String(c.website).startsWith("http")?String(c.website):`https://${c.website}`} target="_blank" rel="noreferrer" style={{ color:COLORS.info, textDecoration:"none", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.website}</a></div>}
                    {c.country && <div style={{ fontSize:12, color:COLORS.textMuted, display:"flex", alignItems:"center", gap:6 }}><span>🌍</span><span>{c.country}</span></div>}
                    {c.address && <div style={{ fontSize:12, color:COLORS.textMuted, display:"flex", alignItems:"center", gap:6 }}><span>📍</span><span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.address}</span></div>}
                  </div>
                  {/* Product tags */}
                  {tags.length > 0 && (
                    <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginBottom:8 }}>
                      {tags.slice(0,4).map((tag,i) => (
                        <span key={i} style={{ background:color+"12", color, fontSize:10, fontWeight:600, padding:"2px 7px", borderRadius:20, border:`1px solid ${color}22` }}>{tag}</span>
                      ))}
                      {tags.length > 4 && <span style={{ fontSize:10, color:COLORS.textMuted }}>+{tags.length-4} more</span>}
                    </div>
                  )}
                  {/* Note */}
                  {c.note && (
                    <div style={{ fontSize:11, color:COLORS.textMuted, background:COLORS.bg, borderRadius:6, padding:"6px 10px", borderLeft:`3px solid ${color}` }}>
                      {c.note}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId ? "Edit Entry" : "Add New Entry"} width={580}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }} className="two-col">
            <Select label="Entity Type" value={form.entity_type} onChange={f("entity_type")}
              options={ENTITY_TYPES.map(t=>({ value:t, label:t }))}/>
            <Input label="Company Name *" value={form.company_name} onChange={f("company_name")} placeholder="Company name"/>
            <Input label="Phone" value={form.phone} onChange={f("phone")} placeholder="+880..."/>
            <Input label="Email" value={form.email} onChange={f("email")} placeholder="email@company.com" type="email"/>
            <Input label="Website" value={form.website} onChange={f("website")} placeholder="www.company.com"/>
            <Input label="Country" value={form.country} onChange={f("country")} placeholder="e.g. Bangladesh, China"/>
          </div>
          <Input label="Address" value={form.address} onChange={f("address")} placeholder="Full address"/>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Product Details / Tags <span style={{ fontSize:11, color:COLORS.textMuted }}>(comma-separated)</span></label>
            <textarea value={form.products} onChange={f("products")} rows={2}
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
              placeholder="e.g. Transformer, Circuit Breaker, Cable"/>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <label style={{ fontSize:13, fontWeight:500 }}>Note</label>
            <textarea value={form.note} onChange={f("note")} rows={3}
              style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
              placeholder="Additional notes about this company..."/>
          </div>
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
            <Btn onClick={()=>setShowModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={save} disabled={saving||!form.company_name.trim()}>{saving?"Saving…":editId?"Update Entry":"Submit Entry"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}



// ── ACCOUNTING (CEO-only) ─────────────────────────────────────────
// Stored the same way Bidding Calculation / Execution Cost are: as rows in the
// generic "companies" table under their own entity_type, with the actual data
// (account name + its transaction history) packed into the "note" JSON column.
function AccountingTab({ user }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountNameInput, setAccountNameInput] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  const [showTxnModal, setShowTxnModal] = useState(false);
  const [editingTxnId, setEditingTxnId] = useState(null);
  const emptyTxnForm = { type: "received", amount: "", date: today(), note: "" };
  const [txnForm, setTxnForm] = useState(emptyTxnForm);
  const [savingTxn, setSavingTxn] = useState(false);

  async function load() {
    setLoading(true);
    const rows = (await db.get("companies", "entity_type=eq.acc_account")) || [];
    const parsed = rows.map(r => {
      let data = {};
      try { data = JSON.parse(r.note || "{}"); } catch { data = {}; }
      return { id: r.id, name: r.company_name || data.name || "Untitled", transactions: Array.isArray(data.transactions) ? data.transactions : [], _row: r };
    }).sort((a,b) => (a.name||"").localeCompare(b.name||""));
    setAccounts(parsed);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function balanceOf(acc) {
    return (acc.transactions||[]).reduce((s,t) => s + (t.type==="received" ? Number(t.amount)||0 : -(Number(t.amount)||0)), 0);
  }
  function totalsOf(acc) {
    const received = (acc.transactions||[]).filter(t=>t.type==="received").reduce((s,t)=>s+(Number(t.amount)||0),0);
    const spent = (acc.transactions||[]).filter(t=>t.type==="spent").reduce((s,t)=>s+(Number(t.amount)||0),0);
    return { received, spent };
  }

  async function createAccount() {
    const name = accountNameInput.trim();
    if (!name) return;
    setSavingAccount(true);
    await db.insert("companies", {
      id: Math.floor(Math.random()*2000000000), entity_type: "acc_account",
      company_name: name, note: JSON.stringify({ name, transactions: [] }),
      created_by: user.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    });
    await load();
    setSavingAccount(false); setShowAccountModal(false); setAccountNameInput("");
  }
  async function deleteAccount(acc) {
    if (!window.confirm(`Delete the account "${acc.name}" and its entire transaction history? This can't be undone.`)) return;
    await db.delete("companies", acc.id);
    if (selectedId === acc.id) setSelectedId(null);
    await load();
  }
  async function persistTransactions(acc, transactions) {
    await db.update("companies", acc.id, { note: JSON.stringify({ name: acc.name, transactions }), updated_at: new Date().toISOString() });
    await load();
  }
  function openNewTxn() { setTxnForm(emptyTxnForm); setEditingTxnId(null); setShowTxnModal(true); }
  function openEditTxn(t) { setTxnForm({ type:t.type, amount:String(t.amount), date:t.date, note:t.note||"" }); setEditingTxnId(t.id); setShowTxnModal(true); }
  async function saveTxn() {
    const acc = accounts.find(a => a.id === selectedId);
    if (!acc || !txnForm.amount || Number(txnForm.amount) <= 0) { alert("Please enter a valid amount."); return; }
    setSavingTxn(true);
    let transactions = acc.transactions || [];
    if (editingTxnId) {
      transactions = transactions.map(t => t.id===editingTxnId ? { ...t, ...txnForm, amount:Number(txnForm.amount) } : t);
    } else {
      transactions = [...transactions, { id: Date.now(), type:txnForm.type, amount:Number(txnForm.amount), date:txnForm.date, note:txnForm.note.trim() }];
    }
    await persistTransactions(acc, transactions);
    setSavingTxn(false); setShowTxnModal(false);
  }
  async function deleteTxn(acc, txnId) {
    if (!window.confirm("Delete this transaction?")) return;
    await persistTransactions(acc, (acc.transactions||[]).filter(t=>t.id!==txnId));
  }

  const filteredAccounts = accounts.filter(a => !search || a.name.toLowerCase().includes(search.toLowerCase()));
  const selected = accounts.find(a => a.id === selectedId) || null;

  if (loading) return <div style={{ maxWidth:900 }}><SkeletonRows rows={5}/></div>;

  // ── Account detail view ──────────────────────────────────────
  if (selected) {
    const bal = balanceOf(selected);
    const { received, spent } = totalsOf(selected);
    const sortedTxns = (selected.transactions||[]).slice().sort((a,b) => (b.date||"").localeCompare(a.date||"") || (b.id-a.id));
    return (
      <div>
        <button onClick={()=>setSelectedId(null)} style={{ background:"none", border:"none", cursor:"pointer", color:COLORS.textMuted, fontSize:13, fontWeight:600, padding:0, marginBottom:14, display:"flex", alignItems:"center", gap:6 }}>← All Accounts</button>

        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:14, marginBottom:20 }}>
          <div>
            <h1 style={{ margin:0, fontSize:24, fontWeight:700, color:COLORS.text, display:"flex", alignItems:"center", gap:10 }}>
              <span style={{ width:44, height:44, borderRadius:12, background:COLORS.primaryBg, color:COLORS.primary, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, fontWeight:800 }}>{(selected.name||"?").charAt(0).toUpperCase()}</span>
              {selected.name}
            </h1>
            <p style={{ margin:"6px 0 0 54px", color:COLORS.textMuted, fontSize:13 }}>{sortedTxns.length} transaction{sortedTxns.length===1?"":"s"} recorded</p>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <Btn onClick={openNewTxn}>+ Add Transaction</Btn>
            <Btn variant="ghost" onClick={()=>deleteAccount(selected)}>🗑️ Delete Account</Btn>
          </div>
        </div>

        {/* Balance + summary strip */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:14, marginBottom:24 }}>
          <Card style={{ background: bal >= 0 ? COLORS.primaryBg : COLORS.dangerBg, border:`1px solid ${bal>=0?COLORS.primary:COLORS.danger}` }}>
            <div style={{ fontSize:12, fontWeight:600, color:COLORS.textMuted, marginBottom:6 }}>Current Balance</div>
            <div style={{ fontSize:26, fontWeight:800, color: bal >= 0 ? COLORS.primary : COLORS.danger }}>৳{Math.abs(Math.round(bal)).toLocaleString()}{bal<0 ? " (owed)" : ""}</div>
          </Card>
          <Card>
            <div style={{ fontSize:12, fontWeight:600, color:COLORS.textMuted, marginBottom:6 }}>Total Sent</div>
            <div style={{ fontSize:22, fontWeight:800, color:COLORS.success }}>৳{Math.round(received).toLocaleString()}</div>
          </Card>
          <Card>
            <div style={{ fontSize:12, fontWeight:600, color:COLORS.textMuted, marginBottom:6 }}>Total Spent</div>
            <div style={{ fontSize:22, fontWeight:800, color:COLORS.danger }}>৳{Math.round(spent).toLocaleString()}</div>
          </Card>
        </div>

        {/* Transaction history */}
        <Card>
          <div style={{ fontSize:14, fontWeight:700, marginBottom:14 }}>📜 Transaction History</div>
          {sortedTxns.length === 0 ? (
            <div style={{ textAlign:"center", padding:"40px 0", color:COLORS.textMuted, fontSize:13 }}>No transactions yet. Click "+ Add Transaction" to record the first one.</div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {sortedTxns.map(t => (
                <div key={t.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 14px", borderRadius:10, border:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                  <div style={{ width:34, height:34, borderRadius:10, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15, background: t.type==="received" ? COLORS.primaryBg : COLORS.dangerBg, color: t.type==="received" ? COLORS.primary : COLORS.danger }}>
                    {t.type==="received" ? "⬇" : "⬆"}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13.5, fontWeight:600, color:COLORS.text }}>
                      {t.type==="received" ? "Sent" : "Spent"}{t.note ? ` — ${t.note}` : ""}
                    </div>
                    <div style={{ fontSize:11.5, color:COLORS.textMuted, marginTop:2 }}>{t.date}</div>
                  </div>
                  <div style={{ fontSize:15, fontWeight:800, color: t.type==="received" ? COLORS.success : COLORS.danger, whiteSpace:"nowrap" }}>
                    {t.type==="received" ? "+" : "−"}৳{Math.round(t.amount).toLocaleString()}
                  </div>
                  <div style={{ display:"flex", gap:6, flexShrink:0 }}>
                    <button onClick={()=>openEditTxn(t)} title="Edit" style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, opacity:0.7 }}>✏️</button>
                    <button onClick={()=>deleteTxn(selected, t.id)} title="Delete" style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, opacity:0.7 }}>🗑️</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Add/Edit transaction modal */}
        <Modal open={showTxnModal} onClose={()=>setShowTxnModal(false)} title={editingTxnId ? "Edit Transaction" : "Add Transaction"} width={440}>
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div>
              <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px", marginBottom:6, display:"block" }}>Type</label>
              <div style={{ display:"flex", gap:8 }}>
                {[{v:"received",l:"⬇ Sent"},{v:"spent",l:"⬆ Spent"}].map(opt => (
                  <button key={opt.v} type="button" onClick={()=>setTxnForm(p=>({ ...p, type:opt.v }))}
                    style={{ flex:1, padding:"9px 12px", borderRadius:8, border:`1.5px solid ${txnForm.type===opt.v?COLORS.primary:COLORS.border}`, background:txnForm.type===opt.v?COLORS.primaryBg:COLORS.card, color:txnForm.type===opt.v?COLORS.primary:COLORS.text, fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>
            <Input label="Amount (৳)" type="number" value={txnForm.amount} onChange={e=>setTxnForm(p=>({...p, amount:e.target.value}))} placeholder="10000"/>
            <Input label="Date" type="date" value={txnForm.date} onChange={e=>setTxnForm(p=>({...p, date:e.target.value}))}/>
            <Input label={txnForm.type==="received" ? "Sent from / Reference" : "Spent on / Where"} value={txnForm.note} onChange={e=>setTxnForm(p=>({...p, note:e.target.value}))} placeholder={txnForm.type==="received" ? "e.g. Office cash advance" : "e.g. Site transport, materials"}/>
            <div style={{ display:"flex", justifyContent:"flex-end", gap:8, marginTop:6 }}>
              <Btn variant="ghost" onClick={()=>setShowTxnModal(false)}>Cancel</Btn>
              <Btn onClick={saveTxn} disabled={savingTxn}>{savingTxn ? "Saving…" : editingTxnId ? "Update" : "Add"}</Btn>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // ── Accounts list view ──────────────────────────────────────
  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18, flexWrap:"wrap", gap:10 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700, color:COLORS.text }}>🧾 Accounting</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>Personal/company accounts — money received and spent, per person</p>
        </div>
        <Btn onClick={()=>setShowAccountModal(true)}>+ New Account</Btn>
      </div>

      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search accounts..."
        style={{ width:"100%", maxWidth:360, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", marginBottom:18 }}/>

      {filteredAccounts.length === 0 ? (
        <Card style={{ textAlign:"center", padding:"50px 20px", color:COLORS.textMuted }}>
          {accounts.length === 0 ? "No accounts yet — click \"+ New Account\" to create the first one (e.g. \"Kallol\")." : "No accounts match your search."}
        </Card>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:14 }}>
          {filteredAccounts.map(acc => {
            const bal = balanceOf(acc);
            return (
              <Card key={acc.id} className="hoverable" style={{ cursor:"pointer" }}>
                <div onClick={()=>setSelectedId(acc.id)}>
                  <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                    <span style={{ width:38, height:38, borderRadius:10, background:COLORS.primaryBg, color:COLORS.primary, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:800, flexShrink:0 }}>{(acc.name||"?").charAt(0).toUpperCase()}</span>
                    <div style={{ fontSize:15, fontWeight:700, color:COLORS.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{acc.name}</div>
                  </div>
                  <div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, marginBottom:4 }}>Current Balance</div>
                  <div style={{ fontSize:20, fontWeight:800, color: bal >= 0 ? COLORS.primary : COLORS.danger }}>৳{Math.abs(Math.round(bal)).toLocaleString()}{bal<0 ? " (owed)" : ""}</div>
                  <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8 }}>{(acc.transactions||[]).length} transaction{(acc.transactions||[]).length===1?"":"s"}</div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* New account modal */}
      <Modal open={showAccountModal} onClose={()=>setShowAccountModal(false)} title="New Account" width={420}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <Input label="Account Name *" value={accountNameInput} onChange={e=>setAccountNameInput(e.target.value)} placeholder="e.g. Kallol"/>
          <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
            <Btn variant="ghost" onClick={()=>setShowAccountModal(false)}>Cancel</Btn>
            <Btn onClick={createAccount} disabled={savingAccount || !accountNameInput.trim()}>{savingAccount ? "Creating…" : "Create Account"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function NotificationsTab({ user, notifications, reload, goToNotif }) {
  // Sorted by actual timestamp, not array order — notification IDs are random, not
  // time-based, so a blind reverse() doesn't reliably put the newest one first.
  const myNotifs = notifications
    .filter(n => Number(n.user_id) === Number(user.id))
    .slice()
    .sort((a,b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  async function markRead(id) {
    await db.update("notifications", id, { read: 1 });
    await reload();
  }

  async function markAll() {
    await Promise.all(myNotifs.filter(n => !Number(n.read)).map(n => db.update("notifications", n.id, { read: 1 })));
    await reload();
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Notifications</h1>
        {myNotifs.some(n => !Number(n.read)) && <Btn onClick={markAll} variant="ghost">Mark all read</Btn>}
      </div>
      <Card>
        {myNotifs.length === 0 ? <div style={{ textAlign: "center", padding: "40px", color: COLORS.textMuted }}>No notifications yet</div> :
          myNotifs.map(n => {
            const clickable = !!resolveNotifTarget(n.msg);
            return (
              <div key={n.id} onClick={() => clickable && goToNotif && goToNotif(n)}
                style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 0", borderBottom: `1px solid ${COLORS.border}`, background: Number(n.read) ? "transparent" : COLORS.primaryBg + "60", borderRadius: 6, paddingLeft: n.read ? 0 : 10, cursor: clickable ? "pointer" : "default" }}>
                <div style={{ fontSize: 20 }}>{Number(n.read) ? "🔔" : "🔴"}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: Number(n.read) ? 400 : 600, whiteSpace: "pre-line" }}>{n.msg}</div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>{n.time}{clickable && <span style={{ color: COLORS.primary, marginLeft: 8 }}>Tap to open →</span>}</div>
                </div>
                {!Number(n.read) && <button onClick={(e) => { e.stopPropagation(); markRead(n.id); }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: COLORS.primary, fontWeight: 600, fontFamily: "'Inter','DM Sans',sans-serif" }}>Mark read</button>}
              </div>
            );
          })}
      </Card>
    </div>
  );
}

function BgStatusTab({ user, bgStatus, rfBg, rfLc, rfSod, rfEarnest, rfLtr, rfLimits, reload }) {
  const [pageTab, setPageTab] = useState("status"); // "status" | "revolving"
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const emptyForm = {
    sn:"", bg_po_no:"", bg_po_date:"", tender_id:"", tender_details:"",
    amount:"", margin:"", expiry_date:"", beneficiary:"", issuing_bank:"", status:"Active"
  };
  const [form, setForm] = useState(emptyForm);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const STATUS_OPTIONS = ["Active","Released","Claimed","Expired","Extended"];
  const statusColors = { Active:COLORS.danger, Released:COLORS.success, Claimed:COLORS.warning, Expired:"#7c3aed", Extended:COLORS.info };
  const todayStr = today();
  const isManager = isManagerOrCEO(user.role);

  const filtered = (bgStatus||[]).filter(r => {
    const q = search.toLowerCase();
    if (!q) return true;
    return String(r.bg_po_no??"").toLowerCase().includes(q) ||
      String(r.tender_id??"").toLowerCase().includes(q) ||
      String(r.tender_details??"").toLowerCase().includes(q) ||
      String(r.beneficiary??"").toLowerCase().includes(q) ||
      String(r.issuing_bank??"").toLowerCase().includes(q);
  });

  function openNew() {
    const nextSn = (bgStatus||[]).reduce((max,r) => Math.max(max, Number(r.sn)||0), 0) + 1;
    setForm({ ...emptyForm, sn: String(nextSn) });
    setEditId(null); setShowModal(true);
  }
  function openEdit(r) {
    setForm({
      sn: r.sn != null ? String(r.sn) : "",
      bg_po_no: r.bg_po_no||"", bg_po_date: r.bg_po_date||"",
      tender_id: r.tender_id||"", tender_details: r.tender_details||"",
      amount: r.amount != null ? String(r.amount) : "",
      margin: r.margin != null ? String(r.margin) : "",
      expiry_date: r.expiry_date||"", beneficiary: r.beneficiary||"",
      issuing_bank: r.issuing_bank||"", status: r.status||"Active",
    });
    setEditId(r.id); setShowModal(true);
  }
  async function save() {
    if (!form.tender_details.trim()) { alert("Tender Details is required."); return; }

    // The same Tender ID can only appear once in Banking & Finance. A blank
    // Tender ID is allowed (not every BG has one). When editing, only check if
    // the Tender ID was actually changed, so saving an older entry that already
    // shares an ID with another one isn't blocked for an unrelated edit.
    const tid = String(form.tender_id||"").trim();
    if (tid) {
      const norm = v => String(v??"").trim().toLowerCase();
      const original = editId ? (bgStatus||[]).find(r => Number(r.id) === Number(editId)) : null;
      const idChanged = !original || norm(original.tender_id) !== norm(tid);
      if (idChanged) {
        const dup = (bgStatus||[]).find(r => Number(r.id) !== Number(editId||0) && norm(r.tender_id) === norm(tid));
        if (dup) {
          alert(`⚠️ Tender ID "${tid}" is already in Banking & Finance (S/N ${dup.sn ?? "—"}${dup.bg_po_no ? `, BG/PO ${dup.bg_po_no}` : ""}).\n\nThe same Tender ID can't be added twice.`);
          return;
        }
      }
    }

    setSaving(true);
    const payload = {
      sn: form.sn ? Number(form.sn) : null,
      bg_po_no: form.bg_po_no, bg_po_date: form.bg_po_date || null,
      tender_id: tid, tender_details: form.tender_details,
      amount: form.amount ? Number(form.amount) : 0,
      margin: form.margin !== "" ? Number(form.margin) : 0,
      expiry_date: form.expiry_date || null,
      beneficiary: form.beneficiary, issuing_bank: form.issuing_bank,
      status: form.status,
    };
    const res = editId
      ? await db.update("bg_status", editId, payload)
      : await db.insert("bg_status", { id: Math.floor(Math.random()*2000000000), ...payload, created_by: user.id });
    setSaving(false);
    if (res && res.error) {
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}`);
      return;
    }
    await reload(); setShowModal(false);
  }
  async function deleteRow(id) {
    if (!window.confirm("Delete this entry?")) return;
    const res = await db.delete("bg_status", id);
    if (res && res.error) { alert(`⚠️ Could not delete — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await reload();
  }
  async function changeStatus(r, newStatus) {
    const res = await db.update("bg_status", r.id, { status: newStatus });
    if (res && res.error) { alert(`⚠️ Could not update status — the database rejected it:\n\n${res.message || "Unknown error"}`); return; }
    await reload();
  }

  // Summary counts
  const active = (bgStatus||[]).filter(r=>r.status==="Active").length;
  const released = (bgStatus||[]).filter(r=>r.status==="Released").length;
  const totalAmount = (bgStatus||[]).filter(r=>r.status==="Active").reduce((s,r)=>s+Number(r.amount||0),0);
  const totalMarginAmount = (bgStatus||[]).filter(r=>r.status==="Active").reduce((s,r)=>s+(Number(r.amount||0)*(Number(r.margin||0)/100)),0);

  return (
    <div>
      <div style={{ marginBottom:14 }}>
        <h1 style={{ margin:0, fontSize:22, fontWeight:700, color:COLORS.text }}>🏦 Banking & Finance</h1>
        <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>
          {pageTab==="status" ? `Bank Guarantee tracker — ${(bgStatus||[]).length} entries` : "Bank limits across Bank Guarantee, L/C, SOD, Earnest Money & LTR"}
        </p>
      </div>

      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:16 }}>
        {[{key:"status",label:"BG Status"},{key:"revolving",label:"Revolving Facility"}].map(t => (
          <button key={t.key} onClick={()=>setPageTab(t.key)}
            style={{ padding:"8px 16px", borderRadius:8, border:`1px solid ${pageTab===t.key?COLORS.primary:COLORS.border}`,
              background: pageTab===t.key ? COLORS.primary : COLORS.card, color: pageTab===t.key ? "#fff" : COLORS.text,
              fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
            {t.label}
          </button>
        ))}
      </div>

      {pageTab==="revolving" ? (
        <RevolvingFacilityInner user={user} bgStatus={bgStatus} rfBg={rfBg} rfLc={rfLc} rfSod={rfSod} rfEarnest={rfEarnest} rfLtr={rfLtr} rfLimits={rfLimits} reload={reload} />
      ) : (
      <>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div/>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"center" }}>
          <input placeholder="🔍 Search..." value={search} onChange={e=>setSearch(e.target.value)}
            style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", minWidth:200 }}/>
          <Btn onClick={openNew}>+ Add Entry</Btn>
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:16 }}>
        <Card style={{ borderTop:`3px solid ${COLORS.danger}`, padding:"12px 16px" }}>
          <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Active BGs</div>
          <div style={{ fontSize:28, fontWeight:800, color:COLORS.danger }}>{active}</div>
        </Card>
        <Card style={{ borderTop:`3px solid ${COLORS.success}`, padding:"12px 16px" }}>
          <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Released</div>
          <div style={{ fontSize:28, fontWeight:800, color:COLORS.success }}>{released}</div>
        </Card>
        <Card style={{ borderTop:`3px solid ${COLORS.warning}`, padding:"12px 16px" }}>
          <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Total Margin Amount</div>
          <div style={{ fontSize:20, fontWeight:800, color:COLORS.warning }}>৳{totalMarginAmount.toLocaleString(undefined,{maximumFractionDigits:0})}</div>
        </Card>
        <Card style={{ borderTop:`3px solid ${COLORS.primary}`, padding:"12px 16px" }}>
          <div style={{ fontSize:10, color:COLORS.textMuted, fontWeight:700, textTransform:"uppercase" }}>Active Amount</div>
          <div style={{ fontSize:20, fontWeight:800, color:COLORS.primary }}>৳{totalAmount.toLocaleString()}</div>
        </Card>
      </div>

      <Card style={{ padding:0 }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13, minWidth:1350 }}>
            <thead>
              <tr style={{ background:COLORS.bg }}>
                {["S/N","BG/PO No. & Date","Tender ID","Tender Details","Amount (৳)","Margin (%)","Margin Amount (৳)","Expiry Date","Beneficiary","Issuing Bank","Status","Actions"].map(h=>(
                  <th key={h} style={{ padding:"10px 10px", textAlign: (h==="Amount (৳)"||h==="Margin (%)"||h==="Margin Amount (৳)")?"right":"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length===0 && (
                <tr><td colSpan={12}><EmptyState icon="🏦" title="No BG entries yet" subtitle="Click the Add Entry button to record your first Bank Guarantee."/></td></tr>
              )}
              {filtered.map(r => {
                const isReleased = r.status==="Released";
                const isExpired = r.expiry_date && r.expiry_date < todayStr && !isReleased;
                const expiryColor = isReleased ? COLORS.success : isExpired ? "#fff" : COLORS.text;
                const expiryBg = isReleased ? (COLORS.bg==="#111111"?"#0a2000":"#dcfce7") : isExpired ? COLORS.danger : "transparent";
                const expiryStrike = isReleased;
                return (
                  <tr key={r.id} style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                    <td style={{ padding:"9px 10px", color:COLORS.textMuted }}>{r.sn??""}</td>
                    <td style={{ padding:"9px 10px", whiteSpace:"nowrap", color:COLORS.primary, fontWeight:600 }}>
                      {r.bg_po_no||"—"}{r.bg_po_date?<div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:400 }}>{r.bg_po_date}</div>:null}
                    </td>
                    <td style={{ padding:"9px 10px" }}>{r.tender_id||"—"}</td>
                    <td style={{ padding:"9px 10px", maxWidth:280, wordBreak:"break-word" }}>{r.tender_details}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", fontWeight:600 }}>{r.amount?Number(r.amount).toLocaleString():"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", color:COLORS.textMuted }}>{r.margin?`${Number(r.margin)}%`:"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", fontWeight:600, color:COLORS.warning }}>{r.amount && r.margin ? `৳${Math.round(Number(r.amount)*(Number(r.margin)/100)).toLocaleString()}` : "—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"center", background:expiryBg, color:expiryColor, fontWeight:600, textDecoration:expiryStrike?"line-through":"none", whiteSpace:"nowrap" }}>
                      {r.expiry_date||"—"}
                    </td>
                    <td style={{ padding:"9px 10px", maxWidth:160, wordBreak:"break-word" }}>{r.beneficiary||"—"}</td>
                    <td style={{ padding:"9px 10px", maxWidth:160, wordBreak:"break-word" }}>{r.issuing_bank||"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"center" }}>
                      {isManager ? (
                        <select value={r.status||"Active"} onChange={e=>changeStatus(r,e.target.value)}
                          style={{ background:statusColors[r.status]||COLORS.danger, color:"#fff", border:"none", borderRadius:6, padding:"5px 8px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'DM Sans',sans-serif", width:"100%" }}>
                          {STATUS_OPTIONS.map(s=><option key={s} value={s} style={{ color:"#000", background:"#fff" }}>{s}</option>)}
                        </select>
                      ) : (
                        <span style={{ background:statusColors[r.status]||COLORS.danger, color:"#fff", borderRadius:6, padding:"4px 10px", fontSize:12, fontWeight:700 }}>{r.status||"Active"}</span>
                      )}
                    </td>
                    <td style={{ padding:"9px 10px", textAlign:"center", whiteSpace:"nowrap" }}>
                      {isManager && <>
                        <button onClick={()=>openEdit(r)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, marginRight:8 }}>✏️</button>
                        <button onClick={()=>deleteRow(r.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15 }}>🗑️</button>
                      </>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId?"Edit BG Entry":"Add BG Entry"} width={640}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <Input label="S/N" type="number" value={form.sn} onChange={f("sn")} />
          <Input label="BG/PO No." value={form.bg_po_no} onChange={f("bg_po_no")} placeholder="0101250624" />
          <Input label="BG/PO Date" type="date" value={form.bg_po_date} onChange={f("bg_po_date")}
            onPaste={makeDatePasteHandler(v=>setForm(p=>({...p, bg_po_date:v})))} />
          <Input label="Tender ID" value={form.tender_id} onChange={f("tender_id")} />
          <Input label="Amount (৳)" type="number" value={form.amount} onChange={f("amount")} />
          <Input label="Margin (%)" type="number" value={form.margin} onChange={f("margin")} placeholder="e.g. 2.5" />
          <div>
            <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Status</label>
            <select value={form.status} onChange={f("status")} style={{ width:"100%", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.card, color:COLORS.text, fontFamily:"'DM Sans',sans-serif" }}>
              {STATUS_OPTIONS.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ gridColumn:"1 / -1" }}>
            <Input label="Tender Details *" value={form.tender_details} onChange={f("tender_details")} placeholder="Pur-443.25; Inspection Spares..." />
          </div>
          <Input label="Expiry Date" type="date" value={form.expiry_date} onChange={f("expiry_date")}
            onPaste={makeDatePasteHandler(v=>setForm(p=>({...p, expiry_date:v})))} />
          <Input label="Beneficiary" value={form.beneficiary} onChange={f("beneficiary")} />
          <div style={{ gridColumn:"1 / -1" }}>
            <Input label="Issuing Bank" value={form.issuing_bank} onChange={f("issuing_bank")} />
          </div>
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setShowModal(false)}>Cancel</Btn>
          <Btn onClick={save} disabled={saving}>{saving?"Saving...":"Save"}</Btn>
        </div>
      </Modal>
      </>
      )}
    </div>
  );
}
// ════════════════════════════════════════════════════════════════
// REVOLVING FACILITY — Bank limit tracker across 5 instruments:
// Bank Guarantee (linked to Banking & Finance by Tender ID), Letter of
// Credit, SOD, Earnest Money, LTR. Each has its own fixed total limit;
// "Used" = sum of Active entries; "Available" = limit - used.
// Storage: rf_bank_guarantee, rf_lc, rf_sod, rf_earnest_money, rf_ltr
// ════════════════════════════════════════════════════════════════
const RF_DEFAULT_LIMITS = { bg: 50000000, lc: 40000000, sod: 30000000, earnest: 10000000, ltr: 30000000 };

function RfSummaryBar({ limit, used, isManager, onEdit }) {
  const avail = limit - used;
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const barColor = pct > 90 ? COLORS.danger : pct > 70 ? COLORS.warning : COLORS.success;
  return (
    <Card style={{ padding:"14px 16px", marginBottom:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:10, fontSize:13, marginBottom:8 }}>
        <span style={{ color:COLORS.textMuted, display:"flex", alignItems:"center", gap:6 }}>
          Total Limit: <b style={{ color:COLORS.text }}>৳{limit.toLocaleString()}</b>
          {isManager && onEdit && (
            <button onClick={onEdit} title="Edit total limit"
              style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, padding:0, color:COLORS.primary, fontWeight:700 }}>
              ✏️ Edit
            </button>
          )}
        </span>
        <span style={{ color:COLORS.textMuted }}>Used: <b style={{ color:COLORS.danger }}>৳{Math.round(used).toLocaleString()}</b></span>
        <span style={{ color:COLORS.textMuted }}>Available: <b style={{ color:avail>=0?COLORS.success:COLORS.danger }}>৳{Math.round(avail).toLocaleString()}</b></span>
      </div>
      <div style={{ height:8, borderRadius:4, background:COLORS.border, overflow:"hidden" }}>
        <div style={{ height:"100%", width:`${pct}%`, background:barColor, borderRadius:4, transition:"width .2s" }}/>
      </div>
    </Card>
  );
}

function RfStatusCell({ r, isManager, onChange }) {
  const color = r.status==="Released" ? COLORS.success : COLORS.danger;
  return isManager ? (
    <select value={r.status||"Active"} onChange={e=>onChange(r,e.target.value)}
      style={{ background:color, color:"#fff", border:"none", borderRadius:6, padding:"5px 8px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
      <option value="Active" style={{ color:"#000", background:"#fff" }}>Active</option>
      <option value="Released" style={{ color:"#000", background:"#fff" }}>Released</option>
    </select>
  ) : (
    <span style={{ background:color, color:"#fff", borderRadius:6, padding:"4px 10px", fontSize:12, fontWeight:700 }}>{r.status||"Active"}</span>
  );
}

// Bank Guarantee — entries are created by Tender ID lookup only; every other
// field is pulled read-only from the matching Banking & Finance (bg_status) row.
function RfBankGuaranteeSection({ user, bgStatus, entries, reload, isManager, limit, limitKey, onEditLimit }) {
  const [showModal, setShowModal] = useState(false);
  const [tenderIdInput, setTenderIdInput] = useState("");
  const [saving, setSaving] = useState(false);
  const q = tenderIdInput.trim().toLowerCase();
  const matched = q ? (bgStatus||[]).find(r => String(r.tender_id||"").trim().toLowerCase() === q) : null;
  const used = (entries||[]).filter(r=>r.status!=="Released").reduce((s,r)=>s+Number(r.amount||0),0);
  const todayStr = today();

  async function save() {
    if (!matched) { alert("No matching record found in Banking & Finance for this Tender ID."); return; }
    if ((entries||[]).some(r => String(r.tender_id||"").trim().toLowerCase() === q)) {
      if (!window.confirm("This Tender ID is already added here. Add it again anyway?")) return;
    }
    setSaving(true);
    const nextSn = (entries||[]).reduce((max,r) => Math.max(max, Number(r.sn)||0), 0) + 1;
    const res = await db.insert("rf_bank_guarantee", {
      id: Math.floor(Math.random()*2000000000),
      sn: nextSn, bg_status_id: matched.id,
      bg_po_no: matched.bg_po_no, bg_po_date: matched.bg_po_date,
      tender_id: matched.tender_id, tender_details: matched.tender_details,
      amount: Number(matched.amount||0), margin: Number(matched.margin||0),
      beneficiary: matched.beneficiary, issuing_bank: matched.issuing_bank,
      expiry_date: matched.expiry_date,
      status: "Active", created_by: user.id,
    });
    setSaving(false);
    if (res && res.error) {
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "rf_bank_guarantee" table doesn't exist yet on the backend. Ask whoever manages the database to create it.`);
      return;
    }
    await reload(); setShowModal(false); setTenderIdInput("");
  }
  async function changeStatus(r, s) { await db.update("rf_bank_guarantee", r.id, { status:s }); await reload(); }
  async function del(id) { if (!window.confirm("Delete this entry?")) return; await db.delete("rf_bank_guarantee", id); await reload(); }

  const sorted = (entries||[]).slice().sort((a,b) => (Number(a.sn)||0) - (Number(b.sn)||0));

  return (
    <div>
      <RfSummaryBar limit={limit} used={used} isManager={isManager} onEdit={onEditLimit ? ()=>onEditLimit(limitKey, limit) : null} />
      <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:10 }}>
        <Btn onClick={()=>{ setTenderIdInput(""); setShowModal(true); }}>+ Add Entry</Btn>
      </div>
      <Card style={{ padding:0 }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13, minWidth:1350 }}>
            <thead>
              <tr style={{ background:COLORS.bg }}>
                {["S/N","BG/PO No. & Date","Tender ID","Tender Details","Amount (৳)","Margin (%)","Margin Amount (৳)","Expiry Date","Beneficiary","Issuing Bank","Status","Actions"].map(h => (
                  <th key={h} style={{ padding:"10px 10px", textAlign: (h==="Amount (৳)"||h==="Margin (%)"||h==="Margin Amount (৳)")?"right":"left", fontWeight:600, color:COLORS.textMuted, borderBottom:`1px solid ${COLORS.border}`, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.length===0 && (
                <tr><td colSpan={12}><EmptyState icon="🏦" title="No entries yet" subtitle="Click Add Entry and type a Tender ID already recorded in Banking & Finance."/></td></tr>
              )}
              {sorted.map(r => {
                const isReleased = r.status==="Released";
                const isExpired = r.expiry_date && r.expiry_date < todayStr && !isReleased;
                const expiryColor = isReleased ? COLORS.success : isExpired ? "#fff" : COLORS.text;
                const expiryBg = isReleased ? (COLORS.bg==="#111111"?"#0a2000":"#dcfce7") : isExpired ? COLORS.danger : "transparent";
                return (
                  <tr key={r.id} style={{ borderBottom:`1px solid ${COLORS.border}`, background:COLORS.card }}>
                    <td style={{ padding:"9px 10px", color:COLORS.textMuted }}>{r.sn??""}</td>
                    <td style={{ padding:"9px 10px", whiteSpace:"nowrap", color:COLORS.primary, fontWeight:600 }}>
                      {r.bg_po_no||"—"}{r.bg_po_date?<div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:400 }}>{r.bg_po_date}</div>:null}
                    </td>
                    <td style={{ padding:"9px 10px" }}>{r.tender_id||"—"}</td>
                    <td style={{ padding:"9px 10px", maxWidth:280, wordBreak:"break-word" }}>{r.tender_details}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", fontWeight:600 }}>{r.amount?Number(r.amount).toLocaleString():"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", color:COLORS.textMuted }}>{r.margin?`${Number(r.margin)}%`:"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"right", fontWeight:600, color:COLORS.warning }}>{r.amount && r.margin ? `৳${Math.round(Number(r.amount)*(Number(r.margin)/100)).toLocaleString()}` : "—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"center", background:expiryBg, color:expiryColor, fontWeight:600, textDecoration:isReleased?"line-through":"none", whiteSpace:"nowrap" }}>
                      {r.expiry_date||"—"}
                    </td>
                    <td style={{ padding:"9px 10px", maxWidth:160, wordBreak:"break-word" }}>{r.beneficiary||"—"}</td>
                    <td style={{ padding:"9px 10px", maxWidth:160, wordBreak:"break-word" }}>{r.issuing_bank||"—"}</td>
                    <td style={{ padding:"9px 10px", textAlign:"center" }}><RfStatusCell r={r} isManager={isManager} onChange={changeStatus} /></td>
                    <td style={{ padding:"9px 10px", textAlign:"center", whiteSpace:"nowrap" }}>
                      {isManager && <button onClick={()=>del(r.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15 }}>🗑️</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={showModal} onClose={()=>setShowModal(false)} title="Add Bank Guarantee Entry" subtitle="Enter a Tender ID already recorded in Banking & Finance" width={520}>
        <Input label="Tender ID *" value={tenderIdInput} onChange={e=>setTenderIdInput(e.target.value)} placeholder="e.g. Pur-443.25" />
        {q && (matched ? (
          <div style={{ marginTop:14, padding:12, borderRadius:8, background:`${COLORS.border}33`, fontSize:13, lineHeight:1.8 }}>
            <div><b>S/N:</b> {matched.sn??"—"}</div>
            <div><b>BG/PO No:</b> {matched.bg_po_no||"—"}</div>
            <div><b>BG/PO Date:</b> {matched.bg_po_date||"—"}</div>
            <div><b>Details:</b> {matched.tender_details||"—"}</div>
            <div><b>Amount:</b> ৳{Number(matched.amount||0).toLocaleString()}</div>
            <div><b>Margin:</b> {matched.margin?`${Number(matched.margin)}%`:"—"}</div>
            <div><b>Beneficiary:</b> {matched.beneficiary||"—"}</div>
            <div><b>Issuing Bank:</b> {matched.issuing_bank||"—"}</div>
            <div><b>Expiry:</b> {matched.expiry_date||"—"}</div>
            <div><b>Status:</b> {matched.status||"Active"}</div>
          </div>
        ) : (
          <div style={{ marginTop:10, color:COLORS.danger, fontSize:13 }}>⚠️ No matching record found in Banking & Finance for this Tender ID.</div>
        ))}
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setShowModal(false)}>Cancel</Btn>
          <Btn onClick={save} disabled={saving || !matched}>{saving?"Saving...":"Save"}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// Letter of Credit — full manual entry form.
function RfLcSection({ user, entries, reload, isManager, limit, limitKey, onEditLimit }) {
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const empty = { lc_no:"", lc_date:"", amount:"", issuing_bank:"", applicant:"", beneficiary:"",
    original_validity:"", first_amend_validity:"", second_amend_validity:"", status:"Active" };
  const [form, setForm] = useState(empty);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const used = (entries||[]).filter(r=>r.status!=="Released").reduce((s,r)=>s+Number(r.amount||0),0);

  function openNew() { setForm(empty); setEditId(null); setShowModal(true); }
  function openEdit(r) {
    setForm({
      lc_no:r.lc_no||"", lc_date:r.lc_date||"", amount:r.amount!=null?String(r.amount):"",
      issuing_bank:r.issuing_bank||"", applicant:r.applicant||"", beneficiary:r.beneficiary||"",
      original_validity:r.original_validity||"", first_amend_validity:r.first_amend_validity||"",
      second_amend_validity:r.second_amend_validity||"", status:r.status||"Active",
    });
    setEditId(r.id); setShowModal(true);
  }
  async function save() {
    if (!form.lc_no.trim()) { alert("LC No. is required."); return; }
    setSaving(true);
    const payload = {
      lc_no:form.lc_no, lc_date:form.lc_date||null, amount:form.amount?Number(form.amount):0,
      issuing_bank:form.issuing_bank, applicant:form.applicant, beneficiary:form.beneficiary,
      original_validity:form.original_validity||null, first_amend_validity:form.first_amend_validity||null,
      second_amend_validity:form.second_amend_validity||null, status:form.status,
    };
    const res = editId
      ? await db.update("rf_lc", editId, payload)
      : await db.insert("rf_lc", { id: Math.floor(Math.random()*2000000000), ...payload, created_by:user.id });
    setSaving(false);
    if (res && res.error) {
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "rf_lc" table doesn't exist yet on the backend. Ask whoever manages the database to create it.`);
      return;
    }
    await reload(); setShowModal(false);
  }
  async function changeStatus(r, s) { await db.update("rf_lc", r.id, { status:s }); await reload(); }
  async function del(id) { if (!window.confirm("Delete this entry?")) return; await db.delete("rf_lc", id); await reload(); }

  return (
    <div>
      <RfSummaryBar limit={limit} used={used} isManager={isManager} onEdit={onEditLimit ? ()=>onEditLimit(limitKey, limit) : null} />
      <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:10 }}>
        <Btn onClick={openNew}>+ Add Entry</Btn>
      </div>
      <Card style={{ padding:0, overflow:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
          <thead><tr style={{ background:`${COLORS.border}55` }}>
            {["LC No.","Date","Amount","Issuing Bank","Applicant","Beneficiary","Original Validity","1st Amend","2nd Amend","Status","Actions"].map(h =>
              <th key={h} style={{ padding:"9px 10px", textAlign:"left", whiteSpace:"nowrap" }}>{h}</th>)}
          </tr></thead>
          <tbody>
            {(entries||[]).map(r => (
              <tr key={r.id} style={{ borderTop:`1px solid ${COLORS.border}` }}>
                <td style={{ padding:"9px 10px", fontWeight:700 }}>{r.lc_no}</td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{r.lc_date||"—"}</td>
                <td style={{ padding:"9px 10px", fontWeight:700 }}>৳{Number(r.amount||0).toLocaleString()}</td>
                <td style={{ padding:"9px 10px" }}>{r.issuing_bank||"—"}</td>
                <td style={{ padding:"9px 10px" }}>{r.applicant||"—"}</td>
                <td style={{ padding:"9px 10px" }}>{r.beneficiary||"—"}</td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{r.original_validity||"—"}</td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{r.first_amend_validity||"—"}</td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{r.second_amend_validity||"—"}</td>
                <td style={{ padding:"9px 10px" }}><RfStatusCell r={r} isManager={isManager} onChange={changeStatus} /></td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>
                  {isManager && <>
                    <button onClick={()=>openEdit(r)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, marginRight:8 }}>✏️</button>
                    <button onClick={()=>del(r.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15 }}>🗑️</button>
                  </>}
                </td>
              </tr>
            ))}
            {(!entries||entries.length===0) && <tr><td colSpan={11} style={{ textAlign:"center", padding:20, color:COLORS.textMuted }}>No entries yet</td></tr>}
          </tbody>
        </table>
      </Card>

      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId?"Edit LC Entry":"Add LC Entry"} width={640}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <Input label="LC No. *" value={form.lc_no} onChange={f("lc_no")} />
          <Input label="Date" type="date" value={form.lc_date} onChange={f("lc_date")} />
          <Input label="Amount (৳)" type="number" value={form.amount} onChange={f("amount")} />
          <Input label="Issuing Bank" value={form.issuing_bank} onChange={f("issuing_bank")} />
          <Input label="Applicant" value={form.applicant} onChange={f("applicant")} />
          <Input label="Beneficiary" value={form.beneficiary} onChange={f("beneficiary")} />
          <Input label="Original Validity" type="date" value={form.original_validity} onChange={f("original_validity")} />
          <Input label="1st Amend Validity" type="date" value={form.first_amend_validity} onChange={f("first_amend_validity")} />
          <Input label="2nd Amend Validity" type="date" value={form.second_amend_validity} onChange={f("second_amend_validity")} />
          <div>
            <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Status</label>
            <select value={form.status} onChange={f("status")} style={{ width:"100%", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.card, color:COLORS.text, fontFamily:"'DM Sans',sans-serif" }}>
              <option value="Active">Active</option><option value="Released">Released</option>
            </select>
          </div>
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setShowModal(false)}>Cancel</Btn>
          <Btn onClick={save} disabled={saving}>{saving?"Saving...":"Save"}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// Shared simple entry form for SOD, Earnest Money and LTR — same shape,
// just a different table and reference-field label.
function RfSimpleSection({ user, entries, reload, isManager, limit, limitKey, onEditLimit, table, title, refLabel }) {
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const empty = { reference_no:"", entry_date:"", amount:"", bank:"", remarks:"", status:"Active" };
  const [form, setForm] = useState(empty);
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const used = (entries||[]).filter(r=>r.status!=="Released").reduce((s,r)=>s+Number(r.amount||0),0);

  function openNew() { setForm(empty); setEditId(null); setShowModal(true); }
  function openEdit(r) {
    setForm({
      reference_no:r.reference_no||"", entry_date:r.entry_date||"", amount:r.amount!=null?String(r.amount):"",
      bank:r.bank||"", remarks:r.remarks||"", status:r.status||"Active",
    });
    setEditId(r.id); setShowModal(true);
  }
  async function save() {
    if (!form.reference_no.trim()) { alert(`${refLabel} is required.`); return; }
    setSaving(true);
    const payload = { reference_no:form.reference_no, entry_date:form.entry_date||null, amount:form.amount?Number(form.amount):0, bank:form.bank, remarks:form.remarks, status:form.status };
    const res = editId
      ? await db.update(table, editId, payload)
      : await db.insert(table, { id: Math.floor(Math.random()*2000000000), ...payload, created_by:user.id });
    setSaving(false);
    if (res && res.error) {
      alert(`⚠️ Could not save — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "${table}" table doesn't exist yet on the backend. Ask whoever manages the database to create it.`);
      return;
    }
    await reload(); setShowModal(false);
  }
  async function changeStatus(r, s) { await db.update(table, r.id, { status:s }); await reload(); }
  async function del(id) { if (!window.confirm("Delete this entry?")) return; await db.delete(table, id); await reload(); }

  return (
    <div>
      <RfSummaryBar limit={limit} used={used} isManager={isManager} onEdit={onEditLimit ? ()=>onEditLimit(limitKey, limit) : null} />
      <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:10 }}>
        <Btn onClick={openNew}>+ Add Entry</Btn>
      </div>
      <Card style={{ padding:0, overflow:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
          <thead><tr style={{ background:`${COLORS.border}55` }}>
            {[refLabel,"Date","Amount","Bank","Remarks","Status","Actions"].map(h =>
              <th key={h} style={{ padding:"9px 10px", textAlign:"left", whiteSpace:"nowrap" }}>{h}</th>)}
          </tr></thead>
          <tbody>
            {(entries||[]).map(r => (
              <tr key={r.id} style={{ borderTop:`1px solid ${COLORS.border}` }}>
                <td style={{ padding:"9px 10px", fontWeight:700 }}>{r.reference_no}</td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>{r.entry_date||"—"}</td>
                <td style={{ padding:"9px 10px", fontWeight:700 }}>৳{Number(r.amount||0).toLocaleString()}</td>
                <td style={{ padding:"9px 10px" }}>{r.bank||"—"}</td>
                <td style={{ padding:"9px 10px", maxWidth:220, wordBreak:"break-word" }}>{r.remarks||"—"}</td>
                <td style={{ padding:"9px 10px" }}><RfStatusCell r={r} isManager={isManager} onChange={changeStatus} /></td>
                <td style={{ padding:"9px 10px", whiteSpace:"nowrap" }}>
                  {isManager && <>
                    <button onClick={()=>openEdit(r)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, marginRight:8 }}>✏️</button>
                    <button onClick={()=>del(r.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15 }}>🗑️</button>
                  </>}
                </td>
              </tr>
            ))}
            {(!entries||entries.length===0) && <tr><td colSpan={7} style={{ textAlign:"center", padding:20, color:COLORS.textMuted }}>No entries yet</td></tr>}
          </tbody>
        </table>
      </Card>

      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId?`Edit ${title} Entry`:`Add ${title} Entry`} width={520}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <Input label={`${refLabel} *`} value={form.reference_no} onChange={f("reference_no")} />
          <Input label="Date" type="date" value={form.entry_date} onChange={f("entry_date")} />
          <Input label="Amount (৳)" type="number" value={form.amount} onChange={f("amount")} />
          <Input label="Bank" value={form.bank} onChange={f("bank")} />
          <div style={{ gridColumn:"1 / -1" }}>
            <Input label="Remarks" value={form.remarks} onChange={f("remarks")} />
          </div>
          <div>
            <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Status</label>
            <select value={form.status} onChange={f("status")} style={{ width:"100%", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.card, color:COLORS.text, fontFamily:"'DM Sans',sans-serif" }}>
              <option value="Active">Active</option><option value="Released">Released</option>
            </select>
          </div>
        </div>
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setShowModal(false)}>Cancel</Btn>
          <Btn onClick={save} disabled={saving}>{saving?"Saving...":"Save"}</Btn>
        </div>
      </Modal>
    </div>
  );
}

function RevolvingFacilityInner({ user, bgStatus, rfBg, rfLc, rfSod, rfEarnest, rfLtr, rfLimits, reload }) {
  const [subTab, setSubTab] = useState("bg");
  const isManager = isManagerOrCEO(user.role);
  const SUBTABS = [
    { key:"bg", label:"Bank Guarantee" },
    { key:"lc", label:"Letter of Credit" },
    { key:"sod", label:"SOD" },
    { key:"earnest", label:"Earnest Money" },
    { key:"ltr", label:"LTR" },
  ];
  const LIMIT_LABELS = { bg:"Bank Guarantee", lc:"Letter of Credit", sod:"SOD", earnest:"Earnest Money", ltr:"LTR" };

  function limitFor(key) {
    const row = (rfLimits||[]).find(r => r.id === key);
    return row && row.amount != null ? Number(row.amount) : RF_DEFAULT_LIMITS[key];
  }

  const [editLimitKey, setEditLimitKey] = useState(null); // null | "bg" | "lc" | "sod" | "earnest" | "ltr"
  const [editLimitValue, setEditLimitValue] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);

  function openEditLimit(key, current) { setEditLimitKey(key); setEditLimitValue(String(current)); }

  async function saveLimit() {
    const val = Number(editLimitValue);
    if (!editLimitValue.trim() || isNaN(val) || val < 0) { alert("Enter a valid amount."); return; }
    setSavingLimit(true);
    const existing = (rfLimits||[]).find(r => r.id === editLimitKey);
    const payload = { amount: val, updated_by: user.id };
    const res = existing
      ? await db.update("rf_limits", editLimitKey, payload)
      : await db.insert("rf_limits", { id: editLimitKey, ...payload });
    setSavingLimit(false);
    if (res && res.error) {
      alert(`⚠️ Could not save the limit — the database rejected it:\n\n${res.message || "Unknown error"}\n\nThis usually means the "rf_limits" table doesn't exist yet on the backend. Ask whoever manages the database to create it.`);
      return;
    }
    await reload(); setEditLimitKey(null);
  }

  return (
    <div>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:18 }}>
        {SUBTABS.map(t => (
          <button key={t.key} onClick={()=>setSubTab(t.key)}
            style={{ padding:"8px 16px", borderRadius:8, border:`1px solid ${subTab===t.key?COLORS.primary:COLORS.border}`,
              background: subTab===t.key ? COLORS.primary : COLORS.card, color: subTab===t.key ? "#fff" : COLORS.text,
              fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
            {t.label}
          </button>
        ))}
      </div>
      {subTab==="bg" && <RfBankGuaranteeSection user={user} bgStatus={bgStatus} entries={rfBg} reload={reload} isManager={isManager} limit={limitFor("bg")} limitKey="bg" onEditLimit={openEditLimit} />}
      {subTab==="lc" && <RfLcSection user={user} entries={rfLc} reload={reload} isManager={isManager} limit={limitFor("lc")} limitKey="lc" onEditLimit={openEditLimit} />}
      {subTab==="sod" && <RfSimpleSection user={user} entries={rfSod} reload={reload} isManager={isManager} limit={limitFor("sod")} limitKey="sod" onEditLimit={openEditLimit} table="rf_sod" title="SOD" refLabel="Reference No." />}
      {subTab==="earnest" && <RfSimpleSection user={user} entries={rfEarnest} reload={reload} isManager={isManager} limit={limitFor("earnest")} limitKey="earnest" onEditLimit={openEditLimit} table="rf_earnest_money" title="Earnest Money" refLabel="Tender/Reference No." />}
      {subTab==="ltr" && <RfSimpleSection user={user} entries={rfLtr} reload={reload} isManager={isManager} limit={limitFor("ltr")} limitKey="ltr" onEditLimit={openEditLimit} table="rf_ltr" title="LTR" refLabel="Reference No." />}

      <Modal open={editLimitKey!=null} onClose={()=>setEditLimitKey(null)} title={`Edit ${LIMIT_LABELS[editLimitKey]||""} Limit`} subtitle="Only CEO and Manager can change this" width={420}>
        <Input label="Total Limit (৳)" type="number" value={editLimitValue} onChange={e=>setEditLimitValue(e.target.value)} />
        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn variant="ghost" onClick={()=>setEditLimitKey(null)}>Cancel</Btn>
          <Btn onClick={saveLimit} disabled={savingLimit}>{savingLimit?"Saving...":"Save"}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// PROJECT ACCOUNTS — Bidding Calculation + Project Execution Cost
// Storage: companies table, entity_type = "bid_calc" | "exec_cost"
// company_name field holds the project/tender title; note field holds JSON payload
// ════════════════════════════════════════════════════════════════

function ProjectAccountsTab({ user, tasks = [], reload: parentReload }) {
  const [subTab, setSubTab] = useState("bidding");
  const [bids, setBids] = useState([]);
  const [execs, setExecs] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const rows = (await db.get("companies", "entity_type=eq.bid_calc")) || [];
    const execRows = (await db.get("companies", "entity_type=eq.exec_cost")) || [];
    setBids(rows.map(parsePAJson).filter(Boolean));
    setExecs(execRows.map(parsePAJson).filter(Boolean));
    setLoading(false);
  }
  function parsePAJson(row) {
    try { return { ...JSON.parse(row.note||"{}"), id: row.id, created_at: row.created_at, updated_at: row.updated_at, _row: row }; }
    catch { return null; }
  }
  React.useEffect(() => { load(); }, []);

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18, flexWrap:"wrap", gap:10 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700, color:COLORS.text }}>🧮 Project Analysis</h1>
          <p style={{ margin:"4px 0 0", color:COLORS.textMuted, fontSize:13 }}>Bid pricing and execution cost tracking</p>
        </div>
      </div>

      {/* Sub-tab strip */}
      <div style={{ display:"flex", gap:4, background:COLORS.card, borderRadius:10, padding:4, marginBottom:18, border:`1px solid ${COLORS.border}`, width:"fit-content" }}>
        {[
          { id:"bidding", label:`📋 Bidding Calculation (${bids.length})` },
          { id:"execution", label:`⚙️ Project Execution Cost (${execs.length})` },
        ].map(t => (
          <button key={t.id} onClick={()=>setSubTab(t.id)}
            style={{ padding:"8px 18px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", fontSize:13, fontWeight:subTab===t.id?700:400, background:subTab===t.id?COLORS.primary:"transparent", color:subTab===t.id?"#111111":COLORS.textMuted, whiteSpace:"nowrap", transition:"background .15s,color .15s" }}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Card><SkeletonRows rows={5}/></Card>
      ) : subTab === "bidding" ? (
        <BiddingCalculationPanel user={user} bids={bids} tasks={tasks} reload={load} />
      ) : (
        <ProjectExecutionPanel user={user} execs={execs} bids={bids} awardedTasks={tasks.filter(t => t.status === "awarded" || t.status === "Awarded")} reload={load} />
      )}
    </div>
  );
}

// ── Opening Report PDF import — Bidder Name + Quoted Amount (with Discount) ──────
// Loads pdf.js from a CDN on first use (no build-step dependency needed), extracts
// the raw text of every page, then parses the "Opening Report Header" table for each
// bidder's final quoted amount — column (6) = (2) - (5), i.e. "with Discount".
let _pdfjsLoadPromise = null;
function loadPdfJs() {
  if (typeof window !== "undefined" && window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (_pdfjsLoadPromise) return _pdfjsLoadPromise;
  _pdfjsLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload = () => {
      try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(window.pdfjsLib);
      } catch (e) { reject(e); }
    };
    script.onerror = () => reject(new Error("Could not load PDF reader library."));
    document.head.appendChild(script);
  });
  return _pdfjsLoadPromise;
}
async function extractPdfText(file) {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    fullText += content.items.map(item => item.str).join(" ") + "\n";
  }
  return fullText;
}
// Parses the "Opening Report Header" table rows out of the extracted text.
// Each row looks like: <S.No> <Name of Tenderer> <Without-Discount amt> <Discount %>
// <Discount amt> <With-Discount amt>. We only need the name and the LAST amount
// (column 6 — the final quoted amount after discount).
function parseOpeningReportBidders(rawText) {
  const startIdx = rawText.search(/Opening Report Header/i);
  const endIdx = rawText.search(/Opening Report Footer/i);
  const section = startIdx !== -1 ? rawText.slice(startIdx, endIdx !== -1 ? endIdx : undefined) : rawText;
  const rowRegex = /(\d{1,3})\s+([A-Za-z][A-Za-z0-9.,'&\/\-\s]*?)\s+([\d,]+\.\d{2,3})\s+([\d.]+)\s+([\d,.]+)\s+([\d,]+\.\d{2,3})/g;
  const rows = [];
  let m;
  while ((m = rowRegex.exec(section)) !== null) {
    const name = m[2].trim().replace(/\s+/g, " ");
    const amount = parseFloat(String(m[6]).replace(/,/g, ""));
    if (name && !isNaN(amount)) rows.push({ name, amount_bdt: amount, amount_usd: 0 });
  }
  return rows;
}
// ICT opening reports use a different table shape: each bidder has TWO currency
// lines — Taka (Amount / Discount / Net) and American Dollar (Amount / Discount
// / Net) — instead of NCT's single with-discount column. We want the "Net"
// figure from each currency, not the gross "Amount" or the "Discount" columns,
// since Net is what the bidder is actually being evaluated on.
function parseOpeningReportBiddersICT(rawText) {
  const startIdx = rawText.search(/Opening Report Header/i);
  const endIdx = rawText.search(/Opening Report Footer/i);
  const section = startIdx !== -1 ? rawText.slice(startIdx, endIdx !== -1 ? endIdx : undefined) : rawText;
  const rowRegex = /(\d{1,3})\s+([A-Za-z][A-Za-z0-9.,'&\/\-\s]*?)\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{3})\s+Taka\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{3})\s+American\s+Dollar/gi;
  const rows = [];
  let m;
  while ((m = rowRegex.exec(section)) !== null) {
    const name = m[2].trim().replace(/\s+/g, " ");
    const bdtNet = parseFloat(String(m[5]).replace(/,/g, ""));
    const usdNet = parseFloat(String(m[8]).replace(/,/g, ""));
    if (name && (!isNaN(bdtNet) || !isNaN(usdNet))) {
      rows.push({ name, amount_bdt: isNaN(bdtNet) ? 0 : bdtNet, amount_usd: isNaN(usdNet) ? 0 : usdNet });
    }
  }
  return rows;
}

// ── BIDDING CALCULATION ─────────────────────────────────────────
function BiddingCalculationPanel({ user, bids, tasks = [], reload }) {
  const isManager = isManagerOrCEO(user.role);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [creatorFilter, setCreatorFilter] = useState("all");

  const emptyForm = {
    title: "", tenderId: "", origin: "", projectType: "NCT", appBudget: "", tenderSecurity: "", creditLine: "",
    goodsPrice: "", totalWeight: "", serviceCost: "", psiCost: "", costMode: "custom", // "custom" | "agent"
    customTaxPct: "35", agentRatePerKg: "800",
    aitPct: "15", bankChargePct: "3", otherCostPct: "5",
    generalRank: "", stlRank: "",
    peName: "", peDesignation: "", pePlantName: "", peContactNumber: "",
    note: "",
    nppi: "0.9168",
    exchangeRate: "124",
    bidders: [{ id:1, name:"Bidder 1", amount_usd:"", amount_bdt:"" }, { id:2, name:"Bidder 2", amount_usd:"", amount_bdt:"" }, { id:3, name:"Bidder 3", amount_usd:"", amount_bdt:"" }],
    manufacturers: [],
  };
  const emptyManufacturer = { entity_type:"Manufacturer", company_name:"", phone:"", email:"", website:"", country:"", address:"", products:"", note:"" };
  const [form, setForm] = useState(emptyForm);
  const [showOpeningModal, setShowOpeningModal] = useState(false);
  const [openingTarget, setOpeningTarget] = useState(null); // bid object whose Opening Results modal is open
  const f = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const [tenderAutoFillMsg, setTenderAutoFillMsg] = useState("");
  // Find a matching task in Task Management for auto-fill: assigned, not in a
  // truly terminal/irrelevant status, and not an Upcoming-type task. Submitted
  // is included on purpose — a task very often moves from Active to Submitted
  // right around when its Bid Calculation entry gets created, so restricting
  // this to Active-only was missing exactly the case that matters most.
  function findActiveTaskByTenderId(tenderId) {
    const needle = normalizeTenderId(tenderId);
    if (!needle) return null;
    const isActive = t => (t.assign_to && String(t.assign_to) !== "" && String(t.assign_to) !== "null") &&
      !["awarded","Awarded","expired","Expired","On Evaluation","NOA to Others","completed","Completed","Re-Tendered"].includes(t.status) &&
      t.task_type !== "Upcoming";
    const exact = tasks.find(t => isActive(t) && normalizeTenderId(t.id) === needle);
    if (exact) return exact;
    const needleDigits = digitsOnly(tenderId);
    if (!needleDigits) return null;
    return tasks.find(t => isActive(t) && digitsOnly(t.id) === needleDigits) || null;
  }
  // Dedicated Tender ID handler: strips zero-width/invisible characters that sometimes
  // ride along when a Tender ID is copy-pasted from eProcure/PDF sources, so it always
  // matches cleanly with the Project Execution Cost side later on. Also auto-fills
  // Title/Project Type/APP Budget/Tender Security/Credit Line from Task Management's
  // Active list when the Tender ID matches a task there — only for a brand-new bid,
  // so editing an already-saved bid never gets silently overwritten.
  const fTenderId = e => {
    const clean = e.target.value.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "");
    if (editId !== null) { setForm(p => ({ ...p, tenderId: clean })); return; }
    const match = findActiveTaskByTenderId(clean);
    setForm(p => {
      if (!match) return { ...p, tenderId: clean };
      const next = { ...p, tenderId: clean };
      if (match.title) next.title = match.title;
      const cat = String(match.category||"").trim().toUpperCase();
      if (cat === "NCT" || cat === "ICT") next.projectType = cat;
      if (match.budget != null && match.budget !== "") next.appBudget = String(match.budget);
      if (match.t_security != null && match.t_security !== "") next.tenderSecurity = String(match.t_security);
      if (match.credit_line != null && match.credit_line !== "") next.creditLine = String(match.credit_line);
      return next;
    });
    setTenderAutoFillMsg(match ? "✅ Auto-filled from Task Management" : "");
    if (match) setTimeout(() => setTenderAutoFillMsg(""), 4000);
  };
  const num = v => Number(v) || 0;

  // ── Live calculation ──────────────────────────────────────────
  function calc(fm) {
    const goodsPrice = num(fm.goodsPrice);
    const totalWeight = num(fm.totalWeight);
    const serviceCost = num(fm.serviceCost);
    const psiCost = num(fm.psiCost);
    const tenderSecurity = num(fm.tenderSecurity);
    const creditLine = num(fm.creditLine);
    const appBudget = num(fm.appBudget);

    const customTax = goodsPrice * (num(fm.customTaxPct)/100);
    const agentShipment = totalWeight * num(fm.agentRatePerKg);
    const selectedCost = fm.costMode === "custom" ? customTax : agentShipment;

    const ait = appBudget * (num(fm.aitPct)/100);
    const bankCharge = appBudget * (num(fm.bankChargePct)/100);
    const otherCost = appBudget * (num(fm.otherCostPct)/100);

    const totalCost = goodsPrice + serviceCost + psiCost + selectedCost + ait + bankCharge + otherCost;
    const estimateLow = tenderSecurity > 0 ? tenderSecurity/0.03 : 0;
    const estimateHigh = tenderSecurity > 0 ? tenderSecurity/0.02 : 0;

    return { goodsPrice, totalWeight, serviceCost, psiCost, tenderSecurity, creditLine, appBudget, customTax, agentShipment, selectedCost, ait, bankCharge, otherCost, totalCost, estimateLow, estimateHigh };
  }
  const live = calc(form);

  function openNew() { setForm(emptyForm); setEditId(null); setShowModal(true); }
  function openEdit(b) {
    setForm({
      title: b.title||"", tenderId: b.tenderId||"", origin: b.origin||"", projectType: b.projectType||"NCT",
      appBudget: b.appBudget||"", tenderSecurity: b.tenderSecurity||"", creditLine: b.creditLine||"",
      goodsPrice: b.goodsPrice||"", totalWeight: b.totalWeight||"",
      costMode: b.costMode||"custom", customTaxPct: b.customTaxPct||"35", agentRatePerKg: b.agentRatePerKg||"800",
      aitPct: b.aitPct||"15", bankChargePct: b.bankChargePct||"3", otherCostPct: b.otherCostPct||"5",
      generalRank: b.generalRank||"", stlRank: b.stlRank||"",
      peName: b.peName||"", peDesignation: b.peDesignation||"", pePlantName: b.pePlantName||"", peContactNumber: b.peContactNumber||"",
      note: b.note||"",
      nppi: b.nppi||"0.9168",
      exchangeRate: b.exchangeRate||"124",
      bidders: (b.bidders && b.bidders.length) ? b.bidders.map(bd => {
        // Already in the new dual-currency shape
        if (bd.amount_usd !== undefined || bd.amount_bdt !== undefined) {
          return { amount_usd:"", amount_bdt:"", ...bd };
        }
        // Migrate from the older single amount+currency shape
        if (bd.currency === "USD") return { id:bd.id, name:bd.name, amount_usd:bd.amount||"", amount_bdt:"" };
        return { id:bd.id, name:bd.name, amount_usd:"", amount_bdt:bd.amount||"" };
      }) : emptyForm.bidders,
      manufacturers: (b.manufacturers && b.manufacturers.length) ? b.manufacturers : [],
    });
    setEditId(b.id); setShowModal(true);
  }
  function updateBidder(id, key, val) {
    setForm(p => ({ ...p, bidders: p.bidders.map(bd => bd.id===id ? { ...bd, [key]:val } : bd) }));
  }
  function addBidder() {
    setForm(p => ({ ...p, bidders: [...p.bidders, { id:Date.now(), name:`Bidder ${p.bidders.length+1}`, amount_usd:"", amount_bdt:"" }] }));
  }
  function removeBidder(id) {
    setForm(p => ({ ...p, bidders: p.bidders.filter(bd=>bd.id!==id) }));
  }
  // ── Import Bidder Name + Amount from an uploaded Opening Report PDF ──────────
  const [importPreview, setImportPreview] = useState(null); // array of {id,name,amount_bdt,amount_usd,checked} | null
  const [importParsing, setImportParsing] = useState(false);
  const [importError, setImportError] = useState("");
  const pdfInputRef = useRef(null);
  async function handleOpeningReportFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    setImportError(""); setImportPreview(null); setImportParsing(true);
    try {
      const text = await extractPdfText(file);
      const isICT = form.projectType === "ICT";
      const rows = isICT ? parseOpeningReportBiddersICT(text) : parseOpeningReportBidders(text);
      if (!rows.length) {
        setImportError(`Couldn't find a bidder table in this PDF for ${isICT ? "an ICT-format" : "an NCT-format"} report. Double-check the Project Type above matches this PDF, or its layout doesn't match — you can still add bidders manually below.`);
      } else {
        setImportPreview(rows.map((r,i) => ({ id: Date.now()+i, name: r.name, amount_bdt: r.amount_bdt, amount_usd: r.amount_usd, checked: true })));
      }
    } catch (err) {
      setImportError("Couldn't read that PDF: " + (err.message || "unknown error"));
    } finally {
      setImportParsing(false);
    }
  }
  function updateImportRow(id, key, val) {
    setImportPreview(p => p.map(r => r.id===id ? { ...r, [key]:val } : r));
  }
  function confirmImportBidders() {
    const toAdd = (importPreview||[]).filter(r => r.checked && r.name.trim());
    if (!toAdd.length) { setImportPreview(null); return; }
    // Replace the bidder list with this import, rather than merging with
    // whatever was already there. Merging was the bug: on a 2nd/3rd import
    // nothing in the existing list still looked "empty", so every bidder from
    // the new PDF just got appended on top of the ones from the previous
    // import — same names, duplicated. A fresh import is meant to reflect the
    // PDF as the source of truth, not accumulate on top of past imports.
    const isRealEntry = bd => (bd.name?.trim() && !/^Bidder \d+$/.test(bd.name.trim())) || bd.amount_bdt || bd.amount_usd;
    const hasExistingData = form.bidders.some(isRealEntry);
    if (hasExistingData && !window.confirm(`This will replace the current ${form.bidders.filter(isRealEntry).length} bidder(s) already in the list with the ${toAdd.length} from this PDF. Continue?`)) {
      return;
    }
    setForm(p => ({
      ...p,
      bidders: toAdd.map((next, i) => ({
        id: Date.now()+i, name: next.name,
        amount_bdt: String(next.amount_bdt||0),
        amount_usd: next.amount_usd ? String(next.amount_usd) : "",
      })),
    }));
    setImportPreview(null);
  }
  // ── Manufacturer / Supplier Details (multiple entries, mirrors Database "Add Entry") ──
  function addManufacturer() {
    setForm(p => ({ ...p, manufacturers: [...p.manufacturers, { ...emptyManufacturer, _localId: Date.now() }] }));
  }
  function updateManufacturer(localId, key, val) {
    setForm(p => ({ ...p, manufacturers: p.manufacturers.map(m => m._localId===localId ? { ...m, [key]:val } : m) }));
  }
  function removeManufacturer(localId) {
    setForm(p => ({ ...p, manufacturers: p.manufacturers.filter(m=>m._localId!==localId) }));
  }
  // Save only newly-added (not yet pushed) manufacturer rows into the companies (Database) table.
  // Returns the same array with each row marked _pushed:true so re-saving the bid won't duplicate them.
  async function saveManufacturersToDatabase(manufacturers) {
    const toPush = manufacturers.filter(m => m.company_name && m.company_name.trim() && !m._pushed);
    for (const m of toPush) {
      const id = typeof crypto !== "undefined" && crypto.randomUUID
        ? parseInt(crypto.randomUUID().replace(/-/g,"").slice(0,12), 16) % 2147483647
        : Math.floor(Math.random() * 2147483647);
      const { _localId, _pushed, ...payload } = m;
      await db.insert("companies", { id, ...payload, created_by:user.id, created_at:new Date().toISOString(), updated_at:new Date().toISOString() });
    }
    return manufacturers.map(m => (m.company_name && m.company_name.trim()) ? { ...m, _pushed:true } : m);
  }
  // ── Bidding Amount Analysis (BPPA-style evaluation) ──────────────
  function analyzeBidders(budget, nppiVal, bidders, exchangeRate) {
    const budgetNum = Number(budget) || 0;
    // Bids that exceed the APP Budget by more than 10% are treated as "Out of Limit" —
    // they're excluded from the formula entirely (not just marked unacceptable), so they
    // can't skew the average/weighted-average/standard-deviation used to rank everyone else.
    const upperLimit = budgetNum > 0 ? budgetNum * 1.10 : Infinity;
    const validBids = bidders.filter(bd => bidderHasAmount(bd))
      .map(bd => bidderAmountBDT(bd, exchangeRate))
      .filter(v => v <= upperLimit);
    if (validBids.length === 0) return null;
    const avgBid = validBids.reduce((s,v)=>s+v,0) / validBids.length;
    const nppiAdjusted = budget * nppiVal;
    const wa = (0.5*avgBid) + (0.2*budget) + (0.3*nppiAdjusted);
    const variance = validBids.reduce((s,v)=>s+Math.pow(v-wa,2),0) / validBids.length;
    const sd = Math.sqrt(variance);
    const lowerLimit = wa - sd;
    const acceptableBids = validBids.filter(v => v >= lowerLimit);
    const lowestAcceptable = acceptableBids.length ? Math.min(...acceptableBids) : null;
    return { avgBid, nppiAdjusted, wa, sd, lowerLimit, lowestAcceptable, validCount: validBids.length };
  }
  async function save() {
    if (!form.title.trim()) { alert("Project / Item title is required."); return; }
    setSaving(true);
    // Push any newly-added Manufacturer/Supplier rows into the Database module first,
    // and get back the list marked so they won't be duplicated on the next save.
    let finalManufacturers = form.manufacturers || [];
    if (finalManufacturers.length) {
      finalManufacturers = await saveManufacturersToDatabase(finalManufacturers);
    }
    const existingBid = editId ? bids.find(b=>b.id===editId) : null;
    const fixedCreatorName = existingBid ? (existingBid.creatorName || existingBid.byName || user.name) : user.name;
    const payload = { ...form, manufacturers: finalManufacturers, calculatedAt: new Date().toLocaleString(), byName: user.name, creatorName: fixedCreatorName };
    const note = JSON.stringify(payload);
    // NOTE: the result of this write was never checked before — if the backend
    // rejected it for any reason, the modal would still close as if it worked,
    // and the data would silently be lost. Now we actually check.
    let result;
    if (editId) {
      result = await db.update("companies", editId, { note, company_name: form.title, updated_at: new Date().toISOString() });
    } else {
      result = await db.insert("companies", {
        id: Math.floor(Math.random()*2000000000), entity_type:"bid_calc",
        company_name: form.title, note, created_by:user.id,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString()
      });
    }
    if (result?.error) {
      alert(`Save failed: ${result.message || "Unknown error"}\n\nYour changes are still in this form — nothing was lost, but please try saving again.`);
      setSaving(false);
      return; // keep the modal open so nothing already entered gets lost
    }
    await reload(); setSaving(false); setShowModal(false);
  }
  async function deleteBid(id) {
    if (!window.confirm("Delete this bid calculation?")) return;
    await db.delete("companies", id); await reload();
  }

  const creators = Array.from(new Set(bids.map(b => b.creatorName || b.byName).filter(Boolean))).sort();
  const filtered = bids.filter(b => {
    const matchSearch = !search || String(b.title||"").toLowerCase().includes(search.toLowerCase()) || String(b.tenderId||"").toLowerCase().includes(search.toLowerCase());
    const matchCreator = creatorFilter==="all" || (b.creatorName||b.byName)===creatorFilter;
    return matchSearch && matchCreator;
  }).sort((a,b) => (b.created_at||"").localeCompare(a.created_at||"") || Number(b.id)-Number(a.id));

  return (
    <div>
      <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap", alignItems:"center" }}>
        <input placeholder="🔍 Search by title or tender ID..." value={search} onChange={e=>setSearch(e.target.value)}
          style={{ flex:1, minWidth:200, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 14px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
        <select value={creatorFilter} onChange={e=>setCreatorFilter(e.target.value)}
          style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 14px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}>
          <option value="all">👤 All Creators</option>
          {creators.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <Btn onClick={openNew}>+ New Bid Calculation</Btn>
      </div>

      {filtered.length===0 ? (
        <Card style={{ textAlign:"center", padding:"50px 20px" }}>
          <div style={{ fontSize:32, marginBottom:8 }}>📋</div>
          <div style={{ fontSize:15, fontWeight:600, color:COLORS.textMuted }}>No bid calculations yet</div>
          <div style={{ fontSize:13, color:COLORS.textMuted, marginTop:4 }}>Click "+ New Bid Calculation" to price your first tender</div>
        </Card>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(320px,1fr))", gap:14 }}>
          {filtered.map(b => {
            const c = calc(b);
            return (
              <Card key={b.id} style={{ padding:0, overflow:"hidden" }}>
                <div style={{ height:4, background:"linear-gradient(90deg,#c8f135,#f472b6)" }}/>
                <div style={{ padding:"16px 18px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                    <div style={{ minWidth:0, flex:1 }}>
                      <div style={{ fontSize:15, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{b.title}</div>
                      <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>Tender: {b.tenderId||"—"} · {b.origin||"—"} · <span style={{ color:(b.projectType||"NCT")==="ICT"?COLORS.warning??"#f59e0b":COLORS.primary, fontWeight:700 }}>{b.projectType||"NCT"}</span></div>
                    </div>
                    {(() => {
                      const isOwner = Number(b._row?.created_by) === Number(user.id);
                      const canEdit = isManager || isOwner;
                      if (!canEdit && !isManager) return null;
                      return (
                        <div style={{ display:"flex", gap:4, flexShrink:0 }}>
                          {canEdit && <button onClick={()=>openEdit(b)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>✏️</button>}
                          {isManager && <button onClick={()=>deleteBid(b.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>🗑️</button>}
                        </div>
                      );
                    })()}
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginTop:10, fontSize:12 }}>
                    <div style={{ color:COLORS.textMuted }}>Goods Price</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{c.goodsPrice.toLocaleString()}</div>
                    {c.serviceCost > 0 && <><div style={{ color:COLORS.textMuted }}>Service Cost</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{c.serviceCost.toLocaleString()}</div></>}
                    {c.psiCost > 0 && <><div style={{ color:COLORS.textMuted }}>PSI Cost</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{c.psiCost.toLocaleString()}</div></>}
                    <div style={{ color:COLORS.textMuted }}>{b.costMode==="custom"?`Custom Tax (${b.customTaxPct}%)`:`Agent Shipment (${b.agentRatePerKg}/kg)`}</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(c.selectedCost).toLocaleString()}</div>
                    <div style={{ color:COLORS.textMuted }}>AIT ({b.aitPct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(c.ait).toLocaleString()}</div>
                    <div style={{ color:COLORS.textMuted }}>Bank Charge ({b.bankChargePct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(c.bankCharge).toLocaleString()}</div>
                    <div style={{ color:COLORS.textMuted }}>Other Cost ({b.otherCostPct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(c.otherCost).toLocaleString()}</div>
                  </div>
                  <div style={{ marginTop:12, padding:"10px 14px", background:COLORS.primaryBg, borderRadius:8, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <span style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600 }}>Total Cost</span>
                    <span style={{ fontSize:18, fontWeight:800, color:COLORS.primary }}>৳{Math.round(c.totalCost).toLocaleString()}</span>
                  </div>
                  {c.tenderSecurity > 0 && (
                    <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>
                      Estimate range: ৳{Math.round(c.estimateLow).toLocaleString()} – ৳{Math.round(c.estimateHigh).toLocaleString()}
                    </div>
                  )}
                  {c.appBudget > 0 && (
                    <div style={{ marginTop:4, fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>
                      APP Budget: ৳{Math.round(c.appBudget).toLocaleString()}
                    </div>
                  )}
                  <button onClick={()=>setOpeningTarget(b)} style={{ marginTop:10, width:"100%", padding:"9px 12px", borderRadius:8, border:"none", cursor:"pointer", background:"linear-gradient(90deg,#67e8f9,#c8f135)", color:"#111111", fontWeight:700, fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif" }}>
                    📊 Opening Results
                  </button>
                  {(b.generalRank || b.stlRank) && (
                    <div style={{ marginTop:10, display:"flex", gap:8 }}>
                      {b.generalRank && <span style={{ flex:1, textAlign:"center", background:"rgba(196,181,253,0.10)", color:"#a78bfa", fontSize:11, fontWeight:700, padding:"5px 8px", borderRadius:7, border:"1px solid rgba(167,139,250,0.25)" }}>General Rank: {b.generalRank}</span>}
                      {b.stlRank && <span style={{ flex:1, textAlign:"center", background:"rgba(103,232,249,0.10)", color:"#22d3ee", fontSize:11, fontWeight:700, padding:"5px 8px", borderRadius:7, border:"1px solid rgba(34,211,238,0.25)" }}>SLT Rank: {b.stlRank}</span>}
                    </div>
                  )}
                  {(b.peName || b.peContactNumber || b.peDesignation || b.pePlantName) && (
                    <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                      🏢 {b.peName||"—"}{b.peDesignation?`, ${b.peDesignation}`:""}{b.pePlantName?` · ${b.pePlantName}`:""}{b.peContactNumber?` · 📞 ${b.peContactNumber}`:""}
                    </div>
                  )}
                  {(b.manufacturers||[]).filter(m=>m.company_name).length > 0 && (
                    <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                      🏭 {b.manufacturers.filter(m=>m.company_name).map(m=>m.company_name).join(", ")}
                    </div>
                  )}
                  {b.note && (
                    <div style={{ marginTop:6, fontSize:11, color:COLORS.textMuted, background:COLORS.bg, borderRadius:6, padding:"6px 10px", borderLeft:`3px solid ${COLORS.primary}` }}>
                      {b.note}
                    </div>
                  )}
                  <div style={{ marginTop:10, fontSize:11, color:COLORS.primary, fontWeight:600, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                    👤 Created by {b.creatorName || b.byName || "Unknown"}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Modal: Add/Edit with live calculation preview ── */}
      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId?"Edit Bid Calculation":"New Bid Calculation"} width={860}>
        <div style={{ display:"grid", gridTemplateColumns:"minmax(0,1.1fr) minmax(0,0.9fr)", gap:20, width:"100%" }} className="bid-modal-grid">
          {/* LEFT: Inputs */}
          <div style={{ display:"flex", flexDirection:"column", gap:12, minWidth:0 }}>
            <Input label="Project / Item Title *" value={form.title} onChange={f("title")} placeholder="e.g. Medium Voltage Induction Motor"/>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="Tender ID" value={form.tenderId} onChange={fTenderId} placeholder="1249512"/>
              <Input label="Goods Origin" value={form.origin} onChange={f("origin")} placeholder="China"/>
            </div>
            {tenderAutoFillMsg && (
              <div style={{ fontSize:11.5, fontWeight:600, color:COLORS.success, marginTop:-6 }}>{tenderAutoFillMsg}</div>
            )}
            <div>
              <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px", marginBottom:6, display:"block" }}>Project Type</label>
              <div style={{ display:"flex", gap:8 }}>
                {[{v:"NCT",l:"NCT"},{v:"ICT",l:"ICT"}].map(opt => (
                  <button key={opt.v} type="button" onClick={()=>setForm(p=>({ ...p, projectType: opt.v }))}
                    style={{ flex:1, padding:"9px 12px", borderRadius:8, border:`1.5px solid ${form.projectType===opt.v?COLORS.primary:COLORS.border}`, background:form.projectType===opt.v?COLORS.primaryBg:COLORS.card, color:form.projectType===opt.v?COLORS.primary:COLORS.text, fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                    {opt.l}
                  </button>
                ))}
              </div>
              <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:4 }}>
                {form.projectType==="ICT" ? "ICT: just lists bidder amounts — no Lowest Acceptable Bid calculation." : "NCT: full bid analysis with Lowest Acceptable Bid."}
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="APP Budget (৳)" type="number" value={form.appBudget} onChange={f("appBudget")} />
              <Input label="Tender Security (৳)" type="number" value={form.tenderSecurity} onChange={f("tenderSecurity")} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <Input label="Credit Line (৳)" type="number" value={form.creditLine} onChange={f("creditLine")} />
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px" }}>Estimate (৳)</label>
                <div style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.bg, color:COLORS.textMuted, fontFamily:"'Inter','DM Sans',sans-serif" }}>
                  {num(form.tenderSecurity) > 0 ? Math.round(num(form.tenderSecurity)/0.025).toLocaleString() : "—"}
                </div>
              </div>
            </div>

            <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12, marginTop:4 }}>
              <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary, marginBottom:10 }}>💰 Cost Inputs</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <Input label="Goods Price (৳)" type="number" value={form.goodsPrice} onChange={f("goodsPrice")} />
                <Input label="Total Weight (kg)" type="number" value={form.totalWeight} onChange={f("totalWeight")} />
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginTop:10 }}>
                <Input label="Service Cost (৳)" type="number" value={form.serviceCost} onChange={f("serviceCost")} />
                <Input label="PSI Cost (৳)" type="number" value={form.psiCost} onChange={f("psiCost")} />
              </div>
            </div>

            {/* Custom Tax vs Agent Shipment toggle */}
            <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
              <div style={{ fontSize:13, fontWeight:700, marginBottom:8 }}>Select Cost Type</div>
              <div style={{ display:"flex", gap:8, marginBottom:10 }}>
                {[{v:"custom",l:"🛃 Custom Tax"},{v:"agent",l:"🚢 Agent Shipment"}].map(opt => (
                  <button key={opt.v} onClick={()=>setForm(p=>({...p,costMode:opt.v}))}
                    style={{ flex:1, padding:"9px 12px", borderRadius:8, border:`1.5px solid ${form.costMode===opt.v?COLORS.primary:COLORS.border}`, background:form.costMode===opt.v?COLORS.primaryBg:"transparent", color:form.costMode===opt.v?COLORS.primary:COLORS.textMuted, fontWeight:600, fontSize:13, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                    {opt.l}
                  </button>
                ))}
              </div>
              {form.costMode === "custom" ? (
                <Input label="Custom Tax % (of Goods Price)" type="number" value={form.customTaxPct} onChange={f("customTaxPct")} />
              ) : (
                <Input label="Agent Shipment Rate (৳ per kg)" type="number" value={form.agentRatePerKg} onChange={f("agentRatePerKg")} />
              )}
            </div>

            <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
              <div style={{ fontSize:13, fontWeight:700, marginBottom:10 }}>📊 Standard Charges</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 }}>
                <Input label="AIT %" type="number" value={form.aitPct} onChange={f("aitPct")} />
                <Input label="Bank Charge %" type="number" value={form.bankChargePct} onChange={f("bankChargePct")} />
                <Input label="Other Cost %" type="number" value={form.otherCostPct} onChange={f("otherCostPct")} />
              </div>
              <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:6 }}>AIT, Bank Charge & Other Cost are all calculated as % of APP Budget.</div>
            </div>

            {/* Opening Result — Bidder List */}
            <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10, flexWrap:"wrap" }}>
                <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary }}>📨 Opening Result — Bidder List</div>
                <input ref={pdfInputRef} type="file" accept="application/pdf" onChange={handleOpeningReportFile} style={{ display:"none" }} />
                <button type="button" onClick={()=>pdfInputRef.current && pdfInputRef.current.click()} disabled={importParsing}
                  style={{ marginLeft:"auto", background:"none", border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"6px 12px", fontSize:11.5, fontWeight:600, color:COLORS.primary, cursor:importParsing?"default":"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                  {importParsing ? "⏳ Reading PDF…" : "📄 Import from Opening Report (PDF)"}
                </button>
              </div>
              {importError && (
                <div style={{ fontSize:11.5, color:COLORS.danger, marginBottom:10, padding:"8px 10px", background:`${COLORS.danger}15`, borderRadius:8 }}>{importError}</div>
              )}
              {importPreview && (
                <div style={{ marginBottom:14, border:`1px solid ${COLORS.border}`, borderRadius:10, padding:12, background:COLORS.bg }}>
                  <div style={{ fontSize:12, fontWeight:700, marginBottom:8 }}>Found {importPreview.length} bidder{importPreview.length===1?"":"s"} in the PDF — review before replacing the list below:</div>
                  <div style={{ fontSize:11, color:COLORS.textMuted, marginBottom:10 }}>
                    {form.projectType === "ICT"
                      ? "Uses the Net Amount from both the Taka and American Dollar rows for each bidder. Uncheck any row you don't want, or fix a name/amount if the PDF text didn't parse cleanly."
                      : "Uses the \"Quoted Amount (in BDT) with Discount\" column. Uncheck any row you don't want, or fix a name/amount if the PDF text didn't parse cleanly."}
                    {" "}This will replace the current "Opening Result — Bidder List" below with the checked rows — it won't add on top of what's already there.
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:260, overflowY:"auto" }}>
                    {importPreview.map(r => (
                      <div key={r.id} style={{ display:"flex", gap:8, alignItems:"center" }}>
                        <input type="checkbox" checked={r.checked} onChange={e=>updateImportRow(r.id,"checked",e.target.checked)} />
                        <input value={r.name} onChange={e=>updateImportRow(r.id,"name",e.target.value)}
                          style={{ flex:1.4, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 10px", fontSize:12.5, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
                        {form.projectType === "ICT" && (
                          <input type="number" value={r.amount_usd} onChange={e=>updateImportRow(r.id,"amount_usd",e.target.value)} placeholder="$ USD"
                            style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 10px", fontSize:12.5, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
                        )}
                        <input type="number" value={r.amount_bdt} onChange={e=>updateImportRow(r.id,"amount_bdt",e.target.value)} placeholder="৳ BDT"
                          style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"7px 10px", fontSize:12.5, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:"flex", justifyContent:"flex-end", gap:8, marginTop:12 }}>
                    <Btn variant="ghost" onClick={()=>setImportPreview(null)}>Cancel</Btn>
                    <Btn onClick={confirmImportBidders}>🔄 Replace Bidder List</Btn>
                  </div>
                </div>
              )}
              {form.projectType !== "NCT" && (
                <div style={{ marginBottom:12 }}>
                  <Input label="Exchange Rate (1 USD = ? BDT)" type="number" value={form.exchangeRate} onChange={f("exchangeRate")} placeholder="124"/>
                  <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:4 }}>Used only to rank/sort bidders fairly when some quoted in USD and others in BDT — each bidder's own currencies are still shown separately, never merged into one converted total.</div>
                </div>
              )}
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {form.bidders.map(bd => {
                  return (
                    <div key={bd.id}>
                      <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                        <input value={bd.name} onChange={e=>updateBidder(bd.id,"name",e.target.value)} placeholder="Bidder name"
                          style={{ flex:1.2, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                        {form.projectType !== "NCT" && (
                          <input type="number" value={bd.amount_usd} onChange={e=>updateBidder(bd.id,"amount_usd",e.target.value)} placeholder="$ USD amount"
                            style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                        )}
                        <input type="number" value={bd.amount_bdt} onChange={e=>updateBidder(bd.id,"amount_bdt",e.target.value)} placeholder="৳ BDT amount"
                          style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                        <button onClick={()=>removeBidder(bd.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, color:COLORS.danger, flexShrink:0 }}>✕</button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button onClick={addBidder} style={{ marginTop:10, background:"none", border:`1px dashed ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.primary, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", width:"100%" }}>+ Add Bidder</button>

              <div style={{ marginTop:12 }}>
                <Input label="NPPI (28 Days)" type="number" step="0.0001" value={form.nppi} onChange={f("nppi")} placeholder="0.9168"/>
              </div>
            </div>
          </div>

          {/* RIGHT: Live calculation preview */}
          <div style={{ minWidth:0 }}>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary, marginBottom:10 }}>🧮 Live Calculation</div>
              <div style={{ background:COLORS.bg, borderRadius:12, padding:16, border:`1px solid ${COLORS.border}` }}>
                {[
                  ["Goods Price", live.goodsPrice],
                  ["Service Cost", live.serviceCost],
                  ["PSI Cost", live.psiCost],
                  [form.costMode==="custom"?`Custom Tax (${form.customTaxPct||0}%)`:`Agent Shipment (${form.agentRatePerKg||0}/kg)`, live.selectedCost],
                  [`AIT (${form.aitPct||0}%)`, live.ait],
                  [`Bank Charge (${form.bankChargePct||0}%)`, live.bankCharge],
                  [`Other Cost (${form.otherCostPct||0}%)`, live.otherCost],
                ].map(([label,val]) => (
                  <div key={label} style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", borderBottom:`1px solid ${COLORS.border}`, fontSize:12, gap:8 }}>
                    <span style={{ color:COLORS.textMuted, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{label}</span>
                    <span style={{ fontWeight:600, flexShrink:0 }}>৳{Math.round(val).toLocaleString()}</span>
                  </div>
                ))}
                <div style={{ marginTop:12, padding:"12px 14px", background:COLORS.primaryBg, borderRadius:8, textAlign:"center" }}>
                  <div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600 }}>TOTAL COST</div>
                  <div style={{ fontSize:24, fontWeight:800, color:COLORS.primary }}>৳{Math.round(live.totalCost).toLocaleString()}</div>
                </div>
                {live.tenderSecurity > 0 && (
                  <div style={{ marginTop:10, fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>
                    Estimate range: ৳{Math.round(live.estimateLow).toLocaleString()} – ৳{Math.round(live.estimateHigh).toLocaleString()}
                  </div>
                )}
              </div>
            </div>

            {/* Bid Rank */}
            <div style={{ marginTop:18 }}>
              <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary, marginBottom:10 }}>🏆 Bid Position</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <Input label="General Rank" type="number" value={form.generalRank} onChange={f("generalRank")} placeholder="e.g. 1"/>
                <Input label="SLT Rank" type="number" value={form.stlRank} onChange={f("stlRank")} placeholder="e.g. 2"/>
              </div>
            </div>

            {/* PE (End-User) Details */}
            <div style={{ marginTop:18 }}>
              <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary, marginBottom:10 }}>🏢 PE (End-User) Details</div>
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                <Input label="Name" value={form.peName} onChange={f("peName")} placeholder="Contact person name"/>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  <Input label="Designation" value={form.peDesignation} onChange={f("peDesignation")} placeholder="e.g. XEN, Manager"/>
                  <Input label="Contact Number" value={form.peContactNumber} onChange={f("peContactNumber")} placeholder="+880..."/>
                </div>
                <Input label="Plant Name" value={form.pePlantName} onChange={f("pePlantName")} placeholder="e.g. Barapukuria 275 MW"/>
              </div>
            </div>

            {/* Note */}
            <div style={{ marginTop:18 }}>
              <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted, letterSpacing:"0.3px" }}>📝 Note</label>
              <textarea value={form.note} onChange={f("note")} rows={3}
                style={{ width:"100%", boxSizing:"border-box", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
                placeholder="Any additional notes about this bid..."/>
            </div>
          </div>
        </div>

        {/* Manufacturer / Supplier Details — full width, mirrors Database "Add Entry" fields */}
        <div style={{ marginTop:22, borderTop:`1px solid ${COLORS.border}`, paddingTop:16 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div style={{ fontSize:13, fontWeight:700, color:COLORS.primary }}>🏭 Manufacturer / Supplier Details</div>
            <Btn onClick={addManufacturer} style={{ fontSize:12, padding:"6px 14px" }}>+ Add Manufacturer/Supplier</Btn>
          </div>

          {form.manufacturers.length === 0 ? (
            <div style={{ fontSize:12, color:COLORS.textMuted, textAlign:"center", padding:"16px 0", background:COLORS.bg, borderRadius:8, border:`1px dashed ${COLORS.border}` }}>
              No manufacturer/supplier added yet. Click "+ Add Manufacturer/Supplier" to add one — it will also be saved to the Database module.
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {form.manufacturers.map((m, idx) => (
                <div key={m._localId} style={{ background:COLORS.bg, borderRadius:10, padding:14, border:`1px solid ${COLORS.border}`, position:"relative" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                    <span style={{ fontSize:12, fontWeight:700, color:COLORS.textMuted }}>Entry #{idx+1}</span>
                    <button onClick={()=>removeManufacturer(m._localId)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, color:COLORS.danger }}>🗑️ Remove</button>
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }} className="bid-modal-grid">
                    <div>
                      <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Entity Type</label>
                      <select value={m.entity_type} onChange={e=>updateManufacturer(m._localId,"entity_type",e.target.value)}
                        style={{ width:"100%", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:14, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}>
                        {["Client","Manufacturer","Supplier","Distributor","Partner","Other"].map(t=><option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <Input label="Company Name *" value={m.company_name} onChange={e=>updateManufacturer(m._localId,"company_name",e.target.value)} placeholder="Company name"/>
                    <Input label="Phone" value={m.phone} onChange={e=>updateManufacturer(m._localId,"phone",e.target.value)} placeholder="+880..."/>
                    <Input label="Email" value={m.email} onChange={e=>updateManufacturer(m._localId,"email",e.target.value)} placeholder="email@company.com"/>
                    <Input label="Website" value={m.website} onChange={e=>updateManufacturer(m._localId,"website",e.target.value)} placeholder="www.company.com"/>
                    <Input label="Country" value={m.country} onChange={e=>updateManufacturer(m._localId,"country",e.target.value)} placeholder="e.g. China"/>
                    <div style={{ gridColumn:"1 / -1" }}>
                      <Input label="Address" value={m.address} onChange={e=>updateManufacturer(m._localId,"address",e.target.value)} placeholder="Full address"/>
                    </div>
                    <div style={{ gridColumn:"1 / -1" }}>
                      <Input label="Product Details / Tags" value={m.products} onChange={e=>updateManufacturer(m._localId,"products",e.target.value)} placeholder="e.g. Transformer, Circuit Breaker, Cable"/>
                    </div>
                    <div style={{ gridColumn:"1 / -1" }}>
                      <label style={{ fontSize:13, fontWeight:500, color:COLORS.textMuted }}>Note</label>
                      <textarea value={m.note} onChange={e=>updateManufacturer(m._localId,"note",e.target.value)} rows={2}
                        style={{ width:"100%", boxSizing:"border-box", marginTop:6, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 12px", fontSize:13, fontFamily:"'Inter','DM Sans',sans-serif", resize:"vertical", background:COLORS.card, color:COLORS.text }}
                        placeholder="Additional notes..."/>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {form.manufacturers.length > 0 && (
            <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:8 }}>
              💾 These entries will be saved to the Database module when you save this bid calculation.
            </div>
          )}
        </div>

        <div style={{ display:"flex", justifyContent:"flex-end", gap:10, marginTop:20 }}>
          <Btn onClick={()=>setShowModal(false)} variant="ghost">Cancel</Btn>
          <Btn onClick={save} disabled={saving||!form.title.trim()}>{saving?"Saving…":editId?"Update":"Save Bid Calculation"}</Btn>
        </div>
      </Modal>

      {/* Opening Results Analysis — preview from edit form */}
      {showOpeningModal && (
        <BiddingAnalysisModal
          title={form.title||"Untitled Bid"}
          budget={num(form.appBudget)}
          nppi={Number(form.nppi)||0.9168}
          bidders={form.bidders}
          analyze={analyzeBidders}
          exchangeRate={form.exchangeRate}
          projectType={form.projectType||"NCT"}
          onClose={()=>setShowOpeningModal(false)}
        />
      )}

      {/* Opening Results Analysis — from card button */}
      {openingTarget && (
        <BiddingAnalysisModal
          title={openingTarget.title||"Untitled Bid"}
          budget={num(openingTarget.appBudget)}
          nppi={Number(openingTarget.nppi)||0.9168}
          bidders={openingTarget.bidders||[]}
          analyze={analyzeBidders}
          exchangeRate={openingTarget.exchangeRate||"124"}
          projectType={openingTarget.projectType||"NCT"}
          onClose={()=>setOpeningTarget(null)}
        />
      )}
    </div>
  );
}

// ── Bidding Amount Analysis popup (BPPA-style evaluation) ────────
// Normalizes a bidder object from ANY historical schema into {usd, bdt} numbers.
// This app's bidder shape evolved 3 times: oldest = {amount}; then {amount,currency};
// now {amount_usd,amount_bdt}. Earlier this normalization only happened inside the
// edit-form loader (openEdit), so bids viewed via the card's "Opening Results" button
// — which reads the raw saved record directly — never got migrated and silently
// showed "No bid amounts entered yet" even when real legacy data existed. Doing the
// normalization here instead, at the actual point of use, fixes it for every entry
// point at once.
function normalizeBidderAmounts(bd) {
  if (bd.amount_usd !== undefined || bd.amount_bdt !== undefined) {
    return { usd: Number(bd.amount_usd) || 0, bdt: Number(bd.amount_bdt) || 0 };
  }
  if (bd.currency === "USD") return { usd: Number(bd.amount) || 0, bdt: 0 };
  if (bd.amount !== undefined) return { usd: 0, bdt: Number(bd.amount) || 0 }; // oldest shape, or currency==="BDT"
  return { usd: 0, bdt: 0 };
}
// Resolves a bidder's total bid value in BDT terms for analysis/ranking purposes.
// Bidders can quote a combined amount split across both currencies — e.g. USD 1000 +
// BDT 5000 — so the total is the BDT portion plus the USD portion converted using the
// bid form's shared exchange rate (1 USD = X BDT).
function bidderAmountBDT(bd, exchangeRate) {
  const { usd, bdt } = normalizeBidderAmounts(bd);
  return bdt + usd * (Number(exchangeRate) || 0);
}
function bidderHasAmount(bd) {
  const { usd, bdt } = normalizeBidderAmounts(bd);
  return usd !== 0 || bdt !== 0;
}

function BiddingAnalysisModal({ title, budget, nppi, bidders, analyze, onClose, exchangeRate, projectType = "NCT" }) {
  const isICT = projectType === "ICT";
  const isGlass = COLORS.isGlass;
  const result = isICT ? null : analyze(budget, nppi, bidders, exchangeRate);
  const validBidders = bidders.filter(bd => bidderHasAmount(bd));
  // Bids more than 10% over the APP Budget are "Out of Limit" — excluded from the
  // formula (handled in analyzeBidders) and shown with their own red status here.
  const budgetNum = Number(budget) || 0;
  const upperLimit = budgetNum > 0 ? budgetNum * 1.10 : Infinity;

  const ranked = validBidders
    .map(bd => ({ ...bd, amtBDT: bidderAmountBDT(bd, exchangeRate) }))
    .sort((a,b) => a.amtBDT - b.amtBDT);
  const maxAmt = ranked.length ? Math.max(...ranked.map(b => b.amtBDT)) : 0;
  const avatarPalette = ["#c8f135","#f472b6","#60a5fa","#fb923c","#a78bfa","#34d399","#f87171","#facc15"];

  // Rank within acceptable bidders only — position 1, 2, 3... among those who passed
  // the lower-limit threshold AND aren't Out of Limit; everyone else gets a ✕ marker.
  const acceptableRanked = ranked.filter(bd => !isICT && result && bd.amtBDT >= result.lowerLimit && bd.amtBDT <= upperLimit);
  const medal = (rank) => rank===1 ? "🥇" : rank===2 ? "🥈" : rank===3 ? "🥉" : null;

  // Special highlight for Premier Trade Syndicate — applies in both NCT and ICT.
  // Name matching is case-insensitive and partial ("premier trade" is sufficient),
  // so minor spelling variations in the name field still match.
  const isPTS = (name) => /premier\s*trade\s*syndicate/i.test(name||"");

  return (
    <Modal open={true} onClose={onClose} hideHeader width={720}>
      {/* Sticky gradient hero header */}
      <div style={{
        padding: "22px 50px 20px 24px",
        background: isGlass
          ? "rgba(255,255,255,0.05)"
          : isICT
            ? "linear-gradient(135deg, #1a1a1a 0%, #111111 100%)"
            : "linear-gradient(135deg, #1c1c1c 0%, #141414 100%)",
        borderBottom: `1px solid ${isGlass ? "rgba(255,255,255,0.14)" : "#2a2a2a"}`, borderRadius: "20px 20px 0 0",
        position: "sticky", top: 0, zIndex: 2, overflow: "hidden",
      }}>
        <div style={{ position:"absolute", top:-40, right:-40, width:140, height:140, borderRadius:"50%", background: "rgba(232,104,42,0.08)", filter:"blur(10px)" }}/>
        <button onClick={onClose} style={{ position:"absolute", top:16, right:16, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 8, fontSize: 15, cursor: "pointer", color: "#9ca3af", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 3 }}>✕</button>
        <div style={{ display:"flex", alignItems:"center", gap:12, position:"relative" }}>
          <div style={{ width:44, height:44, borderRadius:12, background: "rgba(232,104,42,0.15)", border:"1px solid rgba(232,104,42,0.3)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>📊</div>
          <div style={{ minWidth:0 }}>
            <div style={{ fontSize:17, fontWeight:800, color: "#f1f1f1" }}>Bidding Amount Analysis</div>
            <div style={{ fontSize:13, color: "#6b7280", marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{title}</div>
          </div>
          <span style={{ marginLeft:"auto", flexShrink:0, fontSize:11, fontWeight:800, letterSpacing:"0.5px", padding:"5px 12px", borderRadius:20, background: "rgba(232,104,42,0.18)", border:"1px solid rgba(232,104,42,0.35)", color: "#e8682a" }}>{projectType}</span>
        </div>
      </div>

      <div style={{ padding: "20px 24px 24px", background: isGlass ? "transparent" : "#1c1c1c" }}>
      {!isICT && !result ? (
        <div style={{ textAlign:"center", padding:"50px 0", color:"#6b7280" }}>
          <div style={{ fontSize:40, marginBottom:10 }}>📭</div>
          No bid amounts entered yet.
        </div>
      ) : (
        <>
          {isICT && (
            <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 16px", background: isGlass ? "rgba(255,255,255,0.05)" : "#252525", borderRadius:12, border:`1px solid ${isGlass ? "rgba(255,255,255,0.12)" : "#2a2a2a"}`, marginBottom:18, fontSize:12.5, color:"#6b7280" }}>
              <span style={{ fontSize:18 }}>ℹ️</span>
              ICT project — showing bidder amounts only. Lowest Acceptable Bid analysis doesn't apply here.
            </div>
          )}

          {/* ── Bidder Ranking ── shown FIRST now, stats grid moves to bottom */}
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
            <div style={{ fontSize:13.5, fontWeight:800, color:"#f1f1f1" }}>{isICT ? "📋 Bidder List" : "🏅 Bidder Ranking"}</div>
            <div style={{ fontSize:11, color:"#6b7280" }}>({ranked.length} bidder{ranked.length===1?"":"s"})</div>
            {!isICT && result && <div style={{ marginLeft:"auto", fontSize:11, color:"#22c55e", fontWeight:700 }}>✓ {acceptableRanked.length} acceptable</div>}
          </div>

          <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:22 }}>
            {(() => {
              let acceptableCount = 0;
              return ranked.map((bd, i) => {
                const isOutOfLimit = !isICT && bd.amtBDT > upperLimit;
                const isAcceptable = !isICT && result && !isOutOfLimit && bd.amtBDT >= result.lowerLimit;
                if (isAcceptable) acceptableCount++;
                const acceptableRank = isAcceptable ? acceptableCount : null;
                const pts = isPTS(bd.name);
                const { usd: bdUsd, bdt: bdBdt } = normalizeBidderAmounts(bd);
                const hasUsd = bdUsd !== 0;
                const hasBdt = bdBdt !== 0;
                const barPct = maxAmt > 0 ? Math.max(6, (bd.amtBDT / maxAmt) * 100) : 0;
                const avColor = pts ? "#f59e0b" : avatarPalette[i % avatarPalette.length];

                // Cursor-style: PTS = orange highlight; everyone else = muted gray on dark bg
                const isTopAcceptable = acceptableRank === 1 && !isICT;
                const isSelected = pts; // ONLY Premier Trade Syndicate gets the orange highlight

                const CURSOR_BG         = isGlass ? "rgba(255,255,255,0.05)" : "#1c1c1c";
                const CURSOR_ORANGE     = "#22c55e"; // PTS highlight color — was orange, now green per request
                const CURSOR_GRAY_TEXT  = "#6b7280";
                const CURSOR_BORDER_SEL = "#22c55e66";
                const CURSOR_BORDER_NORM= isGlass ? "rgba(255,255,255,0.12)" : "#2a2a2a";
                const STATUS_GREEN      = "#22c55e"; // ✓ Acceptable
                const STATUS_RED        = "#f43f5e"; // ✕ Below Limit

                const cardBg     = pts ? `linear-gradient(90deg, rgba(34,197,94,0.18), rgba(34,197,94,0.08))` : CURSOR_BG;
                const cardBorder = pts ? CURSOR_BORDER_SEL : CURSOR_BORDER_NORM;
                const nameColor  = pts ? CURSOR_ORANGE : "#f1f1f1";
                const amtColor   = pts ? CURSOR_ORANGE : (isICT ? "#9ca3af" : (isAcceptable ? STATUS_GREEN : STATUS_RED));
                const checkColor = CURSOR_ORANGE;

                return (
                  <div key={bd.id} style={{ position:"relative", borderRadius:10, padding:"11px 14px", background:cardBg, border:`1px solid ${cardBorder}`, overflow:"hidden", transition:"background 0.15s" }}>
                    {pts && (
                      <div style={{ position:"absolute", bottom:0, right:0, background:`linear-gradient(135deg,${CURSOR_ORANGE},#15803d)`, color:"#fff", fontSize:9, fontWeight:800, padding:"2px 10px", borderRadius:"8px 0 10px 0", letterSpacing:"0.4px" }}>
                        🌟 PREMIER TRADE SYNDICATE
                      </div>
                    )}
                    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                      {/* Rank / medal — larger size, no avatar circle */}
                      <div style={{ width:36, textAlign:"center", flexShrink:0 }}>
                        {isICT ? (
                          <span style={{ fontSize:15, fontWeight:800, color:CURSOR_GRAY_TEXT }}>#{i+1}</span>
                        ) : isAcceptable ? (
                          pts
                            ? <span style={{ fontSize:22, color:checkColor, fontWeight:900, lineHeight:1 }}>✓</span>
                            : medal(acceptableRank)
                              ? <span style={{ fontSize:24, lineHeight:1 }}>{medal(acceptableRank)}</span>
                              : <span style={{ fontSize:15, fontWeight:900, color:"#9ca3af" }}>#{acceptableRank}</span>
                        ) : (
                          <span style={{ fontSize:16, color:STATUS_RED, fontWeight:800 }}>✕</span>
                        )}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13.5, fontWeight: isSelected ? 700 : 400, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color: nameColor }}>
                          {bd.name||"—"}
                        </div>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
                        <div style={{ fontSize:14, fontWeight: isSelected ? 800 : 500, color: amtColor, whiteSpace:"nowrap" }}>
                          {isICT
                            ? [hasUsd && `$${bdUsd.toLocaleString()}`, hasBdt && `৳${bdBdt.toLocaleString()}`].filter(Boolean).join("  +  ") || "—"
                            : `৳${Math.round(bd.amtBDT).toLocaleString()}`}
                        </div>
                        {!isICT && (
                          <span style={{ display:"inline-block", fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:20, whiteSpace:"nowrap", background:isAcceptable ? "rgba(34,197,94,0.15)" : "rgba(244,63,94,0.15)", color:isAcceptable ? STATUS_GREEN : STATUS_RED }}>
                            {isAcceptable ? "✓ Acceptable" : isOutOfLimit ? "✕ Out of Limit" : "✕ Below Limit"}
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div style={{ marginTop:8, height:3, borderRadius:2, background: isGlass ? "rgba(255,255,255,0.10)" : "#2a2a2a", overflow:"hidden" }}>
                      <div style={{ height:"100%", width:`${barPct}%`, borderRadius:2, background: pts ? `linear-gradient(90deg,${CURSOR_ORANGE},#15803d)` : "#3a3a3a", transition:"width 0.4s ease" }}/>
                    </div>
                  </div>
                );
              });
            })()}
            {ranked.length===0 && (
              <div style={{ padding:"30px", textAlign:"center", color:COLORS.textMuted, fontSize:13 }}>No bid amounts entered yet.</div>
            )}
          </div>

          {/* ── Stats grid at the BOTTOM for NCT — moved here from top ── */}
          {!isICT && result && (<>
            <div style={{ fontSize:13, fontWeight:800, color:"#f1f1f1", marginBottom:10 }}>📈 Analysis Summary</div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, marginBottom:14 }} className="two-col">
              {[
                ["💰","Budget", budget],
                ["📐",`NPPI Adjusted (${nppi})`, result.nppiAdjusted],
                ["📊","Average Bid", result.avgBid],
                ["⚖️","Weighted Avg", result.wa],
                ["📉","Std. Deviation", result.sd],
                ["🎯","Lower Limit", result.lowerLimit],
              ].map(([icon,label,val]) => (
                <div key={label} style={{ background: isGlass ? "rgba(255,255,255,0.05)" : "#252525", borderRadius:12, padding:"12px 14px", border:`1px solid ${isGlass ? "rgba(255,255,255,0.12)" : "#2a2a2a"}` }}>
                  <div style={{ fontSize:16, marginBottom:4 }}>{icon}</div>
                  <div style={{ fontSize:10.5, color:"#6b7280", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.3px" }}>{label}</div>
                  <div style={{ fontSize:15, fontWeight:800, marginTop:2, color:"#e5e7eb" }}>৳{Math.round(val).toLocaleString()}</div>
                </div>
              ))}
            </div>
            <div style={{ padding:"18px 20px", borderRadius:14, textAlign:"center", marginBottom:8, position:"relative", overflow:"hidden", background:"linear-gradient(135deg, rgba(232,104,42,0.18), rgba(232,104,42,0.08))", border:`1px solid rgba(232,104,42,0.35)` }}>
              <div style={{ fontSize:11, color:"#9ca3af", fontWeight:700, letterSpacing:"0.8px" }}>🏆 LOWEST ACCEPTABLE BID</div>
              <div style={{ fontSize:28, fontWeight:900, color:"#e8682a", marginTop:4, letterSpacing:"-0.5px" }}>
                {result.lowestAcceptable!=null ? `৳${Math.round(result.lowestAcceptable).toLocaleString()}` : "— No acceptable bid"}
              </div>
            </div>
          </>)}
        </>
      )}

      <div style={{ display:"flex", justifyContent:"flex-end", marginTop:20 }}>
        <Btn onClick={onClose} variant="ghost">Close</Btn>
      </div>
      </div>
    </Modal>
  );
}

// ── PROJECT EXECUTION COST ──────────────────────────────────────
// Normalize a Tender ID for comparison: strips invisible/zero-width characters and
// ALL whitespace (not just leading/trailing — .trim() alone misses spaces typed/pasted
// in the middle, e.g. "1265 230"), and lowercases. This makes matching resilient to
// values copy-pasted from eProcure/PDF sources that often carry hidden characters.
function normalizeTenderId(v) {
  return String(v ?? "")
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "") // zero-width & non-breaking space chars
    .replace(/\s+/g, "")                          // any remaining whitespace, anywhere
    .toLowerCase();
}
// Digits-only fallback — catches cases where one side has a stray dash/slash/prefix
// (e.g. "TID-1265230" vs "1265230") but they clearly refer to the same tender.
function digitsOnly(v) {
  return String(v ?? "").replace(/\D/g, "");
}

function ProjectExecutionPanel({ user, execs, bids = [], awardedTasks = [], reload }) {
  const isManager = isManagerOrCEO(user.role);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [biddingDetailsTarget, setBiddingDetailsTarget] = useState(null); // exec record whose linked bid is being viewed
  const [projectStatusTarget, setProjectStatusTarget] = useState(null);   // exec record whose linked awarded task is being viewed

  // Find the Bidding Calculation entry matching this exec record's Tender ID
  function findLinkedBid(tenderId) {
    if (!tenderId) return null;
    const needle = normalizeTenderId(tenderId);
    if (!needle) return null;
    const exact = bids.find(b => normalizeTenderId(b.tenderId) === needle);
    if (exact) return exact;
    // Fallback: compare digits only, so formatting differences don't cause a false "not found"
    const needleDigits = digitsOnly(tenderId);
    if (!needleDigits) return null;
    return bids.find(b => digitsOnly(b.tenderId) === needleDigits) || null;
  }
  // Find the Awarded task matching this exec record's Tender ID
  function findLinkedAwardedTask(tenderId) {
    if (!tenderId) return null;
    const needle = normalizeTenderId(tenderId);
    if (!needle) return null;
    const exact = awardedTasks.find(t => normalizeTenderId(t.id) === needle);
    if (exact) return exact;
    const needleDigits = digitsOnly(tenderId);
    if (!needleDigits) return null;
    return awardedTasks.find(t => digitsOnly(t.id) === needleDigits) || null;
  }

  const emptyForm = {
    title: "", tenderId: "",
    pis: [{ id:1, piNo:"", value:"", currency:"BDT" }],
    items: [
      { id:1, label:"", date:"", reference:"", amount:"", currency:"BDT" },
    ],
  };
  const [form, setForm] = useState(emptyForm);
  const fTitle = e => setForm(p=>({...p, title:e.target.value}));
  const fTender = e => {
    const clean = e.target.value.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "");
    setForm(p=>({...p, tenderId:clean}));
  };
  const CURRENCIES = ["BDT","USD","RMB","EURO"];
  const CUR_SYMBOL = { BDT:"৳", USD:"$", RMB:"¥", EURO:"€" };

  // ── PI management ──────────────────────────────────────────
  function updatePI(id, key, val) {
    setForm(p => ({ ...p, pis: p.pis.map(pi => pi.id===id ? { ...pi, [key]:val } : pi) }));
  }
  function addPI() {
    setForm(p => ({ ...p, pis: [...p.pis, { id:Date.now(), piNo:"", value:"", currency:"BDT" }] }));
  }
  function removePI(id) {
    setForm(p => ({ ...p, pis: p.pis.filter(pi=>pi.id!==id) }));
  }

  // ── Payment Breakdown (cost lines) management ────────────────
  function updateItem(id, key, val) {
    setForm(p => ({ ...p, items: p.items.map(it => it.id===id ? { ...it, [key]:val } : it) }));
  }
  function addItem() {
    setForm(p => ({ ...p, items: [...p.items, { id:Date.now(), label:"", date:"", reference:"", amount:"", currency:"BDT" }] }));
  }
  function removeItem(id) {
    setForm(p => ({ ...p, items: p.items.filter(it=>it.id!==id) }));
  }

  // Totals — converted to BDT-equivalent display is out of scope (no live FX), so totals are grouped per currency
  function sumByCurrency(rows, amountKey="amount") {
    const sums = { BDT:0, USD:0, RMB:0 };
    rows.forEach(r => { sums[r.currency||"BDT"] += Number(r[amountKey])||0; });
    return sums;
  }
  const piTotals = sumByCurrency(form.pis, "value");
  const paymentTotals = sumByCurrency(form.items, "amount");
  const remainingTotals = { BDT: piTotals.BDT-paymentTotals.BDT, USD: piTotals.USD-paymentTotals.USD, RMB: piTotals.RMB-paymentTotals.RMB };
  const totalBDT = form.items.reduce((s,it)=> s + (it.currency==="BDT" ? (Number(it.amount)||0) : 0), 0); // legacy single-total for card view (BDT only)

  function openNew() { setForm(emptyForm); setEditId(null); setShowModal(true); }
  function openEdit(e) {
    setForm({
      title:e.title||"", tenderId:e.tenderId||"",
      pis: (e.pis && e.pis.length) ? e.pis : emptyForm.pis,
      items: e.items && e.items.length ? e.items.map(it=>({ currency:"BDT", date:"", reference:"", ...it })) : emptyForm.items,
    });
    setEditId(e.id); setShowModal(true);
  }
  async function save() {
    if (!form.title.trim()) { alert("Project title is required."); return; }
    setSaving(true);
    const existingExec = editId ? execs.find(x=>x.id===editId) : null;
    const fixedCreatorName = existingExec ? (existingExec.creatorName || existingExec.byName || user.name) : user.name;
    const payload = { ...form, piTotals, paymentTotals, remainingTotals, calculatedAt:new Date().toLocaleString(), byName:user.name, creatorName: fixedCreatorName };
    const note = JSON.stringify(payload);
    if (editId) {
      await db.update("companies", editId, { note, company_name:form.title, updated_at:new Date().toISOString() });
    } else {
      await db.insert("companies", { id:Math.floor(Math.random()*2000000000), entity_type:"exec_cost", company_name:form.title, note, created_by:user.id, created_at:new Date().toISOString(), updated_at:new Date().toISOString() });
    }
    await reload(); setSaving(false); setShowModal(false);
  }
  async function deleteExec(id) {
    if (!window.confirm("Delete this execution cost record?")) return;
    await db.delete("companies", id); await reload();
  }

  const filtered = execs.filter(e => !search || String(e.title||"").toLowerCase().includes(search.toLowerCase()))
    .sort((a,b) => (b.created_at||"").localeCompare(a.created_at||"") || Number(b.id)-Number(a.id));
  const ICONS = { "Manufacturing Cost":"🏭", "Transportation":"🚚", "Freight Charge":"🚢", "PLI Cost":"📦", "Test Cost":"🧪", "Others":"📎" };

  return (
    <div>
      <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap", alignItems:"center" }}>
        <input placeholder="🔍 Search by project title..." value={search} onChange={e=>setSearch(e.target.value)}
          style={{ flex:1, minWidth:200, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"9px 14px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}/>
        {isManager && <Btn onClick={openNew}>+ New Execution Cost</Btn>}
      </div>

      {filtered.length===0 ? (
        <Card style={{ textAlign:"center", padding:"50px 20px" }}>
          <div style={{ fontSize:32, marginBottom:8 }}>⚙️</div>
          <div style={{ fontSize:15, fontWeight:600, color:COLORS.textMuted }}>No execution cost records yet</div>
          <div style={{ fontSize:13, color:COLORS.textMuted, marginTop:4 }}>Click "+ New Execution Cost" to break down your first project's costs</div>
        </Card>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(320px,1fr))", gap:14 }}>
          {filtered.map(e => {
            const pis = e.pis || [];
            const items = e.items || [];
            const piSum = sumByCurrency(pis, "value");
            const paySum = sumByCurrency(items, "amount");
            const remSum = { BDT:piSum.BDT-paySum.BDT, USD:piSum.USD-paySum.USD, RMB:piSum.RMB-paySum.RMB };
            return (
              <Card key={e.id} style={{ padding:0, overflow:"hidden" }}>
                <div style={{ height:4, background:"linear-gradient(90deg,#67e8f9,#c8f135)" }}/>
                <div style={{ padding:"16px 18px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                    <div style={{ minWidth:0, flex:1 }}>
                      <div style={{ fontSize:15, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{e.title}</div>
                      <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>Tender: {e.tenderId||"—"}</div>
                      <div style={{ fontSize:11, color:COLORS.primary, marginTop:2, fontWeight:600 }}>👤 {e.creatorName || e.byName || "Unknown"}</div>
                    </div>
                    {isManager && (
                      <div style={{ display:"flex", gap:4, flexShrink:0 }}>
                        <button onClick={()=>openEdit(e)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>✏️</button>
                        <button onClick={()=>deleteExec(e.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14 }}>🗑️</button>
                      </div>
                    )}
                  </div>

                  {pis.filter(pi=>pi.piNo||pi.value).length > 0 && (
                    <div style={{ marginBottom:10 }}>
                      <div style={{ fontSize:10, fontWeight:700, color:COLORS.textMuted, textTransform:"uppercase", letterSpacing:"0.5px", marginBottom:4 }}>PI Values</div>
                      {pis.filter(pi=>pi.piNo||pi.value).map(pi => (
                        <div key={pi.id} style={{ display:"flex", justifyContent:"space-between", fontSize:12 }}>
                          <span style={{ color:COLORS.textMuted }}>📄 {pi.piNo||"—"}</span>
                          <span style={{ fontWeight:600 }}>{CUR_SYMBOL[pi.currency||"BDT"]}{Number(pi.value||0).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                    {items.filter(it=>it.label).map(it => (
                      <div key={it.id} style={{ display:"flex", justifyContent:"space-between", fontSize:12 }}>
                        <span style={{ color:COLORS.textMuted }}>{ICONS[it.label]||"•"} {it.label}{it.date?` (${it.date})`:""}</span>
                        <span style={{ fontWeight:600 }}>{CUR_SYMBOL[it.currency||"BDT"]}{Number(it.amount||0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop:12, padding:"10px 14px", background:"rgba(103,232,249,0.10)", borderRadius:8 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <span style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600 }}>Total Payment</span>
                      <span style={{ fontSize:16, fontWeight:800, color:"#22d3ee" }}>
                        {CURRENCIES.filter(c=>paySum[c]>0).map(c=>`${CUR_SYMBOL[c]}${paySum[c].toLocaleString()}`).join(" + ") || "—"}
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const relevantCurrencies = CURRENCIES.filter(c=>piSum[c]>0||paySum[c]>0);
                    const isFullyPaid = relevantCurrencies.length>0 && relevantCurrencies.every(c=>Math.round(remSum[c])<=0);
                    return (
                      <div style={{ marginTop:8, padding:"10px 14px", background: isFullyPaid ? "rgba(34,197,94,0.12)" : COLORS.primaryBg, borderRadius:8 }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                          <span style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600 }}>Remaining Payment</span>
                          {isFullyPaid ? (
                            <span style={{ fontSize:14, fontWeight:800, color:"#22c55e", display:"flex", alignItems:"center", gap:5 }}>✅ Full Paid</span>
                          ) : (
                            <span style={{ fontSize:16, fontWeight:800, color:COLORS.primary }}>
                              {relevantCurrencies.map(c=>`${CUR_SYMBOL[c]}${remSum[c].toLocaleString()}`).join(" + ") || "—"}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <div style={{ display:"flex", gap:8, marginTop:12 }}>
                    <button onClick={()=>setBiddingDetailsTarget(e)}
                      style={{ flex:1, padding:"7px 10px", borderRadius:8, border:`1px solid ${COLORS.primary}55`, background:COLORS.primaryBg, color:COLORS.primary, fontSize:11.5, fontWeight:700, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                      📋 Bidding Details
                    </button>
                    <button onClick={()=>setProjectStatusTarget(e)}
                      style={{ flex:1, padding:"7px 10px", borderRadius:8, border:"1px solid #22c55e55", background:"rgba(34,197,94,0.10)", color:"#22c55e", fontSize:11.5, fontWeight:700, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif" }}>
                      📍 Project Status
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={showModal} onClose={()=>setShowModal(false)} title={editId?"Edit Execution Cost":"New Project Execution Cost"} width={760}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <Input label="Project / Item Title *" value={form.title} onChange={fTitle} placeholder="e.g. Medium Voltage Induction Motor"/>
          <Input label="Tender ID" value={form.tenderId} onChange={fTender} placeholder="1249512"/>

          {/* PI Values */}
          <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
            <div style={{ fontSize:13, fontWeight:700, marginBottom:10 }}>📄 PI Value</div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {form.pis.map(pi => (
                <div key={pi.id} style={{ display:"flex", gap:8, alignItems:"center" }}>
                  <input value={pi.piNo} onChange={e=>updatePI(pi.id,"piNo",e.target.value)} placeholder="PI No."
                    style={{ flex:1.2, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                  <input type="number" value={pi.value} onChange={e=>updatePI(pi.id,"value",e.target.value)} placeholder="Value"
                    style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                  <select value={pi.currency} onChange={e=>updatePI(pi.id,"currency",e.target.value)}
                    style={{ width:80, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 6px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}>
                    {CURRENCIES.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                  <button onClick={()=>removePI(pi.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, color:COLORS.danger, flexShrink:0 }}>✕</button>
                </div>
              ))}
            </div>
            <button onClick={addPI} style={{ marginTop:10, background:"none", border:`1px dashed ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.primary, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", width:"100%" }}>+ Add PI</button>
          </div>

          {/* Payment Breakdown */}
          <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
            <div style={{ fontSize:13, fontWeight:700, marginBottom:10 }}>💵 Payment Breakdown</div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {form.items.map(it => (
                <div key={it.id} style={{ background:COLORS.bg, borderRadius:8, padding:10, border:`1px solid ${COLORS.border}` }}>
                  <div style={{ display:"flex", gap:8, marginBottom:8, alignItems:"center" }}>
                    <input value={it.label} onChange={e=>updateItem(it.id,"label",e.target.value)} placeholder="Field of Payment"
                      style={{ flex:1, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 12px", fontSize:13, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                    <button onClick={()=>removeItem(it.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, color:COLORS.danger, flexShrink:0 }}>✕</button>
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 0.7fr", gap:8 }} className="bid-modal-grid">
                    <input type="date" value={it.date} onChange={e=>updateItem(it.id,"date",e.target.value)}
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 10px", fontSize:12, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                    <input value={it.reference} onChange={e=>updateItem(it.id,"reference",e.target.value)} placeholder="Reference"
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 10px", fontSize:12, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                    <input type="number" value={it.amount} onChange={e=>updateItem(it.id,"amount",e.target.value)} placeholder="Amount"
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 10px", fontSize:12, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif", boxSizing:"border-box" }}/>
                    <select value={it.currency} onChange={e=>updateItem(it.id,"currency",e.target.value)}
                      style={{ border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"8px 6px", fontSize:12, background:COLORS.card, color:COLORS.text, fontFamily:"'Inter','DM Sans',sans-serif" }}>
                      {CURRENCIES.map(c=><option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={addItem} style={{ marginTop:10, background:"none", border:`1px dashed ${COLORS.border}`, borderRadius:8, padding:"8px 14px", fontSize:12, color:COLORS.primary, cursor:"pointer", fontFamily:"'Inter','DM Sans',sans-serif", width:"100%" }}>+ Add Cost Line</button>
          </div>

          {/* Totals summary */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }} className="bid-modal-grid">
            <div style={{ padding:"14px 18px", background:"rgba(103,232,249,0.10)", borderRadius:10 }}>
              <div style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600, marginBottom:6 }}>Total PI Value</div>
              {CURRENCIES.filter(c=>piTotals[c]>0).map(c => (
                <div key={c} style={{ fontSize:16, fontWeight:800, color:"#22d3ee" }}>{CUR_SYMBOL[c]}{piTotals[c].toLocaleString()}</div>
              ))}
              {CURRENCIES.every(c=>piTotals[c]===0) && <div style={{ fontSize:16, fontWeight:800, color:"#22d3ee" }}>—</div>}
            </div>
            {(() => {
              const relevantCurrencies = CURRENCIES.filter(c=>piTotals[c]>0||paymentTotals[c]>0);
              const isFullyPaid = relevantCurrencies.length>0 && relevantCurrencies.every(c=>Math.round(remainingTotals[c])<=0);
              return (
                <div style={{ padding:"14px 18px", background: isFullyPaid ? "rgba(34,197,94,0.12)" : COLORS.primaryBg, borderRadius:10 }}>
                  <div style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600, marginBottom:6 }}>Remaining Payment</div>
                  {isFullyPaid ? (
                    <div style={{ fontSize:16, fontWeight:800, color:"#22c55e", display:"flex", alignItems:"center", gap:6 }}>✅ Full Paid</div>
                  ) : relevantCurrencies.length ? (
                    relevantCurrencies.map(c => (
                      <div key={c} style={{ fontSize:16, fontWeight:800, color:COLORS.primary }}>{CUR_SYMBOL[c]}{remainingTotals[c].toLocaleString()}</div>
                    ))
                  ) : (
                    <div style={{ fontSize:16, fontWeight:800, color:COLORS.primary }}>—</div>
                  )}
                </div>
              );
            })()}
          </div>
          <div style={{ fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>Remaining Payment = Total PI Value − Total Payment Breakdown (calculated per currency)</div>

          <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
            <Btn onClick={()=>setShowModal(false)} variant="ghost">Cancel</Btn>
            <Btn onClick={save} disabled={saving||!form.title.trim()}>{saving?"Saving…":editId?"Update":"Save Execution Cost"}</Btn>
          </div>
        </div>
      </Modal>

      {/* BIDDING DETAILS — full card view of the linked Bidding Calculation, matching the Bidding Calculation tab exactly */}
      <Modal open={!!biddingDetailsTarget} onClose={()=>setBiddingDetailsTarget(null)} title="📋 Bidding Details" width={420}>
        {(() => {
          if (!biddingDetailsTarget) return null;
          const b = findLinkedBid(biddingDetailsTarget.tenderId);
          if (!b) {
            return (
              <div style={{ textAlign:"center", padding:"24px 10px", color:COLORS.textMuted }}>
                <div style={{ fontSize:32, marginBottom:10 }}>🔍</div>
                <div style={{ fontWeight:600, marginBottom:4 }}>No matching Bidding Calculation found</div>
                <div style={{ fontSize:12 }}>
                  Tender ID <b>{biddingDetailsTarget.tenderId || "—"}</b> doesn't match any saved entry in Bidding Calculation.
                  Create or check the Tender ID there first.
                </div>
              </div>
            );
          }
          const num = v => Number(v) || 0;
          const goodsPrice = num(b.goodsPrice);
          const serviceCost = num(b.serviceCost);
          const psiCost = num(b.psiCost);
          const totalWeight = num(b.totalWeight);
          const appBudget = num(b.appBudget);
          const tenderSecurity = num(b.tenderSecurity);
          const customTax = goodsPrice * (num(b.customTaxPct)/100);
          const agentShipment = totalWeight * num(b.agentRatePerKg);
          const selectedCost = b.costMode === "custom" ? customTax : agentShipment;
          const ait = appBudget * (num(b.aitPct)/100);
          const bankCharge = appBudget * (num(b.bankChargePct)/100);
          const otherCost = appBudget * (num(b.otherCostPct)/100);
          const totalCost = goodsPrice + serviceCost + psiCost + selectedCost + ait + bankCharge + otherCost;
          const estimateLow = tenderSecurity > 0 ? tenderSecurity/0.03 : 0;
          const estimateHigh = tenderSecurity > 0 ? tenderSecurity/0.02 : 0;

          return (
            <Card style={{ padding:0, overflow:"hidden" }}>
              <div style={{ height:4, background:"linear-gradient(90deg,#c8f135,#f472b6)" }}/>
              <div style={{ padding:"16px 18px" }}>
                <div style={{ marginBottom:8 }}>
                  <div style={{ fontSize:15, fontWeight:700 }}>{b.title}</div>
                  <div style={{ fontSize:11, color:COLORS.textMuted, marginTop:2 }}>Tender: {b.tenderId||"—"} · {b.origin||"—"} · <span style={{ color:(b.projectType||"NCT")==="ICT"?(COLORS.warning??"#f59e0b"):COLORS.primary, fontWeight:700 }}>{b.projectType||"NCT"}</span></div>
                </div>

                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginTop:10, fontSize:12 }}>
                  <div style={{ color:COLORS.textMuted }}>Goods Price</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{goodsPrice.toLocaleString()}</div>
                  {serviceCost > 0 && <><div style={{ color:COLORS.textMuted }}>Service Cost</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{serviceCost.toLocaleString()}</div></>}
                  {psiCost > 0 && <><div style={{ color:COLORS.textMuted }}>PSI Cost</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{psiCost.toLocaleString()}</div></>}
                  <div style={{ color:COLORS.textMuted }}>{b.costMode==="custom"?`Custom Tax (${b.customTaxPct}%)`:`Agent Shipment (${b.agentRatePerKg}/kg)`}</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(selectedCost).toLocaleString()}</div>
                  <div style={{ color:COLORS.textMuted }}>AIT ({b.aitPct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(ait).toLocaleString()}</div>
                  <div style={{ color:COLORS.textMuted }}>Bank Charge ({b.bankChargePct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(bankCharge).toLocaleString()}</div>
                  <div style={{ color:COLORS.textMuted }}>Other Cost ({b.otherCostPct}%)</div><div style={{ textAlign:"right", fontWeight:600 }}>৳{Math.round(otherCost).toLocaleString()}</div>
                </div>

                <div style={{ marginTop:12, padding:"10px 14px", background:COLORS.primaryBg, borderRadius:8, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={{ fontSize:12, color:COLORS.textMuted, fontWeight:600 }}>Total Cost</span>
                  <span style={{ fontSize:18, fontWeight:800, color:COLORS.primary }}>৳{Math.round(totalCost).toLocaleString()}</span>
                </div>

                {tenderSecurity > 0 && (
                  <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>
                    Estimate range: ৳{Math.round(estimateLow).toLocaleString()} – ৳{Math.round(estimateHigh).toLocaleString()}
                  </div>
                )}
                {appBudget > 0 && (
                  <div style={{ marginTop:4, fontSize:11, color:COLORS.textMuted, textAlign:"center" }}>
                    APP Budget: ৳{Math.round(appBudget).toLocaleString()}
                  </div>
                )}

                {(b.generalRank || b.stlRank) && (
                  <div style={{ marginTop:10, display:"flex", gap:8 }}>
                    {b.generalRank && <span style={{ flex:1, textAlign:"center", background:"rgba(196,181,253,0.10)", color:"#a78bfa", fontSize:11, fontWeight:700, padding:"5px 8px", borderRadius:7, border:"1px solid rgba(167,139,250,0.25)" }}>General Rank: {b.generalRank}</span>}
                    {b.stlRank && <span style={{ flex:1, textAlign:"center", background:"rgba(103,232,249,0.10)", color:"#22d3ee", fontSize:11, fontWeight:700, padding:"5px 8px", borderRadius:7, border:"1px solid rgba(34,211,238,0.25)" }}>SLT Rank: {b.stlRank}</span>}
                  </div>
                )}
                {(b.peName || b.peContactNumber || b.peDesignation || b.pePlantName) && (
                  <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                    🏢 {b.peName||"—"}{b.peDesignation?`, ${b.peDesignation}`:""}{b.pePlantName?` · ${b.pePlantName}`:""}{b.peContactNumber?` · 📞 ${b.peContactNumber}`:""}
                  </div>
                )}
                {(b.manufacturers||[]).filter(m=>m.company_name).length > 0 && (
                  <div style={{ marginTop:8, fontSize:11, color:COLORS.textMuted, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                    🏭 {b.manufacturers.filter(m=>m.company_name).map(m=>m.company_name).join(", ")}
                  </div>
                )}
                {b.note && (
                  <div style={{ marginTop:6, fontSize:11, color:COLORS.textMuted, background:COLORS.bg, borderRadius:6, padding:"6px 10px", borderLeft:`3px solid ${COLORS.primary}` }}>
                    {b.note}
                  </div>
                )}
                <div style={{ marginTop:10, fontSize:11, color:COLORS.primary, fontWeight:600, borderTop:`1px solid ${COLORS.border}`, paddingTop:8 }}>
                  👤 Created by {b.creatorName || b.byName || "Unknown"}
                </div>

                <div style={{ display:"flex", justifyContent:"flex-end", marginTop:12 }}>
                  <Btn variant="ghost" onClick={()=>setBiddingDetailsTarget(null)}>Close</Btn>
                </div>
              </div>
            </Card>
          );
        })()}
      </Modal>

      {/* PROJECT STATUS — read-only view of the linked Awarded task for this project */}
      <Modal open={!!projectStatusTarget} onClose={()=>setProjectStatusTarget(null)} title="📍 Project Status" width={520}>
        {(() => {
          if (!projectStatusTarget) return null;
          const t = findLinkedAwardedTask(projectStatusTarget.tenderId);
          if (!t) {
            return (
              <div style={{ textAlign:"center", padding:"24px 10px", color:COLORS.textMuted }}>
                <div style={{ fontSize:32, marginBottom:10 }}>🔍</div>
                <div style={{ fontWeight:600, marginBottom:4 }}>No matching Awarded task found</div>
                <div style={{ fontSize:12 }}>
                  Tender ID <b>{projectStatusTarget.tenderId || "—"}</b> doesn't match any task currently in Task Management → Awarded.
                </div>
              </div>
            );
          }
          const cur = t.contract_currency || "BDT";
          const sym = cur === "USD" ? "$" : cur === "EUR" ? "€" : "৳";
          const contractNum = Number(t.contract_amount) || 0;
          const receivedNum = Number(t.received_bill) || 0;
          const aitPct = Number(t.ait_percent) || 0;
          const vatPct = Number(t.vat_percent) || 0;
          const billCalc = calcBill(contractNum, aitPct, vatPct, receivedNum, t.payment_type, t.bp_first_percent, t.bp_retention_percent);
          const aitAmt = billCalc.aitTotal;
          const vatAmt = billCalc.vatTotal;
          const remaining = billCalc.remaining;

          const row = (label, value) => (
            <>
              <div style={{ color:COLORS.textMuted }}>{label}</div>
              <div style={{ textAlign:"right", fontWeight:600 }}>{value}</div>
            </>
          );

          return (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div>
                <div style={{ fontSize:15, fontWeight:700 }}>{t.title || "—"}</div>
                <div style={{ fontSize:12, color:COLORS.textMuted, marginTop:2 }}>Tender ID: {t.id}</div>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, fontSize:12, background:COLORS.bg, borderRadius:10, padding:"12px 14px", border:`1px solid ${COLORS.border}` }}>
                {row("Delivery Date", t.delivery_date || "—")}
                {row("Goods Delivered at Site", t.goods_delivered_date || "—")}
                {row("Contract Amount", contractNum > 0 ? `${sym}${contractNum.toLocaleString()}` : "—")}
                {row("Status", t.awarded_status || "—")}
                {row("Received Bill", `${sym}${receivedNum.toLocaleString()}`)}
                {row("AIT (%)", `${aitPct}%`)}
                {row("VAT (%)", `${vatPct}%`)}
                {row("Payment Type", t.payment_type === "bp" ? "BP" : "General")}
                {t.payment_type === "bp" && row("BP split", `${billCalc.firstPct}% first · ${billCalc.retPct}% retention`)}
                {t.payment_type === "bp" && row("Retention held", `${sym}${Math.round(billCalc.retention).toLocaleString()}`)}
              </div>

              <div style={{ background: remaining > 0 ? "#1a0510" : "#0f1a10", border:`1px solid ${remaining > 0 ? COLORS.danger : COLORS.success}44`, borderRadius:10, padding:"12px 14px" }}>
                <div style={{ fontSize:11, color:COLORS.textMuted, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.5px", marginBottom:3 }}>Remaining Bill</div>
                <div style={{ fontSize:18, fontWeight:800, color: remaining > 0 ? COLORS.danger : COLORS.success }}>{contractNum > 0 ? `${sym}${Math.round(remaining).toLocaleString()}` : "—"}</div>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, fontSize:12 }}>
                {row("RMR Date", t.rmr_date || "—")}
              </div>

              <div style={{ display:"flex", justifyContent:"flex-end" }}>
                <Btn variant="ghost" onClick={()=>setProjectStatusTarget(null)}>Close</Btn>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
