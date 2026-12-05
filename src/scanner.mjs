import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GraphClient } from "./graphClient.mjs";
import { AdoEndpointClient } from "./adoEndpointClient.mjs";
import { evaluateServicePrincipalExpiries } from "./expiryEvaluator.mjs";
import { dispatchExpiryAlerts } from "./alertDispatcher.mjs";

const SAMPLE_APPS = [
  {
    appId: "11111111-1111-1111-1111-111111111111",
    displayName: "sp-ado-prod-aks-deploy",
    owners: [{ mail: "faraz@contoso.com" }],
    passwordCredentials: [{ keyId: "sec-1", displayName: "prod-2026", endDateTime: new Date(Date.now() + 4 * 86400000).toISOString() }],
    keyCredentials: []
  },
  {
    appId: "22222222-2222-2222-2222-222222222222",
    displayName: "sp-ado-staging-tf",
    owners: [{ userPrincipalName: "sre-team@contoso.com" }],
    passwordCredentials: [{ keyId: "sec-2", displayName: "tf-runner", endDateTime: new Date(Date.now() + 22 * 86400000).toISOString() }],
    keyCredentials: []
  }
];

const SAMPLE_CONNS = [
  {
    project: "EnterprisePlatform",
    endpointId: "ep-1",
    endpointName: "sc-azure-prod-aks",
    scheme: "ServicePrincipal",
    servicePrincipalId: "11111111-1111-1111-1111-111111111111"
  }
];

export async function runSpExpiryScan({
  tenantId,
  clientId,
  clientSecret,
  adoOrgUrl,
  adoPat,
  warningDays = 30,
  teamsWebhookUrl = "",
  outputDir = "./reports",
  sample = false
} = {}) {
  let apps = SAMPLE_APPS;
  let adoConnections = SAMPLE_CONNS;

  if (!sample && tenantId && clientId && clientSecret) {
    const graph = new GraphClient({ tenantId, clientId, clientSecret });
    apps = await graph.listApplicationsWithCredentials();
    if (adoOrgUrl && adoPat) {
      const ado = new AdoEndpointClient({ orgUrl: adoOrgUrl, pat: adoPat });
      adoConnections = await ado.listAllArmConnections();
    } else {
      adoConnections = [];
    }
  }

  const report = evaluateServicePrincipalExpiries({ apps, adoConnections, warningDays });
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, "sp-expiry-report.json"), JSON.stringify(report, null, 2));
  await dispatchExpiryAlerts({ report, teamsWebhookUrl });
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sample = process.argv.includes("--sample");
  const report = await runSpExpiryScan({
    tenantId: process.env.TENANT_ID,
    clientId: process.env.GRAPH_CLIENT_ID,
    clientSecret: process.env.GRAPH_CLIENT_SECRET,
    adoOrgUrl: process.env.ADO_ORG_URL,
    adoPat: process.env.ADO_PAT,
    warningDays: Number(process.env.WARNING_DAYS || 30),
    teamsWebhookUrl: process.env.TEAMS_WEBHOOK_URL,
    sample
  });
  console.log(`SP Expiry Scan complete: ${report.summary.totalFindings} expiring credentials (Critical=${report.summary.critical}, Warning=${report.summary.warning})`);
}
