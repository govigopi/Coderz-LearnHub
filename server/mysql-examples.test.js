const {test}=require("node:test");
const assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const path=require("node:path");
const python=process.env.PYTHON || "python";
const available=spawnSync(python,["--version"],{encoding:"utf8",timeout:10000}).status === 0;
test("portable SQL example results match using SQLite (not a MySQL server)",{skip:!available},()=>{
 const result=spawnSync(python,[path.join(__dirname,"check-mysql-examples.py")],{encoding:"utf8",timeout:10000});
 assert.equal(result.status,0,result.stderr || String(result.error || "SQL check failed"));
 assert.ok(result.stdout.includes("5 portable SQL example result sets verified"));
});
