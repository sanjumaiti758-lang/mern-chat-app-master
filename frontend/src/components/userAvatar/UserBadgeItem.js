import { CloseIcon } from "@chakra-ui/icons";
import { Badge } from "@chakra-ui/layout";

const UserBadgeItem = ({ user, handleFunction, admin, showRemove = true }) => {
  const adminId = admin && typeof admin === "object" ? admin._id : admin;
  const isAdmin = adminId && String(adminId) === String(user._id);

  return (
    <Badge
      px={2.5}
      py={1}
      borderRadius="full"
      m={1}
      mb={2}
      variant="solid"
      fontSize={12}
      bg={isAdmin ? "#008069" : "#00A884"}
      color="white"
      cursor={showRemove ? "pointer" : "default"}
      onClick={showRemove ? handleFunction : undefined}
      d="inline-flex"
      alignItems="center"
      gap={1}
    >
      <span>
        {user.name}
        {isAdmin && " (Admin)"}
      </span>
      {showRemove && <CloseIcon boxSize={2.5} ml={1} />}
    </Badge>
  );
};

export default UserBadgeItem;
