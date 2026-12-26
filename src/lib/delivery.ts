/**
 * Pincode serviceability engine for Shopora.
 *
 * The rules below are intentionally deterministic and easy to customise:
 *  - Metro pincodes  -> express delivery (3-5 days)
 *  - Standard India  -> nationwide delivery (5-7 days)
 *  - Remote / island -> longer transit (7-12 days), prepaid only, no assembly
 *  - Invalid pincodes (must start with 1-8) -> not serviceable
 */

export type AssemblyStatus = "FREE" | "NOT_REQUIRED" | "UNAVAILABLE";

export interface DeliveryCheckResult {
  pincode: string;
  validFormat: boolean;
  serviceable: boolean;
  city: string | null;
  state: string | null;
  zone: string;
  remote: boolean;
  minDays: number;
  maxDays: number;
  deliveryEstimate: string;
  estimatedFrom: string;
  estimatedTo: string;
  estimatedFromLabel: string;
  estimatedToLabel: string;
  codAvailable: boolean;
  assemblyAvailable: boolean;
  assemblyStatus: AssemblyStatus;
  assemblyLabel: string;
  message: string;
}

interface Place {
  city: string;
  state: string;
}

/** Exact metro pincodes with city names. First 3 digits are also used as a metro prefix. */
const METRO_PLACES: Record<string, Place> = {
  "110001": { city: "New Delhi", state: "Delhi" },
  "400001": { city: "Mumbai", state: "Maharashtra" },
  "560001": { city: "Bengaluru", state: "Karnataka" },
  "600001": { city: "Chennai", state: "Tamil Nadu" },
  "700001": { city: "Kolkata", state: "West Bengal" },
  "500001": { city: "Hyderabad", state: "Telangana" },
  "411001": { city: "Pune", state: "Maharashtra" },
  "380001": { city: "Ahmedabad", state: "Gujarat" },
  "302001": { city: "Jaipur", state: "Rajasthan" },
  "226001": { city: "Lucknow", state: "Uttar Pradesh" },
  "122001": { city: "Gurugram", state: "Haryana" },
  "201301": { city: "Noida", state: "Uttar Pradesh" },
  "160001": { city: "Chandigarh", state: "Chandigarh" },
  "781001": { city: "Guwahati", state: "Assam" },
  "751001": { city: "Bhubaneswar", state: "Odisha" },
  "695001": { city: "Thiruvananthapuram", state: "Kerala" },
  "682001": { city: "Kochi", state: "Kerala" },
  "440001": { city: "Nagpur", state: "Maharashtra" },
  "452001": { city: "Indore", state: "Madhya Pradesh" },
  "462001": { city: "Bhopal", state: "Madhya Pradesh" },
  "800001": { city: "Patna", state: "Bihar" },
  "834001": { city: "Ranchi", state: "Jharkhand" },
  "248001": { city: "Dehradun", state: "Uttarakhand" },
  "171001": { city: "Shimla", state: "Himachal Pradesh" },
  "141001": { city: "Ludhiana", state: "Punjab" },
  "144001": { city: "Jalandhar", state: "Punjab" },
  "208001": { city: "Kanpur", state: "Uttar Pradesh" },
  "211001": { city: "Prayagraj", state: "Uttar Pradesh" },
  "221001": { city: "Varanasi", state: "Uttar Pradesh" },
  "250001": { city: "Meerut", state: "Uttar Pradesh" },
  "282001": { city: "Agra", state: "Uttar Pradesh" },
  "395001": { city: "Surat", state: "Gujarat" },
  "390001": { city: "Vadodara", state: "Gujarat" },
  "403001": { city: "Panaji", state: "Goa" },
  "492001": { city: "Raipur", state: "Chhattisgarh" },
};

const METRO_PREFIXES: Record<string, Place> = {
  "110": { city: "New Delhi", state: "Delhi" },
  "400": { city: "Mumbai", state: "Maharashtra" },
  "560": { city: "Bengaluru", state: "Karnataka" },
  "600": { city: "Chennai", state: "Tamil Nadu" },
  "700": { city: "Kolkata", state: "West Bengal" },
  "500": { city: "Hyderabad", state: "Telangana" },
  "411": { city: "Pune", state: "Maharashtra" },
  "380": { city: "Ahmedabad", state: "Gujarat" },
  "302": { city: "Jaipur", state: "Rajasthan" },
  "226": { city: "Lucknow", state: "Uttar Pradesh" },
  "122": { city: "Gurugram", state: "Haryana" },
  "201": { city: "Noida", state: "Uttar Pradesh" },
  "160": { city: "Chandigarh", state: "Chandigarh" },
  "781": { city: "Guwahati", state: "Assam" },
  "751": { city: "Bhubaneswar", state: "Odisha" },
  "695": { city: "Thiruvananthapuram", state: "Kerala" },
  "682": { city: "Kochi", state: "Kerala" },
  "440": { city: "Nagpur", state: "Maharashtra" },
  "452": { city: "Indore", state: "Madhya Pradesh" },
  "462": { city: "Bhopal", state: "Madhya Pradesh" },
  "800": { city: "Patna", state: "Bihar" },
  "834": { city: "Ranchi", state: "Jharkhand" },
  "248": { city: "Dehradun", state: "Uttarakhand" },
  "171": { city: "Shimla", state: "Himachal Pradesh" },
  "141": { city: "Ludhiana", state: "Punjab" },
  "144": { city: "Jalandhar", state: "Punjab" },
  "208": { city: "Kanpur", state: "Uttar Pradesh" },
  "211": { city: "Prayagraj", state: "Uttar Pradesh" },
  "221": { city: "Varanasi", state: "Uttar Pradesh" },
  "250": { city: "Meerut", state: "Uttar Pradesh" },
  "282": { city: "Agra", state: "Uttar Pradesh" },
  "395": { city: "Surat", state: "Gujarat" },
  "390": { city: "Vadodara", state: "Gujarat" },
  "403": { city: "Panaji", state: "Goa" },
  "492": { city: "Raipur", state: "Chhattisgarh" },
};

/** Pincodes in these areas are served through special logistics partners. */
const REMOTE_PREFIXES = ["744", "737", "79", "194", "193", "246"];

/** Two-digit ranges mapped to state names for a friendlier result card. */
const STATE_RANGES: Array<[number, number, string]> = [
  [11, 11, "Delhi"],
  [12, 13, "Haryana"],
  [14, 16, "Punjab"],
  [17, 17, "Himachal Pradesh"],
  [18, 19, "Jammu & Kashmir / Ladakh"],
  [20, 28, "Uttar Pradesh / Uttarakhand"],
  [30, 34, "Rajasthan"],
  [36, 39, "Gujarat"],
  [40, 44, "Maharashtra"],
  [45, 48, "Madhya Pradesh"],
  [49, 49, "Chhattisgarh"],
  [50, 50, "Telangana"],
  [51, 53, "Andhra Pradesh"],
  [56, 59, "Karnataka"],
  [60, 64, "Tamil Nadu"],
  [67, 69, "Kerala"],
  [70, 74, "West Bengal"],
  [75, 77, "Odisha"],
  [78, 78, "Assam"],
  [79, 79, "North East India"],
  [80, 83, "Bihar / Jharkhand"],
  [84, 85, "Bihar"],
];

export function normalizePincode(value: string): string {
  return (value || "").replace(/\D/g, "").slice(0, 6);
}

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-8][0-9]{5}$/.test(pincode);
}

function resolvePlace(pincode: string): Place | null {
  if (METRO_PLACES[pincode]) return METRO_PLACES[pincode];
  const prefix3 = pincode.slice(0, 3);
  if (METRO_PREFIXES[prefix3]) return METRO_PREFIXES[prefix3];
  const prefix2 = Number(pincode.slice(0, 2));
  const range = STATE_RANGES.find(([start, end]) => prefix2 >= start && prefix2 <= end);
  return range ? { city: "", state: range[2] } : null;
}

function isMetro(pincode: string): boolean {
  return Boolean(METRO_PLACES[pincode] || METRO_PREFIXES[pincode.slice(0, 3)]);
}

function isRemote(pincode: string): boolean {
  if (isMetro(pincode)) return false;
  return REMOTE_PREFIXES.some((prefix) => pincode.startsWith(prefix));
}

const NO_ASSEMBLY_PATTERN =
  /lamp|rug|carpet|mirror|cushion|curtain|vase|wall art|painting|clock|planter|decor|pillow|throw|bedsheet|mat|frame/i;
const ASSEMBLY_PATTERN =
  /sofa|sectional|table|chair|desk|bed|wardrobe|cabinet|door|shelf|almirah|dining|recliner|bench|drawer|console|sideboard|study|workstation|stool|ottoman/i;

export function productNeedsAssembly(productName?: string | null, categorySlug?: string | null): boolean {
  const text = `${productName || ""} ${categorySlug || ""}`.toLowerCase();
  if (NO_ASSEMBLY_PATTERN.test(text)) return false;
  if (
    ["seating", "tables", "computer", "beds", "bedroom", "office", "dining", "furniture", "storage"].includes(
      (categorySlug || "").toLowerCase()
    )
  ) {
    return true;
  }
  return ASSEMBLY_PATTERN.test(text);
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export function checkDeliveryServiceability(
  rawPincode: string,
  options: {
    productName?: string | null;
    categorySlug?: string | null;
    now?: Date;
  } = {}
): DeliveryCheckResult {
  const pincode = normalizePincode(rawPincode);
  const now = options.now || new Date();
  const needsAssembly = productNeedsAssembly(options.productName, options.categorySlug);

  const base: DeliveryCheckResult = {
    pincode,
    validFormat: isValidIndianPincode(pincode),
    serviceable: false,
    city: null,
    state: null,
    zone: "",
    remote: false,
    minDays: 0,
    maxDays: 0,
    deliveryEstimate: "",
    estimatedFrom: now.toISOString(),
    estimatedTo: now.toISOString(),
    estimatedFromLabel: "",
    estimatedToLabel: "",
    codAvailable: false,
    assemblyAvailable: false,
    assemblyStatus: needsAssembly ? "UNAVAILABLE" : "NOT_REQUIRED",
    assemblyLabel: "",
    message: "",
  };

  if (pincode.length !== 6) {
    return { ...base, message: "Please enter a valid 6-digit pincode." };
  }

  if (!base.validFormat) {
    return {
      ...base,
      assemblyLabel: needsAssembly ? "Not available at this pincode" : "Not required for this item",
      message: "Sorry, we currently do not deliver to this pincode. Try a nearby pincode or chat with us on WhatsApp.",
    };
  }

  const place = resolvePlace(pincode);
  const metro = isMetro(pincode);
  const remote = isRemote(pincode);

  const minDays = metro ? 3 : remote ? 7 : 5;
  const maxDays = metro ? 5 : remote ? 12 : 7;
  const fromDate = addDays(now, minDays);
  const toDate = addDays(now, maxDays);

  const assemblyStatus: AssemblyStatus = !needsAssembly ? "NOT_REQUIRED" : remote ? "UNAVAILABLE" : "FREE";
  const assemblyLabel =
    assemblyStatus === "FREE"
      ? "Free installation & assembly included"
      : assemblyStatus === "UNAVAILABLE"
      ? "Assembly not available at this pincode"
      : "Not required for this item";

  const zone = metro ? "Metro Express" : remote ? "Remote / Special Logistics" : "Standard Nationwide";

  return {
    ...base,
    serviceable: true,
    city: place?.city || null,
    state: place?.state || null,
    zone,
    remote,
    minDays,
    maxDays,
    deliveryEstimate: `${minDays}–${maxDays} days`,
    estimatedFrom: fromDate.toISOString(),
    estimatedTo: toDate.toISOString(),
    estimatedFromLabel: formatDay(fromDate),
    estimatedToLabel: formatDay(toDate),
    codAvailable: !remote,
    assemblyAvailable: assemblyStatus === "FREE",
    assemblyStatus,
    assemblyLabel,
    message: remote
      ? "Deliverable via special logistics. Cash on Delivery is unavailable — prepaid orders only."
      : "Great news! Delivery and easy returns are available at your pincode.",
  };
}
