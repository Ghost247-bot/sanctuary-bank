const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  connectionTimeoutMillis: 30000,
  query_timeout: 30000
});

const query = async (text, params) => {
  const client = await pool.connect();
  try {
    const result = await client.query(text, params);
    return result;
  } finally {
    client.release();
  }
};

async function cleanAndMigrate() {
  try {
    console.log('🧹 Starting clean migration - removing all demo data...');
    
    // Step 1: Drop all existing tables (clean slate)
    console.log('📋 Dropping existing tables...');
    
    const dropTables = `
      DROP TABLE IF EXISTS audit_logs CASCADE;
      DROP TABLE IF EXISTS user_sessions CASCADE;
      DROP TABLE IF EXISTS notifications CASCADE;
      DROP TABLE IF EXISTS bill_payments CASCADE;
      DROP TABLE IF EXISTS bills CASCADE;
      DROP TABLE IF EXISTS loan_payments CASCADE;
      DROP TABLE IF EXISTS loans CASCADE;
      DROP TABLE IF EXISTS investment_holdings CASCADE;
      DROP TABLE IF EXISTS investment_portfolios CASCADE;
      DROP TABLE IF EXISTS cards CASCADE;
      DROP TABLE IF EXISTS transactions CASCADE;
      DROP TABLE IF EXISTS accounts CASCADE;
      DROP TABLE IF EXISTS account_types CASCADE;
      DROP TABLE IF EXISTS interest_rates CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
    `;
    
    await query(dropTables);
    console.log('✅ All existing tables dropped');
    
    // Step 2: Drop triggers and functions
    console.log('🔧 Dropping existing triggers and functions...');
    
    const dropTriggers = `
      DROP TRIGGER IF EXISTS update_users_updated_at ON users;
      DROP TRIGGER IF EXISTS update_accounts_updated_at ON accounts;
      DROP TRIGGER IF EXISTS update_cards_updated_at ON cards;
      DROP TRIGGER IF EXISTS update_investment_portfolios_updated_at ON investment_portfolios;
      DROP TRIGGER IF EXISTS update_investment_holdings_updated_at ON investment_holdings;
      DROP TRIGGER IF EXISTS update_loans_updated_at ON loans;
      DROP TRIGGER IF EXISTS update_bills_updated_at ON bills;
      DROP TRIGGER IF EXISTS update_interest_rates_updated_at ON interest_rates;
      DROP FUNCTION IF EXISTS update_updated_at_column();
    `;
    
    await query(dropTriggers);
    console.log('✅ Triggers and functions dropped');
    
    // Step 3: Execute clean schema
    console.log('📝 Creating clean database schema...');
    
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    await query(schema);
    console.log('✅ Clean schema created');
    
    // Step 4: Create essential real data (no demo data)
    console.log('🏦 Creating essential account types...');
    
    const accountTypes = [
      {
        name: 'Checking Account',
        code: 'CHECKING',
        description: 'Everyday checking account with debit card access',
        interest_rate: 0.0010,
        minimum_balance: 0,
        monthly_fee: 0
      },
      {
        name: 'High-Yield Savings',
        code: 'SAVINGS',
        description: 'High-yield savings account with competitive APY',
        interest_rate: 0.0500,
        minimum_balance: 100,
        monthly_fee: 0
      },
      {
        name: 'Money Market',
        code: 'MONEY_MARKET',
        description: 'Money market account with higher interest rates',
        interest_rate: 0.0350,
        minimum_balance: 2500,
        monthly_fee: 10
      },
      {
        name: 'Certificate of Deposit',
        code: 'CD',
        description: 'Fixed-term certificate of deposit',
        interest_rate: 0.0450,
        minimum_balance: 1000,
        monthly_fee: 0
      },
      {
        name: 'Business Checking',
        code: 'BUSINESS_CHECKING',
        description: 'Business checking account with merchant services',
        interest_rate: 0.0005,
        minimum_balance: 0,
        monthly_fee: 15
      },
      {
        name: 'Business Savings',
        code: 'BUSINESS_SAVINGS',
        description: 'Business savings account for reserves',
        interest_rate: 0.0300,
        minimum_balance: 500,
        monthly_fee: 5
      }
    ];
    
    for (const accountType of accountTypes) {
      await query(`
        INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        accountType.name,
        accountType.code,
        accountType.description,
        accountType.interest_rate,
        accountType.minimum_balance,
        accountType.monthly_fee
      ]);
    }
    
    console.log('✅ Account types created');
    
    // Step 5: Create current interest rates
    console.log('📊 Creating current interest rates...');
    
    const currentRates = [
      {
        product_type: 'mortgage',
        rate_type: 'apr',
        rate: 0.0675,
        min_credit_score: 680,
        max_loan_amount: 1000000,
        term_months: 360
      },
      {
        product_type: 'auto',
        rate_type: 'apr',
        rate: 0.0399,
        min_credit_score: 660,
        max_loan_amount: 75000,
        term_months: 72
      },
      {
        product_type: 'personal',
        rate_type: 'apr',
        rate: 0.0849,
        min_credit_score: 640,
        max_loan_amount: 50000,
        term_months: 60
      },
      {
        product_type: 'business',
        rate_type: 'apr',
        rate: 0.0999,
        min_credit_score: 700,
        max_loan_amount: 500000,
        term_months: 120
      },
      {
        product_type: 'student',
        rate_type: 'apr',
        rate: 0.0599,
        min_credit_score: 600,
        max_loan_amount: 100000,
        term_months: 120
      },
      {
        product_type: 'credit_card',
        rate_type: 'apr',
        rate: 0.1899,
        min_credit_score: 660,
        max_loan_amount: 50000,
        term_months: null
      }
    ];
    
    for (const rate of currentRates) {
      await query(`
        INSERT INTO interest_rates (product_type, rate_type, rate, min_credit_score, max_loan_amount, term_months, effective_date)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE)
      `, [
        rate.product_type,
        rate.rate_type,
        rate.rate,
        rate.min_credit_score,
        rate.max_loan_amount,
        rate.term_months
      ]);
    }
    
    console.log('✅ Interest rates created');
    
    // Step 6: Create admin user (only admin, no demo users)
    console.log('👤 Creating admin user...');
    
    const bcrypt = require('bcryptjs');
    const adminPassword = await bcrypt.hash('Admin@2026!Secure', 12);
    
    await query(`
      INSERT INTO users (email, password_hash, first_name, last_name, is_verified, is_active, kyc_status)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      'admin@Santuary.com',
      adminPassword,
      'System',
      'Administrator',
      true,
      true,
      'verified'
    ]);
    
    console.log('✅ Admin user created');
    
    // Step 7: Create system configuration entries
    console.log('⚙️ Creating system configuration...');
    
    await query(`
      INSERT INTO audit_logs (action, resource_type, new_values)
      VALUES ('SYSTEM_INITIALIZED', 'DATABASE', $1)
    `, [JSON.stringify({
      timestamp: new Date().toISOString(),
      version: "1.0.0",
      environment: "production"
    })]);
    
    console.log('✅ System configuration created');
    
    // Step 8: Verify database state
    console.log('🔍 Verifying database state...');
    
    const [userCount, accountTypeCount, rateCount] = await Promise.all([
      query('SELECT COUNT(*) as count FROM users'),
      query('SELECT COUNT(*) as count FROM account_types'),
      query('SELECT COUNT(*) as count FROM interest_rates')
    ]);
    
    console.log('📊 Database Summary:');
    console.log(`   • Users: ${userCount.rows[0].count} (admin only)`);
    console.log(`   • Account Types: ${accountTypeCount.rows[0].count}`);
    console.log(`   • Interest Rates: ${rateCount.rows[0].count}`);
    console.log(`   • All other tables: Empty (ready for real data)`);
    
    console.log('');
    console.log('🎉 Clean migration completed successfully!');
    console.log('');
    console.log('🔐 Admin Credentials:');
    console.log('   Email: admin@Santuary.com');
    console.log('   Password: Admin@2026!Secure');
    console.log('');
    console.log('📝 Database is now ready for real-time data only!');
    console.log('   • No demo data present');
    console.log('   • All tables created and indexed');
    console.log('   • Essential configuration data loaded');
    console.log('   • Admin user created for system management');
    
  } catch (error) {
    console.error('❌ Clean migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run clean migration if this file is executed directly
if (require.main === module) {
  cleanAndMigrate().then(() => {
    console.log('🎉 Clean migration process completed!');
    process.exit(0);
  }).catch((error) => {
    console.error('💥 Clean migration failed:', error);
    process.exit(1);
  });
}

module.exports = { cleanAndMigrate };
