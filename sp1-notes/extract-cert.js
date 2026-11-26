const fs = require("fs");

function extractSigningCertificate(xml) {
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

  return [
    "-----BEGIN CERTIFICATE-----",
    ...lines,
    "-----END CERTIFICATE-----",
    ""
  ].join("\n");
}

if (require.main === module) {
  const xml = fs.readFileSync("certs/idp-metadata.xml", "utf8");
  fs.writeFileSync("certs/keycloak.pem", extractSigningCertificate(xml));
  console.log("Certificat Keycloak enregistré !");
}

module.exports = { extractSigningCertificate };
