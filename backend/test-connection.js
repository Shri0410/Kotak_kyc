const axios = require("axios");

async function testConnection() {
  const baseURL = "http://localhost:5000";

  console.log("🔍 Testing backend connection...\n");

  try {
    // Test 1: Basic connection
    console.log("1. Testing server connection...");
    const testResponse = await axios.get(`${baseURL}/test`);
    console.log("✅ SUCCESS:", testResponse.data.message);

    // Test 2: Health check
    console.log("\n2. Testing health endpoint...");
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log("✅ SUCCESS:", healthResponse.data.status);

    // Test 3: Test registration
    console.log("\n3. Testing registration endpoint...");
    const registerData = {
      name: "Test User",
      email: `test${Date.now()}@example.com`,
      password: "test123",
    };

    const registerResponse = await axios.post(
      `${baseURL}/register`,
      registerData
    );
    console.log("✅ SUCCESS:", registerResponse.data.message);

    console.log("\n🎉 ALL TESTS PASSED! Backend is working correctly.");
  } catch (error) {
    console.error("\n💥 TEST FAILED!");

    if (error.code === "ECONNREFUSED") {
      console.log("❌ Cannot connect to backend server");
      console.log("💡 Make sure:");
      console.log("   - Backend is running on port 5000");
      console.log("   - No other applications are using port 5000");
      console.log("   - Firewall is not blocking the connection");
    } else if (error.response) {
      console.log("❌ Server responded with error:", error.response.status);
      console.log("Message:", error.response.data);
    } else {
      console.log("❌ Unknown error:", error.message);
    }
  }
}

testConnection();
