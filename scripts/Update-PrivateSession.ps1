# NIKKE owner-only session recovery. No credentials are saved to disk.
# Default: offline self-test. -Apply: explicit, confirmed Cloudflare update.
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$worker = 'nikke-private-api'
$names = @(
    'BLABLALINK_GAME_TOKEN',
    'BLABLALINK_GAME_OPENID',
    'BLABLALINK_GAME_UID',
    'BLABLALINK_GAME_ADULT_STATUS',
    'BLABLALINK_GAME_CHANNELID',
    'BLABLALINK_GAME_GAMEID'
)
function New-SessionPayload($Values) {
    if ($Values.Count -ne $names.Count) { throw 'Unexpected number of fields.' }
    $secrets = [ordered]@{}
    foreach ($name in $names) {
        if (-not $Values.Contains($name)) { throw 'Required field missing.' }
        $v = [string]$Values[$name]
        if ([string]::IsNullOrWhiteSpace($v) -or $v.Length -gt 8192 -or $v -match '[\x00-\x20\x7f;,]') {
            throw 'Invalid or empty session value.'
        }
        if ($name -in @('BLABLALINK_GAME_UID','BLABLALINK_GAME_ADULT_STATUS','BLABLALINK_GAME_CHANNELID','BLABLALINK_GAME_GAMEID') -and $v -notmatch '^\d+$') {
            throw 'Expected a numeric session field.'
        }
        $secrets[$name] = @{ name=$name; type='secret_text'; text=$v }
    }
    return (@{secrets=$secrets} | ConvertTo-Json -Depth 5 -Compress)
}
function Read-ClipboardValue([string]$Label) {
    Set-Clipboard -Value 'cleared'
    [void](Read-Host ("Copy " + $Label + " from your own account, then press Enter"))
    try {
        $v = ([string](Get-Clipboard -Raw)).Trim()
        if ([string]::IsNullOrWhiteSpace($v) -or $v -eq 'cleared') { throw 'No value copied.' }
        return $v
    } finally {
        Set-Clipboard -Value 'cleared'
    }
}
if (-not $Apply) {
    $fake = [ordered]@{}
    foreach ($name in $names) { $fake[$name] = '123' }
    $check = (New-SessionPayload $fake | ConvertFrom-Json).secrets
    $actual = @($check.PSObject.Properties.Name)
    if ($actual.Count -ne 6 -or @($actual | Where-Object { $_ -notin $names }).Count -ne 0) { throw 'Self-test failed.' }
    foreach ($name in $names) {
        if ($check.$name.type -ne 'secret_text' -or $check.$name.name -ne $name -or $check.$name.text -ne '123') { throw 'Self-test failed.' }
    }
    $fake['PRIVATE_API_KEY'] = 'should-not-be-included'
    $rejected = $false
    try { [void](New-SessionPayload $fake) } catch { $rejected = $true }
    if (-not $rejected) { throw 'Unexpected field was accepted.' }
    $fake.Remove('PRIVATE_API_KEY')
    $fake['BLABLALINK_GAME_TOKEN'] = ''
    $rejected = $false
    try { [void](New-SessionPayload $fake) } catch { $rejected = $true }
    if (-not $rejected) { throw 'Empty field was accepted.' }
    Write-Output 'PASS: offline self-test; six secrets only; no network request.'
    return
}
Write-Host 'Run only when the existing session needs recovery. Target: nikke-private-api.'
Write-Host 'Disable clipboard history/sync before copying secrets. Do not run with transcription or on a shared PC.'
$account = (Read-Host 'Cloudflare account ID (32 hexadecimal characters)').Trim()
if ($account -notmatch '^[a-fA-F0-9]{32}$') { throw 'Invalid account ID.' }
$values = [ordered]@{}
$apiToken = $null
$body = $null
$headers = $null
try {
    $apiToken = Read-ClipboardValue 'a scoped Cloudflare API token (Workers Scripts Write)'
    if ($apiToken -notmatch '^[A-Za-z0-9_-]{20,200}$') { throw 'Unexpected API token format.' }
    foreach ($name in $names) { $values[$name] = Read-ClipboardValue $name }
    $body = New-SessionPayload $values
    Write-Host 'Only the six BLABLALINK_GAME_* secrets will be replaced. Other secrets will not be included.'
    if ((Read-Host 'Type nikke-private-api to confirm') -cne $worker) {
        Write-Output 'Cancelled; nothing changed.'
        return
    }
    $headers = @{Authorization = ('Bearer ' + $apiToken)}
    $uri = "https://api.cloudflare.com/client/v4/accounts/$account/workers/scripts/$worker/secrets-bulk"
    try {
        $response = Invoke-RestMethod -Uri $uri -Method Patch -Headers $headers -ContentType 'application/json' -Body $body -MaximumRedirection 0 -TimeoutSec 60 -ErrorAction Stop
    } catch {
        throw 'Cloudflare request failed. Check dashboard; do not share raw response or secrets. Do not retry blindly.'
    }
    if ($response.success -ne $true) { throw 'Cloudflare did not confirm success. Check dashboard.' }
    Write-Output 'Cloudflare accepted the update. Confirm active deployment and run /health and /session-check.'
} finally {
    $values.Clear()
    Remove-Variable apiToken,body,headers,response -ErrorAction SilentlyContinue
    Set-Clipboard -Value 'cleared'
}
