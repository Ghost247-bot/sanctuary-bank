const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL || process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Generate secure account number
const generateAccountNumber = () => {
  return 'BS' + Math.random().toString().substr(2, 8);
};

async function createDefaultAccounts() {
  console.log('🏦 Creating default accounts for users without accounts...');
  
  try {
    // Get CHECKING account type
    const accountTypeResult = await pool.query(
      'SELECT id FROM account_types WHERE code = $1',
      ['CHECKING']
    );
    
    if (accountTypeResult.rows.length === 0) {
      throw new Error('CHECKING account type not found. Please run seed-account-types.js first.');
    }
    
    const checkingTypeId = accountTypeResult.rows[0].id;
    
    // Find users without any accounts
    const usersWithoutAccounts = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name
      FROM users u
      LEFT JOIN accounts a ON u.id = a.user_id
      WHERE a.id IS NULL
    `);
    
    if (usersWithoutAccounts.rows.length === 0) {
      console.log('✅ All users already have accounts!');
      return;
    }
    
    console.log(`📊 Found ${usersWithoutAccounts.rows.length} users without accounts`);
    
    // Create default checking account for each user
    for (const user of usersWithoutAccounts.rows) {
      const accountNumber = generateAccountNumber();
      
      await pool.query(`
        INSERT INTO accounts (user_id, account_type_id, account_number, nickname, is_primary, balance, available_balance)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        user.id,
        checkingTypeId,
        accountNumber,
        'Primary Checking',
        true,
        0.00,
        0.00
      ]);
      
      console.log(`  ✅ Created account ${accountNumber} for ${user.first_name} ${user.last_name} (${user.email})`);
      
      // Create welcome notification
      await pool.query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        user.id,
        'Welcome to Santuary!',
        'Your checking account has been created successfully. Start exploring our banking features today!',
        'account',
        'medium'
      ]);
    }
    
    console.log(`\n✅ Successfully created ${usersWithoutAccounts.rows.length} default accounts!`);
    
  } catch (error) {
    console.error('❌ Error creating default accounts:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

createDefaultAccounts()
  .then(() => {
    console.log('✅ Process completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Process failed:', error);
    process.exit(1);
  });
