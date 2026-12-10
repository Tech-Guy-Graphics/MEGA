// ==========================================
// 1. CONFIGURATION
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyD1qmVr4DNOK7GVSlqIIAgwtx-IMsmHVjc",
  authDomain: "mega-charity.firebaseapp.com",
  databaseURL: "https://mega-charity-default-rtdb.firebaseio.com",
  projectId: "mega-charity",
  storageBucket: "mega-charity.firebasestorage.app",
  messagingSenderId: "832096564185",
  appId: "1:832096564185:web:ba62662ada19f6e0569fc8"
};

const DISCORD_CONFIG = {
  clientId: "1577793539985776753",
  redirectUri: window.location.origin + window.location.pathname
};

const TILTIFY_API_BASE = "https://v5api.tiltify.com/api/public";
const TILTIFY_TOKEN_URL = "https://v5api.tiltify.com/oauth/token";

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ==========================================
// 2. THEME TOGGLE (Icon Only)
// ==========================================
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const savedTheme = localStorage.getItem("hubTheme") || "light";

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("hubTheme", theme);
  if (themeIcon) {
    themeIcon.innerHTML = theme === "dark"
      ? "<circle cx=\"12\" cy=\"12\" r=\"5\"></circle><line x1=\"12\" y1=\"1\" x2=\"12\" y2=\"3\"></line><line x1=\"12\" y1=\"21\" x2=\"12\" y2=\"23\"></line><line x1=\"4.22\" y1=\"4.22\" x2=\"5.64\" y2=\"5.64\"></line><line x1=\"18.36\" y1=\"18.36\" x2=\"19.78\" y2=\"19.78\"></line><line x1=\"1\" y1=\"12\" x2=\"3\" y2=\"12\"></line><line x1=\"21\" y1=\"12\" x2=\"23\" y2=\"12\"></line><line x1=\"4.22\" y1=\"19.78\" x2=\"5.64\" y2=\"18.36\"></line><line x1=\"18.36\" y1=\"5.64\" x2=\"19.78\" y2=\"4.22\"></line>"
      : "<path d=\"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z\"></path>";
  }
}

applyTheme(savedTheme);

themeToggle.addEventListener("click", function () {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// ==========================================
// 3. MODAL HELPERS (Edit Team, Edit Round & Confirm)
// ==========================================
let confirmCallback = null;
let cancelCallback = null;

function openConfirmModal(title, message, onConfirm, onCancel) {
  document.getElementById("confirmModalTitle").textContent = title;
  document.getElementById("confirmModalMessage").textContent = message;
  confirmCallback = onConfirm || null;
  cancelCallback = onCancel || null;
  document.getElementById("confirmModal").classList.remove("hidden");
}

function hideConfirmModalOnly() {
  confirmCallback = null;
  cancelCallback = null;
  document.getElementById("confirmModal").classList.add("hidden");
}

document.getElementById("confirmModalNo").addEventListener("click", async function () {
  const onCancel = cancelCallback;
  hideConfirmModalOnly();
  if (typeof onCancel === "function") {
    await onCancel();
  }
});

document.getElementById("confirmModalYes").addEventListener("click", async function () {
  const onConfirm = confirmCallback;
  hideConfirmModalOnly();
  if (typeof onConfirm === "function") {
    await onConfirm();
  }
});

function openEditTeamModal(id) {
  const team = savedTeams[id];
  if (!team) return;
  document.getElementById("modalTeamId").value = id;
  document.getElementById("modalTeamName").value = team.name || "";
  document.getElementById("modalTeamPfp").value = team.pfp || "";
  document.getElementById("editTeamModal").classList.remove("hidden");
}

function closeEditTeamModal() {
  document.getElementById("editTeamModal").classList.add("hidden");
  document.getElementById("editTeamModalForm").reset();
}

document.getElementById("closeEditTeamModal").addEventListener("click", closeEditTeamModal);
document.getElementById("cancelEditTeamModal").addEventListener("click", closeEditTeamModal);

document.getElementById("editTeamModalForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const id = document.getElementById("modalTeamId").value;
  const name = document.getElementById("modalTeamName").value.trim();
  const pfp = document.getElementById("modalTeamPfp").value.trim();
  if (!id || !name) return;

  await db.ref("presets/teams/" + id).update({ name: name, pfp: pfp });
  closeEditTeamModal();
});

function openEditRoundModal(id) {
  const round = savedRounds[id];
  if (!round) return;
  document.getElementById("modalRoundId").value = id;
  document.getElementById("modalRoundName").value = round.roundName || "";
  document.getElementById("modalRoundBestOf").value = round.bestOf ?? 3;
  document.getElementById("modalRoundGimmickTitle").value = round.gimmickTitle || "";
  document.getElementById("modalRoundGimmickDesc").value = round.gimmickDesc || "";
  document.getElementById("editRoundModal").classList.remove("hidden");
}

function closeEditRoundModal() {
  document.getElementById("editRoundModal").classList.add("hidden");
  document.getElementById("editRoundModalForm").reset();
}

document.getElementById("closeEditRoundModal").addEventListener("click", closeEditRoundModal);
document.getElementById("cancelEditRoundModal").addEventListener("click", closeEditRoundModal);

document.getElementById("editRoundModalForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const id = document.getElementById("modalRoundId").value;
  const roundName = document.getElementById("modalRoundName").value.trim();
  const bestOf = Math.max(1, parseInt(document.getElementById("modalRoundBestOf").value, 10) || 3);
  const gimmickTitle = document.getElementById("modalRoundGimmickTitle").value.trim();
  const gimmickDesc = document.getElementById("modalRoundGimmickDesc").value;
  if (!id || !roundName || !gimmickTitle || !gimmickDesc.trim()) return;

  await db.ref("presets/rounds/" + id).update({
    roundName: roundName,
    bestOf: bestOf,
    gimmickTitle: gimmickTitle,
    gimmickDesc: gimmickDesc
  });
  closeEditRoundModal();
});

const adminInfoBtn = document.getElementById("adminInfoBtn");
const adminInfoTooltip = document.getElementById("adminInfoTooltip");

adminInfoBtn.addEventListener("mouseenter", function () {
  adminInfoTooltip.classList.remove("hidden");
});
adminInfoBtn.addEventListener("mouseleave", function () {
  adminInfoTooltip.classList.add("hidden");
});
adminInfoBtn.addEventListener("click", function (e) {
  e.stopPropagation();
  adminInfoTooltip.classList.toggle("hidden");
});
document.addEventListener("click", function () {
  adminInfoTooltip.classList.add("hidden");
});

// ==========================================
// 4. DISCORD OAUTH2 + ALLOWLIST AUTH
// ==========================================
let currentDiscordUser = null;
let currentUserIsOwner = false;
let currentUserIsAdmin = false;
let accessUsersMap = {};
let latestDonationsMap = {};
let latestCharityData = null;
let latestLookupConfig = null;
let cachedTiltifyToken = null;
let tokenExpiresAt = 0;
let donorSearchQuery = "";
const newDonationTimestamps = new Map();
let initialDonationsLoaded = false;

function syncRoleStateFromEntry(entry) {
  const isOwner = typeof entry === "object" && entry !== null ? Boolean(entry.owner) : false;
  const isAdmin = isOwner || (typeof entry === "object" && entry !== null ? Boolean(entry.admin) : false);
  currentUserIsOwner = isOwner;
  currentUserIsAdmin = isAdmin;
  applyTiltifyCredentialsPermissions();
}

function applyTiltifyCredentialsPermissions() {
  const idInput = document.getElementById("tiltifyClientIdInput");
  const secretInput = document.getElementById("tiltifyClientSecretInput");
  if (!idInput || !secretInput) return;

  idInput.disabled = !currentUserIsOwner;
  secretInput.disabled = !currentUserIsOwner;
  idInput.title = currentUserIsOwner ? "" : "Only Owners can modify Tiltify Client ID";
  secretInput.title = currentUserIsOwner ? "" : "Only Owners can modify Tiltify Client Secret";
  if (idInput.parentElement) idInput.parentElement.classList.toggle("is-locked", !currentUserIsOwner);
  if (secretInput.parentElement) secretInput.parentElement.classList.toggle("is-locked", !currentUserIsOwner);
}

function getDiscordAvatarUrl(user) {
  if (user && user.avatar) {
    return "https://cdn.discordapp.com/avatars/" + user.id + "/" + user.avatar + ".png?size=128";
  }
  const index = user && user.discriminator ? Number(user.discriminator) % 5 : 0;
  return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
}

function startDiscordLogin() {
  const scope = encodeURIComponent("identify");
  const redirect = encodeURIComponent(DISCORD_CONFIG.redirectUri);
  window.location.href = "https://discord.com/api/oauth2/authorize?client_id=" + DISCORD_CONFIG.clientId + "&redirect_uri=" + redirect + "&response_type=token&scope=" + scope;
}

document.getElementById("discordLoginBtn").addEventListener("click", startDiscordLogin);
document.getElementById("discordLoginGateBtn").addEventListener("click", startDiscordLogin);

async function checkDiscordAuth() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  let accessToken = hash.get("access_token");

  if (accessToken) {
    sessionStorage.setItem("discord_token", accessToken);
    window.history.replaceState({}, document.title, window.location.pathname);
  } else {
    accessToken = sessionStorage.getItem("discord_token");
  }

  if (!accessToken) return;

  try {
    const res = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: "Bearer " + accessToken }
    });
    if (!res.ok) throw new Error("Discord token expired or invalid");
    const user = await res.json();

    await auth.signInAnonymously();

    const allowSnap = await db.ref("config/allowedDiscordIds/" + user.id).once("value");
    const entry = allowSnap.val();
    const isAllowed = entry === true || (typeof entry === "object" && entry !== null);

    if (!isAllowed) {
      await auth.signOut();
      sessionStorage.removeItem("discord_token");
      const errEl = document.getElementById("authError");
      errEl.textContent = "Access Denied: Discord user " + user.username + " (" + user.id + ") is not authorized. Contact TGG for help.";
      errEl.classList.remove("hidden");
      return;
    }

    const avatarUrl = getDiscordAvatarUrl(user);
    const existingOwner = typeof entry === "object" && entry !== null ? Boolean(entry.owner) : false;
    const existingAdmin = existingOwner || (typeof entry === "object" && entry !== null ? Boolean(entry.admin) : false);

    await db.ref("config/allowedDiscordIds/" + user.id).update({
      username: user.username,
      avatarUrl: avatarUrl,
      owner: existingOwner,
      admin: existingAdmin
    });

    currentDiscordUser = {
      id: user.id,
      username: user.username,
      avatarUrl: avatarUrl,
      owner: existingOwner,
      admin: existingAdmin
    };
    syncRoleStateFromEntry({ owner: existingOwner, admin: existingAdmin });

    renderNavbarUser(currentDiscordUser);
    setupPresence(currentDiscordUser);

    document.getElementById("loginGate").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");
    initDashboardListeners();
  } catch (err) {
    console.error("Auth check failed:", err);
    sessionStorage.removeItem("discord_token");
  }
}

function renderNavbarUser(user) {
  const authContainer = document.getElementById("authContainer");
  authContainer.innerHTML =
    "<button id=\"userProfileTrigger\" type=\"button\" class=\"user-trigger\">" +
      "<img src=\"" + escapeHtml(user.avatarUrl) + "\" alt=\"" + escapeHtml(user.username) + "\" class=\"user-avatar\" />" +
      "<span>Hi, " + escapeHtml(user.username) + "</span>" +
    "</button>" +
    "<div id=\"userProfilePopover\" class=\"user-popover hidden\">" +
      "<div class=\"subfont popover-uid\">Discord UID: " + escapeHtml(user.id) + "</div>" +
      "<button id=\"logoutBtn\" type=\"button\" class=\"btn btn-outline btn-full\">Logout</button>" +
    "</div>";

  const trigger = document.getElementById("userProfileTrigger");
  const popover = document.getElementById("userProfilePopover");

  trigger.addEventListener("click", function (e) {
    e.stopPropagation();
    popover.classList.toggle("hidden");
  });

  document.addEventListener("click", function () {
    popover.classList.add("hidden");
  });

  document.getElementById("logoutBtn").addEventListener("click", async function () {
    await db.ref("presence/" + user.id).remove();
    await auth.signOut();
    sessionStorage.removeItem("discord_token");
    window.location.reload();
  });
}

// ==========================================
// 5. PRESENCE (Hidden if Only "Just You")
// ==========================================
function setupPresence(user) {
  const myPresenceRef = db.ref("presence/" + user.id);
  const connectedRef = db.ref(".info/connected");

  connectedRef.on("value", function (snap) {
    if (snap.val() === true) {
      myPresenceRef.onDisconnect().remove();
      myPresenceRef.set({
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        onlineAt: firebase.database.ServerValue.TIMESTAMP
      });
    }
  });

  db.ref("presence").on("value", function (snap) {
    const val = snap.val() || {};
    const barEl = document.getElementById("presenceBar");
    const chipsEl = document.getElementById("presenceChips");
    const others = Object.values(val).filter(function (p) {
      return p && p.id !== user.id;
    });

    if (!others.length) {
      barEl.classList.add("hidden");
      chipsEl.innerHTML = "";
      return;
    }

    barEl.classList.remove("hidden");
    chipsEl.innerHTML = others.map(function (p) {
      return "<span class=\"presence-chip subfont\">" +
        (p.avatarUrl ? "<img src=\"" + escapeHtml(p.avatarUrl) + "\" alt=\"" + escapeHtml(p.username || "") + "\" />" : "") +
        "<span>" + escapeHtml(p.username || p.id) + "</span>" +
      "</span>";
    }).join("");
  });
}

// ==========================================
// 6. FORMATTING, TILTIFY API FETCH & TIMESTAMPS
// ==========================================
function logTiltifyStatus(msg, isError) {
  if (isError) {
    console.error("[Tiltify Sync] " + msg);
  } else {
    console.log("[Tiltify Sync] " + msg);
  }
}

function formatRelativeTime(isoOrMs) {
  const timeMs = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (!timeMs || Number.isNaN(timeMs)) return "now";
  const diffSec = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
  if (diffSec < 30) return "now";
  if (diffSec < 60) return diffSec + " seconds ago";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return "1 minute ago";
  if (diffMin < 60) return diffMin + " minutes ago";
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr === 1) return "1 hour ago";
  if (diffHr < 24) return diffHr + " hours ago";
  const diffDay = Math.floor(diffHr / 24);
  return diffDay === 1 ? "1 day ago" : diffDay + " days ago";
}

function formatDurationWithHours(endsAtMs) {
  const totalSec = Math.max(0, Math.floor((endsAtMs - Date.now()) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return hrs + "h " + String(mins).padStart(2, "0") + "m " + String(secs).padStart(2, "0") + "s";
  }
  return mins + "m " + String(secs).padStart(2, "0") + "s";
}

function renderGimmickDescriptionHtml(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return "";
  const lines = text.split(/\r?\n/).map(function (l) {
    return l.trim();
  }).filter(Boolean);
  const isBulletList = lines.some(function (l) {
    return /^[-*•]\s+/.test(l);
  });

  if (!isBulletList) {
    return "<p>" + escapeHtml(text).replace(/\r?\n/g, "<br>") + "</p>";
  }

  return "<ul>" + lines.map(function (line) {
    const cleaned = line.replace(/^[-*•]\s+/, "");
    return "<li>" + escapeHtml(cleaned) + "</li>";
  }).join("") + "</ul>";
}

function getTiltifyCredsForDashboard() {
  const inputId = currentUserIsOwner ? (document.getElementById("tiltifyClientIdInput")?.value?.trim() || "") : "";
  const inputSecret = currentUserIsOwner ? (document.getElementById("tiltifyClientSecretInput")?.value?.trim() || "") : "";
  const savedId = sessionStorage.getItem("tiltify_client_id") || "";
  const savedSecret = sessionStorage.getItem("tiltify_client_secret") || "";

  const clientId = inputId || (latestLookupConfig && latestLookupConfig.tiltifyClientId) || savedId || "";
  const clientSecret = inputSecret || (latestLookupConfig && latestLookupConfig.tiltifyClientSecret) || savedSecret || "";

  if (currentUserIsOwner && inputId) sessionStorage.setItem("tiltify_client_id", inputId);
  if (currentUserIsOwner && inputSecret) sessionStorage.setItem("tiltify_client_secret", inputSecret);

  return { clientId: clientId, clientSecret: clientSecret };
}

async function getDashboardTiltifyToken() {
  if (cachedTiltifyToken && Date.now() < tokenExpiresAt - 60000) {
    logTiltifyStatus("Using cached Tiltify OAuth token.", false);
    return cachedTiltifyToken;
  }
  const creds = getTiltifyCredsForDashboard();
  if (!creds.clientId || !creds.clientSecret) {
    throw new Error("Missing Tiltify Client ID or Client Secret (enter them in Tiltify Campaign Sync).");
  }

  logTiltifyStatus("Requesting Tiltify OAuth token...", false);
  const res = await fetch(TILTIFY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: "client_credentials",
      scope: "public"
    })
  });
  if (!res.ok) {
    const errText = await res.text().catch(function () { return ""; });
    throw new Error("Tiltify token HTTP " + res.status + (errText ? " - " + errText : ""));
  }
  const json = await res.json();
  if (!json.access_token) {
    throw new Error("Tiltify token response missing access_token.");
  }
  cachedTiltifyToken = json.access_token;
  tokenExpiresAt = Date.now() + (json.expires_in || 7200) * 1000;
  logTiltifyStatus("Tiltify OAuth token acquired.", false);
  return cachedTiltifyToken;
}

function parseTiltifySlugInputs(rawOwner, rawCampaign, rawType) {
  let entityType = rawType || "user";
  let owner = String(rawOwner || "").trim();
  let campaign = String(rawCampaign || "").trim();

  const fullUrl = campaign.indexOf("http") === 0 ? campaign : (owner.indexOf("http") === 0 ? owner : null);
  if (fullUrl) {
    try {
      const urlObj = new URL(fullUrl);
      const parts = urlObj.pathname.split("/").filter(Boolean);
      if (parts.length >= 2) {
        if (parts[0].charAt(0) === "@") {
          entityType = "user";
          owner = parts[0].slice(1);
        } else if (parts[0].charAt(0) === "+") {
          entityType = "team";
          owner = parts[0].slice(1);
        } else {
          owner = parts[0];
        }
        campaign = parts[1];
      }
    } catch (_) {}
  }

  owner = owner.replace(/^[@+]+/, "").replace(/^\/+|\/+$/g, "");
  campaign = campaign.replace(/^\/+|\/+$/g, "");
  return { entityType: entityType, owner: owner, campaign: campaign };
}

async function resolveCampaignIdIfNeeded(token) {
  if (latestLookupConfig && latestLookupConfig.campaignId) {
    return String(latestLookupConfig.campaignId);
  }
  if (!latestLookupConfig || !latestLookupConfig.ownerSlug || !latestLookupConfig.campaignSlug) {
    return null;
  }

  const headers = { Authorization: "Bearer " + token, Accept: "application/json" };
  const parsed = parseTiltifySlugInputs(
    latestLookupConfig.ownerSlug,
    latestLookupConfig.campaignSlug,
    latestLookupConfig.entityType
  );

  logTiltifyStatus("Resolving Tiltify " + parsed.entityType + " \"" + parsed.owner + "\" / campaign \"" + parsed.campaign + "\"...", false);

  const ownerEndpoint = parsed.entityType === "team"
    ? TILTIFY_API_BASE + "/teams/by/slug/" + encodeURIComponent(parsed.owner)
    : TILTIFY_API_BASE + "/users/by/slug/" + encodeURIComponent(parsed.owner);

  const ownerRes = await fetch(ownerEndpoint, { headers: headers });
  if (!ownerRes.ok) {
    throw new Error("Tiltify " + parsed.entityType + " \"" + parsed.owner + "\" not found (HTTP " + ownerRes.status + ")");
  }
  const ownerData = (await ownerRes.json()).data;

  const campBySlugEndpoint = parsed.entityType === "team"
    ? TILTIFY_API_BASE + "/teams/" + ownerData.id + "/campaigns/by/slug/" + encodeURIComponent(parsed.campaign)
    : TILTIFY_API_BASE + "/users/" + ownerData.id + "/campaigns/by/slug/" + encodeURIComponent(parsed.campaign);

  const campRes = await fetch(campBySlugEndpoint, { headers: headers });
  let campaignObj = null;

  if (campRes.ok) {
    campaignObj = (await campRes.json()).data;
  } else {
    const listEndpoint = parsed.entityType === "team"
      ? TILTIFY_API_BASE + "/teams/" + ownerData.id + "/campaigns?limit=50"
      : TILTIFY_API_BASE + "/users/" + ownerData.id + "/campaigns?limit=50";
    const listRes = await fetch(listEndpoint, { headers: headers });
    if (listRes.ok) {
      const list = (await listRes.json()).data || [];
      const target = parsed.campaign.toLowerCase();
      campaignObj = list.find(function (c) {
        return (c.slug && c.slug.toLowerCase() === target) || (c.name && c.name.toLowerCase() === target);
      });
    }
  }

  if (!campaignObj || !campaignObj.id) {
    throw new Error("Campaign \"" + parsed.campaign + "\" not found under " + parsed.owner);
  }

  latestLookupConfig = Object.assign({}, latestLookupConfig, {
    campaignId: campaignObj.id,
    resolvedName: campaignObj.name
  });

  await db.ref("config/tiltifyLookup").update({
    campaignId: campaignObj.id,
    resolvedName: campaignObj.name,
    status: "connected",
    errorMessage: null
  }).catch(function () {});

  return String(campaignObj.id);
}

async function fetchTiltifyCampaignDirectly() {
  const statusEl = document.getElementById("tiltifyStatus");
  const campaignIdHint = latestLookupConfig && latestLookupConfig.campaignId ? String(latestLookupConfig.campaignId) : "";
  const creds = getTiltifyCredsForDashboard();

  if (!creds.clientId || !creds.clientSecret) {
    const msg = "Tiltify Client ID / Client Secret not entered in dashboard (widget handles Tiltify sync).";
    logTiltifyStatus(msg, false);
    if (statusEl && !statusEl.textContent) {
      statusEl.textContent = msg;
    }
    return;
  }

  logTiltifyStatus("Starting campaign sync" + (campaignIdHint ? " for campaignId=" + campaignIdHint : "..."), false);
  const token = await getDashboardTiltifyToken();
  const campaignId = await resolveCampaignIdIfNeeded(token);
  if (!campaignId) {
    logTiltifyStatus("No campaignId or owner/campaign slug available yet.", false);
    return;
  }

  const headers = { Authorization: "Bearer " + token, Accept: "application/json" };

  const [campRes, donRes, matchRes] = await Promise.all([
    fetch(TILTIFY_API_BASE + "/campaigns/" + encodeURIComponent(campaignId), { headers: headers }),
    fetch(TILTIFY_API_BASE + "/campaigns/" + encodeURIComponent(campaignId) + "/donations?limit=100", { headers: headers }),
    fetch(TILTIFY_API_BASE + "/campaigns/" + encodeURIComponent(campaignId) + "/donation_matches?limit=25", { headers: headers })
  ]);

  if (!campRes.ok) {
    throw new Error("Tiltify campaign fetch failed (HTTP " + campRes.status + ")");
  }

  const campJson = await campRes.json();
  const campData = campJson.data || campJson;
  const rawDonations = donRes.ok ? (((await donRes.json()).data) || []) : [];
  const rawMatches = matchRes.ok ? (((await matchRes.json()).data) || []) : [];

  const now = Date.now();
  const matchEvents = rawMatches.map(function (m) {
    const startVal = (m.start_amount && m.start_amount.value != null)
      ? m.start_amount.value
      : ((m.amount_matched && m.amount_matched.value != null) ? m.amount_matched.value : 0);
    const endVal = (m.end_amount && m.end_amount.value != null)
      ? m.end_amount.value
      : ((m.amount_matched && m.amount_matched.value != null) ? m.amount_matched.value : 0);
    return {
      id: m.id,
      multiplier: Number(m.multiplier || m.match_multiplier || 2),
      startAmount: Number(startVal),
      endAmount: Number(endVal),
      startsAt: m.starts_at ? Date.parse(m.starts_at) : 0,
      endsAt: m.ends_at ? Date.parse(m.ends_at) : 0,
      active: Boolean(m.active) || (m.ends_at ? Date.parse(m.ends_at) > now : false)
    };
  });

  const activeMatch = matchEvents.find(function (ev) {
    return ev.active && (!ev.endsAt || ev.endsAt > now);
  }) || null;

  const raisedVal = campData.amount_raised && campData.amount_raised.value != null
    ? campData.amount_raised.value
    : (campData.total_amount_raised && campData.total_amount_raised.value != null ? campData.total_amount_raised.value : 0);
  const goalVal = campData.goal && campData.goal.value != null ? campData.goal.value : 0;

  const charityPayload = {
    title: campData.name || "Charity Tournament",
    avatarUrl: campData.avatar?.src || campData.avatar?.url || campData.user?.avatar?.src || "",
    raised: Number(raisedVal || 0),
    goal: Number(goalVal || 0),
    currency: (campData.amount_raised && campData.amount_raised.currency) || "USD",
    activeMatch: activeMatch,
    matchEvents: matchEvents
  };

  const donationsMap = {};
  rawDonations.forEach(function (d) {
    if (!d || d.id == null) return;
    const id = String(d.id);
    const donTime = d.completed_at ? Date.parse(d.completed_at) : 0;
    const matchedEv = matchEvents.find(function (ev) {
      return donTime >= (ev.startsAt || 0) && (!ev.endsAt || donTime <= ev.endsAt);
    });
    const amtVal = d.amount && d.amount.value != null ? d.amount.value : (d.amount || 0);
    donationsMap[id] = {
      id: id,
      campaignId: String(campaignId),
      donorName: d.donor_name || "Anonymous",
      amount: Number(amtVal || 0),
      currency: (d.amount && d.amount.currency) || "USD",
      comment: d.donor_comment || "",
      completedAt: d.completed_at || new Date().toISOString(),
      matchMultiplier: matchedEv ? matchedEv.multiplier : 0
    };
  });

  const newlyArrived = new Set();
  if (initialDonationsLoaded) {
    Object.keys(donationsMap).forEach(function (id) {
      if (!newDonationTimestamps.has(id)) {
        newlyArrived.add(id);
        newDonationTimestamps.set(id, now);
      }
    });
  } else {
    Object.keys(donationsMap).forEach(function (id) {
      if (!newDonationTimestamps.has(id)) {
        newDonationTimestamps.set(id, 0);
      }
    });
  }

  initialDonationsLoaded = true;
  latestDonationsMap = donationsMap;
  renderCharityAndMatches(charityPayload);
  renderDonations(donationsMap, newlyArrived, true);

  const connectedMsg = "Connected: \"" + charityPayload.title + "\" — Raised $" + charityPayload.raised.toFixed(2) + " / $" + charityPayload.goal.toFixed(2) + " (" + rawDonations.length + " donations)";
  logTiltifyStatus(connectedMsg, false);
  if (statusEl) {
    statusEl.textContent = "Connected: \"" + charityPayload.title + "\" (Campaign ID: " + campaignId + ")";
  }
}

function isDonationMatched(d, charity) {
  if (Number(d.matchMultiplier || 0) > 0) return true;
  const donTime = d.completedAt ? Date.parse(d.completedAt) : 0;
  if (!donTime || !charity) return false;
  const events = Array.isArray(charity.matchEvents) ? charity.matchEvents : Object.values(charity.matchEvents || {});
  return events.some(function (ev) {
    const start = Number(ev.startsAt || 0);
    const end = Number(ev.endsAt || 0);
    return start > 0 && donTime >= start && (!end || donTime <= end);
  });
}

function renderCharityAndMatches(charity) {
  if (!charity) return;
  latestCharityData = charity;

  const raised = Number(charity.raised || 0);
  const goal = Math.max(1, Number(charity.goal || 1));
  const pct = Math.min(100, (raised / goal) * 100);

  document.getElementById("campaignTitle").textContent = charity.title || "Charity Tournament";
  document.getElementById("raisedAmount").textContent = "$" + raised.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  document.getElementById("goalAmount").textContent = "/ $" + goal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Goal";
  document.getElementById("charityProgressBar").style.width = pct + "%";

  const avatarEl = document.getElementById("campaignAvatar");
  if (charity.avatarUrl) {
    avatarEl.src = charity.avatarUrl;
    avatarEl.alt = charity.title || "Campaign Avatar";
    avatarEl.classList.remove("hidden");
  } else {
    avatarEl.classList.add("hidden");
  }

  const segmentsEl = document.getElementById("dashMatchSegments");
  const matches = Array.isArray(charity.matchEvents) ? charity.matchEvents : Object.values(charity.matchEvents || {});
  const allDonations = Object.values(latestDonationsMap);
  const activeMatch = charity.activeMatch;
  const hasActiveOrMatched = Boolean(activeMatch && Number(activeMatch.endsAt || 0) > Date.now()) ||
    allDonations.some(function (d) { return isDonationMatched(d, charity); });

  if (!hasActiveOrMatched) {
    segmentsEl.innerHTML = "";
  } else {
    segmentsEl.innerHTML = matches.map(function (seg) {
      const startPct = Math.max(0, Math.min(100, (Number(seg.startAmount || 0) / goal) * 100));
      const endPct = Math.max(startPct, Math.min(100, (Number(seg.endAmount || seg.startAmount || 0) / goal) * 100));
      const widthPct = Math.max(1.5, endPct - startPct);
      return "<div class=\"match-segment-mark\" style=\"left: " + startPct + "%; width: " + widthPct + "%;\"></div>";
    }).join("");
  }

  const bannerEl = document.getElementById("dashActiveMatchBanner");
  const textEl = document.getElementById("dashActiveMatchText");
  if (activeMatch && Number(activeMatch.endsAt || 0) > Date.now()) {
    const mult = Number(activeMatch.multiplier || 2);
    const timerStr = formatDurationWithHours(Number(activeMatch.endsAt));
    textEl.textContent = mult + "x Donation Matching is Active for " + timerStr;
    bannerEl.classList.remove("hidden");
  } else {
    bannerEl.classList.add("hidden");
  }
}

function updateTopDonator(allItems) {
  const nameEl = document.getElementById("topDonatorName");
  const amtEl = document.getElementById("topDonatorAmount");
  if (!allItems.length) {
    nameEl.textContent = "No donations yet";
    amtEl.textContent = "$0.00";
    return;
  }

  const totalsByDonor = new Map();
  allItems.forEach(function (d) {
    const donor = (d.donorName || "Anonymous").trim();
    const prev = totalsByDonor.get(donor) || 0;
    totalsByDonor.set(donor, prev + Number(d.amount || 0));
  });

  let topName = "Anonymous";
  let topTotal = 0;
  totalsByDonor.forEach(function (total, donor) {
    if (total > topTotal) {
      topTotal = total;
      topName = donor;
    }
  });

  nameEl.textContent = topName;
  amtEl.textContent = "$" + topTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderDonations(val, newlyArrivedIds, animateRows) {
  const newSet = newlyArrivedIds || new Set();
  const shouldAnimate = animateRows !== false;
  const listEl = document.getElementById("donationList");
  const badgeEl = document.getElementById("donationCountBadge");

  const allItems = val ? Object.values(val) : [];
  updateTopDonator(allItems);

  const query = donorSearchQuery.trim().toLowerCase();
  const filtered = allItems
    .filter(function (d) {
      if (!query) return true;
      return String(d.donorName || "Anonymous").toLowerCase().indexOf(query) !== -1;
    })
    .sort(function (a, b) {
      return Date.parse(b.completedAt || 0) - Date.parse(a.completedAt || 0);
    });

  badgeEl.textContent = String(filtered.length);

  if (!filtered.length) {
    listEl.innerHTML = "<p class=\"muted subfont\">" + (query ? "No matching donors found." : "No donations recorded yet.") + "</p>";
    return;
  }

  const now = Date.now();
  listEl.innerHTML = filtered.map(function (d) {
    const isNew = newSet.has(d.id);
    const seenAt = newDonationTimestamps.get(d.id) || 0;
    const showNewChip = seenAt > 0 && (now - seenAt) <= 10000;

    const rowClasses = ["donation-item"];
    if (shouldAnimate) rowClasses.push("is-enter");
    if (isNew) rowClasses.push("is-new");

    const matched = isDonationMatched(d, latestCharityData);
    const matchMultiplier = Number(d.matchMultiplier || 0);
    const matchBadgeHtml = matched
      ? "<span class=\"match-chip subfont\">" + escapeHtml(String(matchMultiplier > 0 ? matchMultiplier : 2)) + "x Donation Match</span>"
      : "";

    const newBadgeHtml = showNewChip
      ? "<span class=\"new-chip subfont\">NEW</span>"
      : "";

    return "<div class=\"" + rowClasses.join(" ") + "\">" +
      "<div class=\"donation-top\">" +
        "<div class=\"donation-donor-group\">" +
          newBadgeHtml +
          "<span>" + escapeHtml(d.donorName || "Anonymous") + "</span>" +
          matchBadgeHtml +
        "</div>" +
        "<span class=\"donation-amount " + (matched ? "is-matched" : "") + "\">$" + Number(d.amount || 0).toFixed(2) + "</span>" +
      "</div>" +
      "<div class=\"donation-meta subfont\">" +
        "<span class=\"donation-comment\">" + (d.comment ? escapeHtml(d.comment) : "No message") + "</span>" +
        "<span class=\"donation-time\">" + escapeHtml(formatRelativeTime(d.completedAt)) + "</span>" +
      "</div>" +
    "</div>";
  }).join("");
}

document.getElementById("donorSearchInput").addEventListener("input", function (e) {
  donorSearchQuery = e.target.value || "";
  renderDonations(latestDonationsMap, new Set(), false);
});

setInterval(function () {
  if (latestCharityData && latestCharityData.activeMatch && Number(latestCharityData.activeMatch.endsAt || 0) > Date.now()) {
    renderCharityAndMatches(latestCharityData);
  }
}, 1000);

setInterval(function () {
  if (Object.keys(latestDonationsMap).length > 0) {
    renderDonations(latestDonationsMap, new Set(), false);
  }
  if (latestCharityData) {
    renderCharityAndMatches(latestCharityData);
  }
}, 30000);

// ==========================================
// 7. REALTIME DATABASE SYNC & CONTROLS
// ==========================================
let savedTeams = {};
let savedRounds = {};

function syncMasterToggleUi(enabled) {
  const isEnabled = enabled !== false;
  const toggleEl = document.getElementById("masterWidgetsToggle");
  const labelEl = document.getElementById("masterWidgetsStateLabel");
  if (toggleEl) toggleEl.checked = isEnabled;
  if (labelEl) labelEl.textContent = isEnabled ? "ENABLED" : "DISABLED";
}

function initDashboardListeners() {
  db.ref("config/widgetsEnabled").on("value", function (snap) {
    const val = snap.val();
    syncMasterToggleUi(val === null ? true : Boolean(val));
  }, function (err) {
    logTiltifyStatus("widgetsEnabled listener error: " + err.message, true);
  });

  db.ref("config/tiltifyLookup").on("value", function (snap) {
    const cfg = snap.val();
    if (!cfg) {
      logTiltifyStatus("No config/tiltifyLookup found in database yet.", false);
      return;
    }
    latestLookupConfig = cfg;
    logTiltifyStatus("Received tiltifyLookup update: status=" + (cfg.status || "unknown") + ", campaignId=" + (cfg.campaignId || "none"), false);

    document.getElementById("tiltifyEntityType").value = cfg.entityType || "user";
    document.getElementById("tiltifyOwnerSlug").value = cfg.ownerSlug || "";
    document.getElementById("tiltifyCampaignSlug").value = cfg.campaignSlug || "";
    if (cfg.tiltifyClientId) document.getElementById("tiltifyClientIdInput").value = cfg.tiltifyClientId;
    if (cfg.tiltifyClientSecret) document.getElementById("tiltifyClientSecretInput").value = cfg.tiltifyClientSecret;
    applyTiltifyCredentialsPermissions();

    const statusEl = document.getElementById("tiltifyStatus");
    if (cfg.status === "connected") {
      statusEl.textContent = "Connected: \"" + (cfg.resolvedName || cfg.campaignId) + "\" (Campaign ID: " + cfg.campaignId + ")";
    } else if (cfg.status === "error") {
      statusEl.textContent = "Lookup Error: " + (cfg.errorMessage || "Could not find campaign.");
    } else if (cfg.status === "pending") {
      statusEl.textContent = "Lookup queued — syncing campaign...";
    }

    fetchTiltifyCampaignDirectly().catch(function (err) {
      const errMsg = err && err.message ? err.message : String(err);
      logTiltifyStatus("Fetch failed: " + errMsg, true);
      if (statusEl) statusEl.textContent = "Tiltify API Error: " + errMsg;
    });
  }, function (err) {
    logTiltifyStatus("tiltifyLookup listener error: " + err.message, true);
  });

  setInterval(function () {
    fetchTiltifyCampaignDirectly().catch(function (err) {
      logTiltifyStatus("Poll error: " + (err && err.message ? err.message : String(err)), true);
    });
  }, 30000);

  db.ref("publicState/match").on("value", function (snap) {
    const m = snap.val();
    if (!m) return;

    document.getElementById("currentRoundInput").value = m.round || "";
    document.getElementById("bestOfInput").value = m.bestOf ?? 3;
    document.getElementById("teamAName").value = m.teamA?.name || "";
    document.getElementById("teamAPfp").value = m.teamA?.pfp || "";
    document.getElementById("teamAScore").value = m.teamA?.score ?? 0;
    document.getElementById("teamBName").value = m.teamB?.name || "";
    document.getElementById("teamBPfp").value = m.teamB?.pfp || "";
    document.getElementById("teamBScore").value = m.teamB?.score ?? 0;
    document.getElementById("gimmickTarget").value = m.gimmick?.target || "none";
    document.getElementById("gimmickTitle").value = m.gimmick?.title || "";
    document.getElementById("gimmickDesc").value = m.gimmick?.description || "";

    renderDashboardMatch(m);
  });

  db.ref("presets/teams").on("value", function (snap) {
    savedTeams = snap.val() || {};
    const optionsHtml = "<option value=\"\">-- Pick Saved Team --</option>" +
      Object.entries(savedTeams).map(function (pair) {
        return "<option value=\"" + escapeHtml(pair[0]) + "\">" + escapeHtml(pair[1].name) + "</option>";
      }).join("");
    document.getElementById("teamASelect").innerHTML = optionsHtml;
    document.getElementById("teamBSelect").innerHTML = optionsHtml;
    renderSavedTeamsList();
  });

  db.ref("presets/rounds").on("value", function (snap) {
    savedRounds = snap.val() || {};
    const roundSel = document.getElementById("roundPresetSelect");
    roundSel.innerHTML = "<option value=\"\">-- Custom / Manual Entry --</option>" +
      Object.entries(savedRounds).map(function (pair) {
        return "<option value=\"" + escapeHtml(pair[0]) + "\">" + escapeHtml(pair[1].roundName) + " (Best of " + escapeHtml(String(pair[1].bestOf ?? 3)) + ")</option>";
      }).join("");
    renderSavedRoundsList();
  });

  db.ref("config/allowedDiscordIds").on("value", function (snap) {
    accessUsersMap = snap.val() || {};
    if (currentDiscordUser && accessUsersMap[currentDiscordUser.id]) {
      syncRoleStateFromEntry(accessUsersMap[currentDiscordUser.id]);
    }
    renderAccessList();
  });
}

function renderDashboardMatch(m) {
  const tA = m.teamA || {};
  const tB = m.teamB || {};
  const bestOf = Math.max(1, Number(m.bestOf || 3));
  const winsNeeded = Math.ceil(bestOf / 2);
  const scoreA = Number(tA.score ?? 0);
  const scoreB = Number(tB.score ?? 0);
  const roundLabel = m.round || "Current Matchup";

  document.getElementById("dashRoundTitle").textContent = roundLabel + " · Best of " + bestOf;
  document.getElementById("dashTeamAName").textContent = tA.name || "Team 1";
  document.getElementById("dashTeamAScore").textContent = String(scoreA);
  document.getElementById("dashTeamBName").textContent = tB.name || "Team 2";
  document.getElementById("dashTeamBScore").textContent = String(scoreB);

  const winnerBanner = document.getElementById("dashWinnerBanner");
  if (scoreA >= winsNeeded || scoreB >= winsNeeded) {
    const winnerName = scoreA >= winsNeeded ? (tA.name || "Team 1") : (tB.name || "Team 2");
    winnerBanner.textContent = winnerName + " wins (" + roundLabel + " · Best of " + bestOf + ")!";
    winnerBanner.classList.remove("hidden");
  } else {
    winnerBanner.classList.add("hidden");
  }

  const pfpA = document.getElementById("dashTeamAPfp");
  if (tA.pfp) {
    pfpA.src = tA.pfp;
    pfpA.classList.remove("hidden");
  } else {
    pfpA.classList.add("hidden");
  }

  const pfpB = document.getElementById("dashTeamBPfp");
  if (tB.pfp) {
    pfpB.src = tB.pfp;
    pfpB.classList.remove("hidden");
  } else {
    pfpB.classList.add("hidden");
  }

  const gimmick = m.gimmick || { target: "none" };
  const cardA = document.getElementById("dashTeamACard");
  const cardB = document.getElementById("dashTeamBCard");
  const tagA = document.getElementById("dashTeamAGimmickTag");
  const tagB = document.getElementById("dashTeamBGimmickTag");
  const gimmickBox = document.getElementById("dashActiveGimmickBox");
  const statusBadge = document.getElementById("dashGimmickStatusBadge");

  cardA.classList.remove("has-gimmick");
  cardB.classList.remove("has-gimmick");
  tagA.classList.add("hidden");
  tagB.classList.add("hidden");

  if (gimmick.target === "none" || !gimmick.title) {
    gimmickBox.classList.add("hidden");
    statusBadge.textContent = "No Gimmick";
  } else {
    gimmickBox.classList.remove("hidden");
    statusBadge.textContent = "Gimmick Active";
    document.getElementById("dashGimmickTitle").textContent = gimmick.title;
    document.getElementById("dashGimmickDesc").innerHTML = renderGimmickDescriptionHtml(gimmick.description);

    if (gimmick.target === "teamA") {
      cardA.classList.add("has-gimmick");
      tagA.classList.remove("hidden");
      document.getElementById("dashGimmickTarget").textContent = tA.name || "Team 1";
    } else if (gimmick.target === "teamB") {
      cardB.classList.add("has-gimmick");
      tagB.classList.remove("hidden");
      document.getElementById("dashGimmickTarget").textContent = tB.name || "Team 2";
    } else if (gimmick.target === "both") {
      cardA.classList.add("has-gimmick");
      cardB.classList.add("has-gimmick");
      tagA.classList.remove("hidden");
      tagB.classList.remove("hidden");
      document.getElementById("dashGimmickTarget").textContent = "Both Teams";
    }
  }
}

function renderSavedTeamsList() {
  const container = document.getElementById("savedTeamsList");
  const entries = Object.entries(savedTeams);
  if (!entries.length) {
    container.innerHTML = "<p class=\"muted subfont\">No saved teams yet.</p>";
    return;
  }
  container.innerHTML = entries.map(function (pair) {
    const id = pair[0];
    const t = pair[1];
    return "<div class=\"manager-item\">" +
      "<span>" + escapeHtml(t.name) + "</span>" +
      "<div class=\"item-actions\">" +
        "<button type=\"button\" class=\"btn btn-outline btn-sm edit-team-btn\" data-team-id=\"" + escapeHtml(id) + "\">Edit</button>" +
        "<button type=\"button\" class=\"btn btn-danger-sm remove-team-btn\" data-team-id=\"" + escapeHtml(id) + "\">Remove</button>" +
      "</div>" +
    "</div>";
  }).join("");

  container.querySelectorAll(".edit-team-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openEditTeamModal(btn.dataset.teamId);
    });
  });

  container.querySelectorAll(".remove-team-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const id = btn.dataset.teamId;
      const teamName = savedTeams[id]?.name || "this team";
      openConfirmModal(
        "Remove Team",
        "Are you sure you want to remove \"" + teamName + "\"?",
        async function () {
          await db.ref("presets/teams/" + id).remove();
        }
      );
    });
  });
}

function renderSavedRoundsList() {
  const container = document.getElementById("savedRoundsList");
  const entries = Object.entries(savedRounds);
  if (!entries.length) {
    container.innerHTML = "<p class=\"muted subfont\">No saved rounds yet.</p>";
    return;
  }
  container.innerHTML = entries.map(function (pair) {
    const id = pair[0];
    const r = pair[1];
    return "<div class=\"manager-item\">" +
      "<span>" + escapeHtml(r.roundName) + " (BO" + escapeHtml(String(r.bestOf ?? 3)) + ") - " + escapeHtml(r.gimmickTitle) + "</span>" +
      "<div class=\"item-actions\">" +
        "<button type=\"button\" class=\"btn btn-outline btn-sm edit-round-btn\" data-round-id=\"" + escapeHtml(id) + "\">Edit</button>" +
        "<button type=\"button\" class=\"btn btn-danger-sm remove-round-btn\" data-round-id=\"" + escapeHtml(id) + "\">Remove</button>" +
      "</div>" +
    "</div>";
  }).join("");

  container.querySelectorAll(".edit-round-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openEditRoundModal(btn.dataset.roundId);
    });
  });

  container.querySelectorAll(".remove-round-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const id = btn.dataset.roundId;
      openConfirmModal(
        "Remove Round Preset",
        "Are you sure you want to remove this round/gimmick preset?",
        async function () {
          await db.ref("presets/rounds/" + id).remove();
        }
      );
    });
  });
}

function renderAccessList() {
  const container = document.getElementById("accessListContainer");
  const entries = Object.entries(accessUsersMap);
  if (!entries.length) {
    container.innerHTML = "<p class=\"muted subfont\">No users listed.</p>";
    return;
  }

  container.innerHTML = entries.map(function (pair) {
    const uid = pair[0];
    const rawVal = pair[1];
    const data = typeof rawVal === "object" && rawVal !== null ? rawVal : { username: uid, owner: false, admin: false };
    const isTargetOwner = Boolean(data.owner);
    const isTargetAdmin = isTargetOwner || Boolean(data.admin);
    const displayName = data.username && data.username !== uid ? data.username + " (" + uid + ")" : uid;
    const isSelf = uid === currentDiscordUser?.id;

    // Owners can remove Admins and Members (never themselves or another Owner).
    // Admins can only remove Members.
    const canRemove = !isSelf && !isTargetOwner && (
      currentUserIsOwner || (currentUserIsAdmin && !isTargetAdmin)
    );

    // Owners can promote/demote Admin on non-Owner users.
    const canToggleAdmin = currentUserIsOwner && !isTargetOwner;

    let badgeHtml = "<span class=\"badge\">Member</span>";
    if (isTargetOwner) {
      badgeHtml = "<span class=\"badge badge-owner\">Owner</span>";
    } else if (isTargetAdmin) {
      badgeHtml = "<span class=\"badge badge-primary\">Admin</span>";
    }

    const toggleBtnHtml = canToggleAdmin
      ? "<button type=\"button\" class=\"btn btn-outline btn-sm toggle-admin-btn\" data-uid=\"" + escapeHtml(uid) + "\">" +
          (isTargetAdmin ? "Remove Admin" : "Make Admin") +
        "</button>"
      : "";

    const removeBtnHtml = canRemove
      ? "<button type=\"button\" class=\"btn btn-danger-sm remove-user-btn\" data-uid=\"" + escapeHtml(uid) + "\">Remove</button>"
      : "";

    return "<div class=\"access-item\">" +
      "<div class=\"access-user-left subfont\">" +
        (data.avatarUrl ? "<img src=\"" + escapeHtml(data.avatarUrl) + "\" alt=\"" + escapeHtml(displayName) + "\" class=\"access-pfp\" />" : "") +
        "<strong>" + escapeHtml(displayName) + "</strong>" +
        badgeHtml +
      "</div>" +
      "<div class=\"item-actions\">" +
        toggleBtnHtml +
        removeBtnHtml +
      "</div>" +
    "</div>";
  }).join("");

  container.querySelectorAll(".toggle-admin-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      if (!currentUserIsOwner) return;
      const uid = btn.dataset.uid;
      const rawVal = accessUsersMap[uid];
      const existing = typeof rawVal === "object" && rawVal !== null ? rawVal : { username: uid, avatarUrl: "", owner: false, admin: false };
      if (existing.owner) return;

      const nextAdmin = !Boolean(existing.admin);
      await db.ref("config/allowedDiscordIds/" + uid).update({
        admin: nextAdmin
      });
    });
  });

  container.querySelectorAll(".remove-user-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const uid = btn.dataset.uid;
      openConfirmModal(
        "Revoke Access",
        "Are you sure you want to remove Discord user " + uid + " from the access list?",
        async function () {
          if (uid === currentDiscordUser?.id) return;
          const target = accessUsersMap[uid];
          const isTargetOwner = typeof target === "object" && target !== null && Boolean(target.owner);
          const isTargetAdmin = isTargetOwner || (typeof target === "object" && target !== null && Boolean(target.admin));
          if (isTargetOwner) return;
          if (!currentUserIsOwner && (!currentUserIsAdmin || isTargetAdmin)) return;
          await db.ref("config/allowedDiscordIds/" + uid).remove();
        }
      );
    });
  });
}

document.getElementById("teamASelect").addEventListener("change", function (e) {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamAName").value = t.name || "";
    document.getElementById("teamAPfp").value = t.pfp || "";
  }
});

document.getElementById("teamBSelect").addEventListener("change", function (e) {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamBName").value = t.name || "";
    document.getElementById("teamBPfp").value = t.pfp || "";
  }
});

document.getElementById("roundPresetSelect").addEventListener("change", function (e) {
  const r = savedRounds[e.target.value];
  if (r) {
    document.getElementById("currentRoundInput").value = r.roundName || "";
    document.getElementById("bestOfInput").value = r.bestOf ?? 3;
    document.getElementById("gimmickTitle").value = r.gimmickTitle || "";
    document.getElementById("gimmickDesc").value = r.gimmickDesc || "";
  }
});

document.getElementById("liveControlForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const payload = {
    round: document.getElementById("currentRoundInput").value.trim(),
    bestOf: Math.max(1, parseInt(document.getElementById("bestOfInput").value, 10) || 3),
    teamA: {
      name: document.getElementById("teamAName").value.trim(),
      pfp: document.getElementById("teamAPfp").value.trim(),
      score: parseInt(document.getElementById("teamAScore").value, 10) || 0
    },
    teamB: {
      name: document.getElementById("teamBName").value.trim(),
      pfp: document.getElementById("teamBPfp").value.trim(),
      score: parseInt(document.getElementById("teamBScore").value, 10) || 0
    },
    gimmick: {
      target: document.getElementById("gimmickTarget").value,
      title: document.getElementById("gimmickTitle").value.trim(),
      description: document.getElementById("gimmickDesc").value
    },
    updatedAt: Date.now()
  };

  await db.ref("publicState/match").set(payload);
});

document.getElementById("replayDonationPopupBtn").addEventListener("click", async function () {
  const activeMatchNow = Boolean(
    latestCharityData &&
    latestCharityData.activeMatch &&
    Number(latestCharityData.activeMatch.endsAt || 0) > Date.now()
  );

  const testDonation = {
    id: "test-" + Date.now(),
    donorName: "Test Donor",
    amount: 25,
    currency: "USD",
    comment: "Test donation alert preview!",
    completedAt: new Date().toISOString(),
    matchMultiplier: activeMatchNow ? Number(latestCharityData.activeMatch.multiplier || 2) : 0
  };

  logTiltifyStatus("Triggering test donation popup ($25.00, matchMultiplier=" + testDonation.matchMultiplier + ").", false);

  try {
    await db.ref("publicState/replayDonation").set({
      replayId: Date.now(),
      donation: testDonation
    });
  } catch (err) {
    logTiltifyStatus("Failed to write test donation to DB: " + (err && err.message ? err.message : String(err)), true);
  }
});

document.getElementById("panelAddTeam").addEventListener("submit", async function (e) {
  e.preventDefault();
  const name = document.getElementById("presetTeamName").value.trim();
  const pfp = document.getElementById("presetTeamPfp").value.trim();
  if (!name || !pfp) return;

  await db.ref("presets/teams").push({ name: name, pfp: pfp });
  e.target.reset();
});

document.getElementById("panelAddRound").addEventListener("submit", async function (e) {
  e.preventDefault();
  const roundName = document.getElementById("presetRoundName").value.trim();
  const bestOf = Math.max(1, parseInt(document.getElementById("presetBestOf").value, 10) || 3);
  const gimmickTitle = document.getElementById("presetGimmickTitle").value.trim();
  const gimmickDesc = document.getElementById("presetGimmickDesc").value;
  if (!roundName || !gimmickTitle || !gimmickDesc.trim()) return;

  await db.ref("presets/rounds").push({
    roundName: roundName,
    bestOf: bestOf,
    gimmickTitle: gimmickTitle,
    gimmickDesc: gimmickDesc
  });
  e.target.reset();
  document.getElementById("presetBestOf").value = "3";
});

document.getElementById("addDiscordUserForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const uidInput = document.getElementById("newDiscordUidInput");
  const adminInput = document.getElementById("newDiscordAdminInput");
  const uid = uidInput.value.trim();
  if (!uid) return;

  const existing = accessUsersMap[uid];
  const existingObj = typeof existing === "object" && existing !== null ? existing : {};
  const grantAdmin = Boolean(existingObj.admin || (currentUserIsOwner && adminInput && adminInput.checked));

  await db.ref("config/allowedDiscordIds/" + uid).set({
    username: existingObj.username || uid,
    avatarUrl: existingObj.avatarUrl || "",
    owner: Boolean(existingObj.owner),
    admin: Boolean(existingObj.owner || grantAdmin)
  });

  uidInput.value = "";
  if (adminInput) adminInput.checked = false;
});

document.getElementById("tiltifyLookupForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const entityType = document.getElementById("tiltifyEntityType").value;
  const ownerSlug = document.getElementById("tiltifyOwnerSlug").value.trim();
  const campaignSlug = document.getElementById("tiltifyCampaignSlug").value.trim();
  const clientIdOverride = currentUserIsOwner ? (document.getElementById("tiltifyClientIdInput").value.trim()) : "";
  const clientSecretOverride = currentUserIsOwner ? (document.getElementById("tiltifyClientSecretInput").value.trim()) : "";

  if (currentUserIsOwner && clientIdOverride) sessionStorage.setItem("tiltify_client_id", clientIdOverride);
  if (currentUserIsOwner && clientSecretOverride) sessionStorage.setItem("tiltify_client_secret", clientSecretOverride);
  cachedTiltifyToken = null;
  tokenExpiresAt = 0;

  async function queueSync(postHistory) {
    const payload = {
      entityType: entityType,
      ownerSlug: ownerSlug,
      campaignSlug: campaignSlug,
      postHistoricalToDiscord: Boolean(postHistory),
      status: "pending",
      requestedAt: Date.now()
    };
    if (currentUserIsOwner) {
      if (clientIdOverride) payload.tiltifyClientId = clientIdOverride;
      if (clientSecretOverride) payload.tiltifyClientSecret = clientSecretOverride;
    }

    latestLookupConfig = Object.assign({}, latestLookupConfig, payload);
    await db.ref("config/tiltifyLookup").update(payload);
    try {
      await fetchTiltifyCampaignDirectly();
    } catch (err) {
      const errMsg = err && err.message ? err.message : String(err);
      logTiltifyStatus("Sync error: " + errMsg, true);
      const statusEl = document.getElementById("tiltifyStatus");
      if (statusEl) statusEl.textContent = "Tiltify API Error: " + errMsg;
    }
  }

  openConfirmModal(
    "Post Past Donations to Discord?",
    "Would you like to post past donations from this campaign through the Discord webhook as well?",
    async function () {
      await queueSync(true);
    },
    async function () {
      await queueSync(false);
    }
  );
});

async function setMasterWidgetsEnabled(enabled) {
  const isEnabled = Boolean(enabled);
  const prevEnabled = document.getElementById("masterWidgetsToggle")?.checked ?? true;
  syncMasterToggleUi(isEnabled);
  try {
    await db.ref("config/widgetsEnabled").set(isEnabled);
  } catch (err) {
    syncMasterToggleUi(!prevEnabled);
    throw err;
  }
}

document.getElementById("masterWidgetsToggle").addEventListener("change", function (e) {
  setMasterWidgetsEnabled(e.target.checked).catch(function (err) {
    console.error("[Control Page] Failed to update widgetsEnabled:", err);
  });
});

function showPageTab(targetId) {
  document.querySelectorAll(".page-panel").forEach(function (p) {
    p.classList.add("hidden");
  });

  if (targetId === "tabControl" && !currentUserIsAdmin) {
    document.querySelectorAll(".page-tab-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.page === "tabControl");
    });
    document.getElementById("adminRestrictedView").classList.remove("hidden");
    return;
  }

  document.querySelectorAll(".page-tab-btn").forEach(function (b) {
    b.classList.toggle("active", b.dataset.page === targetId);
  });
  const panel = document.getElementById(targetId);
  if (panel) {
    panel.classList.remove("hidden");
  }
}

document.querySelectorAll(".page-tab-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    showPageTab(btn.dataset.page);
  });
});

document.getElementById("backToDashboardBtn").addEventListener("click", function () {
  showPageTab("tabDashboard");
});

function switchPresetPanel(panelId) {
  const panel = panelId ? document.getElementById(panelId) : null;
  if (!panel) return;

  document.querySelectorAll(".preset-tab-btn").forEach(function (b) {
    b.classList.toggle("active", b.dataset.presetPanel === panelId);
  });
  document.querySelectorAll(".preset-panel").forEach(function (p) {
    p.classList.add("hidden");
  });
  panel.classList.remove("hidden");
}

document.querySelectorAll(".preset-tab-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    switchPresetPanel(btn.dataset.presetPanel);
  });
});

function escapeHtml(str) {
  return String(str != null ? str : "").replace(/[&<>"']/g, function (m) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m];
  });
}


checkDiscordAuth();