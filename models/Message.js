import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const MessageSchema = new mongoose.Schema(
  {
    conversation: { type: ObjectId, ref: "Conversation", required: true },
    sender: { type: ObjectId, ref: "User", default: null }, // null for system messages
    text: { type: String, default: "" },
    attachments: [
      new mongoose.Schema(
        // An uploaded file (url, deleted with the message after 24 h), or a file / folder
        // shared from the company file server (vol + path: stays on the server).
        { url: String, name: String, mime: String, size: Number, vol: String, path: String, dir: Boolean },
        { _id: false }
      ),
    ],
    replyTo: { type: ObjectId, ref: "Message", default: null },
    mentions: [{ type: ObjectId, ref: "User" }],
    system: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    // Deleted messages are hidden from members but kept for management review.
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

MessageSchema.index({ conversation: 1, createdAt: -1 });

// Messages are kept with no time limit (CEO request #60; they used to be removed after
// 24 hours by a TTL index, dropped from the database when this went live). Senders
// edit or delete their own; a conversation can be downloaded (…/export).

export default mongoose.models.Message || mongoose.model("Message", MessageSchema);
