import { crawlabilityChecks } from "./crawlability";
import { indexabilityChecks } from "./indexability";
import { linkChecks } from "./links";
import { mobileChecks } from "./mobile";
import { onpageChecks } from "./onpage";
import { performanceChecks } from "./performance";
import { securityChecks } from "./security";
import { statusChecks } from "./status";
import { structuredDataChecks } from "./structured-data";
import type { Check } from "./types";

/** Registro de todos os checks. Para adicionar um, crie o arquivo e inclua aqui. */
export const ALL_CHECKS: Check[] = [
  ...statusChecks,
  ...crawlabilityChecks,
  ...indexabilityChecks,
  ...onpageChecks,
  ...linkChecks,
  ...performanceChecks,
  ...structuredDataChecks,
  ...securityChecks,
  ...mobileChecks,
];

export { defineCheck, type Check, type CheckContext } from "./types";
