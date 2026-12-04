// Deploy web/ to cryptslop.com: the OVH Linux box runs tools/site/server.cjs as the
// systemd service cryptslop-site on 127.0.0.1:8787, and the Cloudflare tunnel "OVH" routes
// cryptslop.com and www.cryptslop.com to it. Swaps the folder atomically-ish (web.new -> web).
// Usage: node tools/site/deploy.cjs   (also called by tools/autopush.cjs after each Wavedash upload)
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
// host and key live in .claude/site.json (git-ignored), e.g. {"host":"user@1.2.3.4","key":"C:/Users/me/.ssh/id"}
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude', 'site.json'), 'utf8')); } catch (e) { /* use env */ }
const HOST = process.env.CRYPTSLOP_SITE_HOST || cfg.host;
const KEY = process.env.CRYPTSLOP_SITE_KEY || cfg.key;
const SSH = ['-i', KEY, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15'];

function deployLocal() {
  const tgz = path.join(os.tmpdir(), `cryptslop-web-${process.pid}.tgz`);
  const opts = { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 300000 };
  try {
    execFileSync('tar', ['czf', tgz, '--exclude=*.map', '-C', path.join(ROOT, 'web'), '.'], opts);
    const script = [
      'set -e',
      'sudo rm -rf /opt/cryptslop/web.new && sudo mkdir -p /opt/cryptslop/web.new',
      'sudo tar xzf "$1" -C /opt/cryptslop/web.new',
      'sudo rm -rf /opt/cryptslop/web.old && sudo mv /opt/cryptslop/web /opt/cryptslop/web.old',
      'sudo mv /opt/cryptslop/web.new /opt/cryptslop/web',
      'sudo chmod -R a+rX /opt/cryptslop/web',
      // the server code only restarts when it changed (a restart drops everyone's co-op sockets for a moment)
      'changed=0; for f in server.cjs relay.cjs; do if ! sudo cmp -s "$2/$f" "/opt/cryptslop/$f"; then sudo install -m 644 "$2/$f" "/opt/cryptslop/$f"; changed=1; fi; done',
      'if [ $changed = 1 ]; then sudo systemctl restart cryptslop-site; sleep 1; fi',
      'curl -fsS -o /dev/null -w "%{http_code}" http://127.0.0.1:8787/main.bundle.js',
    ].join('\n');
    const code = execFileSync('bash', ['-c', script, 'deployLocal', tgz, __dirname], opts).trim();
    if (code !== '200') throw new Error(`site check returned ${code}`);
    return true;
  } finally { try { fs.unlinkSync(tgz); } catch (e) { /* already gone */ } }
}

function deploySite() {
  if (process.platform === 'linux' && fs.existsSync('/opt/cryptslop') && process.env.CRYPTSLOP_SITE_REMOTE !== '1') {
    return deployLocal();
  }
  if (!HOST || !KEY) throw new Error('no host/key in .claude/site.json');
  if (!fs.existsSync(KEY)) throw new Error(`ssh key not found: ${KEY}`);
  const tgz = path.join(os.tmpdir(), `cryptslop-web-${process.pid}.tgz`);
  const opts = { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 300000 };
  try {
    execFileSync('tar', ['czf', tgz, '--exclude=*.map', '-C', path.join(ROOT, 'web'), '.'], opts);
    execFileSync('scp', [...SSH, '-q', tgz, path.join(__dirname, 'server.cjs'), path.join(__dirname, 'relay.cjs'), `${HOST}:/tmp/`], opts);
    const remote = [
      'set -e',
      'sudo rm -rf /opt/cryptslop/web.new && sudo mkdir -p /opt/cryptslop/web.new',
      `sudo tar xzf /tmp/${path.basename(tgz)} -C /opt/cryptslop/web.new`,
      'sudo rm -rf /opt/cryptslop/web.old && sudo mv /opt/cryptslop/web /opt/cryptslop/web.old',
      'sudo mv /opt/cryptslop/web.new /opt/cryptslop/web',
      'sudo chmod -R a+rX /opt/cryptslop/web',
      // the server code only restarts when it changed (a restart drops everyone's co-op sockets for a moment)
      'changed=0; for f in server.cjs relay.cjs; do if ! sudo cmp -s /tmp/$f /opt/cryptslop/$f; then sudo install -m 644 /tmp/$f /opt/cryptslop/$f; changed=1; fi; done',
      'if [ $changed = 1 ]; then sudo systemctl restart cryptslop-site; sleep 1; fi',
      `rm -f /tmp/${path.basename(tgz)} /tmp/server.cjs /tmp/relay.cjs`,
      'curl -fsS -o /dev/null -w "%{http_code}" http://127.0.0.1:8787/main.bundle.js',
    ].join('\n');
    const code = execFileSync('ssh', [...SSH, HOST, remote], opts).trim();
    if (code !== '200') throw new Error(`site check returned ${code}`);
    return true;
  } finally { try { fs.unlinkSync(tgz); } catch (e) { /* already gone */ } }
}

module.exports = { deploySite };
if (require.main === module) {
  try { deploySite(); console.log('cryptslop.com updated'); } catch (e) { console.error(`site deploy failed: ${String(e.stderr || e.message).trim().split('\n').slice(-1)[0]}`); process.exit(1); }
}
