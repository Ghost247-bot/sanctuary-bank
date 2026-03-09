const { query } = require('./config/database');

async function runFinalMigration() {
  try {
    console.log('=== Final Database Migration ===\n');
    
    // Create remaining indexes for user_sessions (using existing columns)
    console.log('--- Creating Indexes for Existing Tables ---');
    
    const existingTableIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_token_hash ON user_sessions(token_hash)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at)',
      'CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON user_notifications(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON user_notifications(is_read)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON user_notifications(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_user_id ON user_activity_logs(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_created_at ON user_activity_logs(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_action ON user_activity_logs(action)',
      'CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_preferences_key ON user_preferences(key)',
      'CREATE INDEX IF NOT EXISTS idx_user_security_settings_user_id ON user_security_settings(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_dashboard_preferences_user_id ON user_dashboard_preferences(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_dashboard_banners_is_active ON dashboard_banners(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_dashboard_announcements_is_active ON dashboard_announcements(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin_user_id ON admin_activity_logs(admin_user_id)',
      'CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON admin_activity_logs(created_at DESC)'
    ];
    
    for (const indexSql of existingTableIndexes) {
      try {
        await query(indexSql);
        console.log(`✅ Created index`);
      } catch (error) {
        console.log(`⚠️  Index creation skipped: ${error.message}`);
      }
    }
    
    // Insert default preferences for existing users
    console.log('\n--- Inserting Default User Data ---');
    
    const usersResult = await query('SELECT id FROM users');
    const users = usersResult.rows;
    
    console.log(`Found ${users.length} existing users`);
    
    for (const user of users) {
      // Insert default preferences
      await query(`
        INSERT INTO user_preferences (user_id, key, value)
        VALUES ($1, 'theme', 'light')
        ON CONFLICT (user_id, key) DO NOTHING
      `, [user.id]);
      
      await query(`
        INSERT INTO user_preferences (user_id, key, value)
        VALUES ($1, 'language', 'en')
        ON CONFLICT (user_id, key) DO NOTHING
      `, [user.id]);
      
      await query(`
        INSERT INTO user_preferences (user_id, key, value)
        VALUES ($1, 'timezone', 'UTC')
        ON CONFLICT (user_id, key) DO NOTHING
      `, [user.id]);
      
      // Insert default dashboard preferences
      await query(`
        INSERT INTO user_dashboard_preferences (user_id, widget_layout)
        VALUES ($1, '{
          "widgets": [
            {"id": "account_summary", "position": {"x": 0, "y": 0, "w": 6, "h": 4}},
            {"id": "recent_activity", "position": {"x": 6, "y": 0, "w": 6, "h": 4}},
            {"id": "quick_actions", "position": {"x": 0, "y": 4, "w": 4, "h": 3}},
            {"id": "notifications", "position": {"x": 4, "y": 4, "w": 4, "h": 3}},
            {"id": "banners", "position": {"x": 8, "y": 4, "w": 4, "h": 3}}
          ]
        }'::jsonb)
        ON CONFLICT (user_id) DO NOTHING
      `, [user.id]);
      
      // Insert default security settings
      await query(`
        INSERT INTO user_security_settings (user_id)
        VALUES ($1)
        ON CONFLICT (user_id) DO NOTHING
      `, [user.id]);
      
      // Insert default profile (copy from users table)
      await query(`
        INSERT INTO user_profiles (user_id, phone, address_line1, city, state, zip_code, country)
        SELECT id, phone, address_line1, city, state, zip_code, country 
        FROM users 
        WHERE id = $1
        ON CONFLICT (user_id) DO NOTHING
      `, [user.id]);
    }
    
    console.log('✅ Default user data inserted');
    
    // Create a test admin user if no users exist
    if (users.length === 0) {
      console.log('\n--- Creating Test Admin User ---');
      
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 12);
      
      // First create a user role for admin
      await query(`
        INSERT INTO user_roles (name, display_name, description, permissions, is_active)
        VALUES ('admin', 'Administrator', 'System administrator', '["admin", "user_management", "content_management"]', true)
        ON CONFLICT (name) DO NOTHING
      `);
      
      // Get the admin role ID
      const roleResult = await query('SELECT id FROM user_roles WHERE name = $1', ['admin']);
      const adminRoleId = roleResult.rows[0]?.id;
      
      if (adminRoleId) {
        await query(`
          INSERT INTO users (email, password_hash, first_name, last_name, role_id, is_verified, is_active, account_status)
          VALUES ('admin@santuary.com', $1, 'Admin', 'User', $2, true, true, 'active')
          ON CONFLICT (email) DO NOTHING
        `, [hashedPassword, adminRoleId]);
        
        console.log('✅ Test admin user created: admin@santuary.com / admin123');
      }
    }
    
    // Final verification
    const finalTables = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log('\n=== Migration Complete ===');
    console.log(`Total tables: ${finalTables.rows.length}`);
    
    // Show all tables
    const allTables = finalTables.rows.map(row => row.table_name);
    console.log('All tables:', allTables);
    
    // Show table counts
    const tableCounts = {};
    for (const tableName of allTables) {
      try {
        const countResult = await query(`SELECT COUNT(*) as count FROM ${tableName}`);
        tableCounts[tableName] = parseInt(countResult.rows[0].count);
      } catch (error) {
        tableCounts[tableName] = 'Error';
      }
    }
    
    console.log('\n--- Table Record Counts ---');
    for (const [table, count] of Object.entries(tableCounts)) {
      console.log(`${table}: ${count}`);
    }
    
    console.log('\n✅ Database setup complete!');
    console.log('\nNext steps:');
    console.log('1. Backend server is running on http://localhost:5000');
    console.log('2. Frontend server is running on http://localhost:3000');
    console.log('3. Access user dashboard at: http://localhost:3000/user/dashboard');
    console.log('4. Access admin dashboard at: http://localhost:3000/admin/login');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error.stack);
  }
}

runFinalMigration();
