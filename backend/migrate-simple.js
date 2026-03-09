const { query } = require('./config/database');

async function runMigrations() {
  try {
    console.log('=== Running Database Migrations ===\n');
    
    // Check existing columns in users table
    const columnsResult = await query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      ORDER BY column_name
    `);
    
    const existingColumns = columnsResult.rows.map(row => row.column_name);
    console.log('Existing columns in users table:', existingColumns);
    
    // Add missing columns to users table
    const columnsToAdd = [
      { name: 'account_status', sql: "VARCHAR(20) DEFAULT 'active' CHECK (account_status IN ('active', 'suspended'))" },
      { name: 'last_login', sql: "TIMESTAMP" },
      { name: 'force_password_reset', sql: "BOOLEAN DEFAULT FALSE" },
      { name: 'avatar_url', sql: "VARCHAR(500)" }
    ];
    
    for (const column of columnsToAdd) {
      if (!existingColumns.includes(column.name)) {
        console.log(`Adding column: ${column.name}`);
        await query(`ALTER TABLE users ADD COLUMN ${column.name} ${column.sql}`);
        console.log(`✅ Added ${column.name}`);
      } else {
        console.log(`⏭️  Column ${column.name} already exists`);
      }
    }
    
    // Create admin tables
    const adminTables = [
      {
        name: 'contact_messages',
        sql: `
          CREATE TABLE IF NOT EXISTS contact_messages (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            subject VARCHAR(500) NOT NULL,
            message TEXT NOT NULL,
            status VARCHAR(20) DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'newsletter_subscribers',
        sql: `
          CREATE TABLE IF NOT EXISTS newsletter_subscribers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) UNIQUE NOT NULL,
            status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
            subscribed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            unsubscribed_at TIMESTAMP
          )
        `
      },
      {
        name: 'dashboard_banners',
        sql: `
          CREATE TABLE IF NOT EXISTS dashboard_banners (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            title VARCHAR(255) NOT NULL,
            subtitle TEXT,
            image_url VARCHAR(500),
            cta_text VARCHAR(200),
            link_url VARCHAR(500),
            position INTEGER DEFAULT 1,
            sort_order INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT TRUE,
            start_date TIMESTAMP,
            end_date TIMESTAMP,
            created_by UUID REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'site_settings',
        sql: `
          CREATE TABLE IF NOT EXISTS site_settings (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            key VARCHAR(100) UNIQUE NOT NULL,
            value TEXT,
            description TEXT,
            category VARCHAR(50) DEFAULT 'general',
            is_public BOOLEAN DEFAULT FALSE,
            updated_by UUID REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'admin_activity_logs',
        sql: `
          CREATE TABLE IF NOT EXISTS admin_activity_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            admin_user_id UUID NOT NULL REFERENCES users(id),
            action VARCHAR(100) NOT NULL,
            entity_type VARCHAR(50),
            entity_id UUID,
            details JSONB,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'dashboard_announcements',
        sql: `
          CREATE TABLE IF NOT EXISTS dashboard_announcements (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            title VARCHAR(255) NOT NULL,
            message TEXT NOT NULL,
            type VARCHAR(50) DEFAULT 'info' CHECK (type IN ('info', 'warning', 'error', 'success')),
            is_active BOOLEAN DEFAULT TRUE,
            start_date TIMESTAMP,
            end_date TIMESTAMP,
            created_by UUID REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      }
    ];
    
    console.log('\n--- Creating Admin Tables ---');
    for (const table of adminTables) {
      console.log(`Creating table: ${table.name}`);
      await query(table.sql);
      console.log(`✅ Created ${table.name}`);
    }
    
    // Create user dashboard tables
    const userTables = [
      {
        name: 'user_profiles',
        sql: `
          CREATE TABLE IF NOT EXISTS user_profiles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            bio TEXT,
            avatar_url VARCHAR(500),
            phone VARCHAR(20),
            address_line1 TEXT,
            address_line2 TEXT,
            city VARCHAR(100),
            state VARCHAR(50),
            zip_code VARCHAR(10),
            country VARCHAR(50) DEFAULT 'USA',
            timezone VARCHAR(50) DEFAULT 'UTC',
            language VARCHAR(10) DEFAULT 'en',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id)
          )
        `
      },
      {
        name: 'user_notifications',
        sql: `
          CREATE TABLE IF NOT EXISTS user_notifications (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            type VARCHAR(50) NOT NULL,
            title VARCHAR(255),
            message TEXT NOT NULL,
            action_url VARCHAR(500),
            is_read BOOLEAN DEFAULT FALSE,
            priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
            metadata JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'user_activity_logs',
        sql: `
          CREATE TABLE IF NOT EXISTS user_activity_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action VARCHAR(100) NOT NULL,
            entity_type VARCHAR(50),
            entity_id UUID,
            metadata JSONB,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'user_preferences',
        sql: `
          CREATE TABLE IF NOT EXISTS user_preferences (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            key VARCHAR(100) NOT NULL,
            value TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, key)
          )
        `
      },
      {
        name: 'user_sessions',
        sql: `
          CREATE TABLE IF NOT EXISTS user_sessions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            session_token VARCHAR(500) NOT NULL UNIQUE,
            refresh_token VARCHAR(500) UNIQUE,
            ip_address INET,
            user_agent TEXT,
            is_active BOOLEAN DEFAULT TRUE,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_accessed TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `
      },
      {
        name: 'user_security_settings',
        sql: `
          CREATE TABLE IF NOT EXISTS user_security_settings (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            two_factor_enabled BOOLEAN DEFAULT FALSE,
            two_factor_secret VARCHAR(100),
            backup_codes TEXT[],
            email_notifications BOOLEAN DEFAULT TRUE,
            sms_notifications BOOLEAN DEFAULT FALSE,
            login_alerts BOOLEAN DEFAULT TRUE,
            password_change_required BOOLEAN DEFAULT FALSE,
            last_password_change TIMESTAMP,
            failed_login_attempts INTEGER DEFAULT 0,
            locked_until TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id)
          )
        `
      },
      {
        name: 'user_dashboard_preferences',
        sql: `
          CREATE TABLE IF NOT EXISTS user_dashboard_preferences (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            widget_layout JSONB,
            hidden_widgets TEXT[],
            theme VARCHAR(50) DEFAULT 'light',
            dashboard_density VARCHAR(20) DEFAULT 'comfortable' CHECK (dashboard_density IN ('compact', 'comfortable', 'spacious')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id)
          )
        `
      }
    ];
    
    console.log('\n--- Creating User Dashboard Tables ---');
    for (const table of userTables) {
      console.log(`Creating table: ${table.name}`);
      await query(table.sql);
      console.log(`✅ Created ${table.name}`);
    }
    
    // Create indexes
    console.log('\n--- Creating Indexes ---');
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON user_notifications(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON user_notifications(is_read)',
      'CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON user_notifications(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_user_id ON user_activity_logs(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_created_at ON user_activity_logs(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_user_activity_logs_action ON user_activity_logs(action)',
      'CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_preferences_key ON user_preferences(key)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_session_token ON user_sessions(session_token)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at)',
      'CREATE INDEX IF NOT EXISTS idx_user_security_settings_user_id ON user_security_settings(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_dashboard_preferences_user_id ON user_dashboard_preferences(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_dashboard_banners_is_active ON dashboard_banners(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_dashboard_announcements_is_active ON dashboard_announcements(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin_user_id ON admin_activity_logs(admin_user_id)',
      'CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON admin_activity_logs(created_at DESC)'
    ];
    
    for (const indexSql of indexes) {
      await query(indexSql);
    }
    console.log('✅ All indexes created');
    
    // Insert default data
    console.log('\n--- Inserting Default Data ---');
    
    // Default site settings
    const defaultSettings = [
      ['site_name', 'Santuary Banking', 'Name of the banking platform', 'general', true],
      ['site_description', 'Modern Banking Solutions', 'Description of the platform', 'general', true],
      ['contact_email', 'support@santuary.com', 'Main contact email', 'contact', true],
      ['maintenance_mode', 'false', 'Whether the site is in maintenance mode', 'system', false]
    ];
    
    for (const [key, value, description, category, isPublic] of defaultSettings) {
      await query(`
        INSERT INTO site_settings (key, value, description, category, is_public)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (key) DO NOTHING
      `, [key, value, description, category, isPublic]);
    }
    
    // Default banner
    await query(`
      INSERT INTO dashboard_banners (title, subtitle, image_url, cta_text, link_url, position, sort_order, is_active)
      VALUES ('Welcome to Santuary', 'Your trusted banking partner', null, 'Get Started', '/user/dashboard', 1, 1, true)
      ON CONFLICT DO NOTHING
    `);
    
    // Default announcement
    await query(`
      INSERT INTO dashboard_announcements (title, message, type, is_active)
      VALUES ('System Update', 'We have launched new features to improve your banking experience.', 'info', true)
      ON CONFLICT DO NOTHING
    `);
    
    console.log('✅ Default data inserted');
    
    // Final check
    const finalTables = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log('\n=== Migration Complete ===');
    console.log(`Total tables: ${finalTables.rows.length}`);
    console.log('All tables:', finalTables.rows.map(row => row.table_name));
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error.stack);
  }
}

runMigrations();
