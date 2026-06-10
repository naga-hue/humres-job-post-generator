import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = resolve("public");
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const OPENAI_TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe";
const OPENAI_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OPENAI_IMAGE_QUALITY = process.env.OPENAI_IMAGE_QUALITY || "low";
const LINKEDIN_VERSION = process.env.LINKEDIN_VERSION || "202605";

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
]);

const cleanJobSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    postType: { type: "string" },
    jobSector: { type: "string" },
    jobTitle: { type: "string" },
    location: { type: "string" },
    salaryRange: { type: "string" },
    shortDescription: { type: "string" },
    roleBullets: {
      type: "array",
      items: { type: "string" },
    },
    fullDescription: { type: "string" },
    whyConsider: { type: "string" },
    recruiterName: { type: "string" },
    recruiterEmail: { type: "string" },
    recruiterPhone: { type: "string" },
    imageSearchQuery: { type: "string" },
    linkedinCaption: { type: "string" },
    captionOptions: {
      type: "array",
      items: { type: "string" },
    },
    seoKeywords: {
      type: "array",
      items: { type: "string" },
    },
    missingFields: {
      type: "array",
      items: {
        type: "string",
        enum: [
          "jobTitle",
          "jobSector",
          "location",
          "salaryRange",
          "shortDescription",
          "recruiterName",
          "recruiterEmail",
        ],
      },
    },
  },
  required: [
    "postType",
    "jobSector",
    "jobTitle",
    "location",
    "salaryRange",
    "shortDescription",
    "roleBullets",
    "fullDescription",
    "whyConsider",
    "recruiterName",
    "recruiterEmail",
    "recruiterPhone",
    "imageSearchQuery",
    "linkedinCaption",
    "captionOptions",
    "seoKeywords",
    "missingFields",
  ],
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function extractResponseText(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;

  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === "string") return content.text;
    }
  }

  return "";
}

function sectorFromInput(input) {
  const haystack =
    `${input.jobSector || ""} ${input.rawBrief || ""} ${input.shortDescription || ""} ${input.fullDescription || ""} ${input.jobTitle || ""}`.toLowerCase();

  if (haystack.includes("floor")) {
    return "flooring";
  }
  if (haystack.includes("tile")) {
    return "tiling";
  }
  if (haystack.includes("roof")) {
    return "roofing";
  }
  if (haystack.includes("facade") || haystack.includes("cladding")) {
    return "facade and cladding";
  }
  if (haystack.includes("joinery") || haystack.includes("carpentry")) {
    return "joinery";
  }
  if (haystack.includes("fire")) {
    return "fire protection";
  }
  if (haystack.includes("m&e") || haystack.includes("mechanical") || haystack.includes("electrical")) {
    return "mechanical electrical";
  }
  if (haystack.includes("drywall") || haystack.includes("dry lining") || haystack.includes("drylining")) {
    return "drylining";
  }
  if (haystack.includes("fit out") || haystack.includes("fitout") || haystack.includes("interior")) {
    return "interior fit out";
  }
  if (haystack.includes("groundwork") || haystack.includes("civil")) {
    return "groundworks civil engineering";
  }

  return input.jobSector || "construction specialist";
}

function defaultImageQuery(input) {
  const sector = sectorFromInput(input).toLowerCase();

  if (sector.includes("floor")) return "flooring contractor project";
  if (sector.includes("til")) return "tiling contractor project";
  if (sector.includes("roof")) return "roofing contractor project";
  if (sector.includes("facade") || sector.includes("cladding")) return "facade contractor project";
  if (sector.includes("joinery") || sector.includes("carpentry")) return "joinery contractor project";
  if (sector.includes("fire")) return "fire protection contractor project";
  if (sector.includes("mechanical") || sector.includes("electrical")) return "building services contractor project";
  if (sector.includes("dry")) return "drylining contractor project";
  if (sector.includes("fit")) return "interior fit out contractor project";
  if (sector.includes("ground") || sector.includes("civil")) return "civil engineering contractor project";

  return `${sector} contractor project`.trim();
}

function cleanBullet(line) {
  return String(line || "")
    .replace(/^[-*•\d.)\s]+/, "")
    .trim();
}

function hashtagToken(value) {
  const words = String(value || "")
    .replace(/&/g, " and ")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (!words.length) return "";
  return words.map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`).join("");
}

function buildSeoKeywords(input, data) {
  const sector = data.jobSector || sectorFromInput(input);
  const brand = brandNameFromInput(input);
  return [
    data.jobTitle,
    sector,
    data.location ? `${data.location} recruitment` : "",
    data.location ? `${data.location} jobs` : "",
    `${sector} contractor`,
    `${sector} project`,
    `${brand} recruitment`,
    "LinkedIn recruitment post",
    "technical recruitment",
  ]
    .map((keyword) => String(keyword || "").trim())
    .filter(Boolean)
    .slice(0, 8);
}

function buildHashtags(input, data) {
  const sector = data.jobSector || sectorFromInput(input);
  const brand = shortBrandName(input);
  const title = data.jobTitle || "";
  const location = data.location || "";
  const tags = [
    "Recruitment",
    "TalentAcquisition",
    "LinkedInJobs",
    sector ? hashtagToken(`${sector} contractor`) : "",
    sector ? hashtagToken(`${sector} jobs`) : "",
    title ? hashtagToken(title) : "",
    location ? hashtagToken(`${location} jobs`) : "",
    brand ? hashtagToken(`${brand} recruitment`) : "",
    "CommercialConstruction",
  ];

  const seen = new Set();
  return tags
    .map((tag) => String(tag || "").replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean)
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8)
    .map((tag) => `#${tag}`);
}

function rawBrief(input) {
  return String(input.rawBrief || input.fullDescription || input.shortDescription || "").trim();
}

function firstSentence(value) {
  const meaningfulLine = String(value || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .find((line) => !/^(role|job title|position|location|salary|package|rate|recruiter|contact|email|phone)\s*[:\-]/i.test(line));

  const sentence = String(meaningfulLine || value || "")
    .split(/[.!?]\s+/)
    .map((line) => line.trim())
    .filter(Boolean)[0];
  return sentence || "";
}

function extractField(input, field, patterns = []) {
  if (input[field]) return String(input[field]).trim();
  const raw = rawBrief(input);

  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match?.[1]) return match[1].trim().replace(/[.,;:]$/, "");
  }

  return "";
}

function fallbackExtract(input) {
  const raw = rawBrief(input);
  const title = extractField(input, "jobTitle", [
    /(?:job title|role|position)\s*[:\-]\s*([^\n\r]+)/i,
    /(?:hiring|recruiting|looking for)\s+(?:a|an)?\s*([A-Z][^\n\r.,;]+)/i,
  ]);
  const location = extractField(input, "location", [
    /(?:location|based in|area)\s*[:\-]\s*([^\n\r]+)/i,
    /\b(?:in|near)\s+([A-Z][A-Za-z\s-]{2,40})(?:\.|,|\n|$)/,
  ]);
  const labelledSalary = extractField(input, "salaryRange", [/(?:salary|package|rate)\s*[:\-]\s*([^\n\r]+)/i]);
  const salaryRange =
    formatSalaryRange(labelledSalary || input.salaryRange) ||
    formatSalaryRange(raw.match(/((?:GBP|£)\s?\d[\d,]*(?:\s?[kK])?(?:\s?[-–]\s?(?:GBP|£)?\s?\d[\d,]*(?:\s?[kK])?)?)/i)?.[1] || "");
  const recruiterName = extractField(input, "recruiterName", [/(?:recruiter|contact)\s*[:\-]\s*([A-Za-z][^\n\r.]+)/i]);
  const recruiterEmail = input.recruiterEmail || raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";

  return {
    jobTitle: title,
    location,
    salaryRange,
    recruiterName,
    recruiterEmail,
    shortDescription: input.shortDescription || firstSentence(raw),
    fullDescription: input.fullDescription || raw,
  };
}

function formatSalaryRange(value) {
  return String(value || "")
    .replace(/\bGBP\s*/gi, "£")
    .replace(/\bgbp\s*/gi, "£")
    .replace(/£\s+/g, "£")
    .trim();
}

function brandNameFromInput(input) {
  return String(input.brandName || "Humres Technical Recruitment Ltd").trim();
}

function shortBrandName(input) {
  return brandNameFromInput(input)
    .replace(/\bTechnical Recruitment\b/gi, "")
    .replace(/\bRecruitment\b/gi, "")
    .replace(/\bLimited\b/gi, "Ltd")
    .replace(/\s+Ltd\b/i, "")
    .trim();
}

function fallbackBullets(input) {
  const brand = shortBrandName(input);
  const raw = rawBrief(input);
  const rawLines = String(input.roleHighlights || "")
    .split(/\n+/)
    .map(cleanBullet)
    .filter(Boolean);

  const sourceSentences = `${raw} ${input.whyConsider || ""}`
    .split(/[.!?]\s+|\n+/)
    .map(cleanBullet)
    .filter((line) => !/^(role|job title|position|location|salary|package|rate|recruiter|contact|email|phone)\s*[:\-]/i.test(line))
    .filter(Boolean);

  const detailFragments = sourceSentences.flatMap((line) => line.split(/,\s+|;\s+/).map(cleanBullet)).filter(Boolean);
  const candidates = rawLines.length ? rawLines : detailFragments.length >= 2 ? detailFragments : sourceSentences;
  const seen = new Set();
  const bullets = [];

  for (const candidate of candidates) {
    const bullet = candidate.length <= 72 ? candidate : `${candidate.slice(0, 69).trim()}...`;
    const key = bullet.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    bullets.push(bullet);
    if (bullets.length === 4) break;
  }

  while (bullets.length < 4) {
    if (bullets.length === 0) bullets.push("Relevant technical role with an established employer");
    else if (bullets.length === 1) bullets.push("Opportunity to work on specialist projects");
    else if (bullets.length === 2) bullets.push("Clear scope for progression and long-term development");
    else bullets.push(`Specialist role managed by ${brand}`);
  }

  return bullets.slice(0, 4);
}

function fieldIsMissing(value) {
  const normalized = String(value || "").trim();
  return !normalized || /^\{.+\}$/.test(normalized);
}

function missingFieldsFor(data) {
  return [
    ["jobTitle", data.jobTitle],
    ["jobSector", data.jobSector],
    ["location", data.location],
    ["salaryRange", data.salaryRange],
    ["shortDescription", data.shortDescription],
    ["recruiterName", data.recruiterName],
    ["recruiterEmail", data.recruiterEmail],
  ]
    .filter(([, value]) => fieldIsMissing(value))
    .map(([field]) => field);
}

function buildCaptionOptions(input, data) {
  const brand = shortBrandName(input);
  const roleBullets = (data.roleBullets || fallbackBullets(input)).map(cleanBullet).filter(Boolean).slice(0, 4);
  const contact = [data.recruiterName, data.recruiterEmail, data.recruiterPhone || "0203 640 8989"].filter(Boolean).join(" | ");
  const titleLine = data.jobTitle ? `${data.jobTitle}` : "New role";
  const sectorLine = data.jobSector ? `Sector: ${data.jobSector}` : "";
  const locationLine = data.location ? `Location: ${data.location}` : "";
  const salaryLine = data.salaryRange ? `Salary: ${formatSalaryRange(data.salaryRange)}` : "";
  const bullets = roleBullets.map((bullet) => `- ${bullet}`).join("\n");
  const hashtags = buildHashtags(input, data).join(" ");

  return [
    [
      `New role via ${brand}: ${titleLine}`,
      sectorLine,
      locationLine,
      salaryLine,
      data.shortDescription || "",
      bullets,
      data.whyConsider ? `Why consider it: ${data.whyConsider}` : "",
      contact ? `Contact: ${contact}` : "",
      hashtags,
    ],
    [
      `${titleLine} opportunity`,
      [data.location, formatSalaryRange(data.salaryRange)].filter(Boolean).join(" | "),
      data.shortDescription || "",
      bullets,
      contact ? `Speak with ${contact}` : "",
      hashtags,
    ],
    [
      `${brand} is recruiting: ${titleLine}`,
      data.jobSector ? `Specialism: ${data.jobSector}` : "",
      [data.location, formatSalaryRange(data.salaryRange)].filter(Boolean).join(" | "),
      bullets,
      data.whyConsider || "",
      contact ? `Contact: ${contact}` : "",
      hashtags,
    ],
  ].map((parts) => parts.filter(Boolean).join("\n\n"));
}

function fallbackClean(input) {
  const brand = shortBrandName(input);
  const extracted = fallbackExtract(input);
  const shortDescription = extracted.shortDescription || "";
  const fullDescription = extracted.fullDescription || shortDescription;
  const whyConsider = input.whyConsider || "";
  const roleBullets = fallbackBullets(input);
  const recruiterName = input.recruiterName || extracted.recruiterName || "";
  const recruiterEmail = input.recruiterEmail || extracted.recruiterEmail || "";
  const recruiterPhone = input.recruiterPhone || "0203 640 8989";
  const data = {
    postType: input.postType || "Job advert",
    jobSector: sectorFromInput(input),
    jobTitle: extracted.jobTitle || "",
    location: extracted.location || "",
    salaryRange: formatSalaryRange(extracted.salaryRange),
    shortDescription: shortDescription.trim(),
    roleBullets,
    fullDescription: fullDescription.trim(),
    whyConsider: whyConsider.trim(),
    recruiterName,
    recruiterEmail,
    recruiterPhone,
    imageSearchQuery: defaultImageQuery(input),
  };
  const captionOptions = buildCaptionOptions(input, data);

  return {
    ...data,
    linkedinCaption: captionOptions[0] || `New role via ${brand}.`,
    captionOptions,
    seoKeywords: buildSeoKeywords(input, data),
    missingFields: missingFieldsFor(data),
  };
}

function normalizeCleanedOutput(input, data) {
  const brand = shortBrandName(input);
  const jobSector = data.jobSector || sectorFromInput(input);
  const roleBullets = [...(Array.isArray(data.roleBullets) ? data.roleBullets : []), ...fallbackBullets(input)]
    .map(cleanBullet)
    .filter(Boolean)
    .slice(0, 4);

  while (roleBullets.length < 4) {
    roleBullets.push(fallbackBullets(input)[roleBullets.length] || `Specialist role managed by ${shortBrandName(input)}`);
  }

  const recruiterPhone = data.recruiterPhone || input.recruiterPhone || "0203 640 8989";
  const recruiterName = data.recruiterName || input.recruiterName || "";
  const recruiterEmail = data.recruiterEmail || input.recruiterEmail || "";
  const imageSearchQuery = defaultImageQuery({ ...input, jobSector });

  const normalized = {
    ...data,
    jobSector,
    roleBullets: roleBullets.slice(0, 4),
    recruiterName,
    recruiterEmail,
    recruiterPhone,
    salaryRange: formatSalaryRange(data.salaryRange || input.salaryRange),
    imageSearchQuery,
    linkedinCaption: data.linkedinCaption || "",
  };
  const captionOptions = [...(Array.isArray(data.captionOptions) ? data.captionOptions : []), ...buildCaptionOptions(input, normalized)]
    .map((caption) => String(caption || "").trim())
    .filter(Boolean)
    .slice(0, 3);

  while (captionOptions.length < 3) captionOptions.push(buildCaptionOptions(input, normalized)[captionOptions.length] || "");

  return {
    ...normalized,
    linkedinCaption: captionOptions[0] || normalized.linkedinCaption || `New role via ${brand}.`,
    captionOptions,
    seoKeywords: Array.isArray(data.seoKeywords) && data.seoKeywords.length ? data.seoKeywords.slice(0, 8) : buildSeoKeywords(input, normalized),
    missingFields: missingFieldsFor(normalized),
  };
}

async function cleanWithOpenAI(input) {
  if (!process.env.OPENAI_API_KEY) return { data: fallbackClean(input), usedFallback: true };

  const brandName = brandNameFromInput(input);

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: `Extract and rewrite raw recruitment advert details into concise, professional UK LinkedIn copy for ${brandName}, a recruitment agency/business unit. The user may provide one raw pasted brief or an audio transcript instead of individual fields. Preserve facts. Do not invent benefits, salary, location, recruiter contact details, or requirements. Do not imply ${brandName} is the employer. Keep the short description under 22 words so it fits on a square social graphic. Produce exactly 4 short role bullets, each under 11 words. Use the £ symbol for salary, not GBP. Preserve supplied recruiter contact fields exactly; if the recruiter phone is missing, use the mainline 0203 640 8989. Return 3 distinct LinkedIn caption options. Each caption must include 5-10 LinkedIn-style hashtags at the end, using CamelCase, no spaces, and a mix of broad, niche, and brand tags. Also return seoKeywords as plain keyword phrases for future meta tags or page SEO. Suggest a safe Pexels search query for a professional background photo based on the job sector/trade, not the job title. For flooring roles, search flooring contractor project; for tiling, tiling contractor project; for roofing, roofing contractor project; for facade/cladding, facade contractor project; for joinery, joinery contractor project. Avoid people-centered queries that imply endorsement. For missingFields, list only these IDs when not confidently known: jobTitle, jobSector, location, salaryRange, shortDescription, recruiterName, recruiterEmail. Return only schema-valid JSON.`,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: JSON.stringify(input),
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "humres_cleaned_job_ad",
          strict: true,
          schema: cleanJobSchema,
        },
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error?.message || "OpenAI request failed.";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const text = extractResponseText(payload);
  return { data: normalizeCleanedOutput(input, JSON.parse(text)), usedFallback: false };
}

async function handleClean(req, res) {
  try {
    const input = await readJson(req);
    const result = await cleanWithOpenAI(input);
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, error.status || 500, {
      error: error.message || "Unable to clean job advert.",
    });
  }
}

async function handlePhotos(req, res) {
  try {
    const input = await readJson(req);
    const query = String(input.query || "").trim();

    if (!query) {
      sendJson(res, 400, { error: "Photo search query is required." });
      return;
    }

    if (!process.env.PEXELS_API_KEY) {
      sendJson(res, 200, { photos: [], warning: "PEXELS_API_KEY is not configured." });
      return;
    }

    const url = new URL("https://api.pexels.com/v1/search");
    const perPage = Math.min(Math.max(Number(input.limit || 5), 1), 10);
    url.searchParams.set("query", query);
    url.searchParams.set("orientation", "landscape");
    url.searchParams.set("size", "large");
    url.searchParams.set("per_page", String(perPage));

    const response = await fetch(url, {
      headers: { authorization: process.env.PEXELS_API_KEY },
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      sendJson(res, response.status, {
        error: payload.error || "Pexels photo search failed.",
      });
      return;
    }

    sendJson(res, 200, {
      photos: (payload.photos || []).map((photo) => ({
        id: photo.id,
        alt: photo.alt || query,
        photographer: photo.photographer,
        photographerUrl: photo.photographer_url,
        url: photo.url,
        width: photo.width,
        height: photo.height,
        src: photo.src?.large2x || photo.src?.large || photo.src?.original,
        preview: photo.src?.medium || photo.src?.small,
      })),
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unable to search Pexels." });
  }
}

async function handleTranscribe(req, res) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      sendJson(res, 200, { text: "", warning: "OPENAI_API_KEY is not configured." });
      return;
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(", "));
      else if (value) headers.set(key, value);
    }

    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method,
      headers,
      body: req,
      duplex: "half",
    });
    const form = await request.formData();
    const audio = form.get("audio");

    if (!audio || typeof audio.arrayBuffer !== "function") {
      sendJson(res, 400, { error: "Audio file is required." });
      return;
    }

    const upstreamForm = new FormData();
    upstreamForm.set("file", audio, audio.name || "instruction.webm");
    upstreamForm.set("model", OPENAI_TRANSCRIBE_MODEL);
    upstreamForm.set("response_format", "json");
    upstreamForm.set("prompt", "Recruitment job advert instruction for a UK LinkedIn post.");

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: upstreamForm,
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      sendJson(res, response.status, {
        error: payload.error?.message || "Unable to transcribe audio.",
      });
      return;
    }

    sendJson(res, 200, { text: payload.text || "" });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unable to transcribe audio." });
  }
}

function imagePrompt(input) {
  const sector = String(input.sector || input.query || "commercial construction").trim();
  const variant = String(input.variant || "").trim();

  return [
    `Create a square 1024x1024 professional photographic background for a LinkedIn recruitment advert in the ${sector} sector.`,
    "The employer market is commercial contractors and manufacturers, not domestic/residential consumers.",
    "Show relevant commercial materials, installation environment, factory/manufacturing detail, plant, samples, tools, surfaces, or specialist construction context.",
    "Use a modern corporate recruitment look with realistic lighting, restrained contrast, and enough clean negative space for foreground advert content.",
    variant,
    "Do not include people, faces, readable text, logos, signage, watermarks, badges, fake company names, vehicles with branding, or a job advert layout.",
  ]
    .filter(Boolean)
    .join(" ");
}

async function handleGenerateBackground(req, res) {
  try {
    const input = await readJson(req);

    if (!process.env.OPENAI_API_KEY) {
      sendJson(res, 200, {
        imageDataUrl: "",
        warning: "OPENAI_API_KEY is not configured.",
      });
      return;
    }

    const count = Math.min(Math.max(Number(input.count || 1), 1), 2);
    const variants = [
      "Composition: premium close-up detail, shallow depth of field, sophisticated neutral negative space.",
      "Composition: wider commercial environment, architectural lines, clean space suitable for overlay.",
    ];
    const images = await Promise.all(
      Array.from({ length: count }, async (_, index) => {
        const prompt = imagePrompt({ ...input, variant: variants[index] });
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: OPENAI_IMAGE_MODEL,
          prompt,
          size: "1024x1024",
          quality: OPENAI_IMAGE_QUALITY,
          output_format: "jpeg",
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(payload.error?.message || "Unable to generate background.");
        error.status = response.status;
        throw error;
      }

      const b64 = payload.data?.[0]?.b64_json;
      if (!b64) {
        const error = new Error("OpenAI did not return image data.");
        error.status = 502;
        throw error;
      }

      return {
        id: `openai-${Date.now()}-${index + 1}`,
        alt: `${input.sector || input.query || "Commercial sector"} generated background ${index + 1}`,
        src: `data:image/jpeg;base64,${b64}`,
        preview: `data:image/jpeg;base64,${b64}`,
        prompt,
        source: "OpenAI",
      };
      }),
    );

    sendJson(res, 200, {
      imageDataUrl: images[0]?.src || "",
      images,
    });
  } catch (error) {
    sendJson(res, error.status || 500, { error: error.message || "Unable to generate background." });
  }
}

function parseDataUrl(dataUrl) {
  const match = String(dataUrl || "").match(/^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return {
    contentType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function linkedinHeaders(extra = {}) {
  return {
    authorization: `Bearer ${process.env.LINKEDIN_ACCESS_TOKEN}`,
    "linkedin-version": LINKEDIN_VERSION,
    "x-restli-protocol-version": "2.0.0",
    ...extra,
  };
}

async function handleLinkedInPost(req, res) {
  try {
    const input = await readJson(req);
    const image = parseDataUrl(input.imageDataUrl);
    const commentary = String(input.caption || "").trim();
    const author = process.env.LINKEDIN_ORGANIZATION_URN || process.env.LINKEDIN_AUTHOR_URN;

    if (!commentary) {
      sendJson(res, 400, { error: "LinkedIn caption is required." });
      return;
    }

    if (!image) {
      sendJson(res, 400, { error: "PNG or JPEG image data is required." });
      return;
    }

    if (!process.env.LINKEDIN_ACCESS_TOKEN || !author) {
      sendJson(res, 501, {
        error:
          "LinkedIn API is not configured. Add LINKEDIN_ACCESS_TOKEN and LINKEDIN_ORGANIZATION_URN after creating a LinkedIn app with page posting permissions.",
        linkedinUrl: "https://www.linkedin.com/feed/",
      });
      return;
    }

    const initResponse = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", {
      method: "POST",
      headers: linkedinHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({
        initializeUploadRequest: {
          owner: author,
        },
      }),
    });
    const initPayload = await initResponse.json().catch(() => ({}));

    if (!initResponse.ok) {
      sendJson(res, initResponse.status, {
        error: initPayload.message || initPayload.error || "LinkedIn image upload initialization failed.",
      });
      return;
    }

    const uploadUrl = initPayload.value?.uploadUrl;
    const imageUrn = initPayload.value?.image;

    if (!uploadUrl || !imageUrn) {
      sendJson(res, 502, { error: "LinkedIn did not return an image upload URL." });
      return;
    }

    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "content-type": image.contentType,
      },
      body: image.buffer,
    });

    if (!uploadResponse.ok) {
      sendJson(res, uploadResponse.status, { error: "LinkedIn image upload failed." });
      return;
    }

    const postResponse = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: linkedinHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({
        author,
        commentary,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        content: {
          media: {
            title: input.title || "LinkedIn job advert",
            id: imageUrn,
          },
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });
    const postPayload = await postResponse.json().catch(() => ({}));

    if (!postResponse.ok) {
      sendJson(res, postResponse.status, {
        error: postPayload.message || postPayload.error || "LinkedIn post creation failed.",
      });
      return;
    }

    sendJson(res, 200, {
      postId: postResponse.headers.get("x-restli-id") || postPayload.id || "",
      imageUrn,
      linkedinUrl: "https://www.linkedin.com/feed/",
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unable to post to LinkedIn." });
  }
}

async function handlePhotoProxy(req, res) {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host}`);
    const target = new URL(requestUrl.searchParams.get("url") || "");
    const allowedHosts = new Set(["images.pexels.com"]);

    if (target.protocol !== "https:" || !allowedHosts.has(target.hostname)) {
      res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
      res.end("Invalid image URL");
      return;
    }

    const upstream = await fetch(target);
    if (!upstream.ok) {
      res.writeHead(upstream.status, { "content-type": "text/plain; charset=utf-8" });
      res.end("Unable to fetch image");
      return;
    }

    const body = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(200, {
      "content-type": upstream.headers.get("content-type") || "image/jpeg",
      "cache-control": "public, max-age=86400",
    });
    res.end(body);
  } catch {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("Invalid image URL");
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const safePath = normalize(requested).replace(/^(\.\.[/\\])+/, "");
  const filePath = resolve(join(PUBLIC_DIR, safePath));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error("Not a file");
    const body = await readFile(filePath);
    res.writeHead(200, {
      "content-type": mimeTypes.get(extname(filePath)) || "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/clean") {
    handleClean(req, res);
    return;
  }

  if (req.method === "POST" && req.url === "/api/photos") {
    handlePhotos(req, res);
    return;
  }

  if (req.method === "POST" && req.url === "/api/transcribe") {
    handleTranscribe(req, res);
    return;
  }

  if (req.method === "POST" && req.url === "/api/generate-background") {
    handleGenerateBackground(req, res);
    return;
  }

  if (req.method === "POST" && req.url === "/api/linkedin/post") {
    handleLinkedInPost(req, res);
    return;
  }

  if (req.method === "GET" && req.url?.startsWith("/api/photo-proxy")) {
    handlePhotoProxy(req, res);
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    serveStatic(req, res);
    return;
  }

  res.writeHead(405, { allow: "GET, HEAD, POST" });
  res.end("Method not allowed");
}).listen(PORT, HOST, () => {
  console.log(`Recruitment generator running at http://${HOST}:${PORT}`);
  console.log(`OpenAI model: ${OPENAI_MODEL}`);
});
