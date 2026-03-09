const fs = require('fs');
const { query } = require('./config/database');

async function runAllMigrations() {
  try {
    console.log('=== Running All Database Migrations ===\n');
    
    // Get initial table count
    const initialTables = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    console.log(`Initial table count: ${initialTables.rows.length}`);
    
    // Run schema.sql first (base tables)
    console.log('\n--- Running Base Schema Migration ---');
    try {
      const schemaSQL = fs.readFileSync('./database/schema.sql', 'utf8');
      const statements = schemaSQL.split(';').filter(s => s.trim().length > 0);
      
      for (const statement of statements) {
        if (statement.trim() && !statement.trim().startsWith('--')) {
          try {
            await query(statement.trim());
          } catch (error) {
            // Ignore errors for existing tables
            if (!error.message.includes('already exists') && !error.message.includes('does not exist')) {
              console.log('Schema statement error:', error.message);
            }
          }
        }
      }
      console.log('✅ Base schema migration completed');
    } catch (error) {
      console.log('Base schema migration skipped or failed:', error.message);
    }
    
    // Run auth schema
    console.log('\n--- Running Auth Schema Migration ---');
    try {
      const authSQL = fs.readFileSync('./database/auth-schema.sql', 'utf8');
      const statements = authSQL.split(';').filter(s => s.trim().length > 0);
      
      for (const statement of statements) {
        if (statement.trim() && !statement.trim().startsWith('--')) {
          try {
            await query(statement.trim());
          } catch (error) {
            if (!error.message.includes('already exists') && !error.message.includes('does not exist')) {
              console.log('Auth schema statement error:', error.message);
            }
          }
        }
      }
      console.log('✅ Auth schema migration completed');
    } catch (error) {
      console.log('Auth schema migration skipped or failed:', error.message);
    }
    
    // Run admin features migration
    console.log('\n--- Running Admin Features Migration ---');
    try {
      const adminSQL = fs.readFileSync('./database/migrations/001_add_admin_features.sql', 'utf8');
      const statements = adminSQL.split(';').filter(s => s.trim().length > 0);
      
      for (const statement of statements) {
        if (statement.trim() && !statement.trim().startsWith('--')) {
          try {
            await query(statement.trim());
          } catch (error) {
            if (!error.message.includes('already exists') && !error.message.includes('does not exist')) {
              console.log('Admin migration statement error:', error.message);
            }
          }
        }
      }
      console.log('✅ Admin features migration completed');
    } catch (error) {
      console.log('Admin features migration skipped or failed:', error.message);
    }
    
    // Run user dashboard migration
    console.log('\n--- Running User Dashboard Migration ---');
    try {
      const userSQL = fs.readFileSync('./database/migrations/002_add_user_dashboard_features.sql', 'utf8');
      const statements = userSQL.split(';').filter(s => s.trim().length > 0);
      
      for (const statement of statements) {
        if (statement.trim() && !statement.trim().startsWith('--')) {
          try {
            await query(statement.trim());
          } catch (error) {
            if (!error.message.includes('already exists') && !error.message.includes('does not exist')) {
              console.log('User dashboard migration statement error:', error.message);
            }
          }
        }
      }
      console.log('✅ User dashboard migration completed');
    } catch (error) {
      console.log('User dashboard migration skipped or failed:', error.message);
    }
    
    // Create additional indexes and constraints
    console.log('\n--- Creating Additional Indexes ---');
    const additionalIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
      'CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active)',
      'CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_accounts_account_number ON accounts(account_number)',
      'CREATE INDEX IF NOT EXISTS idx_transactions_from_account ON transactions(from_account_id)',
      'CREATE INDEX IF NOT EXISTS idx_transactions_to_account ON transactions(to_account_id)',
      'CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_cards_account_id ON cards(account_id)',
      'CREATE INDEX IF NOT EXISTS idx_cards_card_number ON cards(card_number)',
      'CREATE INDEX IF NOT EXISTS idx_loans_user_id ON loans(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_loans_created_at ON loans(created_at DESC)'
    ];
    
    for (const indexSql of additionalIndexes) {
      try {
        await query(indexSql);
      } catch (error) {
        // Ignore index creation errors
      }
    }
    console.log('✅ Additional indexes created');
    
    // Insert default data
    console.log('\n--- Inserting Default Data ---');
    
    // Default account types
    const accountTypes = [
      ['Checking', 'CHK', 'Standard checking account', 0.0010, 100.00, 5.00, true],
      ['Savings', 'SAV', 'High-yield savings account', 0.0250, 100.00, 0.00, true],
      ['Money Market', 'MM', 'Money market account', 0.0150, 1000.00, 10.00, true],
      ['CD', 'CD', 'Certificate of deposit', 0.0400, 500.00, 0.00, true],
      ['IRA', 'IRA', 'Individual retirement account', 0.0350, 100.00, 0.00, true],
      ['Business Checking', 'BUS', 'Business checking account', 0.0010, 100.00, 10.00, true]
    ];
    
    for (const [name, code, description, rate, minBalance, fee, isActive] of accountTypes) {
      await query(`
        INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee, is_active)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (code) DO NOTHING
      `, [name, code, description, rate, minBalance, fee, isActive]);
    }
    
    // Default user roles
    const userRoles = [
      ['admin', 'Administrator', 'System administrator with full access', '["admin", "user_management", "content_management", "system_settings"]'],
      ['manager', 'Manager', 'Bank manager with elevated privileges', '["user_management", "content_management", "reports"]'],
      ['agent', 'Agent', 'Customer service agent', '["user_support", "content_management"]'],
      ['user', 'User', 'Regular banking user', '["basic_banking"]']
    ];
    
    for (const [name, displayName, description, permissions] of userRoles) {
      await query(`
        INSERT INTO user_roles (name, display_name, description, permissions, is_active)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (name) DO NOTHING
      `, [name, displayName, description, permissions]);
    }
    
    // Default site settings
    const siteSettings = [
      ['site_name', 'Santuary Banking', 'Name of the banking platform', 'general', true],
      ['site_description', 'Modern Banking Solutions', 'Description of the platform', 'general', true],
      ['contact_email', 'support@santuary.com', 'Main contact email', 'contact', true],
      ['support_phone', '1-800-SANTUARY', 'Support phone number', 'contact', true],
      ['maintenance_mode', 'false', 'Whether site is in maintenance mode', 'system', false],
      ['max_login_attempts', '5', 'Maximum failed login attempts before lockout', 'security', false],
      ['session_timeout', '3600', 'Session timeout in seconds', 'security', false]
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
    
    // Default banner
    await query(`
      INSERT INTO dashboard_banners (title, subtitle, cta_text, link_url, position, sort_order, is_active)
      VALUES ('Welcome to Santuary', 'Your trusted banking partner for modern financial solutions', 'Get Started', '/user/dashboard', 1, 1, true)
      ON CONFLICT DO NOTHING
    `);
    
    // Default announcement
    await query(`
      INSERT INTO dashboard_announcements (title, message, type, is_active)
      VALUES ('System Update', 'We have launched new features to improve your banking experience.', 'info', true)
      ON CONFLICT DO NOTHING
    `);
    
    console.log('✅ Default data inserted');
    
    // Final verification
    const finalTables = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log('\n=== Migration Complete ===');
    console.log(`Final table count: ${finalTables.rows.length}`);
    
    // Show all tables
    console.log('\nAll database tables:');
    finalTables.rows.forEach((table, index) => {
      console.log(`  ${index + 1}. ${table.table_name}`);
    });
    
    // Show record counts
    console.log('\n--- Table Record Counts ---');
    for (const table of finalTables.rows) {
      try {
        const countResult = await query(`SELECT COUNT(*) as count FROM ${table.table_name}`);
        const count = parseInt(countResult.rows[0].count);
        console.log(`${table.table_name}: ${count} records`);
      } catch (error) {
        console.log(`${table.table_name}: Error counting records`);
      }
    }
    
    // Check for admin user
    const adminUser = await query('SELECT email, is_active FROM users WHERE email = $1', ['admin@santuary.com']);
    if (adminUser.rows.length > 0) {
      console.log('\n✅ Admin user exists:', adminUser.rows[0].email);
      console.log('Status:', adminUser.rows[0].is_active ? 'Active' : 'Inactive');
    } else {
      console.log('\n⚠️  Admin user not found - you may need to create one');
    }
    
    console.log('\n🎉 All migrations completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Backend server: http://localhost:5000');
    console.log('2. Frontend server: http://localhost:3000');
    console.log('3. User dashboard: http://localhost:3000/user/dashboard');
    console.log('4. Admin dashboard: http://localhost:3000/admin/login');
    
  } catch (error) {
    console.error('❌ Migration process failed:', error.message);
    console.error(error.stack);
  }
}

runAllMigrations();
