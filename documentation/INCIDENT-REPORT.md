# LightWatch Incident and Recovery Report

## 1. Incident Overview

  Field                  Details
  ---------------------- ------------------------------------------------
  Project                LightWatch
  Environment            Azure Ubuntu virtual machine (`vm-lightwatch`)
  Monitoring stack       Prometheus, Blackbox Exporter, Grafana
  Notification channel   Gmail via Grafana SMTP
  Alert rule             `LightWatchApplicationDown`
  Alert folder           `LightWatch Alerts`
  Rule group             `lightwatch-monitoring`

**Incident type:** Application availability alert and recovery
verification.

**Purpose:** Document the end-to-end monitoring test, including alert
detection, email notification, application health verification, alert
recovery, and recovery email delivery.

## 2. Monitoring Configuration

The Grafana alert rule uses the following Prometheus query:

``` promql
min_over_time(probe_success{job="lightwatch-blackbox"}[2m])
```

The alert condition is:

``` text
IS BELOW 0.5
```

Interpretation:

-   `probe_success = 1`: the HTTP health probe succeeded.
-   `probe_success = 0`: the HTTP health probe failed.
-   A value below `0.5` satisfies the alert condition.

The query directly represents the availability probe result. The earlier
expression `1 - min_over_time(...)` was replaced because the direct
probe value is clearer when used with the `IS BELOW 0.5` condition.

## 3. Incident Detection and Notification

During the monitoring test:

1.  The Grafana alert rule entered the **Firing** state.
2.  A firing notification was delivered to the configured Gmail inbox.
3.  This confirmed that the Grafana alert notification path was working.

The exact incident start time, duration, and underlying cause were not
recorded in the available test evidence and are therefore not asserted
in this report.

## 4. Application Recovery Verification

The application health endpoint was checked on the Azure virtual machine
using:

``` bash
curl -s http://127.0.0.1/health.json
```

Observed response:

``` json
{"status":"ok","service":"lightwatch"}
```

This confirmed that the health endpoint was responding with an `ok`
status at the time of the check.

## 5. Prometheus Recovery Verification

The Blackbox probe was checked through the Prometheus HTTP API:

``` bash
curl -s 'http://127.0.0.1:9090/api/v1/query?query=probe_success%7Bjob%3D%22lightwatch-blackbox%22%7D' \
| python3 -m json.tool
```

The returned sample had:

``` text
job      = lightwatch-blackbox
instance = http://127.0.0.1/health.json
value    = 1
```

A probe value of `1` confirmed a successful HTTP health check.

## 6. Alert Recovery and Resolved Notification

After the alert query was corrected to:

``` promql
min_over_time(probe_success{job="lightwatch-blackbox"}[2m])
```

with the condition **IS BELOW 0.5**, Grafana displayed the alert in the
**Normal** state.

A recovery/resolved email was subsequently received in Gmail.

This verified both notification outcomes:

-   Firing notification: received.
-   Recovery/resolved notification: received.

## 7. Evidence Checklist

Save screenshots or other supporting evidence in:

``` text
documentation/incident-evidence/
```

Recommended evidence:

-   [ ] Grafana alert rule showing its query and condition.
-   [ ] Grafana alert showing the **Firing** state.
-   [ ] Gmail firing notification.
-   [ ] Terminal output showing the healthy application endpoint.
-   [ ] Prometheus query output showing `probe_success = 1`.
-   [ ] Grafana alert showing the **Normal** state.
-   [ ] Gmail recovery/resolved notification.

Only mark an evidence item complete after its screenshot or supporting
record has actually been saved.

## 8. Outcome

**Result: Successful alert and recovery notification test.**

The test verified that:

1.  Grafana can evaluate the LightWatch availability alert.
2.  A firing notification can be delivered to Gmail.
3.  The application health endpoint can return a healthy status.
4.  Prometheus can report a successful Blackbox probe.
5.  Grafana can return the alert to Normal after the query and condition
    are aligned with the probe result.
6.  A recovery/resolved notification can be delivered to Gmail.

## 9. Follow-up Actions

-   Preserve the screenshots and supporting evidence in
    `documentation/incident-evidence/`.
-   Review and complete the incident evidence checklist.
-   Perform and document a controlled deployment rollback exercise as a
    separate project task.
-   Verify Terraform infrastructure evidence and document the final
    project architecture and workflow.

## 9. Report Notes

This report records the outputs and outcomes confirmed during the
LightWatch project conversation. It does not claim a verified root
cause, exact outage duration, or exact incident timestamp because those
details were not provided.

---

## 10. Controlled Production Rollback Exercise

**Date:** 30 December 2026  
**Rollback time:** 18:28:39 UTC  
**Environment:** Azure production VM (`vm-lightwatch`)

### 10.1 Rollback Details

A controlled rollback was performed to verify the release management and recovery process.

| Item | Value |
|---|---|
| Previous production version | 2.0.0 |
| Previous production commit | b63d1c0ba8f939e39f07f37dcea9e74015de469d |
| Restored version | 1.0.0 |
| Restored commit | 5aa068019028c2b8118a668d3f2f6c05023911e3 |
| Rollback result | SUCCESS |

The current release symlink was switched to the previous validated release. The former production release was preserved as the new previous release.

### 10.2 Post-Rollback Verification

| Verification | Observed result |
|---|---|
| Application homepage | HTTP 200 |
| app.js | HTTP 200 |
| logic.js | HTTP 200 |
| styles.css | HTTP 200 |
| version.json | HTTP 200 |
| health.json | HTTP 200 |
| Application health | OK |
| Nginx service | Active |
| Prometheus Blackbox target | UP |
| Prometheus Node Exporter target | UP |
| Prometheus server target | UP |
| Blackbox probe_success | 1 |
| Blackbox HTTP status | 200 |
| Grafana application alert | Normal |

### 10.3 Deployment Log Evidence

The Azure VM deployment log recorded:

`2026-12-30T18:28:39Z manual-rollback from=/var/www/lightwatch/releases/b63d1c0ba8f9-github-52709037074-1 to=/var/www/lightwatch/releases/5aa068019028-first-deployment-20261229 status=SUCCESS`

### 10.4 Outcome

The controlled rollback completed successfully. The previous application version was restored, all tested application endpoints returned HTTP 200, and monitoring continued to report the application as healthy.

Grafana showed the LightWatchApplicationDown alert in the Normal state after rollback verification.

Both release directories were preserved, allowing the newer release to remain available for a future forward deployment or recovery exercise.

