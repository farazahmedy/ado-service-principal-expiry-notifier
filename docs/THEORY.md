# Knowledge & Theory Guide: Service Principals, Secret Expiry & OIDC Federation

## 1. Application Object vs. Service Principal Object in Microsoft Entra ID
A very common Azure architecture interview question:
- **App Registration (`Application` object)**: The global blueprint/definition of an app in your home tenant. **Client secrets (`passwordCredentials`) and certificates (`keyCredentials`) are stored here** (though certs/secrets can also appear on a Service Principal for SAML/enterprise apps).
- **Service Principal (`servicePrincipal` object)**: The local tenant instance of that app to which **Azure RBAC roles** (`Contributor`, `User Access Administrator`) are assigned.
- **Link**: Both share the same `appId` (Client ID), while having different `id` (Object IDs).

---

## 2. Why Secrets Expire and Why Certificates Are Only Slightly Better
- **Client Secrets**: Symmetric passwords stored in Entra ID and copied into Azure DevOps Service Connections. Maximum recommended lifetime in enterprise security policies (CIS / NIST) is `90–365 days`. If rotated in Entra without updating ADO, pipelines break immediately.
- **Certificates**: Asymmetric public/private key pairs. Harder to leak, but still expire and require Key Vault + ADO synchronization.
- **Workload Identity Federation (OIDC) — The Strategic Cure**:
  - Azure DevOps acts as an OpenID Connect (OIDC) Identity Provider (`vstoken.dev.azure.com/...`).
  - Entra ID trusts a **Federated Identity Credential** bound to `(organization, project, serviceConnectionName)`.
  - At runtime, ADO exchanges a short-lived signed JWT (`~10 min` TTL) for an Entra access token. **There is NO client secret to expire or rotate!**

---

## 3. Why Correlating Entra ID with ADO Service Connections Matters
An organization might have 500 App Registrations in Entra ID, only 40 of which power CI/CD pipelines. Scanning Entra ID alone spams engineers with irrelevant alerts. Joining `appId` against `_apis/serviceendpoint/endpoints` tells you:
1. Exact **ADO Project** and **Service Connection Name**.
2. Whether the Service Connection is still on `ServicePrincipal` (secret) vs `WorkloadIdentityFederation` (OIDC).

---

## 4. Architect & Interview Q&A
1. **Q: Why does `AADSTS7000215` vs `AADSTS7000222` happen?**
   - **A**: `AADSTS7000215` means an invalid client secret was provided (often wrong secret value or secret ID passed instead of value); `AADSTS7000222` explicitly means the secret is **expired**.
2. **Q: How do you handle multi-page Microsoft Graph results?**
   - **A**: Always follow `@odata.nextLink` until `undefined`; large enterprise tenants have > 100 App Registrations (default Graph page size).
3. **Q: What happens when a dual-secret zero-downtime rotation is performed?**
   - **A**: You add Secret B in Entra ID (while Secret A is still active), update ADO Service Connection to Secret B, verify a pipeline run, and only then delete Secret A.
