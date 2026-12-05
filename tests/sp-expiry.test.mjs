import test from "node:test";
import assert from "node:assert/strict";
import { evaluateServicePrincipalExpiries, classifyDaysRemaining } from "../src/expiryEvaluator.mjs";
import { buildTeamsDigest, dispatchExpiryAlerts } from "../src/alertDispatcher.mjs";
import { GraphClient } from "../src/graphClient.mjs";

test("classifyDaysRemaining maps exact SLA buckets", () => {
  assert.equal(classifyDaysRemaining(-2), "EXPIRED");
  assert.equal(classifyDaysRemaining(0), "CRITICAL");
  assert.equal(classifyDaysRemaining(7), "CRITICAL");
  assert.equal(classifyDaysRemaining(12), "HIGH");
  assert.equal(classifyDaysRemaining(29), "WARNING");
  assert.equal(classifyDaysRemaining(45), "OK");
});

test("evaluateServicePrincipalExpiries correlates Graph apps to ADO Service Connections", () => {
  const now = new Date("2026-12-05T00:00:00Z");
  const apps = [
    {
      appId: "AAA-111",
      displayName: "sp-prod-deploy",
      owners: [{ mail: "owner@contoso.com" }],
      passwordCredentials: [{ keyId: "k1", displayName: "rot-2026", endDateTime: "2026-12-10T00:00:00Z" }],
      keyCredentials: []
    },
    {
      appId: "BBB-222",
      displayName: "sp-healthy",
      passwordCredentials: [{ keyId: "k2", displayName: "long", endDateTime: "2027-06-01T00:00:00Z" }],
      keyCredentials: []
    }
  ];
  const adoConnections = [
    {
      project: "Payments",
      endpointName: "sc-prod-sub",
      scheme: "ServicePrincipal",
      servicePrincipalId: "aaa-111"
    }
  ];

  const report = evaluateServicePrincipalExpiries({ apps, adoConnections, warningDays: 30, now });
  assert.equal(report.summary.totalFindings, 1);
  assert.equal(report.summary.critical, 1);
  assert.equal(report.summary.impactedAdoConnections, 1);
  assert.equal(report.findings[0].impactedConnections[0].endpointName, "sc-prod-sub");
});

test("GraphClient paginates @odata.nextLink and dispatchExpiryAlerts sends Teams card", async () => {
  const mockFetch = async (url) => {
    if (url.includes("/oauth2/v2.0/token")) {
      return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
    }
    if (url.includes("page=2")) {
      return new Response(JSON.stringify({ value: [{ appId: "2", displayName: "App2" }] }), { status: 200 });
    }
    if (url.includes("/v1.0/applications")) {
      return new Response(
        JSON.stringify({
          value: [{ appId: "1", displayName: "App1" }],
          "@odata.nextLink": "https://graph.microsoft.com/v1.0/applications?page=2"
        }),
        { status: 200 }
      );
    }
    if (url.includes("teams.mock")) {
      return new Response("1", { status: 200 });
    }
    return new Response("Not Found", { status: 404 });
  };

  const graph = new GraphClient({ tenantId: "t1", clientId: "c1", clientSecret: "s1", fetchImpl: mockFetch });
  const apps = await graph.listApplicationsWithCredentials();
  assert.equal(apps.length, 2);

  const report = evaluateServicePrincipalExpiries({
    apps: [{ appId: "1", displayName: "App1", passwordCredentials: [{ keyId: "k", endDateTime: new Date(Date.now() + 2 * 86400000).toISOString() }] }],
    adoConnections: []
  });
  const card = buildTeamsDigest(report);
  assert.ok(card.sections[0].text.includes("App1"));

  const sent = await dispatchExpiryAlerts({ report, teamsWebhookUrl: "https://teams.mock/hook", fetchImpl: mockFetch });
  assert.equal(sent.sent, true);
});
