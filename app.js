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

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ==========================================
// 2. THEME TOGGLE (Icon Only, No Emoji)
// ==========================================
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const savedTheme = localStorage.getItem("hubTheme") || "light";

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("hubTheme", theme);
  if (themeIcon) {
    themeIcon.innerHTML = theme === "dark"
      ? `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>`
      : `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
  }
}

applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// ==========================================
// 3. SERVERLESS DISCORD OAUTH2 + ALLOWLIST
// ==========================================
let currentDiscordUser = null;
let currentUserIsAdmin = false;
let accessUsersMap = {};
let latestDonationsMap = {};
const seenDonationIds = new Set();
let initialDonationsLoaded = false;

function getDiscordAvatarUrl(user) {
  if (user && user.avatar) {
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
  }
  const index = user && user.discriminator ? Number(user.discriminator) % 5 : 0;
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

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

    await auth.signInAnonymously();

    const allowSnap = await db.ref(`config/allowedDiscordIds/${user.id}`).once("value");
    const entry = allowSnap.val();
    const isAllowed = entry === true || (typeof entry === "object" && entry !== null);

    if (!isAllowed) {
      await auth.signOut();
      sessionStorage.removeItem("discord_token");
      const errEl = document.getElementById("authError");
      errEl.textContent = `Access Denied: Discord user ${user.username} (${user.id}) is not authorized.`;
      errEl.classList.remove("hidden");
      return;
    }

    const avatarUrl = getDiscordAvatarUrl(user);
    const existingAdmin = typeof entry === "object" && entry !== null ? Boolean(entry.admin) : false;

    // Save/update user's Discord username & PFP URL under their UID
    await db.ref(`config/allowedDiscordIds/${user.id}`).update({
      username: user.username,
      avatarUrl,
      admin: existingAdmin
    });

    currentDiscordUser = {
      id: user.id,
      username: user.username,
      avatarUrl,
      admin: existingAdmin
    };
    currentUserIsAdmin = existingAdmin;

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
  authContainer.innerHTML = `
    <button id="userProfileTrigger" type="button" class="user-trigger">
      <img src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(user.username)}" class="user-avatar" />
      <span>Hi, ${escapeHtml(user.username)}</span>
    </button>
    <div id="userProfilePopover" class="user-popover hidden">
      <div class="subfont popover-uid">Discord UID: ${escapeHtml(user.id)}</div>
      <button id="logoutBtn" type="button" class="btn btn-outline btn-full">Logout</button>
    </div>
  `;

  const trigger = document.getElementById("userProfileTrigger");
  const popover = document.getElementById("userProfilePopover");

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    popover.classList.toggle("hidden");
  });

  document.addEventListener("click", () => {
    popover.classList.add("hidden");
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await db.ref(`presence/${user.id}`).remove();
    await auth.signOut();
    sessionStorage.removeItem("discord_token");
    window.location.reload();
  });
}

// ==========================================
// 4. REALTIME PRESENCE
// ==========================================
function setupPresence(user) {
  const myPresenceRef = db.ref(`presence/${user.id}`);
  const connectedRef = db.ref(".info/connected");

  connectedRef.on("value", (snap) => {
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

  db.ref("presence").on("value", (snap) => {
    const val = snap.val() || {};
    const listEl = document.getElementById("presenceList");
    const others = Object.values(val).filter((p) => p && p.id !== user.id);

    if (!others.length) {
      listEl.innerHTML = `
        <span class="subfont presence-label">Active Now:</span>
        <span class="subfont muted">Just you</span>
      `;
      return;
    }

    listEl.innerHTML = `
      <span class="subfont presence-label">Active Now:</span>
      ${others.map((p) => `
        <span class="presence-chip subfont">
          <img src="${escapeHtml(p.avatarUrl || "")}" alt="${escapeHtml(p.username || "")}" />
          <span>${escapeHtml(p.username || p.id)}</span>
        </span>
      `).join("")}
    `;
  });
}

// ==========================================
// 5. RELATIVE TIMESTAMPS & DONATION FEED
// ==========================================
function formatRelativeTime(isoOrMs) {
  const timeMs = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (!timeMs || Number.isNaN(timeMs)) return "just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
  if (diffSec < 30) return "now";
  if (diffSec < 60) return `${diffSec} seconds ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return "1 minute ago";
  if (diffMin < 60) return `${diffMin} minutes ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr === 1) return "1 hour ago";
  if (diffHr < 24) return `${diffHr} hours ago`;
  const diffDay = Math.floor(diffHr / 24);
  return diffDay === 1 ? "1 day ago" : `${diffDay} days ago`;
}

function renderDonations(val, newlyArrivedIds = new Set()) {
  const listEl = document.getElementById("donationList");
  const badgeEl = document.getElementById("donationCountBadge");

  if (!val) {
    badgeEl.textContent = "0";
    listEl.innerHTML = `<p class="muted subfont">No donations recorded yet.</p>`;
    return;
  }

  const items = Object.values(val).sort((a, b) => Date.parse(b.completedAt || 0) - Date.parse(a.completedAt || 0));
  badgeEl.textContent = String(items.length);

  listEl.innerHTML = items.map((d) => {
    const isNew = newlyArrivedIds.has(d.id);
    return `
      <div class="donation-item ${isNew ? "is-new" : ""}">
        <div class="donation-top">
          <span>${escapeHtml(d.donorName || "Anonymous")}</span>
          <span class="donation-amount">$${Number(d.amount || 0).toFixed(2)}</span>
        </div>
        <div class="donation-meta subfont">
          <span class="donation-comment">${d.comment ? escapeHtml(d.comment) : "No message"}</span>
          <span class="donation-time">${escapeHtml(formatRelativeTime(d.completedAt))}</span>
        </div>
      </div>
    `;
  }).join("");
}

// Refresh relative donation timestamps every 15 seconds
setInterval(() => {
  if (Object.keys(latestDonationsMap).length > 0) {
    renderDonations(latestDonationsMap, new Set());
  }
}, 15000);

// ==========================================
// 6. REALTIME DATABASE SYNC & CONTROLS
// ==========================================
let savedTeams = {};
let savedRounds = {};

function initDashboardListeners() {
  // Charity Totals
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

  // Tiltify Lookup Status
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
      statusEl.textContent = "Lookup queued — waiting for overlay widget to resolve campaign ID...";
    }
  });

  // Live Match State -> Update Dashboard View & Control Form
  db.ref("publicState/match").on("value", (snap) => {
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

    renderDashboardMatch(m);
  });

  // Team Presets
  db.ref("presets/teams").on("value", (snap) => {
    savedTeams = snap.val() || {};
    const optionsHtml = `<option value="">-- Pick Saved Team --</option>` +
      Object.entries(savedTeams).map(([id, t]) => `<option value="${id}">${escapeHtml(t.name)}</option>`).join("");
    document.getElementById("teamASelect").innerHTML = optionsHtml;
    document.getElementById("teamBSelect").innerHTML = optionsHtml;
    renderSavedTeamsList();
  });

  // Round/Gimmick Presets
  db.ref("presets/rounds").on("value", (snap) => {
    savedRounds = snap.val() || {};
    const roundSel = document.getElementById("roundPresetSelect");
    roundSel.innerHTML = `<option value="">-- Custom / Manual Entry --</option>` +
      Object.entries(savedRounds).map(([id, r]) => `<option value="${id}">${escapeHtml(r.roundName)} (${escapeHtml(r.gimmickTitle)})</option>`).join("");
    renderSavedRoundsList();
  });

  // Persistent Donations + 5s Highlight on New Arrivals
  db.ref("donations").limitToLast(50).on("value", (snap) => {
    const val = snap.val() || {};
    latestDonationsMap = val;
    const newlyArrived = new Set();

    if (initialDonationsLoaded) {
      Object.keys(val).forEach((id) => {
        if (!seenDonationIds.has(id)) {
          newlyArrived.add(id);
        }
      });
    }

    Object.keys(val).forEach((id) => seenDonationIds.add(id));
    initialDonationsLoaded = true;

    renderDonations(val, newlyArrived);
  });

  // Discord Access List & Admin Role Sync
  db.ref("config/allowedDiscordIds").on("value", (snap) => {
    accessUsersMap = snap.val() || {};
    if (currentDiscordUser && accessUsersMap[currentDiscordUser.id]) {
      const me = accessUsersMap[currentDiscordUser.id];
      currentUserIsAdmin = typeof me === "object" && me !== null ? Boolean(me.admin) : false;
    }
    renderAccessList();
  });
}

function renderDashboardMatch(m) {
  const tA = m.teamA || {};
  const tB = m.teamB || {};
  const gimmick = m.gimmick || { target: "none" };

  document.getElementById("dashRoundTitle").textContent = m.round || "Current Matchup";
  document.getElementById("dashTeamAName").textContent = tA.name || "Team 1";
  document.getElementById("dashTeamAScore").textContent = tA.score ?? 0;
  document.getElementById("dashTeamBName").textContent = tB.name || "Team 2";
  document.getElementById("dashTeamBScore").textContent = tB.score ?? 0;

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
    document.getElementById("dashGimmickDesc").textContent = gimmick.description || "";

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
    container.innerHTML = `<p class="muted subfont">No saved teams yet.</p>`;
    return;
  }
  container.innerHTML = entries.map(([id, t]) => `
    <div class="manager-item">
      <span>${escapeHtml(t.name)}</span>
      <div class="item-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="editTeamPreset('${escapeHtml(id)}')">Edit</button>
        <button type="button" class="btn btn-danger-sm" onclick="deleteTeamPreset('${escapeHtml(id)}')">Remove</button>
      </div>
    </div>
  `).join("");
}

function renderSavedRoundsList() {
  const container = document.getElementById("savedRoundsList");
  const entries = Object.entries(savedRounds);
  if (!entries.length) {
    container.innerHTML = `<p class="muted subfont">No saved rounds yet.</p>`;
    return;
  }
  container.innerHTML = entries.map(([id, r]) => `
    <div class="manager-item">
      <span>${escapeHtml(r.roundName)} — ${escapeHtml(r.gimmickTitle)}</span>
      <div class="item-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="editRoundPreset('${escapeHtml(id)}')">Edit</button>
        <button type="button" class="btn btn-danger-sm" onclick="deleteRoundPreset('${escapeHtml(id)}')">Remove</button>
      </div>
    </div>
  `).join("");
}

function renderAccessList() {
  const container = document.getElementById("accessListContainer");
  const entries = Object.entries(accessUsersMap);
  if (!entries.length) {
    container.innerHTML = `<p class="muted subfont">No users listed.</p>`;
    return;
  }

  container.innerHTML = entries.map(([uid, rawVal]) => {
    const data = typeof rawVal === "object" && rawVal !== null ? rawVal : { username: uid, admin: false };
    const isTargetAdmin = Boolean(data.admin);
    const labelName = data.username ? `${data.username} (${uid})` : uid;
    const canRemove = currentUserIsAdmin && !isTargetAdmin && uid !== currentDiscordUser?.id;

    return `
      <div class="access-item">
        <div class="subfont">
          <strong>${escapeHtml(labelName)}</strong>
          ${isTargetAdmin ? `<span class="badge badge-primary">Admin</span>` : `<span class="badge">Member</span>`}
        </div>
        ${canRemove
          ? `<button type="button" class="btn btn-danger-sm" onclick="removeDiscordUser('${escapeHtml(uid)}')">Remove</button>`
          : ""}
      </div>
    `;
  }).join("");
}

window.editTeamPreset = function (id) {
  const t = savedTeams[id];
  if (!t) return;
  document.getElementById("editingTeamId").value = id;
  document.getElementById("presetTeamName").value = t.name || "";
  document.getElementById("presetTeamPfp").value = t.pfp || "";
  document.getElementById("saveTeamBtn").textContent = "Update Team";
  document.getElementById("cancelEditTeamBtn").classList.remove("hidden");
  switchPresetPanel("panelAddTeam");
};

window.deleteTeamPreset = async function (id) {
  await db.ref(`presets/teams/${id}`).remove();
};

window.editRoundPreset = function (id) {
  const r = savedRounds[id];
  if (!r) return;
  document.getElementById("editingRoundId").value = id;
  document.getElementById("presetRoundName").value = r.roundName || "";
  document.getElementById("presetGimmickTitle").value = r.gimmickTitle || "";
  document.getElementById("presetGimmickDesc").value = r.gimmickDesc || "";
  document.getElementById("saveRoundBtn").textContent = "Update Round/Gimmick";
  document.getElementById("cancelEditRoundBtn").classList.remove("hidden");
  switchPresetPanel("panelAddRound");
};

window.deleteRoundPreset = async function (id) {
  await db.ref(`presets/rounds/${id}`).remove();
};

window.removeDiscordUser = async function (uid) {
  if (!currentUserIsAdmin) return;
  const target = accessUsersMap[uid];
  if (typeof target === "object" && target !== null && target.admin) return;
  await db.ref(`config/allowedDiscordIds/${uid}`).remove();
};

// Preset Selection Handlers
document.getElementById("teamASelect").addEventListener("change", (e) => {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamAName").value = t.name || "";
    document.getElementById("teamAPfp").value = t.pfp || "";
  }
});

document.getElementById("teamBSelect").addEventListener("change", (e) => {
  const t = savedTeams[e.target.value];
  if (t) {
    document.getElementById("teamBName").value = t.name || "";
    document.getElementById("teamBPfp").value = t.pfp || "";
  }
});

document.getElementById("roundPresetSelect").addEventListener("change", (e) => {
  const r = savedRounds[e.target.value];
  if (r) {
    document.getElementById("currentRoundInput").value = r.roundName || "";
    document.getElementById("gimmickTitle").value = r.gimmickTitle || "";
    document.getElementById("gimmickDesc").value = r.gimmickDesc || "";
  }
});

// Live Control Submit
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

// Save / Update Team Preset
document.getElementById("addTeamForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = document.getElementById("editingTeamId").value;
  const teamData = {
    name: document.getElementById("presetTeamName").value.trim(),
    pfp: document.getElementById("presetTeamPfp").value.trim()
  };

  if (editId) {
    await db.ref(`presets/teams/${editId}`).update(teamData);
  } else {
    await db.ref("presets/teams").push(teamData);
  }

  resetTeamForm();
});

document.getElementById("cancelEditTeamBtn").addEventListener("click", resetTeamForm);

function resetTeamForm() {
  document.getElementById("addTeamForm").reset();
  document.getElementById("editingTeamId").value = "";
  document.getElementById("saveTeamBtn").textContent = "Save Team";
  document.getElementById("cancelEditTeamBtn").classList.add("hidden");
}

// Save / Update Round Preset
document.getElementById("addRoundForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = document.getElementById("editingRoundId").value;
  const roundData = {
    roundName: document.getElementById("presetRoundName").value.trim(),
    gimmickTitle: document.getElementById("presetGimmickTitle").value.trim(),
    gimmickDesc: document.getElementById("presetGimmickDesc").value.trim()
  };

  if (editId) {
    await db.ref(`presets/rounds/${editId}`).update(roundData);
  } else {
    await db.ref("presets/rounds").push(roundData);
  }

  resetRoundForm();
});

document.getElementById("cancelEditRoundBtn").addEventListener("click", resetRoundForm);

function resetRoundForm() {
  document.getElementById("addRoundForm").reset();
  document.getElementById("editingRoundId").value = "";
  document.getElementById("saveRoundBtn").textContent = "Save Round/Gimmick";
  document.getElementById("cancelEditRoundBtn").classList.add("hidden");
}

// Add Discord UID to Access List (available to any authenticated user)
document.getElementById("addDiscordUserForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const uidInput = document.getElementById("newDiscordUidInput");
  const adminInput = document.getElementById("newDiscordAdminInput");
  const uid = uidInput.value.trim();
  if (!uid) return;

  const existing = accessUsersMap[uid];
  const existingObj = typeof existing === "object" && existing !== null ? existing : {};

  await db.ref(`config/allowedDiscordIds/${uid}`).set({
    username: existingObj.username || uid,
    avatarUrl: existingObj.avatarUrl || "",
    admin: Boolean(existingObj.admin || (currentUserIsAdmin && adminInput.checked))
  });

  uidInput.value = "";
  adminInput.checked = false;
});

// Tiltify Campaign Sync Request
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

// Page Tab Switching (Dashboard vs Control)
document.querySelectorAll(".page-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.page;
    const panel = targetId ? document.getElementById(targetId) : null;
    if (!panel) return;

    document.querySelectorAll(".page-tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".page-panel").forEach((p) => p.classList.add("hidden"));
    btn.classList.add("active");
    panel.classList.remove("hidden");
  });
});

// Preset Sub-Tab Switching (Add Team vs Add Round/Gimmick)
function switchPresetPanel(panelId) {
  const panel = panelId ? document.getElementById(panelId) : null;
  if (!panel) return;

  document.querySelectorAll(".preset-tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.presetPanel === panelId);
  });
  document.querySelectorAll(".preset-panel").forEach((p) => p.classList.add("hidden"));
  panel.classList.remove("hidden");
}

document.querySelectorAll(".preset-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchPresetPanel(btn.dataset.presetPanel);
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