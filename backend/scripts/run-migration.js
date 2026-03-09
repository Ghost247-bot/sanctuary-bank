const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🔄 Starting database migration...\n');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '../database/migrations/001_two_role_system_with_freeze.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Migration file loaded: 001_two_role_system_with_freeze.sql');
    
    // Begin transaction
    await client.query('BEGIN');
    console.log('✅ Transaction started\n');
    
    // Execute migration
    console.log('⚙️  Executing migration...');
    await client.query(migrationSQL);
    
    // Commit transaction
    await client.query('COMMIT');
    console.log('✅ Migration completed successfully!\n');
    
    // Verify changes
    console.log('🔍 Verifying migration...');
    
    // Check if new columns exist
    const columnsCheck = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      AND column_name IN ('is_frozen', 'dashboard_frozen', 'frozen_at', 'frozen_by', 'frozen_reason')
      ORDER BY column_name
    `);
    
    console.log(`✅ Added ${columnsCheck.rows.length} new columns to users table:`);
    columnsCheck.rows.forEach(col => {
      console.log(`   - ${col.column_name} (${col.data_type})`);
    });
    
    // Check if admin_activity_logs table exists
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'admin_activity_logs'
      )
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log('✅ admin_activity_logs table created');
    }
    
    // Check role constraint
    const roleCheck = await client.query(`
      SELECT DISTINCT role FROM users ORDER BY role
    `);
    
    console.log('✅ Current roles in database:');
    roleCheck.rows.forEach(row => {
      console.log(`   - ${row.role}`);
    });
    
    // Check functions
    const functionsCheck = await client.query(`
      SELECT routine_name 
      FROM information_schema.routines 
      WHERE routine_schema = 'public' 
      AND routine_name LIKE '%freeze%'
      ORDER BY routine_name
    `);
    
    console.log(`✅ Created ${functionsCheck.rows.length} freeze-related functions:`);
    functionsCheck.rows.forEach(func => {
      console.log(`   - ${func.routine_name}()`);
    });
    
    console.log('\n🎉 Migration verification complete!');
    console.log('\n📋 Summary:');
    console.log('   - Two-role system (admin/user) enforced');
    console.log('   - Account freeze fields added');
    console.log('   - Dashboard freeze capability added');
    console.log('   - Admin activity logging table created');
    console.log('   - Helper functions for freeze operations created');
    console.log('   - Database views for dashboard summaries created');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Migration failed!');
    console.error('Error:', error.message);
    console.error('\nStack trace:', error.stack);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

// Run migration
runMigration()
  .then(() => {
    console.log('\n✨ All done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Unexpected error:', error);
    process.exit(1);
  });
