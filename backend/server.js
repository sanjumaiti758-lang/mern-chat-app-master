const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const dotenv = require("dotenv");
const userRoutes = require("./routes/userRoutes");
const chatRoutes = require("./routes/chatRoutes");
const messageRoutes = require("./routes/messageRoutes");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");
const path = require("path");

dotenv.config();
connectDB();
const app = express();

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.options("*", cors());
app.use(express.json()); // to accept json data

// Middleware to ensure DB connection is ready on serverless calls
app.use(async (req, res, next) => {
  try {
    await connectDB();
  } catch (err) {
    console.error("DB connection error in middleware:", err.message);
  }
  next();
});

// Support both /api/* and direct routes for Vercel rewrites
app.use("/api/user", userRoutes);
app.use("/user", userRoutes);

app.use("/api/chat", chatRoutes);
app.use("/chat", chatRoutes);

app.use("/api/message", messageRoutes);
app.use("/message", messageRoutes);

// --------------------------deployment------------------------------

const __dirname1 = path.resolve();

if (process.env.NODE_ENV === "production" && !process.env.VERCEL) {
  app.use(express.static(path.join(__dirname1, "/frontend/build")));

  app.get("*", (req, res) =>
    res.sendFile(path.resolve(__dirname1, "frontend", "build", "index.html"))
  );
} else {
  app.get("/", (req, res) => {
    res.send("API is running..");
  });
}

// --------------------------deployment------------------------------

// Error Handling middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`Server running on PORT ${PORT}...`.yellow.bold);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Port ${PORT} is already in use by another process. Run 'npm run kill-port' to free it.`
          .red.bold
      );
    } else {
      console.error(`Server error: ${err.message}`.red.bold);
    }
    process.exit(1);
  });

  const io = require("socket.io")(server, {
    pingTimeout: 60000,
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("Connected to socket.io");
    let userRoom = null;

    socket.on("setup", (userData) => {
      userRoom = userData?._id;
      socket.join(userRoom);
      socket.emit("connected");
    });

    socket.on("join chat", (room) => {
      socket.join(room);
      console.log("User Joined Room: " + room);
    });
    socket.on("typing", (room) => socket.in(room).emit("typing"));
    socket.on("stop typing", (room) => socket.in(room).emit("stop typing"));

    socket.on("new message", (newMessageRecieved) => {
      var chat = newMessageRecieved && newMessageRecieved.chat;

      if (!chat || !chat.users) return console.log("chat.users not defined");

      chat.users.forEach((user) => {
        const targetId = user._id ? user._id.toString() : user.toString();
        const senderId =
          newMessageRecieved.sender && newMessageRecieved.sender._id
            ? newMessageRecieved.sender._id.toString()
            : String(newMessageRecieved.sender || "");
        if (targetId === senderId) return;

        socket.in(targetId).emit("message recieved", newMessageRecieved);
      });
    });

    socket.on("group removed", (data) => {
      var chatId = data && data.chatId;
      if (!chatId) return;
      socket.in(chatId).emit("group removed", data);
    });

    socket.on("message reaction", (updatedMessage) => {
      var chat = updatedMessage && updatedMessage.chat;
      if (!chat || !chat.users) return;

      chat.users.forEach((user) => {
        socket.in(user._id).emit("message reaction updated", updatedMessage);
      });
    });

    socket.on("delete message", (data) => {
      var chatId = data && data.chatId;
      if (!chatId) return;
      socket.in(chatId).emit("message deleted", data);
    });

    socket.on("poll vote", (updatedMessage) => {
      var chat = updatedMessage && updatedMessage.chat;
      if (!chat || !chat.users) return;

      chat.users.forEach((user) => {
        socket.in(user._id).emit("poll updated", updatedMessage);
      });
    });

    socket.on("disconnect", () => {
      console.log("USER DISCONNECTED");
      if (userRoom) socket.leave(userRoom);
    });
  });
}

module.exports = app;
