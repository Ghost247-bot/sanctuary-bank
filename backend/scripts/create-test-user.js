const bcrypt = require('bcryptjs');
const { query } = require('../config/database');

async function createTestUser() {
  try {
    console.log('🔧 Creating test user for endpoint verification...\n');

    const email = 'test@sanctuary.bank';
    const password = 'Test123!@#';
    const hashedPassword = await bcrypt.hash(password, 10);

    // Check if user already exists
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);
    
    if (existingUser.rows.length > 0) {
      console.log(`✅ Test user already exists: ${email}`);
      console.log(`   User ID: ${existingUser.rows[0].id}`);
      console.log(`   Password: ${password}\n`);
      
      // Update password in case it changed
      await query('UPDATE users SET password_hash = $1 WHERE email = $2', [hashedPassword, email]);
      console.log('✅ Password updated\n');
      
      return existingUser.rows[0].id;
    }

    // Create new test user
    const userResult = await query(`
      INSERT INTO users (
        email, password_hash, first_name, last_name, 
        is_verified, is_active, kyc_status, account_status
      )
      VALUES ($1, $2, $3, $4, true, true, 'verified', 'active')
      RETURNING id
    `, [email, hashedPassword, 'Test', 'User']);

    const userId = userResult.rows[0].id;
    console.log(`✅ Test user created: ${email}`);
    console.log(`   User ID: ${userId}`);
    console.log(`   Password: ${password}\n`);

    // Get a valid account type ID
    const accountTypeResult = await query(`
      SELECT id FROM account_types WHERE code = 'checking' LIMIT 1
    `);
    
    if (accountTypeResult.rows.length === 0) {
      console.log('⚠️  No account types found, creating default checking type...');
      const newTypeResult = await query(`
        INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee)
        VALUES ('Checking Account', 'checking', 'Standard checking account', 0.0000, 0.00, 0.00)
        RETURNING id
      `);
      var accountTypeId = newTypeResult.rows[0].id;
    } else {
      var accountTypeId = accountTypeResult.rows[0].id;
    }

    // Create a test account for the user
    const accountResult = await query(`
      INSERT INTO accounts (
        user_id, account_type_id, account_number, balance, available_balance, status
      )
      VALUES ($1, $2, $3, 5000.00, 5000.00, 'active')
      RETURNING id, account_number
    `, [userId, accountTypeId, `ACC${Date.now()}`]);

    console.log(`✅ Test account created: ${accountResult.rows[0].account_number}`);
    console.log(`   Account ID: ${accountResult.rows[0].id}`);
    console.log(`   Balance: $5,000.00\n`);

    // Assign user role
    const roleResult = await query(`SELECT id FROM roles WHERE name = 'user' LIMIT 1`);
    if (roleResult.rows.length > 0) {
      await query(`
        INSERT INTO user_roles (user_id, role_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id, role_id) DO NOTHING
      `, [userId, roleResult.rows[0].id]);
      console.log('✅ User role assigned\n');
    }

    console.log('═══════════════════════════════════════════════════════════');
    console.log('✅ Test user setup complete!');
    console.log('   You can now run: node scripts/test-endpoints.js');
    console.log('═══════════════════════════════════════════════════════════');

    return userId;

  } catch (error) {
    console.error('❌ Error creating test user:', error.message);
    console.error(error.stack);
  } finally {
    process.exit(0);
  }
}

createTestUser();
