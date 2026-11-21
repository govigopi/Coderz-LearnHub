import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";

const source = (await readFile(new URL("./src/api.js", import.meta.url), "utf8"))
  .replace("import.meta.env.VITE_API_URL", "undefined");
let sequence = 0;
const load = () => import(`data:text/javascript;base64,${Buffer.from(source + `\n// load ${sequence++}`).toString("base64")}`);

test("browser identity persists and separates browser profiles", async () => {
  if (!globalThis.crypto) globalThis.crypto = webcrypto;
  let stored = new Map();
  globalThis.localStorage = { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) };
  const first = await load();
  const reload = await load();
  assert.equal(first.STUDENT_ID, reload.STUDENT_ID);
  stored = new Map();
  assert.notEqual(first.STUDENT_ID, (await load()).STUDENT_ID);
  stored.set("coderz_student_id", "invalid student!");
  assert.match((await load()).STUDENT_ID, /^student-[a-z0-9-]+$/);
  globalThis.localStorage = { getItem() { throw new Error("Storage blocked"); } };
  assert.match((await load()).STUDENT_ID, /^student-[a-z0-9-]+$/);
  delete globalThis.localStorage;
});

test("signed-in API calls use account identity, cookies, and CSRF instead of the old browser ID", async () => {
  if (!globalThis.crypto) globalThis.crypto = webcrypto;
  const previousFetch = globalThis.fetch;
  const saved = new Map([["coderz_student_id", "student-00000000-0000-4000-8000-000000000001"]]);
  globalThis.localStorage = { getItem: key => saved.get(key), setItem: (key,value) => saved.set(key,value) };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({url,options});
    const result = url.endsWith("/auth/login") ? {user:{id:"account-1",studentId:"user-account-1",name:"Learner",role:"student"},csrfToken:"test-csrf"} : {};
    return new Response(JSON.stringify(result), {status:200,headers:{"Content-Type":"application/json"}});
  };
  try {
    const api = await load();
    await api.loginAccount({rollNo:"CA001",dob:"01012000",role:"student"});
    await api.getSubject("python");
    assert.ok(calls.at(-1).url.includes("studentId=user-account-1"));
    const courseId="123456789012345678901234";
    await api.getSubject("python",courseId);
    assert.ok(calls.at(-1).url.includes("enrollmentCourseId="+courseId));
    await api.startAttempt("module-id",courseId);
    assert.equal(JSON.parse(calls.at(-1).options.body).enrollmentCourseId,courseId);
    assert.equal(calls.at(-1).options.credentials,"include");
    assert.equal(calls.at(-1).options.headers["X-CSRF-Token"],"test-csrf");
    assert.equal(JSON.parse(calls.at(-1).options.body).studentId,"user-account-1");
    await api.logoutAccount();
    await api.getSubject("python");
    assert.ok(calls.at(-1).url.includes(api.STUDENT_ID));
    assert.equal(calls.at(-1).options.headers["X-CSRF-Token"],undefined);
  } finally {
    globalThis.fetch=previousFetch;
    delete globalThis.localStorage;
  }
});
