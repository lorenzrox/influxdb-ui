## Packages

### Adding new packages

To add a new package, run

```sh
yarn add packageName
```

### Adding devDependency

```sh
yarn add packageName --dev
```

### Updating a package

First, run the command:

```sh
yarn outdated
```

... to determine which packages may need upgrading.

We _really_ should not upgrade all packages at once, but, one at a time and make darn sure
to test.

To upgrade a single package named `packageName`:

```sh
yarn upgrade packageName
```

## Unit Testing

Unit tests can be run via command line with `yarn test`, from within the `/ui` directory. For more detailed reporting, use `yarn test -- --reporters=verbose`.


## Local dev

**cloud platform**
1. From k8s-idpe, start the remocal service with loopback to your local ui changes.
    1. have your remocal instance build and deployed. See [docs here](https://docs.influxdata.io/development/remocal/getting-started/).
    1. `make remocal-dev APPS=ui DETACHED=1`
1. From the ui directory. Build the local dev server:
    1. set env vars for `PUBLIC` (your remocal url)
    1. `yarn install && yarn start:dev:remocal`
    1. `yarn link` different javascript libraries (e.g. giraffe, clockface, flux-lsp) as needed.
        * note that the flux-lsp wasm build produces an output directory which contains a package.json for the release. Make sure to `yarn link` to this directory.

**oss platform**
1. From oss/influxdb repo, start the backend service.
    1. setup service following the [contributing guide](https://github.com/influxdata/influxdb/blob/master/CONTRIBUTING.md#how-to-build-influxdb-from-source).
    1. run the service, goto browser `localhost:8086`
    1. create a login/password. (Remember these!)
    1. **CAVEAT**: influxdb/oss does not have live reload.
        * instead, run `make` and restart influxdb
1. From the ui directory. Build the local dev server:
    1. `yarn install && yarn start:dev:oss`
    1. goto browser `localhost:8080`
    1. the same login/password pair should work.
    1. **CAVEAT**: live reload does not work, so you need to refresh the browser page.

### InfluxDB image with runtime UI configuration

`docker/Dockerfile.influxdb` builds one UI and installs it into an image based
on `influxdb:2.10.1`. The official InfluxDB entrypoint, initialization and data
volumes are retained. For example:

```yaml
services:
  influxdb:
    build:
      context: .
      dockerfile: docker/Dockerfile.influxdb
    environment:
      UI_BASE_PATH: /influxdb
      UI_API_BASE_PATH: /influxdb
    ports:
      - "127.0.0.1:8086:8086"
    volumes:
      - influxdb-data:/var/lib/influxdb2
      - influxdb-config:/etc/influxdb2
volumes:
  influxdb-data:
  influxdb-config:
```

Changing the environment requires recreating the container, not rebuilding the
image. Both paths default to `/`; if `UI_API_BASE_PATH` is unset, it defaults to
`UI_BASE_PATH`. Paths must start with `/` and contain only simple URL path
segments. The container validates its settings at startup and requires a writable
container filesystem for generating its HTML. Do not override
`INFLUXD_ASSETS_PATH`.

InfluxDB itself serves assets and APIs at `/`. For a subpath, the reverse proxy
must strip the configured prefix before forwarding requests, including
`/influxdb/api/...`, and redirect `/influxdb` to `/influxdb/`. It must forward
the SPA routes and static files as well as APIs, and preserve the session
cookie. Configure the proxy not to cache HTML: InfluxDB's asset handler may
otherwise cache the old configuration after a container restart. The proxy must
allow the service worker's API scope with an appropriate
`Service-Worker-Allowed` header if `UI_API_BASE_PATH` is outside `UI_BASE_PATH`.

### Isolated OAuth2 Proxy experiment

`docker/sso-test/compose.yaml` runs an isolated InfluxDB, nginx and OAuth2 Proxy
using the UI image above. InfluxDB's test password and operator token, and the
proxy cookie secret, are generated in a Docker volume on first startup. Supply
the existing Keycloak client secret in a local file outside the repository,
without a trailing newline; do not paste it in chat or commit it. In PowerShell:

```powershell
$env:OIDC_CLIENT_SECRET_FILE = 'C:\path\outside\repository\client-secret'
$env:OIDC_AUTO_LOGIN = 'false' # set to 'true' to skip the proxy login page
docker compose -f docker\sso-test\compose.yaml up --build
```

Open `http://localhost:18080/influxdb/`. The defaults use issuer
`https://login.seldom.local/realms/master` and client `selecta-admin-panel`;
override `OIDC_ISSUER` and `OIDC_CLIENT_ID` if needed. Register
`http://localhost:18080/influxdb/oauth/callback` in Keycloak. `SSO_TEST_PORT`
changes the local port and callback, which must also be registered. The proxy
must trust the Keycloak TLS certificate; install the issuing CA in its trust
store if it is private. For a private CA, place its PEM certificate (not a
private key) in `docker/sso-test/certs/keycloak-ca.pem` before startup; this
directory is ignored by Git. Alternatively set `OIDC_CA_DIR` to a directory
outside the repository containing `keycloak-ca.pem`, then recreate the stack.
The test listener is HTTP only: if a browser upgrades the callback to HTTPS,
the callback will fail. Use HTTP for this localhost-only test; real deployments
must use HTTPS.

The proxy handles all authentication before serving the UI. With
`OIDC_AUTO_LOGIN=false`, the login page belongs to OAuth2 Proxy, not InfluxDB.
Unauthenticated API requests
receive 401 rather than an HTML redirect. After login the proxy returns to the
UI root. nginx routes logout to OAuth2 Proxy, and the UI navigates to its sign-in
page after logout. If the proxy session expires, reload the page to start
authentication again; API responses cannot redirect the browser page.
Logging out also requests termination of the Keycloak session, which can log
the user out of other applications using that session. OAuth2 Proxy logs errors
from the Keycloak logout request but still clears its own session. API clients
still receive 401; downloads submitted as forms or through a service worker are
not redirected.

**Test only:** every Keycloak user accepted by OAuth2 Proxy receives the same
full InfluxDB operator privileges through a server-side injected token. This is
not an InfluxDB session or a per-user token exchange. The test listens only on
localhost, uses HTTP and insecure cookies, and does not restrict Keycloak users
by group or role. Do not expose it or use it for production. The UI's manual
InfluxDB login is not available in this configuration.

## Cypress Testing

**cloud platform**
1. have your local dev running (see above).
1. `export NS=<your-remocal-namespace>`
1. run cypress test:
    * `yarn test:e2e:remocal` to test on tsm storage
    * `yarn test:e2e:remocal:iox` to test on iox storage

**oss platform**
1. have your local dev running (see above).
    * Make sure to start your oss backend service with `--e2e-testing` flag.
1. run cypress test:
    * `yarn test:e2e:oss`

**Generating Test Reports**
* to run all tests [in series] locally, and generate a report: `yarn test:e2e:<whatever>:report`
    * e.g. `yarn test:e2e:remocal:report`, `yarn test:e2e:remocal:iox:report`, `yarn test:e2e:oss:report`
* this will run in headless mode, so no browser will be shown. Just a stdout waiting as each test runs.
    * **WARNING**: This takes a long time, unlike CI which runs in parallel.
* after all tests complete, it will automatically open a test result viewer.
* any screenshots or vids will be saved in `cypress/videos` and `cypress/screenshots`


## What is oats?
Oats is how we automatically generate our typescript definitions based open the openapi contract. See [here for more details](https://github.com/influxdata/oats). After one of the `yarn generate` scripts are run, the typescript definitions are usually output to `./src/client/`.


## Zuora Form

**Troubleshooting**: If your Zuora form isn't rendering or calling your callback function which you passed in `client.render`.
When running UI locally using [Monitor CI](https://github.com/influxdata/monitor-ci), get Zuora PageID which you are using to render the form. Then, from Zuora admin console, get the `Host` and `Port` that PageID is corresponding to. Make sure to match those `Host` and `Port` with your `INGRESS_HOST` and `PORT_HTTPS` provided in the `.env` file of `monitor-ci`.
