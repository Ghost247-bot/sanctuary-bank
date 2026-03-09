const { query } = require('./config/database');

async function completeDefaultData() {
  try {
    console.log('=== Adding Default Data ===\n');
    
    // Add default site settings
    console.log('Adding site settings...');
    const siteSettings = [
      ['site_name', 'Santuary Banking', 'Name of the banking platform', 'general', true],
      ['site_description', 'Modern Banking Solutions', 'Description of the platform', 'general', true],
      ['contact_email', 'support@santuary.com', 'Main contact email', 'contact', true],
      ['support_phone', '1-800-SANTUARY', 'Support phone number', 'contact', true],
      ['maintenance_mode', 'false', 'Whether site is in maintenance mode', 'system', false],
      ['max_login_attempts', '5', 'Maximum failed login attempts before lockout', 'security', false],
      ['session_timeout', '3600', 'Session timeout in seconds', 'security', false],
      ['allow_registration', 'true', 'Allow new user registration', 'user', false]
    ];
    
    for (const [key, value, description, category, isPublic] of siteSettings) {
      await query(`
        INSERT INTO site_settings (key, value, description, category, is_public)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (key) DO UPDATE SET
          value = EXCLUDED.value,
          description = EXCLUDED.description,
          category = EXCLUDED.category,
          is_public = EXCLUDED.is_public,
          updated_at = CURRENT_TIMESTAMP
      `, [key, value, description, category, isPublic]);
    }
    console.log('✅ Site settings added');
    
    // Add default banner
    console.log('Adding default banner...');
    await query(`
      INSERT INTO dashboard_banners (title, subtitle, cta_text, link_url, position, sort_order, is_active)
      VALUES ('Welcome to Santuary', 'Your trusted banking partner for modern financial solutions', 'Get Started', '/user/dashboard', 1, 1, true)
      ON CONFLICT DO NOTHING
    `);
    console.log('✅ Default banner added');
    
    // Add default announcement
    console.log('Adding default announcement...');
    await query(`
      INSERT INTO dashboard_announcements (title, message, type, is_active)
      VALUES ('System Update', 'We have launched new features to improve your banking experience.', 'info', true)
      ON CONFLICT DO NOTHING
    `);
    console.log('✅ Default announcement added');
    
    // Add default preferences for admin user
    console.log('Adding default preferences for admin user...');
    const adminUser = await query('SELECT id FROM users WHERE email = $1', ['admin@santuary.com']);
    
    if (adminUser.rows.length > 0) {
      const adminId = adminUser.rows[0].id;
      
      const defaultPreferences = [
        ['theme', 'light'],
        ['language', 'en'],
        ['timezone', 'UTC'],
        ['email_notifications', 'true'],
        ['login_alerts', 'true']
      ];
      
      for (const [key, value] of defaultPreferences) {
        await query(`
          INSERT INTO user_preferences (user_id, key, value)
          VALUES ($1, $2, $3)
          ON CONFLICT (user_id, key) DO NOTHING
        `, [adminId, key, value]);
      }
      
      // Add default dashboard preferences
      await query(`
        INSERT INTO user_dashboard_preferences (user_id, widget_layout, theme, dashboard_density)
        VALUES ($1, '{
          "widgets": [
            {"id": "account_summary", "position": {"x": 0, "y": 0, "w": 6, "h": 4}},
            {"id": "recent_activity", "position": {"x": 6, "y": 0, "w": 6, "h": 4}},
            {"id": "quick_actions", "position": {"x": 0, "y": 4, "w": 4, "h": 3}},
            {"id": "notifications", "position": {"x": 4, "y": 4, "w": 4, "h": 3}},
            {"id": "banners", "position": {"x": 8, "y": 4, "w": 4, "h": 3}}
          ]
        }'::jsonb, 'light', 'comfortable')
        ON CONFLICT (user_id) DO NOTHING
      `, [adminId]);
      
      // Add default security settings
      await query(`
        INSERT INTO user_security_settings (user_id, email_notifications, login_alerts)
        VALUES ($1, true, true)
        ON CONFLICT (user_id) DO NOTHING
      `, [adminId]);
      
      // Add default profile
      await query(`
        INSERT INTO user_profiles (user_id, phone, country, timezone, language)
        VALUES ($1, '', 'USA', 'UTC', 'en')
        ON CONFLICT (user_id) DO NOTHING
      `, [adminId]);
      
      console.log('✅ Default user data added for admin');
    }
    
    // Add some sample transactions for the admin user
    console.log('Adding sample transactions...');
    const sampleTransactions = [
      ['deposit', 1000.00, 'Initial deposit', 'system'],
      ['withdrawal', -100.00, 'ATM withdrawal', 'cash'],
      ['transfer', -50.00, 'Transfer to savings', 'internal'],
      ['payment', -25.00, 'Bill payment', 'utilities']
    ];
    
    for (const [type, amount, description, category] of sampleTransactions) {
      await query(`
        INSERT INTO transactions (type, amount, description, category, status, reference_number, created_at)
        VALUES ($1, $2, $3, $4, 'completed', $5, NOW() - INTERVAL '${Math.floor(Math.random() * 30)} days')
        ON CONFLICT (reference_number) DO NOTHING
      `, [type, amount, description, category, `TRX${Date.now()}${Math.floor(Math.random() * 1000)}`]);
    }
    console.log('✅ Sample transactions added');
    
    // Add sample notifications for the admin user
    console.log('Adding sample notifications...');
    const sampleNotifications = [
      ['welcome', 'Welcome to Santuary', 'Thank you for joining Santuary Banking! Your account is now active.', 'high'],
      ['security', 'Security Alert', 'A new login was detected from your device.', 'normal'],
      ['system', 'System Update', 'Our system has been updated with new features.', 'low']
    ];
    
    if (adminUser.rows.length > 0) {
      for (const [type, title, message, priority] of sampleNotifications) {
        await query(`
          INSERT INTO user_notifications (user_id, type, title, message, priority, is_read)
          VALUES ($1, $2, $3, $4, $5, false)
        `, [adminUser.rows[0].id, type, title, message, priority]);
      }
      console.log('✅ Sample notifications added');
    }
    
    // Final verification
    console.log('\n--- Final Data Verification ---');
    
    const settingsCount = await query('SELECT COUNT(*) as count FROM site_settings');
    console.log(`Site settings: ${settingsCount.rows[0].count}`);
    
    const bannersCount = await query('SELECT COUNT(*) as count FROM dashboard_banners WHERE is_active = true');
    console.log(`Active banners: ${bannersCount.rows[0].count}`);
    
    const announcementsCount = await query('SELECT COUNT(*) as count FROM dashboard_announcements WHERE is_active = true');
    console.log(`Active announcements: ${announcementsCount.rows[0].count}`);
    
    if (adminUser.rows.length > 0) {
      const prefsCount = await query('SELECT COUNT(*) as count FROM user_preferences WHERE user_id = $1', [adminUser.rows[0].id]);
      const notifCount = await query('SELECT COUNT(*) as count FROM user_notifications WHERE user_id = $1', [adminUser.rows[0].id]);
      
      console.log(`Admin user preferences: ${prefsCount.rows[0].count}`);
      console.log(`Admin notifications: ${notifCount.rows[0].count}`);
    }
    
    const transactionsCount = await query('SELECT COUNT(*) as count FROM transactions');
    console.log(`Total transactions: ${transactionsCount.rows[0].count}`);
    
    console.log('\n🎉 Default data addition complete!');
    console.log('\n=== System Ready ===');
    console.log('✅ Database: All tables created');
    console.log('✅ Data: Default data populated');
    console.log('✅ Admin: admin@santuary.com / admin123');
    console.log('✅ Backend: http://localhost:5000');
    console.log('✅ Frontend: http://localhost:3000');
    console.log('✅ User Dashboard: http://localhost:3000/user/dashboard');
    console.log('✅ Admin Dashboard: http://localhost:3000/admin/login');
    
    console.log('\n🚀 Your complete user dashboard system is ready for use!');
    
  } catch (error) {
    console.error('❌ Failed to add default data:', error.message);
    console.error(error.stack);
  }
}

completeDefaultData();
