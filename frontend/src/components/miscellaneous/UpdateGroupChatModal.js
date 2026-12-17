import { ViewIcon, AddIcon, DeleteIcon } from "@chakra-ui/icons";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  useDisclosure,
  FormControl,
  FormLabel,
  Input,
  useToast,
  Box,
  IconButton,
  Spinner,
  Text,
  Divider,
  HStack,
  useColorMode,
} from "@chakra-ui/react";
import axios from "axios";
import { useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import UserBadgeItem from "../userAvatar/UserBadgeItem";
import UserListItem from "../userAvatar/UserListItem";

const UpdateGroupChatModal = ({
  fetchMessages,
  fetchAgain,
  setFetchAgain,
  socket,
  children,
}) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [groupChatName, setGroupChatName] = useState("");
  const [search, setSearch] = useState("");
  const [searchResult, setSearchResult] = useState([]);
  const [loading, setLoading] = useState(false);
  const [renameloading, setRenameLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const toast = useToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const { selectedChat, setSelectedChat, user, setChats } = ChatState();

  const adminId =
    selectedChat?.groupAdmin && typeof selectedChat.groupAdmin === "object"
      ? selectedChat.groupAdmin._id
      : selectedChat?.groupAdmin;
  const isGroupAdmin =
    !adminId || String(adminId) === String(user?._id);

  const handleOpen = () => {
    setGroupChatName("");
    setSearch("");
    setSearchResult([]);
    onOpen();
    handleSearch("");
  };

  const handleSearch = async (query) => {
    setSearch(query);

    try {
      setLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };
      const url = query && query.trim()
        ? `/api/user?search=${encodeURIComponent(query.trim())}`
        : `/api/user`;
      const { data } = await axios.get(url, config);
      setLoading(false);
      // Filter out users already in the group so adding members is clear
      const existingIds = new Set(
        (selectedChat?.users || []).map((u) => String(u._id || u))
      );
      setSearchResult(data.filter((u) => !existingIds.has(String(u._id))));
    } catch (error) {
      setLoading(false);
      toast({
        title: "Error Occured!",
        description: "Failed to Load Users",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "bottom-left",
      });
    }
  };

  const handleRename = async () => {
    if (!groupChatName.trim()) return;

    try {
      setRenameLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };
      const { data } = await axios.put(
        `/api/chat/rename`,
        {
          chatId: selectedChat._id,
          chatName: groupChatName.trim(),
        },
        config
      );

      setSelectedChat(data);
      setFetchAgain(!fetchAgain);
      setRenameLoading(false);
      setGroupChatName("");
      toast({
        title: "Group renamed successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "bottom",
      });
    } catch (error) {
      toast({
        title: "Error Occured!",
        description:
          error.response?.data?.message || error.message || "Failed to rename group",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom",
      });
      setRenameLoading(false);
    }
  };

  const handleAddUser = async (user1) => {
    if (selectedChat.users.find((u) => String(u._id) === String(user1._id))) {
      toast({
        title: "User Already in group!",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "bottom",
      });
      return;
    }

    if (!isGroupAdmin) {
      toast({
        title: "Only admins can add someone!",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "bottom",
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
      const { data } = await axios.put(
        `/api/chat/groupadd`,
        {
          chatId: selectedChat._id,
          userId: user1._id,
        },
        config
      );

      setSelectedChat(data);
      setChats((prev) =>
        Array.isArray(prev)
          ? prev.map((c) => (c._id === data._id ? data : c))
          : prev
      );
      setSearchResult((prev) => prev.filter((u) => u._id !== user1._id));
      setFetchAgain(!fetchAgain);
      setLoading(false);
      toast({
        title: `${user1.name} added to group`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "bottom",
      });
    } catch (error) {
      toast({
        title: "Error Occured!",
        description:
          error.response?.data?.message || error.message || "Failed to add member",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom",
      });
      setLoading(false);
    }
  };

  const handleRemove = async (user1) => {
    const isSelf = String(user1._id) === String(user._id);
    if (!isGroupAdmin && !isSelf) {
      toast({
        title: "Only admins can remove someone!",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "bottom",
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
      const { data } = await axios.put(
        `/api/chat/groupremove`,
        {
          chatId: selectedChat._id,
          userId: user1._id,
        },
        config
      );

      if (isSelf) {
        setSelectedChat("");
        setChats((prev) =>
          Array.isArray(prev) ? prev.filter((c) => c._id !== selectedChat._id) : prev
        );
        onClose();
        toast({
          title: "You left the group",
          status: "info",
          duration: 3000,
          isClosable: true,
          position: "bottom",
        });
      } else {
        setSelectedChat(data);
        setChats((prev) =>
          Array.isArray(prev)
            ? prev.map((c) => (c._id === data._id ? data : c))
            : prev
        );
        toast({
          title: `${user1.name} removed from group`,
          status: "info",
          duration: 3000,
          isClosable: true,
          position: "bottom",
        });
      }

      setFetchAgain(!fetchAgain);
      if (!isSelf && fetchMessages) fetchMessages();
      setLoading(false);
    } catch (error) {
      toast({
        title: "Error Occured!",
        description:
          error.response?.data?.message || error.message || "Failed to update group",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom",
      });
      setLoading(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!isGroupAdmin) {
      toast({
        title: "Only the group admin can remove this group!",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "bottom",
      });
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to permanently remove "${selectedChat.chatName}" and all its messages?`
      )
    ) {
      return;
    }

    try {
      setDeleteLoading(true);
      const chatId = selectedChat._id;
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };

      await axios.delete(`/api/chat/group/${chatId}`, config);

      if (socket) {
        socket.emit("group removed", { chatId });
      }

      setChats((prev) =>
        Array.isArray(prev) ? prev.filter((c) => c._id !== chatId) : prev
      );
      setSelectedChat("");
      setFetchAgain(!fetchAgain);
      setDeleteLoading(false);
      onClose();

      toast({
        title: "Group removed successfully",
        status: "success",
        duration: 3500,
        isClosable: true,
        position: "bottom",
      });
    } catch (error) {
      setDeleteLoading(false);
      toast({
        title: "Error Occured!",
        description:
          error.response?.data?.message || error.message || "Failed to remove group",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom",
      });
    }
  };

  return (
    <>
      {children ? (
        <span onClick={handleOpen}>{children}</span>
      ) : (
        <HStack spacing={2}>
          <Button
            size="sm"
            leftIcon={<AddIcon boxSize={2.5} />}
            bg="#00A884"
            _hover={{ bg: "#008F6F" }}
            color="white"
            borderRadius="full"
            onClick={handleOpen}
            fontSize="xs"
            px={3}
          >
            Group / Members
          </Button>
          <IconButton
            d={{ base: "none", sm: "flex" }}
            size="sm"
            aria-label="Group details"
            icon={<ViewIcon />}
            onClick={handleOpen}
            bg={isDark ? "#2A3942" : "#EDF2F7"}
            color={isDark ? "#E9EDEF" : "#111B21"}
            borderRadius="full"
          />
        </HStack>
      )}

      <Modal onClose={onClose} isOpen={isOpen} isCentered size="md">
        <ModalOverlay />
        <ModalContent
          borderRadius="16px"
          bg={isDark ? "#202C33" : "#FFFFFF"}
          color={isDark ? "#E9EDEF" : "#111B21"}
        >
          <ModalHeader
            fontSize="24px"
            fontFamily="Work sans"
            fontWeight="bold"
            d="flex"
            justifyContent="center"
            pb={1}
          >
            {selectedChat.chatName}
          </ModalHeader>
          <Text
            textAlign="center"
            fontSize="xs"
            color={isDark ? "#8696A0" : "gray.500"}
            mb={2}
          >
            Group • {selectedChat.users?.length || 0} members
          </Text>

          <ModalCloseButton />
          <ModalBody d="flex" flexDir="column" alignItems="stretch">
            {/* Members List */}
            <Text fontSize="xs" fontWeight="bold" color="#00A884" mb={1}>
              GROUP MEMBERS
            </Text>
            <Box w="100%" d="flex" flexWrap="wrap" pb={3}>
              {selectedChat.users?.map((u) => (
                <UserBadgeItem
                  key={u._id}
                  user={u}
                  admin={selectedChat.groupAdmin}
                  showRemove={
                    isGroupAdmin || String(u._id) === String(user._id)
                  }
                  handleFunction={() => handleRemove(u)}
                />
              ))}
            </Box>

            <Divider borderColor={isDark ? "#2A3942" : "#E2E8F0"} mb={3} />

            {/* Rename Group */}
            <FormControl mb={3}>
              <FormLabel fontSize="xs" fontWeight="bold" color="#00A884" mb={1}>
                RENAME GROUP
              </FormLabel>
              <HStack>
                <Input
                  placeholder="New Group Name"
                  value={groupChatName}
                  onChange={(e) => setGroupChatName(e.target.value)}
                  bg={isDark ? "#2A3942" : "#F8FAFC"}
                  borderColor={isDark ? "#3E4F5B" : "#CBD5E1"}
                  focusBorderColor="#00A884"
                  size="sm"
                  borderRadius="md"
                />
                <Button
                  variant="solid"
                  bg="#00A884"
                  _hover={{ bg: "#008F6F" }}
                  color="white"
                  size="sm"
                  isLoading={renameloading}
                  onClick={handleRename}
                >
                  Update
                </Button>
              </HStack>
            </FormControl>

            {/* Add Group Member */}
            {isGroupAdmin && (
              <FormControl mb={2}>
                <FormLabel fontSize="xs" fontWeight="bold" color="#00A884" mb={1}>
                  ADD GROUP MEMBER
                </FormLabel>
                <Input
                  placeholder="Search user by name or email to add..."
                  value={search}
                  mb={2}
                  onChange={(e) => handleSearch(e.target.value)}
                  bg={isDark ? "#2A3942" : "#F8FAFC"}
                  borderColor={isDark ? "#3E4F5B" : "#CBD5E1"}
                  focusBorderColor="#00A884"
                  size="sm"
                  borderRadius="md"
                />
              </FormControl>
            )}

            <Box maxH="180px" overflowY="auto">
              {loading ? (
                <Box d="flex" justifyContent="center" py={3}>
                  <Spinner size="md" color="#00A884" />
                </Box>
              ) : isGroupAdmin && searchResult?.length === 0 ? (
                <Text fontSize="xs" color="gray.500" textAlign="center" py={2}>
                  No additional users found to add
                </Text>
              ) : (
                isGroupAdmin &&
                searchResult?.slice(0, 6).map((u) => (
                  <UserListItem
                    key={u._id}
                    user={u}
                    handleFunction={() => handleAddUser(u)}
                  />
                ))
              )}
            </Box>
          </ModalBody>

          <ModalFooter justifyContent="space-between" pt={3}>
            <Button
              onClick={() => handleRemove(user)}
              variant="outline"
              colorScheme="orange"
              size="sm"
              isLoading={loading}
            >
              Leave Group
            </Button>

            {isGroupAdmin && (
              <Button
                leftIcon={<DeleteIcon />}
                onClick={handleDeleteGroup}
                colorScheme="red"
                size="sm"
                isLoading={deleteLoading}
              >
                Remove Group
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
};

export default UpdateGroupChatModal;
