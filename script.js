const STORAGE_KEY = "nepas_app_state_v1";
const OPERATING_COUNTIES = [
  "Busia County",
  "Bungoma County",
  "Transnzoia County",
  "Kakamega County",
  "Nandi County",
  "Kisii County",
  "Migori County",
  "Kericho County",
  "Bomet County",
  "Nakuru County",
  "Muranga County",
  "Kiambu County",
  "Nairobi County",
  "Kajiado County",
  "Machakos County",
  "Kitui County",
  "Makueni County",
  "Taita Taveta County",
  "Kwale County",
  "Kilifi County"
];

const ROLE_PERMISSIONS = {
  "Assessment Officer": ["dashboard", "intake", "assessment", "followup", "support", "training", "reports"],
  "Cluster Supervisor": ["dashboard", "intake", "assessment", "escalation", "followup", "support", "training", "reports"],
  "Core Team": ["dashboard", "intake", "assessment", "escalation", "followup", "support", "training", "reports"],
  "Super Admin": ["dashboard", "intake", "assessment", "escalation", "followup", "support", "training", "reports"],
  "Referral Officer": ["dashboard", "intake", "escalation", "followup", "training", "reports"],
  "Caregiver Welfare Lead": ["dashboard", "intake", "followup", "support", "training", "reports"],
  "Child Protection Lead": ["dashboard", "intake", "assessment", "escalation", "followup", "training", "reports"],
  "Education Lead": ["dashboard", "intake", "assessment", "followup", "training", "reports"],
  "ICT Officer": ["dashboard", "intake", "assessment", "escalation", "followup", "training", "reports"],
  "HR Supervisor": ["dashboard", "intake", "training", "reports"]
};

const VIEWS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "intake", label: "Client Intake" },
  { key: "assessment", label: "Assessment" },
  { key: "escalation", label: "Escalation" },
  { key: "followup", label: "Follow-Up" },
  { key: "support", label: "Caregiver Support" },
  { key: "training", label: "Training" },
  { key: "referral", label: "Referral Tracking" },
  { key: "reports", label: "Reports" }
];

const state = loadState();
let activeView = "dashboard";

const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const showPassword = document.getElementById("showPassword");
const passwordInput = document.getElementById("password");
const captchaWrap = document.getElementById("captchaWrap");
const captchaQuestion = document.getElementById("captchaQuestion");
const captchaAnswer = document.getElementById("captchaAnswer");
const refreshCaptcha = document.getElementById("refreshCaptcha");
const authSection = document.getElementById("authSection");
const appSection = document.getElementById("appSection");
const workspaceSection = document.getElementById("workspaceSection");
const firstPasswordSection = document.getElementById("firstPasswordSection");
const navTabs = document.getElementById("navTabs");
const flowGrid = document.getElementById("flowGrid");
const sessionName = document.getElementById("sessionName");
const sessionRole = document.getElementById("sessionRole");
const logoutBtn = document.getElementById("logoutBtn");

const intakeForm = document.getElementById("intakeForm");
const assessmentForm = document.getElementById("assessmentForm");
const followupForm = document.getElementById("followupForm");
const supportForm = document.getElementById("supportForm");
const trainingForm = document.getElementById("trainingForm");
const materialForm = document.getElementById("materialForm");
const trainingUpdateForm = document.getElementById("trainingUpdateForm");
const staffReportForm = document.getElementById("staffReportForm");
const passwordResetForm = document.getElementById("passwordResetForm");
const assignmentForm = document.getElementById("assignmentForm");
const firstPasswordForm = document.getElementById("firstPasswordForm");

loginForm.addEventListener("submit", handleLogin);
logoutBtn.addEventListener("click", handleLogout);
intakeForm.addEventListener("submit", handleCreateCase);
assessmentForm.addEventListener("submit", handleAssessCase);
followupForm.addEventListener("submit", handleFollowup);
supportForm.addEventListener("submit", handleSupport);
if (trainingForm) trainingForm.addEventListener("submit", handleTrainingSession);
if (materialForm) materialForm.addEventListener("submit", handleTrainingMaterial);
if (trainingUpdateForm) trainingUpdateForm.addEventListener("submit", handleTrainingUpdate);
if (staffReportForm) staffReportForm.addEventListener("submit", handleSubmitStaffReport);
if (passwordResetForm) passwordResetForm.addEventListener("submit", handlePasswordReset);
if (assignmentForm) assignmentForm.addEventListener("submit", handleAssignmentUpload);
if (firstPasswordForm) firstPasswordForm.addEventListener("submit", handleFirstPasswordChange);
if (showPassword) showPassword.addEventListener("change", handleShowPassword);
if (refreshCaptcha) refreshCaptcha.addEventListener("click", createCaptcha);

let failedLoginAttempts = 0;
let captchaExpected = null;

boot();

function boot() {
  renderApp();
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    parsed.users = mergeRequiredUsers(parsed.users || []);
    parsed.users = parsed.users.map((u) => ({
      ...u,
      mustChangePassword: u.mustChangePassword !== false
    }));
    parsed.cases = (parsed.cases || []).map((c) => {
      const timeline = Array.isArray(c.referralTimeline) ? c.referralTimeline : [];
      if (timeline.length === 0 && c.escalationStatus === "External Referral") {
        timeline.push({ ts: c.updatedAt || nowISO(), status: "External Referral", by: c.reviewer || "System" });
      }

      return {
        ...c,
        county: normalizeCounty(c.county || ""),
        referralFacility: c.referralFacility || "",
        escortStatus: c.escortStatus || (c.escalationStatus === "External Referral" ? "Pending Escort" : "Not Applicable"),
        referralTimeline: timeline,
        arrivedAt: c.arrivedAt || "",
        referralClosedAt: c.referralClosedAt || "",
        registeredAt: c.registeredAt || c.createdAt || nowISO()
      };
    });
    parsed.trainings = Array.isArray(parsed.trainings) ? parsed.trainings : seedTrainings();
    parsed.trainingMaterials = Array.isArray(parsed.trainingMaterials) ? parsed.trainingMaterials : seedTrainingMaterials();
    parsed.trainingUpdates = Array.isArray(parsed.trainingUpdates) ? parsed.trainingUpdates : seedTrainingUpdates();
    parsed.staffReports = Array.isArray(parsed.staffReports) ? parsed.staffReports : [];
    parsed.assignmentSubmissions = Array.isArray(parsed.assignmentSubmissions) ? parsed.assignmentSubmissions : [];
    parsed.trainingMaterials = removeExpiredMaterials(parsed.trainingMaterials);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return parsed;
  }

  const seeded = {
    users: mergeRequiredUsers([
      { id: "u1", username: "officer.nairobi", password: "nepas123", name: "Alex Mwangi", role: "Assessment Officer", county: "Nairobi County", cluster: "Cluster 1" },
      { id: "u2", username: "supervisor.cluster1", password: "nepas123", name: "Grace Atieno", role: "Cluster Supervisor", county: "Kiambu County", cluster: "Cluster 1" }
    ]),
    sessionUserId: null,
    sequence: 4,
    cases: [
      makeSeedCase("NEP-2026-0001", "Brian K.", 10, "Nairobi County", "Cluster 1", "School", "Lucy K.", "assessment", 4, "moderate", "Structured Intervention"),
      makeSeedCase("NEP-2026-0002", "Amina N.", 8, "Kiambu County", "Cluster 1", "Community", "Rashid N.", "escalation", 8, "severe", "Escalation Triggered"),
      makeSeedCase("NEP-2026-0003", "Daniel O.", 12, "Kilifi County", "Cluster 2", "Health Facility", "Janet O.", "followup", 3, "mild", "Community Support")
    ],
    trainings: seedTrainings(),
    trainingMaterials: seedTrainingMaterials(),
    trainingUpdates: seedTrainingUpdates(),
    staffReports: [],
    assignmentSubmissions: [],
    activity: []
  };

  seeded.activity.push({
    ts: nowISO(),
    caseId: "NEP-2026-0002",
    action: "Seeded severe case awaiting review",
    user: "System"
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function seedTrainings() {
  return [
    {
      id: "TR-001",
      title: "Inclusive Classroom Screening",
      status: "Ongoing",
      date: "2026-02-26",
      location: "Nairobi County Hall",
      audience: "Assessment Officers",
      trainer: "Prof Susannah Leppanen",
      notes: "Day 2 practical screening workshop.",
      updatedAt: nowISO()
    },
    {
      id: "TR-002",
      title: "Severe Case Escalation Readiness",
      status: "Upcoming",
      date: "2026-03-05",
      location: "Kiambu Training Center",
      audience: "Cluster Supervisors",
      trainer: "Prof Susannah Leppanen",
      notes: "Escalation decision matrix and referral pathways.",
      updatedAt: nowISO()
    }
  ];
}

function seedTrainingMaterials() {
  return [];
}

function seedTrainingUpdates() {
  return [
    {
      id: "UPD-001",
      message: "Week 1 training rollout started for Cluster 1 teams.",
      by: "Maxwel Papai",
      ts: nowISO()
    }
  ];
}

function mergeRequiredUsers(existingUsers) {
  const cleanedUsers = existingUsers.filter((user) => user.username !== "core.team");
  const requiredUsers = [
    { id: "u1", username: "officer.nairobi", password: "nepas123", name: "Alex Mwangi", role: "Assessment Officer", county: "Nairobi County", cluster: "Cluster 1" },
    { id: "u2", username: "supervisor.cluster1", password: "nepas123", name: "Grace Atieno", role: "Cluster Supervisor", county: "Kiambu County", cluster: "Cluster 1", assignedCounties: ["Kiambu County"] },
    { id: "u3", username: "maxwel.papai", password: "nepas123", name: "Maxwel Papai", role: "Super Admin", county: "National", cluster: "HQ" },
    { id: "u4", username: "susannah.leppanen", password: "nepas123", name: "Prof Susannah Leppanen", role: "Core Team", county: "National", cluster: "HQ" },
    { id: "u5", username: "pascalia.papai", password: "nepas123", name: "Pascalia Papai", role: "Core Team", county: "National", cluster: "HQ" },
    { id: "u6", username: "simon.kamar", password: "nepas123", name: "Simon Kamar", role: "Core Team", county: "National", cluster: "HQ" },
    { id: "u7", username: "caleb.barasa", password: "nepas123", name: "Dr Caleb Barasa", role: "Referral Officer", county: "Busia County", cluster: "Cluster 1" },
    { id: "u8", username: "musa.lepose", password: "nepas123", name: "Musa Lepose", role: "Referral Officer", county: "Nairobi County", cluster: "Cluster 1" },
    { id: "u9", username: "scovia.ngecho", password: "nepas123", name: "Scovia Ngecho", role: "Caregiver Welfare Lead", county: "Kisii County", cluster: "Cluster 2" },
    { id: "u10", username: "silas.osheyo", password: "nepas123", name: "Silas Osheyo", role: "Child Protection Lead", county: "Bungoma County", cluster: "Cluster 1" },
    { id: "u11", username: "elizabeth.amoit", password: "nepas123", name: "Elizabeth Amoit", role: "Education Lead", county: "Transnzoia County", cluster: "Cluster 1" },
    { id: "u12", username: "steve.wafula", password: "nepas123", name: "Steve Wafula", role: "ICT Officer", county: "National", cluster: "HQ" },
    { id: "u13", username: "rosemary.omunyu", password: "nepas123", name: "Rosemary Omunyu", role: "HR Supervisor", county: "National", cluster: "HQ" },
    { id: "u14", username: "lilian.iseren", password: "nepas123", name: "Lilian Iseren", role: "Cluster Supervisor", county: "Bungoma County", cluster: "Cluster 1", assignedCounties: ["Bungoma County", "Transnzoia County"] },
    { id: "u15", username: "wilson.nalwa", password: "nepas123", name: "Wilson Nalwa", role: "Cluster Supervisor", county: "Busia County", cluster: "Cluster 1", assignedCounties: ["Busia County", "Kakamega County"] },
    { id: "u16", username: "hudson.obembi", password: "nepas123", name: "Hudson Obembi", role: "Cluster Supervisor", county: "Migori County", cluster: "Cluster 2", assignedCounties: ["Migori County", "Kisii County"] },
    { id: "u17", username: "winnie.adeke", password: "nepas123", name: "Winnie Adeke", role: "Cluster Supervisor", county: "Nandi County", cluster: "Cluster 2", assignedCounties: ["Nandi County", "Kericho County"] },
    { id: "u18", username: "vincent.maniagi", password: "nepas123", name: "Vincent Maniagi", role: "Cluster Supervisor", county: "Bomet County", cluster: "Cluster 2", assignedCounties: ["Bomet County", "Nakuru County"] },
    { id: "u19", username: "steve.njoroge", password: "nepas123", name: "Steve Njoroge", role: "Cluster Supervisor", county: "Muranga County", cluster: "Cluster 3", assignedCounties: ["Muranga County", "Kitui County"] },
    { id: "u20", username: "mariam.maulid", password: "nepas123", name: "Mariam Maulid", role: "Cluster Supervisor", county: "Kwale County", cluster: "Cluster 4", assignedCounties: ["Kwale County", "Kilifi County"] },
    { id: "u21", username: "dominic.koech", password: "nepas123", name: "Dominic Koech", role: "Cluster Supervisor", county: "Nairobi County", cluster: "Cluster 3", assignedCounties: ["Nairobi County", "Machakos County", "Makueni County"], canViewAllReferrals: true },
    { id: "u22", username: "yvonne.shira", password: "nepas123", name: "Yvonne Shira", role: "Cluster Supervisor", county: "Nairobi County", cluster: "Cluster 3", assignedCounties: ["Nairobi County", "Kajiado County", "Taita Taveta County"], escortOfficer: true },
    { id: "u23", username: "chalean.isabella", password: "nepas123", name: "Chalean Isabella", role: "ICT Officer", county: "National", cluster: "HQ" },
    { id: "u24", username: "levi.ipala", password: "nepas123", name: "Levi Ipala", role: "ICT Officer", county: "National", cluster: "HQ" }
  ];

  const byUsername = new Map(cleanedUsers.map((user) => [user.username, user]));
  requiredUsers.forEach((user) => {
    const existing = byUsername.get(user.username);
    if (!existing) {
      byUsername.set(user.username, { ...user, mustChangePassword: true });
      return;
    }

    byUsername.set(user.username, {
      ...user,
      ...existing,
      mustChangePassword: existing.mustChangePassword !== false
    });
  });

  return Array.from(byUsername.values());
}

function makeSeedCase(caseId, clientName, age, county, cluster, source, caregiver, stage, score, severity, recommendation) {
  const defaultEscalation = severity === "severe" ? "External Referral" : "Not Required";
  const isReferral = severity === "severe";
  return {
    caseId,
    clientName,
    age,
    county: normalizeCounty(county),
    cluster,
    source,
    caregiver,
    notes: "",
    stage,
    score,
    severity,
    recommendation,
    escalationStatus: defaultEscalation,
    referralFacility: isReferral ? defaultFacilityForCounty(county) : "",
    escortStatus: isReferral ? "Pending Escort" : "Not Applicable",
    referralTimeline: isReferral ? [{ ts: nowISO(), status: "External Referral", by: "System" }] : [],
    arrivedAt: "",
    referralClosedAt: "",
    reviewer: "",
    followups: [],
    support: [],
    registeredAt: nowISO(),
    createdAt: nowISO(),
    updatedAt: nowISO()
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getCurrentUser() {
  return state.users.find((user) => user.id === state.sessionUserId) || null;
}

function hasAccess(view) {
  const user = getCurrentUser();
  if (!user) {
    return false;
  }

  if (view === "referral") {
    return canAccessReferralTracking(user);
  }

  if (view === "support") {
    return canAccessSupport(user);
  }

  return ROLE_PERMISSIONS[user.role].includes(view);
}

function renderApp() {
  const user = getCurrentUser();

  if (!user) {
    document.body.classList.remove("authenticated");
    authSection.hidden = false;
    authSection.style.display = "grid";
    appSection.hidden = true;
    appSection.style.display = "";
    if (firstPasswordSection) firstPasswordSection.hidden = true;
    if (workspaceSection) workspaceSection.hidden = false;
    return;
  }

  document.body.classList.add("authenticated");
  authSection.hidden = true;
  authSection.style.display = "none";
  appSection.hidden = false;
  appSection.style.display = "";
  sessionName.textContent = user.name;
  sessionRole.textContent = `${user.role} | ${user.cluster}`;

  const requirePasswordChange = user.mustChangePassword !== false;
  if (firstPasswordSection) {
    firstPasswordSection.hidden = !requirePasswordChange;
  }
  if (workspaceSection) {
    workspaceSection.hidden = requirePasswordChange;
  }
  if (requirePasswordChange) {
    return;
  }

  const allowedViews = VIEWS.filter((view) => hasAccess(view.key));
  if (!allowedViews.some((view) => view.key === activeView)) {
    activeView = "dashboard";
  }

  navTabs.innerHTML = allowedViews
    .map((view) => `<button class="tab ${view.key === activeView ? "active" : ""}" data-view="${view.key}" type="button">${view.label}</button>`)
    .join("");

  navTabs.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeView = tab.dataset.view;
      renderApp();
    });
  });

  renderIntakeCountyOptions(user);
  renderFlow();
  renderDashboard();
  renderIntake();
  renderAssessment();
  renderEscalation();
  renderFollowup();
  renderSupport();
  renderTraining();
  renderReferralTracking();
  renderReports();
  renderVisibleView();
  setDefaultIntakeDateTime();
}

function renderVisibleView() {
  const allViews = document.querySelectorAll(".view");
  allViews.forEach((view) => {
    const key = view.id.replace("view-", "");
    const show = key === activeView && hasAccess(key);
    view.hidden = !show;
  });
}

function renderFlow() {
  const counts = {
    identification: state.cases.filter((c) => c.stage === "identification").length,
    onboarding: state.cases.filter((c) => c.stage === "onboarding").length,
    assessment: state.cases.filter((c) => c.stage === "assessment").length,
    intervention: state.cases.filter((c) => c.stage === "intervention").length,
    escalation: state.cases.filter((c) => c.stage === "escalation").length,
    followup: state.cases.filter((c) => c.stage === "followup").length,
    closed: state.cases.filter((c) => c.stage === "closed").length
  };

  const labels = [
    ["Client Identification", counts.identification],
    ["Onboarding", counts.onboarding],
    ["Assessment", counts.assessment],
    ["Intervention", counts.intervention],
    ["Escalation", counts.escalation],
    ["Follow-Up", counts.followup],
    ["Closed", counts.closed]
  ];

  flowGrid.innerHTML = labels
    .map(([label, count]) => `<div class="flow-node"><h4>${label}</h4><p>${count}</p></div>`)
    .join("");
}

function renderDashboard() {
  const user = getCurrentUser();
  const visibleCases = getVisibleCases(user);

  const mild = visibleCases.filter((c) => c.severity === "mild").length;
  const moderate = visibleCases.filter((c) => c.severity === "moderate").length;
  const severe = visibleCases.filter((c) => c.severity === "severe").length;

  const html = `
    <h3>Dashboard</h3>
    <p class="muted">Overview for ${user.role}. Cases shown according to your access scope.</p>
    <div class="kpi-grid">
      <div class="kpi"><p>Total Cases</p><p class="num">${visibleCases.length}</p></div>
      <div class="kpi"><p>Mild</p><p class="num">${mild}</p></div>
      <div class="kpi"><p>Moderate</p><p class="num">${moderate}</p></div>
      <div class="kpi"><p>Severe</p><p class="num">${severe}</p></div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Assigned ID</th><th>County</th><th>Stage</th><th>Severity</th><th>Updated</th>
          </tr>
        </thead>
        <tbody>
          ${visibleCases
            .slice()
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, 10)
            .map(
              (c) => `<tr>
                <td>${c.caseId}</td>
                <td>${c.county}</td>
                <td>${title(c.stage)}</td>
                <td>${severityBadge(c.severity)}</td>
                <td>${formatDateTime(c.updatedAt)}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("view-dashboard").innerHTML = html;
}

function renderIntake() {
  const user = getCurrentUser();
  const tbody = document.getElementById("intakeTable");
  const visibleCases = getVisibleCases(user);

  const rows = visibleCases
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => {
      const canAdvance = hasAccess("intake") && (c.stage === "identification" || c.stage === "onboarding");
      return `<tr>
        <td>${c.caseId}</td>
        <td>${formatDateTime(c.registeredAt || c.createdAt)}</td>
        <td>${c.county}</td>
        <td>${title(c.stage)}</td>
        <td>${severityBadge(c.severity)}</td>
        <td>${canAdvance ? `<button class="btn ghost" data-action="advance-onboarding" data-case="${c.caseId}">Move to Assessment</button>` : "-"}</td>
      </tr>`;
    })
    .join("");

  tbody.innerHTML = rows || `<tr><td colspan="6" class="empty">No cases available.</td></tr>`;

  tbody.querySelectorAll("[data-action='advance-onboarding']").forEach((button) => {
    button.addEventListener("click", () => {
      const c = findCase(button.dataset.case);
      if (!c) return;
      c.stage = "assessment";
      c.updatedAt = nowISO();
      addActivity(c.caseId, "Moved from onboarding to assessment");
      saveState();
      renderApp();
    });
  });
}

function renderAssessment() {
  const user = getCurrentUser();
  const options = getVisibleCases(user).filter((c) => ["assessment", "onboarding", "intervention"].includes(c.stage));
  const select = document.getElementById("assessmentCase");
  select.innerHTML = `<option value="">Select case</option>` + options.map((c) => `<option value="${c.caseId}">${c.caseId}</option>`).join("");

  const tbody = document.getElementById("assessmentTable");
  const assessedCases = getVisibleCases(user)
    .filter((c) => c.score)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  tbody.innerHTML = assessedCases
    .map(
      (c) => `<tr>
      <td>${c.caseId}</td>
      <td>${c.score}</td>
      <td>${severityBadge(c.severity)}</td>
      <td>${c.recommendation || "-"}</td>
      <td>${formatDateTime(c.updatedAt)}</td>
    </tr>`
    )
    .join("") || `<tr><td colspan="5" class="empty">No assessments recorded.</td></tr>`;
}

function renderEscalation() {
  const user = getCurrentUser();
  const canReview = ["Cluster Supervisor", "Core Team", "Super Admin", "Referral Officer"].includes(user.role);
  const canEscortUpdate = !!user.escortOfficer;
  const tbody = document.getElementById("escalationTable");
  const escalated = getVisibleCases(user).filter((c) => c.severity === "severe" || c.stage === "escalation");

  tbody.innerHTML = escalated
    .map((c) => {
      let actionHtml = "-";

      if (canReview) {
        if (c.escalationStatus === "Pending Review") {
          actionHtml = `<button class="btn ghost" data-action="external" data-case="${c.caseId}">External Referral</button>
          <button class="btn ghost" data-action="internal" data-case="${c.caseId}">Internal Review</button>`;
        } else if (c.escalationStatus === "Internal Review") {
          actionHtml = `<button class="btn primary" data-action="approve" data-case="${c.caseId}">Approve</button>`;
        } else if (c.escalationStatus === "External Referral" && canEscortUpdate) {
          actionHtml = `<button class="btn ghost" data-action="escort-update" data-case="${c.caseId}">Update Escort Status</button>`;
        }
      }

      return `<tr>
        <td>${c.caseId}</td>
        <td>${severityBadge(c.severity)}</td>
        <td>${c.escalationStatus}</td>
        <td>${c.referralFacility || "-"}</td>
        <td>${c.escortStatus || "-"}</td>
        <td>${c.reviewer || "-"}</td>
        <td>${actionHtml}</td>
      </tr>`;
    })
    .join("") || `<tr><td colspan="7" class="empty">No escalated cases.</td></tr>`;

  tbody.querySelectorAll("button[data-case]").forEach((button) => {
    button.addEventListener("click", () => {
      const c = findCase(button.dataset.case);
      if (!c) return;
      const userNow = getCurrentUser();

      if (button.dataset.action === "external") {
        c.escalationStatus = "External Referral";
        c.reviewer = assignReferralOfficer(c.caseId);
        c.referralFacility = defaultFacilityForCounty(c.county);
        c.escortStatus = "Pending Escort";
        pushReferralTimeline(c, "External Referral", userNow.name);
        addActivity(c.caseId, "Marked for external referral");
      }

      if (button.dataset.action === "internal") {
        c.escalationStatus = "Internal Review";
        c.reviewer = userNow.name;
        pushReferralTimeline(c, "Internal Review", userNow.name);
        addActivity(c.caseId, "Moved to internal review");
      }

      if (button.dataset.action === "approve") {
        c.escalationStatus = "Approved";
        c.stage = "followup";
        c.reviewer = userNow.name;
        pushReferralTimeline(c, "Escalation Approved", userNow.name);
        addActivity(c.caseId, "Escalation approved; case moved to follow-up");
      }

      if (button.dataset.action === "escort-update") {
        const nextStatus = nextEscortStatus(c.escortStatus);
        c.escortStatus = nextStatus;
        pushReferralTimeline(c, nextStatus, userNow.name);
        if (nextStatus === "Arrived at Facility" && !c.arrivedAt) {
          c.arrivedAt = nowISO();
        }
        if (nextStatus === "Referral Completed" && !c.referralClosedAt) {
          c.referralClosedAt = nowISO();
        }
        addActivity(c.caseId, `Escort status updated: ${nextStatus}`, userNow.name);
      }

      c.updatedAt = nowISO();
      saveState();
      renderApp();
    });
  });
}

function renderFollowup() {
  const user = getCurrentUser();
  const followupCases = getVisibleCases(user).filter((c) => ["followup", "intervention", "escalation"].includes(c.stage));

  const select = document.getElementById("followupCase");
  select.innerHTML = `<option value="">Select case</option>` + followupCases.map((c) => `<option value="${c.caseId}">${c.caseId}</option>`).join("");

  const tbody = document.getElementById("followupTable");
  tbody.innerHTML = followupCases
    .map((c) => {
      const last = c.followups[c.followups.length - 1];
      return `<tr>
        <td>${c.caseId}</td>
        <td>${last ? last.outcome : "-"}</td>
        <td>${c.followups.length}</td>
        <td>${title(c.stage)}</td>
      </tr>`;
    })
    .join("") || `<tr><td colspan="4" class="empty">No follow-up records yet.</td></tr>`;
}

function renderSupport() {
  const user = getCurrentUser();
  if (!canAccessSupport(user)) {
    return;
  }
  const supportCases = getVisibleCases(user);

  const select = document.getElementById("supportCase");
  select.innerHTML = `<option value="">Select case</option>` + supportCases.map((c) => `<option value="${c.caseId}">${c.caseId}</option>`).join("");

  const tbody = document.getElementById("supportTable");
  tbody.innerHTML = supportCases
    .map((c) => {
      const latest = c.support[c.support.length - 1];
      return `<tr>
        <td>${c.caseId}</td>
        <td>${latest ? latest.service : "-"}</td>
        <td>${c.support.length}</td>
        <td>${formatDateTime(c.updatedAt)}</td>
      </tr>`;
    })
    .join("") || `<tr><td colspan="4" class="empty">No caregiver support entries yet.</td></tr>`;
}

function renderTraining() {
  const user = getCurrentUser();
  const materialCountBefore = (state.trainingMaterials || []).length;
  state.trainingMaterials = removeExpiredMaterials(state.trainingMaterials || []);
  if (state.trainingMaterials.length !== materialCountBefore) {
    saveState();
  }
  const sessions = state.trainings
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const ongoing = sessions.filter((s) => s.status === "Ongoing").length;
  const upcoming = sessions.filter((s) => s.status === "Upcoming").length;
  const completed = sessions.filter((s) => s.status === "Completed").length;

  const summary = document.getElementById("trainingSummary");
  if (summary) {
    summary.innerHTML = [
      ["Ongoing Trainings", ongoing],
      ["Upcoming Trainings", upcoming],
      ["Completed Trainings", completed],
      ["Learning Materials", state.trainingMaterials.length]
    ]
      .map(([label, num]) => `<div class="kpi"><p>${label}</p><p class="num">${num}</p></div>`)
      .join("");
  }

  const table = document.getElementById("trainingTable");
  if (table) {
    table.innerHTML = sessions
      .map(
        (s) => `<tr>
          <td>${s.title}</td>
          <td><span class="tag ${String(s.status).toLowerCase()}">${s.status}</span></td>
          <td>${s.date || "-"}</td>
          <td>${s.location || "-"}</td>
          <td>${s.audience || "-"}</td>
          <td>${s.trainer || "-"}</td>
        </tr>`
      )
      .join("") || `<tr><td colspan="6" class="empty">No training sessions scheduled.</td></tr>`;
  }

  const trainerTools = document.getElementById("trainerTools");
  if (trainerTools) {
    trainerTools.hidden = !isTrainer(user);
  }

  const adminTools = document.getElementById("adminTools");
  if (adminTools) {
    adminTools.hidden = !canPublishTrainingUpdates(user);
  }

  const materialTable = document.getElementById("materialTable");
  if (materialTable) {
    materialTable.innerHTML = state.trainingMaterials
      .slice()
      .sort((a, b) => b.ts.localeCompare(a.ts))
      .map(
        (m) => `<tr>
          <td>${formatDateTime(m.ts)}</td>
          <td>${m.title}</td>
          <td>${m.fileData ? `<a href="${m.fileData}" download="${m.fileName || "material.pdf"}">Download PDF</a>` : "-"}</td>
          <td>${formatDateTime(m.expiresAt)}</td>
          <td>${m.by}</td>
        </tr>`
      )
      .join("") || `<tr><td colspan="5" class="empty">No active learning materials.</td></tr>`;
  }

  const updatesBox = document.getElementById("trainingUpdates");
  if (updatesBox) {
    updatesBox.innerHTML = state.trainingUpdates
      .slice()
      .sort((a, b) => b.ts.localeCompare(a.ts))
      .map(
        (u) => `<article class="update-item">
          <p>${u.message}</p>
          <small>${formatDateTime(u.ts)} | ${u.by}</small>
        </article>`
      )
      .join("") || `<p class="empty">No training updates yet.</p>`;
  }
}

function renderReferralTracking() {
  const user = getCurrentUser();
  const referred = getVisibleCases(user)
    .filter((c) => c.escalationStatus === "External Referral" || (c.referralTimeline || []).length > 0 || c.referralClosedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const summary = document.getElementById("referralSummary");
  if (summary) {
    const pendingEscort = referred.filter((c) => c.escortStatus === "Pending Escort").length;
    const arrived = referred.filter((c) => c.arrivedAt).length;
    const closed = referred.filter((c) => c.referralClosedAt).length;
    summary.innerHTML = [
      ["Total Referred", referred.length],
      ["Pending Escort", pendingEscort],
      ["Arrived", arrived],
      ["Closed Referrals", closed]
    ]
      .map(([label, num]) => `<div class="kpi"><p>${label}</p><p class="num">${num}</p></div>`)
      .join("");
  }

  const tbody = document.getElementById("referralTrackingTable");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = referred
    .map((c) => {
      const timeline = c.referralTimeline || [];
      const timelineHtml = timeline.length > 0
        ? timeline
            .slice()
            .sort((a, b) => a.ts.localeCompare(b.ts))
            .map((t) => `<div class="timeline-item"><strong>${t.status}</strong><span>${formatDateTime(t.ts)} | ${t.by}</span></div>`)
            .join("")
        : `<span class="empty">No timeline events.</span>`;

      return `<tr>
        <td>${c.caseId}</td>
        <td>${c.referralFacility || "-"}</td>
        <td>${c.escortStatus || "-"}</td>
        <td>${formatDateTime(c.arrivedAt)}</td>
        <td>${formatDateTime(c.referralClosedAt)}</td>
        <td><div class="timeline">${timelineHtml}</div></td>
      </tr>`;
    })
    .join("") || `<tr><td colspan="6" class="empty">No referral records available.</td></tr>`;
}

function renderReports() {
  const user = getCurrentUser();
  const visibleCases = getVisibleCases(user);

  const reportCards = document.getElementById("reportCards");
  const severePending = visibleCases.filter((c) => c.severity === "severe" && c.escalationStatus !== "Approved").length;
  const closed = visibleCases.filter((c) => c.stage === "closed").length;
  const followup = visibleCases.filter((c) => c.followups.length > 0).length;
  const services = visibleCases.reduce((sum, c) => sum + c.support.length, 0);

  reportCards.innerHTML = [
    ["Open Cases", visibleCases.filter((c) => c.stage !== "closed").length],
    ["Severe Pending", severePending],
    ["Cases with Follow-up", followup],
    ["Support Services Logged", services],
    ["Closed Cases", closed]
  ]
    .map(([label, num]) => `<div class="kpi"><p>${label}</p><p class="num">${num}</p></div>`)
    .join("");

  const severityCounts = {
    mild: visibleCases.filter((c) => c.severity === "mild").length,
    moderate: visibleCases.filter((c) => c.severity === "moderate").length,
    severe: visibleCases.filter((c) => c.severity === "severe").length
  };

  const max = Math.max(1, severityCounts.mild, severityCounts.moderate, severityCounts.severe);
  document.getElementById("severityBars").innerHTML = ["mild", "moderate", "severe"]
    .map((level) => {
      const value = severityCounts[level];
      const width = Math.round((value / max) * 100);
      return `<div class="bar-row">
        <strong>${title(level)}</strong>
        <div class="bar ${level}"><span style="width:${width}%"></span></div>
        <span>${value}</span>
      </div>`;
    })
    .join("");

  const canManage = canManageUsers(user);
  const canApprove = canApproveStaffReports(user);
  const reportTable = document.getElementById("staffReportTable");
  if (reportTable) {
    reportTable.innerHTML = state.staffReports
      .slice()
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .map((r) => {
        const action = canApprove && r.status === "Pending"
          ? `<button class="btn ghost" data-action="approve-report" data-report="${r.id}">Approve</button>`
          : "-";
        return `<tr>
          <td>${r.id}</td>
          <td>${r.title}</td>
          <td>${r.submittedBy}</td>
          <td>${r.status}</td>
          <td>${formatDateTime(r.submittedAt)}</td>
          <td>${r.approvedBy || "-"}</td>
          <td>${action}</td>
        </tr>`;
      })
      .join("") || `<tr><td colspan="7" class="empty">No staff reports submitted.</td></tr>`;

    reportTable.querySelectorAll("[data-action='approve-report']").forEach((button) => {
      button.addEventListener("click", () => {
        const report = state.staffReports.find((item) => item.id === button.dataset.report);
        if (!report || !canApproveStaffReports(getCurrentUser())) {
          return;
        }
        report.status = "Approved";
        report.approvedBy = getCurrentUser().name;
        report.approvedAt = nowISO();
        addActivity("REPORT", `Staff report approved: ${report.id}`, getCurrentUser().name);
        saveState();
        renderApp();
      });
    });
  }

  const assignmentTable = document.getElementById("assignmentTable");
  if (assignmentTable) {
    assignmentTable.innerHTML = state.assignmentSubmissions
      .slice()
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .map((a) => {
        const approveAction = canApprove
          && a.status === "Pending"
          ? `<button class="btn ghost" data-action="approve-assignment" data-assignment="${a.id}">Approve</button>`
          : "-";
        return `<tr>
          <td>${a.id}</td>
          <td>${a.title}${a.caseId ? ` (${a.caseId})` : ""}</td>
          <td>${a.submittedBy}</td>
          <td>${a.status}</td>
          <td>${formatDateTime(a.submittedAt)}</td>
          <td>${a.approvedBy || "-"}</td>
          <td>${a.fileData ? `<a href="${a.fileData}" download="${a.fileName || "assignment.pdf"}">Download PDF</a>` : "-"}</td>
          <td>${approveAction}</td>
        </tr>`;
      })
      .join("") || `<tr><td colspan="8" class="empty">No assignments submitted.</td></tr>`;

    assignmentTable.querySelectorAll("[data-action='approve-assignment']").forEach((button) => {
      button.addEventListener("click", () => {
        const assignment = state.assignmentSubmissions.find((item) => item.id === button.dataset.assignment);
        if (!assignment || !canApproveStaffReports(getCurrentUser())) {
          return;
        }
        assignment.status = "Approved";
        assignment.approvedBy = getCurrentUser().name;
        assignment.approvedAt = nowISO();
        addActivity("ASSIGNMENT", `Assignment approved: ${assignment.id}`, getCurrentUser().name);
        saveState();
        renderApp();
      });
    });
  }

  const adminSection = document.getElementById("userAdminSection");
  if (adminSection) {
    adminSection.hidden = !canManage;
  }

  const resetUserSelect = document.getElementById("passwordResetUser");
  if (resetUserSelect && canManage) {
    const adminUser = getCurrentUser();
    resetUserSelect.innerHTML = `<option value="">Select user</option>` + state.users
      .filter((u) => u.id !== adminUser.id)
      .map((u) => `<option value="${u.id}">${u.name} (${u.username})</option>`)
      .join("");
  }

  const activityTable = document.getElementById("activityTable");
  const activityNote = document.getElementById("activityRestrictedNote");
  if (!canManage) {
    if (activityTable) {
      activityTable.innerHTML = `<tr><td colspan="4" class="empty">Restricted.</td></tr>`;
    }
    if (activityNote) {
      activityNote.hidden = false;
    }
    return;
  }

  if (activityNote) {
    activityNote.hidden = true;
  }

  if (activityTable) {
    activityTable.innerHTML = state.activity
      .slice()
      .sort((a, b) => b.ts.localeCompare(a.ts))
      .slice(0, 25)
      .map((entry) => `<tr><td>${formatDateTime(entry.ts)}</td><td>${entry.caseId}</td><td>${entry.action}</td><td>${entry.user}</td></tr>`)
      .join("") || `<tr><td colspan="4" class="empty">No activity yet.</td></tr>`;
  }
}

function handleLogin(event) {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const username = String(formData.get("username") || "").trim();
  const password = String(formData.get("password") || "").trim();
  const captchaValue = String(formData.get("captchaAnswer") || "").trim();

  if (failedLoginAttempts > 0) {
    if (!captchaExpected || captchaValue === "" || Number(captchaValue) !== captchaExpected) {
      loginError.textContent = "Captcha failed. Please solve the security check.";
      loginError.hidden = false;
      createCaptcha();
      return;
    }
  }

  const user = state.users.find((item) => item.username === username && item.password === password);

  if (!user) {
    failedLoginAttempts += 1;
    ensureCaptchaEnabled();
    loginError.hidden = false;
    loginError.textContent = "Invalid username or password.";
    return;
  }

  failedLoginAttempts = 0;
  captchaExpected = null;
  if (captchaWrap) captchaWrap.hidden = true;
  if (captchaAnswer) captchaAnswer.value = "";
  loginError.hidden = true;
  state.sessionUserId = user.id;
  saveState();
  loginForm.reset();
  renderApp();
}

function handleLogout() {
  state.sessionUserId = null;
  saveState();
  renderApp();
}

function handleCreateCase(event) {
  event.preventDefault();
  const user = getCurrentUser();

  if (!hasAccess("intake")) {
    return;
  }

  const formData = new FormData(intakeForm);
  const sequence = String(state.sequence).padStart(4, "0");
  const caseId = `NEP-${new Date().getFullYear()}-${sequence}`;
  const registrationDateTime = String(formData.get("registrationDateTime") || "").trim();
  const registeredAt = registrationDateTime ? new Date(registrationDateTime).toISOString() : nowISO();
  const selectedCounty = normalizeCounty(String(formData.get("county") || "").trim());
  const allowedCounties = getAllowedIntakeCounties(user);
  if (!allowedCounties.includes(selectedCounty)) {
    alert("You can only register clients within your assigned county/region.");
    return;
  }

  const newCase = {
    caseId,
    clientName: "",
    age: Number(formData.get("age") || 0),
    county: selectedCounty,
    cluster: String(formData.get("cluster") || "").trim(),
    source: String(formData.get("source") || "").trim(),
    caregiver: String(formData.get("caregiver") || "").trim(),
    notes: String(formData.get("notes") || "").trim(),
    stage: "onboarding",
    score: null,
    severity: "none",
    recommendation: "",
    escalationStatus: "Not Required",
    referralFacility: "",
    escortStatus: "Not Applicable",
    referralTimeline: [],
    arrivedAt: "",
    referralClosedAt: "",
    reviewer: "",
    followups: [],
    support: [],
    registeredAt,
    createdAt: registeredAt,
    updatedAt: nowISO()
  };

  state.sequence += 1;
  state.cases.push(newCase);
  addActivity(caseId, "Case created and entered onboarding", user.name);

  intakeForm.reset();
  saveState();
  renderApp();
}

function handleAssessCase(event) {
  event.preventDefault();
  const user = getCurrentUser();
  const formData = new FormData(assessmentForm);
  const caseId = String(formData.get("caseId") || "");
  const score = Number(formData.get("score") || 0);
  const notes = String(formData.get("notes") || "").trim();

  const c = findCase(caseId);
  if (!c || score < 1 || score > 9) {
    return;
  }

  const severity = score <= 3 ? "mild" : score <= 6 ? "moderate" : "severe";
  const recommendation = severity === "mild"
    ? "Community Support"
    : severity === "moderate"
      ? "Structured Intervention"
      : "Escalation Triggered - Direct External Referral";

  c.score = score;
  c.severity = severity;
  c.recommendation = recommendation;
  c.notes = `${c.notes}\nAssessment: ${notes}`.trim();
  c.stage = severity === "severe" ? "escalation" : "intervention";
  c.escalationStatus = severity === "severe" ? "External Referral" : "Not Required";
  if (severity === "severe") {
    c.reviewer = assignReferralOfficer(c.caseId);
    c.referralFacility = defaultFacilityForCounty(c.county);
    c.escortStatus = "Pending Escort";
    c.arrivedAt = "";
    c.referralClosedAt = "";
    pushReferralTimeline(c, "External Referral", "System");
  } else {
    c.referralFacility = "";
    c.escortStatus = "Not Applicable";
    c.arrivedAt = "";
    c.referralClosedAt = "";
  }
  c.updatedAt = nowISO();

  addActivity(c.caseId, `Assessment recorded (${severity})`, user.name);
  if (severity === "severe") {
    addActivity(c.caseId, "Auto-escalated to direct external referral", "System");
  }

  assessmentForm.reset();
  saveState();
  renderApp();
}

function handleFollowup(event) {
  event.preventDefault();
  const user = getCurrentUser();
  const formData = new FormData(followupForm);
  const caseId = String(formData.get("caseId") || "");
  const outcome = String(formData.get("outcome") || "");
  const notes = String(formData.get("notes") || "").trim();

  const c = findCase(caseId);
  if (!c) {
    return;
  }

  c.followups.push({ outcome, notes, by: user.name, ts: nowISO() });
  c.stage = outcome === "Closed" ? "closed" : "followup";
  if (outcome === "Closed" && c.escalationStatus === "External Referral" && !c.referralClosedAt) {
    c.referralClosedAt = nowISO();
    pushReferralTimeline(c, "Referral Completed", user.name);
  }
  c.updatedAt = nowISO();

  addActivity(c.caseId, `Follow-up recorded: ${outcome}`, user.name);

  followupForm.reset();
  saveState();
  renderApp();
}

function handleSupport(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!canAccessSupport(user)) {
    return;
  }
  const formData = new FormData(supportForm);
  const caseId = String(formData.get("caseId") || "");
  const service = String(formData.get("service") || "");
  const serviceDate = String(formData.get("serviceDate") || "");
  const notes = String(formData.get("notes") || "").trim();

  const c = findCase(caseId);
  if (!c) {
    return;
  }

  c.support.push({ service, serviceDate, notes, by: user.name, ts: nowISO() });
  c.updatedAt = nowISO();

  addActivity(c.caseId, `Support service added: ${service}`, user.name);

  supportForm.reset();
  saveState();
  renderApp();
}

function handleSubmitStaffReport(event) {
  event.preventDefault();
  const user = getCurrentUser();
  const formData = new FormData(staffReportForm);
  const titleValue = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const details = String(formData.get("details") || "").trim();
  if (!titleValue || !category || !details) {
    return;
  }

  const report = {
    id: `RPT-${String(Date.now()).slice(-6)}`,
    title: `${titleValue} [${category}]`,
    details,
    submittedBy: user.name,
    submittedByUsername: user.username,
    submittedAt: nowISO(),
    status: "Pending",
    approvedBy: "",
    approvedAt: ""
  };

  state.staffReports.push(report);
  addActivity("REPORT", `Staff report submitted: ${report.id}`, user.name);
  staffReportForm.reset();
  saveState();
  renderApp();
}

function handlePasswordReset(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!canManageUsers(user)) {
    return;
  }

  const formData = new FormData(passwordResetForm);
  const userId = String(formData.get("userId") || "");
  const newPassword = String(formData.get("newPassword") || "").trim();
  if (!userId || newPassword.length < 6) {
    return;
  }

  const target = state.users.find((u) => u.id === userId);
  if (!target) {
    return;
  }

  target.password = newPassword;
  target.mustChangePassword = true;
  addActivity("USER", `Password reset for ${target.username}`, user.name);
  passwordResetForm.reset();
  saveState();
  renderApp();
}

function handleFirstPasswordChange(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!user) {
    return;
  }

  const formData = new FormData(firstPasswordForm);
  const currentPassword = String(formData.get("currentPassword") || "");
  const newPassword = String(formData.get("newPassword") || "").trim();
  const confirmPassword = String(formData.get("confirmPassword") || "").trim();

  if (currentPassword !== user.password) {
    alert("Current password is incorrect.");
    return;
  }
  if (newPassword.length < 6) {
    alert("New password must be at least 6 characters.");
    return;
  }
  if (newPassword !== confirmPassword) {
    alert("New password and confirmation do not match.");
    return;
  }
  if (newPassword === currentPassword) {
    alert("New password must be different from current password.");
    return;
  }

  user.password = newPassword;
  user.mustChangePassword = false;
  addActivity("USER", `First-login password changed for ${user.username}`, user.name);
  firstPasswordForm.reset();
  saveState();
  renderApp();
}

async function handleAssignmentUpload(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!hasAccess("reports")) {
    return;
  }

  const formData = new FormData(assignmentForm);
  const titleValue = String(formData.get("title") || "").trim();
  const caseId = String(formData.get("caseId") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const pdfFile = formData.get("pdfFile");
  if (!titleValue || !(pdfFile instanceof File) || pdfFile.size === 0 || pdfFile.type !== "application/pdf") {
    return;
  }

  const fileData = await readFileAsDataUrl(pdfFile);
  const record = {
    id: `ASN-${String(Date.now()).slice(-6)}`,
    title: titleValue,
    caseId,
    notes,
    fileName: pdfFile.name,
    fileData,
    submittedBy: user.name,
    submittedByUsername: user.username,
    submittedAt: nowISO(),
    status: "Pending",
    approvedBy: "",
    approvedAt: ""
  };

  state.assignmentSubmissions.push(record);
  addActivity("ASSIGNMENT", `Assignment uploaded: ${record.id}`, user.name);
  assignmentForm.reset();
  saveState();
  renderApp();
}

function handleTrainingSession(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!isTrainer(user)) {
    return;
  }

  const formData = new FormData(trainingForm);
  const session = {
    id: `TR-${String(Date.now()).slice(-6)}`,
    title: String(formData.get("title") || "").trim(),
    status: String(formData.get("status") || "").trim(),
    date: String(formData.get("date") || ""),
    location: String(formData.get("location") || "").trim(),
    audience: String(formData.get("audience") || "").trim(),
    trainer: "Prof Susannah Leppanen",
    notes: String(formData.get("notes") || "").trim(),
    updatedAt: nowISO()
  };

  if (!session.title || !session.status || !session.date) {
    return;
  }

  state.trainings.push(session);
  addActivity("TRAINING", `Training session added: ${session.title}`, user.name);
  trainingForm.reset();
  saveState();
  renderApp();
}

async function handleTrainingMaterial(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!canPublishTrainingUpdates(user)) {
    return;
  }

  const formData = new FormData(materialForm);
  const titleValue = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const pdfFile = formData.get("pdfFile");

  if (!titleValue || !(pdfFile instanceof File) || pdfFile.size === 0 || pdfFile.type !== "application/pdf") {
    return;
  }

  const fileData = await readFileAsDataUrl(pdfFile);
  const uploadedAt = nowISO();
  const expiresAt = addDaysISO(uploadedAt, 5);

  state.trainingMaterials.push({
    id: `MAT-${String(Date.now()).slice(-6)}`,
    title: titleValue,
    fileName: pdfFile.name,
    fileData,
    description,
    by: user.name,
    ts: uploadedAt,
    expiresAt
  });

  addActivity("TRAINING", `Learning material published: ${titleValue}`, user.name);
  materialForm.reset();
  saveState();
  renderApp();
}

function handleTrainingUpdate(event) {
  event.preventDefault();
  const user = getCurrentUser();
  if (!canPublishTrainingUpdates(user)) {
    return;
  }

  const formData = new FormData(trainingUpdateForm);
  const message = String(formData.get("message") || "").trim();
  if (!message) {
    return;
  }

  state.trainingUpdates.push({
    id: `UPD-${String(Date.now()).slice(-6)}`,
    message,
    by: user.name,
    ts: nowISO()
  });

  addActivity("TRAINING", "Training update posted", user.name);
  trainingUpdateForm.reset();
  saveState();
  renderApp();
}

function findCase(caseId) {
  return state.cases.find((c) => c.caseId === caseId);
}

function getVisibleCases(user) {
  if (user.role === "Core Team" || user.role === "Super Admin") {
    return state.cases;
  }

  if (user.role === "ICT Officer" || user.role === "HR Supervisor") {
    return state.cases;
  }

  if (user.role === "Referral Officer") {
    return state.cases.filter(
      (c) => c.reviewer === user.name || c.escalationStatus === "External Referral" || c.stage === "escalation"
    );
  }

  if (user.role === "Cluster Supervisor") {
    const assigned = Array.isArray(user.assignedCounties) ? user.assignedCounties : [];
    const countyScoped = assigned.length > 0
      ? state.cases.filter((c) => assigned.includes(c.county))
      : state.cases.filter((c) => c.cluster === user.cluster);

    if (user.canViewAllReferrals) {
      const referrals = state.cases.filter((c) => c.escalationStatus === "External Referral");
      const byId = new Map();
      [...countyScoped, ...referrals].forEach((c) => byId.set(c.caseId, c));
      return Array.from(byId.values());
    }

    return countyScoped;
  }

  return state.cases.filter((c) => c.county === user.county || c.cluster === user.cluster);
}

function addActivity(caseId, action, actor) {
  const current = getCurrentUser();
  state.activity.push({
    ts: nowISO(),
    caseId,
    action,
    user: actor || (current ? current.name : "System")
  });
}

function canAccessReferralTracking(user) {
  if (!user) {
    return false;
  }

  if (user.role === "Core Team" || user.role === "Super Admin") {
    return true;
  }

  return ["yvonne.shira", "caleb.barasa", "musa.lepose"].includes(user.username);
}

function canAccessSupport(user) {
  if (!user) {
    return false;
  }
  if (user.role === "Core Team") {
    return true;
  }
  return user.username === "scovia.ngecho";
}

function canManageUsers(user) {
  if (!user) {
    return false;
  }
  return ["maxwel.papai", "steve.wafula"].includes(user.username);
}

function canApproveStaffReports(user) {
  if (!user) {
    return false;
  }
  return ["maxwel.papai", "susannah.leppanen"].includes(user.username);
}

function getAllowedIntakeCounties(user) {
  if (!user) {
    return [];
  }

  if (user.role === "Cluster Supervisor") {
    if (Array.isArray(user.assignedCounties) && user.assignedCounties.length > 0) {
      return user.assignedCounties.map((county) => normalizeCounty(county));
    }
    return [normalizeCounty(user.county)];
  }

  return OPERATING_COUNTIES.slice();
}

function renderIntakeCountyOptions(user) {
  const select = intakeForm ? intakeForm.querySelector("select[name='county']") : null;
  if (!select) {
    return;
  }

  const counties = getAllowedIntakeCounties(user);
  const current = normalizeCounty(select.value || "");
  const validCurrent = counties.includes(current) ? current : "";

  select.innerHTML = `<option value="">Select county</option>${counties
    .map((county) => `<option value="${county}">${county}</option>`)
    .join("")}`;
  select.value = validCurrent;
}

function pushReferralTimeline(caseRecord, status, by) {
  if (!caseRecord.referralTimeline) {
    caseRecord.referralTimeline = [];
  }

  const last = caseRecord.referralTimeline[caseRecord.referralTimeline.length - 1];
  if (last && last.status === status) {
    return;
  }

  caseRecord.referralTimeline.push({
    ts: nowISO(),
    status,
    by: by || "System"
  });
}

function assignReferralOfficer(caseId) {
  const referralUsers = state.users.filter((u) => u.role === "Referral Officer");
  if (referralUsers.length === 0) {
    return "Referral Queue";
  }

  let hash = 0;
  for (let i = 0; i < caseId.length; i += 1) {
    hash = (hash + caseId.charCodeAt(i)) % referralUsers.length;
  }

  return referralUsers[hash].name;
}

function nextEscortStatus(current) {
  const sequence = ["Pending Escort", "Escorted", "Arrived at Facility", "Referral Completed"];
  const idx = sequence.indexOf(current || "Pending Escort");
  return sequence[idx >= 0 && idx < sequence.length - 1 ? idx + 1 : sequence[0]];
}

function defaultFacilityForCounty(county) {
  const normalized = normalizeCounty(county);
  return `${normalized.replace(" County", "")} County Referral Hospital`;
}

function removeExpiredMaterials(materials) {
  const now = Date.now();
  return materials.filter((m) => {
    if (!m.expiresAt) {
      return false;
    }
    return new Date(m.expiresAt).getTime() > now;
  });
}

function addDaysISO(isoString, days) {
  const dt = new Date(isoString);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString();
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function normalizeCounty(county) {
  if (!county) {
    return county;
  }

  const map = {
    "busia": "Busia County",
    "bungoma": "Bungoma County",
    "transnzoia": "Transnzoia County",
    "kakamega": "Kakamega County",
    "nandi": "Nandi County",
    "kisii": "Kisii County",
    "migori": "Migori County",
    "kericho": "Kericho County",
    "bomet": "Bomet County",
    "nakuru": "Nakuru County",
    "muranga": "Muranga County",
    "kiambu": "Kiambu County",
    "nairobi": "Nairobi County",
    "kajiado": "Kajiado County",
    "machakos": "Machakos County",
    "kitui": "Kitui County",
    "makueni": "Makueni County",
    "taita taveta": "Taita Taveta County",
    "kwale": "Kwale County",
    "kilifi": "Kilifi County"
  };

  const trimmed = county.trim();
  const key = trimmed.replace(/county/gi, "").trim().toLowerCase();
  return map[key] || trimmed;
}

function isTrainer(user) {
  return !!user && user.username === "susannah.leppanen";
}

function canPublishTrainingUpdates(user) {
  return !!user && user.username === "maxwel.papai";
}

function severityBadge(severity) {
  return `<span class="status ${severity}">${title(severity)}</span>`;
}

function title(value) {
  if (!value) {
    return "-";
  }
  return value
    .replace(/_/g, " ")
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function nowISO() {
  return new Date().toISOString();
}

function formatDateTime(iso) {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return "-";
  }
  return dt.toLocaleString();
}

function setDefaultIntakeDateTime() {
  const input = intakeForm ? intakeForm.querySelector("input[name='registrationDateTime']") : null;
  if (!input || input.value) {
    return;
  }

  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  input.value = local;
}

function handleShowPassword() {
  if (!passwordInput || !showPassword) {
    return;
  }
  passwordInput.type = showPassword.checked ? "text" : "password";
}

function ensureCaptchaEnabled() {
  if (!captchaWrap) {
    return;
  }
  captchaWrap.hidden = false;
  createCaptcha();
}

function createCaptcha() {
  if (!captchaQuestion || !captchaAnswer) {
    return;
  }
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  captchaExpected = a + b;
  captchaQuestion.textContent = `${a} + ${b} = ?`;
  captchaAnswer.value = "";
}
