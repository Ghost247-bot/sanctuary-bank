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

async function runMigration() {
  try {
    console.log('🔄 Starting database migration...');
    
    // Read and execute schema
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    console.log('📝 Executing schema...');
    await query(schema);
    
    console.log('✅ Database migration completed successfully!');
    
    // Create default account types if they don't exist
    console.log('🏦 Creating default account types...');
    
    const defaultAccountTypes = [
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
      }
    ];
    
    for (const accountType of defaultAccountTypes) {
      await query(`
        INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (code) DO NOTHING
      `, [
        accountType.name,
        accountType.code,
        accountType.description,
        accountType.interest_rate,
        accountType.minimum_balance,
        accountType.monthly_fee
      ]);
    }
    
    // Create default interest rates
    console.log('📊 Creating default interest rates...');
    
    const defaultRates = [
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
      }
    ];
    
    for (const rate of defaultRates) {
      await query(`
        INSERT INTO interest_rates (product_type, rate_type, rate, min_credit_score, max_loan_amount, term_months, effective_date)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE)
        ON CONFLICT DO NOTHING
      `, [
        rate.product_type,
        rate.rate_type,
        rate.rate,
        rate.min_credit_score,
        rate.max_loan_amount,
        rate.term_months
      ]);
    }
    
    console.log('✅ Default data created successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run migration if this file is executed directly
if (require.main === module) {
  runMigration().then(() => {
    console.log('🎉 Migration process completed!');
    process.exit(0);
  });
}

module.exports = { runMigration };
