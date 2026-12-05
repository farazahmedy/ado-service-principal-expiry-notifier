/**
 * Microsoft Graph client with client_credentials auth and @odata.nextLink pagination.
 */
export class GraphClient {
  constructor({ tenantId, clientId, clientSecret, fetchImpl = fetch }) {
    this.tenantId = tenantId;
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.fetchImpl = fetchImpl;
  }

  async getAccessToken() {
    const tokenUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;
    const body = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials"
    });
    const res = await this.fetchImpl(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });
    if (!res.ok) throw new Error(`Entra token fetch failed (${res.status})`);
    const data = await res.json();
    return data.access_token;
  }

  async listApplicationsWithCredentials() {
    const token = await this.getAccessToken();
    let nextUrl =
      "https://graph.microsoft.com/v1.0/applications?$select=id,appId,displayName,passwordCredentials,keyCredentials&$expand=owners($select=userPrincipalName,mail)&$top=100";
    const apps = [];

    while (nextUrl) {
      const res = await this.fetchImpl(nextUrl, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
      });
      if (!res.ok) throw new Error(`Graph applications fetch failed (${res.status})`);
      const page = await res.json();
      apps.push(...(page.value || []));
      nextUrl = page["@odata.nextLink"] || null;
    }

    return apps;
  }
}
