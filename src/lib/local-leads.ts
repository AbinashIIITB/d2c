import fs from "node:fs";
import path from "node:path";
import type { SheetLead } from "./google-sheets";

export type Lead = SheetLead & {
  category?: string;
  formType?: string;
  course?: string;
  college?: string;
  exam?: string;
  created_at?: string;
};

const developmentFile = path.join(process.cwd(), "src", "data", "leads-store.local.json");
const legacyFile = path.join(process.cwd(), "src", "data", "leads-store.json");

export function readLocalLeads(): Lead[] {
  if (process.env.NODE_ENV === "production") return [];
  const source = fs.existsSync(developmentFile) ? developmentFile : legacyFile;
  if (!fs.existsSync(source)) return [];
  const { leads } = JSON.parse(fs.readFileSync(source, "utf8"));
  return Array.isArray(leads) ? leads : [];
}

export function writeLocalLeads(leads: Lead[]) {
  if (process.env.NODE_ENV === "production") throw new Error("Local storage is available only in development.");
  const temporaryFile = developmentFile + ".tmp";
  fs.writeFileSync(temporaryFile, JSON.stringify({ leads }, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temporaryFile, developmentFile);
}
