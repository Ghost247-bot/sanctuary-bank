const http = require('http');

// Test 1: Login with existing user
const testLogin = () => {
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
        console.log('✅ Login Status:', res.statusCode);
        if (res.statusCode === 200) {
          const response = JSON.parse(data);
          console.log('✅ Token issued:', !!response.data.token);
          console.log('✅ User data returned:', !!response.data.user);
          console.log('✅ User ID:', response.data.user.id);
          resolve(response.data.token);
        } else {
          console.log('❌ Login failed:', data);
          reject(new Error('Login failed'));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
};

// Test 2: Access protected route with token
const testProtectedRoute = (token) => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/notifications',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('✅ Protected Route Status:', res.statusCode);
        if (res.statusCode === 200) {
          console.log('✅ Protected route accessible');
          resolve();
        } else {
          console.log('❌ Protected route blocked:', data);
          reject(new Error('Protected route failed'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
};

// Test 3: Access protected route without token
const testUnauthorizedAccess = () => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/notifications',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('✅ Unauthorized Status:', res.statusCode);
        if (res.statusCode === 401) {
          console.log('✅ Unauthorized access properly blocked');
          resolve();
        } else {
          console.log('❌ Unauthorized access not blocked:', data);
          reject(new Error('Unauthorized access not blocked'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
};

// Test 4: Test public endpoint
const testPublicEndpoint = () => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/rates/interest',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('✅ Public Endpoint Status:', res.statusCode);
        if (res.statusCode === 200) {
          console.log('✅ Public endpoint accessible');
          resolve();
        } else {
          console.log('❌ Public endpoint failed:', data);
          reject(new Error('Public endpoint failed'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
};

// Run all tests
const runTests = async () => {
  console.log('🔍 STARTING FULL AUTHENTICATION SYSTEM TEST\n');
  
  try {
    // Test 1: Login
    console.log('1️⃣ Testing Login Flow...');
    const token = await testLogin();
    
    // Test 2: Protected route with token
    console.log('\n2️⃣ Testing Protected Route with Valid Token...');
    await testProtectedRoute(token);
    
    // Test 3: Protected route without token
    console.log('\n3️⃣ Testing Protected Route without Token...');
    await testUnauthorizedAccess();
    
    // Test 4: Public endpoint
    console.log('\n4️⃣ Testing Public Endpoint...');
    await testPublicEndpoint();
    
    console.log('\n🎉 ALL TESTS PASSED - SYSTEM FULLY FUNCTIONAL');
    
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    process.exit(1);
  }
};

runTests();
