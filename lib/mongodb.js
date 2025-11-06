import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error("MONGO_URI is missing");
}

let isConnected = false;

const connectDB = async () => {
  if (isConnected) return;

  const db = await mongoose.connect(MONGO_URI, {
    dbName: "hospital_db"
  });

  isConnected = db.connections[0].readyState;
  console.log("✅ MongoDB connected");
};

export default connectDB;
