import { production } from "./registry";
import evidence from "../content/evidence.json";
import { solutions } from "../content/sales";
export const availableSystems = production
  ? solutions.filter(([key]) => (evidence.systems as string[]).includes(key))
  : solutions;
export const liveLeads =
  production &&
  evidence.callbackVerified &&
  availableSystems.length > 0 &&
  process.env.POITOU_LEADS_ENABLED === "true";
