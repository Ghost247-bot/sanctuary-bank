const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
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
    console.log('🔄 Starting banner tables migration...\n');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '../database/migrations/add-banner-tables.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ Migration completed successfully!\n');
    
    // Verify tables were created
    console.log('🔍 Verifying tables...\n');
    
    const tableCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('dashboard_banners', 'dashboard_banner_targets')
      ORDER BY table_name
    `);
    
    if (tableCheck.rows.length === 2) {
      console.log('✅ Tables verified:');
      tableCheck.rows.forEach(row => {
        console.log(`   - ${row.table_name}`);
      });
      console.log('');
      
      // Check indexes
      const indexCheck = await client.query(`
        SELECT indexname 
        FROM pg_indexes 
        WHERE tablename IN ('dashboard_banners', 'dashboard_banner_targets')
        ORDER BY indexname
      `);
      
      console.log('✅ Indexes created:');
      indexCheck.rows.forEach(row => {
        console.log(`   - ${row.indexname}`);
      });
      console.log('');
      
      console.log('🎉 Banner management system is ready to use!');
    } else {
      console.error('❌ Error: Expected 2 tables but found', tableCheck.rows.length);
      process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
