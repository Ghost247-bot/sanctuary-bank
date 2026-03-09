#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, description) {
  log(`\n🔄 ${description}...`, 'yellow');
  try {
    execSync(command, { stdio: 'inherit' });
    log(`✅ ${description} completed!`, 'green');
  } catch (error) {
    log(`❌ ${description} failed!`, 'red');
    process.exit(1);
  }
}

function checkFileExists(filePath, description) {
  if (fs.existsSync(filePath)) {
    log(`✅ ${description} found`, 'green');
    return true;
  } else {
    log(`❌ ${description} not found`, 'red');
    return false;
  }
}

async function setup() {
  log('\n🚀 Santuary Backend Setup', 'cyan');
  log('================================', 'cyan');
  
  log('\n📋 This script will help you set up the Santuary backend API.', 'blue');
  log('Please make sure you have Node.js 16+ and npm installed.\n', 'blue');
  
  // Check if .env file exists
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    log('\n⚙️  Creating environment file...', 'yellow');
    
    if (fs.existsSync(path.join(__dirname, '.env.example'))) {
      fs.copyFileSync(path.join(__dirname, '.env.example'), envPath);
      log('✅ .env file created from .env.example', 'green');
      log('\n⚠️  IMPORTANT: Please update the .env file with your Neon database URL and other configuration!', 'yellow');
      log('   - NEON_DATABASE_URL: Your Neon PostgreSQL connection string', 'yellow');
      log('   - JWT_SECRET: Generate a secure random string', 'yellow');
      log('   - EMAIL_*: Your email configuration (optional)', 'yellow');
    } else {
      log('❌ .env.example file not found!', 'red');
    }
  } else {
    log('✅ .env file already exists', 'green');
  }
  
  // Install dependencies
  runCommand('npm install', 'Installing dependencies');
  
  // Check if database URL is configured
  const envContent = fs.readFileSync(envPath, 'utf8');
  if (envContent.includes('NEON_DATABASE_URL=postgresql://username:password@')) {
    log('\n⚠️  WARNING: Please update your NEON_DATABASE_URL in the .env file!', 'yellow');
    log('   Get your connection string from the Neon dashboard: https://console.neon.tech/', 'yellow');
    
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const continueSetup = await new Promise(resolve => {
      rl.question('Have you updated the .env file? (y/n): ', (answer) => {
        rl.close();
        resolve(answer.toLowerCase() === 'y');
      });
    });
    
    if (!continueSetup) {
      log('\n❌ Setup cancelled. Please update your .env file and run this script again.', 'red');
      process.exit(1);
    }
  }
  
  // Run database migration
  runCommand('npm run migrate', 'Running database migration');
  
  // Success message
  log('\n🎉 Setup completed successfully!', 'green');
  log('================================', 'green');
  
  log('\n📝 Next steps:', 'blue');
  log('1. Start the development server:', 'yellow');
  log('   npm run dev', 'cyan');
  log('\n2. Or start the production server:', 'yellow');
  log('   npm start', 'cyan');
  log('\n3. API will be available at: http://localhost:5000', 'blue');
  log('4. Health check: http://localhost:5000/health', 'blue');
  log('5. API documentation: http://localhost:5000/api', 'blue');
  
  log('\n📚 For more information, see README.md', 'blue');
  log('\n🔗 Frontend integration:', 'yellow');
  log('   Make sure your frontend is configured to use http://localhost:5000 as the API base URL', 'blue');
}

// Run setup if this file is executed directly
if (require.main === module) {
  setup().catch(error => {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  });
}

module.exports = { setup };
