
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const passport = require("passport");
const { Strategy: SamlStrategy } =
  require("@node-saml/passport-saml");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3001;

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET manquant");
}

// Session locale de SP2
app.use(session({
  name: "library.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: false
  }
}));

app.use(passport.initialize());
app.use(passport.session());

// Configuration SAML de SP2
const samlStrategy = new SamlStrategy(
  {
    entryPoint:
      "http://localhost:8080/realms/universite/protocol/saml",

    issuer:
      "http://localhost:3001/saml/metadata",

    callbackUrl:
      "http://localhost:3001/saml/acs",

    idpCert: process.env.SAML_IDP_CERT || fs.readFileSync(
      path.join(__dirname, "certs/keycloak.pem"),
      "utf8"
    ),

    audience:
      "http://localhost:3001/saml/metadata",

    wantAuthnResponseSigned: true,
    validateInResponseTo: "always"
  },

  (profile, done) => {
    done(null, {
      nameID: profile.nameID,
      sessionIndex: profile.sessionIndex
    });
  }
);

passport.use("saml", samlStrategy);

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// Protection des pages
function requireAuth(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }

  res.redirect("/login");
}

// Accueil
app.get("/", (req, res) => {
  res.redirect("/library");
});

// Démarrer SAML
app.get(
  "/login",
  passport.authenticate("saml")
);

// Recevoir la SAMLResponse
app.post(
  "/saml/acs",
  express.urlencoded({ extended: false }),
  passport.authenticate("saml", {
    failureRedirect: "/error"
  }),
  (req, res) => {
    res.redirect("/library");
  }
);

// Page protégée
app.get("/library", requireAuth, (req, res) => {
  res.sendFile(
    path.join(__dirname, "views/library.html")
  );
});

// Informations de session
app.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

// Déconnexion locale
app.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);

    req.session.destroy((err) => {
      if (err) return next(err);

      res.clearCookie("library.sid");
      res.redirect("/logged-out");
    });
  });
});

app.get("/error", (req, res) => {
  res.status(401).send(
    "Authentification SAML échouée"
  );
});
app.get("/logged-out", (req, res) => {
  res.send(`
    <html lang="fr">
      <body style="
        font-family: Arial;
        text-align: center;
        padding: 80px;
      ">
        <h1>Déconnexion locale réussie</h1>

        <p>
          Votre session dans cette application
          est terminée.
        </p>

        <p>
          La session SSO Keycloak peut
          encore être active.
        </p>

        <a href="/login">
          Se connecter
        </a>
      </body>
    </html>
  `);
});

app.listen(PORT, process.env.PORTAL_HOST || "127.0.0.1", () => {
  console.log(
    `Bibliothèque : http://localhost:${PORT}`
  );
});
