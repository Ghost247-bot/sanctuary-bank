const fetch = require('node-fetch');

async function testRegistration() {
  try {
    console.log('Testing registration endpoint...');
    
    const testData = {
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      phone: '+1234567890',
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

    console.log('Sending data:', JSON.stringify(testData, null, 2));

    const response = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(testData)
    });

    console.log('Response status:', response.status);
    console.log('Response headers:', response.headers.raw());

    const text = await response.text();
    console.log('Response body:', text);

  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testRegistration();
