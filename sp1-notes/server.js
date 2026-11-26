
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const passport = require("passport");
const { Strategy: SamlStrategy } =
  require("@node-saml/passport-saml");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET manquant dans .env");
}

// 1. Session locale
app.use(session({
  name: "notes.sid",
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

// 2. Configuration SAML
const samlStrategy = new SamlStrategy(
  {
    entryPoint:
      "http://localhost:8080/realms/universite/protocol/saml",

    issuer:
      "http://localhost:3000/saml/metadata",

    callbackUrl:
      "http://localhost:3000/saml/acs",

    idpCert: process.env.SAML_IDP_CERT || fs.readFileSync(
      path.join(__dirname, "certs/keycloak.pem"),
      "utf8"
    ),

    audience:
      "http://localhost:3000/saml/metadata",

    wantAuthnResponseSigned: true,
    validateInResponseTo: "always"
  },

  (profile, done) => {
    return done(null, {
      nameID: profile.nameID,
      sessionIndex: profile.sessionIndex
    });
  }
);

passport.use("saml", samlStrategy);

// 3. Sauvegarder l'utilisateur dans sa session
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// 4. Vérifier si l’utilisateur est connecté
function requireAuth(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }

  return res.redirect("/login");
}

// 5. Page d'accueil
app.get("/", (req, res) => {
  res.redirect("/notes");
});

// 6. Démarrer l'authentification SAML
app.get(
  "/login",
  passport.authenticate("saml")
);

// 7. Recevoir la réponse SAML de Keycloak
app.post(
  "/saml/acs",
  express.urlencoded({ extended: false }),
  passport.authenticate("saml", {
    failureRedirect: "/error"
  }),
  (req, res) => {
    res.redirect("/notes");
  }
);

// 8. Page protégée
app.get("/notes", requireAuth, (req, res) => {
  res.sendFile(
    path.join(__dirname, "views/notes.html")
  );
});

// 9. Afficher l'utilisateur connecté
app.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

// 10. Déconnexion locale uniquement
app.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);

    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie("notes.sid");
      res.redirect("/logged-out");
    });
  });
});

app.get("/error", (req, res) => {
  res.status(401).send("Authentification SAML échouée");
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
    `Portail Notes : http://localhost:${PORT}`
  );
});
