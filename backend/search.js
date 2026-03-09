const fs = require('fs');
const path = 'C:/Users/DANE/Documents/website/Banking station/src/App.js';
const lines = fs.readFileSync(path, 'utf8').split('\n');
const matches = [];
lines.forEach((l, i) => {
  if (/const LoginPage|const SignupPage|handleLogin|handleRegister|auth\/|onLogin|onRegister|localStorage/.test(l)) {
    matches.push((i+1) + ': ' + l.trim());
  }
});
console.log(matches.join('\n'));
