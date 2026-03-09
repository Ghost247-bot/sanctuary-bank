const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function auditDatabase() {
  console.log('🔍 Database Audit - Santuary Financial Platform\n');
  
  try {
    // Get all tables
    const tablesQuery = `
      SELECT table_name, table_type 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `;
    
    const tablesResult = await pool.query(tablesQuery);
    const tables = tablesResult.rows;
    
    console.log('📋 Database Tables Found:');
    console.log('='.repeat(50));
    
    for (const table of tables) {
      console.log(`\n🗂️  ${table.table_name} (${table.table_type})`);
      
      // Get column info
      const columnsQuery = `
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = $1 AND table_schema = 'public'
        ORDER BY ordinal_position
      `;
      
      const columnsResult = await pool.query(columnsQuery, [table.table_name]);
      const columns = columnsResult.rows;
      
      // Get row count
      const countQuery = `SELECT COUNT(*) as count FROM ${table.table_name}`;
      const countResult = await pool.query(countQuery);
      const rowCount = countResult.rows[0].count;
      
      console.log(`   📊 Rows: ${rowCount}`);
      console.log(`   📝 Columns: ${columns.length}`);
      
      // Show key columns
      const keyColumns = columns.filter(col => 
        col.column_name.includes('id') || 
        col.column_name.includes('email') || 
        col.column_name.includes('name') ||
        col.column_name.includes('status') ||
        col.column_name.includes('created_at')
      ).slice(0, 5);
      
      if (keyColumns.length > 0) {
        console.log('   🔑 Key columns:');
        keyColumns.forEach(col => {
          console.log(`      - ${col.column_name} (${col.data_type})`);
        });
      }
      
      // Check for foreign keys
      const fkQuery = `
        SELECT 
          tc.constraint_name, 
          tc.table_name, 
          kcu.column_name, 
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name 
        FROM information_schema.table_constraints AS tc 
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' 
        AND tc.table_name = $1
      `;
      
      const fkResult = await pool.query(fkQuery, [table.table_name]);
      if (fkResult.rows.length > 0) {
        console.log('   🔗 Foreign keys:');
        fkResult.rows.forEach(fk => {
          console.log(`      - ${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}`);
        });
      }
    }
    
    // Check for admin-specific tables
    console.log('\n\n🛡️  Admin-Specific Tables:');
    console.log('='.repeat(50));
    
    const adminTables = tables.filter(t => 
      t.table_name.includes('admin') || 
      t.table_name.includes('audit') || 
      t.table_name.includes('activity') ||
      t.table_name.includes('settings') ||
      t.table_name.includes('banner') ||
      t.table_name.includes('announcement')
    );
    
    if (adminTables.length === 0) {
      console.log('   No admin-specific tables found');
    } else {
      adminTables.forEach(table => {
        console.log(`   ✓ ${table.table_name}`);
      });
    }
    
    // Check for user management tables
    console.log('\n\n👥 User Management Tables:');
    console.log('='.repeat(50));
    
    const userTables = tables.filter(t => 
      t.table_name.includes('user') || 
      t.table_name.includes('role') || 
      t.table_name.includes('session') ||
      t.table_name.includes('profile') ||
      t.table_name.includes('security')
    );
    
    if (userTables.length === 0) {
      console.log('   No user management tables found');
    } else {
      userTables.forEach(table => {
        console.log(`   ✓ ${table.table_name}`);
      });
    }
    
    // Check for banking tables
    console.log('\n\n💰 Banking Tables:');
    console.log('='.repeat(50));
    
    const bankingTables = tables.filter(t => 
      t.table_name.includes('account') || 
      t.table_name.includes('transaction') || 
      t.table_name.includes('card') ||
      t.table_name.includes('loan') ||
      t.table_name.includes('bill') ||
      t.table_name.includes('investment') ||
      t.table_name.includes('rate')
    );
    
    if (bankingTables.length === 0) {
      console.log('   No banking tables found');
    } else {
      bankingTables.forEach(table => {
        console.log(`   ✓ ${table.table_name}`);
      });
    }
    
    console.log('\n\n✅ Database audit complete!');
    console.log(`📈 Total tables: ${tables.length}`);
    
  } catch (error) {
    console.error('❌ Error during audit:', error.message);
  } finally {
    await pool.end();
  }
}

auditDatabase();
