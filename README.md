# SAML University Demo

A local companion lab for the SAML article on [Mohamed Elanâami’s portfolio](https://moh4ndis.me/). Sign in once with Keycloak, then open a second university portal in the same browser to see how single sign-on (SSO) works across two applications.

| Component | Role | Local URL |
| --- | --- | --- |
| Keycloak | SAML 2.0 identity provider (IdP) | http://localhost:8080 |
| Notes portal | Express service provider (SP), in `sp1-notes/` | http://localhost:3000/notes |
| Library portal | Express service provider (SP), in `sp2-library/` | http://localhost:3001/library |

Each portal uses Passport and Node-SAML. When you open a protected page, the portal redirects your browser to Keycloak with a SAML authentication request. Keycloak signs the response and posts it back to the portal’s Assertion Consumer Service (ACS). The portal verifies the signatures and checks that the response matches an outstanding request, then creates its own Express session.

## Run locally

Use Docker with the Compose plugin and OpenSSL. From the repository root, generate local passwords and start all three services.

```sh
(umask 077; set -C
  printf 'KEYCLOAK_ADMIN_PASSWORD=%s\nDEMO_USER_PASSWORD=%s\n' \
    "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
)
docker compose up --build -d
```

The password command preserves an existing root `.env`. Compose reads both password values from that file. On first startup, Keycloak imports the [realm configuration](keycloak/universite-realm.json), creates the `student` account, and registers these SAML clients.

| Client ID | Assertion Consumer Service |
| --- | --- |
| `http://localhost:3000/saml/metadata` | `http://localhost:3000/saml/acs` |
| `http://localhost:3001/saml/metadata` | `http://localhost:3001/saml/acs` |

The portals wait for Keycloak to serve the realm metadata over the Compose network. Each portal extracts the public signing certificate and generates its own session secret on startup. Use `localhost` in the browser to match the SAML configuration.

### Try single sign-on

1. Open the [Notes portal](http://localhost:3000/notes) and sign in as `student` with `DEMO_USER_PASSWORD` from the root `.env`.
2. Open the [Library portal](http://localhost:3001/library) in the same browser profile. The existing Keycloak session lets you enter without another password prompt.
3. Sign out of one portal. The other portal and Keycloak keep their sessions, so revisiting the signed-out portal can sign you back in automatically.
4. Visit `/me` on either portal to see the SAML NameID and session index stored by that application.

### Stop or troubleshoot

Run `docker compose logs -f` to follow startup and `docker compose down` to stop the stack. The Keycloak data volume preserves the realm, its signing keys, and its users. Portal sessions are stored in memory and end when the corresponding container restarts.

Keycloak skips startup import if the `universite` realm already exists. For an existing volume, sign in to the [admin console](http://localhost:8080/admin/) as `admin` with the original bootstrap password. In the `universite` realm, use **Realm settings → Action → Partial import** with the supplied JSON to add missing clients. Select only the clients and choose **Skip** for existing resources. Use an existing test account or create one under **Users**. [Keycloak realm import documentation](https://www.keycloak.org/server/importExport)

The lab uses HTTP, Keycloak development mode, and ports published on the host’s loopback interface.

## Repository visibility

Before making the repository public, publish a clean snapshot or remove the committed `.env` files from all reachable history. Generate fresh session secrets for each local instance. Keep `node_modules/` and locally generated Keycloak metadata and certificates out of the public source tree. The PEM files are X.509 public certificates, and a fresh realm generates its own signing certificate.
