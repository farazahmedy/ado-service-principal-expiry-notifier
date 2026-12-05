# High-Level Design (HLD): Near-Expiry Service Principal Notifications

## 1. Problem Statement
In enterprise Azure DevOps environments, hundreds of pipelines deploy via **Azure Resource Manager (ARM) Service Connections** backed by Entra ID Service Principal secrets (`12–24 month` lifetime). When a secret expires silently, every deployment pipeline fails with `AADSTS7000215` or `AADSTS7000222` — often during a critical release window.

Knowing only that an Entra App secret expires soon isn't enough: platform teams need to know **which Azure DevOps projects, service connections, and app owners are impacted**.

---

## 2. System Architecture

```mermaid
flowchart TB
    subgraph Identity["Microsoft Entra ID"]
        APPS["App Registrations<br/>(passwordCredentials & keyCredentials)"]
        OWN["App Owners<br/>(mail / userPrincipalName)"]
    end

    subgraph ADO["Azure DevOps Organization"]
        PROJ["Projects List"]
        CONN["ARM Service Connections<br/>(data.subscriptionId, authorization.parameters.serviceprincipalid)"]
    end

    subgraph Scanner["Expiry Governance Engine"]
        GC["graphClient.mjs"]
        AC["adoEndpointClient.mjs"]
        EV["expiryEvaluator.mjs<br/>Correlation + SLA Buckets"]
        DISP["alertDispatcher.mjs"]
        APPS --> GC --> EV
        OWN --> GC
        PROJ --> AC --> EV
        CONN --> AC
        EV --> DISP
    end

    DISP --> TEAMS["MS Teams / Slack"]
    DISP --> RPT["JSON / Markdown Audit Artifact"]
```

---

## 3. SLA Escalation Tiers
| Tier | Days Remaining | Action |
| :--- | :---: | :--- |
| `EXPIRED` | `< 0` | Immediate P1 alert to Platform SRE + App Owner; flag broken ADO Service Connections |
| `CRITICAL` | `0 – 7` | Daily alert to Teams + Owner; recommend urgent rotation or OIDC conversion |
| `HIGH` | `8 – 15` | Twice-weekly alert to Owner & Project Lead |
| `WARNING` | `16 – 30` | Weekly heads-up notice with self-service rotation / Workload Identity Federation guide |

---

## 4. Security Model
- Read-only permissions only:
  - Microsoft Graph: `Application.Read.All` (Application permission via Managed Identity / Federated Credential).
  - Azure DevOps: `Service Connections (Read)` (`vso.serviceendpoint`).
- The scanner **never** reads actual secret values (Microsoft Graph only returns `hint`, `keyId`, `startDateTime`, and `endDateTime`).
