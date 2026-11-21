const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const python = process.env.PYTHON || "python";
const hasPython = spawnSync(python, ["--version"], { encoding: "utf8", timeout: 10000 }).status === 0;
const hasLibraries = hasPython && spawnSync(python, ["-c", "import numpy,pandas,matplotlib,seaborn"], { encoding: "utf8", timeout: 30000 }).status === 0;
for (const [mode, available] of [["standard", hasPython], ["libraries", hasLibraries]]) {
  test(`Data Analyst ${mode} example outputs match expected results`, { skip: !available }, () => {
    const result = spawnSync(python, [path.join(__dirname, "check-analyst-examples.py")], {
      encoding: "utf8", timeout: 60000, env: { ...process.env, ANALYST_CHECK: mode, MPLBACKEND: "Agg" }
    });
    assert.equal(result.status, 0, result.stderr || String(result.error || "Analyst example check failed"));
    assert.ok(result.stdout.includes("verified"));
  });
}
