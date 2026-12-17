import { Avatar } from "@chakra-ui/avatar";
import { Box, Text } from "@chakra-ui/layout";
import { useColorMode } from "@chakra-ui/react";

const UserListItem = ({ user, handleFunction }) => {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  if (!user) return null;

  return (
    <Box
      onClick={handleFunction}
      cursor="pointer"
      bg={isDark ? "#2A3942" : "#F0F2F5"}
      _hover={{
        background: "#00A884",
        color: "white",
      }}
      w="100%"
      d="flex"
      alignItems="center"
      color={isDark ? "#E9EDEF" : "#111B21"}
      px={3}
      py={2}
      mb={2}
      borderRadius="lg"
      transition="all 0.15s ease"
    >
      <Avatar
        mr={3}
        size="sm"
        cursor="pointer"
        name={user.name}
        src={user.pic}
      />
      <Box overflow="hidden">
        <Text fontWeight="600" fontSize="sm" isTruncated>
          {user.name}
        </Text>
        <Text fontSize="xs" opacity={0.85} isTruncated>
          <b>Email : </b>
          {user.email}
        </Text>
      </Box>
    </Box>
  );
};

export default UserListItem;
