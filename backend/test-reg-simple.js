const fetch = require('node-fetch');

async function test() {
  const testData = {
    firstName: 'TestUser',
    lastName: 'Demo',
    email: 'newtest_' + Date.now() + '@example.com',
    phone: '+12345678901',
    dateOfBirth: '1990-01-01',
    ssnLast4: '1234',
    address: {
      line1: '123 Test St',
      city: 'Anytown',
      state: 'CA',
      zipCode: '12345',
      country: 'USA'
    },
    password: 'TestPass123!'
  };

  console.log('Registering:', testData.email);
  const r = await fetch('http://localhost:5000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(testData)
  });
  const data = await r.json();
  console.log('Status:', r.status);
  console.log('Response:', JSON.stringify(data, null, 2));

  if (data.success) {
    // Test login
    console.log('\nTesting login...');
    const lr = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testData.email, password: testData.password })
    });
    const loginData = await lr.json();
    console.log('Login status:', lr.status);
    console.log('Login response:', JSON.stringify(loginData, null, 2));
  }
}

test().catch(console.error);
