// 真实 Python 集成：用同级 NovelOS 源码 + 临时 SQLite + 隔离端口启动真实 FastAPI，
// 让 Node BFF 指向它，验证真实业务 API 经 BFF 可用。
// 不触碰 18081 上的既有后端，不读写任何小说数据；一切落临时目录。
// 用法：NOVELOS_ROOT=/path/to/novelos node _test_python_integration.mjs
// 同级目录（本包 ../novelos）会自动检测；缺失时输出 SKIP（不判失败）。

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, rm, readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'node:http';

const HERE = dirname(fileURLToPath(import.meta.url));
const NOVELOS_ROOT = resolve(process.env.NOVELOS_ROOT || join(HERE, '..', 'novelos'));
const MAIN_PY = join(NOVELOS_ROOT, 'packages', 'core', 'api', 'main.py');
const isWin = process.platform === 'win32';
const PY = process.env.NOVELOS_PYTHON
  || join(NOVELOS_ROOT, '.venv', isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };

async function assertPortFree(port) {
  const probe = createServer();
  await new Promise((res, rej) => {
    probe.once('error', (e) => rej(new Error('端口 ' + port + ' 不可用：' + e.message)));
    probe.listen(port, '127.0.0.1', () => probe.close(res));
  });
}

async function health(port) {
  try {
    const r = await fetch('http://127.0.0.1:' + port + '/api/health');
    return r.status === 200 ? await r.json() : null;
  } catch { return null; }
}

async function main() {
  if (!(await exists(MAIN_PY)) || !(await exists(PY))) {
    console.log('SKIP 真实 Python 集成：未找到同级 NovelOS 源码或 .venv（可设 NOVELOS_ROOT / NOVELOS_PYTHON）');
    return;
  }
  const PY_PORT = Number(process.env.INTEG_PY_PORT || 19081);
  const BFF_PORT = Number(process.env.INTEG_BFF_PORT || 49154);
  assert.notEqual(PY_PORT, BFF_PORT);
  assert.notEqual(PY_PORT, 18081, '集成测试禁止使用 18081');
  assert.notEqual(BFF_PORT, 18081, '集成测试禁止使用 18081');
  await assertPortFree(PY_PORT);
  await assertPortFree(BFF_PORT);

  const tmp = await mkdtemp(join(tmpdir(), 'miniapp-novelos-integ-'));
  const tmpNode = join(tmp, 'node');
  await mkdir(tmpNode, { recursive: true });
  let pyChild = null;
  let lc = null;
  try {
    pyChild = spawn(PY, ['-m', 'packages.core.api.main'], {
      cwd: NOVELOS_ROOT,
      env: {
        ...process.env,
        NOVELOS_DB_PATH: join(tmp, 'novelos.db'),
        NOVELOS_DATA_DIR: join(tmp, 'data'),
        NOVELOS_PORT: String(PY_PORT)
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    let pyLog = '';
    const pushLog = (c) => { pyLog = (pyLog + String(c)).slice(-4000); };
    pyChild.stdout.on('data', pushLog);
    pyChild.stderr.on('data', pushLog);

    let h = null;
    for (let i = 0; i < 160; i++) {
      if (pyChild.exitCode !== null) throw new Error('FastAPI 提前退出：' + pyLog.slice(-800));
      h = await health(PY_PORT);
      if (h) break;
      await sleep(250);
    }
    assert.ok(h, '真实 FastAPI 未就绪：' + pyLog.slice(-800));
    assert.equal(h.status, 'ok');

    // 临时 BFF：只把上游端口与生命周期默认端口换成隔离端口，不改仓库内产品代码。
    for (const f of ['server.mjs', 'host-composer.mjs', 'backend-manager.mjs']) {
      await copyFile(join(HERE, 'miniapp/node', f), join(tmpNode, f));
    }
    const sp = join(tmpNode, 'server.mjs');
    let s = await readFile(sp, 'utf8');
    assert.ok(s.includes('const UPSTREAM_PORT = 18081;'), 'server.mjs 上游端口锚点缺失');
    await writeFile(sp, s.replace('const UPSTREAM_PORT = 18081;', 'const UPSTREAM_PORT = ' + PY_PORT + ';'));
    const bp = join(tmpNode, 'backend-manager.mjs');
    let b = await readFile(bp, 'utf8');
    assert.ok(b.includes('defaultPort = 18081'), 'backend-manager.mjs 默认端口锚点缺失');
    await writeFile(bp, b.replace('defaultPort = 18081', 'defaultPort = ' + PY_PORT));

    const { start } = await import(pathToFileURL(sp).href);
    const ctrl = new AbortController();
    lc = await start({
      pluginRoot: HERE, dataDir: join(tmp, 'bff'),
      listen: { host: '127.0.0.1', port: BFF_PORT },
      signal: ctrl.signal, logger: { info() {}, error() {} }
    });

    const base = 'http://127.0.0.1:' + BFF_PORT;
    const get = async (p) => { const r = await fetch(base + p); return { status: r.status, body: await r.json() }; };
    const post = async (p, body) => {
      const r = await fetch(base + p, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {})
      });
      return { status: r.status, body: await r.json() };
    };

    await post('/bff/backend/ensure', {});
    let st;
    for (let i = 0; i < 80; i++) {
      st = await get('/bff/backend/status');
      if (['ready', 'failed'].includes(st.body.status)) break;
      await sleep(50);
    }
    assert.equal(st.status, 200);
    assert.equal(st.body.status, 'ready', JSON.stringify(st.body));
    assert.equal(st.body.source, 'existing');

    const sum = await get('/bff/summary');
    assert.equal(sum.status, 200);
    assert.equal(sum.body.reachable, true);
    assert.equal(sum.body.health.status, 'ok');
    assert.ok(Number(sum.body.health.tables) > 0, '真实后端业务表数应 > 0');

    const name = 'integ_' + Date.now();
    const created = await post('/api/projects', {
      name, premise: '真实 Python 集成临时小说', genre: null, writing_bible: null
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const pid = created.body.project_id;
    assert.ok(pid);

    const ch = await post('/api/projects/' + encodeURIComponent(pid) + '/chapters', { number: 1, title: '第一章' });
    assert.equal(ch.status, 201, JSON.stringify(ch.body));
    const cid = ch.body.chapter_id;
    assert.ok(cid);

    const agg = await get('/bff/chapter/' + encodeURIComponent(cid) + '?projectId=' + encodeURIComponent(pid));
    assert.equal(agg.status, 200, JSON.stringify(agg.body));
    assert.equal(agg.body.chapter.chapter_id, cid);
    assert.equal(agg.body.chapter.status, 'PLANNED');

    // 真实状态机守卫：PLANNED 章节直接存草稿应被拒（409），不是静默放行。
    const blocked = await post('/bff/drafts/save', {
      chapterId: cid, baseVersion: 0, baseHash: '', content: '不该被保存', allowDowngrade: false
    });
    assert.equal(blocked.status, 409, JSON.stringify(blocked.body));
    assert.equal(blocked.body.error, 'status_not_allowed');

    console.log('PYTHON INTEGRATION PASS backend=real-python tables=' + sum.body.health.tables
      + ' project=' + pid + ' chapter=' + cid);
  } finally {
    if (lc) await lc.dispose();
    if (pyChild && pyChild.exitCode === null) {
      try { pyChild.kill('SIGTERM'); } catch { /* ignore */ }
      await sleep(200);
      if (pyChild.exitCode === null) { try { pyChild.kill('SIGKILL'); } catch { /* ignore */ } }
    }
    await rm(tmp, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error('PYTHON INTEGRATION FAIL:', (e && e.message) || e);
  process.exit(1);
});
