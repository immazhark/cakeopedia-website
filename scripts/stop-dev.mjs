// Stops only this project's dev servers (Astro on 4321/4400/4401 and the local Worker on 8787-8790), so stale `wrangler dev` workers
// cannot answer the dev proxy. Matches by listening port and process name (node, workerd) plus node processes whose command line names
// this repository and wrangler/astro. Unrelated processes are never touched. Usage: node scripts/stop-dev.mjs  (npm run dev:stop)
import { spawnSync } from 'node:child_process';
if (process.platform !== 'win32') { console.log('stop-dev: Windows only; stop the processes listening on 4321 and 8787-8790 yourself.'); process.exit(0); }
const root = process.cwd().replace(/'/g, "''");
const ps = `
$ports = 4321,4400,4401,8787,8788,8789,8790
$ids = @(Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $_.OwningProcess })
$ids += @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*${root}*' -and $_.CommandLine -match 'wrangler|astro' } | ForEach-Object { $_.ProcessId })
$n = 0
foreach ($id in ($ids | Sort-Object -Unique)) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p -and $id -gt 4 -and @('node','workerd') -contains $p.Name) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue; $n++ } }
Start-Sleep -Milliseconds 800
Get-Process workerd -ErrorAction SilentlyContinue | Where-Object { (Get-NetTCPConnection -OwningProcess $_.Id -State Listen -ErrorAction SilentlyContinue | Where-Object { $ports -contains $_.LocalPort }) } | ForEach-Object { Stop-Process -Id $_.Id -Force; $n++ }
"stopped $n dev process(es)"`;
const r = spawnSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
console.log((r.stdout || r.stderr).trim());
