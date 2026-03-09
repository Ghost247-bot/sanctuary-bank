const http = require('http');

// Test 1: Login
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
        console.log('Login Status:', res.statusCode);
        if (res.statusCode === 200) {
          const response = JSON.parse(data);
          console.log('✅ Login successful, token received');
          resolve(response.data.token);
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

// Test 2: Public endpoint
const testPublic = () => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/rates/interest',
      method: 'GET'
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('Public endpoint Status:', res.statusCode);
        if (res.statusCode === 200) {
          console.log('✅ Public endpoint working');
          resolve();
        } else {
          console.log('❌ Public endpoint failed');
          reject(new Error('Public endpoint failed'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
};

// Test 3: Frontend accessibility
const testFrontend = () => {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path: '/',
      method: 'GET'
    }, (res) => {
      console.log('Frontend Status:', res.statusCode);
      if (res.statusCode === 200) {
        console.log('✅ Frontend accessible');
        resolve();
      } else {
        console.log('❌ Frontend not accessible');
        reject(new Error('Frontend not accessible'));
      }
    });

    req.on('error', reject);
    req.end();
  });
};

// Run tests
const runTests = async () => {
  console.log('🔍 SYSTEM STATUS CHECK\n');
  
  try {
    await testFrontend();
    await testPublic();
    await testLogin();
    
    console.log('\n🎉 CORE SYSTEMS OPERATIONAL');
    console.log('✅ Frontend server running (port 3000)');
    console.log('✅ Backend server running (port 3001)');
    console.log('✅ Authentication endpoints working');
    console.log('✅ Public API endpoints working');
    
  } catch (error) {
    console.error('\n❌ SYSTEM CHECK FAILED:', error.message);
  }
};

runTests();
