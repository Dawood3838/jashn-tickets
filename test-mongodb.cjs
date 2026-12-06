require("dotenv").config();
const { MongoClient } = require("mongodb");

(async () => {
  const client = new MongoClient(process.env.DATABASE_URL, {
    serverSelectionTimeoutMS: 15000
  });

  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("SUCCESS: MongoDB Node.js driver connected and pinged Atlas.");
  } catch (error) {
    console.error("FAILED:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
})();
