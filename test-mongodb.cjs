
(async () => {
  const { config } = await import("dotenv");
  const { MongoClient } = await import("mongodb");
  config();

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const client = new MongoClient(process.env.DATABASE_URL, {
    serverSelectionTimeoutMS: 15000
  });

  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("SUCCESS: MongoDB connected.");
  } finally {
    await client.close();
  }
})().catch((error) => {
  console.error("FAILED:", error.message);
  process.exitCode = 1;
});
