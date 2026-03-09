const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL || process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function seedAccountTypes() {
  console.log('🌱 Seeding account types...');
  
  try {
    const seedSQL = fs.readFileSync(
      path.join(__dirname, 'database', 'seed-account-types.sql'),
      'utf8'
    );
    
    await pool.query(seedSQL);
    
    // Verify account types were created
    const result = await pool.query('SELECT * FROM account_types ORDER BY code');
    
    console.log('✅ Account types seeded successfully!');
    console.log(`📊 Total account types: ${result.rows.length}`);
    console.log('\nAccount Types:');
    result.rows.forEach(type => {
      console.log(`  - ${type.name} (${type.code})`);
      console.log(`    Interest Rate: ${(parseFloat(type.interest_rate) * 100).toFixed(2)}%`);
      console.log(`    Min Balance: $${parseFloat(type.minimum_balance).toFixed(2)}`);
      console.log(`    Monthly Fee: $${parseFloat(type.monthly_fee).toFixed(2)}`);
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ Error seeding account types:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

seedAccountTypes()
  .then(() => {
    console.log('✅ Seed completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  });
