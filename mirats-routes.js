const MIRATS_STATUS_CODES = Object.freeze({
  complete: 10,
  terminate: 20,
  qualityTerminate: 30,
  quotaFull: 40
});

function miratsConfigStatus(env = process.env) {
  const enabled = env.WORKHUB_MIRATS_ENABLED === "true";
  const approved = env.WORKHUB_MIRATS_APPROVED === "true";
  const redirectBase = String(env.MIRATS_REDIRECT_BASE_URL || "").trim();
  const redirectSecret = String(env.MIRATS_REDIRECT_SECRET || "").trim();
  const surveyLaunchUrl = String(env.MIRATS_SURVEY_LAUNCH_URL || "").trim();

  let redirectBaseValid = false;
  try {
    const parsed = new URL(redirectBase);
    redirectBaseValid = parsed.protocol === "https:" &&
      parsed.hostname === "app.miratsquanto.com";
  } catch {}

  let launchUrlValid = false;
  try {
    launchUrlValid = new URL(surveyLaunchUrl).protocol === "https:";
  } catch {}

  const missing = [];
  if (!approved) missing.push("WORKHUB_MIRATS_APPROVED");
  if (!redirectBaseValid) missing.push("MIRATS_REDIRECT_BASE_URL");
  if (!redirectSecret) missing.push("MIRATS_REDIRECT_SECRET");
  if (!launchUrlValid) missing.push("MIRATS_SURVEY_LAUNCH_URL");

  const ready = enabled && missing.length === 0;
  return {
    provider: "Mirats DIY",
    status: ready ? "configured" : (approved ? "configuration_required" : "pending_approval"),
    approved,
    enabled,
    ready,
    canLaunch: false,
    missing,
    statusCodes: MIRATS_STATUS_CODES,
    message: ready
      ? "Configuration is present. Survey launch remains disabled until the Mirats respondent-ID and revenue-verification flow has been tested."
      : "Mirats DIY is onboarded, but survey launches and rewards remain disabled until approval, secure credentials and the launch/verification details are configured."
  };
}

function registerMirats(app, { auth, admin, json }) {
  app.get("/api/my/mirats-status", auth, (req, res) => {
    const status = miratsConfigStatus();
    return json(res, {
      provider: status.provider,
      status: status.status,
      message: status.message,
      available: false
    });
  });

  app.get("/api/admin/mirats-status", auth, admin, (req, res) => {
    const status = miratsConfigStatus();
    return json(res, {
      ...status,
      secretsConfigured: {
        redirectBase: Boolean(String(process.env.MIRATS_REDIRECT_BASE_URL || "").trim()),
        redirectSecret: Boolean(String(process.env.MIRATS_REDIRECT_SECRET || "").trim()),
        surveyLaunchUrl: Boolean(String(process.env.MIRATS_SURVEY_LAUNCH_URL || "").trim())
      },
      secrets: undefined
    });
  });
}

module.exports = { MIRATS_STATUS_CODES, miratsConfigStatus, registerMirats };
