const { query } = require('./config/database');

async function checkAndMigrate() {
  try {
    console.log('=== Database Connection & Migration Check ===\n');
    
    // Test basic connection
    console.log('Testing database connection...');
    const timeResult = await query('SELECT NOW() as current_time');
    console.log('✅ Database connected successfully');
    console.log('Server time:', timeResult.rows[0].current_time);
    
    // Check current tables
    console.log('\n--- Current Database Tables ---');
    const tablesResult = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    const tables = tablesResult.rows.map(row => row.table_name);
    console.log(`Found ${tables.length} tables:`);
    tables.forEach((table, index) => {
      console.log(`  ${index + 1}. ${table}`);
    });
    
    // Check if key tables exist
    const requiredTables = [
      'users', 'user_roles', 'accounts', 'account_types', 'transactions',
      'user_profiles', 'user_notifications', 'user_activity_logs', 
      'user_preferences', 'user_security_settings', 'user_dashboard_preferences',
      'dashboard_banners', 'dashboard_announcements', 'site_settings'
    ];
    
    console.log('\n--- Required Tables Status ---');
    const missingTables = [];
    const existingTables = [];
    
    for (const table of requiredTables) {
      if (tables.includes(table)) {
        existingTables.push(table);
        console.log(`✅ ${table}`);
      } else {
        missingTables.push(table);
        console.log(`❌ ${table} (missing)`);
      }
    }
    
    // Show record counts for existing tables
    if (existingTables.length > 0) {
      console.log('\n--- Table Record Counts ---');
      for (const table of existingTables) {
        try {
          const countResult = await query(`SELECT COUNT(*) as count FROM ${table}`);
          const count = parseInt(countResult.rows[0].count);
          console.log(`${table}: ${count} records`);
        } catch (error) {
          console.log(`${table}: Error counting records`);
        }
      }
    }
    
    // Check for admin user
    console.log('\n--- Admin User Check ---');
    try {
      const adminResult = await query(`
        SELECT email, is_active, account_status, created_at 
        FROM users 
        WHERE email = 'admin@santuary.com'
      `);
      
      if (adminResult.rows.length > 0) {
        const admin = adminResult.rows[0];
        console.log('✅ Admin user found:');
        console.log(`  Email: ${admin.email}`);
        console.log(`  Status: ${admin.is_active ? 'Active' : 'Inactive'}`);
        console.log(`  Account Status: ${admin.account_status}`);
        console.log(`  Created: ${admin.created_at}`);
      } else {
        console.log('❌ Admin user not found');
        console.log('You may need to create an admin user');
      }
    } catch (error) {
      console.log('❌ Error checking admin user:', error.message);
    }
    
    // Check site settings
    console.log('\n--- Site Settings Check ---');
    try {
      const settingsResult = await query(`
        SELECT key, value, category 
        FROM site_settings 
        WHERE is_public = true 
        ORDER BY category, key
      `);
      
      if (settingsResult.rows.length > 0) {
        console.log(`✅ Found ${settingsResult.rows.length} public settings:`);
        settingsResult.rows.forEach(setting => {
          console.log(`  ${setting.category}.${setting.key}: ${setting.value}`);
        });
      } else {
        console.log('❌ No public site settings found');
      }
    } catch (error) {
      console.log('❌ Error checking site settings:', error.message);
    }
    
    // Migration summary
    console.log('\n=== Migration Summary ===');
    console.log(`Total tables: ${tables.length}`);
    console.log(`Required tables found: ${existingTables.length}/${requiredTables.length}`);
    console.log(`Missing tables: ${missingTables.length}`);
    
    if (missingTables.length > 0) {
      console.log('\nMissing tables that need to be created:');
      missingTables.forEach(table => console.log(`  - ${table}`));
      console.log('\n⚠️  Run the migration script to create missing tables');
    } else {
      console.log('\n✅ All required tables are present');
      console.log('🎉 Database migration appears complete!');
    }
    
    // Next steps
    console.log('\n=== Next Steps ===');
    console.log('1. Backend server: http://localhost:5000');
    console.log('2. Frontend server: http://localhost:3000');
    console.log('3. User dashboard: http://localhost:3000/user/dashboard');
    console.log('4. Admin dashboard: http://localhost:3000/admin/login');
    
    if (missingTables.length === 0) {
      console.log('\n✅ Your database is ready for use!');
    } else {
      console.log('\n⚠️  Run database migration to complete setup');
    }
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Please check your database connection settings in .env');
    
    if (error.message.includes('ENOTFOUND') || error.message.includes('ECONNREFUSED')) {
      console.log('\nTroubleshooting:');
      console.log('1. Check if NEON_DATABASE_URL is correct in .env');
      console.log('2. Verify Neon database is accessible');
      console.log('3. Check network connectivity');
    }
  }
}

checkAndMigrate();
