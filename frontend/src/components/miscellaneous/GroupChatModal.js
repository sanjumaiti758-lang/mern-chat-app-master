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
  Spinner,
  Text,
  useColorMode,
} from "@chakra-ui/react";
import axios from "axios";
import { useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import UserBadgeItem from "../userAvatar/UserBadgeItem";
import UserListItem from "../userAvatar/UserListItem";

const GroupChatModal = ({ children }) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [groupChatName, setGroupChatName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [searchResult, setSearchResult] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const toast = useToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const { user, chats, setChats, setSelectedChat } = ChatState();

  const handleGroup = (userToAdd) => {
    if (selectedUsers.some((u) => u._id === userToAdd._id)) {
      toast({
        title: "User already added",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top",
      });
      return;
    }

    setSelectedUsers([...selectedUsers, userToAdd]);
  };

  const handleSearch = async (query) => {
    setSearch(query);
    if (!query || !query.trim()) {
      setSearchResult([]);
      return;
    }

    try {
      setLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };
      const { data } = await axios.get(`/api/user?search=${query.trim()}`, config);
      setLoading(false);
      setSearchResult(data);
    } catch (error) {
      setLoading(false);
      toast({
        title: "Error Occured!",
        description: "Failed to Load the Search Results",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "bottom-left",
      });
    }
  };

  const handleDelete = (delUser) => {
    setSelectedUsers(selectedUsers.filter((sel) => sel._id !== delUser._id));
  };

  const handleClose = () => {
    setGroupChatName("");
    setSelectedUsers([]);
    setSearch("");
    setSearchResult([]);
    onClose();
  };

  const handleSubmit = async () => {
    if (!groupChatName.trim() || selectedUsers.length === 0) {
      toast({
        title: "Please fill group name and add at least 1 member",
        status: "warning",
        duration: 4000,
        isClosable: true,
        position: "top",
      });
      return;
    }

    try {
      setSubmitLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      };
      const { data } = await axios.post(
        `/api/chat/group`,
        {
          name: groupChatName.trim(),
          users: JSON.stringify(selectedUsers.map((u) => u._id)),
        },
        config
      );
      setChats([data, ...(chats || [])]);
      setSelectedChat(data);
      setSubmitLoading(false);
      handleClose();
      toast({
        title: "New Group Chat Created!",
        status: "success",
        duration: 4000,
        isClosable: true,
        position: "bottom",
      });
    } catch (error) {
      setSubmitLoading(false);
      const msg =
        error.response?.data?.message ||
        (typeof error.response?.data === "string" ? error.response.data : "") ||
        error.message ||
        "Failed to Create the Chat";
      toast({
        title: "Failed to Create the Chat!",
        description: msg,
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "bottom",
      });
    }
  };

  return (
    <>
      <span onClick={onOpen}>{children}</span>

      <Modal onClose={handleClose} isOpen={isOpen} isCentered size="md">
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
          >
            Create Group Chat
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody d="flex" flexDir="column" alignItems="center">
            <FormControl mb={3}>
              <FormLabel fontSize="sm" fontWeight="600">
                Group Name
              </FormLabel>
              <Input
                placeholder="Enter Group Name"
                value={groupChatName}
                onChange={(e) => setGroupChatName(e.target.value)}
                bg={isDark ? "#2A3942" : "#F8FAFC"}
                borderColor={isDark ? "#3E4F5B" : "#CBD5E1"}
                focusBorderColor="#00A884"
              />
            </FormControl>
            <FormControl mb={2}>
              <FormLabel fontSize="sm" fontWeight="600">
                Add Members
              </FormLabel>
              <Input
                placeholder="Search users by name or email..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                bg={isDark ? "#2A3942" : "#F8FAFC"}
                borderColor={isDark ? "#3E4F5B" : "#CBD5E1"}
                focusBorderColor="#00A884"
              />
            </FormControl>
            <Box w="100%" d="flex" flexWrap="wrap" mb={2}>
              {selectedUsers.map((u) => (
                <UserBadgeItem
                  key={u._id}
                  user={u}
                  handleFunction={() => handleDelete(u)}
                />
              ))}
            </Box>
            <Box w="100%" maxH="200px" overflowY="auto">
              {loading ? (
                <Box d="flex" justifyContent="center" py={3}>
                  <Spinner color="#00A884" />
                </Box>
              ) : search && searchResult.length === 0 ? (
                <Text fontSize="sm" color="gray.500" textAlign="center" py={2}>
                  No users found
                </Text>
              ) : (
                searchResult?.slice(0, 5).map((u) => (
                  <UserListItem
                    key={u._id}
                    user={u}
                    handleFunction={() => handleGroup(u)}
                  />
                ))
              )}
            </Box>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              bg="#00A884"
              _hover={{ bg: "#008F6F" }}
              color="white"
              isLoading={submitLoading}
            >
              Create Group
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
};

export default GroupChatModal;
