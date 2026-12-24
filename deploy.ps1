# Atualiza o ?v= em index.html e faz deploy + git push
$v = Get-Date -Format "yyyyMMddHHmm"

# UTF-8 sem BOM (Set-Content -Encoding utf8 do PowerShell 5.1 grava BOM)
$path = Join-Path $PSScriptRoot "index.html"
$html = [IO.File]::ReadAllText($path)
$html = $html -replace '\?v=[\w]+', "?v=$v"
[IO.File]::WriteAllText($path, $html, (New-Object Text.UTF8Encoding $false))

Write-Host "Versao: $v" -ForegroundColor Cyan

# só o app — o site legado (nl-daubcard) apenas redireciona
firebase deploy --only hosting:app

git add -u
git commit -m "deploy: v$v"
git push
