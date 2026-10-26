param([ValidateSet('Preparar','Servicios','Api','Frontend','Estado','Pruebas','Acceso','DetenerApi','ActualizarAcceso','VerificarAnaliticas')][string]$Paso = 'Estado')
$ErrorActionPreference = 'Stop'
$front = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$wsl = 'C:\Program Files\WSL\wsl.exe'
$python = '/opt/tp-procras-demo/venv/bin/python'
function LinuxPath([string]$Path) {
    $full = [IO.Path]::GetFullPath($Path)
    if ($full -notmatch '^([A-Za-z]):\\(.*)$') { throw 'Se necesita una ruta local de Windows' }
    '/mnt/' + $Matches[1].ToLowerInvariant() + '/' + $Matches[2].Replace('\','/')
}
function Ubuntu([string[]]$Command, [switch]$Root) {
    $arguments = @('-d','Ubuntu','--cd',(LinuxPath $front))
    if ($Root) { $arguments += @('-u','root') }
    $arguments += @('--exec') + $Command
    & $wsl @arguments
    if ($LASTEXITCODE -ne 0) { throw ('Falló el paso de Ubuntu (código '+$LASTEXITCODE+')') }
}
switch ($Paso) {
    'Servicios' {
        Ubuntu -Root -Command @('/usr/sbin/service','postgresql','start')
        Ubuntu -Root -Command @('/usr/sbin/service','redis-server','start')
    }
    'Preparar' {
        Ubuntu -Root -Command @('/usr/sbin/service','postgresql','start')
        Ubuntu -Root -Command @('/usr/sbin/service','redis-server','start')
        Ubuntu -Root -Command @($python,(LinuxPath (Join-Path $PSScriptRoot 'demo/prepare.py')))
    }
    'Api' {
        Ubuntu -Root -Command @('/usr/sbin/service','postgresql','start')
        Ubuntu -Root -Command @('/usr/sbin/service','redis-server','start')
        Ubuntu -Command @($python,(LinuxPath (Join-Path $PSScriptRoot 'demo/api.py')))
    }
    'Frontend' {
        Push-Location $front
        try { $env:VITE_API_BASE_URL='http://127.0.0.1:8000'; & npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort }
        finally { Pop-Location }
    }
    'Estado' {
        foreach ($url in @('http://127.0.0.1:8000/health','http://127.0.0.1:5173')) {
            try { $response=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 5; Write-Output ($url+' -> '+$response.StatusCode) }
            catch { Write-Output ($url+' -> no disponible') }
        }
        Ubuntu -Command @('pg_isready','-h','127.0.0.1','-p','5432')
        Ubuntu -Command @('redis-cli','-h','127.0.0.1','-p','6379','PING')
    }
    'VerificarAnaliticas' {
        Ubuntu -Root -Command @('/usr/sbin/service','postgresql','start')
        Ubuntu -Root -Command @('/usr/sbin/service','redis-server','start')
        Ubuntu -Root -Command @($python,'-B',(LinuxPath (Join-Path $PSScriptRoot 'demo/analytics_gates.py')))
    }
    'Pruebas' {
        Push-Location $front
        try { & node scripts/demo/real-tests.mjs; if ($LASTEXITCODE -ne 0) { throw 'Hay pruebas reales pendientes o fallidas: revisar el informe' } }
        finally { Pop-Location }
    }
    'DetenerApi' { Ubuntu -Command @($python,'-B',(LinuxPath (Join-Path $PSScriptRoot 'demo/stop_api.py'))) }
    'ActualizarAcceso' {
        $configPath=Join-Path $front '.tools/demo-local/config.json'
        $config=Get-Content -Raw -LiteralPath $configPath | ConvertFrom-Json
        if($config.instance -ne 'tp-procras-local-demo-v1' -or $config.env.POSTGRES_DB -ne 'panel_demo_20261025') { throw 'No es el entorno de muestra' }
        $secure=Read-Host 'Contraseña ACTUAL de superadmin_demo (no se cambia, solo se guarda el acceso local)' -AsSecureString
        $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        try {
            $password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
            $body=@{username=$config.superadmin.username;password=$password;timezone='America/Argentina/Buenos_Aires'} | ConvertTo-Json -Compress
            $login=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/admin/auth/login' -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
            $profile=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/admin/admins/me' -Headers @{Authorization=('Bearer '+$login.access_token)}
            if($profile.rol -ne 'SUPERADMIN' -or $profile.username -ne $config.superadmin.username) { throw 'La identidad no coincide' }
            $config.superadmin.password=$password
            $config | Add-Member -Force -NotePropertyName access_needs_update -NotePropertyValue $false
            [IO.File]::WriteAllText($configPath,($config | ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
            $access="SOLO PARA MUESTRA LOCAL. NO VERSIONAR.`nPanel: http://127.0.0.1:5173`nUsuario: $($config.superadmin.username)`nContraseña: $password`n"
            [IO.File]::WriteAllText((Join-Path $front '.tools/demo-local/ACCESO_LOCAL.txt'),$access,[Text.UTF8Encoding]::new($false))
            Write-Output 'Acceso local actualizado después de verificar el login. No se cambió la contraseña en la base.'
        }
        finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer); Remove-Variable password,body,access,login,profile -ErrorAction SilentlyContinue }
    }
    'Acceso' { Write-Output (Join-Path $front '.tools/demo-local/ACCESO_LOCAL.txt') }
}
