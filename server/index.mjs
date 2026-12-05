import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { classifyVehicles, parseSettings, readSavedSettings, wrapEnqueue } from './mix.mjs';

const sessionLifetime = 30 * 60 * 1000;
const panelLanguages = new Map([
  ['Chinese', 'zh-CN'],
  ['HChinese', 'zh-CN'],
  ['TChinese', 'zh-TW'],
]);
const panelTitles = new Map([
  ['zh-CN', 'AI 载具比例'],
  ['zh-TW', 'AI 載具比例'],
]);

async function loadGameFiles() {
  const roots = [
    process.resourcesPath,
    join(dirname(process.execPath), 'resources'),
    process.argv[1] && dirname(resolve(process.argv[1])),
  ];
  for (const root of new Set(roots.filter(Boolean))) {
    const bundledGameFiles = join(root, 'runtime', 'apps', 'server', 'src', 'game-data', 'game-files.ts');
    try {
      await readFile(bundledGameFiles);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      continue;
    }
    return (await import(pathToFileURL(bundledGameFiles).href)).GameFiles;
  }
  for (const root of new Set(roots.filter(Boolean))) {
    const require = createRequire(join(root, 'package.json'));
    let serverEntry;
    try {
      serverEntry = require.resolve('@wto/server');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
      continue;
    }
    const gameFilesUrl = pathToFileURL(join(dirname(serverEntry), 'game-data', 'game-files.ts'));
    return (await import(gameFilesUrl.href)).GameFiles;
  }
  throw new Error('Cannot locate the installed WTOffline server package');
}

const headers = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

function json(status, data) {
  return { status, contentType: 'application/json; charset=utf-8', headers, body: JSON.stringify(data) };
}

export default {
  setup(ctx) {
    const tokens = new Map();
    const tokenByUser = new Map();
    const readSettings = (userId) => readSavedSettings(ctx.storage.forPlayer(userId).read());
    let ready = false;
    let undo;
    let vehicles;

    ctx.hooks.onDatasetsLoaded((datasets) => { vehicles = datasets.vehicles; });
    ctx.hooks.onCataloguesReady(async ({ battleMatchmaker }) => {
      try {
        if (!vehicles || typeof battleMatchmaker?.enqueue !== 'function') {
          throw new Error('The installed server does not expose the expected matchmaking catalogue');
        }
        const GameFiles = await loadGameFiles();
        const gameFiles = new GameFiles(ctx.gameFolder);
        const tags = gameFiles.pack('char.vromfs.bin').readBlk('config/unittags.blk');
        const classByName = classifyVehicles(vehicles, tags);
        gameFiles.releasePacks();
        if (classByName.size === 0) throw new Error('Could not identify any vehicle classes');
        const descriptor = Object.getOwnPropertyDescriptor(battleMatchmaker, 'enqueue');
        const original = battleMatchmaker.enqueue;
        const wrapped = wrapEnqueue(original, readSettings, classByName, (message) => ctx.logger.warn(message));
        battleMatchmaker.enqueue = wrapped;
        undo = () => {
          if (battleMatchmaker.enqueue !== wrapped) return;
          if (descriptor) Object.defineProperty(battleMatchmaker, 'enqueue', descriptor);
          else delete battleMatchmaker.enqueue;
        };
        ready = true;
        ctx.logger.info(`AI vehicle mix ready: ${classByName.size} classified vehicles`);
      } catch (error) {
        ctx.logger.warn(`AI vehicle mix unavailable: ${error.message}`);
      }
    });
    ctx.hooks.onServerClosing(() => undo?.());

    ctx.routes.matching.register('wto_mod.ai_vehicle_mix.open', ({ userId, params }) => {
      if (!userId) return { ok: false };
      for (const [token, session] of tokens) {
        if (session.expiresAt <= Date.now()) {
          tokens.delete(token);
          tokenByUser.delete(session.userId);
        }
      }
      tokens.delete(tokenByUser.get(userId));
      const token = randomBytes(24).toString('hex');
      tokenByUser.set(userId, token);
      tokens.set(token, { userId, expiresAt: Date.now() + sessionLifetime });
      const language = panelLanguages.get(params?.language) ?? 'en';
      return { ok: true, url: `http://127.0.0.1:${ctx.port}/mods/${ctx.manifest.id}/panel?lang=${language}#${token}` };
    });

    ctx.routes.http.register('/panel', async (request) => {
      if (request.method !== 'GET') return json(405, { error: 'method' });
      const title = panelTitles.get(request.query.lang);
      const html = await readFile(new URL('./panel/index.html', import.meta.url), 'utf8');
      const body = title ? html
        .replace('<html lang="en">', `<html lang="${request.query.lang}">`)
        .replace('<title>AI Vehicle Mix</title>', `<title>${title}</title>`) : html;
      return { contentType: 'text/html; charset=utf-8', headers, body };
    });
    const panelFiles = [
      ['/panel.js', 'panel.js', 'text/javascript'],
      ['/panel.css', 'panel.css', 'text/css'],
    ];
    for (const [route, file, contentType] of panelFiles) {
      ctx.routes.http.register(route, async (request) => request.method === 'GET'
        ? { contentType: `${contentType}; charset=utf-8`, headers, body: await readFile(new URL(`./panel/${file}`, import.meta.url)) }
        : json(405, { error: 'method' }));
    }
    ctx.routes.http.register('/settings', (request) => {
      const token = /^Bearer ([a-f0-9]{48})$/.exec(request.headers.authorization ?? '')?.[1];
      const session = tokens.get(token);
      if (!session || session.expiresAt <= Date.now()) return json(401, { error: 'session' });
      if (request.method === 'GET') return json(200, { settings: readSettings(session.userId), ready });
      if (request.method !== 'POST') return json(405, { error: 'method' });
      if (!ready) return json(503, { error: 'unavailable' });
      if (request.body.length > 2048) return json(413, { error: 'invalid' });
      try {
        const value = JSON.parse(request.body.toString('utf8'));
        const area = value?.area;
        const selection = parseSettings(area, value);
        if (!selection) return json(400, { error: 'invalid' });
        const settings = { ...readSettings(session.userId), [area]: selection };
        ctx.storage.forPlayer(session.userId).write(settings);
        return json(200, { settings, ready });
      } catch (error) {
        if (error instanceof SyntaxError) return json(400, { error: 'invalid' });
        ctx.logger.warn(`AI vehicle mix could not save settings: ${error.message}`);
        return json(500, { error: 'storage' });
      }
    });
  },
};
