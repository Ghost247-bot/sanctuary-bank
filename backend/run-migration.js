const fs = require('fs');
const { query } = require('./config/database');

async function runMigration(migrationFile, migrationName) {
  try {
    console.log(`Running ${migrationName} migration...`);
    const migrationSQL = fs.readFileSync(migrationFile, 'utf8');
    
    // Split by semicolons and execute each statement
    const statements = migrationSQL.split(';').filter(s => s.trim().length > 0);
    
    for (const statement of statements) {
      if (statement.trim()) {
        await query(statement.trim());
      }
    }
    
    console.log(`✅ ${migrationName} migration completed successfully!`);
    return true;
    
  } catch (error) {
    console.error(`❌ ${migrationName} migration failed:`, error.message);
    return false;
  }
}

async function checkTables() {
  try {
    const tablesResult = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    console.log('Current tables:', tablesResult.rows.map(row => row.table_name));
    return tablesResult.rows;
  } catch (error) {
    console.error('❌ Failed to check tables:', error.message);
    return [];
  }
}

async function main() {
  console.log('=== Database Migration Process ===\n');
  
  // Check initial state
  const initialTables = await checkTables();
  console.log(`\nInitial table count: ${initialTables.length}\n`);
  
  // Run admin features migration
  const adminSuccess = await runMigration('./database/migrations/001_add_admin_features.sql', 'Admin Features');
  
  if (adminSuccess) {
    const adminTables = await checkTables();
    console.log(`\nAfter admin migration - table count: ${adminTables.length}\n`);
    
    // Run user dashboard migration
    const userSuccess = await runMigration('./database/migrations/002_add_user_dashboard_features.sql', 'User Dashboard');
    
    if (userSuccess) {
      const finalTables = await checkTables();
      console.log(`\nFinal table count: ${finalTables.length}`);
      console.log('\n=== Migration Complete ===');
      
      // Show new tables
      const newTables = finalTables.filter(table => !initialTables.find(t => t.table_name === table.table_name));
      if (newTables.length > 0) {
        console.log('\nNew tables created:');
        newTables.forEach(table => console.log(`  - ${table.table_name}`));
      }
    } else {
      console.log('❌ User dashboard migration failed, stopping process');
    }
  } else {
    console.log('❌ Admin features migration failed, stopping process');
  }
}

main();
