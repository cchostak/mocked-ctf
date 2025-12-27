import Link from "next/link";
import { Box, Button, Flex, Heading, Text } from "@chakra-ui/react";

export default function HomePage() {
  return (
    <Flex minH="100vh" align="center" justify="center" direction="column" gap={6} textAlign="center" px={6}>
      <Heading size="2xl" letterSpacing="tight">
        Mocked CTF Platform
      </Heading>
      <Text maxW="640px" color="gray.300">
        Build and play deterministic security labs without VMs. Rooms load from YAML, commands are simulated, and every
        action is testable.
      </Text>
      <Flex gap={4}>
        <Link href="/login">
          <Button colorScheme="teal">Login</Button>
        </Link>
        <Link href="/rooms">
          <Button variant="outline" colorScheme="teal">
            Browse Rooms
          </Button>
        </Link>
      </Flex>
    </Flex>
  );
}
