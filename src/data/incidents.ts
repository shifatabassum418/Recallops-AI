import { Incident, IncidentCategory, IncidentSeverity } from '../types/incident';

export const SERVICES: string[] = [
  'payments-api',
  'postgres-primary',
  'auth-gateway',
  'checkout-worker',
  'edge-ingress',
  'redis-cluster',
  'search-indexer',
  'notifications-svc',
  'billing-ledger',
];

export const CATEGORIES: IncidentCategory[] = [
  'Database Failure',
  'API Latency',
  'Authentication',
  'Deployment Regression',
  'Network Outage',
  'Cache Failure',
];

export const SEVERITIES: IncidentSeverity[] = ['Critical', 'High', 'Medium', 'Low'];

/**
 * Shared synthetic dataset of 18 software incidents for Demo Mode.
 * Structured to mirror a future FastAPI / Postgres / Hindsight backend response.
 */
export const INITIAL_INCIDENTS: Incident[] = [
  {
    id: 'INC-2418',
    title: 'Primary Postgres connection pool exhaustion during checkout surge',
    description:
      'Checkout API began returning 503 Service Unavailable with "FATAL: remaining connection slots are reserved for non-replication superuser connections". Active idle-in-transaction connections spiked from 45 to 300 within 4 minutes.',
    service: 'postgres-primary',
    category: 'Database Failure',
    severity: 'Critical',
    status: 'Open',
    createdAt: '2026-12-17T06:40:00Z',
    resolvedAt: null,
    resolutionMinutes: null,
    suspectedRootCause:
      'Unbounded Prisma/PgBouncer transaction hold triggered by retry storm from checkout-worker v2.14.',
    confirmedRootCause: null,
    verifiedResolution: null,
    evidence: [
      'pg_stat_activity shows 214 sessions stuck in idle in transaction > 90s',
      'PgBouncer queue depth exceeded 450 waiting clients at 06:38 UTC',
      'checkout-worker retry rate jumped 8.4x right after inventory lock timeout',
    ],
    tags: ['postgres', 'pgbouncer', 'connection-pool', 'checkout'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-17T06:40:00Z',
        actor: 'PagerDuty Alert',
        action: 'Incident Triggered',
        detail: '5xx error rate crossed 12% threshold on payments-api & checkout-worker.',
      },
      {
        timestamp: '2026-12-17T06:42:00Z',
        actor: 'RecallOps Demo Engine',
        action: 'Prior Pattern Matched',
        detail: 'Matched 91% similarity to sample memory MEM-104 (PgBouncer idle transaction leak).',
      },
    ],
  },
  {
    id: 'INC-2417',
    title: 'OAuth2 JWKS verification timeout causing login failures',
    description:
      'Users attempting SSO login receive HTTP 401/504 after 5000ms. Auth gateway logs show repeated timeouts fetching remote JWKS keyset on cold workers.',
    service: 'auth-gateway',
    category: 'Authentication',
    severity: 'Critical',
    status: 'Investigating',
    createdAt: '2026-12-17T04:15:00Z',
    resolvedAt: null,
    resolutionMinutes: null,
    suspectedRootCause:
      'In-memory JWKS cache TTL expired simultaneously across pods while upstream IdP rate-limited uncached key fetches.',
    confirmedRootCause: null,
    verifiedResolution: null,
    evidence: [
      'auth-gateway p99 latency jumped from 34ms to 5,020ms at 04:12 UTC',
      'Upstream IdP returned HTTP 429 on /.well-known/jwks.json',
      'Zero stale-while-revalidate fallback configured in token verifier',
    ],
    tags: ['oauth2', 'jwks', 'sso', 'rate-limit'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-17T04:15:00Z',
        actor: 'Synthetic Probe',
        action: 'Incident Triggered',
        detail: 'US-East & EU-West login probes failed 3 consecutive checks.',
      },
      {
        timestamp: '2026-12-17T04:21:00Z',
        actor: 'On-Call SRE',
        action: 'Investigation Started',
        detail: 'Captured thread dump and outbound HTTP trace from auth-gateway-7f9b.',
      },
    ],
  },
  {
    id: 'INC-2416',
    title: 'Redis cluster eviction storm degrading session lookups',
    description:
      'Session middleware latency spiked to 850ms with 42% cache miss rate. Redis memory hit maxmemory limit causing volatile-lru evictions.',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-16T21:10:00Z',
    resolvedAt: '2026-12-16T21:52:00Z',
    resolutionMinutes: 42,
    suspectedRootCause:
      'Unbounded search autocomplete keys written without TTL by search-indexer v1.9.2.',
    confirmedRootCause:
      'search-indexer v1.9.2 omitted EX=3600 on warm cache hydration keys, consuming 14GB of shared Redis shard memory.',
    verifiedResolution:
      'Flushed prefix ac:v2:*, rolled back search-indexer to v1.9.1, and enforced Redis keyspace TTL policy check in CI.',
    evidence: [
      'INFO memory used_memory_human reached 16.00G / 16.00G',
      'evicted_keys counter incremented by 94,000/min',
      'Keyspace scan showed 68% memory owned by ac:v2:* prefix with TTL=-1',
    ],
    tags: ['redis', 'cache-eviction', 'ttl', 'oom'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-16T21:10:00Z',
        actor: 'Prometheus Alert',
        action: 'Incident Triggered',
        detail: 'Redis eviction rate > 10k keys/min for 5 minutes.',
      },
      {
        timestamp: '2026-12-16T21:35:00Z',
        actor: 'On-Call SRE',
        action: 'Mitigation Applied',
        detail: 'Purged unbounded autocomplete keys and restored session hit rate to 98.7%.',
      },
      {
        timestamp: '2026-12-16T21:52:00Z',
        actor: 'RecallOps Demo Memory',
        action: 'Memory Retained',
        detail: 'Confirmed root cause & TTL audit pattern saved to sample memory.',
      },
    ],
  },
  {
    id: 'INC-2415',
    title: 'Canary deployment v4.22.0 introduced N+1 query regression on /orders',
    description:
      'Following rollout of payments-api v4.22.0, p95 response time on GET /v2/orders rose from 110ms to 1,940ms.',
    service: 'payments-api',
    category: 'Deployment Regression',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-16T15:30:00Z',
    resolvedAt: '2026-12-16T15:58:00Z',
    resolutionMinutes: 28,
    suspectedRootCause:
      'ORM lazy-loading of line_items relation inside serializer loop in v4.22.0.',
    confirmedRootCause:
      'PR #884 replaced selectinload(Order.line_items) with dynamic relationship loading, firing ~35 SQL queries per request.',
    verifiedResolution:
      'Rolled back deployment to v4.21.4 via ArgoCD and added SQL query-count assertion in integration tests.',
    evidence: [
      'OpenTelemetry spans showed 37 sequential SELECT * FROM order_items per GET /v2/orders',
      'Latency inflection started exactly 2m after v4.22.0 canary reached 25% traffic',
    ],
    tags: ['deployment', 'n+1', 'orm', 'rollback'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-16T15:30:00Z',
        actor: 'Argo Rollouts',
        action: 'Canary Aborted',
        detail: 'AnalysisRun failed on p95 latency SLO (> 500ms).',
      },
      {
        timestamp: '2026-12-16T15:58:00Z',
        actor: 'Platform Team',
        action: 'Resolved & Confirmed',
        detail: 'Rollback verified; query-count regression recorded in memory bank.',
      },
    ],
  },
  {
    id: 'INC-2414',
    title: 'Cross-AZ BGP packet loss between edge-ingress and ap-south nodes',
    description:
      'Intermittent 14% TCP retransmissions and TLS handshake resets observed for traffic routed through edge-ingress POP-3.',
    service: 'edge-ingress',
    category: 'Network Outage',
    severity: 'Critical',
    status: 'Resolved',
    createdAt: '2026-12-15T18:05:00Z',
    resolvedAt: '2026-12-15T19:15:00Z',
    resolutionMinutes: 70,
    suspectedRootCause:
      'Asymmetric routing flap on transit peer ISP-B causing MTU blackholing.',
    confirmedRootCause:
      'Transit provider maintenance dropped jumbo frames (>1420 MTU) along backup BGP path without ICMP Fragmentation Needed.',
    verifiedResolution:
      'Drained POP-3 traffic to POP-1/POP-2 via Anycast health weight and clamped TCP MSS to 1380 on ingress gateways.',
    evidence: [
      'mtr showed 14.2% loss starting at hop 6 (transit-gw-ap3)',
      'Cloudflare/Anycast health checks marked POP-3 degraded at 18:03 UTC',
    ],
    tags: ['bgp', 'mtu', 'packet-loss', 'ingress'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-15T18:05:00Z',
        actor: 'Edge Monitor',
        action: 'Incident Triggered',
        detail: 'TLS handshake timeout rate > 8% in ap-south.',
      },
      {
        timestamp: '2026-12-15T19:15:00Z',
        actor: 'NetOps',
        action: 'Resolved',
        detail: 'MSS clamping and Anycast drain eliminated packet drops.',
      },
    ],
  },
  {
    id: 'INC-2413',
    title: 'Tail latency spike on /v1/search/semantic during index compaction',
    description:
      'API p99 latency increased from 180ms to 2,600ms every 30 minutes aligned with background vector segment merges.',
    service: 'search-indexer',
    category: 'API Latency',
    severity: 'Medium',
    status: 'Open',
    createdAt: '2026-12-15T11:20:00Z',
    resolvedAt: null,
    resolutionMinutes: null,
    suspectedRootCause:
      'HNSW segment compaction shares NVMe IOPS budget and CPU threads with online query workers.',
    confirmedRootCause: null,
    verifiedResolution: null,
    evidence: [
      'iostat await climbed to 64ms during background merge windows',
      'CPU steal/throttle spikes correlate with compaction PID bursts',
    ],
    tags: ['latency', 'vector-index', 'io-contention', 'p99'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-15T11:20:00Z',
        actor: 'SLO Burn Alert',
        action: 'Incident Opened',
        detail: 'Search p99 latency budget burned 2.4x over 2h window.',
      },
    ],
  },
  {
    id: 'INC-2412',
    title: 'Read replica replication lag exceeded 45 seconds after bulk backfill',
    description:
      'Billing dashboard displayed stale invoice statuses due to WAL replay lag on postgres-replica-02.',
    service: 'billing-ledger',
    category: 'Database Failure',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-14T22:45:00Z',
    resolvedAt: '2026-12-14T23:31:00Z',
    resolutionMinutes: 46,
    suspectedRootCause:
      'Unthrottled UPDATE backfill generated 18GB of WAL within 6 minutes.',
    confirmedRootCause:
      'Monthly ledger reconciliation script ran single-transaction batch update of 2.4M rows without sleep/chunking.',
    verifiedResolution:
      'Paused reconciliation job, let replica catch up, and refactored job to chunked 5k-row batches with lag-aware throttling.',
    evidence: [
      'pg_last_xact_replay_timestamp lag peaked at 47.8s',
      'WAL generation rate hit 52 MB/s during backfill',
    ],
    tags: ['replication-lag', 'wal', 'postgres', 'backfill'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-14T22:45:00Z',
        actor: 'DB Monitor',
        action: 'Alert Fired',
        detail: 'Replica lag > 15s SLA.',
      },
      {
        timestamp: '2026-12-14T23:31:00Z',
        actor: 'DBRE',
        action: 'Resolved',
        detail: 'Lag returned to < 200ms after batch throttling.',
      },
    ],
  },
  {
    id: 'INC-2411',
    title: 'Webhook delivery worker stalling on downstream TLS 1.0 deprecation',
    description:
      'Notifications queue depth grew to 85k messages because legacy customer webhook endpoints failed TLS handshake without circuit-breaking.',
    service: 'notifications-svc',
    category: 'API Latency',
    severity: 'Medium',
    status: 'Resolved',
    createdAt: '2026-12-14T09:10:00Z',
    resolvedAt: '2026-12-14T10:05:00Z',
    resolutionMinutes: 55,
    suspectedRootCause:
      'Shared worker pool blocked on slow retry backoff for failing customer webhook URLs.',
    confirmedRootCause:
      'Lack of per-tenant circuit breaker caused 6 dead tenant endpoints to consume 80% of async dispatch slots.',
    verifiedResolution:
      'Isolated dead-letter queue per tenant and enabled automatic 15m circuit breaker after 5 consecutive TLS/5xx failures.',
    evidence: [
      'Kafka consumer lag on webhook.dispatch reached 85,420',
      '91% of worker time spent waiting on 6 hostnames',
    ],
    tags: ['webhooks', 'queue-lag', 'circuit-breaker', 'head-of-line'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-14T09:10:00Z',
        actor: 'Queue Alert',
        action: 'Incident Opened',
        detail: 'Consumer lag > 25,000 messages.',
      },
      {
        timestamp: '2026-12-14T10:05:00Z',
        actor: 'Backend Team',
        action: 'Resolved',
        detail: 'Per-tenant DLQ routing cleared backlog in 14 minutes.',
      },
    ],
  },
  {
    id: 'INC-2410',
    title: 'JWT clock-skew rejections after NTP drift on worker nodes',
    description:
      'Service-to-service gRPC calls failed with UNAUTHENTICATED: token used before issued (iat) on 3 newly provisioned nodes.',
    service: 'auth-gateway',
    category: 'Authentication',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-13T16:20:00Z',
    resolvedAt: '2026-12-13T16:52:00Z',
    resolutionMinutes: 32,
    suspectedRootCause:
      'System clock on node group ng-compute-4 drifted +42 seconds ahead of auth-gateway.',
    confirmedRootCause:
      'chronyd failed to start in hardened AMI build, causing 42s clock skew while JWT leeway was 0s.',
    verifiedResolution:
      'Restarted chronyd across node pool, fixed AMI systemd preset, and configured 30s clock-skew leeway in JWT validator.',
    evidence: [
      'auth-gateway logs: jwt iat 1765642812 > now 1765642770',
      'timedatectl showed NTP synchronized: no on 3 nodes',
    ],
    tags: ['jwt', 'ntp', 'clock-skew', 'grpc'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-13T16:20:00Z',
        actor: 'Mesh Telemetry',
        action: 'Incident Triggered',
        detail: 'gRPC 16 UNAUTHENTICATED errors surged on ng-compute-4.',
      },
      {
        timestamp: '2026-12-13T16:52:00Z',
        actor: 'Infra SRE',
        action: 'Resolved',
        detail: 'NTP sync restored and leeway deployed.',
      },
    ],
  },
  {
    id: 'INC-2409',
    title: 'Broken environment variable mapping in Helm chart v3.8.0',
    description:
      'checkout-worker pods entered CrashLoopBackOff immediately after Helm upgrade due to missing STRIPE_WEBHOOK_MODE key.',
    service: 'checkout-worker',
    category: 'Deployment Regression',
    severity: 'Critical',
    status: 'Resolved',
    createdAt: '2026-12-13T07:50:00Z',
    resolvedAt: '2026-12-13T08:09:00Z',
    resolutionMinutes: 19,
    suspectedRootCause:
      'ConfigMap template renamed key without updating deployment envFrom reference.',
    confirmedRootCause:
      'Helm chart v3.8.0 renamed ConfigMap key in values.yaml while startup Pydantic validator required exact field.',
    verifiedResolution:
      'Executed helm rollback to revision 41 and added helm-template schema validation to PR checks.',
    evidence: [
      'Pod exit code 1: ValidationError: STRIPE_WEBHOOK_MODE field required',
      'CrashLoopBackOff affected 100% of newly scheduled pods',
    ],
    tags: ['helm', 'kubernetes', 'crashloop', 'config'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-13T07:50:00Z',
        actor: 'K8s Event Watcher',
        action: 'Incident Triggered',
        detail: 'Deployment availability dropped below 50%.',
      },
      {
        timestamp: '2026-12-13T08:09:00Z',
        actor: 'Release Engineer',
        action: 'Resolved',
        detail: 'Helm rollback completed in 4 minutes; schema check added.',
      },
    ],
  },
  {
    id: 'INC-2408',
    title: 'Cache stampede on /v1/catalog/featured after midnight invalidation',
    description:
      'All edge cache keys for featured catalog expired simultaneously at 00:00 UTC, sending 14,000 RPS directly to Postgres.',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-12T00:02:00Z',
    resolvedAt: '2026-12-12T00:39:00Z',
    resolutionMinutes: 37,
    suspectedRootCause:
      'Fixed midnight cron invalidation with zero jitter or singleflight lock.',
    confirmedRootCause:
      'Batch catalog publish cleared all Redis keys atomically without request coalescing (singleflight) or TTL jitter.',
    verifiedResolution:
      'Implemented Redis distributed mutex + stale-while-revalidate (60s grace) and randomized TTL jitter (+/- 15%).',
    evidence: [
      'Postgres CPU jumped from 18% to 97% at 00:00:04 UTC',
      'Cache hit ratio plunged from 99.1% to 11.4%',
    ],
    tags: ['cache-stampede', 'thundering-herd', 'singleflight', 'redis'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-12T00:02:00Z',
        actor: 'API Gateway',
        action: 'Incident Triggered',
        detail: 'Origin RPS exceeded 12k/s with 502 timeouts.',
      },
      {
        timestamp: '2026-12-12T00:39:00Z',
        actor: 'Core Platform',
        action: 'Resolved',
        detail: 'Warm cache pre-populated and singleflight patch shipped.',
      },
    ],
  },
  {
    id: 'INC-2407',
    title: 'CoreDNS pod throttling causing intermittent NXDOMAIN errors',
    description:
      'Internal service discovery failed intermittently for payments-api -> billing-ledger with EAI_AGAIN / NXDOMAIN.',
    service: 'edge-ingress',
    category: 'Network Outage',
    severity: 'High',
    status: 'Resolved',
    createdAt: '2026-12-11T14:30:00Z',
    resolvedAt: '2026-12-11T15:18:00Z',
    resolutionMinutes: 48,
    suspectedRootCause:
      'CoreDNS CPU limit (100m) saturated by high ndots:5 search path expansions.',
    confirmedRootCause:
      'NodeLocal DNSCache was disabled on new cluster pool, causing 5x UDP conntrack lookups per external DNS query and throttling CoreDNS.',
    verifiedResolution:
      'Enabled NodeLocal DNSCache DaemonSet, raised CoreDNS CPU limit to 500m, and set ndots:2 in pod DNSConfig.',
    evidence: [
      'coredns_dns_request_duration_seconds p99 > 2.1s',
      'conntrack table usage at 89% on worker nodes',
    ],
    tags: ['coredns', 'dns', 'kubernetes', 'conntrack'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-11T14:30:00Z',
        actor: 'Synthetic Check',
        action: 'Incident Triggered',
        detail: 'Internal gRPC DNS resolution failure rate > 3%.',
      },
      {
        timestamp: '2026-12-11T15:18:00Z',
        actor: 'Cluster Ops',
        action: 'Resolved',
        detail: 'NodeLocal DNSCache rolled out across all nodes.',
      },
    ],
  },
  {
    id: 'INC-2406',
    title: 'Deadlock bursts on ledger_entries table during concurrent refunds',
    description:
      'PostgreSQL aborted 4% of refund transactions with SQLSTATE 40P01: deadlock detected.',
    service: 'billing-ledger',
    category: 'Database Failure',
    severity: 'Medium',
    status: 'Resolved',
    createdAt: '2026-12-10T17:40:00Z',
    resolvedAt: '2026-12-10T18:45:00Z',
    resolutionMinutes: 65,
    suspectedRootCause:
      'Inconsistent lock acquisition order between refund handler and settlement batch.',
    confirmedRootCause:
      'Refund worker locked account_balances before ledger_entries while settlement batch locked in reverse order.',
    verifiedResolution:
      'Standardized canonical lock ordering (accounts -> ledger_entries by sorted UUID) and added deadlock retry with exponential jitter.',
    evidence: [
      'Postgres log: Process 4128 waits for ShareLock on transaction 9928412',
      '40P01 errors peaked during daily 17:30 UTC settlement cron',
    ],
    tags: ['deadlock', 'postgres', 'ledger', 'locking'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-10T17:40:00Z',
        actor: 'Sentry Alert',
        action: 'Incident Triggered',
        detail: 'Spike in OperationalError 40P01 on refund endpoint.',
      },
      {
        timestamp: '2026-12-10T18:45:00Z',
        actor: 'Payments Team',
        action: 'Resolved',
        detail: 'Lock ordering patch deployed and verified.',
      },
    ],
  },
  {
    id: 'INC-2405',
    title: 'Upstream Groq inference timeout fallback missing on triage endpoint',
    description:
      'When external LLM provider latency exceeded 8s, triage API held FastAPI worker threads until gateway 504.',
    service: 'payments-api',
    category: 'API Latency',
    severity: 'Low',
    status: 'Resolved',
    createdAt: '2026-12-10T10:12:00Z',
    resolvedAt: '2026-12-10T10:42:00Z',
    resolutionMinutes: 30,
    suspectedRootCause:
      'Synchronous HTTP client used inside async route without timeout cap.',
    confirmedRootCause:
      'Legacy requests.post call blocked uvicorn event loop during upstream latency spikes.',
    verifiedResolution:
      'Migrated to async httpx client with strict 4.5s read timeout and graceful degraded response fallback.',
    evidence: [
      'Event loop lag metric reached 4,200ms',
      'Thread dump showed workers parked on urllib3 socket.recv',
    ],
    tags: ['asyncio', 'timeout', 'event-loop', 'httpx'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-10T10:12:00Z',
        actor: 'APM Monitor',
        action: 'Incident Opened',
        detail: 'Event loop blocked > 1000ms.',
      },
      {
        timestamp: '2026-12-10T10:42:00Z',
        actor: 'API Team',
        action: 'Resolved',
        detail: 'Async client + circuit timeout deployed.',
      },
    ],
  },
  {
    id: 'INC-2404',
    title: 'Session cookie SameSite change broke embedded checkout OAuth redirect',
    description:
      'Safari and Chrome users redirected back from 3DS authentication lost session context and landed on empty cart.',
    service: 'auth-gateway',
    category: 'Authentication',
    severity: 'Medium',
    status: 'Resolved',
    createdAt: '2026-12-09T13:15:00Z',
    resolvedAt: '2026-12-09T13:49:00Z',
    resolutionMinutes: 34,
    suspectedRootCause:
      'Security hardening PR switched session cookie from SameSite=Lax to SameSite=Strict.',
    confirmedRootCause:
      'SameSite=Strict stripped session cookies on cross-site POST callback from 3DS ACS provider.',
    verifiedResolution:
      'Restored SameSite=Lax on session cookie with CSRF double-submit token protection for POST callbacks.',
    evidence: [
      '401 MissingSession errors jumped exclusively on /callback/3ds',
      'Browser headers confirmed cookie omitted on cross-site redirect',
    ],
    tags: ['cookies', 'samesite', '3ds', 'session'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-09T13:15:00Z',
        actor: 'Support Escalation',
        action: 'Incident Opened',
        detail: 'Checkout conversion dropped 9% in EU.',
      },
      {
        timestamp: '2026-12-09T13:49:00Z',
        actor: 'Auth Team',
        action: 'Resolved',
        detail: 'Cookie policy reverted to SameSite=Lax + CSRF guard.',
      },
    ],
  },
  {
    id: 'INC-2403',
    title: 'Frontend bundle hash mismatch after CDN partial invalidation',
    description:
      'Users loading dashboard received index.html referencing lazy chunks that returned 404 from edge CDN.',
    service: 'edge-ingress',
    category: 'Deployment Regression',
    severity: 'Low',
    status: 'Resolved',
    createdAt: '2026-12-08T19:00:00Z',
    resolvedAt: '2026-12-08T19:22:00Z',
    resolutionMinutes: 22,
    suspectedRootCause:
      'Static asset sync overwrote old hashed chunks before index.html cache expired.',
    confirmedRootCause:
      'Deploy script ran s3 sync --delete before CloudFront invalidation completed.',
    verifiedResolution:
      'Retained previous 2 release chunk directories on S3 and set Cache-Control: no-cache on index.html.',
    evidence: [
      '404 spikes on /assets/chunk-*.js immediately after release #419',
    ],
    tags: ['cdn', 'assets', 'deployment', 'cache-control'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-08T19:00:00Z',
        actor: 'RUM Telemetry',
        action: 'Incident Opened',
        detail: 'ChunkLoadError rate spiked on web client.',
      },
      {
        timestamp: '2026-12-08T19:22:00Z',
        actor: 'Web Platform',
        action: 'Resolved',
        detail: 'Previous chunks restored and deploy script updated.',
      },
    ],
  },
  {
    id: 'INC-2402',
    title: 'Redis TLS handshake CPU saturation after cert rotation',
    description:
      'Switching Redis client pools to mutual TLS without session ticket resumption doubled Redis proxy CPU usage.',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'Low',
    status: 'Investigating',
    createdAt: '2026-12-08T08:40:00Z',
    resolvedAt: null,
    resolutionMinutes: null,
    suspectedRootCause:
      'Short-lived Lambda/worker connections opening fresh mTLS handshakes per invocation.',
    confirmedRootCause: null,
    verifiedResolution: null,
    evidence: [
      'TLS handshake count increased 12x to 4,800/sec',
      'Redis proxy CPU holding at 84% vs 35% baseline',
    ],
    tags: ['redis', 'mtls', 'cpu', 'connections'],
    memoryRetained: false,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-08T08:40:00Z',
        actor: 'Infra Alert',
        action: 'Investigating',
        detail: 'Evaluating persistent connection pooling & TLS session resumption.',
      },
    ],
  },
  {
    id: 'INC-2401',
    title: 'NAT gateway SNAT port exhaustion during webhook burst',
    description:
      'Outbound HTTPS calls from notifications-svc intermittently timed out on TCP SYN across AZ-2.',
    service: 'notifications-svc',
    category: 'Network Outage',
    severity: 'Medium',
    status: 'Resolved',
    createdAt: '2026-12-07T12:05:00Z',
    resolvedAt: '2026-12-07T12:51:00Z',
    resolutionMinutes: 46,
    suspectedRootCause:
      'Single Elastic IP on NAT Gateway exhausted 55,000 SNAT ports to repeated destinations.',
    confirmedRootCause:
      'HTTP keep-alive pooling was disabled in outbound dispatcher, opening new ephemeral TCP ports per webhook request.',
    verifiedResolution:
      'Attached 2 additional Elastic IPs to NAT Gateway and enabled HTTP/1.1 keep-alive connection reuse.',
    evidence: [
      'CloudWatch ErrorPortAllocation counter jumped to 1,420/min',
      '98% of outbound sockets were in TIME_WAIT state',
    ],
    tags: ['snat', 'nat-gateway', 'tcp', 'keep-alive'],
    memoryRetained: true,
    isDemo: true,
    timeline: [
      {
        timestamp: '2026-12-07T12:05:00Z',
        actor: 'AWS CloudWatch',
        action: 'Incident Triggered',
        detail: 'ErrorPortAllocation > 100/min on nat-0a92f.',
      },
      {
        timestamp: '2026-12-07T12:51:00Z',
        actor: 'NetOps',
        action: 'Resolved',
        detail: 'Added EIPs and enabled HTTP keep-alive.',
      },
    ],
  },
];
