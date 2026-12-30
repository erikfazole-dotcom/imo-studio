<p align="center">
  <img src="assets/icons/rustudio-128.png" width="88" height="88" alt="">
</p>
<h1 align="center">IMO Studio</h1>
<p align="center">Edit Roblox places and Luau scripts on Android, Windows, and Linux.</p>
<p align="center">
  <a href="#downloads"><strong>Download Build 24</strong></a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#mcp-setup">MCP setup</a> ·
  <a href="#build-from-source">Build from source</a>
</p>

![IMO Studio on Android showing a baseplate between the Toolbox and Explorer, with touch controls in the viewport](docs/screenshots/editor.webp)

IMO Studio is an independent fork of [RuStudio](https://github.com/rustudio-org/rustudio) with touch controls for building scenes, selecting objects, and editing scripts. Start from a template or open an existing place on your device.

## Downloads

[Build 24 preview](https://github.com/imnotnathan99-dev/IMO-Studio/releases/tag/build-24) · [SHA-256 checksums](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/SHA256SUMS.txt) · [Previous release (Build 23)](https://github.com/imnotnathan99-dev/IMO-Studio/releases/tag/build-23)

> [!IMPORTANT]
> **Back up your projects outside the app before updating.** The Android preview uses separate debug signing keys. If Android rejects the update, export your work before uninstalling. Uninstalling can erase local projects.

| Device | Direct download | Installation |
| --- | --- | --- |
| Most Android phones and tablets | [ARM64 APK](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/IMO-Studio-arm64-v8a.apk) | Open the APK on a 64-bit ARM device. |
| Android with a 32-bit ARM system | [ARMv7 APK](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/IMO-Studio-armeabi-v7a.apk) | Open the APK on a 32-bit ARM device. |
| Android on Intel or AMD | [x86-64 APK](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/IMO-Studio-x86_64.apk) | Use this for x86-64 Android devices and emulators. |
| Windows x64 | [Windows ZIP](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/IMO-Studio-Windows-x64.zip) | Extract the ZIP, then run `install.cmd` or open `rustudio.exe`. |
| Linux x86-64 | [Linux archive](https://github.com/imnotnathan99-dev/IMO-Studio/releases/download/build-24/IMO-Studio-Linux-x86_64.tar.gz) | Extract the archive, run `sh install.sh`, then launch `~/.local/bin/imo-studio`. |

Android requires **Android 9 or later** and compatible graphics. Choose the APK for your Android system architecture. Desktop installations may share settings and local data with RuStudio.

## Getting started

### Create or open a place

| Templates | Local projects |
| --- | --- |
| [![Templates including Baseplate, Flat Terrain, Platformer, and Laser Tag](docs/screenshots/templates.webp)](docs/screenshots/templates.webp) | [![Files screen with Open File and Folder buttons](docs/screenshots/files.webp)](docs/screenshots/files.webp) |
| Choose **Templates → Baseplate** for an empty scene, or pick a gameplay template to explore a working example. | In **Files**, choose **Open File** for an `.rbxl` or `.rbxlx` place. Choose **Folder** for a Rojo project. |

### Edit on a touchscreen

- **Build a scene.** Open **Panels → Toolbox** to find assets. Use **Move**, **Scale**, and **Rotate** to position them in the viewport.
- **Move several objects.** In **Explorer**, turn on **Multi Select**, tap each object, then choose **Cut**. Turn off **Multi Select**, select the destination, and tap **Paste**.
- **Edit Luau.** **Copy All** and **Cut All** act on the entire script. **Paste** inserts text at the cursor or replaces the selection. **Undo** restores the previous edit.
- **Adjust the display.** Choose **Lite** to reduce rendering load, **Balanced** for automatic detail adjustments, or **Quality** for sharper graphics. Switch between Minecraft and Builder Sans in **Settings → Addons → Font pack**.

## MCP setup

The optional Model Context Protocol (MCP) connection lets a compatible client inspect a scene or make edits with the permissions you grant.

![Android MCP Server settings showing the Cloud MCP relay field, permissions tab, and connection controls](docs/screenshots/mcp.webp)

On desktop, use the local endpoint shown in **MCP Server**. On mobile, use the shared RuStudio relay or [deploy your own Cloudflare Worker](tools/mcp-worker/README.md).

1. In **MCP Server → General**, enter your relay’s HTTPS origin and select **Apply**.
2. Configure the relay with the new token, review **Permissions**, and enable MCP.
3. Use **Copy URL** to connect your client. Check **Activity** to review requests.

Only use a relay you trust. It receives your token and carries requests and responses. Changing relays generates a new URL and token and turns MCP off until you enable it again.

## Build from source

Install stable Rust and Cargo. On Ubuntu, install `build-essential`, `pkg-config`, `libasound2-dev`, and `libudev-dev`. On Windows, use the MSVC toolchain with Visual Studio C++ Build Tools and the Windows SDK.

```sh
cargo build --release --locked -p rustudio --bin rustudio
```

The desktop executable keeps the upstream name `rustudio`. Windows users can also run [Build-and-install-Windows.cmd](Build-and-install-Windows.cmd). For Android, see the [build script](tools/android/build-apk.sh) and [Android notes](IMO-STUDIO.md).

## Project and license

Maintained by [@imnotnathan99](https://www.tiktok.com/@imnotnathan99) and based on [RuStudio 0.11.4](https://github.com/rustudio-org/rustudio/tree/edff2965812f9c97f8db61b45a2502b0b9cebfc1). IMO Studio is independent of Roblox Corporation and the upstream developers. Using an unofficial client with Roblox services may put your account at risk. Never share your password or session cookie.

[GPL-3.0-only](LICENSE) · [Credits](CREDITS.md) · [Font notices](assets/imo/README.txt) · [Upstream documentation](UPSTREAM.md)
