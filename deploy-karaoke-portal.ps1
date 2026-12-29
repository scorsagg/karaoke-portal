Set-Location $PSScriptRoot

# 1. Clean up old build artifacts
Write-Host "Cleaning up old build files..." -ForegroundColor Cyan
if (Test-Path ".next") { Remove-Item -LiteralPath ".next" -Recurse -Force }
if (Test-Path "out") { Remove-Item -LiteralPath "out" -Recurse -Force }

# 2. Install dependencies (optional but safe)
#Write-Host "Checking dependencies..." -ForegroundColor Cyan
#npm install

# 3. Create a fresh production build
Write-Host "Building the application..." -ForegroundColor Cyan
$env:NEXT_PUBLIC_APP_MODE = "production"
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS = "false"
npm run build
if ($LASTEXITCODE -ne 0) {
  throw "Production build failed."
}

if (Test-Path "out\songs") {
  throw "The obsolete out\songs route is present after the build."
}

# 4. Deploy to Firebase
Write-Host "Deploying to Firebase Hosting..." -ForegroundColor Cyan
firebase deploy --only hosting
if ($LASTEXITCODE -ne 0) {
  throw "Firebase Hosting deployment failed."
}

Write-Host "Deployment Complete! Check https://karaoke-portal-79edb.web.app" -ForegroundColor Green