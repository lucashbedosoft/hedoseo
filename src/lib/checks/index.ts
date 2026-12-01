import { crawlabilityChecks } from "./crawlability";
import { indexabilityChecks } from "./indexability";
import { linkChecks } from "./links";
import { mobileChecks } from "./mobile";
import { onpageChecks } from "./onpage";
import { performanceChecks } from "./performance";
import { securityChecks } from "./security";
import { statusChecks } from "./status";
import { structuredDataChecks } from "./structured-data";
import { aiSearchChecks } from "./ai-search";
import { assetChecks } from "./assets";
import { contentChecks } from "./content";
import { indexingExtraChecks } from "./indexing-extra";
import { linksExtraChecks } from "./links-extra";
import { pageSpeedChecks } from "./pagespeed";
import { schemaChecks } from "./schema";
import { siteStructureChecks } from "./site-structure";
import { socialA11ySecurityChecks } from "./social-a11y-security";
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
  // ampliação v2
  ...siteStructureChecks,
  ...indexingExtraChecks,
  ...contentChecks,
  ...linksExtraChecks,
  ...assetChecks,
  ...socialA11ySecurityChecks,
  ...schemaChecks,
  ...aiSearchChecks,
  ...pageSpeedChecks,
];

/** Checks que dependem do Google PageSpeed (só rodam quando a API responde). */
export const PAGESPEED_CHECK_IDS = new Set(pageSpeedChecks.map((c) => c.id));

export { defineCheck, ENGINE_VERSION, type Check, type CheckContext } from "./types";
