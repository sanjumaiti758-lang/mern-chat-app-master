import { AddIcon } from "@chakra-ui/icons";
import { Box, Stack, Text } from "@chakra-ui/layout";
import { useToast } from "@chakra-ui/toast";
import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { getSender } from "../config/ChatLogics";
import ChatLoading from "./ChatLoading";
import GroupChatModal from "./miscellaneous/GroupChatModal";
import { Button, Flex, Badge, useColorMode } from "@chakra-ui/react";
import { ChatState } from "../Context/ChatProvider";

const MyChats = ({ fetchAgain }) => {
  const [loggedUser, setLoggedUser] = useState();

  const {
    selectedChat,
    setSelectedChat,
    user,
    chats,
    setChats,
    notification,
    setNotification,
  } = ChatState();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const selectedChatRef = useRef(selectedChat);
  selectedChatRef.current = selectedChat;

  const toast = useToast();

  const fetchChats = async (silent = false) => {
    if (!user?.token) return;
    try {
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };

      const { data } = await axios.get("/api/chat", config);
      setChats(data);

      // Keep selectedChat in sync with latest group/chat state
      const currentSelected = selectedChatRef.current;
      if (currentSelected?._id) {
        const updatedSelected = data.find(
          (c) => c._id === currentSelected._id
        );
        if (
          updatedSelected &&
          JSON.stringify(updatedSelected) !== JSON.stringify(currentSelected)
        ) {
          setSelectedChat(updatedSelected);
        }
      }
    } catch (error) {
      if (!silent) {
        toast({
          title: "Error Occured!",
          description: "Failed to Load the chats",
          status: "error",
          duration: 5000,
          isClosable: true,
          position: "bottom-left",
        });
      }
    }
  };

  useEffect(() => {
    setLoggedUser(JSON.parse(localStorage.getItem("userInfo")));
    fetchChats();
    // eslint-disable-next-line
  }, [fetchAgain, notification.length]);

  useEffect(() => {
    if (!user?.token) return;
    const interval = setInterval(() => {
      fetchChats(true);
    }, 8000);
    return () => clearInterval(interval);
    // eslint-disable-next-line
  }, [user?.token]);

  return (
    <Box
      d={{ base: selectedChat ? "none" : "flex", md: "flex" }}
      flexDir="column"
      alignItems="center"
      p={3}
      bg={isDark ? "#111B21" : "white"}
      color={isDark ? "#E9EDEF" : "black"}
      w={{ base: "100%", md: "31%" }}
      borderRadius="lg"
      borderWidth="1px"
      borderColor={isDark ? "#2A3942" : "#E2E8F0"}
      boxShadow="0 1px 3px rgba(0,0,0,0.08)"
    >
      <Box
        pb={3}
        px={3}
        fontSize={{ base: "24px", md: "28px" }}
        fontFamily="Work sans"
        fontWeight="bold"
        d="flex"
        w="100%"
        justifyContent="space-between"
        alignItems="center"
      >
        Chats
        <GroupChatModal>
          <Button
            d="flex"
            fontSize={{ base: "14px", md: "11px", lg: "14px" }}
            rightIcon={<AddIcon />}
            colorScheme="whatsapp"
            bg="#00A884"
            _hover={{ bg: "#008F6F" }}
            color="white"
            borderRadius="20px"
          >
            New Group
          </Button>
        </GroupChatModal>
      </Box>
      <Box
        d="flex"
        flexDir="column"
        p={2}
        bg={isDark ? "#111B21" : "#F8F9FA"}
        w="100%"
        h="100%"
        borderRadius="lg"
        overflowY="hidden"
      >
        {chats ? (
          <Stack overflowY="scroll" spacing={2}>
            {chats.map((chat) => {
              const isSelected = selectedChat?._id === chat._id;
              const unreadCount = Array.isArray(notification)
                ? notification.filter(
                    (n) => String(n.chat?._id || n.chat) === String(chat._id)
                  ).length
                : 0;
              return (
                <Box
                  onClick={() => {
                    setSelectedChat(chat);
                    if (unreadCount > 0) {
                      setNotification((prev) =>
                        prev.filter(
                          (n) =>
                            String(n.chat?._id || n.chat) !== String(chat._id)
                        )
                      );
                    }
                  }}
                  cursor="pointer"
                  bg={
                    isSelected
                      ? isDark
                        ? "#005C4B"
                        : "#E2F7CB"
                      : isDark
                      ? "#202C33"
                      : "#FFFFFF"
                  }
                  color={
                    isSelected
                      ? isDark
                        ? "#FFFFFF"
                        : "#111B21"
                      : isDark
                      ? "#E9EDEF"
                      : "#111B21"
                  }
                  px={3}
                  py={2.5}
                  borderRadius="lg"
                  borderWidth="1px"
                  borderColor={
                    isSelected
                      ? "#00A884"
                      : unreadCount > 0
                      ? "#25D366"
                      : isDark
                      ? "#2A3942"
                      : "#E2E8F0"
                  }
                  key={chat._id}
                  transition="all 0.15s ease"
                >
                  <Flex alignItems="center" justifyContent="space-between" gap={2}>
                    <Text fontWeight={unreadCount > 0 ? "700" : "600"} fontSize="15px" isTruncated>
                      {!chat.isGroupChat
                        ? getSender(loggedUser, chat.users)
                        : `👥 ${chat.chatName}`}
                    </Text>
                    <Flex alignItems="center" gap={1.5} flexShrink={0}>
                      {unreadCount > 0 && (
                        <Badge
                          fontSize="10px"
                          bg="#25D366"
                          color="white"
                          borderRadius="full"
                          px={2}
                          py={0.5}
                          fontWeight="bold"
                        >
                          {unreadCount}
                        </Badge>
                      )}
                      {chat.isGroupChat && (
                        <Badge
                          fontSize="10px"
                          colorScheme="green"
                          bg={isDark ? "#00A884" : "#E6FFFA"}
                          color={isDark ? "white" : "#008069"}
                          borderRadius="full"
                          px={2}
                        >
                          {chat.users?.length || 0}
                        </Badge>
                      )}
                    </Flex>
                  </Flex>
                  {chat.latestMessage && (
                    <Text
                      fontSize="xs"
                      fontWeight={unreadCount > 0 ? "600" : "normal"}
                      color={
                        unreadCount > 0
                          ? isDark
                            ? "#25D366"
                            : "#008069"
                          : isSelected
                          ? isDark
                            ? "#E2E8F0"
                            : "#4A5568"
                          : isDark
                          ? "#8696A0"
                          : "gray.500"
                      }
                      isTruncated
                      mt={0.5}
                    >
                      <b>{chat.latestMessage.sender?.name || "User"} : </b>
                      {chat.latestMessage.content}
                    </Text>
                  )}
                </Box>
              );
            })}
          </Stack>
        ) : (
          <ChatLoading />
        )}
      </Box>
    </Box>
  );
};

export default MyChats;
