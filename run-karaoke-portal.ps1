# Navigate to project folder
Set-Location "C:\Python\karaoke-portal"

# 1. Install dependencies (optional - uncomment if needed)
# npm install

# 2. Start the development server
Write-Host "Starting Karaoke Portal development server..." -ForegroundColor Cyan
npm run dev

Write-Host "Development server is running at http://localhost:3000" -ForegroundColor Green