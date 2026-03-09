const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  connectionTimeoutMillis: 30000,
  query_timeout: 30000
});

// Create migrations table if it doesn't exist
async function createMigrationsTable() {
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
  
  await pool.query(createTableSQL);
  console.log('✅ Migrations table ready');
}

// Get executed migrations
async function getExecutedMigrations() {
  const result = await pool.query('SELECT filename FROM migrations ORDER BY filename');
  return result.rows.map(row => row.filename);
}

// Get all migration files
function getMigrationFiles() {
  const migrationsDir = path.join(__dirname, '../database/migrations');
  
  if (!fs.existsSync(migrationsDir)) {
    console.log('📁 Creating migrations directory...');
    fs.mkdirSync(migrationsDir, { recursive: true });
    return [];
  }
  
  const files = fs.readdirSync(migrationsDir)
    .filter(file => file.endsWith('.sql'))
    .sort();
  
  return files;
}

// Execute a migration file
async function executeMigration(filename) {
  const filePath = path.join(__dirname, '../database/migrations', filename);
  const migrationSQL = fs.readFileSync(filePath, 'utf8');
  
  console.log(`🔄 Executing migration: ${filename}`);
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    // Record the migration
    await client.query(
      'INSERT INTO migrations (filename) VALUES ($1)',
      [filename]
    );
    
    await client.query('COMMIT');
    console.log(`✅ Migration completed: ${filename}`);
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`❌ Migration failed: ${filename}`, error);
    throw error;
  } finally {
    client.release();
  }
}

// Main migration runner
async function runMigrations() {
  try {
    console.log('🚀 Starting migration process...');
    
    // Create migrations table
    await createMigrationsTable();
    
    // Get executed and pending migrations
    const executedMigrations = await getExecutedMigrations();
    const allMigrationFiles = getMigrationFiles();
    
    const pendingMigrations = allMigrationFiles.filter(
      file => !executedMigrations.includes(file)
    );
    
    if (pendingMigrations.length === 0) {
      console.log('✅ No pending migrations. Database is up to date!');
      return;
    }
    
    console.log(`📋 Found ${pendingMigrations.length} pending migration(s):`);
    pendingMigrations.forEach(file => console.log(`   - ${file}`));
    
    // Execute pending migrations
    for (const migration of pendingMigrations) {
      await executeMigration(migration);
    }
    
    console.log('🎉 All migrations completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration process failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Get migration status
async function getMigrationStatus() {
  try {
    await createMigrationsTable();
    
    const executedMigrations = await getExecutedMigrations();
    const allMigrationFiles = getMigrationFiles();
    const pendingMigrations = allMigrationFiles.filter(
      file => !executedMigrations.includes(file)
    );
    
    console.log('\n📊 Migration Status:');
    console.log(`Total migration files: ${allMigrationFiles.length}`);
    console.log(`Executed migrations: ${executedMigrations.length}`);
    console.log(`Pending migrations: ${pendingMigrations.length}`);
    
    if (pendingMigrations.length > 0) {
      console.log('\n⏳ Pending migrations:');
      pendingMigrations.forEach(file => console.log(`   - ${file}`));
    }
    
    if (executedMigrations.length > 0) {
      console.log('\n✅ Executed migrations:');
      executedMigrations.forEach(file => console.log(`   - ${file}`));
    }
    
  } catch (error) {
    console.error('❌ Failed to get migration status:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Command line interface
const command = process.argv[2];

if (command === 'status') {
  getMigrationStatus();
} else if (command === 'run' || !command) {
  runMigrations();
} else {
  console.log('Usage:');
  console.log('  node run-migrations.js [run|status]');
  console.log('  run   - Run all pending migrations (default)');
  console.log('  status - Show migration status');
  process.exit(1);
}

module.exports = { runMigrations, getMigrationStatus };
