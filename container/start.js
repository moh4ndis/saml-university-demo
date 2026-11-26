const { randomBytes } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { extractSigningCertificate } = require("./extract-cert");

async function loadMetadata(url) {
  const deadline = Date.now() + 120_000;
  let lastError;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) {
        throw new Error(`Keycloak returned HTTP ${response.status}`);
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      await delay(2_000);
    }
  }

  throw new Error(`Unable to fetch SAML metadata from ${url}: ${lastError.message}`);
}

async function start() {
  const metadata = await loadMetadata(process.env.KEYCLOAK_METADATA_URL);
  process.env.SAML_IDP_CERT = extractSigningCertificate(metadata);
  process.env.SESSION_SECRET ||= randomBytes(32).toString("hex");
  require("./server");
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
