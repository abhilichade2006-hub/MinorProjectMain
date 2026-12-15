// MahaIndustry Connect — approval recommendation engine.
//
// Pure functions, no React. `recommendApprovals(profile)` returns the permissions a
// business is likely to need, each with a priority level, a plain-language reason,
// the authority, indicative documents and a phase in the approval journey.
//
// IMPORTANT: these rules are an indicative guide, not legal advice. Thresholds change
// (labour-law thresholds in particular are in transition), so every number lives in
// THRESHOLDS below and should be verified against current official rules before launch.

export const THRESHOLDS = {
  factoryWorkers: 10, // Factories Act style threshold (workers, with power) — verify
  epfEmployees: 20,   // EPF coverage threshold — verify
  esicEmployees: 10,  // ESIC coverage threshold — verify
  largeEmployer: 51,  // employee band at which we treat labour registrations as certain
  largeInvestmentCr: 25,
};

export const INDUSTRIES = [
  "Automotive components", "Food processing", "Textiles", "Electronics manufacturing",
  "Pharmaceuticals", "Chemicals", "Plastics and packaging", "Engineering and machinery",
  "Other manufacturing", "IT / ITES services", "Warehousing and logistics",
];
const NON_MANUFACTURING = ["IT / ITES services", "Warehousing and logistics"];

export const SITE_TYPES = [
  "MIDC plot — already held",
  "MIDC plot — to be allotted",
  "Private / non-MIDC industrial land",
  "Rented industrial shed / premises",
  "Not decided yet",
];

export const ACTIVITY_OPTIONS = [
  { id: "construction", label: "New construction or major extension", hint: "Buildings, sheds or structural changes" },
  { id: "newPower", label: "New or increased power load", hint: "New connection or higher sanctioned load" },
  { id: "boiler", label: "Boiler or steam generation", hint: "Steam boilers, thermic fluid heaters" },
  { id: "effluent", label: "Process wastewater / trade effluent", hint: "Washing, dyeing, processing, cooling blowdown" },
  { id: "emissions", label: "Air emissions", hint: "Furnaces, DG sets, paint booths, fumes" },
  { id: "hazWaste", label: "Hazardous waste", hint: "Used oil, sludge, solvents, spent chemicals" },
  { id: "chemicals", label: "Hazardous chemicals", hint: "Toxic, corrosive or reactive substances" },
  { id: "flammables", label: "Flammables or compressed gas", hint: "Petrol/diesel stock, LPG, gas cylinders" },
  { id: "contractLabour", label: "Contract / outsourced workers", hint: "Workers engaged through contractors" },
  { id: "exportImport", label: "Direct imports or exports", hint: "Customs clearance in your own name" },
  { id: "groundwater", label: "Borewell / groundwater use", hint: "Industrial extraction from a borewell" },
];

// Typical activities per sector, used by the "Suggest for my industry" button.
export const INDUSTRY_HINTS = {
  "Automotive components": ["newPower", "emissions", "hazWaste", "contractLabour"],
  "Food processing": ["newPower", "boiler", "effluent"],
  "Textiles": ["newPower", "boiler", "effluent", "emissions"],
  "Electronics manufacturing": ["newPower", "hazWaste"],
  "Pharmaceuticals": ["newPower", "boiler", "effluent", "emissions", "hazWaste", "chemicals", "flammables"],
  "Chemicals": ["newPower", "boiler", "effluent", "emissions", "hazWaste", "chemicals", "flammables"],
  "Plastics and packaging": ["newPower", "emissions", "hazWaste"],
  "Engineering and machinery": ["newPower", "emissions", "hazWaste"],
  "Other manufacturing": ["newPower"],
  "IT / ITES services": ["newPower"],
  "Warehousing and logistics": ["newPower", "contractLabour"],
};

export const LEVELS = {
  mandatory: { label: "Mandatory", rank: 0, help: "Applies to your profile based on the details entered." },
  likely: { label: "Likely required", rank: 1, help: "Usually applies to businesses like yours; confirm with the authority." },
  check: { label: "Check applicability", rank: 2, help: "May apply depending on specifics. Worth verifying early." },
};

export const PHASES = [
  { id: 1, title: "Foundation & registrations", sub: "Identity, tax and land basics to put in place first" },
  { id: 2, title: "Before you build or install", sub: "Plans, consents and utilities needed before construction or machinery" },
  { id: 3, title: "Before operations start", sub: "Licences, registrations and final approvals before production" },
  { id: 4, title: "Ongoing checks", sub: "Product, waste and sector-specific obligations to keep an eye on" },
];

const EMP = { "1–10": [1, 10], "11–50": [11, 50], "51–100": [51, 100], "101–500": [101, 500], "500+": [501, Infinity] };
const INV = { "Below ₹1 crore": 1, "₹1–5 crore": 5, "₹5–25 crore": 25, "₹25–100 crore": 100, "Above ₹100 crore": Infinity };

export function buildContext(profile = {}) {
  const [empMin, empMax] = EMP[profile.employees] || [1, Infinity];
  const flags = new Set(profile.activities || []);
  const stage = profile.stage || "";
  const site = profile.siteType || "Not decided yet";
  const industry = profile.industry || "";
  return {
    industry, site, empMin, empMax, flags,
    invMax: INV[profile.investment] ?? Infinity,
    isNew: stage === "Planning a new unit" || stage === "Under construction",
    isExpansion: stage === "Planning expansion",
    isOperational: stage === "Operational",
    establishing: stage !== "Operational",
    isManufacturing: !NON_MANUFACTURING.includes(industry),
    midc: site.startsWith("MIDC"),
    has: (k) => flags.has(k),
    inAny: (...names) => names.includes(industry),
  };
}

const M = (why) => ({ level: "mandatory", why });
const L = (why) => ({ level: "likely", why });
const C = (why) => ({ level: "check", why });
const list = (ctx, ...keys) => keys.filter(ctx.has).map((k) => ACTIVITY_OPTIONS.find((o) => o.id === k).label.toLowerCase()).join(", ");

export const APPROVAL_RULES = [
  // ───────── Phase 1 · Foundation ─────────
  {
    id: "udyam", name: "Udyam Registration", category: "Registration", phase: 1,
    authority: "Ministry of MSME (online portal)",
    description: "Government registration of your unit as an MSME. Unlocks MSME schemes, priority-sector credit and delayed-payment protections.",
    docs: ["Aadhaar of proprietor / authorised signatory", "PAN (and GSTIN where applicable)", "Business address and bank details", "Investment and turnover figures"],
    timing: "Online; confirm current processing time", link: "https://udyamregistration.gov.in/",
    applies: (c) => c.invMax <= 100
      ? L("Your investment range suggests MSME classification, which is the gateway to most MSME schemes.")
      : C("Above ₹100 crore may exceed MSME limits — verify your classification."),
  },
  {
    id: "gst", name: "GST Registration", category: "Registration", phase: 1,
    authority: "GST Department / GSTN", description: "Tax registration needed to charge GST, claim input credit and supply across states.",
    docs: ["PAN", "Proof of business address", "Bank account details", "Identity and photos of proprietor / directors"],
    timing: "Online; confirm current processing time", link: "https://www.gst.gov.in/",
    applies: (c) => c.invMax >= 5
      ? M("At your investment scale, turnover will almost certainly exceed the GST registration threshold.")
      : L("Manufacturers register once turnover crosses the threshold, or earlier for inter-state supplies."),
  },
  {
    id: "maitri", name: "MAITRI Single-Window Facilitation", category: "Facilitation", phase: 1,
    authority: "MAITRI Cell, Industries Department, Government of Maharashtra",
    description: "State investor-facilitation cell that helps coordinate approvals and incentives for industrial projects.",
    docs: ["Project report / investment summary", "Company profile", "Proposed site details"],
    timing: "Varies by project", link: "https://maitri.maharashtra.gov.in/",
    applies: (c) => c.invMax >= 5 && c.establishing ? C("A project of this size can benefit from single-window coordination — confirm whether it is open to your project.") : null,
  },
  {
    id: "midc-plot", name: "MIDC Plot Allotment / Lease", category: "Land", phase: 1,
    authority: "Maharashtra Industrial Development Corporation (MIDC)",
    description: "Allotment of an industrial plot or shed in an MIDC area, with its infrastructure and utilities.",
    docs: ["Application and project report", "Company registration documents", "Proof of financial capacity", "Land-use and layout details"],
    timing: "Depends on plot availability and allotment process",
    applies: (c) => c.site === "MIDC plot — to be allotted"
      ? M("You plan to set up on an MIDC plot that has not yet been allotted.")
      : c.site === "Not decided yet" && c.establishing ? C("Site choice drives approvals. MIDC areas come with ready infrastructure and a defined approval path.") : null,
  },
  {
    id: "iec", name: "Importer-Exporter Code (IEC)", category: "Trade", phase: 1,
    authority: "Directorate General of Foreign Trade (DGFT)", description: "Code required to import or export goods in your own name.",
    docs: ["PAN", "Bank certificate / cancelled cheque", "Proof of business address"],
    timing: "Online; confirm current processing time", link: "https://www.dgft.gov.in/",
    applies: (c) => c.has("exportImport") ? M("You indicated direct imports or exports.") : null,
  },

  // ───────── Phase 2 · Before you build or install ─────────
  {
    id: "building-plan", name: "Building Plan Permission", category: "Construction", phase: 2,
    authority: (c) => c.midc ? "MIDC (for MIDC plots) or the local planning authority" : "Local planning authority (municipal corporation / council)",
    description: "Permission to construct or extend buildings, checked against zoning and development rules.",
    docs: ["Ownership / lease / allotment documents", "Architect-prepared building plans", "Site plan and survey records", "Structural design documents"],
    timing: "Depends on authority",
    applies: (c) => c.has("construction")
      ? M("You plan new construction or a major extension.")
      : c.isNew && c.site !== "Rented industrial shed / premises" ? L("A new unit on owned or allotted land usually involves building work.") : null,
  },
  {
    id: "factory-plan", name: "Factory Plan Approval", category: "Factory", phase: 2,
    authority: "Directorate of Industrial Safety and Health (DISH)",
    description: "Review of factory layout, ventilation, machinery placement and safety provisions before construction or extension.",
    docs: ["Factory layout drawings", "Process and machinery description", "Site ownership / lease proof", "Occupier details", "Water, drainage and safety provisions"],
    timing: "Confirm with department",
    applies: (c) => {
      if (!c.isManufacturing || !(c.establishing || c.has("construction"))) return null;
      if (c.empMin > THRESHOLDS.factoryWorkers) return M(`With ${c.empMin}+ employees and manufacturing activity, the factory regime is expected to apply to the new or expanded premises.`);
      return C("Factory rules apply above a headcount threshold with power — verify based on your actual worker count.");
    },
  },
  {
    id: "cte", name: "Consent to Establish", category: "Environment", phase: 2,
    authority: "Maharashtra Pollution Control Board (MPCB)",
    description: "Pollution-control consent required before setting up or expanding an industrial unit. MPCB classifies industries as Red, Orange, Green or White; White-category units are largely exempt.",
    docs: ["Project report with process flow", "Land / site documents", "Water and wastewater balance", "Pollution-control scheme (ETP / air-control)", "Fee payment proof"],
    timing: "Varies by application", link: "https://www.mpcb.gov.in/",
    applies: (c) => {
      if (!c.establishing && !c.isExpansion) return null;
      const t = list(c, "effluent", "emissions", "hazWaste", "chemicals", "boiler");
      if (t) return M(`Your activities (${t}) typically trigger pollution-control consent.`);
      if (c.isManufacturing) return L("Manufacturing units usually need MPCB consent unless classified in the White (exempt) category.");
      return null;
    },
  },
  {
    id: "env-clearance", name: "Environmental Clearance (EIA)", category: "Environment", phase: 2,
    authority: "MoEFCC / State Environment Impact Assessment Authority",
    description: "Prior environmental clearance for certain large or high-impact projects, such as bulk drugs and chemicals above notified thresholds.",
    docs: ["Project proposal and feasibility report", "Environmental baseline data", "EIA / EMP report (if required)", "Public consultation records (if required)"],
    timing: "Can take many months where applicable",
    applies: (c) => c.isManufacturing && c.establishing && (c.inAny("Pharmaceuticals", "Chemicals") || c.invMax === Infinity)
      ? C("Projects in this sector or above ₹100 crore can fall under EIA rules depending on product and capacity.") : null,
  },
  {
    id: "power", name: "Power Connection", category: "Utilities", phase: 2, aliases: ["Power Connection Request"],
    authority: "MSEDCL or the licensed distribution utility for your area",
    description: "New industrial electricity connection or enhancement of sanctioned load.",
    docs: ["Application with load requirement", "Ownership / lease proof", "Identity and business registration", "Electrical single-line diagram (for HT)"],
    timing: "Depends on connection category",
    applies: (c) => c.has("newPower") ? M("You indicated a new or increased power load.") : c.isNew ? L("A new unit needs an electricity connection.") : null,
  },
  {
    id: "water", name: "Industrial Water Supply", category: "Utilities", phase: 2,
    authority: (c) => c.midc ? "MIDC water supply department" : "Local body / water authority",
    description: "Water connection for process and domestic use at the unit.",
    docs: ["Application with water requirement", "Plot / lease proof", "Approved plan"],
    timing: "Depends on authority",
    applies: (c) => (c.isNew || c.has("construction")) && c.isManufacturing ? L("New or extended industrial premises need a water connection.") : null,
  },
  {
    id: "groundwater", name: "Groundwater Extraction NOC", category: "Environment", phase: 2,
    authority: "Maharashtra Groundwater Authority / CGWA",
    description: "No-objection certificate for drawing groundwater for industrial use, depending on area category.",
    docs: ["Borewell details and depth", "Water requirement estimate", "Site location and ownership proof", "Hydrogeological report (where required)"],
    timing: "Confirm with authority",
    applies: (c) => c.has("groundwater") ? L("You plan to use a borewell or groundwater; industrial extraction generally needs an NOC in regulated areas.") : null,
  },

  // ───────── Phase 3 · Before operations start ─────────
  {
    id: "fire", name: "Fire Safety Approval", category: "Safety", phase: 3,
    authority: "Maharashtra Fire Services / licensed fire agency",
    description: "Fire-safety compliance for the premises and activity, including a provisional stage at plan approval and a final NOC before occupation, with periodic compliance reports.",
    docs: ["Approved building / factory plan", "Fire-fighting system design and layout", "Licensed agency certification", "Occupancy details and exit plans"],
    timing: "Confirm with authority",
    applies: (c) => {
      const t = list(c, "chemicals", "flammables");
      if (t) return M(`Handling ${t} raises fire-safety requirements.`);
      if (c.has("construction") || c.isNew) return L("New or extended industrial buildings normally need fire-safety approval.");
      if (c.empMin >= THRESHOLDS.largeEmployer) return L("Larger workplaces are expected to maintain fire-safety compliance.");
      return C("Confirm whether your premises' size and occupancy require fire approval.");
    },
  },
  {
    id: "occupancy", name: "Completion / Occupancy Certificate", category: "Construction", phase: 3,
    authority: (c) => c.midc ? "MIDC or the local planning authority" : "Local planning authority",
    description: "Certificate confirming the building was completed as per the approved plan; usually needed for final licences and utilities.",
    docs: ["Completion drawings", "Structural stability certificate", "Fire NOC", "Architect completion certificate"],
    timing: "Depends on authority",
    applies: (c) => c.has("construction") ? L("Newly built or extended premises need a completion/occupancy certificate before use.") : null,
  },
  {
    id: "factory-licence", name: "Factory Licence & Registration", category: "Factory", phase: 3,
    authority: "Directorate of Industrial Safety and Health (DISH)",
    description: "Licence to operate a factory, renewed periodically.",
    docs: ["Approved factory plan", "Building stability certificate", "Occupier and manager details", "Machinery and process list", "Fee payment proof"],
    timing: "Confirm with department",
    applies: (c) => {
      if (!c.isManufacturing) return null;
      if (c.empMin > THRESHOLDS.factoryWorkers) return M(c.isOperational ? "Operating factories need a valid licence — check your renewal date." : "A manufacturing unit of your size must be licensed before production starts.");
      return C("Applies once headcount crosses the factory threshold — verify against your actual worker count.");
    },
  },
  {
    id: "cto", name: "Consent to Operate", category: "Environment", phase: 3,
    authority: "Maharashtra Pollution Control Board (MPCB)",
    description: "Pollution-control consent needed before production begins, and renewed periodically.",
    docs: ["Consent to Establish copy", "Pollution-control installation proof", "Water and fuel consumption details", "Fee payment proof"],
    timing: "Varies by application", link: "https://www.mpcb.gov.in/",
    applies: (c) => {
      const t = list(c, "effluent", "emissions", "hazWaste", "chemicals", "boiler");
      if (t) return M(c.isOperational ? `Operating with ${t} requires valid consent — check your renewal date.` : `Operating with ${t} requires consent before production starts.`);
      if (c.isManufacturing) return L("Manufacturing units usually need consent to operate unless classified as White (exempt).");
      return null;
    },
  },
  {
    id: "haz-waste", name: "Hazardous Waste Authorisation", category: "Environment", phase: 3,
    authority: "Maharashtra Pollution Control Board (MPCB)",
    description: "Authorisation to generate, store and dispose of hazardous waste through authorised recyclers or facilities.",
    docs: ["Waste inventory (type and quantity)", "Storage arrangement details", "Authorised recycler / TSDF agreement", "Consent copy"],
    timing: "Varies by application",
    applies: (c) => c.has("hazWaste") ? M("You indicated hazardous waste such as used oil, sludge or solvents.")
      : c.isManufacturing && c.inAny("Automotive components", "Engineering and machinery", "Electronics manufacturing", "Plastics and packaging", "Pharmaceuticals", "Chemicals")
        ? C("Machining, lubricants, solvents and process residues in this sector often count as hazardous waste.") : null,
  },
  {
    id: "boiler", name: "Boiler Registration & Inspection", category: "Safety", phase: 3,
    authority: "Directorate of Steam Boilers, Maharashtra",
    description: "Registration, inspection and certification of boilers before use and periodically after.",
    docs: ["Boiler manufacturer's certificates and drawings", "Installation details", "Competent person / operator details"],
    timing: "Confirm with department",
    applies: (c) => c.has("boiler") ? M("You use a boiler or steam generation.") : null,
  },
  {
    id: "peso", name: "PESO Licence (petroleum, gas, explosives)", category: "Safety", phase: 3,
    authority: "Petroleum and Explosives Safety Organisation (PESO)",
    description: "Licence to store petroleum products, compressed gases or explosives above notified exemption quantities.",
    docs: ["Storage layout and safety drawings", "Stock quantities and handling details", "Approved site plan", "Fire safety arrangements"],
    timing: "Confirm with authority",
    applies: (c) => c.has("flammables") ? L("You store flammables or compressed gas; a licence is needed once quantities exceed exemption limits.") : null,
  },
  {
    id: "msihc", name: "Hazardous Chemicals Safety Compliance", category: "Safety", phase: 3,
    authority: "Directorate of Industrial Safety and Health (DISH)",
    description: "Safety reports, on-site emergency plans and notification duties for units handling hazardous chemicals above thresholds.",
    docs: ["List of hazardous chemicals and quantities", "Safety data sheets", "On-site emergency plan", "Hazard assessment"],
    timing: "Confirm with department",
    applies: (c) => c.has("chemicals") ? (c.inAny("Pharmaceuticals", "Chemicals") ? L("Chemical and pharma units commonly cross hazardous-chemical thresholds.") : C("Applies if stored quantities cross the notified thresholds.")) : null,
  },
  {
    id: "pli", name: "Public Liability Insurance", category: "Safety", phase: 3,
    authority: "Insurance provider (statutory requirement for hazardous-substance handlers)",
    description: "Insurance covering third-party damage from accidents involving hazardous substances.",
    docs: ["Chemical inventory", "Site details", "Insurer proposal form"],
    timing: "Obtain before handling hazardous substances",
    applies: (c) => c.has("chemicals") || c.has("flammables") ? C("Handlers of hazardous substances are generally required to hold this cover — confirm applicability.") : null,
  },
  {
    id: "fssai", name: "FSSAI Licence / Registration", category: "Food safety", phase: 3,
    authority: "Food Safety and Standards Authority of India (FSSAI) / State Food Safety Department",
    description: "Licence for food manufacturers. State or Central type depends on turnover and activity.",
    docs: ["Food safety management plan", "Plant layout and equipment list", "Water test report", "Product list", "Identity and address proof"],
    timing: "Online; confirm current processing time", link: "https://foscos.fssai.gov.in/",
    applies: (c) => c.inAny("Food processing") ? M("Food processing units must hold an FSSAI licence or registration.") : null,
  },
  {
    id: "drugs", name: "Drug Manufacturing Licence", category: "Sector", phase: 3,
    authority: "Maharashtra Food and Drug Administration (FDA)",
    description: "Licence under the Drugs and Cosmetics Act to manufacture pharmaceutical products.",
    docs: ["Premises and layout plan", "Technical staff qualifications", "Machinery and testing facilities", "Constitution documents"],
    timing: "Confirm with department",
    applies: (c) => c.inAny("Pharmaceuticals") ? M("Pharmaceutical manufacturing requires an FDA manufacturing licence.") : null,
  },
  {
    id: "epf", name: "EPF Registration", category: "Labour", phase: 3,
    authority: "Employees' Provident Fund Organisation (EPFO)", description: "Provident-fund registration for the establishment and its employees.",
    docs: ["PAN and business registration", "Address proof", "Bank details", "Authorised signatory details"],
    timing: "Online; confirm current processing time", link: "https://www.epfindia.gov.in/",
    applies: (c) => c.empMin >= THRESHOLDS.largeEmployer ? M("Your headcount is well above the EPF coverage threshold.")
      : c.empMax >= THRESHOLDS.epfEmployees ? L(`EPF applies once you reach ${THRESHOLDS.epfEmployees} employees; your range may cross it.`) : null,
  },
  {
    id: "esic", name: "ESIC Registration", category: "Labour", phase: 3,
    authority: "Employees' State Insurance Corporation (ESIC)", description: "Health and social-security coverage for eligible employees.",
    docs: ["PAN and business registration", "Employee list with wages", "Bank details", "Address proof"],
    timing: "Online; confirm current processing time", link: "https://www.esic.gov.in/",
    applies: (c) => c.empMin >= THRESHOLDS.largeEmployer ? M("Your headcount is above the ESIC coverage threshold; coverage depends on employee wage limits.")
      : c.empMin > THRESHOLDS.esicEmployees ? L("Establishments above the ESIC headcount threshold register; coverage depends on employee wage limits.")
        : c.empMax >= THRESHOLDS.esicEmployees ? C("Your headcount is near the ESIC threshold — verify.") : null,
  },
  {
    id: "pt", name: "Professional Tax Registration", category: "Labour", phase: 3,
    authority: "Maharashtra GST Department (Professional Tax)",
    description: "Employer registration (PTRC) to deduct and pay professional tax for employees, and enrolment (PTEC) for the business owner.",
    docs: ["PAN and GSTIN", "Business registration", "Employee salary details"],
    timing: "Online; confirm current processing time",
    applies: (c) => c.empMin > 10 ? M("Employers with salaried staff in Maharashtra register for professional tax.") : L("Employers with salaried staff in Maharashtra register once employees' pay crosses the slab."),
  },
  {
    id: "contract-labour", name: "Contract Labour Registration / Licence", category: "Labour", phase: 3,
    authority: "Labour Department — Licensing Officer",
    description: "Registration of the principal employer and licence for contractors supplying workers, above notified headcount thresholds.",
    docs: ["Principal employer registration form", "Contractor details and agreements", "Number of workers engaged"],
    timing: "Confirm with department",
    applies: (c) => c.has("contractLabour") ? L("You engage contract workers; registration is needed above notified headcount thresholds (these are changing with labour codes — verify).") : null,
  },
  {
    id: "shops", name: "Shop and Establishment Registration", category: "Registration", phase: 3,
    authority: "Labour Department / registering authority under the Shops and Establishments law",
    description: "Registration for offices, shops, warehouses and service establishments.",
    docs: ["Address proof of premises", "Owner / partner details", "Employee count", "Business PAN"],
    timing: "Check current rules",
    applies: (c) => !c.isManufacturing
      ? L("Service, office and warehouse businesses are covered by the shops and establishments law rather than the factory regime.")
      : c.empMin >= THRESHOLDS.largeEmployer ? C("Factories are usually covered separately, but a head office, showroom or warehouse may need registration.") : null,
  },

  // ───────── Phase 4 · Ongoing ─────────
  {
    id: "bis", name: "BIS Product Certification Check", category: "Product", phase: 4,
    authority: "Bureau of Indian Standards (BIS)",
    description: "Some products need mandatory BIS certification under quality-control orders or compulsory registration schemes.",
    docs: ["Product specification", "Test reports from recognised labs", "Factory quality-control details"],
    timing: "Varies by product", link: "https://www.bis.gov.in/",
    applies: (c) => c.inAny("Electronics manufacturing", "Automotive components", "Plastics and packaging", "Engineering and machinery") && c.isManufacturing
      ? C("Several products in your sector are covered by mandatory quality-control orders — check yours.") : null,
  },
  {
    id: "ewaste", name: "E-Waste / EPR Registration", category: "Environment", phase: 4,
    authority: "Central Pollution Control Board (CPCB)",
    description: "Producer registration and extended-producer-responsibility obligations for electronics manufacturers.",
    docs: ["Product categories and quantities", "Business registration", "Authorised recycler arrangement"],
    timing: "Online; confirm current processing time",
    applies: (c) => c.inAny("Electronics manufacturing") ? C("Electronics producers can have e-waste EPR obligations — verify for your products.") : null,
  },
];

/**
 * Returns the permissions that apply to a business profile, sorted by journey phase
 * and then by priority.
 */
export function recommendApprovals(profile) {
  const ctx = buildContext(profile);
  const out = [];
  for (const rule of APPROVAL_RULES) {
    const result = rule.applies(ctx);
    if (!result) continue;
    out.push({
      id: rule.id, name: rule.name, category: rule.category, phase: rule.phase,
      description: rule.description, docs: rule.docs, timing: rule.timing, link: rule.link,
      aliases: rule.aliases || [],
      authority: typeof rule.authority === "function" ? rule.authority(ctx) : rule.authority,
      level: result.level, why: result.why,
    });
  }
  return out.sort((a, b) => a.phase - b.phase || LEVELS[a.level].rank - LEVELS[b.level].rank);
}

export function summarizeRoadmap(recs, completedIds = []) {
  const counts = { mandatory: 0, likely: 0, check: 0 };
  recs.forEach((r) => { counts[r.level] += 1; });
  const done = recs.filter((r) => completedIds.includes(r.id)).length;
  return { counts, total: recs.length, done, percent: recs.length ? Math.round((done / recs.length) * 100) : 0 };
}

/** Flat rows suitable for CSV export. */
export function roadmapRows(recs) {
  return recs.map((r, i) => ({
    step: i + 1,
    phase: PHASES.find((p) => p.id === r.phase).title,
    permission: r.name,
    priority: LEVELS[r.level].label,
    authority: r.authority,
    why_it_applies: r.why,
    indicative_documents: r.docs.join("; "),
    timing: r.timing,
  }));
}
