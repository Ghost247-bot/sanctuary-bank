const { query } = require('./config/database');

async function checkColumns() {
  try {
    console.log('Checking table columns...\n');
    
    // Check account_types columns
    const accountTypesColumns = await query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'account_types' 
      ORDER BY column_name
    `);
    
    console.log('account_types columns:');
    accountTypesColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });
    
    // Check interest_rates columns
    const interestRatesColumns = await query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'interest_rates' 
      ORDER BY column_name
    `);
    
    console.log('\ninterest_rates columns:');
    interestRatesColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });
    
    // Check investment_portfolios columns
    const portfoliosColumns = await query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'investment_portfolios' 
      ORDER BY column_name
    `);
    
    console.log('\ninvestment_portfolios columns:');
    portfoliosColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });
    
  } catch (error) {
    console.error('Error checking columns:', error.message);
  }
}

checkColumns();
