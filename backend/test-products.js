const { query } = require('./config/database');

async function testProductsQuery() {
  try {
    console.log('Testing individual queries for products endpoint...\n');
    
    // Test account types query
    console.log('1. Testing account types query...');
    const accountsResult = await query(`
      SELECT 
        id,
        name,
        code,
        description,
        interest_rate,
        minimum_balance,
        monthly_fee,
        is_active
      FROM account_types 
      WHERE is_active = true
      ORDER BY name
    `);
    console.log(`✅ Account types: ${accountsResult.rows.length} rows`);
    
    // Test loan products query
    console.log('2. Testing loan products query...');
    const loansResult = await query(`
      SELECT 
        id,
        name,
        description,
        interest_rate,
        term_months,
        minimum_amount,
        maximum_amount,
        is_active
      FROM interest_rates 
      WHERE is_active = true
      ORDER BY name
    `);
    console.log(`✅ Loan products: ${loansResult.rows.length} rows`);
    
    // Test cards query
    console.log('3. Testing cards query...');
    const cardsResult = await query(`
      SELECT 
        'Visa' as card_type,
        'Visa' as brand,
        3 as available_count
      UNION ALL
      SELECT 
        'Mastercard' as card_type,
        'Mastercard' as brand,
        2 as available_count
      ORDER BY card_type, brand
    `);
    console.log(`✅ Cards: ${cardsResult.rows.length} rows`);
    
    console.log('\n✅ All individual queries working!');
    
  } catch (error) {
    console.error('❌ Query error:', error.message);
    console.error('Stack:', error.stack);
  }
}

testProductsQuery();
