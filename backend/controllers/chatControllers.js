const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Chat = require("../models/chatModel");
const User = require("../models/userModel");
const Message = require("../models/messageModel");

//@description     Create or fetch One to One Chat
//@route           POST /api/chat/
//@access          Protected
const accessChat = asyncHandler(async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    console.log("UserId param not sent with request");
    return res.sendStatus(400);
  }

  var isChat = await Chat.find({
    isGroupChat: false,
    $and: [
      { users: { $elemMatch: { $eq: req.user._id } } },
      { users: { $elemMatch: { $eq: userId } } },
    ],
  })
    .populate("users", "-password")
    .populate("latestMessage");

  isChat = await User.populate(isChat, {
    path: "latestMessage.sender",
    select: "name pic email about",
  });

  if (isChat.length > 0) {
    res.send(isChat[0]);
  } else {
    var chatData = {
      chatName: "sender",
      isGroupChat: false,
      users: [req.user._id, userId],
    };

    try {
      const createdChat = await Chat.create(chatData);
      const FullChat = await Chat.findOne({ _id: createdChat._id }).populate(
        "users",
        "-password"
      );
      res.status(200).json(FullChat);
    } catch (error) {
      res.status(400);
      throw new Error(error.message);
    }
  }
});

//@description     Fetch all chats for a user
//@route           GET /api/chat/
//@access          Protected
const fetchChats = asyncHandler(async (req, res) => {
  try {
    let results = await Chat.find({
      users: { $elemMatch: { $eq: req.user._id } },
    })
      .populate("users", "-password")
      .populate("groupAdmin", "-password")
      .populate("latestMessage")
      .sort({ updatedAt: -1 });

    results = await User.populate(results, {
      path: "latestMessage.sender",
      select: "name pic email about",
    });

    res.status(200).send(results);
  } catch (error) {
    res.status(400);
    throw new Error(error.message);
  }
});

//@description     Create New Group Chat
//@route           POST /api/chat/group
//@access          Protected
const createGroupChat = asyncHandler(async (req, res) => {
  if (!req.body.users || !req.body.name || !String(req.body.name).trim()) {
    return res.status(400).json({ message: "Please fill all the fields" });
  }

  let users = [];
  try {
    users =
      typeof req.body.users === "string"
        ? JSON.parse(req.body.users)
        : req.body.users;
  } catch (err) {
    return res.status(400).json({ message: "Invalid users format" });
  }

  if (!Array.isArray(users) || users.length < 1) {
    return res
      .status(400)
      .json({ message: "Please select at least 1 user to create a group chat" });
  }

  // Deduplicate user IDs and ensure creator is included
  const uniqueIds = new Set(
    users.map((u) => (typeof u === "object" && u._id ? u._id.toString() : String(u)))
  );
  uniqueIds.add(req.user._id.toString());

  try {
    const groupChat = await Chat.create({
      chatName: String(req.body.name).trim(),
      users: Array.from(uniqueIds),
      isGroupChat: true,
      groupAdmin: req.user._id,
    });

    const fullGroupChat = await Chat.findOne({ _id: groupChat._id })
      .populate("users", "-password")
      .populate("groupAdmin", "-password");

    res.status(200).json(fullGroupChat);
  } catch (error) {
    res.status(400);
    throw new Error(error.message);
  }
});

// @desc    Rename Group
// @route   PUT /api/chat/rename
// @access  Protected
const renameGroup = asyncHandler(async (req, res) => {
  const { chatId, chatName } = req.body;

  if (!chatId || !chatName || !String(chatName).trim()) {
    res.status(400);
    throw new Error("chatId and chatName are required");
  }

  const updatedChat = await Chat.findByIdAndUpdate(
    chatId,
    {
      chatName: String(chatName).trim(),
    },
    {
      new: true,
    }
  )
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  if (!updatedChat) {
    res.status(404);
    throw new Error("Chat Not Found");
  } else {
    res.json(updatedChat);
  }
});

// @desc    Remove user from Group / Leave Group
// @route   PUT /api/chat/groupremove
// @access  Protected
const removeFromGroup = asyncHandler(async (req, res) => {
  const { chatId, userId } = req.body;

  if (!chatId || !userId) {
    res.status(400);
    throw new Error("chatId and userId are required");
  }

  const chat = await Chat.findById(chatId);
  if (!chat) {
    res.status(404);
    throw new Error("Chat Not Found");
  }

  const requesterId = req.user._id.toString();
  const targetUserId = userId.toString();
  const adminId = chat.groupAdmin ? chat.groupAdmin.toString() : "";

  if (adminId && adminId !== requesterId && targetUserId !== requesterId) {
    res.status(403);
    throw new Error("Only admins can remove other members");
  }

  const removed = await Chat.findByIdAndUpdate(
    chatId,
    {
      $pull: { users: targetUserId },
    },
    {
      new: true,
    }
  );

  // If the admin left and there are remaining users, assign new admin
  if (removed && adminId === targetUserId && removed.users.length > 0) {
    removed.groupAdmin = removed.users[0];
    await removed.save();
  }

  const populatedChat = await Chat.findById(chatId)
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  res.json(populatedChat);
});

// @desc    Add user to Group
// @route   PUT /api/chat/groupadd
// @access  Protected
const addToGroup = asyncHandler(async (req, res) => {
  const { chatId, userId, userIds } = req.body;

  if (!chatId || (!userId && (!Array.isArray(userIds) || userIds.length === 0))) {
    res.status(400);
    throw new Error("chatId and userId are required");
  }

  const chat = await Chat.findById(chatId);
  if (!chat) {
    res.status(404);
    throw new Error("Chat Not Found");
  }

  const requesterId = req.user._id.toString();
  const adminId = chat.groupAdmin ? chat.groupAdmin.toString() : "";

  if (adminId && adminId !== requesterId) {
    res.status(403);
    throw new Error("Only admins can add members to this group");
  }

  const idsToAdd = Array.isArray(userIds) && userIds.length > 0 ? userIds : [userId];

  const added = await Chat.findByIdAndUpdate(
    chatId,
    {
      $addToSet: { users: { $each: idsToAdd } },
    },
    {
      new: true,
    }
  )
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  if (!added) {
    res.status(404);
    throw new Error("Chat Not Found");
  } else {
    res.json(added);
  }
});

// @desc    Delete / Remove Group completely
// @route   DELETE /api/chat/group/:chatId
// @access  Protected
const deleteGroup = asyncHandler(async (req, res) => {
  const chatId = req.params.chatId || req.body.chatId;

  if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
    res.status(400);
    throw new Error("Valid chatId is required");
  }

  const chat = await Chat.findById(chatId);
  if (!chat) {
    return res.json({ message: "Group removed successfully", chatId });
  }

  const requesterId = req.user._id.toString();
  const adminId = chat.groupAdmin ? chat.groupAdmin.toString() : "";
  const isMember = chat.users.some((u) => u.toString() === requesterId);

  if (chat.isGroupChat) {
    if (adminId && adminId !== requesterId) {
      res.status(403);
      throw new Error("Only the group admin can remove this group");
    }
  } else if (!isMember) {
    res.status(403);
    throw new Error("Not authorized to remove this chat");
  }

  await Message.deleteMany({ chat: chatId });
  await Chat.findByIdAndDelete(chatId);

  res.json({ message: "Group removed successfully", chatId });
});

module.exports = {
  accessChat,
  fetchChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  deleteGroup,
};
