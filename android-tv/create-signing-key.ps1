$ErrorActionPreference = "Stop"

$keyTool = Get-Command keytool.exe -ErrorAction SilentlyContinue
if (-not $keyTool) {
    $keyTool = Get-Command keytool -ErrorAction SilentlyContinue
}
if (-not $keyTool) {
    throw "keytool was not found. Install Android Studio or a Java 17 JDK and run this script again."
}

$keystorePath = Join-Path $PSScriptRoot "dailyhub-release.jks"
if (Test-Path $keystorePath) {
    throw "The signing key already exists at $keystorePath. Keep it safe; do not overwrite it."
}

Write-Host "Creating the permanent DailyHub signing key. Keep the passwords safe."
Write-Host "Use the same password for the keystore and key if you want simpler setup."
& $keyTool.Source -genkeypair -v -keystore $keystorePath -alias dailyhub -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=DailyHub by PhilGood"
if ($LASTEXITCODE -ne 0) {
    Remove-Item $keystorePath -Force -ErrorAction SilentlyContinue
    throw "Key generation failed."
}

$base64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystorePath))
Set-Clipboard -Value $base64

Write-Host ""
Write-Host "Signing key created and Base64 copied to clipboard."
Write-Host "GitHub Actions secrets to configure in repository settings:"
Write-Host "  ANDROID_KEYSTORE_BASE64  = clipboard contents"
Write-Host "  ANDROID_KEYSTORE_PASSWORD = keystore password you entered"
Write-Host "  ANDROID_KEY_ALIAS         = dailyhub"
Write-Host "  ANDROID_KEY_PASSWORD      = key password you entered (same as keystore if you used the same one)"
Write-Host ""
Write-Host "IMPORTANT: Keep $keystorePath and both passwords in a safe backup. Never commit the .jks file."
