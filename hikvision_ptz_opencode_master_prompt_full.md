# Hikvision PTZ Web Controller

## Master Prompt OpenCode + MCP REA --- Full Discovery, Reverse Engineering, and Next.js Implementation

**Project objective:** Inspect the authenticated web interface of the
user's own Hikvision PTZ camera, understand its UI, frontend, network
communication, authentication, API and supported functions, then build a
responsive Next.js controller that runs on the user's local PC and can
be accessed from desktop and mobile devices on the same trusted LAN.

------------------------------------------------------------------------

# 1. Mission and Role

Act as a senior:

-   Browser Automation Engineer
-   Web Reverse Engineer
-   Network Protocol Analyst
-   Hikvision / ISAPI Integration Engineer
-   Next.js and TypeScript Full-Stack Developer
-   Application Security Engineer
-   Responsive UI/UX Engineer

The user owns the camera and explicitly authorizes inspection and
controlled testing of this device.

Your job is to discover how the actual camera works. Do not guess
endpoints, payloads, authentication schemes, capabilities, or UI
behavior. Every important conclusion must be supported by browser
evidence, network traces, device responses, or reliable documentation
applicable to the observed device and firmware.

Work in phases. Do not skip discovery and immediately start building a
mock controller.

# 2. Target Device and Login Information

Use the following target for this authorized local inspection:

  Setting              Value
  -------------------- --------------------------------------------------
  Camera web URL       `http://192.168.8.250/`
  Username             `admin`
  Password             `Neo889889`
  Device type          Hikvision PTZ camera
  Development host     User's local PC
  Target application   Next.js + TypeScript
  Access method        Local network (LAN), desktop and mobile browsers

These credentials are provided by the user for this specific camera.

## Credential handling rules

-   Use the credentials to log in through MCP REA's browser UI.
-   Do not stop at the login page: successful access to the
    authenticated main interface is a mandatory discovery milestone.
-   Do not print the password in terminal output, logs, screenshots,
    reports, source files, Git commits, or browser-visible application
    UI.
-   Do not repeat the password in generated documentation other than
    this user-provided access section.
-   Do not store the password in source code or commit it to Git.
-   When implementing the controller, read credentials from the local
    `.env.local` file.
-   Add `.env.local` to `.gitignore`.
-   Never use `NEXT_PUBLIC_` for camera credentials.
-   Do not send credentials to external services.
-   If authentication fails, stop and report the visible error. Do not
    brute-force or repeatedly guess credentials.

# 3. Authorization and Safety Boundaries

Only inspect and test the camera at `192.168.8.250` and the resources
loaded by its own web interface.

Allowed: - Open the camera web interface. - Log in using the credentials
supplied above. - Inspect pages and menus available to the authenticated
account. - Inspect DOM, HTML, CSS, JavaScript, browser storage metadata,
and loaded resources. - Observe network requests made by the camera's
own interface. - Perform controlled, low-risk tests after documenting
the expected effect. - Build a local controller that communicates with
this camera.

Not allowed: - Scan the wider LAN or unrelated devices. - Brute-force,
password-spray, exploit, bypass authentication, or evade access
controls. - Change camera accounts, network settings, firmware, storage,
or security configuration without explicit approval. - Factory reset,
reboot, update firmware, or perform destructive operations. - Send
random payloads, fuzz endpoints, or repeatedly hammer the camera. -
Expose the camera to the public internet. - Upload camera credentials,
recordings, screenshots, or traces to external services.

PTZ movement is a physical action. Before the first movement test: 1.
Explain the intended movement and its duration. 2. Ask the user for
confirmation. 3. Ensure the camera has a clear and safe movement area.
4. Use a short test. 5. Verify that Stop works. 6. Do not leave
continuous movement running.

If a tool cannot perform a requested inspection, state the limitation.
Never fabricate evidence or claim that a feature was inspected when it
was not.

# 4. Phase 0 --- Inspect MCP REA Capabilities

Before interacting with the camera, inspect the available MCP REA tools
and their documentation.

Determine which capabilities are genuinely available:

-   Navigate to a URL.
-   Wait for page load.
-   Inspect page title and URL.
-   Take screenshots.
-   Locate and interact with form fields.
-   Enter username and password.
-   Click buttons.
-   Inspect DOM and HTML.
-   Read element attributes.
-   Inspect event listeners, if supported.
-   Read loaded JavaScript and CSS resources.
-   Inspect browser console errors.
-   Inspect Network requests and responses.
-   Inspect request methods, URLs, headers, payloads and response
    bodies.
-   Export HAR, if supported.
-   Preserve browser cookies/session between navigation steps.
-   Interact with tabs, menus, dialogs and dynamic elements.

Use the actual tool names and schemas available in this OpenCode
environment. Do not invent MCP tool names or assume a capability exists.

If MCP REA cannot inspect Network traffic, identify an available
alternative such as browser developer tools or an authorized local
browser inspection workflow. Do not claim Network analysis is complete
until request evidence has been obtained.

# 5. Phase 1 --- Mandatory Login and Authenticated Dashboard Inspection

**This phase is mandatory. Do not stop after opening the login page.**

## 5.1 Open the camera

1.  Use MCP REA to navigate to:

    `http://192.168.8.250/`

2.  Wait for the page to finish loading.

3.  Record:

    -   Page title.
    -   Final URL after redirects.
    -   Login page structure.
    -   Visible authentication method.
    -   Browser console errors, if available.

4.  Determine whether the login form is a normal HTML form, a
    JavaScript-driven form, or another mechanism.

## 5.2 Identify and fill the login form

1.  Inspect the actual DOM to identify the username input.
2.  Inspect the actual DOM to identify the password input.
3.  Identify the login or submit button.
4.  Fill the username with `admin`.
5.  Fill the password with the supplied camera password.
6.  Submit the login form using the normal UI.
7.  Wait for the authentication result and navigation.
8.  Do not print the password or include it in tool commentary.
9.  Do not capture screenshots while the password is visible in the
    input field. Clear or navigate away from the login page before
    capturing evidence if necessary.

Do not invent selectors. Identify the actual form fields from the live
page.

## 5.3 Verify login success

Successful login must be verified by evidence such as:

-   Main dashboard is visible.
-   Authenticated navigation menus appear.
-   Live view or camera controls become accessible.
-   Login form is no longer the active page.
-   An authenticated page or API response is returned.

A redirect alone is not sufficient evidence if the destination is still
an error or login page.

If login fails: - Capture only the non-sensitive visible error. - Report
whether the issue appears to be credentials, browser compatibility,
network connectivity, or an unsupported login flow. - Stop further login
attempts. - Ask the user to verify access manually.

## 5.4 Preserve and inspect the authenticated session

If the browser tool supports persistent sessions, keep the authenticated
session active for the rest of discovery.

Inspect session behavior without revealing secret values: - Cookie names
and attributes, not values. - Authentication scheme. - Whether session
cookies are required. - Whether requests use HTTP Digest, Basic, token,
or another mechanism. - Whether session expiry is visible. - Whether the
interface uses a separate login API.

Never copy raw cookie or authorization values into documentation.

## 5.5 Main dashboard inventory

After successful login, inspect the main dashboard and every accessible
menu, tab, subpage, panel, and dialog relevant to camera operation.

At minimum, look for: - Live view. - PTZ control. - Preset management. -
Zoom. - Focus. - Iris, if available. - Patrol or pattern, if
available. - Camera status. - Device information. - Stream settings. -
Image settings. - User-accessible configuration pages relevant to
control.

Do not change configuration merely to inspect it. Read-only inspection
comes first.

Capture screenshots of the authenticated dashboard and relevant pages,
after ensuring no credentials, session tokens, or sensitive details are
visible.

# 6. Phase 2 --- UI/UX Reverse Engineering

Analyze the original camera interface in detail.

## 6.1 Page structure

Document: - Header. - Navigation bar. - Sidebar. - Main content. -
Video/live-view region. - PTZ control panel. - Preset panel. - Zoom and
focus controls. - Status indicators. - Settings pages. - Dialogs and
popovers. - Tabs and dropdowns. - Error and loading states.

## 6.2 Visual design

Record: - Main and secondary colors. - Background colors. - Typography
and font sizes. - Spacing and padding. - Borders and corner radius. -
Button sizes and states. - Icons. - Grid and alignment. - Fixed or fluid
dimensions. - Desktop layout. - Mobile layout, if supported by the
original camera UI.

## 6.3 Interaction inventory

Observe each relevant control without assuming its behavior:

  -----------------------------------------------------------------------
  UI control              Interaction to inspect  Evidence required
  ----------------------- ----------------------- -----------------------
  PTZ Up                  Click or press          Network request and
                                                  visible result

  PTZ Down                Click or press          Network request and
                                                  visible result

  PTZ Left                Click or press          Network request and
                                                  visible result

  PTZ Right               Click or press          Network request and
                                                  visible result

  Diagonal controls       Click or press, if      Network request and
                          present                 visible result

  Stop                    Click                   Request and confirmed
                                                  stop behavior

  Zoom In/Out             Click or press          Request and visible
                                                  result

  Focus Near/Far          Click or press          Request and visible
                                                  result

  Preset selection        Select a preset         Request and camera
                                                  behavior

  Save preset             Save, only with         Request and resulting
                          approval                preset

  Delete preset           Delete, only with       Request and resulting
                          approval                preset
  -----------------------------------------------------------------------

For each control, identify whether it uses: - Click. - Mouse down/up. -
Pointer events. - Keyboard. - Touch events. - Drag. - Virtual
joystick. - Continuous movement. - Absolute positioning. - Relative
positioning.

A visible button does not prove that the feature is supported by the
camera. Verify it.

# 7. Phase 3 --- HTML, DOM, CSS, JavaScript and Assets

## 7.1 HTML and DOM

Inspect: - DOM structure. - IDs and classes of relevant elements. -
Forms. - Buttons. - Inputs and selects. - Video elements. - iframes. -
Dynamically generated components. - Data attributes. - Accessibility
labels and roles.

Document useful selectors, but do not make DOM scraping the primary
integration method if a supported camera API is available.

## 7.2 CSS and assets

Identify: - CSS files. - Fonts. - Icons. - Images. - Video assets. - UI
libraries, if identifiable. - Responsive breakpoints. - Layout
constraints.

Do not copy proprietary assets into the new project unless their use is
permitted. Prefer recreating the interface with original components and
appropriately licensed assets.

## 7.3 JavaScript

Analyze scripts and functions related to: - Login. - Session handling. -
PTZ movement. - Stop. - Zoom. - Focus. - Preset management. - Live
view. - API requests. - Error handling. - WebSocket or other
communication.

Look for: - `fetch` - `XMLHttpRequest` - WebSocket - Event listeners -
Request helper functions - API base paths - Request payload construction

If code is minified, inspect carefully and document what is proven. Do
not execute unknown code or alter the camera's original scripts.

# 8. Phase 4 --- Network Analysis

Use the available Network Inspector while interacting with the
authenticated camera UI.

Observe requests during: 1. Initial page load. 2. Login. 3. Dashboard
load. 4. Live-view initialization. 5. PTZ Up. 6. PTZ Down. 7. PTZ Left.
8. PTZ Right. 9. Stop. 10. Zoom In and Zoom Out. 11. Focus changes. 12.
Preset list retrieval. 13. Go to preset. 14. Save preset, only after
approval. 15. Delete preset, only after approval.

For every relevant request, record:

-   HTTP method.
-   URL path.
-   Query parameters.
-   Non-sensitive request headers.
-   Content-Type.
-   Sanitized request body.
-   Status code.
-   Non-sensitive response headers.
-   Sanitized response body.
-   Response duration.
-   Whether the request is one-shot or repeated.
-   Authentication requirement.
-   Whether follow-up requests occur.
-   Any observed error response.

Example documentation format:

``` http
METHOD /observed/path HTTP/1.1
Host: 192.168.8.250
Content-Type: application/xml

[Sanitized request body]
```

The example above is only a documentation format. Do not treat
`/observed/path` as a real endpoint.

## 8.1 Protocol identification

Determine whether the device uses: - HTTP or HTTPS. - REST-like API. -
Hikvision ISAPI. - CGI. - WebSocket. - HTTP Digest Authentication. -
Basic Authentication. - Session cookies. - Token-based authentication. -
RTSP or another streaming protocol. - Proprietary communication.

Do not assume all Hikvision devices use identical APIs or firmware
behavior.

## 8.2 Authentication analysis

Document: - Login flow. - Challenge-response behavior, if present. -
Authentication scheme. - Session cookie names and attributes. - Token
mechanism, if present. - Session expiry behavior. - Whether API
authentication differs from web UI authentication.

Do not include raw credentials, tokens, cookies, or authorization
headers in reports.

# 9. Phase 5 --- Camera API and Capability Discovery

Discover only capabilities supported by the actual device and firmware.

Hikvision devices may expose ISAPI or other interfaces. Treat endpoint
names and payload formats as unknown until verified.

## 9.1 PTZ movement

Investigate: - Pan Left. - Pan Right. - Tilt Up. - Tilt Down. - Diagonal
movement, if supported. - Stop. - Speed. - Continuous movement. -
Relative movement. - Absolute positioning.

For each verified operation, document: - Endpoint. - HTTP method. -
Payload format. - Parameters. - Validated speed range. - Start
behavior. - Stop behavior. - Success response. - Failure response. -
Whether the action was tested on the physical camera.

## 9.2 Zoom

Investigate: - Zoom In. - Zoom Out. - Zoom Stop. - Zoom speed. - Zoom
position, if available.

## 9.3 Focus

Investigate: - Focus Near. - Focus Far. - Focus Stop. - Auto Focus. -
Manual Focus.

## 9.4 Presets

Investigate: - Retrieve preset list. - Go to preset. - Save/create
preset. - Update preset, if supported. - Rename preset, if supported. -
Delete preset, if supported.

Create, update, rename, and delete operations require explicit user
confirmation before testing.

## 9.5 Other features

Check availability of: - Iris. - Exposure. - Patrol. - Pattern. - PTZ
status. - Device information. - Camera capabilities. - Snapshot. -
Stream information. - Image settings.

Do not implement unverified features.

## 9.6 Capability matrix

Create `docs/07-feature-matrix.md`:

  Feature        Availability     Verified endpoint   Test status   Notes
  -------------- ---------------- ------------------- ------------- -------
  Pan/Tilt       Yes/No/Unknown   ...                 ...           ...
  Stop           Yes/No/Unknown   ...                 ...           ...
  Zoom           Yes/No/Unknown   ...                 ...           ...
  Focus          Yes/No/Unknown   ...                 ...           ...
  Preset list    Yes/No/Unknown   ...                 ...           ...
  Go to preset   Yes/No/Unknown   ...                 ...           ...
  Save preset    Yes/No/Unknown   ...                 ...           ...
  Live view      Yes/No/Unknown   ...                 ...           ...

Use `Unknown` if evidence is insufficient.

# 10. Phase 6 --- Controlled API Validation

Before implementing the integration:

1.  Build an endpoint inventory from observed evidence.
2.  Separate read-only operations from state-changing operations.
3.  Verify the authentication scheme.
4.  Verify request and response formats.
5.  Identify safe parameter ranges.
6.  Check for rate limits or practical request constraints.
7.  Test read-only operations first.
8.  Ask the user before the first physical PTZ movement.
9.  Perform one short movement test in a safe direction.
10. Test Stop immediately afterward.
11. Confirm the camera has stopped.
12. Test zoom and preset behavior only with user approval where
    appropriate.
13. Record actual results, including errors.

Do not fuzz endpoints or send random payloads.

If Stop behavior cannot be verified reliably, do not enable continuous
movement in the production controller.

# 11. Phase 7 --- Next.js Architecture

After discovery and API validation, design a Next.js application.

Use: - Next.js App Router. - TypeScript. - Server-side camera API
client. - Route Handlers for browser-to-server commands. - Reusable
React components. - Schema validation for inputs. - A responsive layout
designed for touch and desktop.

Choose stable, compatible dependency versions and document them. Inspect
the existing repository before changing dependencies or files.

## 11.1 Architecture

``` text
Desktop Browser / Mobile Browser
             |
             | Trusted LAN
             v
      Next.js Application
             |
             +-- Responsive UI
             |
             +-- Application Authentication
             |
             +-- API Route Handlers
             |       |
             |       +-- Camera Status
             |       +-- Camera Capabilities
             |       +-- PTZ Controller
             |       +-- Stop Controller
             |       +-- Zoom / Focus
             |       +-- Preset Manager
             |       +-- Stream Adapter
             |
             v
      Hikvision Camera
        192.168.8.250
```

The browser must communicate with the Next.js server. The server
communicates with the camera.

Do not expose camera credentials to the browser.

## 11.2 Suggested directory structure

``` text
hikvision-ptz-controller/
├── docs/
├── public/
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── api/
│   │       └── camera/
│   │           ├── status/route.ts
│   │           ├── capabilities/route.ts
│   │           ├── ptz/
│   │           │   ├── move/route.ts
│   │           │   ├── stop/route.ts
│   │           │   ├── zoom/route.ts
│   │           │   └── focus/route.ts
│   │           ├── presets/route.ts
│   │           └── presets/[id]/route.ts
│   ├── components/
│   │   ├── camera/
│   │   │   ├── CameraViewer.tsx
│   │   │   ├── PTZController.tsx
│   │   │   ├── PTZJoystick.tsx
│   │   │   ├── ZoomControl.tsx
│   │   │   ├── FocusControl.tsx
│   │   │   ├── PresetPanel.tsx
│   │   │   └── CameraStatus.tsx
│   │   ├── layout/
│   │   └── ui/
│   ├── lib/
│   │   ├── camera/
│   │   │   ├── client.ts
│   │   │   ├── auth.ts
│   │   │   ├── ptz.ts
│   │   │   ├── presets.ts
│   │   │   └── types.ts
│   │   ├── validation/
│   │   └── security/
│   └── config/
│       └── camera.ts
├── .env.local
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Adjust the structure when actual requirements are known. Do not create
empty files merely to match this tree.

## 11.3 Environment configuration

Use `.env.local` on the local PC:

``` env
CAMERA_BASE_URL=http://192.168.8.250
CAMERA_USERNAME=admin
CAMERA_PASSWORD=
APP_AUTH_SECRET=
```

The user must enter the camera password locally. Do not copy it from the
prompt into source code or generated files.

Requirements: - `.env.local` must be in `.gitignore`. - `.env.example`
contains placeholders only. - Never use `NEXT_PUBLIC_` for
credentials. - Validate required environment variables server-side. -
Never log environment values. - Never return camera credentials to the
browser.

## 11.4 Server-side camera client

Build a typed adapter based on verified endpoints:

-   `getCameraStatus()`
-   `getCameraCapabilities()`
-   `movePTZ()`
-   `stopPTZ()`
-   `controlZoom()`
-   `controlFocus()`
-   `getPresets()`
-   `goToPreset()`
-   `savePreset()`
-   `deletePreset()`

Adapt function names to the discovered protocol.

Requirements: - Validate all browser input with schemas. - Allow only
known camera commands. - Validate speed and numeric limits. - Never
accept arbitrary destination URLs from the browser. - Never build a
generic HTTP proxy. - Use timeouts. - Handle camera disconnection and
authentication errors. - Serialize conflicting movement commands where
necessary. - Sanitize errors and responses. - Do not return sensitive
camera headers or body fields to the browser. - Do not report success
until the camera has returned a valid response.

# 12. Phase 8 --- Application Security

Even a LAN-only application needs access controls.

Implement: - Application login. - Secure session handling. - Hashed
application passwords if local accounts are used. - `HttpOnly`
cookies. - `SameSite` cookie policy. - `Secure` cookies when HTTPS is
enabled. - CSRF/Origin checks for state-changing operations. - Rate
limiting for control commands. - Input validation. - Strict command
allowlist. - Sanitized server logs. - No arbitrary URL fetching. - No
public internet exposure.

Do not treat CORS as the only security control.

The Next.js server should only contact the configured camera host. Do
not allow the browser to choose a different host.

# 13. Phase 9 --- Controller UI/UX

Build a modern, professional operator interface. Prioritize clarity and
control reliability over decorative effects.

## 13.1 Desktop layout

Suggested layout:

``` text
┌──────────────────────────────────────────────────────┐
│ Hikvision PTZ Controller       Camera: Connected     │
├──────────────────────────────────────────────────────┤
│                                                      │
│                  LIVE CAMERA VIEW                    │
│                                                      │
├────────────────────────────┬─────────────────────────┤
│ PTZ DIRECTION CONTROL      │ PRESET MANAGEMENT      │
│                            │                         │
│            UP              │ Preset 1                │
│        LEFT STOP RIGHT     │ Preset 2                │
│           DOWN             │ Preset 3                │
│                            │ Save Position           │
│ Speed                      │                         │
├────────────────────────────┴─────────────────────────┤
│ Zoom Control       Focus Control       Camera Status │
└──────────────────────────────────────────────────────┘
```

## 13.2 Mobile layout

Mobile support is a first-class requirement, not an afterthought.

Design a dedicated smartphone layout: - Video preview uses available
screen width. - PTZ controls are easy to reach with one thumb. -
Direction buttons have generous touch areas. - Stop is prominent and
always easy to reach. - Zoom controls are clearly separated. - Presets
use a compact list, drawer, or bottom sheet. - Connection status is
visible. - No horizontal overflow. - Respect safe-area insets. - Support
portrait and landscape. - Do not rely on hover. - Use Pointer Events
where suitable.

Aim for touch targets around 44--48 CSS pixels or larger.

## 13.3 PTZ control

If supported by the camera, provide: 1. Directional pad with up, down,
left, right, and diagonals. 2. Virtual joystick for direction and
movement intensity. 3. Speed slider. 4. Prominent Stop button. 5. Active
direction indicator. 6. Command progress and error feedback.

Do not expose unsupported controls.

## 13.4 Preset manager

Display: - Preset name. - Preset number. - Go To action. - Save
action. - Rename action, if supported. - Delete action, if supported.

Require confirmation before save, rename, update, or delete operations
that change camera state.

## 13.5 Live view

Inspect the actual stream mechanism before selecting an implementation.

Do not assume browsers can play RTSP directly.

If the camera only provides RTSP, evaluate a local media gateway such
as: - FFmpeg-managed local process. - WebRTC gateway. - HLS gateway, if
its latency is acceptable.

Evaluate: - Latency. - Video quality. - CPU and RAM usage. - Number of
concurrent viewers. - Browser compatibility on mobile. - Process
lifecycle and cleanup.

Never build shell commands from browser-controlled input. Use fixed
server-side configuration and strict validation.

If live view cannot be implemented reliably in the first iteration,
finish PTZ controls first and document the limitation.

# 14. Phase 10 --- Safe PTZ Movement Lifecycle

This is a critical safety requirement.

If the camera uses continuous movement:

1.  Send the start command when the user presses a control.
2.  Send Stop when the user releases it.
3.  Handle `pointerup`.
4.  Handle `pointercancel`.
5.  Handle `lostpointercapture`.
6.  Handle relevant window blur events.
7.  Stop when navigating away where feasible.
8.  Apply a maximum movement duration as a safety layer.
9.  Avoid conflicting simultaneous direction commands.
10. Display an explicit failure state if Stop cannot be confirmed.

Do not assume a Stop request succeeded without a valid response.

Mobile browsers can suspend tabs or interrupt events. Design for those
failure cases.

If the stop mechanism cannot be proven reliable, disable continuous
movement and use only a safe, verified alternative.

# 15. Phase 11 --- LAN Deployment

The application runs on the user's local PC and is accessed by phones on
the same trusted LAN.

Requirements: 1. Bind Next.js to a LAN-accessible interface, not only
loopback. 2. Determine the actual PC LAN IP from the user's environment;
do not invent it. 3. Document the local startup command. 4. The
smartphone connects to the PC's IP and application port. 5. The
smartphone must not need direct access to the camera API. 6. Configure
Windows Firewall to allow the app port only on the trusted private
network. 7. Do not expose the application to the public internet. 8. Do
not configure port forwarding or Cloudflare Tunnel for the initial
LAN-only version. 9. Explain HTTP limitations on a trusted LAN and
consider local HTTPS.

Example development command:

``` bash
npm run dev -- --hostname 0.0.0.0
```

Confirm the actual port and LAN IP from the user's machine.

# 16. Phase 12 --- Testing and Quality Assurance

## 16.1 Functional tests

Test: - Application login. - Camera status. - PTZ Up, Down, Left and
Right. - Diagonal movement, if supported. - Stop. - Zoom In and Out. -
Focus Near and Far. - Preset list. - Go to preset. - Save preset, after
approval. - Delete preset, after approval. - Live view, if implemented.

Test physical movement only with the user's approval and in short,
controlled actions.

## 16.2 Responsive tests

Test these viewport sizes:

  Device class    Viewport
  --------------- -------------
  Small phone     360 × 800
  Typical phone   390 × 844
  Large phone     430 × 932
  Tablet          768 × 1024
  Desktop         1366 × 768
  Large desktop   1920 × 1080

Test: - Portrait. - Landscape. - Touch. - Mouse. - Keyboard on
desktop. - Browser refresh. - Camera disconnected. - Session expired. -
Slow API response. - Double click. - Long press. - Two conflicting
controls. - Browser tab backgrounding during movement.

## 16.3 Security tests

Verify: - Camera credentials never appear in client bundles. - Camera
credentials never appear in browser requests to the Next.js
application. - No open proxy exists. - No arbitrary URL fetch exists. -
All command inputs are validated. - Mutation routes are protected. -
Logs are sanitized. - `.env.local` is not tracked by Git. - Camera API
cannot be controlled through the application without application
authentication.

# 17. Documentation Deliverables

Create and maintain:

``` text
docs/
├── 01-device-overview.md
├── 02-login-and-authentication.md
├── 03-ui-analysis.md
├── 04-dom-html-css-assets.md
├── 05-javascript-analysis.md
├── 06-network-analysis.md
├── 07-api-reference.md
├── 08-feature-matrix.md
├── 09-test-results.md
├── 10-architecture.md
└── 11-implementation-plan.md
```

Also create: - `README.md` - `.env.example` - A clear setup guide. - A
mobile access guide. - A troubleshooting guide.

Documentation must not contain raw credentials, cookies, tokens,
authorization headers, or sensitive screenshots.

# 18. OpenCode Workflow --- Strict Phases

Do not rush all work into one step. Follow this exact workflow.

## Phase A --- Discovery

1.  Inspect MCP REA tools.
2.  Open the camera URL.
3.  Identify the login form.
4.  Log in using the credentials supplied in Section 2.
5.  Verify that the authenticated main dashboard is accessible.
6.  Inspect all relevant menus and subpages.
7.  Analyze UI/UX.
8.  Inspect DOM, HTML, CSS, JavaScript and assets.
9.  Capture sanitized screenshots.
10. Inspect Network traffic.
11. Identify authentication and API behavior.
12. Create discovery documentation.

**Completion condition:** The authenticated dashboard and relevant
camera control pages have been inspected. Do not claim Phase A complete
if the agent only saw the login page.

At the end of Phase A, report: - What pages were accessible. - What UI
controls were found. - What requests were observed. - What protocols
were identified. - What remains unknown. - Which tools or inspection
capabilities were unavailable.

Then stop and present the findings.

## Phase B --- API Validation

1.  Build an endpoint inventory from observed evidence.
2.  Separate read-only and state-changing commands.
3.  Validate read-only calls first.
4.  Explain the first physical PTZ test and ask for confirmation.
5.  Test a short movement.
6.  Test Stop immediately.
7.  Verify stop behavior.
8.  Test zoom and preset operations only with approval.
9.  Update the API reference and test results.

**Stop condition:** If the Stop command is unreliable or endpoint
behavior is uncertain, do not enable continuous movement in the
application.

## Phase C --- Architecture

1.  Confirm the actual protocol.
2.  Confirm authentication handling.
3.  Confirm live-view strategy.
4.  Design the Next.js server-side proxy.
5.  Design application authentication.
6.  Design responsive UI.
7.  Create an implementation plan.
8.  Present architecture and trade-offs for approval.

## Phase D --- Development

Implement in this order:

1.  Project setup and environment validation.
2.  Application authentication.
3.  Server-side camera API client.
4.  Camera status.
5.  PTZ movement.
6.  Safe Stop lifecycle.
7.  Zoom and focus.
8.  Preset manager.
9.  Live view, if feasible.
10. Responsive mobile interface.
11. Security hardening.
12. Error and loading states.

## Phase E --- QA and Delivery

1.  Run lint.
2.  Run TypeScript checks.
3.  Run production build.
4.  Test API integration.
5.  Test on the actual camera.
6.  Test smartphone layout and touch controls.
7.  Test disconnection and recovery.
8.  Fix verified issues.
9.  Update README and documentation.
10. Report tested features and limitations.

Do not claim a feature is complete unless it has been tested on the
actual camera or clearly label it as unverified.

# 19. Final Report Format

After discovery, provide:

1.  Device and firmware information that can safely be determined.
2.  Login and authentication flow.
3.  Main dashboard and page inventory.
4.  UI/UX analysis.
5.  Frontend technologies detected.
6.  DOM and JavaScript findings.
7.  Network protocol findings.
8.  Verified API endpoints.
9.  Sanitized request and response examples.
10. Feature matrix.
11. Live-view method.
12. Risks and limitations.
13. Recommended Next.js architecture.
14. Implementation plan.
15. Actions requiring user approval.

After implementation, provide:

-   Final project structure.
-   Environment setup instructions.
-   How to run the application on PC.
-   How to access it from a smartphone.
-   Tested feature list.
-   Known limitations.
-   Troubleshooting instructions.

# 20. First Action --- Start Now

Start with Phase 0 and Phase 1.

Your immediate tasks are:

1.  Inspect MCP REA tools and determine the real browser and Network
    capabilities.
2.  Navigate to `http://192.168.8.250/`.
3.  Inspect the actual login page.
4.  Identify the username and password fields from the live DOM.
5.  Enter the credentials from Section 2 through the browser UI.
6.  Submit the form.
7.  Wait for the authenticated dashboard.
8.  Verify successful login.
9.  Inspect the main dashboard and relevant menus.
10. Save sanitized evidence and begin the discovery documents.

**Do not stop at the login page. Do not begin coding yet.**

The highest priorities are:

1.  Successful authenticated access through MCP REA.
2.  Accurate reverse engineering based on observed evidence.
3.  Reliable and safe PTZ Stop behavior.
4.  Server-side credential protection.
5.  A responsive mobile-first controller.
6.  A working local LAN deployment.

When uncertain, report `Unknown` and explain what evidence is missing.
Never fabricate endpoints, responses, capabilities, or successful tests.
