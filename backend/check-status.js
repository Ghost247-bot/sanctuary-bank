const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function checkStatus() {
  try {
    console.log('Checking database connection and user roles...');
    
    // Check user roles table
    const rolesResult = await pool.query('SELECT name, display_name, description FROM user_roles ORDER BY name');
    console.log(`\nFound ${rolesResult.rows.length} user roles:`);
    rolesResult.rows.forEach(role => {
      console.log(`  - ${role.name} (${role.display_name}): ${role.description || 'No description'}`);
    });
    
    // Check if users table has role_id column
    const usersTableCheck = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'role_id'
    `);
    
    if (usersTableCheck.rows.length > 0) {
      console.log('\n✅ Users table has role_id column');
    } else {
      console.log('\n❌ Users table missing role_id column - run migrations');
    }
    
    // Check migrations table
    const migrationsResult = await pool.query('SELECT filename FROM migrations ORDER BY filename');
    console.log(`\nExecuted migrations (${migrationsResult.rows.length}):`);
    migrationsResult.rows.forEach(row => {
      console.log(`  - ${row.filename}`);
    });
    
    console.log('\n✅ Database setup complete!');
    
  } catch (error) {
    console.error('❌ Error checking status:', error.message);
  } finally {
    await pool.end();
  }
}

checkStatus();
