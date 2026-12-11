export const money = (n: number, opts: { decimals?: boolean; sign?: boolean } = {}) => {
  const value = Number.isFinite(n) ? n : 0;
  const decimals = opts.decimals ? 2 : 0;
  const formatted = new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(value));
  const prefix = value < 0 ? "-" : opts.sign && value > 0 ? "+" : "";
  return `${prefix}${formatted}`;
};

export const rs = (n: number, opts: { decimals?: boolean } = {}) =>
  `${n < 0 ? "-" : ""}Rs ${money(Math.abs(n), opts)}`;

export const compact = (n: number) => {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 10000000) return `${sign}${(abs / 10000000).toFixed(2).replace(/\.00$/, "")} Cr`;
  if (abs >= 100000) return `${sign}${(abs / 100000).toFixed(2).replace(/\.00$/, "")} Lac`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${sign}${Math.round(abs)}`;
};

const localISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const todayISO = () => localISO(new Date());

export const fmtDate = (iso: string, style: "short" | "long" = "short") => {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  if (style === "long") {
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  }
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
};

export const daysBetween = (a: string, b: string) => {
  const d1 = new Date(`${a.slice(0, 10)}T00:00:00`).getTime();
  const d2 = new Date(`${b.slice(0, 10)}T00:00:00`).getTime();
  return Math.round((d2 - d1) / 86400000);
};

export const addDays = (iso: string, days: number) => {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const d = new Date(year, month - 1, day);
  d.setDate(d.getDate() + days);
  return localISO(d);
};

export const monthStart = (iso = todayISO()) => `${iso.slice(0, 7)}-01`;

export const initials = (name: string) =>
  name
    .replace(/[^a-zA-Z0-9\u0600-\u06FF ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
