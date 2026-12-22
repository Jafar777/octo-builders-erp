import mongoose from "mongoose";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import User from "@/models/User";
import Department from "@/models/Department";
import Role from "@/models/Role";
import { hasPermission } from "@/lib/currentUser";
import { publish, userChannel } from "@/lib/realtime/server";
import { deleteFilesOlderThan } from "@/lib/storage";
import { CHAT_UPLOAD_FOLDER } from "@/lib/uploadFile";
import { inDepartments, outsideRoleKeys, userDepartments } from "@/lib/scope";

export const MESSAGE_MAX_LENGTH = 4000;

const idStr = (v) => (v ? v.toString() : null);

// Active employees with a real role — the people who take part in messaging.
// Not the restricted roles (the general manager): they only have their own conversations.
export async function staffFilter() {
  return { status: "active", role: { $nin: await outsideRoleKeys() } };
}

export function directKeyFor(a, b) {
  return [String(a), String(b)].sort().join(":");
}

// Who may review (read) other people's conversations, on the Messages page:
// "all" — company-wide (the CEO), everyone's; "department" — the chats of the
// departments they belong to or head; null — nobody else. Needs messages.review.
export function messageReviewScope(user) {
  if (!user?.isStaff || user.limited || !hasPermission(user, "messages.review")) return null;
  if (user.scope === "all") return "all";
  if (user.scope === "department" && userDepartments(user).length) return "department";
  return null;
}

// "member", "review" (management reading someone else's chat) or null.
export async function conversationAccess(user, conversation) {
  if (!user?.isStaff || !conversation) return null;
  if (conversation.members.some((m) => idStr(m) === user.id)) return "member";
  const reviewScope = messageReviewScope(user);
  if (!reviewScope) return null;
  if (reviewScope === "all") return "review";
  // A department manager: a chat with someone of their departments.
  const inDepartment = await User.countDocuments({ _id: { $in: conversation.members }, ...inDepartments(user) });
  return inDepartment > 0 ? "review" : null;
}

export function canPost(user, conversation) {
  if (conversation.type === "announcement") return hasPermission(user, "messages.announce");
  return conversation.members.some((m) => idStr(m) === user.id);
}

export function serializeMessage(m) {
  const deleted = Boolean(m.deletedAt);
  return {
    id: m._id.toString(),
    conversationId: idStr(m.conversation),
    senderId: idStr(m.sender),
    text: deleted ? "" : m.text,
    attachments: deleted ? [] : m.attachments || [],
    replyTo: idStr(m.replyTo),
    mentions: (m.mentions || []).map(idStr),
    system: m.system,
    editedAt: m.editedAt,
    deleted,
    createdAt: m.createdAt,
  };
}

// For management review: deleted content stays visible, marked as deleted.
export function serializeMessageForReview(m) {
  return { ...serializeMessage(m), text: m.text, attachments: m.attachments || [] };
}

export function serializeConversation(c, meId, unread = 0) {
  const state = (c.memberState || []).find((s) => idStr(s.user) === meId);
  return {
    id: c._id.toString(),
    type: c.type,
    name: c.name,
    avatarUrl: c.avatarUrl,
    members: c.members.map(idStr),
    admins: (c.admins || []).map(idStr),
    department: idStr(c.department),
    lastMessage: c.lastMessage?.at
      ? { text: c.lastMessage.text, senderId: idStr(c.lastMessage.sender), at: c.lastMessage.at }
      : null,
    readStates: (c.memberState || []).map((s) => ({ userId: idStr(s.user), lastReadAt: s.lastReadAt })),
    muted: Boolean(state?.muted),
    unread,
    updatedAt: c.updatedAt,
  };
}

export async function unreadCount(conversation, meId) {
  const state = (conversation.memberState || []).find((s) => idStr(s.user) === meId);
  const query = {
    conversation: conversation._id,
    sender: { $ne: new mongoose.Types.ObjectId(meId) },
    deletedAt: null,
  };
  if (state?.lastReadAt) query.createdAt = { $gt: state.lastReadAt };
  return Message.countDocuments(query);
}

export async function totalUnread(meId) {
  const conversations = await Conversation.find({ members: meId }, { memberState: 1 }).lean();
  const counts = await Promise.all(conversations.map((c) => unreadCount(c, meId)));
  return counts.reduce((a, b) => a + b, 0);
}

// Keeps a channel's member list equal to `memberIds`, preserving read state.
async function syncMembers(conversation, memberIds) {
  const ids = memberIds.map(String);
  const current = conversation.members.map(String);
  const changed = ids.length !== current.length || ids.some((id) => !current.includes(id));
  if (!changed) return false;

  const states = new Map((conversation.memberState || []).map((s) => [String(s.user), s]));
  conversation.members = ids;
  conversation.memberState = ids.map((id) => states.get(id) || { user: id, lastReadAt: new Date() });
  await conversation.save();
  return true;
}

// Department and company channels follow the staff list automatically.
export async function syncStaffChannels() {
  const staff = await User.find(await staffFilter(), { _id: 1, department: 1, managedDepartments: 1 }).lean();
  const touched = [];

  let company = await Conversation.findOne({ type: "announcement" });
  if (!company) {
    company = new Conversation({ type: "announcement", name: "OCTO", members: [], memberState: [] });
  }
  if (await syncMembers(company, staff.map((u) => u._id))) touched.push(company);

  const departments = await Department.find({ active: true }).lean();
  for (const dep of departments) {
    // Its people, and managers who head it as well as their own department.
    const id = dep._id.toString();
    const members = staff.filter((u) => idStr(u.department) === id || (u.managedDepartments || []).some((d) => idStr(d) === id)).map((u) => u._id);
    let channel = await Conversation.findOne({ type: "department", department: dep._id });
    if (!channel) {
      if (members.length === 0) continue;
      channel = new Conversation({ type: "department", department: dep._id, members: [], memberState: [] });
    }
    if (await syncMembers(channel, members)) touched.push(channel);
  }

  // Let everyone affected refresh their conversation list.
  await Promise.all(
    touched.map((c) =>
      publish(
        c.members.map((m) => userChannel(m.toString())),
        "conversation:updated",
        { conversationId: c._id.toString() }
      )
    )
  );
}

// Roles allowed to post in the company announcement channel, for display.
export async function announcerRoleKeys() {
  const roles = await Role.find({ permissions: "messages.announce" }, { key: 1 }).lean();
  return roles.map((r) => r.key);
}
