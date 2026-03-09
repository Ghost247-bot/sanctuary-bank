const http = require('http');

// Test login and verify token consistency
const testTokenConsistency = () => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email: 'test@example.com', password: 'test' });

    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('Login Status:', res.statusCode);
        if (res.statusCode === 200) {
          const response = JSON.parse(data);
          
          // Verify response structure
          console.log('✅ Response success:', response.success);
          console.log('✅ User data present:', !!response.data.user);
          console.log('✅ Token present:', !!response.data.token);
          console.log('✅ Tokens object present:', !!response.data.tokens);
          
          if (response.data.tokens) {
            console.log('✅ Access token present:', !!response.data.tokens.accessToken);
            console.log('✅ Refresh token present:', !!response.data.tokens.refreshToken);
          }
          
          // Test compatibility with frontend logic
          const token1 = response.data?.token;
          const token2 = response.data?.tokens?.accessToken;
          const finalToken = token1 || token2;
          
          console.log('✅ Frontend compatibility token:', !!finalToken);
          
          resolve({ success: true, token: finalToken, response });
        } else {
          console.log('❌ Login failed');
          reject(new Error('Login failed'));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
};

// Test protected route with token
const testProtectedAccess = (token) => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/rates/accounts',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('Protected Access Status:', res.statusCode);
        if (res.statusCode === 200) {
          console.log('✅ Token works for protected access');
          resolve();
        } else {
          console.log('❌ Protected access failed');
          reject(new Error('Protected access failed'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
};

// Run consistency tests
const runConsistencyTests = async () => {
  console.log('🔍 TOKEN CONSISTENCY TESTS\n');
  
  try {
    // Test 1: Login and verify token structure
    console.log('1️⃣ Testing Token Structure Consistency...');
    const authData = await testTokenConsistency();
    
    // Test 2: Use token for protected access
    console.log('\n2️⃣ Testing Token Usage...');
    await testProtectedAccess(authData.token);
    
    console.log('\n🎉 TOKEN CONSISTENCY VERIFIED');
    console.log('✅ Backend returns compatible token structure');
    console.log('✅ Frontend can extract token correctly');
    console.log('✅ Token works for protected access');
    
  } catch (error) {
    console.error('\n❌ CONSISTENCY TEST FAILED:', error.message);
  }
};

runConsistencyTests();
