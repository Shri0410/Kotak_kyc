const axios = require("axios");

async function testKYC() {
  const API_BASE = "http://localhost:5000/api";

  console.log("🧪 Testing KYC System...\n");

  try {
    // 1. Test backend connection
    console.log("1. Testing backend connection...");
    const testResponse = await axios.get(`${API_BASE}/test`);
    console.log("✅ Backend connected:", testResponse.data.message);

    // 2. Test KYC admin login
    console.log("\n2. Testing KYC admin login...");
    const loginResponse = await axios.post(`${API_BASE}/kyc-admin/login`, {
      email: "admin@kotakbank.com",
      password: "admin123",
    });
    console.log("✅ KYC Admin login successful");

    // 3. Test KYC applications endpoint
    console.log("\n3. Testing KYC applications endpoint...");
    const kycResponse = await axios.get(`${API_BASE}/kyc-applications`, {
      headers: { Authorization: `Bearer ${loginResponse.data.token}` },
    });
    console.log("✅ KYC applications endpoint working");
    console.log("   Total applications:", kycResponse.data.total);

    console.log("\n🎉 KYC System is working correctly!");
  } catch (error) {
    console.error("\n💥 Test failed:");
    if (error.response) {
      console.log("Status:", error.response.status);
      console.log("Message:", error.response.data?.message);
    } else if (error.request) {
      console.log("No response from server. Is backend running?");
    } else {
      console.log("Error:", error.message);
    }
  }
}

testKYC();
