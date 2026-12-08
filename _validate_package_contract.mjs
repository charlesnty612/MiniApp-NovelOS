// 按官方 miniapp-creator package-contract.md 做可执行包校验（不调用宿主 publish/open）。
import { readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
const ROOTS = {
  repo: process.cwd()
};
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); }
const j = async (p) => JSON.parse(await readFile(p, 'utf8'));
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };
for (const [label, root] of Object.entries(ROOTS)) {
  try {
    const plugin = await j(join(root, '.minimax-plugin/plugin.json'));
    const pkg = await j(join(root, 'package.json'));
    const manifest = await j(join(root, 'miniapp/miniapp.json'));
    check(label + ': plugin.schemaVersion', plugin.schemaVersion === 1);
    check(label + ': plugin.name regex', /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(plugin.name || ''), plugin.name);
    check(label + ': plugin.version semver', /^\d+\.\d+\.\d+$/.test(plugin.version || ''), plugin.version);
    for (const k of ['displayName','description','author']) check(label + ': plugin.' + k + ' non-empty', !!String(plugin[k] || '').trim());
    check(label + ': plugin.exampleQueries array', Array.isArray(plugin.exampleQueries));
    check(label + ': plugin.apps/mcp/skills arrays', [plugin.apps, plugin.mcpServers, plugin.skills].every(Array.isArray));
    check(label + ': icon exists', await exists(join(root, plugin.icon || 'icon.png')));
    check(label + ': pkg.mcode.schemaVersion', pkg.mcode && pkg.mcode.schemaVersion === 2);
    check(label + ': pkg.mcode.miniApp', pkg.mcode && pkg.mcode.miniApp === './miniapp/miniapp.json', pkg.mcode && pkg.mcode.miniApp);
    check(label + ': manifest.schemaVersion', manifest.schemaVersion === 1);
    const client = manifest.artifacts && manifest.artifacts.client || [], node = manifest.artifacts && manifest.artifacts.node || [];
    check(label + ': artifacts non-empty arrays', client.length > 0 && node.length > 0);
    const all = client.concat(node);
    check(label + ': artifact paths portable', all.every((x) => typeof x === 'string' && x.indexOf('./miniapp/') === 0 && x.indexOf('..') < 0 && x.indexOf('\\') < 0 && !x.startsWith('/')), all.join(','));
    check(label + ': artifact dirs exist', (await Promise.all(all.map((x) => exists(join(root, x))))).every(Boolean));
    const entry = manifest.runtime && manifest.runtime.entry || '';
    check(label + ': runtime.kind process', manifest.runtime && manifest.runtime.kind === 'process');
    check(label + ': runtime.lifecycle on-demand', manifest.runtime && manifest.runtime.lifecycle === 'on-demand');
    check(label + ': runtime.entry .mjs covered', entry.indexOf('./miniapp/node/') === 0 && entry.endsWith('.mjs'), entry);
    check(label + ': runtime.entry exists', await exists(join(root, entry.replace(/^\.\//, ''))));
    check(label + ': surface.path', typeof (manifest.surface && manifest.surface.path) === 'string' && manifest.surface.path.indexOf('/') === 0);
    check(label + ': mcpEndpoints array', Array.isArray(manifest.mcpEndpoints));
    check(label + ': no permissions/access mix', !(manifest.permissions && (manifest.agentAccess || manifest.toolAccess || manifest.deviceAccess || manifest.hostAccess || manifest.hostConnectorAccess)));
    check(label + ': no node_modules in payload', !(await exists(join(root, 'miniapp/node/node_modules'))) && !(await exists(join(root, 'miniapp/client/node_modules'))));
  } catch (e) { check(label + ': parse/load', false, String(e && e.message || e)); }
}
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? ' :: ' + r.detail : ''));
console.log('SUMMARY ' + (results.length - failed.length) + '/' + results.length + ' passed; failed=' + failed.length);
