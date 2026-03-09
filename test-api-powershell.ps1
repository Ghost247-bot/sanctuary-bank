# PowerShell script to test the User Roles API
# This script demonstrates how to call the API using PowerShell syntax

Write-Host "🧪 Testing User Roles API with PowerShell" -ForegroundColor Green

# Test data for creating a new role
$roleData = @{
    name = "test_role"
    display_name = "Test Role"
    description = "A test role created via PowerShell"
    permissions = @("view_accounts", "view_transactions")
} | ConvertTo-Json

# Headers for the request
$headers = @{
    "Content-Type" = "application/json"
}

Write-Host "`n📋 Attempting to create a new role..." -ForegroundColor Yellow

try {
    # Make the API call
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/user-roles" -Method POST -Headers $headers -Body $roleData
    
    Write-Host "✅ Success! Role created successfully." -ForegroundColor Green
    Write-Host "Response:" -ForegroundColor Cyan
    $response | ConvertTo-Json -Depth 3 | Write-Host
    
} catch {
    Write-Host "❌ Error occurred:" -ForegroundColor Red
    Write-Host "Status Code: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    Write-Host "Error Message: $($_.Exception.Message)" -ForegroundColor Red
    
    # Try to get more error details if available
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $reader.BaseStream.Position = 0
        $errorBody = $reader.ReadToEnd()
        Write-Host "Error Details: $errorBody" -ForegroundColor Red
    }
}

Write-Host "`n🔍 Note: Make sure the Next.js development server is running on localhost:3000" -ForegroundColor Yellow
Write-Host "To start the server: cd nextjs-implementation && npm run dev" -ForegroundColor Cyan

# Alternative: Test with the backend test script
Write-Host "`n🔄 Alternatively, you can test with the backend test script:" -ForegroundColor Yellow
Write-Host "cd backend && node test-user-roles-api.js" -ForegroundColor Cyan
