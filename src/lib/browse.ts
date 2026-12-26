import type { MenuItem } from "./canteen";

const SYNONYMS = [
  ["chips", "crisps", "lays", "kurkure", "bingo"],
  ["juice", "maaza", "frooti", "slice"],
  ["cool drink", "soft drink", "soda", "pepsi", "coke", "sprite", "7up", "fanta"],
  ["coffee", "cappuccino"],
  ["tea", "chai"],
];

export function matches(item: MenuItem, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const text = ` ${item.name} ${item.category} ${item.keywords ?? ""} ${item.outlet === "smart" ? "smart canteen" : "kcet canteen"} `.toLowerCase();
  const group = SYNONYMS.find((g) => g.includes(q)) ?? [q];
  // Word-start match, so "tea" does not match "steamed".
  return group.some((word) => text.includes(` ${word}`));
}

/** Most sold first, from real orders; alphabetical when nothing has sold. */
export function byPopularity(items: MenuItem[]) {
  return [...items].sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0) || a.name.localeCompare(b.name));
}
