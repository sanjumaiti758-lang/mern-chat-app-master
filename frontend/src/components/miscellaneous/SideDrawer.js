import { Button } from "@chakra-ui/button";
import { useDisclosure } from "@chakra-ui/hooks";
import { Input } from "@chakra-ui/input";
import { Box, Text } from "@chakra-ui/layout";
import {
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
} from "@chakra-ui/menu";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
} from "@chakra-ui/modal";
import { Tooltip } from "@chakra-ui/tooltip";
import {
  BellIcon,
  ChevronDownIcon,
  MoonIcon,
  SunIcon,
  SettingsIcon,
} from "@chakra-ui/icons";
import { Avatar } from "@chakra-ui/avatar";
import { useHistory } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useToast } from "@chakra-ui/toast";
import ChatLoading from "../ChatLoading";
import { Spinner } from "@chakra-ui/spinner";
import { Badge, Flex, IconButton, useColorMode } from "@chakra-ui/react";
import ProfileModal from "./ProfileModal";
import ThemeModal from "./ThemeModal";
import NotificationBadge from "react-notification-badge";
import { Effect } from "react-notification-badge";
import { getSender } from "../../config/ChatLogics";
import UserListItem from "../userAvatar/UserListItem";
import { ChatState } from "../../Context/ChatProvider";

function SideDrawer() {
  const [search, setSearch] = useState("");
  const [searchResult, setSearchResult] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);

  const {
    selectedChat,
    setSelectedChat,
    user,
    notification,
    setNotification,
    chats,
    setChats,
    themeMode,
    markChatRead,
    recentlyReadRef,
  } = ChatState();

  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isThemeOpen,
    onOpen: onThemeOpen,
    onClose: onThemeClose,
  } = useDisclosure();

  const history = useHistory();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const selectedChatRef = useRef(selectedChat);
  selectedChatRef.current = selectedChat;
  const seenNotifIdsRef = useRef(new Set());
  const initialSyncDoneRef = useRef(false);

  // Sync page title with unread count
  useEffect(() => {
    document.title =
      notification.length > 0
        ? `(${notification.length}) Talk-A-Tive`
        : "Talk-A-Tive";
  }, [notification.length]);

  // Poll unread notifications for both direct chats (other accounts) and group chats
  useEffect(() => {
    if (!user?.token) return;

    let cancelled = false;

    const fetchUnread = async () => {
      try {
        const config = {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        };
        const { data } = await axios.get("/api/message/unread", config);
        if (cancelled || !Array.isArray(data)) return;

        const openChatId = selectedChatRef.current?._id;
        const now = Date.now();
        const filtered = data.filter((m) => {
          const msgChatId = String(m.chat?._id || m.chat);
          if (openChatId && msgChatId === String(openChatId)) {
            return false;
          }
          const readAt = recentlyReadRef?.current?.[msgChatId];
          if (readAt && now - readAt < 8000) {
            return false;
          }
          return true;
        });

        setNotification(filtered);

        const triggerToastForMessage = (m) => {
          const msgChatId = String(m.chat?._id || m.chat);
          const isGroup = m.chat?.isGroupChat;
          const senderName = m.sender?.name || "Someone";
          const title = isGroup
            ? `New Message in ${m.chat.chatName}`
            : `New Message from ${senderName}`;
          const description = isGroup
            ? `${senderName}: ${m.content || "Sent an attachment"}`
            : m.content || "Sent an attachment";
          const toastId = `chat-notif-${msgChatId}`;

          if (toast.isActive(toastId)) {
            toast.update(toastId, {
              title,
              description,
              status: "info",
              duration: 4500,
              isClosable: true,
              position: "top-right",
            });
          } else {
            toast({
              id: toastId,
              title,
              description,
              status: "info",
              duration: 4500,
              isClosable: true,
              position: "top-right",
            });
          }

          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            window.Notification.permission === "granted" &&
            document.hidden
          ) {
            new window.Notification(title, { body: description });
          }
        };

        if (!initialSyncDoneRef.current) {
          initialSyncDoneRef.current = true;
          const shownChats = new Set();
          filtered.forEach((m) => {
            seenNotifIdsRef.current.add(m._id);
            const cId = String(m.chat?._id || m.chat);
            if (!shownChats.has(cId) && shownChats.size < 3) {
              shownChats.add(cId);
              triggerToastForMessage(m);
            }
          });
        } else {
          const brandNew = filtered.filter(
            (m) => !seenNotifIdsRef.current.has(m._id)
          );
          brandNew.forEach((m) => {
            seenNotifIdsRef.current.add(m._id);
            triggerToastForMessage(m);
          });
        }
      } catch (err) {
        // Ignore silent polling errors
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 4000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line
  }, [user?.token]);

  const handleOpenNotification = async (notif) => {
    const chatObj = notif.chat;
    const chatId = chatObj?._id || chatObj;
    setSelectedChat(chatObj);
    if (chatId) {
      toast.close(`chat-notif-${String(chatId)}`);
      await markChatRead(chatId, user?.token);
    }
  };

  const handleMarkAllRead = async () => {
    const chatIds = Array.from(
      new Set(notification.map((n) => String(n.chat?._id || n.chat)))
    );
    chatIds.forEach((id) => {
      toast.close(`chat-notif-${id}`);
      if (recentlyReadRef?.current) {
        recentlyReadRef.current[id] = Date.now();
      }
    });
    setNotification([]);
    if (!user?.token) return;
    try {
      await Promise.all(
        chatIds.map((id) =>
          axios.put(
            `/api/message/read/${id}`,
            {},
            { headers: { Authorization: `Bearer ${user.token}` } }
          )
        )
      );
    } catch (err) {
      // Ignore
    }
  };

  const logoutHandler = () => {
    localStorage.removeItem("userInfo");
    history.push("/");
  };

  const handleSearch = async () => {
    if (!search) {
      toast({
        title: "Please Enter something in search",
        status: "warning",
        duration: 5000,
        isClosable: true,
        position: "top-left",
      });
      return;
    }

    try {
      setLoading(true);

      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };

      const { data } = await axios.get(`/api/user?search=${search}`, config);

      setLoading(false);
      setSearchResult(data);
    } catch (error) {
      setLoading(false);
      toast({
        title: "Error Occured!",
        description: "Failed to Load the Search Results",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom-left",
      });
    }
  };

  const accessChat = async (userId) => {
    try {
      setLoadingChat(true);
      const config = {
        headers: {
          "Content-type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
      };
      const { data } = await axios.post(`/api/chat`, { userId }, config);

      if (!chats.find((c) => c._id === data._id)) setChats([data, ...chats]);
      setSelectedChat(data);
      setLoadingChat(false);
      onClose();
    } catch (error) {
      setLoadingChat(false);
      toast({
        title: "Error fetching the chat",
        description: error.message,
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom-left",
      });
    }
  };

  return (
    <>
      <Box
        d="flex"
        justifyContent="space-between"
        alignItems="center"
        bg={isDark ? "#202C33" : "white"}
        color={isDark ? "#E9EDEF" : "black"}
        w="100%"
        p="6px 14px"
        borderBottom="1px solid"
        borderColor={isDark ? "#2A3942" : "#E2E8F0"}
      >
        <Tooltip label="Search Users to chat" hasArrow placement="bottom-end">
          <Button
            variant="ghost"
            onClick={onOpen}
            colorScheme={isDark ? "whiteAlpha" : "gray"}
          >
            <i className="fas fa-search"></i>
            <Text d={{ base: "none", md: "flex" }} px={4}>
              Search User
            </Text>
          </Button>
        </Tooltip>

        <Text
          fontSize="2xl"
          fontFamily="Work sans"
          fontWeight="bold"
          letterSpacing="wide"
          color="#00A884"
        >
          Talk-A-Tive
        </Text>

        <Box d="flex" alignItems="center" gap={2}>
          {/* Theme Settings Icon Button */}
          <Tooltip label="Theme (Light / Dark / System)" hasArrow>
            <IconButton
              aria-label="Theme settings"
              variant="ghost"
              fontSize="lg"
              icon={
                themeMode === "dark" ? (
                  <MoonIcon />
                ) : themeMode === "light" ? (
                  <SunIcon />
                ) : (
                  <SettingsIcon />
                )
              }
              onClick={onThemeOpen}
            />
          </Tooltip>

          {/* Notifications Menu */}
          <Menu>
            <MenuButton
              p={1}
              position="relative"
              onClick={() => {
                if (
                  typeof window !== "undefined" &&
                  "Notification" in window &&
                  window.Notification.permission === "default"
                ) {
                  window.Notification.requestPermission();
                }
              }}
              aria-label="Notifications"
            >
              <NotificationBadge
                count={notification.length}
                effect={Effect.SCALE}
              />
              <BellIcon fontSize="2xl" m={1} />
            </MenuButton>
            <MenuList
              p={2}
              minW="280px"
              maxW="340px"
              maxH="360px"
              overflowY="auto"
              bg={isDark ? "#202C33" : "white"}
              color={isDark ? "#E9EDEF" : "black"}
              borderColor={isDark ? "#2A3942" : "#E2E8F0"}
              boxShadow="0 6px 24px rgba(0,0,0,0.25)"
              zIndex={50}
            >
              <Flex
                px={2}
                py={1}
                justify="space-between"
                align="center"
                mb={1}
              >
                <Text fontSize="xs" fontWeight="bold" color="#00A884">
                  NOTIFICATIONS ({notification.length})
                </Text>
                {notification.length > 0 && (
                  <Button
                    size="xs"
                    variant="link"
                    color="#00A884"
                    onClick={handleMarkAllRead}
                  >
                    Mark all read
                  </Button>
                )}
              </Flex>
              <MenuDivider borderColor={isDark ? "#2A3942" : "#E2E8F0"} />
              {!notification.length ? (
                <Text fontSize="sm" color="gray.500" textAlign="center" py={3}>
                  No New Messages
                </Text>
              ) : (
                notification.map((notif) => {
                  const isGroup = notif.chat?.isGroupChat;
                  const titleText = isGroup
                    ? `👥 ${notif.chat?.chatName || "Group"}`
                    : notif.sender?.name || getSender(user, notif.chat?.users);

                  return (
                    <MenuItem
                      key={notif._id}
                      borderRadius="md"
                      _hover={{ bg: isDark ? "#2A3942" : "#F0F2F5" }}
                      onClick={() => handleOpenNotification(notif)}
                      py={2}
                    >
                      <Flex align="center" gap={2.5} w="100%" overflow="hidden">
                        <Avatar
                          size="xs"
                          name={notif.sender?.name}
                          src={notif.sender?.pic}
                        />
                        <Box overflow="hidden" flex={1}>
                          <Flex align="center" justify="space-between" gap={1}>
                            <Text fontSize="xs" fontWeight="bold" isTruncated>
                              {titleText}
                            </Text>
                            {isGroup && (
                              <Badge
                                fontSize="9px"
                                colorScheme="green"
                                variant="subtle"
                              >
                                Group
                              </Badge>
                            )}
                          </Flex>
                          <Text
                            fontSize="xs"
                            color={isDark ? "#8696A0" : "gray.600"}
                            isTruncated
                          >
                            {isGroup && notif.sender?.name
                              ? `${notif.sender.name}: `
                              : ""}
                            {notif.content || "Sent an attachment"}
                          </Text>
                        </Box>
                      </Flex>
                    </MenuItem>
                  );
                })
              )}
            </MenuList>
          </Menu>

          {/* User Profile Avatar Menu */}
          <Menu>
            <MenuButton
              as={Button}
              bg={isDark ? "#202C33" : "white"}
              _hover={{ bg: isDark ? "#2A3942" : "#F0F2F5" }}
              rightIcon={<ChevronDownIcon />}
              p={1}
            >
              <Avatar
                size="sm"
                cursor="pointer"
                name={user.name}
                src={user.pic}
              />
            </MenuButton>
            <MenuList
              bg={isDark ? "#202C33" : "white"}
              color={isDark ? "#E9EDEF" : "black"}
              borderColor={isDark ? "#2A3942" : "#E2E8F0"}
              boxShadow="0 4px 16px rgba(0,0,0,0.2)"
            >
              <ProfileModal user={user}>
                <MenuItem _hover={{ bg: isDark ? "#2A3942" : "#F0F2F5" }}>
                  👤 My Profile & About
                </MenuItem>
              </ProfileModal>
              <MenuItem
                _hover={{ bg: isDark ? "#2A3942" : "#F0F2F5" }}
                onClick={onThemeOpen}
              >
                🌓 Theme (Light / Dark / System)
              </MenuItem>
              <MenuDivider borderColor={isDark ? "#2A3942" : "#E2E8F0"} />
              <MenuItem
                _hover={{ bg: isDark ? "#2A3942" : "#F0F2F5" }}
                onClick={logoutHandler}
                color="red.400"
              >
                🚪 Logout
              </MenuItem>
            </MenuList>
          </Menu>
        </Box>
      </Box>

      {/* Search Drawer */}
      <Drawer placement="left" onClose={onClose} isOpen={isOpen}>
        <DrawerOverlay />
        <DrawerContent
          bg={isDark ? "#111B21" : "white"}
          color={isDark ? "#E9EDEF" : "black"}
        >
          <DrawerHeader
            borderBottomWidth="1px"
            borderColor={isDark ? "#2A3942" : "#E2E8F0"}
          >
            Search Users
          </DrawerHeader>
          <DrawerBody>
            <Box d="flex" pb={2}>
              <Input
                placeholder="Search by name or email"
                mr={2}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                focusBorderColor="#00A884"
                bg={isDark ? "#202C33" : "white"}
              />
              <Button colorScheme="whatsapp" bg="#00A884" onClick={handleSearch}>
                Go
              </Button>
            </Box>
            {loading ? (
              <ChatLoading />
            ) : searchResult && searchResult.length === 0 ? (
              <Text mt={4} textAlign="center" color="gray.500">
                No user found
              </Text>
            ) : (
              searchResult?.map((u) => (
                <UserListItem
                  key={u._id}
                  user={u}
                  handleFunction={() => accessChat(u._id)}
                />
              ))
            )}
            {loadingChat && <Spinner ml="auto" d="flex" />}
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* Theme Selection Modal */}
      <ThemeModal isOpen={isThemeOpen} onClose={onThemeClose} />
    </>
  );
}

export default SideDrawer;
