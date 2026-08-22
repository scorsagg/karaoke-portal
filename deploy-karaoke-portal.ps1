# 1. Clean up old build artifacts
Write-Host "Cleaning up old build files..." -ForegroundColor Cyan
if (Test-Path ".next") { Remove-Item -Recurse -Force ".next" }
if (Test-Path "out") { Remove-Item -Recurse -Force "out" }

# 2. Install dependencies (optional but safe)
#Write-Host "Checking dependencies..." -ForegroundColor Cyan
#npm install

# 3. Create a fresh production build
Write-Host "Building the application..." -ForegroundColor Cyan
npm run build

# 4. Deploy to Firebase
Write-Host "Deploying to Firebase Hosting..." -ForegroundColor Cyan
firebase deploy --only hosting

Write-Host "Deployment Complete! Check https://karaoke-portal-79edb.web.app" -ForegroundColor Green