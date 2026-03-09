const http = require('http');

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
  console.log('Status:', res.statusCode);
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Response:', data));
});

req.on('error', e => console.error('Error:', e.message));
req.setTimeout(5000, () => {
  req.destroy();
  console.log('Request timeout');
});

req.write(postData);
req.end();
