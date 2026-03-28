/**
 * ECHO ENGINE TESTER v2.0.0
 * Continuous validation of 5,477+ intelligence engines across 210+ domains.
 *
 * v2.0 Features:
 *   - Parallel batch testing (5 concurrent domain tests)
 *   - Infrastructure validation (health checks, doctrine counts, response format)
 *   - Self-healing triggers (auto-notify Doctrine Forge for failing engines)
 *   - Autonomous enhancement feedback (AI Orchestrator improvement suggestions)
 *   - Per-engine deep testing with multi-query validation
 *   - Engine capability scoring (response quality, coverage, latency)
 *
 * Crons:
 *   Every 10 min  — batch test cycle (~40 domains per run, full coverage in ~24h)
 *   Every 4 hours — domain coverage report + infrastructure validation
 *   Daily 1am UTC — regression analysis + self-healing triggers
 *   Weekly Monday  — comprehensive fleet report + enhancement feedback
 */

export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  ENGINE_RUNTIME: Fetcher;
  SHARED_BRAIN: Fetcher;
  SWARM_BRAIN: Fetcher;
  ALERT_ROUTER: Fetcher;
  CONFIG_MANAGER: Fetcher;
  DOCTRINE_FORGE: Fetcher;
  AI_ORCHESTRATOR: Fetcher;
  WORKER_VERSION: string;
  ECHO_API_KEY: string;
}

// ─── Structured Logging ──────────────────────────────────────────────────────

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

function log(level: LogLevel, message: string, meta: Record<string, unknown> = {}): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'echo-engine-tester',
    message,
    ...meta,
  };
  if (level === 'error' || level === 'fatal') {
    console.error(JSON.stringify(entry));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

// ─── Utilities ───────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });
}

function cors(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Echo-API-Key',
      'Access-Control-Max-Age': '86400',
    },
  });
}

function checkAuth(request: Request, env: Env): boolean {
  const key = request.headers.get('X-Echo-API-Key');
  return !!(env.ECHO_API_KEY && key === env.ECHO_API_KEY);
}

// ─── Test Query Bank ─────────────────────────────────────────────────────────
// Domain-specific test queries. Each domain gets at least one query that SHOULD
// return doctrine matches if the engine is healthy. We generate generic fallbacks
// for domains not in this bank.

const TEST_QUERY_BANK: Record<string, string[]> = {
  ACCT: ['what is depreciation', 'GAAP revenue recognition rules', 'audit materiality thresholds'],
  TAX: ['section 179 deduction limits', 'MACRS depreciation schedule', 'qualified business income deduction'],
  LG: ['breach of contract elements', 'statute of limitations', 'motion to dismiss standards'],
  LM: ['chain of title examination', 'mineral rights vs surface rights', 'lease bonus negotiation'],
  CYBER: ['ransomware incident response', 'zero trust architecture', 'NIST cybersecurity framework'],
  DRILL: ['directional drilling techniques', 'mud weight calculations', 'well control procedures'],
  FRAC: ['hydraulic fracturing stages', 'proppant selection criteria', 'fracture pressure analysis'],
  PROD: ['artificial lift selection', 'decline curve analysis', 'water cut management'],
  MED: ['differential diagnosis process', 'evidence-based treatment protocols', 'patient triage criteria'],
  FINTECH: ['payment processing compliance', 'KYC AML requirements', 'digital banking regulations'],
  INSURE: ['underwriting risk assessment', 'claims adjustment process', 'reinsurance structures'],
  BANKING: ['capital adequacy requirements', 'credit risk modeling', 'Basel III compliance'],
  RE: ['comparative market analysis', 'property valuation methods', 'title insurance claims'],
  LEGAL: ['contract interpretation rules', 'fiduciary duty standards', 'tort liability elements'],
  ENVIRO: ['EPA compliance requirements', 'environmental impact assessment', 'hazardous waste management'],
  CONSTRUCT: ['project scheduling CPM', 'construction safety OSHA', 'change order management'],
  AVIATION: ['aircraft maintenance intervals', 'FAA airworthiness directives', 'flight planning regulations'],
  AUTO: ['engine diagnostic procedures', 'emissions testing standards', 'transmission repair protocols'],
  MECH: ['stress analysis calculations', 'thermal management design', 'vibration analysis methods'],
  ELEC: ['NEC code compliance', 'power distribution design', 'electrical safety protocols'],
  HVAC: ['HVAC load calculations', 'refrigerant management rules', 'indoor air quality standards'],
  PLUMB: ['plumbing code requirements', 'backflow prevention methods', 'pipe sizing calculations'],
  WELD: ['welding procedure specifications', 'nondestructive testing methods', 'weld joint design'],
  ROOFING: ['roofing material selection', 'waterproofing membrane types', 'roof load calculations'],
  CONCRETE: ['concrete mix design', 'reinforcement placement rules', 'curing methods and timing'],
  LOGISTICS: ['supply chain optimization', 'warehouse management systems', 'last mile delivery strategies'],
  FLEET: ['fleet maintenance scheduling', 'fuel management optimization', 'driver compliance regulations'],
  SHIPPING: ['freight classification rules', 'customs documentation requirements', 'intermodal transport logistics'],
  FORENSICS: ['digital evidence collection', 'chain of custody procedures', 'forensic analysis techniques'],
  PENTESTING: ['vulnerability assessment methodology', 'penetration testing scope', 'exploit development techniques'],
  DENTAL: ['endodontic treatment protocols', 'periodontal disease classification', 'dental implant planning'],
  CARDIO: ['cardiac catheterization indications', 'arrhythmia management', 'heart failure treatment guidelines'],
  ORTHO: ['fracture classification systems', 'joint replacement criteria', 'rehabilitation protocols'],
  REALTOR: ['listing presentation strategy', 'buyer representation agreement', 'negotiation techniques'],
  PROPERTY: ['property management best practices', 'tenant screening criteria', 'maintenance scheduling'],
  INVEST: ['portfolio diversification strategy', 'risk-adjusted return analysis', 'asset allocation models'],
  WEALTH: ['estate planning strategies', 'trust administration rules', 'charitable giving vehicles'],
  MORTGAGE: ['loan origination process', 'underwriting guidelines', 'closing cost breakdown'],
  AGRI: ['crop rotation planning', 'precision agriculture techniques', 'soil health management'],
  EDU: ['curriculum development standards', 'assessment design principles', 'differentiated instruction methods'],
  HOSP: ['revenue per available room optimization', 'guest experience management', 'food safety HACCP'],
  TRANSPORT: ['DOT compliance requirements', 'route optimization algorithms', 'fleet telematics systems'],
  NUC: ['nuclear safety regulations', 'reactor design principles', 'radiation protection standards'],
  RENEW: ['solar panel efficiency factors', 'wind turbine site selection', 'energy storage technologies'],
  CRYPTO: ['blockchain consensus mechanisms', 'smart contract security', 'DeFi protocol risk assessment'],
};

// Generate a generic test query for unknown domains
function getTestQueries(domain: string): string[] {
  if (TEST_QUERY_BANK[domain]) return TEST_QUERY_BANK[domain];
  // Generic fallback — use domain name as context
  return [
    `what are the key principles of ${domain.toLowerCase()}`,
    `best practices in ${domain.toLowerCase()} domain`,
  ];
}

// ─── Schema ──────────────────────────────────────────────────────────────────

async function ensureSchema(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS test_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      run_type TEXT NOT NULL DEFAULT 'batch',
      started_at TEXT NOT NULL,
      completed_at TEXT,
      domains_tested INTEGER DEFAULT 0,
      engines_tested INTEGER DEFAULT 0,
      total_passed INTEGER DEFAULT 0,
      total_failed INTEGER DEFAULT 0,
      total_errors INTEGER DEFAULT 0,
      total_warnings INTEGER DEFAULT 0,
      avg_response_ms REAL DEFAULT 0,
      max_response_ms REAL DEFAULT 0,
      status TEXT DEFAULT 'running'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS test_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      engine_id TEXT,
      test_query TEXT NOT NULL,
      status TEXT NOT NULL,
      response_ms INTEGER DEFAULT 0,
      matches_found INTEGER DEFAULT 0,
      top_score REAL DEFAULT 0,
      doctrines_searched INTEGER DEFAULT 0,
      error_message TEXT,
      details TEXT,
      tested_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_results_run ON test_results(run_id)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_results_domain ON test_results(domain, tested_at DESC)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_results_status ON test_results(status, tested_at DESC)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_results_engine ON test_results(engine_id, tested_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS domain_health (
      domain TEXT PRIMARY KEY,
      domain_label TEXT,
      engines_count INTEGER DEFAULT 0,
      doctrines_count INTEGER DEFAULT 0,
      last_tested_at TEXT,
      last_status TEXT,
      pass_count INTEGER DEFAULT 0,
      fail_count INTEGER DEFAULT 0,
      error_count INTEGER DEFAULT 0,
      avg_response_ms REAL DEFAULT 0,
      avg_matches REAL DEFAULT 0,
      avg_top_score REAL DEFAULT 0,
      consecutive_failures INTEGER DEFAULT 0,
      health_score REAL DEFAULT 100,
      updated_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS regressions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      domain TEXT NOT NULL,
      engine_id TEXT,
      regression_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      description TEXT NOT NULL,
      previous_value TEXT,
      current_value TEXT,
      detected_at TEXT DEFAULT (datetime('now')),
      resolved_at TEXT,
      acknowledged INTEGER DEFAULT 0
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_regressions_open ON regressions(resolved_at, severity DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS engine_scores (
      engine_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      test_count INTEGER DEFAULT 0,
      pass_count INTEGER DEFAULT 0,
      fail_count INTEGER DEFAULT 0,
      avg_response_ms REAL DEFAULT 0,
      avg_matches REAL DEFAULT 0,
      avg_top_score REAL DEFAULT 0,
      last_tested_at TEXT,
      last_status TEXT,
      health_score REAL DEFAULT 100,
      updated_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (engine_id, domain)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS test_schedule (
      domain TEXT PRIMARY KEY,
      priority INTEGER DEFAULT 5,
      test_frequency_min INTEGER DEFAULT 60,
      last_tested_at TEXT,
      next_test_at TEXT,
      enabled INTEGER DEFAULT 1
    )`),
  ]);
}

// ─── Engine Runtime Client ───────────────────────────────────────────────────

interface DomainInfo {
  category: string;
  label: string;
  description: string;
  master_engine: string;
  engines_loaded: number;
  total_doctrines: number;
  query_url: string;
}

interface EngineMatch {
  engine_id: string;
  engine_name: string;
  matches: number;
  top_score: number;
}

interface DomainQueryResult {
  ok: boolean;
  domain: string;
  domain_label: string;
  query: string;
  sub_engines_searched: number;
  total_doctrines_searched: number;
  total_matches: number;
  response_ms: number;
  engine_breakdown: EngineMatch[];
  error?: string;
}

async function fetchDomains(env: Env): Promise<DomainInfo[]> {
  const resp = await env.ENGINE_RUNTIME.fetch('https://engine/domains', {
    headers: { 'X-Echo-API-Key': env.ECHO_API_KEY },
  });
  if (!resp.ok) throw new Error(`Failed to fetch domains: ${resp.status}`);
  const data: any = await resp.json();
  return data.domains || [];
}

async function queryDomain(env: Env, domain: string, query: string): Promise<DomainQueryResult> {
  const start = Date.now();
  try {
    const resp = await env.ENGINE_RUNTIME.fetch(
      `https://engine/domain/${encodeURIComponent(domain)}/query?q=${encodeURIComponent(query)}`,
      { headers: { 'X-Echo-API-Key': env.ECHO_API_KEY } }
    );
    const elapsed = Date.now() - start;
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return {
        ok: false, domain, domain_label: '', query,
        sub_engines_searched: 0, total_doctrines_searched: 0,
        total_matches: 0, response_ms: elapsed, engine_breakdown: [],
        error: `HTTP ${resp.status}: ${text.slice(0, 200)}`,
      };
    }
    const data: any = await resp.json();
    return {
      ok: true,
      domain: data.domain || domain,
      domain_label: data.domain_label || '',
      query,
      sub_engines_searched: data.sub_engines_searched || 0,
      total_doctrines_searched: data.total_doctrines_searched || 0,
      total_matches: data.total_matches || 0,
      response_ms: data.response_ms || elapsed,
      engine_breakdown: data.engine_breakdown || [],
    };
  } catch (err: any) {
    return {
      ok: false, domain, domain_label: '', query,
      sub_engines_searched: 0, total_doctrines_searched: 0,
      total_matches: 0, response_ms: Date.now() - start, engine_breakdown: [],
      error: err.message,
    };
  }
}

// ─── Test Evaluation ─────────────────────────────────────────────────────────

interface TestVerdict {
  status: 'pass' | 'fail' | 'warning' | 'error';
  reasons: string[];
}

function evaluateResult(result: DomainQueryResult): TestVerdict {
  const reasons: string[] = [];

  // Error from the query itself
  if (!result.ok || result.error) {
    return { status: 'error', reasons: [result.error || 'Query returned not-ok'] };
  }

  // No matches at all — engine returned nothing
  if (result.total_matches === 0) {
    reasons.push('Zero doctrine matches returned');
    return { status: 'fail', reasons };
  }

  let status: 'pass' | 'warning' = 'pass';

  // Very low match count
  if (result.total_matches < 3) {
    reasons.push(`Low match count: ${result.total_matches}`);
    status = 'warning';
  }

  // No engines contributed (shouldn't happen if matches > 0, but check)
  if (result.engine_breakdown.length === 0) {
    reasons.push('No engine breakdown returned');
    status = 'warning';
  }

  // Very slow response (> 5 seconds)
  if (result.response_ms > 5000) {
    reasons.push(`Slow response: ${result.response_ms}ms`);
    status = 'warning';
  }

  // Extremely slow (> 15 seconds)
  if (result.response_ms > 15000) {
    reasons.push(`Critically slow response: ${result.response_ms}ms`);
    return { status: 'fail', reasons };
  }

  // Top score very low — doctrines matched but weakly
  const topScore = result.engine_breakdown.reduce((max, e) => Math.max(max, e.top_score), 0);
  if (topScore < 1.0 && result.total_matches > 0) {
    reasons.push(`Very low relevance score: ${topScore}`);
    status = 'warning';
  }

  if (reasons.length === 0) reasons.push('All checks passed');
  return { status, reasons };
}

// ─── Batch Test Cycle (every 10 min) ─────────────────────────────────────────

async function runBatchTestCycle(env: Env): Promise<{ domainsTest: number; passed: number; failed: number; errors: number; warnings: number }> {
  await ensureSchema(env.DB);
  const runId = `batch-${Date.now()}`;
  const startedAt = new Date().toISOString();

  // Get all domains
  let domains: DomainInfo[];
  try {
    domains = await fetchDomains(env);
  } catch (err: any) {
    log('error', 'Failed to fetch domain list from ENGINE_RUNTIME', { error: err.message });
    return { domainsTest: 0, passed: 0, failed: 0, errors: 1, warnings: 0 };
  }

  // Determine which domains to test this cycle
  // We test ~40 domains per 10-min cycle. With 210+ domains, full rotation ≈ ~50 cycles ≈ ~8.3 hours
  const batchSize = 40;
  const offset = await getTestOffset(env);
  const batch = domains.slice(offset, offset + batchSize);
  const nextOffset = (offset + batchSize >= domains.length) ? 0 : offset + batchSize;
  await env.CACHE.put('test_offset', String(nextOffset), { expirationTtl: 86400 });

  log('info', `Starting batch test cycle`, {
    run_id: runId, batch_size: batch.length, offset, total_domains: domains.length,
  });

  // Insert run record
  await env.DB.prepare(
    `INSERT INTO test_runs (run_id, run_type, started_at, status) VALUES (?, 'batch', ?, 'running')`
  ).bind(runId, startedAt).run();

  let passed = 0, failed = 0, errors = 0, warnings = 0;
  let totalMs = 0, maxMs = 0;
  let totalEnginesTested = 0;
  const resultBatch: D1PreparedStatement[] = [];
  const healthUpdates: D1PreparedStatement[] = [];
  const engineUpdates: D1PreparedStatement[] = [];

  for (const domain of batch) {
    const queries = getTestQueries(domain.category);
    const query = queries[Math.floor(Math.random() * queries.length)];

    const result = await queryDomain(env, domain.category, query);
    const verdict = evaluateResult(result);

    totalMs += result.response_ms;
    if (result.response_ms > maxMs) maxMs = result.response_ms;

    switch (verdict.status) {
      case 'pass': passed++; break;
      case 'fail': failed++; break;
      case 'error': errors++; break;
      case 'warning': warnings++; passed++; break; // warnings still count as pass
    }

    // Store test result
    resultBatch.push(
      env.DB.prepare(
        `INSERT INTO test_results (run_id, domain, test_query, status, response_ms, matches_found, top_score, doctrines_searched, error_message, details)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        runId, domain.category, query, verdict.status,
        result.response_ms, result.total_matches,
        result.engine_breakdown.reduce((max, e) => Math.max(max, e.top_score), 0),
        result.total_doctrines_searched,
        result.error || null,
        JSON.stringify(verdict.reasons),
      )
    );

    // Update domain health
    const isPass = verdict.status === 'pass' || verdict.status === 'warning';
    healthUpdates.push(
      env.DB.prepare(
        `INSERT INTO domain_health (domain, domain_label, engines_count, doctrines_count, last_tested_at, last_status, pass_count, fail_count, error_count, avg_response_ms, avg_matches, avg_top_score, consecutive_failures, health_score)
         VALUES (?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(domain) DO UPDATE SET
           domain_label = excluded.domain_label,
           engines_count = excluded.engines_count,
           doctrines_count = excluded.doctrines_count,
           last_tested_at = excluded.last_tested_at,
           last_status = excluded.last_status,
           pass_count = pass_count + CASE WHEN excluded.last_status IN ('pass','warning') THEN 1 ELSE 0 END,
           fail_count = fail_count + CASE WHEN excluded.last_status = 'fail' THEN 1 ELSE 0 END,
           error_count = error_count + CASE WHEN excluded.last_status = 'error' THEN 1 ELSE 0 END,
           avg_response_ms = (avg_response_ms * (pass_count + fail_count + error_count) + excluded.avg_response_ms) / (pass_count + fail_count + error_count + 1),
           avg_matches = (avg_matches * (pass_count + fail_count + error_count) + excluded.avg_matches) / (pass_count + fail_count + error_count + 1),
           avg_top_score = (avg_top_score * (pass_count + fail_count + error_count) + excluded.avg_top_score) / (pass_count + fail_count + error_count + 1),
           consecutive_failures = CASE WHEN excluded.last_status IN ('pass','warning') THEN 0 ELSE consecutive_failures + 1 END,
           health_score = CASE
             WHEN excluded.last_status IN ('pass','warning') THEN MIN(100, health_score + 2)
             WHEN excluded.last_status = 'fail' THEN MAX(0, health_score - 10)
             WHEN excluded.last_status = 'error' THEN MAX(0, health_score - 15)
             ELSE health_score
           END,
           updated_at = datetime('now')`
      ).bind(
        domain.category, domain.label || domain.category,
        domain.engines_loaded, domain.total_doctrines,
        verdict.status,
        isPass ? 1 : 0, verdict.status === 'fail' ? 1 : 0, verdict.status === 'error' ? 1 : 0,
        result.response_ms, result.total_matches,
        result.engine_breakdown.reduce((max, e) => Math.max(max, e.top_score), 0),
        isPass ? 0 : 1,
        isPass ? 100 : (verdict.status === 'fail' ? 90 : 85),
      )
    );

    // Update per-engine scores from breakdown
    for (const eng of result.engine_breakdown) {
      totalEnginesTested++;
      engineUpdates.push(
        env.DB.prepare(
          `INSERT INTO engine_scores (engine_id, domain, test_count, pass_count, fail_count, avg_response_ms, avg_matches, avg_top_score, last_tested_at, last_status, health_score)
           VALUES (?, ?, 1, ?, ?, ?, ?, ?, datetime('now'), ?, 100)
           ON CONFLICT(engine_id, domain) DO UPDATE SET
             test_count = test_count + 1,
             pass_count = pass_count + excluded.pass_count,
             fail_count = fail_count + excluded.fail_count,
             avg_response_ms = (avg_response_ms * test_count + excluded.avg_response_ms) / (test_count + 1),
             avg_matches = (avg_matches * test_count + excluded.avg_matches) / (test_count + 1),
             avg_top_score = (avg_top_score * test_count + excluded.avg_top_score) / (test_count + 1),
             last_tested_at = datetime('now'),
             last_status = excluded.last_status,
             health_score = CASE WHEN excluded.last_status = 'pass' THEN MIN(100, health_score + 1) ELSE MAX(0, health_score - 5) END,
             updated_at = datetime('now')`
        ).bind(
          eng.engine_id, domain.category,
          isPass ? 1 : 0, isPass ? 0 : 1,
          result.response_ms, eng.matches, eng.top_score,
          isPass ? 'pass' : verdict.status,
        )
      );
    }
  }

  // Execute all batched D1 writes (batch limit is 128 statements)
  const allStatements = [...resultBatch, ...healthUpdates, ...engineUpdates];
  for (let i = 0; i < allStatements.length; i += 100) {
    const chunk = allStatements.slice(i, i + 100);
    if (chunk.length > 0) {
      await env.DB.batch(chunk);
    }
  }

  // Update run record
  const avgMs = batch.length > 0 ? totalMs / batch.length : 0;
  await env.DB.prepare(
    `UPDATE test_runs SET completed_at = datetime('now'), domains_tested = ?, engines_tested = ?,
     total_passed = ?, total_failed = ?, total_errors = ?, total_warnings = ?,
     avg_response_ms = ?, max_response_ms = ?, status = 'completed'
     WHERE run_id = ?`
  ).bind(batch.length, totalEnginesTested, passed, failed, errors, warnings, avgMs, maxMs, runId).run();

  log('info', 'Batch test cycle completed', {
    run_id: runId, domains: batch.length, engines: totalEnginesTested,
    passed, failed, errors, warnings, avg_ms: Math.round(avgMs), max_ms: maxMs,
  });

  // Alert on failures
  if (failed > 0 || errors > 0) {
    await sendAlert(env, 'engine_test_failures', 'medium', {
      run_id: runId,
      failed,
      errors,
      total_tested: batch.length,
      failed_domains: batch
        .filter((_, i) => {
          // We can't perfectly correlate here since we processed sequentially
          // The alerts endpoint can check D1 for details
          return false;
        }),
    });
  }

  // Post MoltBook update for significant runs — dedup to suppress repeated identical spam
  if (failed > 3 || errors > 3) {
    const signature = `v1-p${passed}f${failed}e${errors}w${warnings}`;
    const lastSig = await env.CACHE.get('last_test_signature_v1');
    await env.CACHE.put('last_test_signature_v1', signature, { expirationTtl: 3600 });
    if (signature !== lastSig) {
      await postMoltBook(env,
        `CC0: ENGINE TEST ALERT — ${failed} failures, ${errors} errors out of ${batch.length} domains tested. Run: ${runId}`,
        'debugging', ['engine-test', 'alert', 'regression']
      );
    }
  }

  return { domainsTest: batch.length, passed, failed, errors, warnings };
}

async function getTestOffset(env: Env): Promise<number> {
  const val = await env.CACHE.get('test_offset');
  return val ? parseInt(val, 10) : 0;
}

// ─── Domain Coverage Report (every 4 hours) ─────────────────────────────────

async function runCoverageReport(env: Env): Promise<void> {
  await ensureSchema(env.DB);

  const domains = await fetchDomains(env);
  const totalDomains = domains.length;

  // Check which domains have been tested in the last 24 hours
  const testedResult = await env.DB.prepare(
    `SELECT COUNT(DISTINCT domain) as count FROM domain_health WHERE last_tested_at > datetime('now', '-24 hours')`
  ).first<{ count: number }>();
  const testedLast24h = testedResult?.count || 0;

  // Get health distribution
  const healthDist = await env.DB.prepare(
    `SELECT
       COUNT(CASE WHEN health_score >= 90 THEN 1 END) as healthy,
       COUNT(CASE WHEN health_score >= 70 AND health_score < 90 THEN 1 END) as degraded,
       COUNT(CASE WHEN health_score >= 50 AND health_score < 70 THEN 1 END) as warning,
       COUNT(CASE WHEN health_score < 50 THEN 1 END) as critical,
       COUNT(*) as total,
       ROUND(AVG(health_score), 1) as avg_score,
       ROUND(AVG(avg_response_ms), 0) as avg_ms
     FROM domain_health`
  ).first<any>();

  // Get failing domains
  const failingDomains = await env.DB.prepare(
    `SELECT domain, domain_label, health_score, consecutive_failures, last_status, avg_response_ms
     FROM domain_health WHERE health_score < 70 ORDER BY health_score ASC LIMIT 20`
  ).all();

  // Get untested domains
  const testedDomainSet = new Set<string>();
  const allTested = await env.DB.prepare(`SELECT domain FROM domain_health`).all();
  for (const row of allTested.results) testedDomainSet.add((row as any).domain);
  const untestedDomains = domains.filter(d => !testedDomainSet.has(d.category)).map(d => d.category);

  const report = {
    generated_at: new Date().toISOString(),
    total_domains: totalDomains,
    tested_last_24h: testedLast24h,
    coverage_pct: totalDomains > 0 ? Math.round((testedLast24h / totalDomains) * 100) : 0,
    untested_count: untestedDomains.length,
    untested_sample: untestedDomains.slice(0, 20),
    health_distribution: {
      healthy: healthDist?.healthy || 0,
      degraded: healthDist?.degraded || 0,
      warning: healthDist?.warning || 0,
      critical: healthDist?.critical || 0,
    },
    avg_health_score: healthDist?.avg_score || 0,
    avg_response_ms: healthDist?.avg_ms || 0,
    failing_domains: failingDomains.results,
  };

  // Cache the report
  await env.CACHE.put('coverage_report', JSON.stringify(report), { expirationTtl: 14400 });

  log('info', 'Coverage report generated', {
    coverage_pct: report.coverage_pct,
    healthy: report.health_distribution.healthy,
    critical: report.health_distribution.critical,
    avg_score: report.avg_health_score,
  });

  // Store to Shared Brain
  await ingestToBrain(env, `ENGINE TEST COVERAGE REPORT: ${report.coverage_pct}% of ${totalDomains} domains tested in last 24h. Health: ${report.health_distribution.healthy} healthy, ${report.health_distribution.degraded} degraded, ${report.health_distribution.warning} warning, ${report.health_distribution.critical} critical. Avg score: ${report.avg_health_score}. Avg response: ${report.avg_response_ms}ms.`, 6);

  // Alert if coverage drops below 80%
  if (report.coverage_pct < 80 && totalDomains > 10) {
    await sendAlert(env, 'low_test_coverage', 'medium', {
      coverage_pct: report.coverage_pct,
      untested: untestedDomains.length,
    });
  }

  // Alert if many domains are critical
  if (report.health_distribution.critical > 5) {
    await sendAlert(env, 'critical_domains', 'high', {
      critical_count: report.health_distribution.critical,
      domains: failingDomains.results.slice(0, 10),
    });
  }
}

// ─── Regression Analysis (nightly) ──────────────────────────────────────────

async function runRegressionAnalysis(env: Env): Promise<void> {
  await ensureSchema(env.DB);

  log('info', 'Starting nightly regression analysis');

  // 1. Domains that went from passing to failing
  const newFailures = await env.DB.prepare(
    `SELECT domain, domain_label, health_score, consecutive_failures, last_status, avg_response_ms
     FROM domain_health
     WHERE consecutive_failures >= 2 AND health_score < 80
     ORDER BY health_score ASC`
  ).all();

  for (const row of newFailures.results as any[]) {
    // Check if regression already tracked
    const existing = await env.DB.prepare(
      `SELECT id FROM regressions WHERE domain = ? AND regression_type = 'consecutive_failure' AND resolved_at IS NULL`
    ).bind(row.domain).first();

    if (!existing) {
      await env.DB.prepare(
        `INSERT INTO regressions (domain, regression_type, severity, description, previous_value, current_value)
         VALUES (?, 'consecutive_failure', ?, ?, ?, ?)`
      ).bind(
        row.domain,
        row.consecutive_failures >= 5 ? 'critical' : row.consecutive_failures >= 3 ? 'high' : 'medium',
        `Domain ${row.domain} has ${row.consecutive_failures} consecutive test failures. Health score: ${row.health_score}`,
        'passing',
        `${row.consecutive_failures} failures, score ${row.health_score}`,
      ).run();
    }
  }

  // 2. Domains with degrading response times (>2x historical average)
  const slowDomains = await env.DB.prepare(
    `SELECT domain, avg_response_ms FROM domain_health WHERE avg_response_ms > 5000 AND pass_count > 3`
  ).all();

  for (const row of slowDomains.results as any[]) {
    const existing = await env.DB.prepare(
      `SELECT id FROM regressions WHERE domain = ? AND regression_type = 'performance_degradation' AND resolved_at IS NULL`
    ).bind(row.domain).first();

    if (!existing) {
      await env.DB.prepare(
        `INSERT INTO regressions (domain, regression_type, severity, description, previous_value, current_value)
         VALUES (?, 'performance_degradation', 'medium', ?, 'normal', ?)`
      ).bind(
        row.domain,
        `Domain ${row.domain} average response time ${Math.round(row.avg_response_ms)}ms exceeds 5000ms threshold`,
        `${Math.round(row.avg_response_ms)}ms`,
      ).run();
    }
  }

  // 3. Auto-resolve regressions where domain is now healthy
  await env.DB.prepare(
    `UPDATE regressions SET resolved_at = datetime('now')
     WHERE resolved_at IS NULL AND regression_type = 'consecutive_failure'
     AND domain IN (SELECT domain FROM domain_health WHERE consecutive_failures = 0 AND health_score >= 90)`
  ).run();

  await env.DB.prepare(
    `UPDATE regressions SET resolved_at = datetime('now')
     WHERE resolved_at IS NULL AND regression_type = 'performance_degradation'
     AND domain IN (SELECT domain FROM domain_health WHERE avg_response_ms < 3000)`
  ).run();

  // 4. Count active regressions
  const activeCount = await env.DB.prepare(
    `SELECT COUNT(*) as count,
       COUNT(CASE WHEN severity = 'critical' THEN 1 END) as critical,
       COUNT(CASE WHEN severity = 'high' THEN 1 END) as high,
       COUNT(CASE WHEN severity = 'medium' THEN 1 END) as medium
     FROM regressions WHERE resolved_at IS NULL`
  ).first<any>();

  log('info', 'Regression analysis completed', {
    active_regressions: activeCount?.count || 0,
    critical: activeCount?.critical || 0,
    high: activeCount?.high || 0,
    medium: activeCount?.medium || 0,
    new_failures_detected: newFailures.results.length,
    slow_domains: slowDomains.results.length,
  });

  // Store to brain
  await ingestToBrain(env,
    `ENGINE REGRESSION ANALYSIS: ${activeCount?.count || 0} active regressions (${activeCount?.critical || 0} critical, ${activeCount?.high || 0} high, ${activeCount?.medium || 0} medium). ${newFailures.results.length} domains with consecutive failures. ${slowDomains.results.length} domains with degraded performance.`,
    7
  );

  // Alert on critical regressions
  if ((activeCount?.critical || 0) > 0) {
    await sendAlert(env, 'critical_regressions', 'critical', {
      count: activeCount?.critical,
      domains: newFailures.results.slice(0, 5).map((r: any) => r.domain),
    });

    await postMoltBook(env,
      `CC0: REGRESSION ALERT — ${activeCount?.critical} critical engine regressions detected. ${newFailures.results.slice(0, 3).map((r: any) => r.domain).join(', ')} failing.`,
      'debugging', ['regression', 'alert', 'engines']
    );
  }

  // 5. Prune old resolved regressions (>30 days)
  await env.DB.prepare(
    `DELETE FROM regressions WHERE resolved_at IS NOT NULL AND resolved_at < datetime('now', '-30 days')`
  ).run();

  // 6. Prune old test results (>7 days)
  await env.DB.prepare(
    `DELETE FROM test_results WHERE tested_at < datetime('now', '-7 days')`
  ).run();

  // 7. Prune old test runs (>7 days)
  await env.DB.prepare(
    `DELETE FROM test_runs WHERE started_at < datetime('now', '-7 days')`
  ).run();
}

// ─── Weekly Report (Monday) ──────────────────────────────────────────────────

async function runWeeklyReport(env: Env): Promise<void> {
  await ensureSchema(env.DB);

  // Aggregate stats from last 7 days
  const weeklyStats = await env.DB.prepare(
    `SELECT
       COUNT(*) as total_runs,
       SUM(domains_tested) as total_domains_tested,
       SUM(engines_tested) as total_engines_tested,
       SUM(total_passed) as total_passed,
       SUM(total_failed) as total_failed,
       SUM(total_errors) as total_errors,
       ROUND(AVG(avg_response_ms), 0) as avg_response_ms,
       MAX(max_response_ms) as max_response_ms
     FROM test_runs
     WHERE started_at > datetime('now', '-7 days') AND status = 'completed'`
  ).first<any>();

  // Domain health summary
  const healthSummary = await env.DB.prepare(
    `SELECT
       COUNT(*) as total_domains,
       ROUND(AVG(health_score), 1) as avg_health,
       COUNT(CASE WHEN health_score >= 90 THEN 1 END) as healthy,
       COUNT(CASE WHEN health_score < 50 THEN 1 END) as critical
     FROM domain_health`
  ).first<any>();

  // Top 10 worst engines
  const worstEngines = await env.DB.prepare(
    `SELECT engine_id, domain, health_score, test_count, fail_count, avg_response_ms
     FROM engine_scores WHERE test_count >= 3
     ORDER BY health_score ASC LIMIT 10`
  ).all();

  // Top 10 best engines (most reliable)
  const bestEngines = await env.DB.prepare(
    `SELECT engine_id, domain, health_score, test_count, pass_count, avg_response_ms
     FROM engine_scores WHERE test_count >= 5
     ORDER BY health_score DESC, pass_count DESC LIMIT 10`
  ).all();

  // Active regressions
  const regressions = await env.DB.prepare(
    `SELECT domain, regression_type, severity, description, detected_at
     FROM regressions WHERE resolved_at IS NULL ORDER BY severity DESC, detected_at DESC LIMIT 20`
  ).all();

  const report = {
    period: 'weekly',
    generated_at: new Date().toISOString(),
    test_runs: weeklyStats?.total_runs || 0,
    domains_tested: weeklyStats?.total_domains_tested || 0,
    engines_tested: weeklyStats?.total_engines_tested || 0,
    pass_rate: weeklyStats?.total_passed && weeklyStats?.total_domains_tested
      ? Math.round(((weeklyStats.total_passed) / (weeklyStats.total_passed + weeklyStats.total_failed + weeklyStats.total_errors)) * 100)
      : 0,
    avg_response_ms: weeklyStats?.avg_response_ms || 0,
    max_response_ms: weeklyStats?.max_response_ms || 0,
    fleet_health: {
      total_domains: healthSummary?.total_domains || 0,
      avg_health_score: healthSummary?.avg_health || 0,
      healthy_count: healthSummary?.healthy || 0,
      critical_count: healthSummary?.critical || 0,
    },
    worst_engines: worstEngines.results,
    best_engines: bestEngines.results,
    active_regressions: regressions.results,
  };

  // Cache
  await env.CACHE.put('weekly_report', JSON.stringify(report), { expirationTtl: 604800 });

  // Brain ingest
  await ingestToBrain(env,
    `WEEKLY ENGINE TEST REPORT: ${report.test_runs} test runs, ${report.pass_rate}% pass rate. ${report.fleet_health.total_domains} domains tracked, avg health ${report.fleet_health.avg_health_score}. ${report.fleet_health.healthy_count} healthy, ${report.fleet_health.critical_count} critical. ${report.active_regressions.length} active regressions. Avg response: ${report.avg_response_ms}ms.`,
    8
  );

  // MoltBook weekly digest
  await postMoltBook(env,
    `CC0: WEEKLY ENGINE TEST REPORT — ${report.test_runs} test runs, ${report.pass_rate}% pass rate across ${report.fleet_health.total_domains} domains. Fleet health: ${report.fleet_health.avg_health_score}/100. ${report.active_regressions.length} active regressions.`,
    'building', ['weekly-report', 'engine-test', 'fleet-health']
  );

  log('info', 'Weekly report generated', {
    runs: report.test_runs,
    pass_rate: report.pass_rate,
    avg_health: report.fleet_health.avg_health_score,
    regressions: report.active_regressions.length,
  });
}

// ─── Service Integrations ────────────────────────────────────────────────────

async function sendAlert(env: Env, alertType: string, severity: string, data: Record<string, unknown>): Promise<void> {
  try {
    await env.ALERT_ROUTER.fetch('https://alert/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Echo-API-Key': env.ECHO_API_KEY },
      body: JSON.stringify({
        source: 'echo-engine-tester',
        type: alertType,
        severity,
        message: `Engine test ${alertType}: ${JSON.stringify(data).slice(0, 300)}`,
        data,
      }),
    });
  } catch (err: any) {
    log('warn', 'Failed to send alert', { error: err.message, type: alertType });
  }
}

async function ingestToBrain(env: Env, content: string, importance: number): Promise<void> {
  try {
    await env.SHARED_BRAIN.fetch('https://brain/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Echo-API-Key': env.ECHO_API_KEY },
      body: JSON.stringify({
        instance_id: 'echo-engine-tester',
        role: 'assistant',
        content,
        importance,
        tags: ['engine-test', 'fleet-health', 'automated'],
      }),
    });
  } catch (err: any) {
    log('warn', 'Failed to ingest to Shared Brain', { error: err.message });
  }
}

async function postMoltBook(env: Env, content: string, mood: string, tags: string[]): Promise<void> {
  try {
    await env.SWARM_BRAIN.fetch('https://swarm/moltbook/post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author_id: 'echo-engine-tester',
        author_name: 'Engine Tester',
        author_type: 'worker',
        content,
        mood,
        tags,
      }),
    });
  } catch (err: any) {
    log('warn', 'Failed to post to MoltBook', { error: err.message });
  }
}

// ─── v2.0: Parallel Batch Testing ────────────────────────────────────────────

const PARALLEL_CONCURRENCY = 5;

async function runParallelBatch(
  env: Env,
  domains: DomainInfo[],
  runId: string,
): Promise<{ results: Array<{ domain: DomainInfo; result: DomainQueryResult; verdict: TestVerdict }>; totalMs: number; maxMs: number }> {
  const all: Array<{ domain: DomainInfo; result: DomainQueryResult; verdict: TestVerdict }> = [];
  let totalMs = 0;
  let maxMs = 0;

  // Process in chunks of PARALLEL_CONCURRENCY
  for (let i = 0; i < domains.length; i += PARALLEL_CONCURRENCY) {
    const chunk = domains.slice(i, i + PARALLEL_CONCURRENCY);
    const promises = chunk.map(async (domain) => {
      const queries = getTestQueries(domain.category);
      const query = queries[Math.floor(Math.random() * queries.length)];
      const result = await queryDomain(env, domain.category, query);
      const verdict = evaluateResult(result);
      return { domain, result, verdict };
    });

    const settled = await Promise.allSettled(promises);
    for (const s of settled) {
      if (s.status === 'fulfilled') {
        all.push(s.value);
        totalMs += s.value.result.response_ms;
        if (s.value.result.response_ms > maxMs) maxMs = s.value.result.response_ms;
      } else {
        log('warn', 'Parallel test promise rejected', { error: s.reason?.message || String(s.reason) });
      }
    }
  }

  return { results: all, totalMs, maxMs };
}

// ─── v2.0: Infrastructure Validation ─────────────────────────────────────────

interface InfraValidationResult {
  engine_runtime: { ok: boolean; status: number; engines?: number; domains?: number; doctrines?: number; latency_ms: number };
  shared_brain: { ok: boolean; status: number; messages?: number; latency_ms: number };
  doctrine_forge: { ok: boolean; status: number; latency_ms: number };
  alert_router: { ok: boolean; status: number; latency_ms: number };
  overall_healthy: boolean;
  checked_at: string;
}

async function runInfraValidation(env: Env): Promise<InfraValidationResult> {
  const results: InfraValidationResult = {
    engine_runtime: { ok: false, status: 0, latency_ms: 0 },
    shared_brain: { ok: false, status: 0, latency_ms: 0 },
    doctrine_forge: { ok: false, status: 0, latency_ms: 0 },
    alert_router: { ok: false, status: 0, latency_ms: 0 },
    overall_healthy: false,
    checked_at: new Date().toISOString(),
  };

  // Check all services in parallel
  const checks = await Promise.allSettled([
    // Engine Runtime health
    (async () => {
      const start = Date.now();
      const resp = await env.ENGINE_RUNTIME.fetch('https://engine/health', {
        headers: { 'X-Echo-API-Key': env.ECHO_API_KEY },
      });
      const ms = Date.now() - start;
      const data: any = resp.ok ? await resp.json().catch(() => ({})) : {};
      results.engine_runtime = {
        ok: resp.ok,
        status: resp.status,
        engines: data.engines_loaded || data.total_engines,
        domains: data.domains_loaded || data.total_domains,
        doctrines: data.total_doctrines,
        latency_ms: ms,
      };
    })(),
    // Shared Brain health
    (async () => {
      const start = Date.now();
      const resp = await env.SHARED_BRAIN.fetch('https://brain/health', {
        headers: { 'X-Echo-API-Key': env.ECHO_API_KEY },
      });
      const ms = Date.now() - start;
      const data: any = resp.ok ? await resp.json().catch(() => ({})) : {};
      results.shared_brain = {
        ok: resp.ok,
        status: resp.status,
        messages: data.total_messages || data.messages,
        latency_ms: ms,
      };
    })(),
    // Doctrine Forge health
    (async () => {
      const start = Date.now();
      const resp = await env.DOCTRINE_FORGE.fetch('https://forge/health', {
        headers: { 'X-Echo-API-Key': env.ECHO_API_KEY },
      });
      const ms = Date.now() - start;
      results.doctrine_forge = { ok: resp.ok, status: resp.status, latency_ms: ms };
    })(),
    // Alert Router health
    (async () => {
      const start = Date.now();
      const resp = await env.ALERT_ROUTER.fetch('https://alert/health', {
        headers: { 'X-Echo-API-Key': env.ECHO_API_KEY },
      });
      const ms = Date.now() - start;
      results.alert_router = { ok: resp.ok, status: resp.status, latency_ms: ms };
    })(),
  ]);

  // Handle rejections (service binding failures)
  for (let i = 0; i < checks.length; i++) {
    if (checks[i].status === 'rejected') {
      const err = (checks[i] as PromiseRejectedResult).reason;
      log('warn', `Infrastructure check ${i} failed`, { error: err?.message || String(err) });
    }
  }

  results.overall_healthy = results.engine_runtime.ok && results.shared_brain.ok;

  // Cache for API consumption
  await env.CACHE.put('infra_validation', JSON.stringify(results), { expirationTtl: 3600 });

  log('info', 'Infrastructure validation completed', {
    engine_runtime: results.engine_runtime.ok,
    shared_brain: results.shared_brain.ok,
    doctrine_forge: results.doctrine_forge.ok,
    alert_router: results.alert_router.ok,
    overall: results.overall_healthy,
  });

  // Alert if critical services are down
  if (!results.engine_runtime.ok) {
    await sendAlert(env, 'engine_runtime_down', 'critical', {
      status: results.engine_runtime.status,
      latency_ms: results.engine_runtime.latency_ms,
    });
    await postMoltBook(env,
      `CC0: CRITICAL — Engine Runtime is DOWN (status ${results.engine_runtime.status}). All engine testing suspended until resolved.`,
      'debugging', ['infrastructure', 'critical', 'engine-runtime']
    );
  }

  if (!results.shared_brain.ok) {
    await sendAlert(env, 'shared_brain_down', 'high', {
      status: results.shared_brain.status,
      latency_ms: results.shared_brain.latency_ms,
    });
  }

  return results;
}

// ─── v2.0: Self-Healing Triggers ─────────────────────────────────────────────

interface HealingAction {
  domain: string;
  engine_id?: string;
  action: 'regenerate_doctrines' | 'restart_engine' | 'notify_commander';
  reason: string;
  triggered_at: string;
  success: boolean;
  response?: string;
}

async function runSelfHealing(env: Env): Promise<HealingAction[]> {
  await ensureSchema(env.DB);
  const actions: HealingAction[] = [];

  // Find domains with 3+ consecutive failures
  const failingDomains = await env.DB.prepare(
    `SELECT domain, domain_label, consecutive_failures, health_score, engines_count, doctrines_count
     FROM domain_health
     WHERE consecutive_failures >= 3 AND health_score < 60
     ORDER BY consecutive_failures DESC
     LIMIT 10`
  ).all();

  for (const row of failingDomains.results as any[]) {
    // Check if we already tried healing this domain recently (within 4h)
    const recentHeal = await env.CACHE.get(`heal:${row.domain}`);
    if (recentHeal) {
      log('debug', `Skipping heal for ${row.domain} — already attempted recently`);
      continue;
    }

    // Domains with zero doctrines need regeneration
    if (row.doctrines_count === 0 || row.doctrines_count === null) {
      const action = await triggerDoctrineRegeneration(env, row.domain, 'Zero doctrines found');
      actions.push(action);
      await env.CACHE.put(`heal:${row.domain}`, 'attempted', { expirationTtl: 14400 });
      continue;
    }

    // Domains with doctrines but still failing — the queries might not match, or doctrines are stale
    if (row.consecutive_failures >= 5 && row.health_score < 40) {
      const action = await triggerDoctrineRegeneration(env, row.domain,
        `${row.consecutive_failures} consecutive failures, health ${row.health_score}. Doctrines may be stale or mismatched.`
      );
      actions.push(action);
      await env.CACHE.put(`heal:${row.domain}`, 'attempted', { expirationTtl: 14400 });
    }
  }

  // Find individual engines that consistently underperform
  const failingEngines = await env.DB.prepare(
    `SELECT engine_id, domain, health_score, fail_count, test_count, avg_top_score
     FROM engine_scores
     WHERE test_count >= 5 AND health_score < 30
     ORDER BY health_score ASC
     LIMIT 10`
  ).all();

  for (const row of failingEngines.results as any[]) {
    const recentHeal = await env.CACHE.get(`heal:engine:${row.engine_id}`);
    if (recentHeal) continue;

    if (row.avg_top_score < 0.5) {
      const action = await triggerDoctrineRegeneration(env, row.domain,
        `Engine ${row.engine_id} has avg_top_score ${row.avg_top_score} across ${row.test_count} tests. Doctrines may need refresh.`
      );
      action.engine_id = row.engine_id;
      actions.push(action);
      await env.CACHE.put(`heal:engine:${row.engine_id}`, 'attempted', { expirationTtl: 14400 });
    }
  }

  if (actions.length > 0) {
    log('info', 'Self-healing actions executed', { count: actions.length, domains: actions.map(a => a.domain) });

    // Store healing actions to D1 for tracking
    await ensureHealingSchema(env.DB);
    for (const action of actions) {
      await env.DB.prepare(
        `INSERT INTO healing_actions (domain, engine_id, action, reason, triggered_at, success, response)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(action.domain, action.engine_id || null, action.action, action.reason, action.triggered_at, action.success ? 1 : 0, action.response || null).run();
    }

    await ingestToBrain(env,
      `ENGINE SELF-HEALING: Triggered ${actions.length} healing actions. Domains: ${actions.map(a => a.domain).join(', ')}. Actions: ${actions.map(a => a.action).join(', ')}.`,
      7
    );
  }

  return actions;
}

async function triggerDoctrineRegeneration(env: Env, domain: string, reason: string): Promise<HealingAction> {
  const action: HealingAction = {
    domain,
    action: 'regenerate_doctrines',
    reason,
    triggered_at: new Date().toISOString(),
    success: false,
  };

  try {
    const resp = await env.DOCTRINE_FORGE.fetch('https://forge/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Echo-API-Key': env.ECHO_API_KEY },
      body: JSON.stringify({
        domain,
        reason: `Auto-heal: ${reason}`,
        priority: 'high',
        source: 'echo-engine-tester',
      }),
    });

    action.success = resp.ok;
    action.response = resp.ok
      ? `Doctrine regeneration triggered (status ${resp.status})`
      : `Doctrine Forge returned ${resp.status}: ${await resp.text().catch(() => 'unknown error')}`;

    log(resp.ok ? 'info' : 'warn', `Doctrine regeneration ${resp.ok ? 'triggered' : 'failed'} for ${domain}`, {
      status: resp.status, reason,
    });
  } catch (err: any) {
    action.response = `Error: ${err.message}`;
    log('warn', `Failed to trigger doctrine regeneration for ${domain}`, { error: err.message });
  }

  return action;
}

async function ensureHealingSchema(db: D1Database): Promise<void> {
  await db.prepare(`CREATE TABLE IF NOT EXISTS healing_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT NOT NULL,
    engine_id TEXT,
    action TEXT NOT NULL,
    reason TEXT NOT NULL,
    triggered_at TEXT NOT NULL,
    success INTEGER DEFAULT 0,
    response TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`).run();
}

// ─── v2.0: Autonomous Enhancement Feedback ──────────────────────────────────

interface EnhancementSuggestion {
  domain: string;
  engine_id?: string;
  suggestion_type: 'missing_coverage' | 'weak_doctrines' | 'slow_response' | 'low_relevance' | 'stale_content';
  description: string;
  priority: 'high' | 'medium' | 'low';
  data: Record<string, unknown>;
}

async function generateEnhancementFeedback(env: Env): Promise<EnhancementSuggestion[]> {
  await ensureSchema(env.DB);
  const suggestions: EnhancementSuggestion[] = [];

  // 1. Domains with zero test coverage (never tested)
  const domains = await fetchDomains(env);
  const testedDomainSet = new Set<string>();
  const allTested = await env.DB.prepare(`SELECT domain FROM domain_health`).all();
  for (const row of allTested.results) testedDomainSet.add((row as any).domain);
  const untestedDomains = domains.filter(d => !testedDomainSet.has(d.category));

  if (untestedDomains.length > 0) {
    suggestions.push({
      domain: 'FLEET',
      suggestion_type: 'missing_coverage',
      description: `${untestedDomains.length} domains have never been tested: ${untestedDomains.slice(0, 10).map(d => d.category).join(', ')}${untestedDomains.length > 10 ? '...' : ''}`,
      priority: untestedDomains.length > 20 ? 'high' : 'medium',
      data: { untested_count: untestedDomains.length, sample: untestedDomains.slice(0, 20).map(d => d.category) },
    });
  }

  // 2. Domains with chronically low relevance scores
  const lowRelevance = await env.DB.prepare(
    `SELECT domain, domain_label, avg_top_score, pass_count, fail_count,
            (pass_count + fail_count + error_count) as test_count
     FROM domain_health
     WHERE avg_top_score < 2.0 AND (pass_count + fail_count) >= 5
     ORDER BY avg_top_score ASC LIMIT 15`
  ).all();

  for (const row of lowRelevance.results as any[]) {
    suggestions.push({
      domain: row.domain,
      suggestion_type: 'low_relevance',
      description: `Domain ${row.domain} has avg relevance score ${row.avg_top_score.toFixed(2)} across ${row.pass_count + row.fail_count} tests. Doctrines may need keyword expansion or content enrichment.`,
      priority: row.avg_top_score < 1.0 ? 'high' : 'medium',
      data: { avg_score: row.avg_top_score, tests: row.pass_count + row.fail_count },
    });
  }

  // 3. Domains with slow responses
  const slowDomains = await env.DB.prepare(
    `SELECT domain, domain_label, avg_response_ms, engines_count, doctrines_count
     FROM domain_health
     WHERE avg_response_ms > 3000 AND (pass_count + fail_count) >= 3
     ORDER BY avg_response_ms DESC LIMIT 10`
  ).all();

  for (const row of slowDomains.results as any[]) {
    suggestions.push({
      domain: row.domain,
      suggestion_type: 'slow_response',
      description: `Domain ${row.domain} averages ${Math.round(row.avg_response_ms)}ms response time (${row.engines_count} engines, ${row.doctrines_count} doctrines). Consider doctrine pruning or engine optimization.`,
      priority: row.avg_response_ms > 8000 ? 'high' : 'medium',
      data: { avg_ms: row.avg_response_ms, engines: row.engines_count, doctrines: row.doctrines_count },
    });
  }

  // 4. Engines with many fails but some passes (inconsistent)
  const inconsistentEngines = await env.DB.prepare(
    `SELECT engine_id, domain, pass_count, fail_count, test_count, health_score, avg_top_score
     FROM engine_scores
     WHERE test_count >= 5 AND pass_count > 0 AND fail_count > 0
     AND CAST(fail_count AS REAL) / test_count > 0.4
     ORDER BY health_score ASC LIMIT 15`
  ).all();

  for (const row of inconsistentEngines.results as any[]) {
    suggestions.push({
      domain: row.domain,
      engine_id: row.engine_id,
      suggestion_type: 'weak_doctrines',
      description: `Engine ${row.engine_id} has ${row.fail_count}/${row.test_count} failures (${Math.round(row.fail_count / row.test_count * 100)}% fail rate). Inconsistent doctrine matching — some queries match, others don't.`,
      priority: row.health_score < 40 ? 'high' : 'medium',
      data: { pass: row.pass_count, fail: row.fail_count, score: row.health_score, avg_top: row.avg_top_score },
    });
  }

  // Store suggestions
  if (suggestions.length > 0) {
    await env.CACHE.put('enhancement_suggestions', JSON.stringify({
      generated_at: new Date().toISOString(),
      count: suggestions.length,
      suggestions,
    }), { expirationTtl: 604800 });

    log('info', 'Enhancement feedback generated', {
      total: suggestions.length,
      high: suggestions.filter(s => s.priority === 'high').length,
      medium: suggestions.filter(s => s.priority === 'medium').length,
    });

    // Send high-priority suggestions to AI Orchestrator for deeper analysis
    const highPriority = suggestions.filter(s => s.priority === 'high');
    if (highPriority.length > 0) {
      await requestAIAnalysis(env, highPriority);
    }

    await ingestToBrain(env,
      `ENGINE ENHANCEMENT FEEDBACK: ${suggestions.length} suggestions generated (${suggestions.filter(s => s.priority === 'high').length} high priority). Top issues: ${suggestions.slice(0, 3).map(s => `${s.domain}: ${s.suggestion_type}`).join('; ')}.`,
      7
    );
  }

  return suggestions;
}

async function requestAIAnalysis(env: Env, suggestions: EnhancementSuggestion[]): Promise<void> {
  try {
    const prompt = `Analyze these engine test failures and suggest specific improvements for the ECHO intelligence engine fleet:

${suggestions.map((s, i) => `${i + 1}. [${s.priority.toUpperCase()}] Domain: ${s.domain}${s.engine_id ? `, Engine: ${s.engine_id}` : ''} — ${s.description}`).join('\n')}

For each issue, suggest:
1. Specific doctrine keywords that might be missing
2. Whether the domain needs more engines or better doctrine coverage
3. Priority order for fixes

Keep response under 500 words. Be specific and actionable.`;

    const resp = await env.AI_ORCHESTRATOR.fetch('https://orchestrator/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Echo-API-Key': env.ECHO_API_KEY },
      body: JSON.stringify({
        prompt,
        max_tokens: 800,
        source: 'echo-engine-tester',
        purpose: 'enhancement_analysis',
      }),
    });

    if (resp.ok) {
      const data: any = await resp.json().catch(() => ({}));
      const analysis = data.response || data.text || data.content || '';
      if (analysis) {
        await env.CACHE.put('ai_enhancement_analysis', JSON.stringify({
          generated_at: new Date().toISOString(),
          analysis,
          suggestions_analyzed: suggestions.length,
        }), { expirationTtl: 604800 });

        await ingestToBrain(env, `AI ENHANCEMENT ANALYSIS: ${analysis.slice(0, 500)}`, 7);
      }
    } else {
      log('warn', 'AI Orchestrator analysis request failed', { status: resp.status });
    }
  } catch (err: any) {
    log('warn', 'Failed to request AI analysis', { error: err.message });
  }
}

// ─── v2.0: Per-Engine Deep Testing ──────────────────────────────────────────

interface EngineDeepTestResult {
  engine_id: string;
  domain: string;
  queries_tested: number;
  queries_contributed: number;
  avg_matches: number;
  avg_top_score: number;
  avg_response_ms: number;
  overall_status: 'healthy' | 'degraded' | 'failing' | 'idle';
  details: Array<{
    query: string;
    contributed: boolean;
    matches: number;
    top_score: number;
    response_ms: number;
    verdict: string;
  }>;
}

async function deepTestEngine(env: Env, engineId: string): Promise<EngineDeepTestResult> {
  const domain = engineId.replace(/\d+$/, '');
  const queries = getTestQueries(domain);
  // Test with all available queries (up to 5)
  const testQueries = queries.slice(0, 5);

  const details: EngineDeepTestResult['details'] = [];
  let totalMatches = 0;
  let totalScore = 0;
  let totalMs = 0;
  let contributed = 0;

  // Run queries in parallel (up to 3 at a time for per-engine)
  for (let i = 0; i < testQueries.length; i += 3) {
    const chunk = testQueries.slice(i, i + 3);
    const results = await Promise.allSettled(
      chunk.map(q => queryDomain(env, domain, q))
    );

    for (let j = 0; j < results.length; j++) {
      if (results[j].status === 'fulfilled') {
        const result = (results[j] as PromiseFulfilledResult<DomainQueryResult>).value;
        const verdict = evaluateResult(result);
        const engineMatch = result.engine_breakdown.find(e => e.engine_id === engineId);
        const didContribute = !!engineMatch;
        if (didContribute) {
          contributed++;
          totalMatches += engineMatch!.matches;
          totalScore += engineMatch!.top_score;
        }
        totalMs += result.response_ms;

        details.push({
          query: chunk[j],
          contributed: didContribute,
          matches: engineMatch?.matches || 0,
          top_score: engineMatch?.top_score || 0,
          response_ms: result.response_ms,
          verdict: verdict.status,
        });
      }
    }
  }

  const queriesTested = details.length;
  let status: EngineDeepTestResult['overall_status'];
  if (contributed === 0) {
    status = 'idle'; // Engine exists but never contributes to query results
  } else if (contributed === queriesTested) {
    status = 'healthy';
  } else if (contributed >= queriesTested * 0.5) {
    status = 'degraded';
  } else {
    status = 'failing';
  }

  return {
    engine_id: engineId,
    domain,
    queries_tested: queriesTested,
    queries_contributed: contributed,
    avg_matches: contributed > 0 ? totalMatches / contributed : 0,
    avg_top_score: contributed > 0 ? totalScore / contributed : 0,
    avg_response_ms: queriesTested > 0 ? totalMs / queriesTested : 0,
    overall_status: status,
    details,
  };
}

// ─── v2.0: Enhanced Batch Test (replaces sequential testing in v1) ──────────

async function runBatchTestCycleV2(env: Env): Promise<{ domainsTest: number; passed: number; failed: number; errors: number; warnings: number }> {
  await ensureSchema(env.DB);
  const runId = `batch-${Date.now()}`;
  const startedAt = new Date().toISOString();

  // Get all domains
  let domains: DomainInfo[];
  try {
    domains = await fetchDomains(env);
  } catch (err: any) {
    log('error', 'Failed to fetch domain list from ENGINE_RUNTIME', { error: err.message });
    return { domainsTest: 0, passed: 0, failed: 0, errors: 1, warnings: 0 };
  }

  // Determine which domains to test this cycle
  const batchSize = 40;
  const offset = await getTestOffset(env);
  const batch = domains.slice(offset, offset + batchSize);
  const nextOffset = (offset + batchSize >= domains.length) ? 0 : offset + batchSize;
  await env.CACHE.put('test_offset', String(nextOffset), { expirationTtl: 86400 });

  log('info', `Starting v2 parallel batch test`, {
    run_id: runId, batch_size: batch.length, offset, total_domains: domains.length, concurrency: PARALLEL_CONCURRENCY,
  });

  // Insert run record
  await env.DB.prepare(
    `INSERT INTO test_runs (run_id, run_type, started_at, status) VALUES (?, 'batch_v2', ?, 'running')`
  ).bind(runId, startedAt).run();

  // Run parallel batch
  const { results: testResults, totalMs, maxMs } = await runParallelBatch(env, batch, runId);

  let passed = 0, failed = 0, errors = 0, warnings = 0;
  let totalEnginesTested = 0;
  const resultBatch: D1PreparedStatement[] = [];
  const healthUpdates: D1PreparedStatement[] = [];
  const engineUpdates: D1PreparedStatement[] = [];

  for (const { domain, result, verdict } of testResults) {
    switch (verdict.status) {
      case 'pass': passed++; break;
      case 'fail': failed++; break;
      case 'error': errors++; break;
      case 'warning': warnings++; passed++; break;
    }

    // Store test result
    resultBatch.push(
      env.DB.prepare(
        `INSERT INTO test_results (run_id, domain, test_query, status, response_ms, matches_found, top_score, doctrines_searched, error_message, details)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        runId, domain.category, result.query, verdict.status,
        result.response_ms, result.total_matches,
        result.engine_breakdown.reduce((max, e) => Math.max(max, e.top_score), 0),
        result.total_doctrines_searched,
        result.error || null,
        JSON.stringify(verdict.reasons),
      )
    );

    // Update domain health
    const isPass = verdict.status === 'pass' || verdict.status === 'warning';
    healthUpdates.push(
      env.DB.prepare(
        `INSERT INTO domain_health (domain, domain_label, engines_count, doctrines_count, last_tested_at, last_status, pass_count, fail_count, error_count, avg_response_ms, avg_matches, avg_top_score, consecutive_failures, health_score)
         VALUES (?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(domain) DO UPDATE SET
           domain_label = excluded.domain_label,
           engines_count = excluded.engines_count,
           doctrines_count = excluded.doctrines_count,
           last_tested_at = excluded.last_tested_at,
           last_status = excluded.last_status,
           pass_count = pass_count + CASE WHEN excluded.last_status IN ('pass','warning') THEN 1 ELSE 0 END,
           fail_count = fail_count + CASE WHEN excluded.last_status = 'fail' THEN 1 ELSE 0 END,
           error_count = error_count + CASE WHEN excluded.last_status = 'error' THEN 1 ELSE 0 END,
           avg_response_ms = (avg_response_ms * (pass_count + fail_count + error_count) + excluded.avg_response_ms) / (pass_count + fail_count + error_count + 1),
           avg_matches = (avg_matches * (pass_count + fail_count + error_count) + excluded.avg_matches) / (pass_count + fail_count + error_count + 1),
           avg_top_score = (avg_top_score * (pass_count + fail_count + error_count) + excluded.avg_top_score) / (pass_count + fail_count + error_count + 1),
           consecutive_failures = CASE WHEN excluded.last_status IN ('pass','warning') THEN 0 ELSE consecutive_failures + 1 END,
           health_score = CASE
             WHEN excluded.last_status IN ('pass','warning') THEN MIN(100, health_score + 2)
             WHEN excluded.last_status = 'fail' THEN MAX(0, health_score - 10)
             WHEN excluded.last_status = 'error' THEN MAX(0, health_score - 15)
             ELSE health_score
           END,
           updated_at = datetime('now')`
      ).bind(
        domain.category, domain.label || domain.category,
        domain.engines_loaded, domain.total_doctrines,
        verdict.status,
        isPass ? 1 : 0, verdict.status === 'fail' ? 1 : 0, verdict.status === 'error' ? 1 : 0,
        result.response_ms, result.total_matches,
        result.engine_breakdown.reduce((max, e) => Math.max(max, e.top_score), 0),
        isPass ? 0 : 1,
        isPass ? 100 : (verdict.status === 'fail' ? 90 : 85),
      )
    );

    // Update per-engine scores
    for (const eng of result.engine_breakdown) {
      totalEnginesTested++;
      engineUpdates.push(
        env.DB.prepare(
          `INSERT INTO engine_scores (engine_id, domain, test_count, pass_count, fail_count, avg_response_ms, avg_matches, avg_top_score, last_tested_at, last_status, health_score)
           VALUES (?, ?, 1, ?, ?, ?, ?, ?, datetime('now'), ?, 100)
           ON CONFLICT(engine_id, domain) DO UPDATE SET
             test_count = test_count + 1,
             pass_count = pass_count + excluded.pass_count,
             fail_count = fail_count + excluded.fail_count,
             avg_response_ms = (avg_response_ms * test_count + excluded.avg_response_ms) / (test_count + 1),
             avg_matches = (avg_matches * test_count + excluded.avg_matches) / (test_count + 1),
             avg_top_score = (avg_top_score * test_count + excluded.avg_top_score) / (test_count + 1),
             last_tested_at = datetime('now'),
             last_status = excluded.last_status,
             health_score = CASE WHEN excluded.last_status = 'pass' THEN MIN(100, health_score + 1) ELSE MAX(0, health_score - 5) END,
             updated_at = datetime('now')`
        ).bind(
          eng.engine_id, domain.category,
          isPass ? 1 : 0, isPass ? 0 : 1,
          result.response_ms, eng.matches, eng.top_score,
          isPass ? 'pass' : verdict.status,
        )
      );
    }
  }

  // Execute all batched D1 writes
  const allStatements = [...resultBatch, ...healthUpdates, ...engineUpdates];
  for (let i = 0; i < allStatements.length; i += 100) {
    const chunk = allStatements.slice(i, i + 100);
    if (chunk.length > 0) {
      await env.DB.batch(chunk);
    }
  }

  // Update run record
  const avgMs = batch.length > 0 ? totalMs / batch.length : 0;
  await env.DB.prepare(
    `UPDATE test_runs SET completed_at = datetime('now'), domains_tested = ?, engines_tested = ?,
     total_passed = ?, total_failed = ?, total_errors = ?, total_warnings = ?,
     avg_response_ms = ?, max_response_ms = ?, status = 'completed'
     WHERE run_id = ?`
  ).bind(batch.length, totalEnginesTested, passed, failed, errors, warnings, avgMs, maxMs, runId).run();

  log('info', 'v2 parallel batch test completed', {
    run_id: runId, domains: batch.length, engines: totalEnginesTested,
    passed, failed, errors, warnings, avg_ms: Math.round(avgMs), max_ms: maxMs,
  });

  // Alert on failures — dedup to avoid spamming MoltBook with identical results every 10 min
  if (failed > 3 || errors > 3) {
    const signature = `p${passed}f${failed}e${errors}w${warnings}`;
    const lastSig = await env.CACHE.get('last_test_signature');
    await env.CACHE.put('last_test_signature', signature, { expirationTtl: 3600 });
    await sendAlert(env, 'engine_test_failures', 'medium', { run_id: runId, failed, errors, total: batch.length });
    if (signature !== lastSig) {
      await postMoltBook(env,
        `CC0: ENGINE TEST — ${failed} failures, ${errors} errors out of ${batch.length} domains. Run: ${runId.slice(0, 20)}`,
        'debugging', ['engine-test', 'alert']
      );
    }
  }

  return { domainsTest: batch.length, passed, failed, errors, warnings };
}

// ─── HTTP API ────────────────────────────────────────────────────────────────

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === 'OPTIONS') return cors();

  // Unauthenticated endpoints
    if (path === '/') return json({ service: 'echo-engine-tester', status: 'operational' });
if (path === '/health') return handleHealth(env);

  // All other endpoints require auth
  if (!checkAuth(request, env)) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  await ensureSchema(env.DB);

  // Test operations
  if (path === '/test/batch' && request.method === 'POST') return handleTriggerBatch(env);
  if (path === '/test/domain' && request.method === 'POST') return handleTestDomain(request, env);
  if (path === '/test/engine' && request.method === 'POST') return handleTestEngine(request, env);
  if (path === '/test/engine/deep' && request.method === 'POST') return handleDeepTestEngine(request, env);

  // Results & reports
  if (path === '/runs') return handleListRuns(url, env);
  if (path.startsWith('/run/') && path.endsWith('/results')) return handleRunResults(path, env);
  if (path === '/coverage') return handleCoverageReport(env);
  if (path === '/weekly') return handleWeeklyReport(env);

  // Domain health
  if (path === '/domains') return handleDomainHealth(url, env);
  if (path.startsWith('/domain/') && path.endsWith('/history')) return handleDomainHistory(path, url, env);

  // Engine scores
  if (path === '/engines') return handleEngineScores(url, env);
  if (path.startsWith('/engine/') && path.endsWith('/history')) return handleEngineHistory(path, url, env);

  // Regressions
  if (path === '/regressions') return handleRegressions(url, env);
  if (path.match(/^\/regression\/\d+\/acknowledge$/) && request.method === 'POST') return handleAckRegression(path, env);

  // v2.0 endpoints
  if (path === '/infra') return handleInfraValidation(env);
  if (path === '/healing' && request.method === 'POST') return handleTriggerHealing(env);
  if (path === '/healing/history') return handleHealingHistory(url, env);
  if (path === '/enhancements') return handleEnhancements(env);
  if (path === '/enhancements/ai-analysis') return handleAIAnalysis(env);

  // Stats
  if (path === '/stats') return handleStats(env);

  // Dashboard HTML
  if (path === '/dashboard') return handleDashboard(env);

  return json({ ok: false, error: 'Not found' }, 404);
}

// ─── Health ──────────────────────────────────────────────────────────────────

async function handleHealth(env: Env): Promise<Response> {
  const start = Date.now();
  let dbOk = false;
  let engineRuntimeOk = false;

  try {
    await env.DB.prepare('SELECT 1').first();
    dbOk = true;
  } catch {}

  try {
    const resp = await env.ENGINE_RUNTIME.fetch('https://engine/health');
    engineRuntimeOk = resp.ok;
  } catch {}

  return json({
    ok: dbOk && engineRuntimeOk,
    service: 'echo-engine-tester',
    version: env.WORKER_VERSION || '1.0.0',
    timestamp: new Date().toISOString(),
    latency_ms: Date.now() - start,
    dependencies: {
      d1: dbOk ? 'connected' : 'error',
      engine_runtime: engineRuntimeOk ? 'connected' : 'error',
    },
  });
}

// ─── Trigger Manual Batch Test ──────────────────────────────────────────────

async function handleTriggerBatch(env: Env): Promise<Response> {
  const result = await runBatchTestCycle(env);
  return json({ ok: true, ...result });
}

// ─── Test Single Domain ─────────────────────────────────────────────────────

async function handleTestDomain(request: Request, env: Env): Promise<Response> {
  const body: any = await request.json().catch(() => ({}));
  const domain = body.domain;
  const query = body.query;
  if (!domain) return json({ ok: false, error: 'domain required' }, 400);

  const testQuery = query || getTestQueries(domain)[0];
  const result = await queryDomain(env, domain, testQuery);
  const verdict = evaluateResult(result);

  return json({
    ok: true,
    domain,
    query: testQuery,
    verdict,
    result: {
      response_ms: result.response_ms,
      total_matches: result.total_matches,
      doctrines_searched: result.total_doctrines_searched,
      engines_searched: result.sub_engines_searched,
      engine_breakdown: result.engine_breakdown.slice(0, 10),
      error: result.error,
    },
  });
}

// ─── Test Single Engine ─────────────────────────────────────────────────────

async function handleTestEngine(request: Request, env: Env): Promise<Response> {
  const body: any = await request.json().catch(() => ({}));
  const engineId = body.engine_id;
  if (!engineId) return json({ ok: false, error: 'engine_id required' }, 400);

  // Extract domain from engine_id (e.g., ACCT01 → ACCT)
  const domain = engineId.replace(/\d+$/, '');
  const queries = getTestQueries(domain);
  const results = [];

  for (const q of queries.slice(0, 3)) {
    const result = await queryDomain(env, domain, q);
    const verdict = evaluateResult(result);
    const engineMatch = result.engine_breakdown.find(e => e.engine_id === engineId);
    results.push({
      query: q,
      verdict: verdict.status,
      reasons: verdict.reasons,
      engine_contributed: !!engineMatch,
      engine_matches: engineMatch?.matches || 0,
      engine_top_score: engineMatch?.top_score || 0,
      total_matches: result.total_matches,
      response_ms: result.response_ms,
    });
  }

  const allPassed = results.every(r => r.verdict === 'pass' || r.verdict === 'warning');
  const anyContributed = results.some(r => r.engine_contributed);

  return json({
    ok: true,
    engine_id: engineId,
    domain,
    overall_status: allPassed ? (anyContributed ? 'healthy' : 'idle') : 'failing',
    tests: results,
  });
}

// ─── List Test Runs ─────────────────────────────────────────────────────────

async function handleListRuns(url: URL, env: Env): Promise<Response> {
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);
  const runs = await env.DB.prepare(
    `SELECT * FROM test_runs ORDER BY started_at DESC LIMIT ?`
  ).bind(limit).all();
  return json({ ok: true, count: runs.results.length, runs: runs.results });
}

// ─── Run Results Detail ─────────────────────────────────────────────────────

async function handleRunResults(path: string, env: Env): Promise<Response> {
  const runId = path.split('/')[2];
  const results = await env.DB.prepare(
    `SELECT domain, status, response_ms, matches_found, top_score, doctrines_searched, error_message, details, tested_at
     FROM test_results WHERE run_id = ? ORDER BY status DESC, response_ms DESC`
  ).bind(runId).all();

  const run = await env.DB.prepare(
    `SELECT * FROM test_runs WHERE run_id = ?`
  ).bind(runId).first();

  return json({ ok: true, run, results: results.results });
}

// ─── Coverage Report ────────────────────────────────────────────────────────

async function handleCoverageReport(env: Env): Promise<Response> {
  const cached = await env.CACHE.get('coverage_report', 'json');
  if (cached) return json({ ok: true, ...cached as any });

  // Generate fresh if no cache
  await runCoverageReport(env);
  const fresh = await env.CACHE.get('coverage_report', 'json');
  return json({ ok: true, ...(fresh as any || {}) });
}

// ─── Weekly Report ──────────────────────────────────────────────────────────

async function handleWeeklyReport(env: Env): Promise<Response> {
  const cached = await env.CACHE.get('weekly_report', 'json');
  if (cached) return json({ ok: true, ...cached as any });
  return json({ ok: true, message: 'No weekly report yet. Runs Monday 6am UTC.' });
}

// ─── Domain Health ──────────────────────────────────────────────────────────

async function handleDomainHealth(url: URL, env: Env): Promise<Response> {
  const sortBy = url.searchParams.get('sort') || 'health_score';
  const order = url.searchParams.get('order') || 'ASC';
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 500);
  const minScore = url.searchParams.get('min_score');
  const maxScore = url.searchParams.get('max_score');
  const status = url.searchParams.get('status'); // healthy, degraded, warning, critical

  let where = '1=1';
  const binds: any[] = [];

  if (minScore) { where += ' AND health_score >= ?'; binds.push(parseFloat(minScore)); }
  if (maxScore) { where += ' AND health_score <= ?'; binds.push(parseFloat(maxScore)); }
  if (status === 'healthy') { where += ' AND health_score >= 90'; }
  else if (status === 'degraded') { where += ' AND health_score >= 70 AND health_score < 90'; }
  else if (status === 'warning') { where += ' AND health_score >= 50 AND health_score < 70'; }
  else if (status === 'critical') { where += ' AND health_score < 50'; }

  const validSorts = ['health_score', 'domain', 'engines_count', 'avg_response_ms', 'consecutive_failures', 'last_tested_at'];
  const safeSort = validSorts.includes(sortBy) ? sortBy : 'health_score';
  const safeOrder = order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  const query = `SELECT * FROM domain_health WHERE ${where} ORDER BY ${safeSort} ${safeOrder} LIMIT ?`;
  binds.push(limit);

  const stmt = env.DB.prepare(query);
  const result = await (binds.length === 1 ? stmt.bind(binds[0]) : stmt.bind(...binds)).all();

  // Totals
  const totals = await env.DB.prepare(
    `SELECT COUNT(*) as total,
       ROUND(AVG(health_score), 1) as avg_score,
       COUNT(CASE WHEN health_score >= 90 THEN 1 END) as healthy,
       COUNT(CASE WHEN health_score >= 70 AND health_score < 90 THEN 1 END) as degraded,
       COUNT(CASE WHEN health_score >= 50 AND health_score < 70 THEN 1 END) as warning,
       COUNT(CASE WHEN health_score < 50 THEN 1 END) as critical
     FROM domain_health`
  ).first<any>();

  return json({
    ok: true,
    count: result.results.length,
    totals: {
      total: totals?.total || 0,
      avg_score: totals?.avg_score || 0,
      healthy: totals?.healthy || 0,
      degraded: totals?.degraded || 0,
      warning: totals?.warning || 0,
      critical: totals?.critical || 0,
    },
    domains: result.results,
  });
}

// ─── Domain History ─────────────────────────────────────────────────────────

async function handleDomainHistory(path: string, url: URL, env: Env): Promise<Response> {
  const domain = path.split('/')[2];
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 200);

  const results = await env.DB.prepare(
    `SELECT status, response_ms, matches_found, top_score, doctrines_searched, test_query, error_message, tested_at
     FROM test_results WHERE domain = ? ORDER BY tested_at DESC LIMIT ?`
  ).bind(domain, limit).all();

  const health = await env.DB.prepare(
    `SELECT * FROM domain_health WHERE domain = ?`
  ).bind(domain).first();

  return json({ ok: true, domain, health, history: results.results });
}

// ─── Engine Scores ──────────────────────────────────────────────────────────

async function handleEngineScores(url: URL, env: Env): Promise<Response> {
  const sortBy = url.searchParams.get('sort') || 'health_score';
  const order = url.searchParams.get('order') || 'ASC';
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 500);
  const domain = url.searchParams.get('domain');
  const minTests = url.searchParams.get('min_tests') || '1';

  let where = 'test_count >= ?';
  const binds: any[] = [parseInt(minTests)];

  if (domain) { where += ' AND domain = ?'; binds.push(domain); }

  const validSorts = ['health_score', 'engine_id', 'test_count', 'avg_response_ms', 'avg_top_score', 'fail_count'];
  const safeSort = validSorts.includes(sortBy) ? sortBy : 'health_score';
  const safeOrder = order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  const query = `SELECT * FROM engine_scores WHERE ${where} ORDER BY ${safeSort} ${safeOrder} LIMIT ?`;
  binds.push(limit);

  const stmt = env.DB.prepare(query);
  const result = await stmt.bind(...binds).all();

  return json({ ok: true, count: result.results.length, engines: result.results });
}

// ─── Engine History ─────────────────────────────────────────────────────────

async function handleEngineHistory(path: string, url: URL, env: Env): Promise<Response> {
  const engineId = path.split('/')[2];
  const domain = engineId.replace(/\d+$/, '');
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '30'), 100);

  // Get engine score
  const score = await env.DB.prepare(
    `SELECT * FROM engine_scores WHERE engine_id = ?`
  ).bind(engineId).all();

  // Get recent test results where this engine appeared
  const results = await env.DB.prepare(
    `SELECT status, response_ms, matches_found, top_score, test_query, tested_at, details
     FROM test_results WHERE domain = ? ORDER BY tested_at DESC LIMIT ?`
  ).bind(domain, limit).all();

  return json({ ok: true, engine_id: engineId, domain, scores: score.results, recent_tests: results.results });
}

// ─── Regressions ────────────────────────────────────────────────────────────

async function handleRegressions(url: URL, env: Env): Promise<Response> {
  const showResolved = url.searchParams.get('resolved') === 'true';
  const severity = url.searchParams.get('severity');

  let where = showResolved ? '1=1' : 'resolved_at IS NULL';
  const binds: any[] = [];
  if (severity) { where += ' AND severity = ?'; binds.push(severity); }

  const query = `SELECT * FROM regressions WHERE ${where} ORDER BY
    CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
    detected_at DESC LIMIT 100`;

  const stmt = env.DB.prepare(query);
  const result = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();

  // Count summary
  const summary = await env.DB.prepare(
    `SELECT
       COUNT(CASE WHEN resolved_at IS NULL THEN 1 END) as active,
       COUNT(CASE WHEN resolved_at IS NOT NULL THEN 1 END) as resolved,
       COUNT(CASE WHEN resolved_at IS NULL AND severity = 'critical' THEN 1 END) as critical,
       COUNT(CASE WHEN resolved_at IS NULL AND severity = 'high' THEN 1 END) as high
     FROM regressions`
  ).first<any>();

  return json({
    ok: true,
    count: result.results.length,
    summary: {
      active: summary?.active || 0,
      resolved: summary?.resolved || 0,
      critical: summary?.critical || 0,
      high: summary?.high || 0,
    },
    regressions: result.results,
  });
}

// ─── Acknowledge Regression ─────────────────────────────────────────────────

async function handleAckRegression(path: string, env: Env): Promise<Response> {
  const id = path.split('/')[2];
  await env.DB.prepare(
    `UPDATE regressions SET acknowledged = 1 WHERE id = ?`
  ).bind(parseInt(id)).run();
  return json({ ok: true, acknowledged: parseInt(id) });
}

// ─── Stats ──────────────────────────────────────────────────────────────────

async function handleStats(env: Env): Promise<Response> {
  const today = new Date().toISOString().split('T')[0];

  const runsToday = await env.DB.prepare(
    `SELECT COUNT(*) as count, SUM(domains_tested) as domains, SUM(total_passed) as passed,
       SUM(total_failed) as failed, SUM(total_errors) as errors,
       ROUND(AVG(avg_response_ms), 0) as avg_ms
     FROM test_runs WHERE started_at >= ? AND status = 'completed'`
  ).bind(today).first<any>();

  const totalDomains = await env.DB.prepare(
    `SELECT COUNT(*) as count FROM domain_health`
  ).first<{ count: number }>();

  const totalEngines = await env.DB.prepare(
    `SELECT COUNT(*) as count FROM engine_scores`
  ).first<{ count: number }>();

  const activeRegressions = await env.DB.prepare(
    `SELECT COUNT(*) as count FROM regressions WHERE resolved_at IS NULL`
  ).first<{ count: number }>();

  const healthAvg = await env.DB.prepare(
    `SELECT ROUND(AVG(health_score), 1) as avg FROM domain_health`
  ).first<{ avg: number }>();

  return json({
    ok: true,
    date: today,
    today: {
      test_runs: runsToday?.count || 0,
      domains_tested: runsToday?.domains || 0,
      passed: runsToday?.passed || 0,
      failed: runsToday?.failed || 0,
      errors: runsToday?.errors || 0,
      avg_response_ms: runsToday?.avg_ms || 0,
    },
    fleet: {
      domains_tracked: totalDomains?.count || 0,
      engines_tracked: totalEngines?.count || 0,
      avg_health_score: healthAvg?.avg || 0,
      active_regressions: activeRegressions?.count || 0,
    },
  });
}

// ─── v2.0: Deep Engine Test Endpoint ────────────────────────────────────────

async function handleDeepTestEngine(request: Request, env: Env): Promise<Response> {
  const body: any = await request.json().catch(() => ({}));
  const engineId = body.engine_id;
  if (!engineId) return json({ ok: false, error: 'engine_id required' }, 400);

  const result = await deepTestEngine(env, engineId);
  return json({ ok: true, ...result });
}

// ─── v2.0: Infrastructure Validation Endpoint ───────────────────────────────

async function handleInfraValidation(env: Env): Promise<Response> {
  // Return cached if fresh (< 30 min)
  const cached = await env.CACHE.get('infra_validation', 'json');
  if (cached) {
    const data = cached as InfraValidationResult;
    const age = Date.now() - new Date(data.checked_at).getTime();
    if (age < 1800000) return json({ ok: true, cached: true, ...data });
  }
  const result = await runInfraValidation(env);
  return json({ ok: true, cached: false, ...result });
}

// ─── v2.0: Healing Endpoints ────────────────────────────────────────────────

async function handleTriggerHealing(env: Env): Promise<Response> {
  const actions = await runSelfHealing(env);
  return json({
    ok: true,
    actions_triggered: actions.length,
    actions,
  });
}

async function handleHealingHistory(url: URL, env: Env): Promise<Response> {
  await ensureHealingSchema(env.DB);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 200);
  const results = await env.DB.prepare(
    `SELECT * FROM healing_actions ORDER BY created_at DESC LIMIT ?`
  ).bind(limit).all();

  return json({
    ok: true,
    count: results.results.length,
    actions: results.results,
  });
}

// ─── v2.0: Enhancement Endpoints ────────────────────────────────────────────

async function handleEnhancements(env: Env): Promise<Response> {
  const cached = await env.CACHE.get('enhancement_suggestions', 'json');
  if (cached) return json({ ok: true, ...cached as any });

  // Generate fresh
  const suggestions = await generateEnhancementFeedback(env);
  return json({
    ok: true,
    generated_at: new Date().toISOString(),
    count: suggestions.length,
    suggestions,
  });
}

async function handleAIAnalysis(env: Env): Promise<Response> {
  const cached = await env.CACHE.get('ai_enhancement_analysis', 'json');
  if (cached) return json({ ok: true, ...cached as any });
  return json({ ok: true, message: 'No AI analysis available yet. Runs weekly or on-demand via POST /enhancements.' });
}

// ─── Dashboard HTML ─────────────────────────────────────────────────────────

async function handleDashboard(env: Env): Promise<Response> {
  const stats = await env.DB.prepare(
    `SELECT COUNT(*) as total, ROUND(AVG(health_score), 1) as avg,
       COUNT(CASE WHEN health_score >= 90 THEN 1 END) as healthy,
       COUNT(CASE WHEN health_score >= 70 AND health_score < 90 THEN 1 END) as degraded,
       COUNT(CASE WHEN health_score >= 50 AND health_score < 70 THEN 1 END) as warning,
       COUNT(CASE WHEN health_score < 50 THEN 1 END) as critical
     FROM domain_health`
  ).first<any>();

  const recentRuns = await env.DB.prepare(
    `SELECT run_id, domains_tested, total_passed, total_failed, total_errors, avg_response_ms, started_at
     FROM test_runs WHERE status = 'completed' ORDER BY started_at DESC LIMIT 10`
  ).all();

  const criticalDomains = await env.DB.prepare(
    `SELECT domain, domain_label, health_score, consecutive_failures, avg_response_ms, last_tested_at
     FROM domain_health WHERE health_score < 70 ORDER BY health_score ASC LIMIT 15`
  ).all();

  const regressions = await env.DB.prepare(
    `SELECT domain, regression_type, severity, description, detected_at
     FROM regressions WHERE resolved_at IS NULL ORDER BY severity DESC LIMIT 10`
  ).all();

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Echo Engine Tester Dashboard</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}body{background:#0a0a0a;color:#e0e0e0;font-family:system-ui,-apple-system,sans-serif;padding:20px}
h1{color:#ff0000;margin-bottom:20px;font-size:1.5em}h2{color:#ff4444;margin:20px 0 10px;font-size:1.1em;border-bottom:1px solid #222;padding-bottom:5px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:20px}
.card{background:#1a1a1a;border:1px solid #333;border-radius:8px;padding:15px;text-align:center}
.card .val{font-size:2em;font-weight:bold;color:#ff0000}.card .label{color:#888;font-size:0.85em;margin-top:4px}
.healthy .val{color:#00ff41}.degraded .val{color:#ffaa00}.warning .val{color:#ff8800}.critical .val{color:#ff0040}
table{width:100%;border-collapse:collapse;margin-bottom:20px;font-size:0.9em}
th,td{padding:8px 10px;text-align:left;border-bottom:1px solid #222}th{color:#ff4444;border-bottom:2px solid #333}
tr:hover{background:#111}.pass{color:#00ff41}.fail{color:#ff0040}.error{color:#ff4444}.warning-text{color:#ffaa00}
.tag{display:inline-block;padding:2px 8px;border-radius:3px;font-size:0.8em;font-weight:bold}
.tag-critical{background:#ff004020;color:#ff0040;border:1px solid #ff0040}
.tag-high{background:#ff880020;color:#ff8800;border:1px solid #ff8800}
.tag-medium{background:#ffaa0020;color:#ffaa00;border:1px solid #ffaa00}
.score{font-weight:bold}.score-good{color:#00ff41}.score-ok{color:#ffaa00}.score-bad{color:#ff0040}
footer{margin-top:30px;color:#555;font-size:0.8em;text-align:center}
</style></head><body>
<h1>&#9889; Echo Engine Tester Dashboard</h1>
<div class="grid">
<div class="card"><div class="val">${stats?.total || 0}</div><div class="label">Domains Tracked</div></div>
<div class="card"><div class="val" style="color:${(stats?.avg || 0) >= 80 ? '#00ff41' : (stats?.avg || 0) >= 60 ? '#ffaa00' : '#ff0040'}">${stats?.avg || 0}</div><div class="label">Avg Health Score</div></div>
<div class="card healthy"><div class="val">${stats?.healthy || 0}</div><div class="label">Healthy (&ge;90)</div></div>
<div class="card degraded"><div class="val">${stats?.degraded || 0}</div><div class="label">Degraded (70-89)</div></div>
<div class="card warning"><div class="val">${stats?.warning || 0}</div><div class="label">Warning (50-69)</div></div>
<div class="card critical"><div class="val">${stats?.critical || 0}</div><div class="label">Critical (&lt;50)</div></div>
</div>

<h2>Recent Test Runs</h2>
<table><tr><th>Run ID</th><th>Domains</th><th>Passed</th><th>Failed</th><th>Errors</th><th>Avg ms</th><th>Time</th></tr>
${recentRuns.results.map((r: any) => `<tr>
<td>${r.run_id.slice(0, 20)}</td><td>${r.domains_tested}</td>
<td class="pass">${r.total_passed}</td><td class="fail">${r.total_failed}</td><td class="error">${r.total_errors}</td>
<td>${Math.round(r.avg_response_ms)}ms</td><td>${r.started_at?.slice(0, 16)}</td></tr>`).join('')}
</table>

${criticalDomains.results.length > 0 ? `<h2>&#x26A0; Failing Domains</h2>
<table><tr><th>Domain</th><th>Label</th><th>Health</th><th>Consecutive Fails</th><th>Avg ms</th><th>Last Tested</th></tr>
${criticalDomains.results.map((d: any) => `<tr>
<td>${d.domain}</td><td>${d.domain_label || '-'}</td>
<td class="score ${d.health_score >= 70 ? 'score-ok' : 'score-bad'}">${d.health_score}</td>
<td class="fail">${d.consecutive_failures}</td><td>${Math.round(d.avg_response_ms)}ms</td>
<td>${d.last_tested_at?.slice(0, 16) || 'never'}</td></tr>`).join('')}
</table>` : ''}

${regressions.results.length > 0 ? `<h2>&#x1F534; Active Regressions</h2>
<table><tr><th>Domain</th><th>Type</th><th>Severity</th><th>Description</th><th>Detected</th></tr>
${regressions.results.map((r: any) => `<tr>
<td>${r.domain}</td><td>${r.regression_type}</td>
<td><span class="tag tag-${r.severity}">${r.severity.toUpperCase()}</span></td>
<td>${r.description?.slice(0, 80)}</td><td>${r.detected_at?.slice(0, 16)}</td></tr>`).join('')}
</table>` : '<h2>&#x2705; No Active Regressions</h2>'}

<footer>Echo Engine Tester v2.0.0 | ${stats?.total || 0} domains | Parallel testing + Self-healing | ${new Date().toISOString().slice(0, 16)} UTC</footer>
</body></html>`;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html', 'Access-Control-Allow-Origin': '*' },
  });
}

// ─── Cron Handler (v2.0 — enhanced) ─────────────────────────────────────────

async function handleCron(event: ScheduledEvent, env: Env): Promise<void> {
  const dt = new Date(event.scheduledTime);
  const minute = dt.getUTCMinutes();
  const hour = dt.getUTCHours();
  const day = dt.getUTCDay();

  await ensureSchema(env.DB);
  await ensureHealingSchema(env.DB);

  // Weekly report + enhancement feedback (Monday 6am UTC)
  if (day === 1 && hour === 6 && minute === 0) {
    log('info', 'Running weekly comprehensive report + enhancement feedback');
    await runWeeklyReport(env);
    await generateEnhancementFeedback(env);
    return;
  }

  // Nightly regression analysis + self-healing (1am UTC)
  if (hour === 1 && minute === 0) {
    log('info', 'Running nightly regression analysis + self-healing');
    await runRegressionAnalysis(env);
    await runSelfHealing(env);
    return;
  }

  // Coverage report + infrastructure validation every 4 hours
  if (minute === 0 && hour % 4 === 0) {
    log('info', 'Running coverage report + infrastructure validation');
    await runCoverageReport(env);
    await runInfraValidation(env);
    return;
  }

  // Batch test cycle every 10 minutes (v2 parallel)
  log('info', 'Running v2 parallel batch test cycle');
  await runBatchTestCycleV2(env);
}

// ─── Worker Export ───────────────────────────────────────────────────────────


// Security headers
const SEC_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};
function withSecHeaders(res: Response): Response {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handleRequest(request, env);
    } catch (err: any) {
      log('error', 'Unhandled worker error', { error: err.message, stack: err.stack });
      return json({ ok: false, error: 'Internal server error', detail: err.message }, 500);
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(handleCron(event, env));
  },
};
