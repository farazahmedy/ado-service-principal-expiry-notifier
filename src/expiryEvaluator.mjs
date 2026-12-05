/**
 * Evaluates secret and certificate expiration windows and correlates impacted ADO Service Connections.
 */
export function classifyDaysRemaining(daysRemaining) {
  if (daysRemaining < 0) return "EXPIRED";
  if (daysRemaining <= 7) return "CRITICAL";
  if (daysRemaining <= 15) return "HIGH";
  if (daysRemaining <= 30) return "WARNING";
  return "OK";
}

export function evaluateServicePrincipalExpiries({ apps = [], adoConnections = [], warningDays = 30, now = new Date() }) {
  const connsByAppId = new Map();
  for (const conn of adoConnections) {
    if (!conn.servicePrincipalId) continue;
    const key = conn.servicePrincipalId.toLowerCase();
    if (!connsByAppId.has(key)) connsByAppId.set(key, []);
    connsByAppId.get(key).push(conn);
  }

  const findings = [];
  const msPerDay = 86400000;

  for (const app of apps) {
    const appId = (app.appId || "").toLowerCase();
    const impactedConnections = connsByAppId.get(appId) || [];
    const owners = (app.owners || []).map((o) => o.mail || o.userPrincipalName).filter(Boolean);

    const credentials = [
      ...(app.passwordCredentials || []).map((c) => ({ ...c, credentialType: "Secret" })),
      ...(app.keyCredentials || []).map((c) => ({ ...c, credentialType: "Certificate" }))
    ];

    for (const cred of credentials) {
      if (!cred.endDateTime) continue;
      const endMs = Date.parse(cred.endDateTime);
      const daysRemaining = Math.floor((endMs - now.getTime()) / msPerDay);
      if (daysRemaining > warningDays) continue;

      const severity = classifyDaysRemaining(daysRemaining);
      const allOidc =
        impactedConnections.length > 0 &&
        impactedConnections.every((c) => c.scheme === "WorkloadIdentityFederation");

      findings.push({
        appId: app.appId,
        appDisplayName: app.displayName,
        credentialType: cred.credentialType,
        credentialName: cred.displayName || cred.keyId,
        keyId: cred.keyId,
        endDateTime: cred.endDateTime,
        daysRemaining,
        severity,
        owners,
        impactedConnections,
        oidcMigrated: allOidc
      });
    }
  }

  findings.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return {
    scannedAt: now.toISOString(),
    warningWindowDays: warningDays,
    summary: {
      totalFindings: findings.length,
      expired: findings.filter((f) => f.severity === "EXPIRED").length,
      critical: findings.filter((f) => f.severity === "CRITICAL").length,
      high: findings.filter((f) => f.severity === "HIGH").length,
      warning: findings.filter((f) => f.severity === "WARNING").length,
      impactedAdoConnections: findings.reduce((sum, f) => sum + f.impactedConnections.length, 0)
    },
    findings
  };
}
