const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000
});

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log('Running account approval workflow migration...');
    
    const sqlPath = path.join(__dirname, 'add_account_approval_workflow.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    
    await client.query(sql);
    
    console.log('✓ Migration completed successfully');
    
    // Verify roles
    const roles = await client.query('SELECT name FROM user_roles ORDER BY name');
    console.log('Roles in database:', roles.rows.map(r => r.name).join(', '));
    
    // Verify accounts have approval_status
    const accounts = await client.query('SELECT approval_status, COUNT(*) as count FROM accounts GROUP BY approval_status');
    console.log('Account approval statuses:', accounts.rows);
    
  } catch (error) {
    console.error('Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration().catch(console.error);
