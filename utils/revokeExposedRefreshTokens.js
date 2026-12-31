/* eslint-disable no-console */
import "dotenv/config";
import mongoose from "mongoose";
import { Order, User } from "../models/index.js";

const execute = process.argv.includes("--execute");

try {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await mongoose.connect(process.env.MONGODB_URI);
  const managers = await Order.distinct("manager");
  const filter = {
    _id: { $in: managers.filter(Boolean) },
    refreshToken: { $exists: true, $nin: [null, ""] },
  };
  if (execute) {
    const result = await User.updateMany(filter, {
      $unset: { refreshToken: 1 },
    });
    console.log(
      `Revoked refresh tokens for ${result.modifiedCount} exposed order managers.`,
    );
  } else {
    const count = await User.countDocuments(filter);
    console.log(
      `${count} exposed order managers have refresh tokens. Use --execute to revoke.`,
    );
  }
} finally {
  await mongoose.disconnect();
}
