<div align="center">

<img src="build/icon.png" alt="ReelForge AI" width="128" />

# 🎬 ReelForge AI

### From a written idea to a finished vertical video — script, voice, footage, captions & render. <br/> **100% free tools.**

<p>
  <img src="https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/FFmpeg-Render-007808?style=for-the-badge&logo=ffmpeg&logoColor=white" alt="FFmpeg" />
</p>

<p>
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?style=flat-square&logo=windows" alt="Windows" />
  <img src="https://img.shields.io/badge/format-9%3A16%20·%201080×1920-ff4d6d?style=flat-square" alt="9:16" />
  <img src="https://img.shields.io/badge/cost-%240-2ea44f?style=flat-square" alt="Free" />
  <img src="https://img.shields.io/badge/license-MIT-yellow?style=flat-square" alt="MIT" />
</p>

<p>
  <a href="#-quick-start">Quick start</a> •
  <a href="#-how-videos-are-made">How it works</a> •
  <a href="#-free-ai-providers">Providers</a> •
  <a href="#-features">Features</a> •
  <a href="#-security-model">Security</a> •
  <a href="#-testing">Testing</a>
</p>

</div>

---

## 💡 What is it?

**ReelForge AI** is a Windows-first desktop studio for automated short-form video production.
Type an idea, press **Generate Video**, and watch it become a polished **9:16 MP4** ready for
Reels, Shorts and TikTok — complete with AI script, natural voice-over, stock footage and
burned-in captions.

> [!TIP]
> **No paid services. Ever.** Every provider is free — and if you have no keys at all, the
> pipeline still finishes using your own text, the built-in Windows voice and colour backgrounds.

---

## 🔄 How videos are made

```mermaid
flowchart LR
    I["💡 Your idea"] --> S["✍️ Script<br/><sub>Groq · Gemini · Ollama</sub>"]
    S --> V["🎙️ Voice-over<br/><sub>Kokoro · Piper · Orpheus</sub>"]
    V --> M["🎞️ Stock footage<br/><sub>Pexels · Pixabay</sub>"]
    M --> C["💬 Captions<br/><sub>Groq Whisper · Whisper.cpp</sub>"]
    C --> R["🎬 Render<br/><sub>FFmpeg</sub>"]
    R --> O["📱 9:16 MP4 + .srt"]
```

| Step | Stage | Providers (in fallback order) | If nothing is set up |
| :-: | --- | --- | --- |
| **1** | ✍️ **Write script** | Groq → Gemini → Ollama | Your text is trimmed to length and split into scenes |
| **2** | 🎙️ **Record voice-over** | Kokoro → Piper → Groq Orpheus | Built-in Windows voice |
| **3** | 🎞️ **Find stock videos** | Pexels / Pixabay — one clip per scene, cropped to 9:16 | Plain colour backgrounds |
| **4** | 💬 **Make captions** | Groq Whisper or Whisper.cpp (word timing, English) | Timed from the script |
| **5** | 🎬 **Render video** | FFmpeg — 1080×1920 H.264/AAC, joined, captions burned in | *FFmpeg is required* |

📂 Finished videos (MP4 + matching `.srt`) are saved to **`Videos\ReelForge`**. Play them in-app,
open them, or reveal them in Explorer.

---

## 🚀 Quick start

### ✅ Requirements

| | Requirement |
| :-: | --- |
| 🪟 | Windows 11 *(Windows 10 should work)* |
| 🟩 | Node.js **20+** and npm **10+** |
| 🎬 | FFmpeg — the only required tool |

### ▶️ Run it

```powershell
npm install
npm run dev
```

> `npm run dev` starts Vite on port **5173**, compiles the Electron main and preload processes,
> waits for the renderer, then opens the desktop window.

### 🧰 Install the free helpers

| Script | What it does |
| --- | --- |
| 🎬 `install-ffmpeg.bat` | Installs FFmpeg via `winget install Gyan.FFmpeg` |
| 🗣️ `install-kokoro.bat` → `start-kokoro.bat` | Offline Kokoro voices at `http://localhost:8880` |
| 🗣️ `install-piper.bat` → `start-piper.bat` | Offline Piper voice server at `http://localhost:5000` |
| 📥 `clone-ffmpeg-source.bat` | *(Optional)* clones the FFmpeg source code |

> [!NOTE]
> After installing FFmpeg, close and reopen your terminal **and** ReelForge so the new `PATH` is
> picked up, then go to **Settings ▸ Video rendering ▸ FFmpeg** and press **Test**.

---

## 🤖 Free AI providers

<sub>Settings ▸ AI providers</sub>

| Job | 🥇 Main choice | 🔁 Backups | 🔑 What you need |
| --- | --- | --- | --- |
| 🎞️ Stock videos & photos | **Pexels** | Pixabay | Free key, no credit card |
| ✍️ Script writing | **Groq** | Google Gemini, Ollama *(offline)* | Free key / free download |
| 🎙️ Voice-over | **Kokoro TTS** *(offline)* | Piper TTS *(offline)*, Groq Orpheus | Free download / your Groq key |
| 💬 Captions | **Groq Whisper** | Whisper.cpp *(offline)* | Your Groq key / free download |
| 🎬 Video rendering | **FFmpeg** | — | `winget install Gyan.FFmpeg` |

### ⚡ Fastest setup — 3 steps

1. **Groq** — press *Get free key*, create a key, press *Add key*, paste, *Save and test*.
   The same key powers **Groq Whisper** and **Groq Orpheus** automatically.
2. **Pexels** — same steps.
3. **FFmpeg** — run `winget install Gyan.FFmpeg`, restart the app, press *Test*.

<details>
<summary><b>🔎 How provider setup works</b></summary>

<br/>

- Recommended providers start switched on as the **Main** choice; the rest are **Backups** — no manual enabling.
- *Save and test* checks the connection immediately, using only free read-only endpoints (model lists, health checks) — **never your quota**.
- Errors are in plain language: wrong key, limit reached, local server not running, model not downloaded.
- *Reset* forgets a provider's saved key and settings.
- Model and server address live under *Advanced*; leave them empty for defaults.
- Keys can also come from environment variables:

| Variable | Provider |
| --- | --- |
| `GROQ_API_KEY` | Groq (script, Whisper, Orpheus) |
| `GEMINI_API_KEY` | Google Gemini |
| `PEXELS_API_KEY` | Pexels |
| `PIXABAY_API_KEY` | Pixabay |

</details>

> [!IMPORTANT]
> Keys are encrypted with **AES-256-GCM** in `%APPDATA%\ReelForge AI\data\provider-configs.json`
> and **never reach the renderer**.

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 📊 Dashboard
Welcome heading, project totals, videos generated, recent projects, getting-started steps and live AI provider status.

### 🎥 Create Video
Project name, content, content type, language, duration presets or custom duration, voice — and a fixed **9:16** format.

### ⚡ One-click generation
**Generate Video** validates in both renderer and main process, saves the project and starts the pipeline with **live progress**.

</td>
<td width="50%" valign="top">

### 📁 Projects library
Search, delete with confirmation, and a detailed project page with in-app playback.

### 🎙️ Voice Studio & 📜 Export History
Preview voices before you generate, and browse every finished video.

### ⚙️ Settings
One-click free key links, shared Groq key and automatic connection tests.

### 🌙 Responsive dark UI
Verified at 1280×800 and above, with internal scrolling and long-name handling.

</td>
</tr>
</table>

### 🛣️ Not included yet

- [ ] 🖼️ Media Library browsing *(clips are picked automatically for now)*
- [ ] 🎵 Background music

---

## 📜 Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | 🔥 Start Vite and Electron in development mode |
| `npm run typecheck` | 🧐 Type-check the renderer and Electron projects |
| `npm run build` | 🏗️ Type-check, compile Electron and build the renderer into `dist/` |
| `npm start` | ▶️ Launch Electron against the production build |
| `npm run smoke` | 🧪 Run the automated Electron/CDP smoke suite |
| `npm run dist:dir` | 📂 Build an unpacked Windows application |
| `npm run dist` | 📦 Build **NSIS installer** and **portable** `.exe` |

---

## 🛡️ Security model

<table>
<tr>
<td valign="top">

**🔒 Electron hardening**
- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- `webSecurity: true`
- Restrictive Content Security Policy
- Navigation, new windows, webviews and permission requests blocked

</td>
<td valign="top">

**🧱 Safe bridge & IPC**
- No raw `require`, `process` or `ipcRenderer` exposed to React
- Preload exposes only fixed `projects` and `providers` channels
- IPC handlers verify sender window and origin
- All IPC input validated with **Zod** in the main process
- Keys decrypted only in the main process
- External links open only built-in free sign-up pages

</td>
</tr>
</table>

---

## 💾 Storage

```text
%APPDATA%\ReelForge AI\data\projects.json
```

- 🧩 The renderer never touches the filesystem — it talks to the main process through the typed preload bridge.
- 🔌 `JsonProjectRepository` implements a small `ProjectRepository` interface (`list`, `get`, `create`, `delete`), so SQLite can replace it later without touching the UI or IPC.
- ✍️ Writes are serialized through a mutation queue and use **temp file + rename** to avoid partial writes.
- 🛟 Invalid data files are backed up as `.corrupt-<timestamp>.json` before starting fresh.

---

## 🧪 Testing

The smoke suite launches the production build with an isolated temporary `userData` profile and
drives the **real window** over the Chrome DevTools Protocol.

```powershell
npm run build
npm run smoke
```

<details>
<summary><b>✅ What the smoke suite checks</b></summary>

<br/>

- Dashboard content and sidebar navigation
- Bridge exposure and absence of raw Node APIs
- Validated IPC and provider status
- Language, duration, voice, content type and format selection
- Project creation starts the pipeline and finishes with a video or a clear error
- Persisted values in `projects.json`
- Dashboard counts and recent projects
- Project detail content
- Long-name wrapping and scroll behaviour at 1280×800
- Persistence across a full Electron restart
- Delete confirmation and persisted deletion
- Renderer exceptions, console errors and Electron security warnings

</details>

📸 Screenshots are written to `artifacts/` (ignored by Git).

---

## 🗂️ Project structure

```text
📁 ai-video-gen
├── 📁 src
│   ├── ⚡ main/                     Electron main process
│   │   ├── index.ts                 Secure BrowserWindow, navigation rules, lifecycle
│   │   └── services/
│   │       ├── ipc.ts               Trusted-sender checks, Zod validation, handlers
│   │       ├── project-repository.ts
│   │       ├── provider-*.ts        Config, encryption, manager, status
│   │       ├── ffmpeg-locator.ts
│   │       ├── 🎬 pipeline/         script · voice · media · captions · render · video-pipeline
│   │       └── 🔌 providers/        Groq, Gemini, Ollama, Kokoro, Piper, Pexels, Pixabay, Whisper…
│   ├── 🌉 preload/index.ts          Sandbox-safe contextBridge API
│   ├── 🤝 shared/                   Zod schemas, provider & pipeline types, IPC contracts
│   └── 🎨 renderer/
│       ├── index.html               CSP, theme, renderer entry
│       └── src/
│           ├── components/          Reusable UI and feedback components
│           ├── pages/               Dashboard, Create, Projects, Voice Studio, Export History…
│           ├── layouts/             App shell and sidebar
│           ├── services/            Typed renderer → preload wrappers
│           ├── stores/              Zustand stores
│           └── App.tsx              HashRouter routes
├── 🧪 scripts/
│   ├── smoke.cjs                    Electron UI, IPC, security & persistence tests
│   └── generate-icon.ps1            Regenerates build/icon.png and icon.ico
├── 🖼️ build/                        App icons for Electron & electron-builder
├── 🛠️ install-*.bat / start-*.bat   One-click helper installers
└── ⚙️ electron-builder.yml          Windows installer config
```

---

<div align="center">

**Built with** ⚛️ React · ⚡ Electron · 🟦 TypeScript · 🌬️ Tailwind · 🎬 FFmpeg

<sub>Made for creators who'd rather ship videos than edit timelines. 🎬✨</sub>

</div>
