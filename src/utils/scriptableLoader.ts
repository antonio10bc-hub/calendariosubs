import type { ScriptableWidgetSize } from '../types'

export interface ScriptableLoaderOptions {
  origin: string
  syncUrl: string
  appUrl: string
  previewSize: ScriptableWidgetSize
}

/**
 * Small script the user pastes into Scriptable once. On every refresh it runs the
 * latest /widget.js from the web app, so widget updates never need another paste.
 * The last version that ran without errors is kept on the device as a fallback.
 */
export function generateScriptableLoader(options: ScriptableLoaderOptions): string {
  const config = {
    widgetUrl: `${options.origin}/widget.js`,
    iconsBaseUrl: `${options.origin}/icons`,
    syncUrl: options.syncUrl,
    appUrl: options.appUrl,
    previewSize: options.previewSize,
  }

  return `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: calendar-alt;

// Calendario Subs: descarga siempre la última versión del widget.
// Solo hay que pegarlo una vez.

const CONFIG = ${JSON.stringify(config, null, 2)};

const fm = FileManager.local();
const cachedPath = fm.joinPath(fm.documentsDirectory(), 'calendariosubs-widget.js');

async function run(code) {
  const AsyncFunction = (async () => {}).constructor;
  await new AsyncFunction('CONFIG', 'config', 'Script', code)(CONFIG, config, Script);
}

async function download() {
  const req = new Request(CONFIG.widgetUrl + '?_t=' + Date.now());
  req.timeoutInterval = 8;
  const code = await req.loadString();
  if (req.response.statusCode !== 200 || !code.startsWith('// calendariosubs-widget')) {
    throw new Error('No se pudo descargar el widget');
  }
  return code;
}

try {
  const code = await download();
  await run(code);
  fm.writeString(cachedPath, code);
} catch (error) {
  console.log('[Calendario Subs] ' + error);
  if (!fm.fileExists(cachedPath)) throw error;
  await run(fm.readString(cachedPath));
}
`
}
