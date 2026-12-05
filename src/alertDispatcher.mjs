export function buildTeamsDigest(report) {
  const s = report.summary;
  const topLines = report.findings.slice(0, 10).map((f) => {
    const conns = f.impactedConnections.map((c) => `${c.project}/${c.endpointName}`).join(", ") || "No ADO ARM link";
    return `- **[${f.severity}]** \`${f.appDisplayName}\` (${f.credentialType}: ${f.credentialName}) — **${f.daysRemaining}d** remaining | ADO: ${conns}`;
  });

  return {
    "@type": "MessageCard",
    "@context": "http://schema.org/extensions",
    themeColor: s.expired > 0 || s.critical > 0 ? "D13438" : "FF8C00",
    summary: `Service Principal Expiry Audit: ${s.totalFindings} expiring credentials`,
    sections: [
      {
        activityTitle: `🔐 Near-Expiry Service Principal Audit (${s.totalFindings} Findings)`,
        activitySubtitle: `Expired: ${s.expired} | Critical (<=7d): ${s.critical} | High (<=15d): ${s.high} | Warning (<=30d): ${s.warning}`,
        text: topLines.join("\n") || "All monitored Service Principal credentials are healthy.",
        markdown: true
      }
    ]
  };
}

export async function dispatchExpiryAlerts({ report, teamsWebhookUrl, fetchImpl = fetch }) {
  if (!teamsWebhookUrl || report.findings.length === 0) {
    return { sent: false, reason: report.findings.length === 0 ? "no_findings" : "no_webhook" };
  }
  const card = buildTeamsDigest(report);
  const res = await fetchImpl(teamsWebhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card)
  });
  return { sent: res.ok, status: res.status };
}
