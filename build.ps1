# Build script for Commit Reminder VSCode Extension
# Run this script to build and package the extension

Write-Host "Building Commit Reminder Extension..." -ForegroundColor Cyan

# Check if npm is installed
if (!(Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "Error: npm is not installed. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Install dependencies
Write-Host "`nInstalling dependencies..." -ForegroundColor Yellow
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Failed to install dependencies" -ForegroundColor Red
    exit 1
}

# Compile TypeScript
Write-Host "`nCompiling TypeScript..." -ForegroundColor Yellow
npm run compile

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: TypeScript compilation failed" -ForegroundColor Red
    exit 1
}

# Check if vsce is installed
if (!(Get-Command vsce -ErrorAction SilentlyContinue)) {
    Write-Host "`nvsce not found. Installing globally..." -ForegroundColor Yellow
    npm install -g vsce
}

# Package the extension
Write-Host "`nPackaging extension..." -ForegroundColor Yellow
vsce package

if ($LASTEXITCODE -eq 0) {
    Write-Host "`nSuccess! Extension packaged as commit-reminder-1.0.0.vsix" -ForegroundColor Green
    Write-Host "To install in VSCode:" -ForegroundColor Cyan
    Write-Host "  1. Open VSCode" -ForegroundColor White
    Write-Host "  2. Go to Extensions (Ctrl+Shift+X)" -ForegroundColor White
    Write-Host "  3. Click ... → Install from VSIX" -ForegroundColor White
    Write-Host "  4. Select commit-reminder-1.0.0.vsix" -ForegroundColor White
} else {
    Write-Host "Error: Failed to package extension" -ForegroundColor Red
    exit 1
}
