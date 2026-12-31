# LightWatch: Azure Capstone Project

LightWatch is a streetlight maintenance reporting application deployed on an Azure Ubuntu virtual machine. It demonstrates application development, automated testing, infrastructure as code, CI/CD, cloud deployment, monitoring, alerting, and deployment recovery.

Application data is synthetic and stored in browser `localStorage`. No application backend or database is required.

## 1. Application Features

### V1
- Streetlight maintenance issue reporting.
- Duplicate active-report validation.
- Open and resolved report management.
- Filtering and persistent browser storage.
- Health and version endpoints.

### V2
- High, Medium, and Low priority levels.
- Priority-based resolution deadlines.
- UTC ISO-format deadline handling.
- Input validation.
- Backward compatibility with V1 records.
- Application version 2.0.0.

## 2. Technology Stack

| Area | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Testing | Node.js built-in test runner |
| Hosting | Nginx on Ubuntu |
| Cloud | Microsoft Azure |
| Infrastructure as Code | Terraform |
| CI/CD | GitHub Actions |
| Monitoring | Prometheus |
| HTTP Monitoring | Blackbox Exporter |
| Host Monitoring | Node Exporter |
| Dashboards and Alerting | Grafana |
| Email Testing | Mailpit |
| Containers | Docker and Docker Compose |
| Deployment | Azure VM Run Command, Azure Blob Storage, Managed Identity |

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
├── docker/
│   └── grafana-compose.yml
├── scripts/
│   └── deploy.sh
├── site/
├── tests/
├── terraform/
└── README.md
```

## 4. Cloud Deployment

The application is hosted on an Azure Ubuntu virtual machine.

Deployment components:
- Azure Virtual Machine running Ubuntu.
- Nginx serving the application.
- Azure Blob Storage for deployment artifacts.
- Managed Identity for secure Azure resource access.
- GitHub Actions for automated CI/CD.
- Terraform for infrastructure management.

## 5. Monitoring Architecture

LightWatch uses Prometheus and Grafana to monitor application availability and infrastructure health.

### Monitoring components

**Prometheus**
- Collects monitoring metrics.
- Evaluates configured alerting expressions.
- Scrapes configured monitoring targets.

**Blackbox Exporter**
- Checks application HTTP availability.
- Monitors the application health endpoint.
- Exposes `probe_success` metrics.

**Node Exporter**
- Collects Ubuntu host metrics.
- Provides system-level monitoring information.

**Grafana**
- Connects to Prometheus as its data source.
- Displays the LightWatch monitoring dashboard.
- Provides alert rules and notification management.

### Grafana dashboard

The LightWatch dashboard contains 11 working panels.

The dashboard configuration is maintained at:

`documentation/grafana/lightwatch-dashboard.json`

The dashboard uses Prometheus as its metrics data source.

## 6. Alerting and Email Notifications

LightWatch includes an application availability alert.

**Alert name:** `LightWatchApplicationDown`

**Prometheus expression:**

```promql
min_over_time(probe_success{job="lightwatch-blackbox"}[2m])
```

The alert evaluates application availability and triggers when the configured condition remains below its threshold.

### Email notification configuration

Grafana uses an email contact point:

`LightWatch-Email-Alerts`

The alert rule is linked to this contact point.

### Mailpit testing

Mailpit is used as a local SMTP testing service.

| Component | Address |
|---|---|
| Grafana | `http://localhost:3001` |
| Mailpit Web UI | `http://localhost:8025` |
| Mailpit SMTP | `sre-mail:1025` |

A Grafana test notification was successfully captured by Mailpit on 31 December 2026.

**Important:** Mailpit captures messages locally. This verifies the local SMTP notification path, not delivery to an external Gmail inbox.

## 7. Grafana Docker Configuration

The Grafana deployment definition is maintained at:

`docker/grafana-compose.yml`

It defines:
- Grafana container.
- Persistent Grafana data volume.
- Grafana SMTP environment configuration.
- Existing monitoring network connections.
- Automatic container restart policy.

The Compose configuration was validated successfully.

### Validate the Compose configuration

```bash
docker compose -f docker/grafana-compose.yml config -q
```

The current deployment uses an existing Docker volume named `shop-app_grafana_data` and external networks.

**Deployment caution:** Review the existing container, volume, and network configuration before applying Compose changes. Do not remove the existing Grafana data volume.

## 8. Testing and Verification

The project includes automated application tests and operational verification.

Verification areas:
- Application health endpoint.
- Application version endpoint.
- Automated test execution.
- Nginx service health.
- Prometheus target availability.
- Blackbox HTTP probing.
- Node Exporter metrics.
- Grafana datasource connectivity.
- Grafana dashboard panels.
- Alert rule configuration.
- Mailpit email capture.

## 9. CI/CD

GitHub Actions automates the project workflow.

Typical pipeline stages:
1. Checkout source code.
2. Install required dependencies.
3. Execute automated tests.
4. Validate deployment prerequisites.
5. Deploy application artifacts to the Azure VM.
6. Verify application availability.

Workflow definitions are maintained in `.github/workflows/`.

## 10. Security and Reliability

The project follows several operational practices:
- Managed Identity for supported Azure access.
- GitHub secrets for deployment credentials.
- Environment-based configuration for SMTP.
- Persistent Grafana data volume.
- Health endpoint verification.
- Deployment recovery procedures.
- Separation of monitoring and application services.

Never commit access keys, passwords, API tokens, or other credentials to the repository.

## 11. Current Project Status

Verified project milestones:
- Application V1 and V2 implementation.
- Azure Ubuntu deployment.
- CI/CD workflow configuration.
- Prometheus monitoring.
- Blackbox and Node Exporter monitoring.
- Grafana Prometheus datasource connection.
- 11 working Grafana dashboard panels.
- Application availability alert.
- Email contact point linked to the alert.
- Successful Grafana test notification capture in Mailpit.
- Grafana Compose configuration committed to GitHub.

The Grafana SMTP persistence migration is complete and verified.

Completed migration verification:
- Grafana 13.4.0 running successfully on port 3001.
- SMTP configuration persisted through Docker Compose environment variables.
- Existing Grafana data volume preserved: shop-app_grafana_data.
- All 11 dashboard panels retained after container recreation and restart.
- LightWatchApplicationDown alert rule remains active.
- LightWatch-Email-Alerts contact point remains linked to the alert rule.
- Grafana test notification successfully received by Mailpit.
- Grafana health and database verified after container restart.
- Offline Grafana data backup created and integrity checked.
- Docker restart policy verified as unless-stopped.

The local Mailpit test confirms SMTP notification delivery to the test mailbox, not external Gmail delivery.

## 12. Repository

GitHub: https://github.com/mohamedkamil7860-hub/Light-Watch

---

**Project:** LightWatch
**Platform:** Microsoft Azure
**Monitoring:** Prometheus and Grafana
**Automation:** GitHub Actions
**Containerization:** Docker