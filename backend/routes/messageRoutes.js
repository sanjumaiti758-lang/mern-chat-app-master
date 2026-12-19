const express = require("express");
const {
  allMessages,
  sendMessage,
  deleteMessage,
  votePoll,
  toggleReaction,
  getUnreadNotifications,
  markChatAsRead,
} = require("../controllers/messageControllers");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.route("/unread").get(protect, getUnreadNotifications);
router.route("/read/:chatId").put(protect, markChatAsRead);
router.route("/reaction").put(protect, toggleReaction);
router.route("/poll/vote").put(protect, votePoll);
router.route("/:chatId").get(protect, allMessages);
router.route("/").post(protect, sendMessage);
router.route("/:messageId").delete(protect, deleteMessage);

module.exports = router;
