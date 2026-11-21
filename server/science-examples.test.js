const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");
const python = process.env.PYTHON || "python";
const localTools = path.resolve(__dirname, "../.local/science-tools");
const env = { ...process.env, OMP_NUM_THREADS: "1", OPENBLAS_NUM_THREADS: "1", MKL_NUM_THREADS: "1" };
if (existsSync(localTools)) env.PYTHONPATH = [localTools, process.env.PYTHONPATH].filter(Boolean).join(path.delimiter);
const hasPython = spawnSync(python, ["--version"], { encoding: "utf8", timeout: 10000 }).status === 0;
const hasLibraries = hasPython && spawnSync(python, ["-c", "import numpy,pandas,sklearn"], { encoding: "utf8", env, timeout: 30000 }).status === 0;
for (const [mode, available] of [["standard", hasPython], ["libraries", hasLibraries]]) {
  test(`Data Science ${mode} examples and artifacts match expected results`, { skip: !available }, () => {
    const result = spawnSync(python, [path.join(__dirname, "check-science-examples.py")], {
      encoding: "utf8", timeout: 60000, env: { ...env, SCIENCE_CHECK: mode }
    });
    assert.equal(result.status, 0, result.stderr || String(result.error || "Science example check failed"));
    assert.ok(result.stdout.includes("verified"));
  });
}
