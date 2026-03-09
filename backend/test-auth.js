const http = require('http');

// Test login endpoint
const testLogin = () => {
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
    console.log('Login Status:', res.statusCode);
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('Login Response:', data);
      testRegister();
    });
  });

  req.on('error', e => console.error('Login Error:', e.message));
  req.setTimeout(5000, () => {
    req.destroy();
    console.log('Login timeout');
  });

  req.write(postData);
  req.end();
};

// Test register endpoint
const testRegister = () => {
  const postData = JSON.stringify({
    firstName: 'Test',
    lastName: 'User',
    email: 'test' + Date.now() + '@example.com',
    password: 'TestPassword123!',
    phone: '+15551234',
    dateOfBirth: '01/01/1990',
    ssnLast4: '1234',
    address: {
      line1: '123 Main St',
      city: 'Anytown',
      state: 'CA',
      zipCode: '12345',
      country: 'USA'
    }
  });

  const req = http.request({
    hostname: 'localhost',
    port: 3001,
    path: '/api/auth/register',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  }, (res) => {
    console.log('Register Status:', res.statusCode);
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('Register Response:', data);
    });
  });

  req.on('error', e => console.error('Register Error:', e.message));
  req.setTimeout(5000, () => {
    req.destroy();
    console.log('Register timeout');
  });

  req.write(postData);
  req.end();
};

testLogin();
