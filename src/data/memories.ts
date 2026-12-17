import { MemoryRecord } from '../types/incident';

/**
 * Sample Hindsight memory bank records corresponding to confirmed/resolved incidents.
 * Clearly labeled as Sample Memory data until a live Hindsight backend is connected.
 */
export const INITIAL_MEMORIES: MemoryRecord[] = [
  {
    id: 'MEM-112',
    incidentId: 'INC-2416',
    title: 'Redis cluster eviction storm from missing TTL on search hydration',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'High',
    symptoms: [
      'Session lookup latency > 800ms and 42% cache miss ratio',
      'Redis used_memory at 100% maxmemory with volatile-lru eviction spikes',
    ],
    rootCause:
      'search-indexer v1.9.2 omitted EX=3600 on warm cache hydration keys (ac:v2:*), filling 14GB of shared Redis shard memory.',
    confirmedResolution:
      'Purged ac:v2:* keys, rolled back search-indexer to v1.9.1, and added mandatory Redis TTL linting in CI.',
    confidenceScore: 95,
    recallCount: 4,
    retainedAt: '2026-12-16T21:52:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-111',
    incidentId: 'INC-2415',
    title: 'ORM N+1 query regression after serializer refactor on /v2/orders',
    service: 'payments-api',
    category: 'Deployment Regression',
    severity: 'High',
    symptoms: [
      'p95 latency rose from 110ms to 1,940ms right after 25% canary rollout',
      '37 sequential SELECT * FROM order_items spans per request',
    ],
    rootCause:
      'Dynamic lazy relationship loading replaced selectinload(Order.line_items) in PR #884.',
    confirmedResolution:
      'Rolled back to v4.21.4 via ArgoCD and added automated SQL query-count ceiling tests.',
    confidenceScore: 97,
    recallCount: 6,
    retainedAt: '2026-12-16T15:58:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-110',
    incidentId: 'INC-2414',
    title: 'Asymmetric BGP transit MTU blackhole on edge-ingress POP-3',
    service: 'edge-ingress',
    category: 'Network Outage',
    severity: 'Critical',
    symptoms: [
      '14% TCP retransmission rate and TLS handshake resets in ap-south',
      'Packet loss starting at transit hop 6 in mtr traces',
    ],
    rootCause:
      'Transit ISP maintenance dropped jumbo frames (>1420 MTU) along backup BGP path without ICMP Fragmentation Needed.',
    confirmedResolution:
      'Drained POP-3 Anycast weights and clamped ingress TCP MSS to 1380.',
    confidenceScore: 91,
    recallCount: 2,
    retainedAt: '2026-12-15T19:15:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-109',
    incidentId: 'INC-2412',
    title: 'WAL replay replication lag triggered by unchunked ledger backfill',
    service: 'billing-ledger',
    category: 'Database Failure',
    severity: 'High',
    symptoms: [
      'Read replica lag exceeded 45 seconds on postgres-replica-02',
      'WAL generation rate spiked to 52 MB/s during reconciliation window',
    ],
    rootCause:
      'Single-transaction UPDATE touched 2.4M rows without batching or lag-aware throttling.',
    confirmedRootCause: undefined as never,
    confirmedResolution:
      'Paused backfill and refactored into 5k-row chunks with automatic replica-lag pause thresholds.',
    confidenceScore: 93,
    recallCount: 5,
    retainedAt: '2026-12-14T23:31:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  } as MemoryRecord,
  {
    id: 'MEM-108',
    incidentId: 'INC-2411',
    title: 'Head-of-line blocking in webhook dispatcher from dead tenant endpoints',
    service: 'notifications-svc',
    category: 'API Latency',
    severity: 'Medium',
    symptoms: [
      'Kafka consumer lag reached 85k messages on webhook.dispatch',
      '91% of worker concurrency tied up waiting on 6 failing hostnames',
    ],
    rootCause:
      'Shared async worker pool lacked per-tenant circuit breaking on TLS/5xx failures.',
    confirmedResolution:
      'Added per-tenant DLQ routing and 15-minute automatic circuit breaker after 5 consecutive failures.',
    confidenceScore: 90,
    recallCount: 3,
    retainedAt: '2026-12-14T10:05:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-107',
    incidentId: 'INC-2410',
    title: 'gRPC UNAUTHENTICATED failures from NTP clock skew on new AMIs',
    service: 'auth-gateway',
    category: 'Authentication',
    severity: 'High',
    symptoms: [
      'gRPC code 16 UNAUTHENTICATED citing token iat in the future',
      'timedatectl reported NTP synchronized: no on node group ng-compute-4',
    ],
    rootCause:
      'Hardened AMI disabled chronyd autostart, causing +42s drift while JWT validator had 0s leeway.',
    confirmedResolution:
      'Enabled chronyd systemd preset in AMI pipeline and configured 30s JWT clock-skew leeway.',
    confidenceScore: 96,
    recallCount: 7,
    retainedAt: '2026-12-13T16:52:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-106',
    incidentId: 'INC-2409',
    title: 'Helm ConfigMap key rename caused CrashLoopBackOff in checkout-worker',
    service: 'checkout-worker',
    category: 'Deployment Regression',
    severity: 'Critical',
    symptoms: [
      '100% of newly scheduled pods exited with code 1 (Pydantic ValidationError)',
      'Missing STRIPE_WEBHOOK_MODE env key after chart v3.8.0 rollout',
    ],
    rootCause:
      'Helm values.yaml renamed ConfigMap key without matching deployment envFrom schema.',
    confirmedResolution:
      'Rolled back Helm release to rev 41 and added helm-template schema validation in CI.',
    confidenceScore: 98,
    recallCount: 8,
    retainedAt: '2026-12-13T08:09:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-105',
    incidentId: 'INC-2408',
    title: 'Midnight cache stampede overwhelmed Postgres from synchronized expiry',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'High',
    symptoms: [
      'Origin Postgres CPU spiked from 18% to 97% at 00:00:04 UTC',
      'Redis cache hit ratio dropped from 99.1% to 11.4%',
    ],
    rootCause:
      'Catalog batch publish invalidated all featured keys simultaneously without singleflight coalescing.',
    confirmedResolution:
      'Added Redis singleflight mutex, 60s stale-while-revalidate, and +/-15% TTL jitter.',
    confidenceScore: 94,
    recallCount: 9,
    retainedAt: '2026-12-12T00:39:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-104',
    incidentId: 'INC-2407',
    title: 'CoreDNS CPU throttling & conntrack pressure on ndots:5 lookups',
    service: 'edge-ingress',
    category: 'Network Outage',
    severity: 'High',
    symptoms: [
      'Intermittent EAI_AGAIN / NXDOMAIN errors on internal gRPC calls',
      'conntrack table usage at 89% with CoreDNS p99 > 2.1s',
    ],
    rootCause:
      'NodeLocal DNSCache was disabled on new cluster pool, multiplying UDP DNS lookups by 5x.',
    confirmedResolution:
      'Enabled NodeLocal DNSCache DaemonSet, raised CoreDNS CPU to 500m, and lowered ndots to 2.',
    confidenceScore: 92,
    recallCount: 4,
    retainedAt: '2026-12-11T15:18:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-103',
    incidentId: 'INC-2406',
    title: 'PostgreSQL 40P01 deadlocks between refund handler & settlement cron',
    service: 'billing-ledger',
    category: 'Database Failure',
    severity: 'Medium',
    symptoms: [
      '4% of refund transactions aborted with SQLSTATE 40P01',
      'Deadlocks clustered during daily 17:30 UTC settlement window',
    ],
    rootCause:
      'Refund worker and settlement cron acquired locks on account_balances and ledger_entries in opposite order.',
    confirmedResolution:
      'Enforced canonical UUID-sorted lock order and exponential jitter retry for 40P01.',
    confidenceScore: 93,
    recallCount: 5,
    retainedAt: '2026-12-10T18:45:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-102',
    incidentId: 'INC-2405',
    title: 'Synchronous requests.post blocked FastAPI event loop during LLM spike',
    service: 'payments-api',
    category: 'API Latency',
    severity: 'Low',
    symptoms: [
      'Event loop lag reached 4,200ms and triggered gateway 504 timeouts',
      'Thread dumps showed workers parked inside urllib3 socket.recv',
    ],
    rootCause:
      'Blocking HTTP client used inside async triage route without timeout cap.',
    confirmedResolution:
      'Switched to async httpx client with 4.5s timeout and degraded fallback response.',
    confidenceScore: 89,
    recallCount: 3,
    retainedAt: '2026-12-10T10:42:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
  {
    id: 'MEM-101',
    incidentId: 'INC-2401',
    title: 'NAT Gateway SNAT port exhaustion from disabled HTTP keep-alive',
    service: 'notifications-svc',
    category: 'Network Outage',
    severity: 'Medium',
    symptoms: [
      'Outbound TCP SYN timeouts across AZ-2 during webhook bursts',
      'CloudWatch ErrorPortAllocation > 1,400/min and 98% sockets in TIME_WAIT',
    ],
    rootCause:
      'Outbound dispatcher opened fresh ephemeral TCP sockets per webhook request on single-EIP NAT Gateway.',
    confirmedResolution:
      'Enabled HTTP/1.1 keep-alive connection pooling and attached 2 additional Elastic IPs.',
    confidenceScore: 94,
    recallCount: 6,
    retainedAt: '2026-12-07T12:51:00Z',
    sourceLabel: 'Sample Memory',
    isDemo: true,
  },
];
