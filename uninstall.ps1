[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$running = Get-Process -Name Antigravity -ErrorAction SilentlyContinue
if ($running) {
    throw '检测到 Antigravity 正在运行，请先完全退出后再执行卸载。'
}

$support = Join-Path $env:APPDATA 'Antigravity\zh-cn-launcher'
$backup = Join-Path $support 'backup\app_storage.before-zh-CN.json'
$config = Join-Path $env:APPDATA 'Antigravity\app_storage.json'
$flagKey = 'jetski.developer.customFlagOverrides'

if ((Test-Path -LiteralPath $config) -and (Test-Path -LiteralPath $backup)) {
    $current = Get-Content -LiteralPath $config -Raw -Encoding UTF8 | ConvertFrom-Json
    $original = Get-Content -LiteralPath $backup -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($original.PSObject.Properties.Name -contains $flagKey) {
        $current | Add-Member -NotePropertyName $flagKey -NotePropertyValue $original.$flagKey -Force
    } else {
        $current.PSObject.Properties.Remove($flagKey)
    }
    $json = $current | ConvertTo-Json -Depth 100
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($config, $json, $utf8NoBom)
    Write-Host '已恢复原始 app_storage.json 中文标志。'
} else {
    Write-Host '未找到备份或配置，跳过配置恢复。'
}

$desktop = [Environment]::GetFolderPath('Desktop')
foreach ($name in @('Antigravity 中文.lnk', 'Antigravity 恢复英文.lnk')) {
    $lnk = Join-Path $desktop $name
    if (Test-Path -LiteralPath $lnk) {
        Remove-Item -LiteralPath $lnk -Force
        Write-Host "已删除快捷方式：$lnk"
    }
}

if (Test-Path -LiteralPath $support) {
    Remove-Item -LiteralPath $support -Recurse -Force
    Write-Host "已删除启动器目录：$support"
}

Write-Host '卸载完成，Antigravity 默认英文入口未受影响。'
