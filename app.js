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
  // Must match your exact GitHub Pages URL in Discord Developer Portal -> OAuth2 -> Redirects
  redirectUri: window.location.origin + window.location.pathname
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ==========================================
// 2. THEME TOGGLE (Light / Dark Mode)
// ==========================================
const themeToggle = document.getElementById("themeToggle");
const savedTheme = localStorage.getItem("hubTheme") || "light";
document.documentElement.setAttribute("data-theme", savedTheme);
themeToggle.textContent = savedTheme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("hubTheme", next);
  themeToggle.textContent = next === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";
});

// ==========================================
// 3. SERVERLESS DISCORD OAUTH2 + FIREBASE ALLOWLIST
// ==========================================
function startDiscordLogin() {
  const scope = encodeURIComponent("identify");
  const redirect = encodeURIComponent(DISCORD_CONFIG.redirectUri);
  window.location.href = `https://discord.com/api/oauth2/authorize?client_id=${DISCORD_CONFIG.clientId}&redirect_uri=${redirect}&response_type=token&scope=${scope}`;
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
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) throw new Error("Discord token expired or invalid");
    const user = await res.json();

    // Sign into Firebase Anonymously so Realtime Database rules can be evaluated
    await auth.signInAnonymously();

    // Check Firebase Realtime Database allowlist for this Discord User ID
    const allowSnap = await db.ref(`config/allowedDiscordIds/${user.id}`).once("value");
    if (allowSnap.val() !== true) {
      await auth.signOut();
      sessionStorage.removeItem("discord_token");
      const errEl = document.getElementById("authError");
      errEl.textContent = `Access Denied: Discord user ${user.username} (${user.id}) is not authorized.`;
      errEl.classList.remove("hidden");
      return;
    }

    // Update Navbar & Unlock Dashboard
    document.getElementById("authContainer").innerHTML = `
      <span class="badge badge-accent">${escapeHtml(user.username)}</span>
      <button id="logoutBtn" class="btn btn-outline">Logout</button>
    `;
    document.getElementById("logoutBtn").addEventListener("click", async () => {
      await auth.signOut();
      sessionStorage.removeItem("discord_token");
      window.location.reload();
    });

    document.getElementById("loginGate").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");
    initDashboardListeners();
  } catch (err) {
    console.error("Auth check failed:", err);
    sessionStorage.removeItem("discord_token");
  }
}

// ==========================================
// 4. REALTIME DATABASE SYNC & CONTROLS
// ==========================================
let savedTeams = {};
let savedRounds = {};

function initDashboardListeners() {
  // Listen to Charity Totals (synced by StreamElements widget)
  db.ref("publicState/charity").on("value", (snap) => {
    const data = snap.val();
    if (!data) return;
    document.getElementById("campaignTitle").textContent = data.title || "Charity Tournament";
    const raised = Number(data.raised || 0);
    const goal = Number(data.goal || 1);
    document.getElementById("raisedAmount").textContent = `$${raised.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById("goalAmount").textContent = `/ $${goal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Goal`;
    const pct = Math.min(100, (raised / goal) * 100);
    document.getElementById("charityProgressBar").style.width = `${pct}%`;
  });

  // Listen to Tiltify Lookup Status
  db.ref("config/tiltifyLookup").on("value", (snap) => {
    const cfg = snap.val();
    if (!cfg) return;
    document.getElementById("tiltifyEntityType").value = cfg.entityType || "user";
    document.getElementById("tiltifyOwnerSlug").value = cfg.ownerSlug || "";
    document.getElementById("tiltifyCampaignSlug").value = cfg.campaignSlug || "";

    const statusEl = document.getElementById("tiltifyStatus");
    if (cfg.status === "connected") {
      statusEl.textContent = `Connected: "${cfg.resolvedName}" (Campaign ID: ${cfg.campaignId})`;
    } else if (cfg.status === "error") {
      statusEl.textContent = `Lookup Error: ${cfg.errorMessage || "Could not find campaign."}`;
    } else if (cfg.status === "pending") {
      statusEl.textContent = "Lookup queued — waiting for StreamElements widget to resolve campaign ID...";
    }
  });

  // Populate Live Match State on load/refresh
  db.ref("publicState/match").once("value", (snap) => {
    const m = snap.val();
    if (!m) return;
    document.getElementById("currentRoundInput").value = m.round || "";
    document.getElementById("teamAName").value = m.teamA?.name || "";
    document.getElementById("teamAPfp").value = m.teamA?.pfp || "";
    document.getElementById("teamAScore").value = m.teamA?.score ?? 0;
    document.getElementById("teamBName").value = m.teamB?.name || "";
    document.getElementById("teamBPfp").value = m.teamB?.pfp || "";
    document.getElementById("teamBScore").value = m.teamB?.score ?? 0;
    document.getElementById("gimmickTarget").value = m.gimmick?.target || "none";
    document.getElementById("gimmickTitle").value = m.gimmick?.title || "";
    document.getElementById("gimmickDesc").value = m.gimmick?.description || "";
  });

  // Listen to Team Presets
  db.ref("presets/teams").on("value", (snap) => {
    savedTeams = snap.val() || {};
    const teamASel = document.getElementById("teamASelect");
    const teamBSel = document.getElementById("teamBSelect");
    const optionsHtml = `<option value="">-- Pick Saved Team --</option>` +
      Object.entries(savedTeams).map(([id, t]) => `<option value="${id}">${escapeHtml(t.name)}</option>`).join("");
    teamASel.innerHTML = optionsHtml;
    teamBSel.innerHTML = optionsHtml;
  });

  // Listen to Round/Gimmick Presets
  db.ref("presets/rounds").on("value", (snap) => {
    savedRounds = snap.val() || {};
    const roundSel = document.getElementById("roundPresetSelect");
    roundSel.innerHTML = `<option value="">-- Custom / Manual Entry --</option>` +
      Object.entries(savedRounds).map(([id, r]) => `<option value="${id}">${escapeHtml(r.roundName)} (${escapeHtml(r.gimmickTitle)})</option>`).join("");
  });

  // Listen to Persistent Donation History
  db.ref("donations").limitToLast(50).on("value", (snap) => {
    const listEl = document.getElementById("donationList");
    const val = snap.val();
    if (!val) {
      listEl.innerHTML = `<p class="muted">No donations recorded yet.</p>`;
      return;
    }
    const items = Object.values(val).sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
    listEl.innerHTML = items.map((d) => `
      <div class="donation-item">
        <div class="donation-top">
          <span>${escapeHtml(d.donorName)}</span>
          <span class="donation-amount">$${Number(d.amount).toFixed(2)}</span>
        </div>
        ${d.comment ? `<p class="donation-comment">${escapeHtml(d.comment)}</p>` : ""}
      </div>
    `).join("");
  });
}

// Auto-fill Team Inputs when selecting a preset
document.getElementById("teamASelect").addEventListener("change", (e) => {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamAName").value = t.name;
    document.getElementById("teamAPfp").value = t.pfp;
  }
});

document.getElementById("teamBSelect").addEventListener("change", (e) => {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamBName").value = t.name;
    document.getElementById("teamBPfp").value = t.pfp;
  }
});

// Auto-fill Round & Gimmick when selecting a round preset
document.getElementById("roundPresetSelect").addEventListener("change", (e) => {
  const r = savedRounds[e.target.value];
  if (r) {
    document.getElementById("currentRoundInput").value = r.roundName;
    document.getElementById("gimmickTitle").value = r.gimmickTitle;
    document.getElementById("gimmickDesc").value = r.gimmickDesc;
  }
});

// Push Live Match State to Firebase
document.getElementById("liveControlForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    round: document.getElementById("currentRoundInput").value.trim(),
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
      description: document.getElementById("gimmickDesc").value.trim()
    },
    updatedAt: Date.now()
  };

  await db.ref("publicState/match").set(payload);
});

// Save Team Preset
document.getElementById("addTeamForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await db.ref("presets/teams").push({
    name: document.getElementById("presetTeamName").value.trim(),
    pfp: document.getElementById("presetTeamPfp").value.trim()
  });
  e.target.reset();
});

// Save Round Preset
document.getElementById("addRoundForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await db.ref("presets/rounds").push({
    roundName: document.getElementById("presetRoundName").value.trim(),
    gimmickTitle: document.getElementById("presetGimmickTitle").value.trim(),
    gimmickDesc: document.getElementById("presetGimmickDesc").value.trim()
  });
  e.target.reset();
});

// Queue Tiltify Campaign Lookup for the StreamElements Worker
document.getElementById("tiltifyLookupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await db.ref("config/tiltifyLookup").set({
    entityType: document.getElementById("tiltifyEntityType").value,
    ownerSlug: document.getElementById("tiltifyOwnerSlug").value.trim(),
    campaignSlug: document.getElementById("tiltifyCampaignSlug").value.trim(),
    status: "pending",
    requestedAt: Date.now()
  });
});

// Tab Switching
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.remove("hidden");
  });
});

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

checkDiscordAuth();