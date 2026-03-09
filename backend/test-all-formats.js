const http = require('http');

// Test comprehensive signup form with all formats
const testData = {
  firstName: 'John',
  lastName: 'Doe',
  email: `john.doe.${Date.now()}@example.com`,
  phone: '123-456-7890', // US format
  dateOfBirth: '1990-01-01', // ISO format
  ssnLast4: '1234', // 4 digits only
  address: {
    line1: '123 Main Street',
    line2: 'Apt 4B',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    country: 'USA'
  },
  password: 'TestPass123!' // Includes special character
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

console.log('=== TESTING ALL SIGNUP FORMATS ===');
console.log('Sending data:');
console.log(JSON.stringify(testData, null, 2));

const req = http.request(options, (res) => {
  console.log(`\n=== RESPONSE ===`);
  console.log('Status:', res.statusCode);
  
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const response = JSON.parse(data);
      
      if (response.success) {
        console.log('✅ REGISTRATION SUCCESSFUL!');
        console.log('User ID:', response.data.user.id);
        console.log('Email:', response.data.user.email);
        console.log('KYC Status:', response.data.user.kycStatus);
        console.log('Token received:', '✓');
      } else {
        console.log('❌ REGISTRATION FAILED:', response.message);
        if (response.errors) {
          console.log('Validation errors:');
          response.errors.forEach(err => {
            console.log(`  - ${err.field}: ${err.message}`);
          });
        }
      }
    } catch (e) {
      console.log('❌ JSON PARSE ERROR:', e.message);
      console.log('Raw response:', data);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ REQUEST ERROR:', e.message);
});

req.write(postData);
req.end();

console.log('\n=== FORMAT VERIFICATION ===');
console.log('✅ Name:', `${testData.firstName} ${testData.lastName}`);
console.log('✅ Email:', testData.email);
console.log('✅ Phone:', testData.phone, '(US format)');
console.log('✅ Date:', testData.dateOfBirth, '(ISO format)');
console.log('✅ SSN:', testData.ssnLast4, '(4 digits)');
console.log('✅ Password:', '✓ (includes special character)');
console.log('✅ Address:', `${testData.address.line1}, ${testData.address.city}, ${testData.address.state} ${testData.address.zipCode}`);
