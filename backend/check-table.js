const { query } = require('./config/database');

async function checkTable() {
  try {
    const result = await query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'user_sessions' 
      ORDER BY column_name
    `);
    console.log('user_sessions columns:', result.rows);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkTable();
