/**
 * Lists Azure DevOps projects and ARM Service Connections to map App IDs to impacted pipelines.
 */
export class AdoEndpointClient {
  constructor({ orgUrl, pat, fetchImpl = fetch }) {
    this.orgUrl = orgUrl.replace(/\/+$/, "");
    this.authHeader = `Basic ${Buffer.from(`:${pat}`).toString("base64")}`;
    this.fetchImpl = fetchImpl;
  }

  async listProjects() {
    const res = await this.fetchImpl(`${this.orgUrl}/_apis/projects?api-version=7.1`, {
      headers: { Authorization: this.authHeader, Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`ADO projects fetch failed (${res.status})`);
    const data = await res.json();
    return data?.value || [];
  }

  async listArmServiceConnections(projectName) {
    const url = `${this.orgUrl}/${encodeURIComponent(projectName)}/_apis/serviceendpoint/endpoints?type=azurerm&api-version=7.1`;
    const res = await this.fetchImpl(url, {
      headers: { Authorization: this.authHeader, Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`ADO service connections fetch failed for ${projectName} (${res.status})`);
    const data = await res.json();
    return (data?.value || []).map((ep) => ({
      project: projectName,
      endpointId: ep.id,
      endpointName: ep.name,
      scheme: ep.authorization?.scheme || "ServicePrincipal",
      servicePrincipalId: (ep.authorization?.parameters?.serviceprincipalid || "").toLowerCase(),
      subscriptionName: ep.data?.subscriptionName || ""
    }));
  }

  async listAllArmConnections() {
    const projects = await this.listProjects();
    const all = [];
    for (const p of projects) {
      const conns = await this.listArmServiceConnections(p.name);
      all.push(...conns);
    }
    return all;
  }
}
