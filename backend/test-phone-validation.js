const http = require('http');

// Test both phone formats
const testCases = [
  { phone: '+1234567890', description: 'International format' },
  { phone: '1234567890', description: 'US format' },
  { phone: '123-456-7890', description: 'US format' },
  { phone: 'invalid', description: 'Invalid format' }
];

testCases.forEach((testCase, index) => {
  const testData = {
    firstName: 'Test',
    lastName: 'User',
    email: `test${Date.now()}_${Math.random()}@example.com`,
    phone: testCase.phone,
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
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      try {
        const response = JSON.parse(data);
        console.log(`=== TEST ${index + 1}: ${testCase.description} ===`);
        console.log(`Phone: "${testCase.phone}"`);
        console.log(`Status: ${res.statusCode}`);
        
        if (response.success) {
          console.log('✅ SUCCESS');
        } else {
          console.log('❌ FAILED:', response.message);
        }
        console.log('---');
      } catch (e) {
        console.log('❌ JSON ERROR:', e.message);
      }
    });
  });

  req.on('error', (e) => {
    console.error(`❌ REQUEST ERROR (${testCase.description}):`, e.message);
  });

  req.write(postData);
  req.end();
});

console.log('Testing phone number validation...');
