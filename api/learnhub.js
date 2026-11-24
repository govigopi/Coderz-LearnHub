const { waitUntil } = require("@vercel/functions");
const { initializeDatabase } = require("../server/database");

process.env.BUILTIN_CONTENT ||= "files";
const vercelHosts = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
].filter(Boolean);
const allowedOrigins = [
  ...(process.env.CLIENT_ORIGIN || "").split(",").map(origin => origin.trim()).filter(Boolean),
  ...vercelHosts.map(host => `https://${host}`),
];
if (allowedOrigins.length) process.env.CLIENT_ORIGIN = [...new Set(allowedOrigins)].join(",");
if (vercelHosts.length) process.env.PUBLIC_APP_URL ||= `https://${vercelHosts[0]}/`;

const app = require("../server/app");
app.locals.waitUntil = waitUntil;

const requiredVariables = ["MONGODB_URI", "APP_SECRET", "ADMIN_SETUP_CODE", "ADMIN_RECOVERY_CODE"];
let databaseReady;

function connect() {
  databaseReady ||= initializeDatabase(process.env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  }).catch(error => {
    databaseReady = undefined;
    throw error;
  });
  return databaseReady;
}

function unavailable(res, body) {
  res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  const route = url.searchParams.get("__learnhub_route");
  url.searchParams.delete("__learnhub_route");
  if (url.pathname === "/api/learnhub" && route) url.pathname = `/api/${route}`;
  req.url = url.pathname + url.search;

  const missing = requiredVariables.filter(name => !process.env[name]);
  if (missing.length) {
    console.error("Missing LearnHub environment variables:", missing.join(", "));
    return unavailable(res, { status: "unavailable", message: "Server configuration is incomplete." });
  }

  try {
    await connect();
  } catch (error) {
    console.error("LearnHub database initialization failed:", error.name);
    return unavailable(res, { status: "unavailable", database: "disconnected" });
  }
  return app(req, res);
};
