# luci-app-lifeline

[Türkçe](README.md) | **English**

**Offline Local Emergency SIP Intercom for OpenWrt Routers** (Asterisk PJSIP + Linphone)

> **Disclaimer:** This is a helper/experimental open-source project ("as is" / GPL-3.0-or-later). It does not replace official search-and-rescue equipment or emergency call lines (112/911); no warranty is given. For it to keep working during a power outage, the router needs to be powered by a **12V DC mini-UPS**.

![LuCI UI](screenshots/web-ui.png)

---

## What does it do?

During an earthquake, disaster, or major outage, mobile GSM base stations can get overloaded in the first minutes and the external internet/fiber line can drop. `luci-app-lifeline` turns any OpenWrt router into a **fully local, cloud-free, carrier-free** voice & video emergency intercom:

* **Zero internet & zero GSM dependency:** every phone (Linphone) within Wi-Fi/LAN range, and any wired SIP/FXS phones, call each other directly through the router.
* **Single-page management (`Services → Lifeline`):** add a name, extension number (`191`, `192`, ...) and password, then click **Save & Apply Intercom**.
* **Live online tracking:** see at a glance which phones are registered (`Online` / `Offline`).
* **Ready-made Linphone setup card:** a *"Linphone Info"* popup per extension with the server IP, username, password, UDP transport, and one-click copy.
* **Emergency all-call (`*97`):** one code rings **every other registered phone at once**.
* **Echo self-test (`*99`):** hear your own voice back right after setup to confirm your mic and speaker work.
* **Direct video passthrough:** optional H.265 / VP9 / H.264 / VP8 video calling support with minimal router CPU usage.

---

## Installing on a Router That Already Runs Asterisk (e.g. a Carrier VoIP/IMS Line)

This package was designed to run side by side with **another Asterisk setup already running on the router** (for example, an operator's VoIP/IMS fiber voice line) without breaking it:

* It **never touches or overwrites** the contents of `pjsip.conf` / `extensions.conf`. It writes its own settings into separate files (`pjsip_lifeline.conf`, `extensions_lifeline.conf`) and only adds a **single `#include` line** to the main files (never duplicated if already present).
* It uses its own **uniquely named transport** (`transport-udp-lifeline`) on port `5070` by default (so it never collides with the standard SIP port `5060`).
* If an extension number you add (e.g. `101`) **already exists in the main phone system**, it is automatically skipped and a warning is shown in LuCI — it never overwrites an existing line.
* Turning the intercom "Off" only removes its own extensions; it **never stops or disables the shared `asterisk` service** — your real phone line keeps working.
* It applies changes with `asterisk -rx "core reload"` + `"pjsip reload"` instead of a full restart (less disruptive to live registrations/calls), and only starts the `asterisk` service itself the very first time it is needed.

This way, both your real phone line and this emergency intercom can run **at the same time, side by side, without touching each other** on the same router.

---

## Requirements

Any OpenWrt `24.10` / `25.12+` router (128 MB RAM minimum recommended; very comfortable on 512 MB devices):

```sh
# OpenWrt 25.12+ (apk)
apk add asterisk asterisk-pjsip asterisk-bridge-simple \
        asterisk-codec-alaw asterisk-codec-ulaw \
        asterisk-res-rtp-asterisk asterisk-res-clioriginate

# Older OpenWrt (opkg)
opkg update && opkg install asterisk asterisk-pjsip asterisk-bridge-simple \
        asterisk-codec-alaw asterisk-codec-ulaw \
        asterisk-res-rtp-asterisk asterisk-res-clioriginate
```

---

## Installation

### 1) Building with the OpenWrt Buildroot

Copy this folder into your OpenWrt source tree as `package/luci-app-lifeline`:

```sh
make menuconfig   # LuCI -> Applications -> luci-app-lifeline
make package/luci-app-lifeline/compile -j$(nproc)
```

### 2) Direct Live-Test Install on an Existing OpenWrt Router (`install-live.sh`)

```sh
./install-live.sh root@192.168.1.1
```

The script copies the files to the device with `scp -O`, compiles and installs the Turkish `.lmo` translation if available, and clears the `rpcd` cache. LuCI's **Services → Lifeline** page opens afterwards.

---

## Setting Up the Phone (Linphone)

1. Install **Linphone** on your Android/iOS phone.
2. Go to **"Use a third party SIP account"** and type in the values from the **Linphone Info** popup in the LuCI UI:
   * **Username:** e.g. `191`
   * **Password:** the password you set
   * **SIP server/domain:** your router's LAN IP + port (e.g. `192.168.1.1:5070`)
   * **Transport:** `UDP`

   ![Linphone Info popup](screenshots/linphone-info-popup.png)
3. Dial **`*99`** — if you hear your own voice, setup is complete!
4. Dial **`*97`** to ring every other registered phone at once.
5. **Android battery setting:** so incoming calls don't get missed in the background, set Android Settings → Apps → Linphone → Battery → **Unrestricted**.

### Adding from the Phone (Screenshots)

| 1. "Use a third party SIP account" | 2. "I understand" | 3. Fill in and Login |
|---|---|---|
| ![Step 1](screenshots/phone-setup-1.jpg) | ![Step 2](screenshots/phone-setup-2.jpg) | ![Step 3](screenshots/phone-setup-3.jpg) |

> **Note:** Linphone's own "Scan QR Code" feature was tried, but it turned out not to work with this app's SIP server (the scanned code never triggers any network request) — most likely that feature is only for pairing a device with Linphone's own cloud account, not for third-party SIP servers. Because of this, adding a phone is currently done manually only.

---

## License

`GPL-3.0-or-later` — see [LICENSE](LICENSE).
Author/Maintainer: Emre Yavuzalp (`emreyavuzalp2@gmail.com`)
