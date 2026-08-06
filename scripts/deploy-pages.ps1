# deploy-pages.ps1
# Cloudflare Pages Direct Upload 一键部署 + 自动验收
# 用法:  powershell -ExecutionPolicy Bypass -File scripts/deploy-pages.ps1
# 前置:  已执行 npx wrangler login (OAuth 凭据在 %APPDATA%\xdg.config\.wrangler)
# 说明:  项目为 Direct Upload 模式 (jxr2hdrjpg-web-app-direct), 每次更新代码后
#         运行本脚本即可完成 构建 -> 上传 -> 线上验收。
#         若未来切换为 Git integration 项目, 本脚本不再需要。

$ErrorActionPreference = 'Stop'
$ProjectName = 'jxr2hdrjpg-web-app-direct'
$Origin = "https://$ProjectName.pages.dev"
$Root = Split-Path -Parent $PSScriptRoot

Set-Location $Root

Write-Host "== [1/5] npm run build ==" -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw "build failed" }

$required = @('.\dist\index.html', '.\dist\converter.js', '.\dist\converter.wasm', '.\dist\_headers')
$required | ForEach-Object {
    if (-not (Test-Path $_)) { throw "Missing build output: $_" }
}

Write-Host "== [2/5] wrangler pages deploy ==" -ForegroundColor Cyan
npx wrangler pages deploy dist --project-name $ProjectName --branch main
if ($LASTEXITCODE -ne 0) { throw "deploy failed" }

# 首次部署后边缘可能短暂返回 522, 等待传播
Write-Host "== [3/5] waiting 60s for edge propagation ==" -ForegroundColor Cyan
Start-Sleep -Seconds 60

Write-Host "== [4/5] HTTP acceptance ==" -ForegroundColor Cyan
foreach ($path in @('/', '/converter.js', '/converter.wasm')) {
    $out = curl.exe -sS -L -o NUL -w "%{http_code} %{content_type} ttfb=%{time_starttransfer}s" --max-time 40 "$Origin$path" 2>&1
    Write-Host "  $path -> $out"
    if ($out -notmatch '^200 ') { throw "HTTP check failed for $path" }
}

Write-Host "== [5/5] WASM hash & magic check ==" -ForegroundColor Cyan
$tempWasm = Join-Path $env:TEMP 'cloudflare-converter-check.wasm'
curl.exe -sS -L "$Origin/converter.wasm" -o $tempWasm
$localHash  = (Get-FileHash .\dist\converter.wasm -Algorithm SHA256).Hash
$remoteHash = (Get-FileHash $tempWasm -Algorithm SHA256).Hash
$bytes = [System.IO.File]::ReadAllBytes($tempWasm)
$magic = ($bytes[0..3] | ForEach-Object { $_.ToString('X2') }) -join ' '
Write-Host "  local  SHA256: $localHash"
Write-Host "  remote SHA256: $remoteHash"
Write-Host "  remote magic : $magic"
if ($localHash -ne $remoteHash) { throw "WASM hash mismatch!" }
if ($magic -ne '00 61 73 6D') { throw "WASM magic mismatch!" }

Write-Host "`nDeploy OK: $Origin" -ForegroundColor Green
