# LightWatch Operations and Reliability

## 1. Availability SLO

Availability objective: **99% over a rolling 30-day period**.

- Measurement: successful Blackbox HTTP health probes.
- Prometheus metric: `probe_success{job="lightwatch-blackbox"}`.
- Success value: `1`.
- Failure value: `0`.
- Error budget: 1% of the measurement window.
- Equivalent 30-day error budget: 7 hours and 12 minutes.

This is a target, not a claim of demonstrated 30-day compliance. Confirm that the full measurement window is available before reporting SLO attainment.

### Availability query

```promql
avg_over_time(probe_success{job="lightwatch-blackbox"}[30d]) * 100
