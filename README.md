# 🔐 Near-Expiry Service Principal & ADO Service Connection Notifier

[![Microsoft Entra ID](https://img.shields.io/badge/Microsoft_Entra_ID-0078D4?style=for-the-badge&logo=microsoftazure&logoColor=white)](https://learn.microsoft.com/en-us/entra/identity-platform/)
[![Azure DevOps](https://img.shields.io/badge/ADO_Service_Connections-0078D4?style=for-the-badge&logo=azure-devops&logoColor=white)](https://azure.microsoft.com/en-us/products/devops/)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

Proactive CI/CD governance engine that prevents unexpected `AADSTS7000215` / `AADSTS7000222` production deployment outages by scanning **Microsoft Entra ID (Azure AD) App Registrations & Service Principals** (Client Secrets + Certificates) and **correlating each expiring App ID directly to the Azure DevOps Projects and Service Connections** that depend on it.

---

## 📚 Architecture & Knowledge Documentation

| Document | Purpose |
| :--- | :--- |
| **[docs/HLD.md](./docs/HLD.md)** | High-Level Design — Microsoft Graph + ADO Service Endpoint correlation architecture, OIDC migration path, RBAC |
| **[docs/LLD.md](./docs/LLD.md)** | Low-Level Design — Graph `/applications` & ADO `/_apis/serviceendpoint/endpoints` contracts, SLA windows, deduplication |
| **[docs/THEORY.md](./docs/THEORY.md)** | Deep-Dive Theory & Knowledge Base — App Registration vs Service Principal, Secrets vs Certificates vs Workload Identity Federation (OIDC) |

---

## 🏗️ System Architecture Overview

```mermaid
flowchart LR
    CRON["Daily Scheduled Pipeline<br/>(06:00 UTC)"] --> SCAN["SP Expiry Scanner<br/>(src/scanner.mjs)"]
    SCAN -->|1. List passwordCredentials & keyCredentials| GRAPH["Microsoft Graph API<br/>(/v1.0/applications)"]
    SCAN -->|2. Map AppId -> ADO Service Connections| ADO["ADO Service Endpoint API<br/>(_apis/serviceendpoint/endpoints)"]
    GRAPH --> CORR["Correlation & SLA Evaluator<br/>(<=7d CRIT, <=15d HIGH, <=30d WARN)"]
    ADO --> CORR
    CORR --> ALERT["Owner Email / Teams / ServiceNow Alert"]
```

---

## 📁 Repository Structure

```text
ado-service-principal-expiry-notifier/
├── docs/
│   ├── HLD.md
│   ├── LLD.md
│   └── THEORY.md
├── src/
│   ├── graphClient.mjs                    # Entra ID token acquisition & Graph /applications pagination
│   ├── adoEndpointClient.mjs              # ADO Projects & Service Connections AppId mapper
│   ├── expiryEvaluator.mjs                # Tiered SLA classification (EXPIRED, <=7d, <=15d, <=30d)
│   ├── alertDispatcher.mjs                # Teams Adaptive Card & summary payload builder
│   └── scanner.mjs                        # End-to-end orchestrator + sample mode
├── scripts/
│   └── Audit-ServicePrincipalExpiry.ps1   # Az / Graph PowerShell audit companion script
├── pipelines/
│   ├── scheduled-sp-expiry-scan.yml       # Daily scheduled ADO audit pipeline
│   └── terraform-deploy.yml               # Multi-stage Terraform Validate/Plan/Apply pipeline
├── infra/
│   ├── versions.tf
│   ├── variables.tf
│   ├── main.tf                            # Managed Identity + Key Vault + Container App Cron Job
│   ├── outputs.tf
│   └── terraform.tfvars.example
├── tests/
│   └── sp-expiry.test.mjs
├── .env.example
├── .gitignore
└── package.json
```

---

## 🚀 Quickstart

```bash
npm test
node src/scanner.mjs --sample

# Provision Managed Identity, Key Vault & Daily Scanner Job via Terraform
cd infra && cp terraform.tfvars.example terraform.tfvars && terraform init && terraform apply
```
