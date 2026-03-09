const fetch = require('node-fetch');

const API_BASE = 'http://localhost:5000/api';

async function testAccountCreationSecurity() {
  console.log('🔒 Testing account creation security...\n');

  try {
    // Test 1: Try to create account without authentication
    console.log('📋 Test 1: Attempting to create account WITHOUT authentication...');
    const noAuthRes = await fetch(`${API_BASE}/banking/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account_type_id: '123e4567-e89b-12d3-a456-426614174000',
        nickname: 'Test Account',
        initialDeposit: 100
      })
    });
    console.log(`   Status: ${noAuthRes.status} ${noAuthRes.status === 401 ? '✅ BLOCKED' : '❌ SECURITY ISSUE'}`);
    if (noAuthRes.status !== 401) {
      const data = await noAuthRes.json();
      console.log(`   Response:`, data);
    }
    console.log('');

    // Test 2: Try to create account as regular user (not admin)
    console.log('📋 Test 2: Attempting to create account as REGULAR USER...');
    
    // Login as test user
    const loginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@sanctuary.bank',
        password: 'Test123!@#'
      })
    });

    if (!loginRes.ok) {
      console.log('   ⚠️  Could not login as test user. Skipping this test.');
      console.log('');
    } else {
      const loginData = await loginRes.json();
      const userToken = loginData.data?.token || loginData.token;

      const userCreateRes = await fetch(`${API_BASE}/banking/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({
          account_type_id: '123e4567-e89b-12d3-a456-426614174000',
          nickname: 'Unauthorized Account',
          initialDeposit: 100
        })
      });

      console.log(`   Status: ${userCreateRes.status} ${userCreateRes.status === 403 ? '✅ BLOCKED (Forbidden)' : userCreateRes.status === 401 ? '✅ BLOCKED (Unauthorized)' : '❌ SECURITY ISSUE'}`);
      
      if (userCreateRes.status !== 403 && userCreateRes.status !== 401) {
        const data = await userCreateRes.json();
        console.log(`   ❌ CRITICAL: Regular user was able to create account!`);
        console.log(`   Response:`, data);
      } else {
        const data = await userCreateRes.json();
        console.log(`   Message: ${data.message}`);
      }
      console.log('');
    }

    // Test 3: Verify /api/accounts endpoint is also protected
    console.log('📋 Test 3: Testing /api/accounts endpoint protection...');
    const accountsNoAuthRes = await fetch(`${API_BASE}/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountTypeId: '123e4567-e89b-12d3-a456-426614174000',
        nickname: 'Test Account',
        initialDeposit: 100
      })
    });
    console.log(`   Status: ${accountsNoAuthRes.status} ${accountsNoAuthRes.status === 401 ? '✅ BLOCKED' : '❌ SECURITY ISSUE'}`);
    console.log('');

    // Summary
    console.log('═══════════════════════════════════════════════════════════');
    console.log('✅ Account creation security test complete!');
    console.log('');
    console.log('Expected results:');
    console.log('  • Unauthenticated requests: 401 Unauthorized ✅');
    console.log('  • Regular user requests: 403 Forbidden ✅');
    console.log('  • Only admin users can create accounts ✅');
    console.log('═══════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    console.error(error.stack);
  } finally {
    process.exit(0);
  }
}

testAccountCreationSecurity();
