# LightWatch: Azure Capstone Project

LightWatch is an Azure-hosted application and monitoring solution designed to demonstrate cloud deployment, CI/CD automation, infrastructure management, application observability, alerting and operational reliability.

## 1. Application Features

### V1

- Initial LightWatch application implementation.
- Application health and version endpoints.
- Basic application functionality.
- Frontend and backend integration.

### V2

- Enhanced application functionality.
- Shared reporting API.
- Improved frontend and backend integration.
- Health and version verification.
- Automated deployment artifact validation.

## 2. Technology Stack

| Category | Technology |
|---|---|
| Cloud platform | Microsoft Azure |
| Operating system | Ubuntu Linux |
| Web server | Nginx |
| Application backend | Python |
| Frontend | HTML, CSS and JavaScript |
| Infrastructure as Code | Terraform |
| CI/CD | GitHub Actions |
| Monitoring | Prometheus |
| Synthetic monitoring | Blackbox Exporter |
| Infrastructure metrics | Node Exporter |
| Visualization | Grafana |
| Containers | Docker |
| SMTP testing | Mailpit |
| Version control | Git and GitHub |

## 3. Repository Structure

```text
LightWatch_GitHub_Application_V1/
├── .github/
│   └── workflows/
│       ├── ci-cd.yml
│       ├── azure-oidc-check.yml
│       └── deploy.yml
├── backend/
├── site/
├── docker/
├── monitoring/
│   ├── prometheus/
│   │   ├── prometheus.yml
│   │   └── blackbox.yml
│   └── grafana/
│       └── grafana.ini
├── documentation/
│   ├── grafana/
│   │   ├── lightwatch-dashboard.json
│   │   └── alerts/
│   │       └── lightwatch-application-down.json
│   └── incident-evidence/
├── scripts/
│   └── deploy.sh
├── terraform/
├── README.md
└── requirements.txt
```

## 4. Cloud Deployment

LightWatch is deployed on a Microsoft Azure Ubuntu virtual machine.

**Azure deployment details:**

- Resource group: `RG-Birlasoft19`
- Virtual machine: `vm-lightwatch`
- Region: `centralindia`
- Operating system: Ubuntu Linux
- Web server: Nginx
- Application HTTPS endpoint: `https://20.192.23.57`

### Application endpoints

| Endpoint | Purpose |
|---|---|
| `/` | LightWatch application |
| `/health.json` | Application health verification |
| `/version.json` | Application version and commit information |

### Health verification

```bash
curl -fsS https://20.192.23.57/health.json
```

### Version verification

```bash
curl -fsS https://20.192.23.57/version.json
```

Expected health response:

```json
{
  "status": "ok",
  "service": "lightwatch"
}
```

The deployment process uses GitHub Actions and a deployment script to transfer and validate application artifacts.

## 5. Monitoring Architecture

LightWatch uses Prometheus and Grafana to monitor application availability and infrastructure health.

### Monitoring components

**Prometheus**

- Collects monitoring metrics.
- Evaluates configured monitoring expressions.
- Scrapes configured monitoring targets.
- Provides metrics to Grafana.

**Blackbox Exporter**

- Checks application HTTP availability.
- Monitors the application health endpoint.
- Exposes `probe_success` metrics.
- Measures HTTP probe duration.

**Node Exporter**

- Collects Ubuntu host metrics.
- Provides system-level monitoring information.
- Exposes CPU, memory, disk and network metrics.

**Grafana**

- Connects to Prometheus as its data source.
- Displays the LightWatch monitoring dashboard.
- Provides alert rules and notification management.
- Visualizes application availability and infrastructure metrics.

### Grafana dashboard

The LightWatch dashboard contains 11 working panels.

Dashboard configuration:

`documentation/grafana/lightwatch-dashboard.json`

The dashboard uses Prometheus as its metrics data source.

Dashboard monitoring includes:

- Application availability.
- Ubuntu CPU usage.
- Ubuntu memory usage.
- Root disk usage.
- Network traffic.
- Website response time.
- Availability history.
- Error budget information.
- Additional operational metrics.

## 6. Alerting and Email Notifications

LightWatch includes an application availability alert managed through Grafana.

**Alert name:** `LightWatchApplicationDown`

**Alert configuration:**

`documentation/grafana/alerts/lightwatch-application-down.json`

**PromQL expression:**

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

### Alerting implementation note

The application availability alert is Grafana-managed.

Prometheus currently reports no native rule groups. Therefore, the Grafana alert must not be described as a Prometheus-native alert rule.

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

The current deployment uses an existing Docker volume named:

`shop-app_grafana_data`

It also uses external networks.

**Deployment caution:** Review the existing container, volume and network configuration before applying Compose changes. Do not remove the existing Grafana data volume.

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
- Grafana alert rule configuration.
- Mailpit email capture.
- Deployment health verification.

### Prometheus availability query

```promql
probe_success{job="lightwatch-blackbox"}
```

Expected healthy value:

```text
1
```

### Prometheus latency query

```promql
probe_duration_seconds{job="lightwatch-blackbox"}
```

This returns the HTTP health-probe duration in seconds.

### P95 latency query

```promql
quantile_over_time(
  0.95,
  probe_duration_seconds{job="lightwatch-blackbox"}[5m]
) * 1000
```

The result is expressed in milliseconds.

## 9. CI/CD

GitHub Actions automates the project workflow.

Typical pipeline stages:

1. Checkout source code.
2. Install required dependencies.
3. Execute automated tests.
4. Validate deployment prerequisites.
5. Build and validate deployment artifacts.
6. Deploy application artifacts to the Azure VM.
7. Verify application availability.

Workflow definitions are maintained in:

`.github/workflows/`

### Deployment automation

The deployment script is maintained at:

`scripts/deploy.sh`

Deployment safeguards include:

- Artifact validation.
- SHA256 checksum verification.
- Release staging.
- Deployment metadata verification.
- Atomic release switching.
- Application health verification.
- Automatic rollback when deployment fails after switching releases and a previous release is available.

## 10. Security and Reliability

The project follows several operational practices:

- Managed Identity for supported Azure access.
- GitHub secrets for deployment credentials.
- Environment-based configuration for SMTP.
- Persistent Grafana data volume.
- Health endpoint verification.
- Deployment recovery procedures.
- Separation of monitoring and application services.
- Restricted SSH access.
- Secure HTTPS application access.

Never commit access keys, passwords, API tokens, private keys or other credentials to the repository.

### Network security

The Azure Network Security Group is configured to allow required application traffic.

- SSH: restricted to the approved administrator IP.
- HTTP: port 80.
- HTTPS: port 443.

Review network rules regularly and keep administrative access restricted.

## 11. Service Level Objective and Error Budget

### Availability objective

LightWatch defines an availability target of:

**99% availability over a rolling 30-day period.**

The availability objective is measured using successful Blackbox HTTP health probes.

| Metric | Target |
|---|---|
| Availability SLO | 99% |
| Error budget | 1% |
| Measurement window | Rolling 30 days |
| Monitoring metric | `probe_success` |
| Healthy probe value | 1 |
| Failed probe value | 0 |

The equivalent 30-day error budget is approximately 7 hours and 12 minutes.

### Availability calculation

The following PromQL query calculates availability over 30 days:

```promql
avg_over_time(probe_success{job="lightwatch-blackbox"}[30d]) * 100
```

### Error budget remaining

The following query calculates the percentage of the 1% error budget remaining:

```promql
clamp_min(
  100 * (1 - (1 - avg_over_time(probe_success{job="lightwatch-blackbox"}[30d])) / 0.01),
  0
)
```

Interpretation:

- 100% means no error budget has been consumed.
- 50% means half of the error budget has been consumed.
- 0% means the error budget is exhausted.

A complete 30-day measurement window is required before reporting 30-day SLO compliance.

A shorter monitoring history must not be treated as proof of 30-day compliance.

## 12. Latency Monitoring

Blackbox Exporter measures HTTP health-endpoint response time.

The following PromQL query calculates p95 latency over five minutes in milliseconds:

```promql
quantile_over_time(
  0.95,
  probe_duration_seconds{job="lightwatch-blackbox"}[5m]
) * 1000
```

A successful verification on 1 January 2027 recorded:

- Probe result: successful.
- `probe_success`: 1.
- Probe duration: approximately 16.3 ms.

This is synthetic health-endpoint latency, not full application transaction latency.

## 13. Incident Response and Rollback

When an application availability alert fires:

1. Check the Grafana availability and latency panels.
2. Query `probe_success{job="lightwatch-blackbox"}` in Prometheus.
3. Check the VM services: Nginx, Prometheus, Blackbox Exporter and Node Exporter.
4. Check the application health endpoint.
5. Review recent GitHub Actions deployment results.
6. Identify whether a recent deployment caused the incident.
7. Follow the deployment recovery procedure if required.
8. Verify the health endpoint and monitoring probe after recovery.
9. Record the incident, timestamps, cause and resolution.

### Automatic deployment rollback

`scripts/deploy.sh` contains automatic rollback logic.

If deployment fails after the release switch and a previous release is available, the script attempts to restore the previous release.

The deployment process also records the deployment status and release information in its log.

### Post-recovery health check

```bash
curl -fsS https://20.192.23.57/health.json
```

Do not manually change the active release symlink unless following an approved recovery procedure.

## 14. Architecture Diagram

```mermaid
flowchart TD
    U[Users] --> N[Nginx HTTPS]
    N --> A[LightWatch Application]
    A --> H[Health Endpoint]
    H --> B[Blackbox Exporter]
    B --> P[Prometheus]
    NE[Node Exporter] --> P
    P --> G[Grafana Dashboard]
    G --> AL[Grafana Availability Alert]
    AL --> MP[Mailpit SMTP Test]
    GH[GitHub Actions CI/CD] --> VM[Azure Ubuntu VM]
    VM --> N
```

## 15. Cloud Governance and Cost Controls

Recommended Azure governance checks:

- Review VM, disk, public IP and storage resources in Azure Cost Management.
- Create a monthly budget.
- Configure budget notifications at 50%, 80% and 100%.
- Review resource usage regularly.
- Remove only resources confirmed to be unused.
- Restrict SSH access to the approved administrator IP.
- Keep HTTP and HTTPS access limited to required services.
- Review resource tags and ownership.
- Review costs after deployment changes.

These are governance recommendations. Do not report budget alerts as configured until they have been created and verified.

### Safe teardown procedure

The production VM currently hosts the application and monitoring services.

Before any teardown:

1. Obtain explicit approval.
2. Confirm the application is no longer required.
3. Back up application data and Grafana data.
4. Preserve deployment and monitoring evidence.
5. Identify dependent resources and shared networks.
6. Review the Terraform plan.
7. Confirm the exact resources that would be removed.

Never run `terraform destroy` against the active environment as a routine cleanup step.

## 16. Evidence and Documentation

Store genuine screenshots and incident records in:

`documentation/incident-evidence/`

Recommended evidence:

- Successful application health endpoint.
- Successful Prometheus targets.
- Blackbox availability and latency.
- Grafana dashboard panels.
- Grafana alert rule and contact point.
- Mailpit test notification.
- GitHub Actions successful deployment.
- Deployment rollback implementation.
- Azure resource and cost-management configuration.

Do not include credentials, access tokens or private keys in screenshots or evidence files.

Do not create simulated screenshots or claim unperformed tests as completed.

## 17. Current Project Status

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
- Application health endpoint verification.
- Blackbox availability verification.
- HTTP probe latency verification.
- Deployment automatic rollback implementation.

### Grafana SMTP persistence migration

The Grafana SMTP persistence migration is complete and verified.

Completed migration verification:

- Grafana 13.4.0 running successfully on port 3001.
- SMTP configuration persisted through Docker Compose environment variables.
- Existing Grafana data volume preserved: `shop-app_grafana_data`.
- All 11 dashboard panels retained after container recreation and restart.
- `LightWatchApplicationDown` alert rule remains active.
- `LightWatch-Email-Alerts` contact point remains linked to the alert rule.
- Grafana test notification successfully received by Mailpit.
- Grafana health and database verified after container restart.
- Offline Grafana data backup created and integrity checked.
- Docker restart policy verified as `unless-stopped`.

The local Mailpit test confirms SMTP notification delivery to the test mailbox, not external Gmail delivery.

The 99% availability objective is defined, but 30-day compliance must be confirmed using a complete monitoring window.

Azure budget alerts and actual cost-governance settings must be verified separately before marking them complete.

## 18. Repository

GitHub:

https://github.com/mohamedkamil7860-hub/Light-Watch

---

**Project:** LightWatch
**Platform:** Microsoft Azure
**Monitoring:** Prometheus and Grafana
**Automation:** GitHub Actions
**Containerization:** Docker
**Infrastructure as Code:** Terraform