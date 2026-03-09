const { query } = require('./config/database');

async function testPublicRoutes() {
  try {
    console.log('Testing database queries for public routes...\n');
    
    // Test account types query
    console.log('Testing account types query...');
    const accountTypesResult = await query(`
      SELECT 
        id,
        name,
        code,
        interest_rate,
        minimum_balance,
        monthly_fee,
        is_active,
        created_at,
        updated_at
      FROM account_types 
      WHERE is_active = true
      ORDER BY name
    `);
    console.log(`✅ Account types: ${accountTypesResult.rows.length} rows`);
    
    // Test interest rates query
    console.log('Testing interest rates query...');
    const interestRatesResult = await query(`
      SELECT 
        id,
        name,
        interest_rate,
        term_months,
        minimum_amount,
        maximum_amount,
        is_active,
        created_at,
        updated_at
      FROM interest_rates 
      WHERE is_active = true
      ORDER BY name
    `);
    console.log(`✅ Interest rates: ${interestRatesResult.rows.length} rows`);
    
    // Test investment portfolios query
    console.log('Testing investment portfolios query...');
    const portfoliosResult = await query(`
      SELECT 
        id,
        name,
        description,
        minimum_investment,
        risk_level,
        expected_return,
        is_active
      FROM investment_portfolios 
      WHERE is_active = true
      ORDER BY name
    `);
    console.log(`✅ Investment portfolios: ${portfoliosResult.rows.length} rows`);
    
    // Test cards query
    console.log('Testing cards query...');
    const cardsResult = await query(`
      SELECT DISTINCT
        card_type,
        brand,
        COUNT(*) as available_count
      FROM cards 
      WHERE status = 'active'
      GROUP BY card_type, brand
      ORDER BY card_type, brand
    `);
    console.log(`✅ Cards: ${cardsResult.rows.length} rows`);
    
    console.log('\n✅ All database queries working correctly!');
    console.log('Public routes should work now.');
    
  } catch (error) {
    console.error('❌ Database query error:', error.message);
    console.error('Stack:', error.stack);
  }
}

testPublicRoutes();
