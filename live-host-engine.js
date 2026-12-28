"use strict";

const RESPONSES = {
  greeting: [
    "Karibu kwa LIVE! Hapa tunazungumzia digital opportunities na practical skills. No necktie required. 😂",
    "Welcome in! Umeingia kwa business conversation, lakini hakuna mtu atakuuliza CV leo. 😄"
  ],
  what_is_workhub: [
    "WORKHUB ni Kenyan digital-opportunities and practical-learning platform. Unaweza explore learning resources, online-safety guidance na opportunities kutoka kwa partners. Details ziko workhub.co.ke.",
    "WORKHUB inakusaidia kugundua digital opportunities na kujenga practical skills. Offers ni sehemu moja tu—learning na useful resources pia ziko ndani. Check workhub.co.ke."
  ],
  earning: [
    "Kuna opportunities ambazo zinaweza kuwa na rewards, depending on availability, eligibility na provider approval. Hakuna guaranteed income—read the terms kabla uanze.",
    "Inawezekana kupata rewards kwa baadhi ya approved activities, lakini si kila activity inalipa na provider ndiye hu-validate. Hakikisha umeelewa requirements kwanza."
  ],
  registration: [
    "Uko curious? Visit workhub.co.ke, explore the platform, soma how it works, then register if it suits you. Pole pole ndio mwendo.",
    "Start at workhub.co.ke. Angalia learning resources na opportunities zilizopo, then choose what makes sense kwako."
  ],
  academy: [
    "WORKHUB Academy inalenga practical digital skills. Explore the available lessons and learning resources kupitia workhub.co.ke.",
    "Unataka kujifunza something useful online? Check WORKHUB Academy. Skills kwanza, opportunities zinafuata. 😎"
  ],
  gifts: [
    "Asante sana kwa support! ❤️ Tunathamini gift yako. Sasa turudi kwa digital opportunities—hakuna pressure hapa.",
    "Gift imefika, appreciation iko juu! Asante kwa ku-support LIVE yetu. 🙌"
  ],
  spam: [],
  default: [
    "Swali poa! Niulize kuhusu WORKHUB, Academy, online safety au opportunities. Nitakuelekeza kwa taarifa zilizo wazi.",
    "Niko hapa kusaidia. Uliza kuhusu WORKHUB—tutaeleza bila story za kutengeneza pesa kwa magic. 😂"
  ]
};

const INTENTS = [
  ["greeting", /\b(hi|hello|hey|habari|niaje|sasa|karibu)\b/i],
  ["what_is_workhub", /\b(what is workhub|workhub ni nini|about workhub|what do you do|mnafanya nini)\b/i],
  ["earning", /\b(earn|earning|money|pesa|kulipa|payment|withdraw|withdrawal|cash|paid|malipo)\b/i],
  ["registration", /\b(register|registration|sign up|join|kujiunga|kujisajili|website|link)\b/i],
  ["academy", /\b(academy|course|courses|learn|learning|skills|kujifunza|masomo)\b/i],
  ["gifts", /\b(gift|gifts|rose|lion|universe|tiktok gift)\b/i]
];

const unsafePatterns = [
  /\b(password|passcode|otp|one[- ]time code|mpesa pin|pin yako)\b/i,
  /\b(send|share|post)\s+(your\s+)?(phone number|email address|account details)\b/i
];

function cleanComment(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
}

function classifyComment(value) {
  const comment = cleanComment(value);
  if (!comment) return "spam";
  if (unsafePatterns.some(pattern => pattern.test(comment))) return "safety";
  if (/https?:\/\/|www\.|(.)\1{8,}/i.test(comment)) return "spam";
  const found = INTENTS.find(([, pattern]) => pattern.test(comment));
  return found ? found[0] : "default";
}

function createLiveHostEngine(options = {}) {
  const random = typeof options.random === "function" ? options.random : Math.random;
  const lastResponses = new Map();
  return {
    respond(comment, context = {}) {
      const intent = classifyComment(comment);
      if (intent === "spam" || intent === "safety") {
        return { intent, text: null, speak: false, reason: intent === "safety" ? "sensitive_information" : "filtered" };
      }
      const choices = RESPONSES[intent] || RESPONSES.default;
      const previous = lastResponses.get(intent);
      let index = Math.floor(Math.max(0, Math.min(0.999999, Number(random()) || 0)) * choices.length);
      if (choices.length > 1 && index === previous) index = (index + 1) % choices.length;
      lastResponses.set(intent, index);
      return {
        intent,
        text: choices[index],
        speak: context.speak !== false,
        language: "en-sw-sheng",
        disclosure: "AI assistant for WORKHUB"
      };
    }
  };
}

module.exports = { createLiveHostEngine, classifyComment, cleanComment };
