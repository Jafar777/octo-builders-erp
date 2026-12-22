import mongoose from "mongoose";

// Live locations (CEO change request #61): each employee's latest position, sent by
// their browser while they have the dashboard open (components/erp/location/
// LocationBeacon.jsx). One document per person, overwritten on every update — no history.
// `status`: "ok" (a position), "denied" (they blocked location in the browser) or
// "unavailable" (the device couldn't find one).
const UserLocationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    status: { type: String, enum: ["ok", "denied", "unavailable"], default: "ok" },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    accuracy: { type: Number, default: null }, // metres
    speed: { type: Number, default: null }, // m/s
    heading: { type: Number, default: null },
    // When the browser measured it (fix time), and when it reached the server.
    at: { type: Date, default: null },
    seenAt: { type: Date, default: Date.now },
    device: { type: String, default: "" }, // "phone" | "computer"
  },
  { timestamps: false }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.UserLocation) mongoose.deleteModel("UserLocation");

export default mongoose.models.UserLocation || mongoose.model("UserLocation", UserLocationSchema);
