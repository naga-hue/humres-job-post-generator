const W = 1080;
const H = 1080;

const colors = {
  black: "#0b0d12",
  charcoal: "#171a21",
  ink: "#242424",
  paper: "#f3f0eb",
  white: "#ffffff",
  muted: "#6b665f",
  line: "#d9d3ca",
};

const brands = {
  humres: {
    id: "humres",
    displayName: "Humres",
    companyName: "Humres Technical Recruitment Ltd",
    logoSrc: "/assets/humres-logo-trimmed.png",
    accent: "#fb850f",
    secondary: "#b5002e",
    dark: "#0b0d12",
    paper: "#f7f3ec",
    defaultEmail: "recruiter@humres.co.uk",
  },
  totaco: {
    id: "totaco",
    displayName: "Totaco",
    companyName: "Totaco Ltd",
    logoSrc: "/assets/totaco-logo-trimmed.png",
    accent: "#17127f",
    secondary: "#2f4acb",
    dark: "#11124d",
    paper: "#f4f4fb",
    defaultEmail: "recruiter@totaco.co.uk",
  },
  huntek: {
    id: "huntek",
    displayName: "Huntek",
    companyName: "Huntek Ltd",
    logoSrc: "/assets/huntek-logo-trimmed.png",
    accent: "#1f3766",
    secondary: "#436fb3",
    dark: "#14213f",
    paper: "#f2f5f9",
    defaultEmail: "recruiter@huntek.co.uk",
  },
  strata: {
    id: "strata",
    displayName: "Strata",
    companyName: "Strata SS Ltd",
    logoSrc: "/assets/strata-logo-trimmed.png",
    accent: "#3869ad",
    secondary: "#e2a33a",
    dark: "#0a0b0f",
    paper: "#f6f2ea",
    defaultEmail: "recruiter@stratass.co.uk",
  },
};

Object.values(brands).forEach((brand) => {
  brand.image = new Image();
  brand.image.src = brand.logoSrc;
});

const templates = [
  { id: "executive", name: "01 Executive Panel", draw: drawExecutivePanel },
  { id: "split", name: "02 Commercial Split", draw: drawCommercialSplit },
  { id: "notice", name: "03 Premium Notice", draw: drawPremiumNotice },
  { id: "dark", name: "04 Contractor Dark", draw: drawContractorDark },
  { id: "minimal", name: "05 Minimal Brand", draw: drawMinimalBrand },
];

const fieldLabels = {
  jobTitle: "Job title",
  jobSector: "Sector / trade",
  location: "Location",
  salaryRange: "Salary range",
  shortDescription: "Short description",
  recruiterName: "Recruiter name",
  recruiterEmail: "Recruiter email",
};

const stepPanels = [...document.querySelectorAll("[data-step]")];
const stepButtons = [...document.querySelectorAll("[data-step-target]")];
const brandStripLogo = document.querySelector("#brandStripLogo");
const brandStripSubtitle = document.querySelector("#brandStripSubtitle");
const brandCards = document.querySelector("#brandCards");
const brandNextButton = document.querySelector("#brandNext");
const reviewPanel = document.querySelector("#reviewPanel");
const statusEl = document.querySelector("#status");
const mediaStatusEl = document.querySelector("#mediaStatus");
const designStatusEl = document.querySelector("#designStatus");
const audioStatusEl = document.querySelector("#audioStatus");
const postType = document.querySelector("#postType");
const rawBrief = document.querySelector("#rawBrief");
const processBriefButton = document.querySelector("#processBrief");
const briefToMediaButton = document.querySelector("#briefToMedia");
const startRecordingButton = document.querySelector("#startRecording");
const stopRecordingButton = document.querySelector("#stopRecording");
const audioPreview = document.querySelector("#audioPreview");
const backgroundGrid = document.querySelector("#backgroundGrid");
const uploadBackgroundInput = document.querySelector("#uploadBackgroundInput");
const uploadBackgroundButton = document.querySelector("#uploadBackgroundButton");
const refreshBackgroundsButton = document.querySelector("#refreshBackgrounds");
const generateAiBackgroundsButton = document.querySelector("#generateAiBackgrounds");
const clearPhotoButton = document.querySelector("#clearPhoto");
const mediaBackButton = document.querySelector("#mediaBack");
const mediaNextButton = document.querySelector("#mediaNext");
const designBackButton = document.querySelector("#designBack");
const templateGrid = document.querySelector("#templateGrid");
const captionOptionsEl = document.querySelector("#captionOptions");
const copyCaptionButton = document.querySelector("#copyCaption");
const downloadButton = document.querySelector("#downloadSelected");
const shareLinkedInButton = document.querySelector("#shareLinkedIn");
const missingDialog = document.querySelector("#missingDialog");
const missingForm = document.querySelector("#missingForm");
const missingFieldsEl = document.querySelector("#missingFields");
const cancelMissingButton = document.querySelector("#cancelMissing");

const review = {
  jobTitle: document.querySelector("#reviewJobTitle"),
  jobSector: document.querySelector("#reviewJobSector"),
  location: document.querySelector("#reviewLocation"),
  salaryRange: document.querySelector("#reviewSalaryRange"),
  shortDescription: document.querySelector("#reviewShortDescription"),
  roleBullets: document.querySelector("#reviewRoleBullets"),
  whyConsider: document.querySelector("#reviewWhyConsider"),
  recruiterName: document.querySelector("#reviewRecruiterName"),
  recruiterEmail: document.querySelector("#reviewRecruiterEmail"),
  recruiterPhone: document.querySelector("#reviewRecruiterPhone"),
  seoKeywords: document.querySelector("#reviewSeoKeywords"),
  imageQuery: document.querySelector("#reviewImageQuery"),
};

let currentStep = "brand";
let selectedBrandId = "humres";
let selectedTemplate = templates[0].id;
let selectedBackground = null;
let selectedPhotoImage = null;
let backgroundOptions = [];
let captionOptions = [];
let selectedCaptionIndex = 0;
let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];
let recordedBlob = null;
let activeMissingFields = [];
let mediaLoadedForKey = "";
let aiBackgroundKey = "";
let aiBackgroundLoading = false;

function currentBrand() {
  return brands[selectedBrandId] || brands.humres;
}

function shortBrandName(brand = currentBrand()) {
  return brand.companyName
    .replace(/\bTechnical Recruitment\b/gi, "")
    .replace(/\bRecruitment\b/gi, "")
    .replace(/\bLimited\b/gi, "Ltd")
    .replace(/\s+Ltd\b/i, "")
    .trim();
}

function setStatus(message) {
  if (statusEl) statusEl.textContent = message;
}

function setMediaStatus(message) {
  mediaStatusEl.textContent = message;
}

function setDesignStatus(message) {
  designStatusEl.textContent = message;
}

function setAudioStatus(message) {
  audioStatusEl.textContent = message;
}

function goToStep(step) {
  currentStep = step;
  stepPanels.forEach((panel) => {
    panel.hidden = panel.dataset.step !== step;
  });
  stepButtons.forEach((button) => {
    button.setAttribute("aria-current", button.dataset.stepTarget === step ? "step" : "false");
  });
  reviewPanel.hidden = step === "brand";

  if (step === "media") loadBackgroundOptions(false);
  if (step === "design") {
    mountTemplates();
    renderCaptionOptions();
    renderAllTemplates();
  }
}

function updateBrandUi() {
  const brand = currentBrand();
  document.documentElement.style.setProperty("--brand-accent", brand.accent);
  document.documentElement.style.setProperty("--brand-secondary", brand.secondary);
  brandStripLogo.src = brand.logoSrc;
  brandStripLogo.alt = brand.displayName;
  brandStripSubtitle.textContent = brand.companyName;
  document.querySelector("#brandStatus").textContent = brand.companyName;
  renderBrandCards();
  renderAllTemplates();
}

function renderBrandCards() {
  brandCards.replaceChildren(
    ...Object.values(brands).map((brand) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "brand-card";
      button.setAttribute("aria-pressed", String(brand.id === selectedBrandId));
      button.dataset.brand = brand.id;

      const image = document.createElement("img");
      image.src = brand.logoSrc;
      image.alt = brand.displayName;

      const label = document.createElement("strong");
      label.textContent = brand.companyName;

      button.append(image, label);
      button.addEventListener("click", () => {
        selectedBrandId = brand.id;
        if (!review.recruiterEmail.value || Object.values(brands).some((item) => review.recruiterEmail.value === item.defaultEmail)) {
          review.recruiterEmail.value = brand.defaultEmail;
        }
        updateBrandUi();
      });
      return button;
    }),
  );
}

function splitLines(value) {
  return String(value || "")
    .split(/\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean);
}

function normalizeBullets(value) {
  const bullets = Array.isArray(value) ? value.map((line) => String(line).trim()).filter(Boolean) : splitLines(value);
  while (bullets.length < 4) bullets.push(`{Role Bullet ${bullets.length + 1}}`);
  return bullets.slice(0, 4);
}

function formatSalaryRange(value) {
  return String(value || "")
    .replace(/\bGBP\s*/gi, "£")
    .replace(/£\s+/g, "£")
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

function fieldMissing(value) {
  const normalized = String(value || "").trim();
  return !normalized || /^\{.+\}$/.test(normalized);
}

function localMissingFields() {
  const data = getReviewData();
  return [
    ["jobTitle", data.jobTitle],
    ["jobSector", data.jobSector],
    ["location", data.location],
    ["salaryRange", data.salaryRange],
    ["shortDescription", data.shortDescription],
    ["recruiterName", data.recruiterName],
    ["recruiterEmail", data.recruiterEmail],
  ]
    .filter(([, value]) => fieldMissing(value))
    .map(([field]) => field);
}

function inferSector(data) {
  const haystack = `${data.jobSector || ""} ${data.rawBrief || ""} ${data.shortDescription || ""} ${data.fullDescription || ""} ${
    data.jobTitle || ""
  }`.toLowerCase();
  if (haystack.includes("floor")) return "flooring";
  if (haystack.includes("tile")) return "tiling";
  if (haystack.includes("roof")) return "roofing";
  if (haystack.includes("facade") || haystack.includes("cladding")) return "facade and cladding";
  if (haystack.includes("joinery") || haystack.includes("carpentry")) return "joinery";
  if (haystack.includes("fire")) return "fire protection";
  if (haystack.includes("drylining") || haystack.includes("dry lining")) return "drylining";
  if (haystack.includes("fit out") || haystack.includes("fitout") || haystack.includes("interior")) return "interior fit out";
  if (haystack.includes("groundwork") || haystack.includes("civil")) return "groundworks civil engineering";
  if (haystack.includes("mechanical") || haystack.includes("electrical") || haystack.includes("m&e")) return "mechanical electrical";
  return data.jobSector || "commercial construction specialist";
}

function inferImageQuery(data) {
  const sector = inferSector(data).toLowerCase();
  if (sector.includes("floor")) return "flooring contractor project";
  if (sector.includes("til")) return "tiling contractor project";
  if (sector.includes("roof")) return "roofing contractor project";
  if (sector.includes("facade") || sector.includes("cladding")) return "facade contractor project";
  if (sector.includes("joinery") || sector.includes("carpentry")) return "joinery contractor project";
  if (sector.includes("fire")) return "fire protection contractor project";
  if (sector.includes("dry")) return "drylining contractor project";
  if (sector.includes("fit")) return "interior fit out contractor project";
  if (sector.includes("ground") || sector.includes("civil")) return "civil engineering contractor project";
  if (sector.includes("mechanical") || sector.includes("electrical")) return "building services contractor project";
  return `${sector} contractor project`.trim();
}

function buildHashtags(data) {
  const sector = inferSector(data);
  const brand = shortBrandName();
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

function buildSeoKeywords(data) {
  const sector = inferSector(data);
  const brand = currentBrand().companyName;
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

function getReviewData() {
  return {
    jobTitle: review.jobTitle.value.trim(),
    jobSector: review.jobSector.value.trim(),
    location: review.location.value.trim(),
    salaryRange: formatSalaryRange(review.salaryRange.value.trim()),
    shortDescription: review.shortDescription.value.trim(),
    roleBullets: normalizeBullets(review.roleBullets.value),
    whyConsider: review.whyConsider.value.trim(),
    recruiterName: review.recruiterName.value.trim(),
    recruiterEmail: review.recruiterEmail.value.trim(),
    recruiterPhone: review.recruiterPhone.value.trim() || "0203 640 8989",
    seoKeywords: review.seoKeywords.value
      .split(/\s*,\s*|\n+/)
      .map((keyword) => keyword.trim())
      .filter(Boolean),
    recruiterContact: [review.recruiterName.value.trim(), review.recruiterEmail.value.trim(), review.recruiterPhone.value.trim() || "0203 640 8989"]
      .filter(Boolean)
      .join(" | "),
    imageQuery: review.imageQuery.value.trim(),
  };
}

function setReviewData(data) {
  review.jobTitle.value = data.jobTitle || "";
  review.jobSector.value = data.jobSector || "";
  review.location.value = data.location || "";
  review.salaryRange.value = formatSalaryRange(data.salaryRange || "");
  review.shortDescription.value = data.shortDescription || "";
  review.roleBullets.value = normalizeBullets(data.roleBullets || "").join("\n");
  review.whyConsider.value = data.whyConsider || "";
  review.recruiterName.value = data.recruiterName || "";
  review.recruiterEmail.value = data.recruiterEmail || currentBrand().defaultEmail;
  review.recruiterPhone.value = data.recruiterPhone || "0203 640 8989";
  review.seoKeywords.value = (Array.isArray(data.seoKeywords) ? data.seoKeywords : buildSeoKeywords(data)).join(", ");
  review.imageQuery.value = data.imageSearchQuery || data.imageQuery || inferImageQuery({ ...data, rawBrief: rawBrief.value });
  setCaptionOptions(data.captionOptions || (data.linkedinCaption ? [data.linkedinCaption] : makeCaptionOptions()));
  mediaLoadedForKey = "";
  renderAllTemplates();
}

function cleanPayload() {
  const data = getReviewData();
  return {
    brandName: currentBrand().companyName,
    postType: postType.value,
    rawBrief: rawBrief.value.trim(),
    jobSector: data.jobSector,
    jobTitle: data.jobTitle,
    location: data.location,
    salaryRange: data.salaryRange,
    shortDescription: data.shortDescription,
    roleHighlights: data.roleBullets.filter((bullet) => !/^\{.+\}$/.test(bullet)).join("\n"),
    fullDescription: rawBrief.value.trim(),
    whyConsider: data.whyConsider,
    recruiterName: data.recruiterName,
    recruiterEmail: data.recruiterEmail,
    recruiterPhone: data.recruiterPhone,
  };
}

async function processBrief(source = "text") {
  if (!rawBrief.value.trim() && localMissingFields().length) {
    setStatus("Add a brief or fill fields");
    return;
  }

  processBriefButton.disabled = true;
  setStatus(source === "audio" ? "Transcribed. Filling fields" : "Filling fields");

  try {
    const response = await fetch("/api/clean", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cleanPayload()),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unable to clean advert.");
    setReviewData(payload.data);
    const missing = payload.data?.missingFields?.length ? payload.data.missingFields : localMissingFields();
    setStatus(payload.usedFallback ? "Drafted locally" : "Fields filled");
    if (missing.length) showMissingDialog(missing);
    else {
      goToStep("media");
      loadBackgroundOptions(true);
    }
  } catch (error) {
    setStatus(error.message);
  } finally {
    processBriefButton.disabled = false;
  }
}

function showMissingDialog(fields) {
  activeMissingFields = fields.filter((field) => fieldLabels[field]);
  missingFieldsEl.replaceChildren(
    ...activeMissingFields.map((field) => {
      const label = document.createElement("label");
      label.textContent = fieldLabels[field];
      const input = document.createElement(field === "shortDescription" ? "textarea" : "input");
      input.name = field;
      input.value = reviewFieldValue(field);
      if (field === "shortDescription") input.rows = 3;
      label.append(input);
      return label;
    }),
  );
  if (missingDialog.showModal) missingDialog.showModal();
  else missingDialog.setAttribute("open", "");
}

function reviewFieldValue(field) {
  if (field === "jobTitle") return review.jobTitle.value;
  if (field === "jobSector") return review.jobSector.value;
  if (field === "location") return review.location.value;
  if (field === "salaryRange") return review.salaryRange.value;
  if (field === "shortDescription") return review.shortDescription.value;
  if (field === "recruiterName") return review.recruiterName.value;
  if (field === "recruiterEmail") return review.recruiterEmail.value;
  return "";
}

function setReviewFieldValue(field, value) {
  if (field === "jobTitle") review.jobTitle.value = value;
  if (field === "jobSector") review.jobSector.value = value;
  if (field === "location") review.location.value = value;
  if (field === "salaryRange") review.salaryRange.value = formatSalaryRange(value);
  if (field === "shortDescription") review.shortDescription.value = value;
  if (field === "recruiterName") review.recruiterName.value = value;
  if (field === "recruiterEmail") review.recruiterEmail.value = value;
}

function applyMissingFields() {
  const formData = new FormData(missingForm);
  activeMissingFields.forEach((field) => setReviewFieldValue(field, String(formData.get(field) || "").trim()));
  if (!review.imageQuery.value.trim()) review.imageQuery.value = inferImageQuery({ ...getReviewData(), rawBrief: rawBrief.value });
  setCaptionOptions(makeCaptionOptions());
  missingDialog.close();
  renderAllTemplates();
  goToStep("media");
  loadBackgroundOptions(true);
}

function makeCaptionOptions() {
  const brand = shortBrandName();
  const data = getReviewData();
  const bullets = data.roleBullets.filter((bullet) => !/^\{.+\}$/.test(bullet));
  const bulletBlock = bullets.map((bullet) => `- ${bullet}`).join("\n");
  const contact = [data.recruiterName, data.recruiterEmail, data.recruiterPhone].filter(Boolean).join(" | ");
  const hashtags = buildHashtags(data).join(" ");

  return [
    [
      data.jobTitle ? `New role via ${brand}: ${data.jobTitle}` : `New role via ${brand}`,
      data.jobSector ? `Sector: ${data.jobSector}` : "",
      data.location ? `Location: ${data.location}` : "",
      data.salaryRange ? `Salary: ${data.salaryRange}` : "",
      data.shortDescription,
      bulletBlock,
      data.whyConsider ? `Why consider it: ${data.whyConsider}` : "",
      contact ? `Contact: ${contact}` : "",
      hashtags,
    ],
    [
      data.jobTitle ? `${data.jobTitle} opportunity` : "New opportunity",
      [data.location, data.salaryRange].filter(Boolean).join(" | "),
      data.shortDescription,
      bulletBlock,
      contact ? `Speak with ${contact}` : "",
      hashtags,
    ],
    [
      data.jobTitle ? `${brand} is recruiting: ${data.jobTitle}` : `${brand} is recruiting`,
      data.jobSector ? `Specialism: ${data.jobSector}` : "",
      [data.location, data.salaryRange].filter(Boolean).join(" | "),
      bulletBlock,
      data.whyConsider,
      contact ? `Contact: ${contact}` : "",
      hashtags,
    ],
  ]
    .map((parts) => parts.filter(Boolean).join("\n\n"))
    .filter(Boolean);
}

function setCaptionOptions(options) {
  captionOptions = [...options, ...makeCaptionOptions()].map((option) => String(option || "").trim()).filter(Boolean).slice(0, 3);
  while (captionOptions.length < 3) captionOptions.push(makeCaptionOptions()[captionOptions.length] || "");
  selectedCaptionIndex = 0;
  renderCaptionOptions();
}

function selectedCaption() {
  return captionOptions[selectedCaptionIndex] || makeCaptionOptions()[0] || "";
}

function renderCaptionOptions() {
  if (!captionOptionsEl) return;
  captionOptionsEl.replaceChildren(
    ...captionOptions.map((caption, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "caption-option";
      button.setAttribute("aria-pressed", String(index === selectedCaptionIndex));
      button.textContent = caption;
      button.addEventListener("click", () => {
        selectedCaptionIndex = index;
        renderCaptionOptions();
      });
      return button;
    }),
  );
}

function backgroundKey() {
  const data = getReviewData();
  return `${data.jobSector}|${data.imageQuery}|${currentBrand().id}`;
}

async function loadBackgroundOptions(force = false) {
  const key = backgroundKey();
  if (!force && mediaLoadedForKey === key && backgroundOptions.length) return;

  const data = getReviewData();
  const query = data.imageQuery || inferImageQuery({ ...data, rawBrief: rawBrief.value });
  const uploadedImages = backgroundOptions.filter((option) => option.type === "uploaded");
  review.imageQuery.value = query;
  refreshBackgroundsButton.disabled = true;
  setMediaStatus("Searching stock images");

  try {
    const response = await fetch("/api/photos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, limit: 5 }),
    });
    const pexelsPayload = await response.json();
    if (!response.ok) throw new Error(pexelsPayload.error || "Unable to search stock images.");

    const pexelsImages = (pexelsPayload.photos || []).slice(0, 5).map((photo) => ({
      id: `pexels-${photo.id}`,
      source: photo.photographer ? `Pexels: ${photo.photographer}` : "Pexels",
      type: "pexels",
      alt: photo.alt || query,
      src: photo.src,
      preview: photo.preview || photo.src,
    }));

    backgroundOptions = [
      ...uploadedImages,
      ...pexelsImages,
      { id: "graphic", type: "graphic", source: "Graphic", alt: "Graphic background only" },
    ];
    mediaLoadedForKey = key;
    renderBackgroundOptions();
    if (!selectedBackground || !backgroundOptions.some((option) => option.id === selectedBackground.id)) selectBackground(backgroundOptions[0]);

    setMediaStatus(pexelsPayload.warning || `${pexelsImages.length} stock images`);
    generateAiBackgrounds({ auto: true });
  } catch (error) {
    setMediaStatus(error.message);
  } finally {
    refreshBackgroundsButton.disabled = false;
  }
}

async function generateAiBackgrounds(options = {}) {
  const data = getReviewData();
  const query = data.imageQuery || inferImageQuery({ ...data, rawBrief: rawBrief.value });
  const key = `${query}|${data.jobSector}|${currentBrand().id}`;

  if (aiBackgroundLoading || (options.auto && aiBackgroundKey === key)) return;

  aiBackgroundLoading = true;
  aiBackgroundKey = key;
  review.imageQuery.value = query;
  generateAiBackgroundsButton.disabled = true;
  setMediaStatus(options.auto ? "Stock ready. AI backgrounds generating..." : "Generating 2 AI backgrounds");

  try {
    const response = await fetch("/api/generate-background", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        count: 2,
        sector: data.jobSector || query,
        query,
        brandName: currentBrand().companyName,
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unable to generate AI backgrounds.");
    if (payload.warning) {
      setMediaStatus(payload.warning);
      return;
    }

    const generatedImages = (payload.images || []).map((image, index) => ({
      ...image,
      id: image.id || `openai-${Date.now()}-${index}`,
      source: "OpenAI",
      type: "generated",
    }));
    const existingNonGenerated = backgroundOptions.filter((option) => option.type !== "generated");
    backgroundOptions = [...generatedImages, ...existingNonGenerated];
    renderBackgroundOptions();
    if (!options.auto && generatedImages[0]) selectBackground(generatedImages[0]);
    setMediaStatus(`${generatedImages.length} AI backgrounds ready`);
  } catch (error) {
    setMediaStatus(options.auto ? "Stock images ready" : error.message);
  } finally {
    aiBackgroundLoading = false;
    generateAiBackgroundsButton.disabled = false;
  }
}

function renderBackgroundOptions() {
  backgroundGrid.replaceChildren(
    ...backgroundOptions.map((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "background-card";
      button.setAttribute("aria-pressed", String(selectedBackground?.id === option.id));

      if (option.type === "graphic") {
        const fallback = document.createElement("div");
        fallback.className = "background-fallback";
        fallback.textContent = "Graphic";
        button.append(fallback);
      } else {
        const image = document.createElement("img");
        image.src = option.type === "pexels" ? proxiedImageUrl(option.preview || option.src) : option.preview || option.src;
        image.alt = option.alt || option.source;
        button.append(image);
      }

      const source = document.createElement("strong");
      source.textContent = option.source;
      const alt = document.createElement("span");
      alt.textContent = option.alt || "";
      button.append(source, alt);
      button.addEventListener("click", () => selectBackground(option));
      return button;
    }),
  );
}

function selectBackground(option) {
  selectedBackground = option;
  if (!option || option.type === "graphic") {
    selectedPhotoImage = null;
    renderBackgroundOptions();
    renderAllTemplates();
    return;
  }

  selectedPhotoImage = new Image();
  selectedPhotoImage.addEventListener("load", renderAllTemplates);
  selectedPhotoImage.src = option.type === "pexels" ? proxiedImageUrl(option.src) : option.src;
  renderBackgroundOptions();
  renderAllTemplates();
}

function replaceUploadedBackground(option) {
  backgroundOptions = [option, ...backgroundOptions.filter((item) => item.type !== "uploaded")];
  renderBackgroundOptions();
  selectBackground(option);
}

function uploadBackgroundFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setMediaStatus("Please upload a PNG, JPG, or WebP image");
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    const imageData = String(reader.result || "");
    if (!imageData) {
      setMediaStatus("Unable to read that image");
      return;
    }

    replaceUploadedBackground({
      id: `upload-${Date.now()}`,
      source: "Uploaded image",
      type: "uploaded",
      alt: file.name || "Uploaded background",
      src: imageData,
      preview: imageData,
    });
    setMediaStatus("Uploaded background selected");
  });
  reader.addEventListener("error", () => {
    setMediaStatus("Unable to read that image");
  });
  reader.readAsDataURL(file);
}

function proxiedImageUrl(url) {
  return `/api/photo-proxy?url=${encodeURIComponent(url)}`;
}

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    setAudioStatus("Recording is not available");
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    recordedBlob = null;
    const type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
    mediaRecorder = new MediaRecorder(mediaStream, type ? { mimeType: type } : undefined);
    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) recordedChunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", async () => {
      recordedBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "audio/webm" });
      audioPreview.src = URL.createObjectURL(recordedBlob);
      audioPreview.hidden = false;
      mediaStream?.getTracks().forEach((track) => track.stop());
      await transcribeAndProcessAudio();
    });
    mediaRecorder.start();
    startRecordingButton.disabled = true;
    stopRecordingButton.disabled = false;
    setAudioStatus("Recording");
  } catch (error) {
    setAudioStatus(error.message || "Unable to record");
  }
}

function stopRecording() {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;
  mediaRecorder.stop();
  startRecordingButton.disabled = false;
  stopRecordingButton.disabled = true;
  setAudioStatus("Transcribing");
}

async function transcribeAndProcessAudio() {
  if (!recordedBlob) return;

  try {
    const formData = new FormData();
    formData.append("audio", recordedBlob, "job-instruction.webm");
    const response = await fetch("/api/transcribe", { method: "POST", body: formData });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unable to transcribe audio.");
    if (payload.warning) {
      setAudioStatus(payload.warning);
      return;
    }

    const transcript = String(payload.text || "").trim();
    if (!transcript) {
      setAudioStatus("No speech detected");
      return;
    }

    rawBrief.value = rawBrief.value.trim() ? `${rawBrief.value.trim()}\n\n${transcript}` : transcript;
    setAudioStatus("Transcribed");
    await processBrief("audio");
  } catch (error) {
    setAudioStatus(error.message);
  }
}

function roundRect(ctx, x, y, width, height, radius = 8) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, width, height, radius, fill, stroke) {
  roundRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function font(size, weight = 700, italic = false) {
  const style = italic ? "italic " : "";
  return `${style}${weight} ${size}px Inter, Avenir Next, Avenir, Helvetica Neue, Arial, sans-serif`;
}

function hexToRgb(value) {
  const hex = String(value || "").replace("#", "").trim();
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function readableOn(fill) {
  if (String(fill || "").toLowerCase() === colors.white) return colors.black;
  const rgb = hexToRgb(fill);
  if (!rgb) return colors.white;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.58 ? colors.black : colors.white;
}

function fittedText(ctx, value, x, y, maxWidth, startSize, fill, weight = 850, options = {}) {
  let size = startSize;
  do {
    ctx.font = font(size, weight, options.italic);
    if (ctx.measureText(String(value || "")).width <= maxWidth) break;
    size -= 2;
  } while (size > 16);
  ctx.fillStyle = fill;
  ctx.textAlign = options.align || "left";
  ctx.textBaseline = options.baseline || "alphabetic";
  ctx.fillText(String(value || ""), x, y);
}

function wrappedLines(ctx, value, maxWidth, maxLines) {
  const words = String(value || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) current = candidate;
    else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawWrapped(ctx, value, x, y, maxWidth, options = {}) {
  const size = options.size || 28;
  const lineHeight = options.lineHeight || Math.round(size * 1.28);
  const maxLines = options.maxLines || 3;
  ctx.font = font(size, options.weight || 760, options.italic);
  ctx.fillStyle = options.color || colors.black;
  ctx.textAlign = options.align || "left";
  ctx.textBaseline = "alphabetic";
  wrappedLines(ctx, value, maxWidth, maxLines).forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
}

function drawImageCover(ctx, image, x, y, width, height) {
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return false;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  return true;
}

function drawPhoto(ctx, x, y, width, height, fallback, overlay) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  const didDraw = drawImageCover(ctx, selectedPhotoImage, x, y, width, height);
  if (!didDraw) {
    ctx.fillStyle = fallback;
    ctx.fillRect(x, y, width, height);
  }
  if (overlay) {
    ctx.fillStyle = overlay;
    ctx.fillRect(x, y, width, height);
  }
  ctx.restore();
}

function drawLogoImage(ctx, brand, x, y, width, height) {
  const image = brand.image;
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return;
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

function logoBadge(ctx, x, y, width, height, options = {}) {
  const brand = currentBrand();
  drawLogoImage(ctx, brand, x, y, width, height);
}

function chip(ctx, label, x, y, width, options = {}) {
  const fill = options.fill || currentBrand().dark;
  const color = options.color || readableOn(fill);
  fillRoundRect(ctx, x, y, width, 44, 8, fill);
  fittedText(ctx, label, x + 16, y + 29, width - 32, 18, color, 850);
}

function drawBullets(ctx, bullets, x, y, maxWidth, options = {}) {
  const color = options.color || colors.black;
  const accent = options.accent || currentBrand().secondary;
  const size = options.size || 25;
  const lineHeight = options.lineHeight || 42;
  normalizeBullets(bullets).forEach((bullet, index) => {
    const lineY = y + index * lineHeight;
    ctx.fillStyle = accent;
    ctx.fillRect(x, lineY - 17, 10, 10);
    fittedText(ctx, bullet, x + 26, lineY, maxWidth - 26, size, color, 800);
  });
}

function drawReason(ctx, data, x, y, maxWidth, options = {}) {
  if (!data.whyConsider) return 0;
  const accent = options.accent || currentBrand().accent;
  const color = options.color || colors.black;
  const muted = options.muted || colors.muted;
  ctx.fillStyle = accent;
  ctx.fillRect(x, y - 22, 42, 5);
  fittedText(ctx, "WHY CONSIDER THIS ROLE", x + 54, y - 12, maxWidth - 54, options.labelSize || 17, muted, 900);
  drawWrapped(ctx, data.whyConsider, x, y + 22, maxWidth, {
    size: options.size || 21,
    lineHeight: options.lineHeight || 29,
    maxLines: options.maxLines || 2,
    color,
    weight: 760,
  });
  return 86;
}

function drawContact(ctx, data, x, y, maxWidth, color, align = "left") {
  const contact = [data.recruiterName, data.recruiterEmail, data.recruiterPhone].filter(Boolean).join(" | ");
  fittedText(ctx, contact ? `Contact: ${contact}` : "Contact: 0203 640 8989", x, y, maxWidth, 22, color, 850, { align });
}

function canvasData() {
  const data = getReviewData();
  return {
    ...data,
    jobTitle: data.jobTitle || "{Job Title}",
    jobSector: data.jobSector || "{Sector}",
    location: data.location || "{Location}",
    salaryRange: data.salaryRange || "{Salary Range}",
    shortDescription: data.shortDescription || "{Short Description}",
    whyConsider: data.whyConsider || "",
  };
}

function drawExecutivePanel(ctx, data) {
  const brand = currentBrand();
  ctx.fillStyle = brand.paper;
  ctx.fillRect(0, 0, W, H);
  drawPhoto(ctx, 0, 0, W, H, brand.dark, "rgba(255,255,255,0.66)");
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, W, 146);
  ctx.fillStyle = brand.accent;
  ctx.fillRect(0, 146, W, 10);
  logoBadge(ctx, 58, 30, 250, 86);
  fittedText(ctx, data.jobSector.toUpperCase(), 358, 84, 610, 30, brand.dark, 900);
  fillRoundRect(ctx, 66, 212, 948, 780, 8, "rgba(255,255,255,0.90)", "rgba(0,0,0,0.10)");
  ctx.fillStyle = brand.secondary;
  ctx.fillRect(66, 212, 12, 780);
  fittedText(ctx, data.jobTitle, 116, 312, 840, 70, colors.black, 900);
  chip(ctx, data.location, 116, 374, 250, { fill: brand.dark });
  chip(ctx, data.salaryRange, 388, 374, 280, { fill: brand.secondary });
  chip(ctx, data.jobSector, 690, 374, 266, { fill: brand.accent });
  drawWrapped(ctx, data.shortDescription, 116, 486, 810, { size: 28, lineHeight: 36, maxLines: 2, color: colors.ink, weight: 760 });
  drawBullets(ctx, data.roleBullets, 116, 620, 760, { color: colors.black, accent: brand.secondary, size: 25, lineHeight: 42 });
  drawReason(ctx, data, 116, 820, 760, { accent: brand.accent, color: colors.black });
  drawContact(ctx, data, 116, 950, 820, colors.black);
}

function drawCommercialSplit(ctx, data) {
  const brand = currentBrand();
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, W, H);
  drawPhoto(ctx, 0, 0, 430, H, brand.dark, "rgba(0,0,0,0.34)");
  ctx.fillStyle = brand.secondary;
  ctx.fillRect(0, 0, 22, H);
  logoBadge(ctx, 500, 58, 250, 88);
  chip(ctx, data.jobSector, 780, 82, 212, { fill: brand.accent });
  ctx.fillStyle = brand.dark;
  ctx.fillRect(500, 190, 492, 6);
  fittedText(ctx, data.jobTitle, 500, 304, 500, 66, colors.black, 900);
  drawWrapped(ctx, data.shortDescription, 500, 402, 480, { size: 25, lineHeight: 34, maxLines: 2, color: colors.ink, weight: 760 });
  chip(ctx, data.location, 500, 538, 232, { fill: brand.dark });
  chip(ctx, data.salaryRange, 752, 538, 240, { fill: brand.secondary });
  ctx.fillStyle = "#f3f0eb";
  ctx.fillRect(500, 624, 492, 208);
  drawBullets(ctx, data.roleBullets, 530, 672, 410, { color: colors.black, accent: brand.secondary, size: 22, lineHeight: 38 });
  drawReason(ctx, data, 500, 884, 480, { accent: brand.accent, color: colors.black, size: 19, lineHeight: 26, maxLines: 2 });
  drawContact(ctx, data, 500, 1010, 490, colors.black);
  fittedText(ctx, data.jobSector.toUpperCase(), 62, 950, 310, 30, colors.white, 900);
}

function drawPremiumNotice(ctx, data) {
  const brand = currentBrand();
  ctx.fillStyle = brand.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, W, 178);
  logoBadge(ctx, 78, 42, 270, 94);
  chip(ctx, data.jobSector, 740, 68, 260, { fill: brand.accent });
  ctx.fillStyle = brand.accent;
  ctx.fillRect(0, 178, W, 10);
  drawPhoto(ctx, 56, 222, 968, 214, brand.dark, "rgba(0,0,0,0.34)");
  fillRoundRect(ctx, 96, 474, 888, 520, 8, colors.white, "#ded6cc");
  ctx.fillStyle = brand.secondary;
  ctx.fillRect(96, 474, 888, 10);
  fittedText(ctx, data.jobTitle, 136, 570, 800, 62, colors.black, 900);
  drawWrapped(ctx, data.shortDescription, 136, 650, 770, { size: 25, lineHeight: 33, maxLines: 2, color: colors.ink, weight: 760 });
  chip(ctx, data.location, 136, 730, 240, { fill: brand.dark });
  chip(ctx, data.salaryRange, 398, 730, 260, { fill: brand.secondary });
  chip(ctx, data.jobSector, 680, 730, 244, { fill: brand.accent });
  drawBullets(ctx, data.roleBullets, 136, 842, 740, { color: colors.black, accent: brand.secondary, size: 22, lineHeight: 34 });
  drawReason(ctx, data, 136, 958, 760, { accent: brand.accent, color: colors.black, size: 18, lineHeight: 24, maxLines: 1 });
  drawContact(ctx, data, 136, 1018, 760, colors.black);
}

function drawContractorDark(ctx, data) {
  const brand = currentBrand();
  ctx.fillStyle = brand.dark;
  ctx.fillRect(0, 0, W, H);
  drawPhoto(ctx, 0, 0, W, H, brand.dark, "rgba(0,0,0,0.66)");
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, W, 168);
  ctx.fillStyle = brand.accent;
  ctx.fillRect(0, 168, W, 8);
  ctx.fillRect(0, 0, 18, H);
  logoBadge(ctx, 64, 58, 260, 92);
  chip(ctx, data.jobSector, 690, 82, 320, { fill: brand.secondary });
  ctx.strokeStyle = brand.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(64, 196);
  ctx.lineTo(1010, 196);
  ctx.stroke();
  fittedText(ctx, data.jobTitle, 64, 330, 910, 76, colors.white, 900);
  drawWrapped(ctx, data.shortDescription, 64, 426, 780, { size: 28, lineHeight: 37, maxLines: 2, color: "#f1eee9", weight: 760 });
  chip(ctx, data.location, 64, 560, 260, { fill: colors.white });
  chip(ctx, data.salaryRange, 346, 560, 292, { fill: brand.accent });
  chip(ctx, data.jobSector, 660, 560, 320, { fill: brand.secondary });
  fillRoundRect(ctx, 64, 660, 900, 200, 8, "rgba(255,255,255,0.10)", "rgba(255,255,255,0.20)");
  drawBullets(ctx, data.roleBullets, 104, 712, 800, { color: colors.white, accent: brand.accent, size: 23, lineHeight: 36 });
  drawReason(ctx, data, 64, 912, 860, { accent: brand.accent, color: colors.white, muted: "#d8d3cb", size: 20, lineHeight: 27, maxLines: 2 });
  drawContact(ctx, data, 64, 1010, 880, "#f1eee9");
}

function drawMinimalBrand(ctx, data) {
  const brand = currentBrand();
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brand.paper;
  ctx.fillRect(0, 0, W, 320);
  drawPhoto(ctx, 620, 0, 460, 1080, brand.paper, "rgba(255,255,255,0.28)");
  logoBadge(ctx, 76, 70, 270, 100);
  chip(ctx, data.jobSector, 76, 208, 280, { fill: brand.dark });
  ctx.fillStyle = brand.secondary;
  ctx.fillRect(76, 266, 430, 8);
  fittedText(ctx, data.jobTitle, 76, 428, 512, 66, colors.black, 900);
  drawWrapped(ctx, data.shortDescription, 76, 520, 500, { size: 26, lineHeight: 35, maxLines: 2, color: colors.ink, weight: 760 });
  chip(ctx, data.location, 76, 658, 230, { fill: brand.dark });
  chip(ctx, data.salaryRange, 326, 658, 250, { fill: brand.secondary });
  drawBullets(ctx, data.roleBullets, 76, 760, 480, { color: colors.black, accent: brand.secondary, size: 22, lineHeight: 34 });
  drawReason(ctx, data, 76, 912, 500, { accent: brand.accent, color: colors.black, size: 18, lineHeight: 24, maxLines: 2 });
  drawContact(ctx, data, 76, 1010, 500, colors.black);
  fittedText(ctx, data.jobSector.toUpperCase(), 1010, 994, 360, 24, colors.white, 900, { align: "right" });
}

function createTemplateButton(template) {
  const wrapper = document.createElement("div");
  wrapper.className = "template-choice";
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-pressed", String(template.id === selectedTemplate));
  button.dataset.template = template.id;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const label = document.createElement("strong");
  label.textContent = template.name;
  button.append(canvas, label);
  button.addEventListener("click", () => {
    selectedTemplate = template.id;
    renderAllTemplates();
  });
  wrapper.append(button);
  return wrapper;
}

function renderTemplate(template, canvas) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  template.draw(ctx, canvasData());
}

function renderAllTemplates() {
  document.querySelectorAll(".template-choice button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.template === selectedTemplate));
  });
  templates.forEach((template) => {
    const canvas = document.querySelector(`[data-template="${template.id}"] canvas`);
    if (canvas) renderTemplate(template, canvas);
  });
}

function mountTemplates() {
  if (templateGrid.childElementCount !== templates.length) {
    templateGrid.replaceChildren(...templates.map(createTemplateButton));
  }
  renderAllTemplates();
}

function currentSelectedCanvas() {
  return document.querySelector(`[data-template="${selectedTemplate}"] canvas`);
}

function slug(value) {
  return String(value || "recruitment-job-post")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

async function copyCaption() {
  const caption = selectedCaption();
  if (!caption) {
    setDesignStatus("No caption to copy");
    return false;
  }
  try {
    await navigator.clipboard.writeText(caption);
    setDesignStatus("Caption copied");
    return true;
  } catch {
    setDesignStatus("Select and copy caption manually");
    return false;
  }
}

function downloadSelected() {
  const canvas = currentSelectedCanvas();
  if (!canvas) return;
  const link = document.createElement("a");
  link.download = `${slug(currentBrand().displayName)}-${slug(review.jobTitle.value)}-${selectedTemplate}-linkedin.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

async function shareOnLinkedIn() {
  const canvas = currentSelectedCanvas();
  if (!canvas) return;
  shareLinkedInButton.disabled = true;
  setDesignStatus("Opening LinkedIn composer");

  try {
    await copyCaption();
    downloadSelected();
    const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(selectedCaption())}`;
    window.open(shareUrl, "_blank", "noopener");
    setDesignStatus("LinkedIn opened. Attach the downloaded image.");
  } catch (error) {
    setDesignStatus(error.message);
  } finally {
    shareLinkedInButton.disabled = false;
  }
}

brandNextButton.addEventListener("click", () => goToStep("brief"));
processBriefButton.addEventListener("click", () => processBrief("text"));
briefToMediaButton.addEventListener("click", () => {
  const missing = localMissingFields();
  if (missing.length) showMissingDialog(missing);
  else goToStep("media");
});
refreshBackgroundsButton.addEventListener("click", () => loadBackgroundOptions(true));
generateAiBackgroundsButton.addEventListener("click", generateAiBackgrounds);
clearPhotoButton.addEventListener("click", () => selectBackground({ id: "graphic", type: "graphic", source: "Graphic" }));
uploadBackgroundButton.addEventListener("click", () => uploadBackgroundInput.click());
uploadBackgroundInput.addEventListener("change", (event) => {
  const [file] = [...(event.target.files || [])];
  uploadBackgroundFile(file);
  uploadBackgroundInput.value = "";
});
mediaBackButton.addEventListener("click", () => goToStep("brief"));
mediaNextButton.addEventListener("click", () => goToStep("design"));
designBackButton.addEventListener("click", () => goToStep("media"));
copyCaptionButton.addEventListener("click", copyCaption);
downloadButton.addEventListener("click", downloadSelected);
shareLinkedInButton.addEventListener("click", shareOnLinkedIn);
startRecordingButton.addEventListener("click", startRecording);
stopRecordingButton.addEventListener("click", stopRecording);

missingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  applyMissingFields();
});
cancelMissingButton.addEventListener("click", () => missingDialog.close());

stepButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const target = button.dataset.stepTarget;
    if (target === "media" && localMissingFields().length) showMissingDialog(localMissingFields());
    else goToStep(target);
  });
});

Object.values(review).forEach((input) => {
  input.addEventListener("input", () => {
    if (input !== review.seoKeywords) {
      review.seoKeywords.value = buildSeoKeywords(getReviewData()).join(", ");
    }
    setCaptionOptions(makeCaptionOptions());
    renderAllTemplates();
  });
});

Object.values(brands).forEach((brand) => {
  brand.image.addEventListener("load", renderAllTemplates);
});

review.recruiterPhone.value = "0203 640 8989";
review.recruiterEmail.value = currentBrand().defaultEmail;
renderBrandCards();
updateBrandUi();
setCaptionOptions(makeCaptionOptions());
goToStep("brand");
