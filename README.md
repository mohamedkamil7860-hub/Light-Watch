# LightWatch – Azure Capstone Project

LightWatch is a static streetlight maintenance reporting application deployed on an Azure Ubuntu virtual machine. The project demonstrates application development, automated testing, infrastructure as code, CI/CD, monitoring, alerting and deployment recovery.

Application data is synthetic and stored in browser localStorage. No application backend or database is required.

## 1. Application Features

### V1
- Streetlight maintenance issue reporting.
- Duplicate active-report validation.
- Open and resolved report management.
- Filtering and persistent browser storage.
- Health and version endpoints.

### V2
- High, Medium and Low priority levels.
- Priority-based resolution deadlines.
- UTC ISO-format deadline handling.
- Input validation.
- Backward compatibility with V1 records.
- Application version 2.0.0.

## 2. Technology Stack

- Frontend: HTML, CSS and JavaScript.
- Testing: Node.js built-in test runner.
- Hosting: Nginx on Ubuntu.
- Cloud: Microsoft Azure.
- Infrastructure as Code: Terraform.
- CI/CD: GitHub Actions.
- Monitoring: Prometheus.
- HTTP monitoring: Prometheus Blackbox Exporter.
- Host monitoring: Node Exporter.
- Dashboards and alerting: Grafana.
- Deployment: Azure VM Run Command, Azure Blob Storage and managed identity.

## 3. Repository Structure

```text
Light-Watch/
├── .github/
│   └── workflows/
│       ├── ci-cd.yml
│       ├── deploy.yml
│       └── azure-oidc-check.yml
├── documentation/
│   ├── grafana/
│   │   ├── lightwatch-dashboard.json
│   │   └── alerts/
│   │       └── lightwatch-application-down.json
│   └── INCIDENT-REPORT.md
├── monitoring/
│   └── prometheus/
│       ├── prometheus.yml
│       └── blackbox.yml
├── scripts/
│   └── deploy.sh
├── site/
├── tests/
├── terraform/
└── README.md

