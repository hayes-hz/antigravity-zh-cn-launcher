[CmdletBinding()]
param(
    [string]$NodePath = '',
    [string]$InstallDir = ''
)

$ErrorActionPreference = 'Stop'

$exe = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$languageServer = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\resources\bin\language_server.exe'
if (-not (Test-Path -LiteralPath $exe)) {
    throw "未找到 Antigravity.exe：$exe"
}
if (-not (Test-Path -LiteralPath $languageServer)) {
    throw "未找到 language_server.exe：$languageServer"
}

if (-not $NodePath) {
    $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($nodeCmd) {
        $NodePath = $nodeCmd.Source
    } elseif (Test-Path -LiteralPath 'D:\System\Node.js\node.exe') {
        $NodePath = 'D:\System\Node.js\node.exe'
    } else {
        throw '未找到 Node.js 18+，请通过 -NodePath 指定 node.exe 路径。'
    }
}
if (-not (Test-Path -LiteralPath $NodePath)) {
    throw "指定的 Node.js 不存在：$NodePath"
}

if (-not $InstallDir) {
    $InstallDir = Join-Path $env:APPDATA 'Antigravity\zh-cn-launcher'
}
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null

$src = Join-Path $PSScriptRoot 'src\antigravity-locale.js'
$dst = Join-Path $InstallDir 'antigravity-locale.js'
if (-not (Test-Path -LiteralPath $src)) {
    throw "未找到启动器脚本：$src"
}
Copy-Item -LiteralPath $src -Destination $dst -Force

$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$shortcuts = @(
    @{
        Name = 'Antigravity 中文.lnk'
        Args = '"' + $dst + '" zh-CN'
        Desc = 'Antigravity 中文界面（内置 i18n + 本机 CDP 注入）'
    },
    @{
        Name = 'Antigravity 恢复英文.lnk'
        Args = '"' + $dst + '" restore'
        Desc = '恢复 Antigravity 默认英文界面'
    }
)

foreach ($item in $shortcuts) {
    $lnkPath = Join-Path $desktop $item.Name
    $shortcut = $shell.CreateShortcut($lnkPath)
    $shortcut.TargetPath = $NodePath
    $shortcut.Arguments = $item.Args
    $shortcut.WorkingDirectory = $InstallDir
    $shortcut.IconLocation = "$exe,0"
    $shortcut.Description = $item.Desc
    $shortcut.WindowStyle = 7
    $shortcut.Save()
    Write-Host "已创建快捷方式：$lnkPath"
}

Write-Host ''
Write-Host "启动器已安装到：$InstallDir"
Write-Host '请先完全退出 Antigravity，再双击桌面「Antigravity 中文」。'
Write-Host '恢复默认英文：双击桌面「Antigravity 恢复英文」。'
