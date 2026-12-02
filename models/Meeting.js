import mongoose from "mongoose";
import { ATTACHMENT_SCHEMA, MEETING_KINDS, MEETING_STATUSES } from "@/lib/office";

const { ObjectId } = mongoose.Schema.Types;

// A meeting the office organises (internal or with a client): when, where, who, the
// agenda, the minutes and the decisions — each decision can become a tracked office item.
const MeetingSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: MEETING_KINDS, default: "internal" },
    title: { type: String, required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    place: { type: String, default: "" }, // a room, an address or an online link
    participants: [{ type: ObjectId, ref: "User" }],
    guests: { type: String, default: "" }, // people from outside, by name
    client: { type: ObjectId, ref: "Client", default: null },
    project: { type: ObjectId, ref: "WorkProject", default: null },
    agenda: { type: String, default: "" },
    minutes: { type: String, default: "" },
    minutesAt: { type: Date, default: null },
    decisions: [
      new mongoose.Schema(
        {
          text: { type: String, required: true },
          owner: { type: ObjectId, ref: "User", default: null },
          due: { type: Date, default: null },
          item: { type: ObjectId, ref: "OfficeItem", default: null },
          // What the decision became (CEO change request #11): a tracked office item, a
          // task in the owner's list, or a reminder sent to the owner on its day.
          as: { type: String, enum: ["item", "task", "reminder"], default: "item" },
          task: { type: ObjectId, ref: "Task", default: null },
          reminded: { type: Boolean, default: false },
        },
        { _id: true }
      ),
    ],
    status: { type: String, enum: MEETING_STATUSES, default: "scheduled" },
    // Files, pictures, voice notes and links (lib/office.js cleanAttachments).
    attachments: ATTACHMENT_SCHEMA,
    organizer: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

MeetingSchema.index({ start: 1 });
MeetingSchema.index({ participants: 1, start: 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.Meeting) mongoose.deleteModel("Meeting");
export default mongoose.models.Meeting || mongoose.model("Meeting", MeetingSchema);
