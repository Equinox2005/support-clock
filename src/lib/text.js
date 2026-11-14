// Listing text is messy: trademark signs, odd dashes, curly quotes and
// non-breaking spaces. Everything is matched against this cleaned form.
export function clean(text) {
  return String(text ?? '')
    .replace(/[®™©]|\((?:r|tm)\)/gi, ' ')
    .replace(/[‐-―−]/g, '-')
    .replace(/[“”″]/g, '"')
    .replace(/[‘’′]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export const lower = (text) => clean(text).toLowerCase();

// Words split the way model names are written: hyphens, plus signs and dots
// stay inside a token ("cb315-3h", "4+", "11.6").
export function tokens(text) {
  return lower(text)
    .split(/[\s,;:()[\]{}|"/!?*]+/)
    .map((t) => t.replace(/^[.'-]+|[.'-]+$/g, ''))
    .filter(Boolean);
}

// Accessory listings name a device without being one: "Case for iPhone 12",
// "Charger for HP Chromebook 14". `index` is where the device was found.
// "Laptop for Business" is still a laptop; "Hülle für iPhone 12" is a case,
// so the lead-ins cover the languages of the stores the extension runs on.
const LEAD_IN = /\b((for|für|pour|para|per)(?! (business|work|workstations?|school|students?|home|office|college|gaming|kids|everyday)\b)|fits|compatible with|works with)\b/;
const ACCESSORY = /\b(case|cases|cover|covers|screen protectors?|tempered glass|protectors?|skins?|decals?|sleeve|charger|charging cable|power adapter|ac adapter|stylus|keyboard cover|battery|replacement screen|lcd|digitizer|motherboard|heatsink|cooler|water ?block|backplate|bracket|riser|mount|holder|stand)\b/;

export function looksLikeAccessory(title, index) {
  const text = lower(title);
  const before = text.slice(0, Math.max(0, index));
  if (LEAD_IN.test(before)) return true;
  const storage = /\b\d+\s?(gb|tb)\b/.test(text);
  return ACCESSORY.test(text) && !storage;
}
