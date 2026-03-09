const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function checkTables() {
  const client = await pool.connect();
  
  try {
    console.log('🔍 Checking existing banner tables...\n');
    
    // Check if tables exist
    const tableCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('dashboard_banners', 'dashboard_banner_targets')
      ORDER BY table_name
    `);
    
    console.log('Existing tables:', tableCheck.rows.map(r => r.table_name).join(', ') || 'None');
    console.log('');
    
    // Check dashboard_banners columns if it exists
    if (tableCheck.rows.some(r => r.table_name === 'dashboard_banners')) {
      const columnsCheck = await client.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'dashboard_banners'
        ORDER BY ordinal_position
      `);
      
      console.log('dashboard_banners columns:');
      columnsCheck.rows.forEach(col => {
        console.log(`  - ${col.column_name} (${col.data_type}, nullable: ${col.is_nullable})`);
      });
      console.log('');
    }
    
    // Check dashboard_banner_targets columns if it exists
    if (tableCheck.rows.some(r => r.table_name === 'dashboard_banner_targets')) {
      const columnsCheck = await client.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'dashboard_banner_targets'
        ORDER BY ordinal_position
      `);
      
      console.log('dashboard_banner_targets columns:');
      columnsCheck.rows.forEach(col => {
        console.log(`  - ${col.column_name} (${col.data_type}, nullable: ${col.is_nullable})`);
      });
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    client.release();
    await pool.end();
  }
}

checkTables();
