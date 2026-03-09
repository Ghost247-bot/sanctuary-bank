const fetch = require('node-fetch');

async function testAPI() {
  try {
    console.log('=== Testing API Endpoints ===\n');
    
    // Test admin login
    console.log('Testing admin login...');
    const loginResponse = await fetch('http://localhost:5000/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@santuary.com',
        password: 'admin123'
      })
    });
    
    if (loginResponse.ok) {
      const loginData = await loginResponse.json();
      console.log('✅ Admin login successful');
      console.log('Admin token:', loginData.data.token.substring(0, 20) + '...');
      
      const adminToken = loginData.data.token;
      
      // Test admin dashboard
      console.log('\nTesting admin dashboard API...');
      const dashboardResponse = await fetch('http://localhost:5000/api/admin/dashboard/summary', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      
      if (dashboardResponse.ok) {
        const dashboardData = await dashboardResponse.json();
        console.log('✅ Admin dashboard API working');
        console.log('Dashboard data keys:', Object.keys(dashboardData.data));
      } else {
        console.log('❌ Admin dashboard API failed');
      }
      
      // Test public banners
      console.log('\nTesting public banners API...');
      const bannersResponse = await fetch('http://localhost:5000/api/dashboard/banners');
      
      if (bannersResponse.ok) {
        const bannersData = await bannersResponse.json();
        console.log('✅ Public banners API working');
        console.log('Banners count:', bannersData.data?.length || 0);
      } else {
        console.log('❌ Public banners API failed');
      }
      
      // Test public announcements
      console.log('\nTesting public announcements API...');
      const announcementsResponse = await fetch('http://localhost:5000/api/dashboard/announcements');
      
      if (announcementsResponse.ok) {
        const announcementsData = await announcementsResponse.json();
        console.log('✅ Public announcements API working');
        console.log('Announcements count:', announcementsData.data?.length || 0);
      } else {
        console.log('❌ Public announcements API failed');
      }
      
    } else {
      console.log('❌ Admin login failed');
      const errorData = await loginResponse.text();
      console.log('Login error:', errorData);
    }
    
    console.log('\n=== API Testing Complete ===');
    
  } catch (error) {
    console.error('❌ API testing failed:', error.message);
  }
}

testAPI();
