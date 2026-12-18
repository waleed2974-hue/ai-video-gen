const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const artifacts = path.join(root, 'artifacts');
const electronPath = require('electron');
let port = 9400 + Math.floor(Math.random() * 300);
const profile = path.join(os.tmpdir(), 'reelforge-smoke-profile');
const dataFile = path.join(profile, 'data', 'projects.json');
const checks = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });

  if (!condition) {
    throw new Error(`Smoke check failed: ${name}${detail ? ` — ${detail}` : ''}`);
  }

  console.log(`  PASS  ${name}`);
}

function startApp(resetProfile = true) {
  if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
    throw new Error('dist/index.html is missing. Run "npm run build" first.');
  }

  if (!fs.existsSync(path.join(root, 'dist-electron', 'main', 'index.js'))) {
    throw new Error('dist-electron/main/index.js is missing. Run "npm run build" first.');
  }

  if (resetProfile) {
    fs.rmSync(profile, { recursive: true, force: true });
  }

  const child = spawn(
    electronPath,
    ['.', `--remote-debugging-port=${port}`],
    {
      cwd: root,
      env: {
        ...process.env,
        REELFORGE_SMOKE: '1',
        ELECTRON_ENABLE_LOGGING: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: false,
    },
  );

  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  return {
    child,
    getStderr: () => stderr,
  };
}

async function stopApp(app) {
  if (app.child.exitCode === null && !app.child.killed) {
    app.child.kill();
  }

  await Promise.race([
    new Promise((resolve) => app.child.once('exit', resolve)),
    sleep(8_000),
  ]);

  // Give Windows a moment to release the userData lock and debug port.
  await sleep(600);
}

async function waitForTarget() {
  const deadline = Date.now() + 30_000;
  let lastError = 'not ready';

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const target = targets.find((entry) => entry.type === 'page');

      if (target) {
        return target;
      }
    } catch (error) {
      lastError = error.message;
    }

    await sleep(250);
  }

  throw new Error(`Timed out waiting for the Electron window: ${lastError}`);
}

async function connect(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const notifications = [];
  let nextId = 1;

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);

    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);

      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result);
      }

      return;
    }

    if (message.method === 'Runtime.exceptionThrown') {
      notifications.push({
        type: 'exception',
        text: message.params.exceptionDetails?.text ?? 'Unknown exception',
      });
    }

    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      notifications.push({ type: 'log', text: message.params.entry.text });
    }

    if (message.method === 'Runtime.consoleAPICalled') {
      const text = message.params.args
        .map((arg) => arg.value ?? arg.description ?? '')
        .join(' ');

      if (message.params.type === 'error') {
        notifications.push({ type: 'console-error', text });
      }

      if (message.params.type === 'warning' && /Electron Security Warning/i.test(text)) {
        notifications.push({ type: 'security-warning', text });
      }
    }
  });

  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });

    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ??
          result.exceptionDetails.text ??
          'Runtime evaluation failed',
      );
    }

    return result.result.value;
  };

  const waitFor = async (expression, label, timeout = 12_000) => {
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) {
          return;
        }
      } catch {
        // The page may still be navigating.
      }

      await sleep(150);
    }

    throw new Error(`Timed out waiting for ${label}.`);
  };

  const waitForSelector = (selector, timeout) =>
    waitFor(
      `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
      selector,
      timeout,
    );

  const waitForText = (text, timeout) =>
    waitFor(
      `document.body?.innerText.includes(${JSON.stringify(text)})`,
      `text: ${text}`,
      timeout,
    );

  const click = async (selector) => {
    const clicked = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return false;
      element.click();
      return true;
    })()`);

    if (!clicked) {
      throw new Error(`Could not find ${selector}`);
    }

    await sleep(120);
  };

  const setText = async (selector, value) => {
    const changed = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return false;
      const prototype = element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
      setter.call(element, ${JSON.stringify(value)});
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);

    if (!changed) {
      throw new Error(`Could not fill ${selector}`);
    }

    await sleep(80);
  };

  const selectValue = async (selector, value) => {
    const changed = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(element, ${JSON.stringify(value)});
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);

    if (!changed) {
      throw new Error(`Could not select ${selector}`);
    }

    await sleep(80);
  };

  const screenshot = async (name) => {
    fs.mkdirSync(artifacts, { recursive: true });
    const result = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifacts, name), Buffer.from(result.data, 'base64'));
    return path.join('artifacts', name);
  };

  return {
    send,
    evaluate,
    waitForSelector,
    waitForText,
    click,
    setText,
    selectValue,
    screenshot,
    notifications,
    close: () => socket.close(),
  };
}

async function runFirstSession(cdp) {
  await cdp.waitForSelector('[data-testid="app-shell"]');
  await cdp.waitForText('Welcome to ReelForge AI');
  await cdp.waitForText('Recent projects');

  check(
    'dashboard displays the welcome heading',
    (await cdp.evaluate(
      `document.querySelector('[data-testid="page-title"]')?.textContent`,
    )) === 'Welcome to ReelForge AI',
  );

  const security = await cdp.evaluate(`(() => ({
    hasBridge: Boolean(window.reelForge),
    requireType: typeof window.require,
    processType: typeof window.process,
    ipcRendererType: typeof window.ipcRenderer,
    bridgeKeys: window.reelForge ? Object.keys(window.reelForge).sort() : [],
    projectKeys: window.reelForge ? Object.keys(window.reelForge.projects).sort() : []
  }))()`);

  check('preload bridge is available', security.hasBridge);
  check('raw require is not exposed to React', security.requireType === 'undefined', security.requireType);
  check('raw process is not exposed to React', security.processType === 'undefined', security.processType);
  check(
    'ipcRenderer is not exposed to React',
    security.ipcRendererType === 'undefined',
    security.ipcRendererType,
  );
  check(
    'bridge exposes only typed namespaces',
    security.bridgeKeys.join(',') === 'pipeline,projects,providers',
    security.bridgeKeys.join(','),
  );
  check(
    'project bridge exposes only supported methods',
    security.projectKeys.join(',') === 'create,delete,get,list',
    security.projectKeys.join(','),
  );

  const bridgeState = await cdp.evaluate(`window.reelForge.projects.list().then((result) => ({
    ok: result.ok,
    count: result.ok ? result.data.length : -1
  }))`);
  check('validated project IPC responds', bridgeState.ok, JSON.stringify(bridgeState));
  check('smoke profile starts without projects', bridgeState.count === 0, String(bridgeState.count));

  const providerState = await cdp.evaluate(`window.reelForge.providers.status().then((result) => ({
    ok: result.ok,
    count: result.ok ? result.data.length : -1
  }))`);
  check(
    'provider status IPC returns all providers',
    providerState.ok && providerState.count === 3,
    JSON.stringify(providerState),
  );

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(250);

  const dashboardLayout = await cdp.evaluate(`(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: innerWidth,
    mainScrollWidth: document.querySelector('main')?.scrollWidth ?? 0,
    mainWidth: document.querySelector('main')?.getBoundingClientRect().width ?? 0
  }))()`);
  check(
    'dashboard has no horizontal overflow at 1280×800',
    dashboardLayout.scrollWidth <= dashboardLayout.viewportWidth &&
      dashboardLayout.mainScrollWidth <= dashboardLayout.mainWidth + 1,
    JSON.stringify(dashboardLayout),
  );
  await cdp.screenshot('smoke-dashboard-1280.png');

  const navigationChecks = [
    ['nav-create', 'create-video-page', 'Create a video project'],
    ['nav-projects', 'projects-page', 'Projects'],
    ['nav-voice-studio', 'voice-studio-page', 'Voice Studio'],
    ['nav-media-library', 'media-library-page', 'Media Library'],
    ['nav-export-history', 'export-history-page', 'Export History'],
    ['nav-settings', 'settings-page', 'Settings'],
    ['nav-dashboard', 'dashboard-page', 'Welcome to ReelForge AI'],
  ];

  for (const [testId, pageTestId, title] of navigationChecks) {
    await cdp.click(`[data-testid="${testId}"]`);
    await cdp.waitForSelector(`[data-testid="${pageTestId}"]`);
    const currentTitle = await cdp.evaluate(
      `document.querySelector('[data-testid="page-title"]')?.textContent`,
    );
    check(`sidebar navigation opens ${title}`, currentTitle === title, currentTitle);
  }

  await cdp.click('[data-testid="nav-create"]');
  await cdp.waitForSelector('[data-testid="create-video-page"]');

  const scrollState = await cdp.evaluate(`(() => {
    const element = document.querySelector('[data-testid="content-scroll"]');
    if (!element) return { found: false };
    const scrollable = element.scrollHeight > element.clientHeight;
    element.scrollTop = 320;
    const after = element.scrollTop;
    element.scrollTop = 0;
    return {
      found: true,
      scrollable,
      after,
      overflowY: getComputedStyle(element).overflowY
    };
  })()`);
  check(
    'create form scrolls inside the app shell at 1280×800',
    scrollState.found && scrollState.scrollable && scrollState.after > 0,
    JSON.stringify(scrollState),
  );

  const projectTitle =
    'Smoke Test Video — Building a focused technology habit with daily practice across Lahore and Karachi';
  check('smoke project title exercises long-name handling', projectTitle.length > 90, String(projectTitle.length));
  const projectContent =
    'A concise Phase 1 smoke-test brief about using focused daily practice to build a technology habit. This content must persist exactly and remain available when the project is reopened.';

  await cdp.setText('[data-testid="project-title"]', projectTitle);
  await cdp.setText('[data-testid="project-content"]', projectContent);
  await cdp.selectValue('[data-testid="content-type"]', 'technology');
  await cdp.click('[data-testid="language-urdu"]');
  await cdp.click('[data-testid="duration-30"]');
  await cdp.click('[data-testid="voice-male"]');

  const selectionState = await cdp.evaluate(`(() => ({
    urduSelected: document.querySelector('[data-testid="language-urdu"]')?.getAttribute('aria-pressed'),
    durationSelected: document.querySelector('[data-testid="duration-30"]')?.getAttribute('aria-pressed'),
    voiceSelected: document.querySelector('[data-testid="voice-male"]')?.getAttribute('aria-pressed')
  }))()`);
  check(
    'language, duration, and voice selections update',
    selectionState.urduSelected === 'true' &&
      selectionState.durationSelected === 'true' &&
      selectionState.voiceSelected === 'true',
    JSON.stringify(selectionState),
  );

  await cdp.screenshot('smoke-create-form.png');
  await cdp.click('[data-testid="generate-video"]');
  await cdp.waitForSelector('[data-testid="create-success"]');
  await cdp.waitForText('Your video is being made');

  check(
    'creating a project starts video production',
    (await cdp.evaluate(`document.querySelector('[data-testid="create-success"]')?.innerText`))
      .includes('Watch progress'),
  );

  check('project data file was created', fs.existsSync(dataFile), dataFile);

  const stored = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const storedProject = stored.projects?.[0];
  check('one project was persisted', stored.projects?.length === 1, JSON.stringify(stored.projects?.length));
  check('stored project title matches', storedProject?.title === projectTitle, storedProject?.title);
  check('stored language is Urdu', storedProject?.language === 'urdu', storedProject?.language);
  check('stored content type is Technology', storedProject?.contentType === 'technology', storedProject?.contentType);
  check('stored duration is 30 seconds', storedProject?.duration === 30, String(storedProject?.duration));
  check('stored voice is male', storedProject?.voice === 'male', storedProject?.voice);
  check('stored format is 9:16', storedProject?.format === '9:16', storedProject?.format);
  check(
    'stored status shows production started',
    ['processing', 'ready', 'failed'].includes(storedProject?.status),
    storedProject?.status,
  );
  check(
    'original content is preserved',
    storedProject?.originalContent === projectContent,
    storedProject?.originalContent,
  );

  await cdp.click('[data-testid="nav-dashboard"]');
  await cdp.waitForSelector('[data-testid="dashboard-page"]');
  await cdp.waitForText(projectTitle);
  check(
    'new project appears in Recent Projects',
    (await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(projectTitle)})`)) === true,
  );
  check(
    'total project count updates on the dashboard',
    (await cdp.evaluate(
      `document.querySelector('[data-testid="stat-total-projects"]')?.textContent ?? ''`,
    )).includes('1'),
  );

  await cdp.click('[data-testid="nav-projects"]');
  await cdp.waitForSelector('[data-testid="projects-page"]');
  await cdp.waitForSelector('[data-testid="project-row"]');
  await cdp.waitForText('Urdu');
  await cdp.waitForText('Technology');
  await cdp.screenshot('smoke-projects.png');

  const rowText = await cdp.evaluate(
    `document.querySelector('[data-testid="project-row"]')?.innerText ?? ''`,
  );
  check('project row shows the saved language', rowText.includes('Urdu'), rowText);
  check('project row shows the saved content type', rowText.includes('Technology'), rowText);

  await cdp.click('[data-testid="open-project"]');
  await cdp.waitForSelector('[data-testid="project-detail-page"]');
  const detailTitle = await cdp.evaluate(
    `document.querySelector('[data-testid="page-title"]')?.textContent`,
  );
  check('project opens with the correct title', detailTitle === projectTitle, detailTitle);

  const detailBody = await cdp.evaluate('document.body.innerText');
  check('project detail shows original content', detailBody.includes(projectContent));
  check('project detail shows Urdu', detailBody.includes('Urdu'));
  check('project detail shows Technology', detailBody.includes('Technology'));
  check('project detail shows 30s duration', detailBody.includes('30s'));
  check('project detail shows 9:16 format', detailBody.includes('9:16'));

  const detailLayout = await cdp.evaluate(`(() => {
    const title = document.querySelector('[data-testid="page-title"]');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
      titleWidth: title?.getBoundingClientRect().width ?? 0,
      titleScrollWidth: title?.scrollWidth ?? 0,
      titleLines: title ? Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)) : 0
    };
  })()`);
  check(
    'long project name wraps without horizontal overflow at 1280×800',
    detailLayout.scrollWidth <= detailLayout.viewportWidth &&
      detailLayout.titleWidth > 0 &&
      detailLayout.titleScrollWidth <= detailLayout.titleWidth + 1,
    JSON.stringify(detailLayout),
  );
  await cdp.waitForSelector('[data-testid="generation-panel"]');
  check(
    'project detail shows the production panel',
    (await cdp.evaluate(`!!document.querySelector('[data-testid="generation-panel"]')`)) === true,
  );

  // Wait for the pipeline to finish (ready, or failed if FFmpeg is missing).
  let pipelineState = null;
  for (let i = 0; i < 240; i++) {
    pipelineState = await cdp.evaluate(`window.reelForge.projects.list().then((r) => r.ok ? r.data[0] : null)`);
    if (pipelineState && pipelineState.status !== 'processing') break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  check(
    'video pipeline finishes with a result',
    pipelineState &&
      ((pipelineState.status === 'ready' && fs.existsSync(pipelineState.outputPath)) ||
        (pipelineState.status === 'failed' && Boolean(pipelineState.errorMessage))),
    JSON.stringify(pipelineState && { status: pipelineState.status, error: pipelineState.errorMessage }),
  );
  await cdp.screenshot('smoke-project-detail.png');

  check(
    'no uncaught renderer errors or security warnings in first session',
    cdp.notifications.length === 0,
    cdp.notifications.map((entry) => `${entry.type}: ${entry.text}`).join(' | '),
  );

  // --- Provider Manager smoke tests ---
  await cdp.click('[data-testid="nav-settings"]');
  await cdp.waitForSelector('[data-testid="settings-page"]');
  check('settings page opens', true);

  // List provider configs via IPC
  const providerList = await cdp.evaluate(`window.reelForge.providers.listConfigs().then((r) => r.ok ? r.data.length : -1)`);
  check('provider config IPC returns list', providerList >= 0, String(providerList));

  // Save a Groq provider config with a test API key
  const testApiKey = 'test_groq_key_12345';
  const savedProvider = await cdp.evaluate(`(async () => {
    const result = await window.reelForge.providers.saveConfig({
      id: 'groq',
      enabled: true,
      tier: 'primary',
      apiKeyPlain: ${JSON.stringify(testApiKey)},
      customEndpoint: null,
      model: 'llama-3.1-8b-instant'
    });
    return result.ok ? result.data : { error: result.error };
  })()`);
  check(
    'provider config save responds OK',
    savedProvider.id === 'groq' && savedProvider.tier === 'primary',
    JSON.stringify(savedProvider),
  );

  // Verify provider appears in the list
  const providerListAfter = await cdp.evaluate(`window.reelForge.providers.listConfigs().then((r) => r.ok ? r.data.find((p) => p.id === 'groq') : null)`);
  check(
    'saved provider appears in config list',
    providerListAfter && providerListAfter.id === 'groq' && providerListAfter.enabled === true && providerListAfter.tier === 'primary',
    JSON.stringify(providerListAfter),
  );

  // The Groq key is shared with the other Groq services (enter it once)
  const sharedKey = await cdp.evaluate(`window.reelForge.providers.listConfigs().then((r) => r.ok ? r.data.find((p) => p.id === 'groq-whisper') : null)`);
  check(
    'Groq key is shared with Groq Whisper',
    sharedKey && sharedKey.configured === true && sharedKey.keySource === 'shared',
    JSON.stringify(sharedKey && { configured: sharedKey.configured, keySource: sharedKey.keySource }),
  );

  // Only free providers are offered
  const paidProviders = await cdp.evaluate(`window.reelForge.providers.listConfigs().then((r) => r.ok ? r.data.filter((p) => ['openai', 'elevenlabs', 'qwen3-tts', 'remotion'].includes(p.id)).length : -1)`);
  check('no paid providers are listed', paidProviders === 0, String(paidProviders));

  // Test connection (will fail with fake key, but validates the flow)
  const testResult = await cdp.evaluate(`window.reelForge.providers.testConnection('groq').then((r) => r.ok ? { success: r.data.success, error: r.data.error } : { error: r.error })`);
  check(
    'provider connection test responds',
    typeof testResult.success === 'boolean',
    JSON.stringify(testResult),
  );

  // Verify API key is NOT stored in plaintext on disk
  const providerConfigFile = path.join(profile, 'data', 'provider-configs.json');
  if (fs.existsSync(providerConfigFile)) {
    const providerConfigRaw = fs.readFileSync(providerConfigFile, 'utf8');
    const providerConfigParsed = JSON.parse(providerConfigRaw);
    const groqConfig = Object.values(providerConfigParsed.configs || {}).find((c) => c.id === 'groq');
    check(
      'API key is encrypted at rest (not plaintext)',
      groqConfig && groqConfig.apiKeyEncrypted !== testApiKey && groqConfig.apiKeyEncrypted !== null,
      groqConfig ? JSON.stringify(groqConfig.apiKeyEncrypted ? 'encrypted' : 'null') : 'not found',
    );
    check(
      'encrypted key is not empty',
      groqConfig && groqConfig.apiKeyEncrypted !== null && groqConfig.apiKeyEncrypted.length > 0,
      groqConfig ? JSON.stringify(groqConfig.apiKeyEncrypted) : 'not found',
    );
  } else {
    check('provider config file exists', false, 'file not found');
  }

  // Delete the provider config
  const deleteResult = await cdp.evaluate(`window.reelForge.providers.deleteConfig('groq').then((r) => r.ok ? r.data : { error: r.error })`);
  check(
    'provider config delete responds OK',
    deleteResult.deleted === true,
    JSON.stringify(deleteResult),
  );

  // Verify reset persisted (provider definition remains, back at defaults, key removed)
  const providerListAfterDelete = await cdp.evaluate(`window.reelForge.providers.listConfigs().then((r) => r.ok ? r.data.find((p) => p.id === 'groq') : null)`);
  check(
    'reset provider returns to defaults without a saved key',
    providerListAfterDelete &&
      providerListAfterDelete.keySource !== 'saved' &&
      providerListAfterDelete.tier === 'primary' &&
      providerListAfterDelete.lastTestResult === 'not_tested',
    JSON.stringify(providerListAfterDelete),
  );
}

async function runSecondSession(cdp, projectTitle, projectContent) {
  await cdp.waitForSelector('[data-testid="app-shell"]');
  await cdp.waitForText('Welcome to ReelForge AI');
  await cdp.waitForSelector('[data-testid="project-row"]');

  check(
    'project survives a full application restart',
    (await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(projectTitle)})`)) === true,
  );
  check(
    'restarted dashboard still reports one project',
    (await cdp.evaluate(
      `document.querySelector('[data-testid="stat-total-projects"]')?.textContent ?? ''`,
    )).includes('1'),
  );

  await cdp.click('[data-testid="nav-projects"]');
  await cdp.waitForSelector('[data-testid="projects-page"]');
  await cdp.waitForSelector('[data-testid="project-row"]');
  check(
    'restarted project list contains exactly one project',
    (await cdp.evaluate(
      `document.querySelectorAll('[data-testid="project-row"]').length`,
    )) === 1,
  );

  await cdp.click('[data-testid="open-project"]');
  await cdp.waitForSelector('[data-testid="project-detail-page"]');
  check(
    'restarted project preserves the original content',
    (await cdp.evaluate('document.body.innerText')).includes(projectContent),
  );

  await cdp.click('[data-testid="delete-project-detail"]');
  await cdp.waitForSelector('[role="dialog"]');
  check('delete confirmation dialog opens', true);
  await cdp.click('[data-testid="confirm-delete"]');
  await cdp.waitForSelector('[data-testid="projects-page"]');
  await cdp.waitForText('No projects yet');

  const storedAfterDelete = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  check(
    'project deletion persists to local storage',
    storedAfterDelete.projects?.length === 0,
    JSON.stringify(storedAfterDelete.projects?.length),
  );
  check(
    'project list becomes empty after deletion',
    (await cdp.evaluate(
      `document.querySelectorAll('[data-testid="project-row"]').length`,
    )) === 0,
  );

  const finalLayout = await cdp.evaluate(`(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: innerWidth,
    bodyWidth: document.body.scrollWidth,
    projectPanelWidth: document.querySelector('[data-testid="projects-page"]')?.getBoundingClientRect().width ?? 0
  }))()`);
  check(
    'project workspace has no horizontal overflow at 1280×800',
    finalLayout.scrollWidth <= finalLayout.viewportWidth &&
      finalLayout.bodyWidth <= finalLayout.viewportWidth &&
      finalLayout.projectPanelWidth > 0,
    JSON.stringify(finalLayout),
  );
  await cdp.screenshot('smoke-projects-empty.png');

  check(
    'no uncaught renderer errors or security warnings after restart',
    cdp.notifications.length === 0,
    cdp.notifications.map((entry) => `${entry.type}: ${entry.text}`).join(' | '),
  );
}

async function main() {
  let firstApp = null;
  let secondApp = null;
  let cdp = null;

  try {
    firstApp = startApp();
    cdp = await connect(await waitForTarget());
    await runFirstSession(cdp);
    check(
      'Electron emitted no security warnings in first session',
      !/Electron Security Warning/i.test(firstApp.getStderr()),
      firstApp.getStderr().slice(-2000),
    );

    const persisted = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    const persistedProject = persisted.projects?.[0];
    check('project data is still on disk before restart', Boolean(persistedProject));

    cdp.close();
    cdp = null;
    await stopApp(firstApp);
    firstApp = null;

    port += 1;
    secondApp = startApp(false);
    cdp = await connect(await waitForTarget());
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await runSecondSession(cdp, persistedProject.title, persistedProject.originalContent);
    check(
      'Electron emitted no security warnings after restart',
      !/Electron Security Warning/i.test(secondApp.getStderr()),
      secondApp.getStderr().slice(-2000),
    );

    console.log('\nAll smoke checks passed.');
  } catch (error) {
    console.error(`\nSmoke test failed: ${error.message}`);

    for (const app of [firstApp, secondApp]) {
      const stderr = app?.getStderr().trim();

      if (stderr) {
        console.error(`\nElectron stderr:\n${stderr.slice(-4000)}`);
      }
    }

    process.exitCode = 1;
  } finally {
    if (cdp) {
      cdp.close();
    }

    for (const app of [firstApp, secondApp]) {
      if (app) {
        await stopApp(app);
      }
    }

    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {
      // The profile can remain locked briefly while Electron exits.
    }

    console.log(`\n${checks.filter((entry) => entry.ok).length}/${checks.length} smoke checks passed.`);
  }
}

main();
