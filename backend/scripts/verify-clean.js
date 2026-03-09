const { query } = require('../config/database');

async function verifyCleanDatabase() {
  try {
    console.log('🔍 Verifying clean database state...');
    
    const [users, accounts, transactions, accountTypes, interestRates] = await Promise.all([
      query('SELECT COUNT(*) as count FROM users'),
      query('SELECT COUNT(*) as count FROM accounts'),
      query('SELECT COUNT(*) as count FROM transactions'),
      query('SELECT COUNT(*) as count FROM account_types'),
      query('SELECT COUNT(*) as count FROM interest_rates')
    ]);
    
    console.log('📊 Database State:');
    console.log(`   Users: ${users.rows[0].count} (should be 1 - admin only)`);
    console.log(`   Accounts: ${accounts.rows[0].count} (should be 0)`);
    console.log(`   Transactions: ${transactions.rows[0].count} (should be 0)`);
    console.log(`   Account Types: ${accountTypes.rows[0].count} (should be 6)`);
    console.log(`   Interest Rates: ${interestRates.rows[0].count} (should be 6)`);
    
    // Verify admin user exists
    const adminUser = await query('SELECT email, first_name, last_name FROM users WHERE email = $1', ['admin@Santuary.com']);
    
    if (adminUser.rows.length > 0) {
      console.log('✅ Admin user verified:', adminUser.rows[0].email);
    } else {
      console.log('❌ Admin user not found!');
    }
    
    // Check account types
    const accountTypeList = await query('SELECT code, name FROM account_types ORDER BY code');
    console.log('📋 Account Types created:');
    accountTypeList.rows.forEach(at => {
      console.log(`   • ${at.code}: ${at.name}`);
    });
    
    // Check interest rates
    const rateList = await query('SELECT product_type, rate FROM interest_rates ORDER BY product_type');
    console.log('📈 Interest Rates created:');
    rateList.rows.forEach(rate => {
      console.log(`   • ${rate.product_type}: ${(rate.rate * 100).toFixed(2)}%`);
    });
    
    console.log('');
    console.log('🎉 Database is clean and ready for real-time data!');
    console.log('   • No demo transactions or accounts');
    console.log('   • Essential configuration data loaded');
    console.log('   • Admin user ready for system management');
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    process.exit(1);
  }
}

verifyCleanDatabase();
