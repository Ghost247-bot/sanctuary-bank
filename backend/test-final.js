const http = require('http');

// Test the exact data structure that frontend sends
const testData = {
  firstName: 'Test',
  lastName: 'User',
  email: `test${Date.now()}@example.com`,
  phone: '+1234567890',
  dateOfBirth: '1990-01-01',
  ssnLast4: '1234',
  address: {
    line1: '123 Test St',
    line2: 'Apt 4B',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    country: 'USA'
  },
  password: 'TestPass123!'
};

const postData = JSON.stringify(testData);

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/auth/register',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  console.log('=== REGISTRATION TEST ===');
  console.log('Status:', res.statusCode);
  
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('Response:', data);
    
    try {
      const response = JSON.parse(data);
      if (response.success) {
        console.log('✅ REGISTRATION SUCCESSFUL!');
        console.log('User ID:', response.data.user.id);
        console.log('Token:', response.data.token.substring(0, 20) + '...');
      } else {
        console.log('❌ REGISTRATION FAILED:', response.message);
      }
    } catch (e) {
      console.log('❌ JSON PARSE ERROR:', e.message);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ REQUEST ERROR:', e.message);
});

req.write(postData);
req.end();

console.log('=== TESTING REGISTRATION ===');
console.log('Sending:', JSON.stringify(testData, null, 2));
