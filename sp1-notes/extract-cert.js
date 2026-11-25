
const fs = require("fs");

const xml = fs.readFileSync(
  "certs/idp-metadata.xml",
  "utf8"
);

const descriptor = xml.match(
  /<(?:(?:\w+):)?KeyDescriptor\b[^>]*use=["']signing["'][^>]*>[\s\S]*?<\/(?:(?:\w+):)?KeyDescriptor>/
);

if (!descriptor) {
  throw new Error("Certificat de signature introuvable");
}

const match = descriptor[0].match(
  /<(?:\w+:)?X509Certificate>\s*([\s\S]*?)\s*<\/(?:\w+:)?X509Certificate>/
);

if (!match) {
  throw new Error("X509Certificate introuvable");
}

const base64 = match[1].replace(/\s/g, "");
const lines = base64.match(/.{1,64}/g);

const pem = [
  "-----BEGIN CERTIFICATE-----",
  ...lines,
  "-----END CERTIFICATE-----",
  ""
].join("\n");

fs.writeFileSync("certs/keycloak.pem", pem);

console.log("Certificat Keycloak enregistré !");
