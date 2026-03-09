const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function migrate() {
  const client = await pool.connect();
  
  try {
    console.log('🔄 Starting banner tables migration...\n');
    
    await client.query('BEGIN');
    
    // Add missing columns to dashboard_banners
    console.log('📝 Adding missing columns to dashboard_banners...');
    
    await client.query(`
      ALTER TABLE dashboard_banners 
      ADD COLUMN IF NOT EXISTS description TEXT,
      ADD COLUMN IF NOT EXISTS target_type VARCHAR(20) DEFAULT 'all_users'
    `);
    
    console.log('✅ Columns added\n');
    
    // Create dashboard_banner_targets table
    console.log('📝 Creating dashboard_banner_targets table...');
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS dashboard_banner_targets (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        banner_id UUID NOT NULL REFERENCES dashboard_banners(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_banner_user UNIQUE (banner_id, user_id),
        CONSTRAINT unique_banner_role UNIQUE (banner_id, role)
      )
    `);
    
    console.log('✅ Table created\n');
    
    // Create indexes
    console.log('📝 Creating indexes...');
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banners_active ON dashboard_banners(is_active)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banners_dates ON dashboard_banners(start_date, end_date)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banners_target_type ON dashboard_banners(target_type)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banners_sort_order ON dashboard_banners(sort_order)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_banner_id ON dashboard_banner_targets(banner_id)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_user_id ON dashboard_banner_targets(user_id)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_role ON dashboard_banner_targets(role)
    `);
    
    console.log('✅ Indexes created\n');
    
    await client.query('COMMIT');
    
    // Verify migration
    console.log('🔍 Verifying migration...\n');
    
    const tableCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('dashboard_banners', 'dashboard_banner_targets')
      ORDER BY table_name
    `);
    
    console.log('✅ Tables verified:');
    tableCheck.rows.forEach(row => {
      console.log(`   - ${row.table_name}`);
    });
    console.log('');
    
    const columnCheck = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'dashboard_banners'
      AND column_name IN ('description', 'target_type')
      ORDER BY column_name
    `);
    
    console.log('✅ New columns verified:');
    columnCheck.rows.forEach(row => {
      console.log(`   - ${row.column_name}`);
    });
    console.log('');
    
    const indexCheck = await client.query(`
      SELECT indexname 
      FROM pg_indexes 
      WHERE tablename IN ('dashboard_banners', 'dashboard_banner_targets')
      AND indexname LIKE 'idx_dashboard%'
      ORDER BY indexname
    `);
    
    console.log('✅ Indexes verified:');
    indexCheck.rows.forEach(row => {
      console.log(`   - ${row.indexname}`);
    });
    console.log('');
    
    console.log('🎉 Banner management system migration completed successfully!');
    console.log('\n📋 Summary:');
    console.log('   - dashboard_banners table: UPDATED');
    console.log('   - dashboard_banner_targets table: CREATED');
    console.log('   - Indexes: CREATED');
    console.log('\n✅ The banner system is now ready to use!');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
