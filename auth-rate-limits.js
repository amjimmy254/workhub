"use strict";
const rateLimit = require("express-rate-limit");
const DEFAULTS = Object.freeze({
  register: { windowMs: 60 * 60 * 1000, limit: 5, message: "Too many registration attempts. Please wait before trying again." },
  partnerRegister: { windowMs: 60 * 60 * 1000, limit: 5, message: "Too many partner onboarding attempts. Please wait before trying again." },
  login: { windowMs: 15 * 60 * 1000, limit: 12, message: "Too many sign-in attempts. Please wait before trying again." },
  verifyEmail: { windowMs: 15 * 60 * 1000, limit: 10, message: "Too many verification attempts. Please wait before requesting another code." },
  forgotPassword: { windowMs: 60 * 60 * 1000, limit: 5, message: "Too many password-reset requests. Please wait before trying again." },
  resetPassword: { windowMs: 60 * 60 * 1000, limit: 5, message: "Too many password-reset attempts. Please request a new link later." },
  resendVerification: { windowMs: 15 * 60 * 1000, limit: 5, message: "Too many verification-code requests. Please wait before trying again." }
});
function createAuthRateLimiters(overrides = {}) {
  const result = {};
  for (const [name, defaults] of Object.entries(DEFAULTS)) {
    const config = { ...defaults, ...(overrides[name] || {}) };
    result[name] = rateLimit({
      windowMs: config.windowMs, limit: config.limit,
      standardHeaders: true, legacyHeaders: false,
      message: { error: config.message },
      handler(req, res, next, options) {
        res.set("Cache-Control", "no-store");
        res.status(options.statusCode).json({ error: config.message });
      }
    });
  }
  return result;
}
module.exports = { createAuthRateLimiters };
