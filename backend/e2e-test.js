const https = require('https');
const http = require('http');

function post(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };
    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', chunk => responseData += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, body: JSON.parse(responseData) });
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

const testEmail = 'e2etest_' + Date.now() + '@example.com';

async function run() {
  // Test 1: Register
  console.log('\n=== TEST 1: REGISTER ===');
  const regBody = {
    firstName: 'E2E',
    lastName: 'Test',
    email: testEmail,
    phone: '+15551234567',
    dateOfBirth: '1990-01-15',
    ssnLast4: '1234',
    address: {
      line1: '123 Main St',
      line2: '',
      city: 'New York',
      state: 'NY',
      zipCode: '10001',
      country: 'USA'
    },
    password: 'TestPass123!'
  };
  
  try {
    const reg = await post('http://localhost:5000/api/auth/register', regBody);
    console.log('Status:', reg.status);
    console.log('Success:', reg.body.success);
    console.log('Message:', reg.body.message);
    if (reg.body.data) {
      console.log('Token:', reg.body.data.token ? 'PRESENT' : 'MISSING');
      console.log('User:', JSON.stringify(reg.body.data.user));
    } else if (reg.body.errors) {
      console.log('Validation errors:', JSON.stringify(reg.body.errors));
    }
  } catch (e) {
    console.log('ERROR:', e.message);
  }

  // Test 2: Login with new user
  console.log('\n=== TEST 2: LOGIN ===');
  try {
    const login = await post('http://localhost:5000/api/auth/login', {
      email: testEmail,
      password: 'TestPass123!'
    });
    console.log('Status:', login.status);
    console.log('Success:', login.body.success);
    console.log('Message:', login.body.message);
    if (login.body.data) {
      console.log('Token:', login.body.data.tokens && login.body.data.tokens.accessToken ? 'PRESENT' : 'MISSING');
      console.log('User:', JSON.stringify(login.body.data.user));
    }
  } catch (e) {
    console.log('ERROR:', e.message);
  }

  // Test 3: Login with wrong password
  console.log('\n=== TEST 3: BAD LOGIN ===');
  try {
    const bad = await post('http://localhost:5000/api/auth/login', {
      email: testEmail,
      password: 'WrongPassword!'
    });
    console.log('Status:', bad.status);
    console.log('Success:', bad.body.success);
    console.log('Message:', bad.body.message);
  } catch (e) {
    console.log('ERROR:', e.message);
  }
}

run();
