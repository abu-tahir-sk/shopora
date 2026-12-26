/**
 * Extracts comparable furniture specifications from the free-form product
 * description (which can be plain text, key: value rows or markdown tables).
 * Falls back to sensible inference from the description/variants so the
 * comparison table is always useful, even for legacy products.
 */

export interface ProductSpecs {
  material: string;
  dimensions: string;
  warranty: string;
  color: string;
  size: string;
  raw: Record<string, string>;
}

type VariantLike = { color?: string | null; size?: string | null } | null | undefined;

function tidy(value: string): string {
  return value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function parseKeyValues(description?: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!description) return result;

  for (const rawLine of description.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    // Markdown table row: | Key | Value |
    if (line.startsWith("|") && line.endsWith("|")) {
      if (/^\|(\s*[-:]+\s*\|)+$/.test(line)) continue;
      const cells = line
        .split("|")
        .slice(1, -1)
        .map((cell) => tidy(cell));
      if (cells.length >= 2 && cells[0]) {
        result[cells[0].toLowerCase()] = cells.slice(1).join(" | ");
      }
      continue;
    }

    // Bullet "Key: Value" or plain "Key: Value"
    const cleaned = line.replace(/^[-*•+]\s+/, "");
    const match = cleaned.match(/^([A-Za-z0-9\s()/&.-]{2,32})\s*:\s*(.+)$/);
    if (match && !/^https?/i.test(match[2])) {
      const key = match[1].trim().toLowerCase();
      if (!result[key]) result[key] = tidy(match[2]);
    }
  }

  return result;
}

function findValue(map: Record<string, string>, keys: string[]): string | null {
  for (const [key, value] of Object.entries(map)) {
    if (keys.some((needle) => key.includes(needle)) && value) {
      return value;
    }
  }
  return null;
}

const MATERIAL_PATTERNS: RegExp[] = [
  /solid\s+(?:european\s+)?(?:oak|wood|teak|walnut|sheesham|mango|pine|rosewood|mahogany)/i,
  /sintered\s+stone/i,
  /engineered\s+wood/i,
  /boucl[eé](?:\s+fabric)?/i,
  /premium\s+textured\s+linen/i,
  /natural\s+linen/i,
  /hand[\s-]?woven\s+wool/i,
  /honed\s+marble/i,
  /blackened\s+steel/i,
  /hand[\s-]?thrown\s+ceramic/i,
  /solid\s+wood/i,
  /\b(?:oak|teak|walnut|sheesham|mango|mahogany|pine|rosewood)\b/i,
  /\b(?:marble|granite|sintered\s+stone|ceramic|terracotta|glass|brass|aluminium|aluminum|steel|iron|metal|rattan|cane|jute|cotton|velvet|leather|linen|boucl[eé]|wool|velvet|plywood|mdf)\b/i,
];

function inferMaterial(description?: string | null): string {
  if (!description) return "—";
  const found: string[] = [];
  for (const pattern of MATERIAL_PATTERNS) {
    const match = description.match(pattern);
    if (match) {
      const label = tidy(match[0]).replace(/^(?:premium|natural|hand[\s-]?woven|hand[\s-]?thrown)\s+/i, (prefix) => {
        const cleaned = prefix.trim().toLowerCase();
        if (cleaned.startsWith("natural")) return "Natural ";
        if (cleaned.startsWith("premium")) return "Premium ";
        if (cleaned.includes("woven")) return "Hand-woven ";
        if (cleaned.includes("thrown")) return "Hand-thrown ";
        return "";
      });
      const normalised = label.charAt(0).toUpperCase() + label.slice(1);
      if (normalised && !found.some((f) => f.toLowerCase() === normalised.toLowerCase())) {
        found.push(normalised);
      }
    }
    if (found.length >= 2) break;
  }
  if (found.length === 0) return "—";
  // If a generic word is already part of a specific phrase, avoid duplicates
  return found
    .filter((item, index, arr) => !arr.some((other, j) => j !== index && other.toLowerCase().includes(item.toLowerCase())))
    .join(", ");
}

function parseDimensions(description?: string | null, map?: Record<string, string>): string {
  const explicit = map
    ? findValue(map, ["dimension", "size (", "measurement", "product size", "overall dimension"])
    : null;
  if (explicit) return explicit;

  if (description) {
    const wdh = description.match(
      /(\d+(?:\.\d+)?)\s*(?:cm|mm|in|inch)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:cm|mm|in|inch)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(cm|mm|in|inch)?/i
    );
    if (wdh) {
      const unit = wdh[4] || "cm";
      return `${wdh[1]} × ${wdh[2]} × ${wdh[3]} ${unit} (W × D × H)`;
    }

    const width = description.match(/\bwidth\s*[:\-]\s*([^\n,;]+)/i);
    const depth = description.match(/\bdepth\s*[:\-]\s*([^\n,;]+)/i);
    const height = description.match(/\bheight\s*[:\-]\s*([^\n,;]+)/i);
    if (width || depth || height) {
      const parts = [
        width ? `W ${tidy(width[1])}` : null,
        depth ? `D ${tidy(depth[1])}` : null,
        height ? `H ${tidy(height[1])}` : null,
      ].filter(Boolean);
      return parts.join(" × ");
    }
  }

  return "";
}

function inferWarranty(description?: string | null, map?: Record<string, string>): string {
  const explicit = map ? findValue(map, ["warranty", "guarantee"]) : null;
  if (explicit) return explicit;

  const match = description?.match(/(\d+)\s*(?:year|yrs?)\s*(?:manufacturer\s+)?(?:warranty|guarantee)/i);
  if (match) return `${match[1]} Year Warranty`;

  return "2 Year Warranty";
}

function inferColor(description?: string | null, variants?: VariantLike[]): string {
  const variantColors = Array.from(
    new Set((variants || []).map((variant) => (variant?.color || "").trim()).filter(Boolean))
  );
  if (variantColors.length > 0) return variantColors.join(", ");

  if (description) {
    const colorWords = [
      "oatmeal",
      "charcoal",
      "ivory",
      "cream",
      "beige",
      "white",
      "black",
      "brown",
      "walnut",
      "natural",
      "amber",
      "grey",
      "gray",
      "navy",
      "blue",
      "green",
      "olive",
      "mustard",
      "terracotta",
      "rust",
      "gold",
      "brass",
      "blush",
      "pink",
      "maroon",
      "wenge",
      "teak",
    ];
    const found = colorWords.filter((word) => new RegExp(`\\b${word}\\b`, "i").test(description));
    if (found.length > 0) {
      return found
        .filter((color, index, arr) => {
          if (color === "gray" && arr.includes("grey")) return false;
          if (color === "teak" && arr.includes("teak") && description.toLowerCase().includes("teak wood")) return false;
          return true;
        })
        .map((color) => color.charAt(0).toUpperCase() + color.slice(1))
        .slice(0, 2)
        .join(", ");
    }
  }

  return "—";
}

function inferSize(description?: string | null, variants?: VariantLike[]): string {
  const variantSizes = Array.from(
    new Set((variants || []).map((variant) => (variant?.size || "").trim()).filter(Boolean))
  );
  if (variantSizes.length > 0) return variantSizes.join(", ");

  if (description) {
    const match = description.match(/\b(seats?\s+\w+|\d+\s*[- ]?seater|king|queen|single|double|standard)\b/i);
    if (match) return tidy(match[1]).replace(/\b\w/g, (char) => char.toUpperCase());
  }

  return "—";
}

export function extractProductSpecs(
  product: {
    description?: string | null;
    variants?: VariantLike[];
  } = {}
): ProductSpecs {
  const map = parseKeyValues(product.description);
  const material = findValue(map, ["material", "upholstery", "finish", "frame", "primary material"]) || inferMaterial(product.description);
  const dimensions = parseDimensions(product.description, map) || "—";
  const warranty = inferWarranty(product.description, map);
  const color = findValue(map, ["color", "colour", "finish"]) || inferColor(product.description, product.variants);
  const size = findValue(map, ["size", "seating capacity", "configuration"]) || inferSize(product.description, product.variants);

  return {
    material: material || "—",
    dimensions: dimensions || "—",
    warranty,
    color,
    size,
    raw: map,
  };
}

export function formatSpecValue(value: string | null | undefined): string {
  const cleaned = (value || "").trim();
  return cleaned && cleaned !== "—" ? cleaned : "—";
}
