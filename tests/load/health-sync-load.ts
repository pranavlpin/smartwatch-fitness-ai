/**
 * Load test for the Health Sync endpoint.
 *
 * Sends 10,000 health metric records in batches of 500 to POST /api/health/sync.
 * Reports timing statistics for each batch and overall.
 *
 * Usage:
 *   npx tsx tests/load/health-sync-load.ts
 *
 * Prerequisites:
 *   - Server running at http://localhost:3000
 *   - A registered user (set ACCESS_TOKEN env var or update credentials below)
 */

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const TOTAL_RECORDS = 10_000;
const BATCH_SIZE = 500;
const NUM_BATCHES = Math.ceil(TOTAL_RECORDS / BATCH_SIZE);

interface BatchResult {
  batchIndex: number;
  recordCount: number;
  durationMs: number;
  synced: number;
  errors: number;
  status: number;
}

interface TimingStats {
  totalRecords: number;
  totalBatches: number;
  totalDurationMs: number;
  avgBatchMs: number;
  minBatchMs: number;
  maxBatchMs: number;
  recordsPerSecond: number;
  successRate: number;
}

function generateMetricsBatch(batchIndex: number, count: number): Array<Record<string, unknown>> {
  const baseDate = new Date('2025-06-15T00:00:00Z');
  const offsetMinutes = batchIndex * count * 5;

  return Array.from({ length: count }, (_, i) => {
    const timestamp = new Date(baseDate.getTime() + (offsetMinutes + i * 5) * 60 * 1000);
    return {
      timestamp: timestamp.toISOString(),
      steps: 50 + Math.floor(Math.random() * 200),
      heartRate: 55 + Math.floor(Math.random() * 50),
      calories: 2 + Math.random() * 15,
      distanceM: 20 + Math.random() * 300,
      activeMinutes: Math.random() * 5,
      floorsClimbed: Math.floor(Math.random() * 3),
      spo2: 95 + Math.random() * 5,
    };
  });
}

async function login(): Promise<string> {
  // If an access token is provided, use it directly
  if (process.env.ACCESS_TOKEN) {
    return process.env.ACCESS_TOKEN;
  }

  const email = process.env.TEST_EMAIL ?? 'demo@fitness.app';
  const password = process.env.TEST_PASSWORD ?? 'DemoPass123!';

  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as { accessToken: string };
  return data.accessToken;
}

async function sendBatch(
  accessToken: string,
  batchIndex: number,
  metrics: Array<Record<string, unknown>>,
): Promise<BatchResult> {
  const start = performance.now();

  const response = await fetch(`${BASE_URL}/api/health/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `access_token=${accessToken}`,
    },
    body: JSON.stringify({ metrics }),
  });

  const durationMs = performance.now() - start;
  const body = (await response.json()) as { synced?: number; errors?: unknown[] };

  return {
    batchIndex,
    recordCount: metrics.length,
    durationMs: Math.round(durationMs),
    synced: body.synced ?? 0,
    errors: Array.isArray(body.errors) ? body.errors.length : 0,
    status: response.status,
  };
}

function calculateStats(results: BatchResult[]): TimingStats {
  const durations = results.map((r) => r.durationMs);
  const totalDuration = durations.reduce((a, b) => a + b, 0);
  const totalSynced = results.reduce((a, r) => a + r.synced, 0);
  const totalRecords = results.reduce((a, r) => a + r.recordCount, 0);

  return {
    totalRecords,
    totalBatches: results.length,
    totalDurationMs: totalDuration,
    avgBatchMs: Math.round(totalDuration / results.length),
    minBatchMs: Math.min(...durations),
    maxBatchMs: Math.max(...durations),
    recordsPerSecond: Math.round((totalRecords / totalDuration) * 1000),
    successRate: totalRecords > 0 ? Math.round((totalSynced / totalRecords) * 100) : 0,
  };
}

async function main(): Promise<void> {
  console.log('=== Health Sync Load Test ===');
  console.log(`Target: ${TOTAL_RECORDS} records in ${NUM_BATCHES} batches of ${BATCH_SIZE}`);
  console.log(`Server: ${BASE_URL}`);
  console.log('');

  // Step 1: Authenticate
  console.log('Authenticating...');
  let accessToken: string;
  try {
    accessToken = await login();
    console.log('Authenticated successfully.');
  } catch (err) {
    console.error('Authentication failed:', err);
    process.exit(1);
  }

  // Step 2: Send batches sequentially
  const results: BatchResult[] = [];
  const overallStart = performance.now();

  for (let i = 0; i < NUM_BATCHES; i++) {
    const remainingRecords = Math.min(BATCH_SIZE, TOTAL_RECORDS - i * BATCH_SIZE);
    const metrics = generateMetricsBatch(i, remainingRecords);

    const result = await sendBatch(accessToken, i, metrics);
    results.push(result);

    const statusIcon = result.status === 200 ? 'OK' : 'FAIL';
    console.log(
      `  Batch ${String(i + 1).padStart(2)}: ${result.recordCount} records | ` +
        `${result.durationMs}ms | ${result.synced} synced | ` +
        `${result.errors} errors | ${statusIcon}`,
    );
  }

  const overallDuration = Math.round(performance.now() - overallStart);

  // Step 3: Report
  const stats = calculateStats(results);
  console.log('');
  console.log('=== Results ===');
  console.log(`Total Records:    ${stats.totalRecords}`);
  console.log(`Total Batches:    ${stats.totalBatches}`);
  console.log(`Total Duration:   ${overallDuration}ms (${(overallDuration / 1000).toFixed(1)}s)`);
  console.log(`Avg Batch Time:   ${stats.avgBatchMs}ms`);
  console.log(`Min Batch Time:   ${stats.minBatchMs}ms`);
  console.log(`Max Batch Time:   ${stats.maxBatchMs}ms`);
  console.log(`Records/sec:      ${stats.recordsPerSecond}`);
  console.log(`Success Rate:     ${stats.successRate}%`);

  // Step 4: Pass/fail criteria
  const passed = stats.successRate >= 95 && stats.avgBatchMs < 10_000;
  console.log('');
  console.log(passed ? 'PASS: Load test passed.' : 'FAIL: Load test failed.');
  process.exit(passed ? 0 : 1);
}

main().catch((err) => {
  console.error('Load test error:', err);
  process.exit(1);
});
