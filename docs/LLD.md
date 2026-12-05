# Low-Level Design (LLD): Near-Expiry Service Principal Notifications

## 1. Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant Cron as Daily ADO Cron
    participant Scan as scanner.mjs
    participant Graph as Microsoft Graph v1.0
    participant ADO as ADO Service Endpoint API
    participant Eval as expiryEvaluator.mjs
    participant Chat as Teams Webhook

    Cron->>Scan: Trigger scan (warningWindowDays=30)
    Scan->>Graph: POST /{tenant}/oauth2/v2.0/token (client_credentials)
    Graph-->>Scan: access_token
    Scan->>Graph: GET /v1.0/applications?$select=id,appId,displayName,passwordCredentials,keyCredentials&$expand=owners
    Graph-->>Scan: Paginated App Registrations (@odata.nextLink)
    Scan->>ADO: GET /_apis/projects?api-version=7.1
    ADO-->>Scan: Project list
    loop For each Project
        Scan->>ADO: GET /{project}/_apis/serviceendpoint/endpoints?type=azurerm&api-version=7.1
        ADO-->>Scan: Service Connections (authorization.parameters.serviceprincipalid, scheme)
    end
    Scan->>Eval: correlateAndEvaluate(apps, endpoints, now)
    Eval-->>Scan: Expiring credentials joined with ADO Service Connections + OIDC flag
    Scan->>Chat: POST Adaptive Card digest (if critical/high/warning > 0)
```

---

## 2. Correlation Key & Data Model
- **Join Key**: `application.appId.toLowerCase() === serviceEndpoint.authorization?.parameters?.serviceprincipalid?.toLowerCase()`
- **Workload Identity Federation (OIDC) Detection**: If `endpoint.authorization.scheme === 'WorkloadIdentityFederation'`, the Service Connection uses passwordless OIDC tokens instead of a static secret and is flagged `oidcMigrated: true`.

### Output Record Schema
```json
{
  "appId": "11111111-2222-3333-4444-555555555555",
  "appDisplayName": "sp-ado-prod-deploy",
  "credentialType": "Secret",
  "credentialName": "ado-2026-rotation",
  "keyId": "aaaa-bbbb",
  "endDateTime": "2026-12-12T00:00:00Z",
  "daysRemaining": 7,
  "severity": "CRITICAL",
  "owners": ["platform-sre@contoso.com"],
  "impactedServiceConnections": [
    { "project": "CoreInfra", "endpointName": "sc-azure-prod", "scheme": "ServicePrincipal" }
  ]
}
```
