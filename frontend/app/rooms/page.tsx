"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  Flex,
  Heading,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  useToast
} from "@chakra-ui/react";
import { api } from "../../lib/api";

type Room = {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  tags: string;
};

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const res = await api.get("/rooms");
        setRooms(res.data);
      } catch (err) {
        toast({
          status: "error",
          title: "Unable to load rooms",
          description: "Check that the backend is running and you are logged in."
        });
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, [toast]);

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center">
        <Spinner />
      </Flex>
    );
  }

  return (
    <Box px={8} py={10}>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">Rooms</Heading>
        <Badge colorScheme="purple" px={3} py={1} borderRadius="full">
          Mocked Labs
        </Badge>
        <Link href="/progress">
          <Button size="sm" colorScheme="teal" variant="outline">
            View Progress
          </Button>
        </Link>
      </Flex>
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
        {rooms.map((room) => (
          <Link key={room.slug} href={`/rooms/${room.slug}`}>
            <Card
              bg="rgba(255,255,255,0.02)"
              border="1px solid rgba(255,255,255,0.06)"
              _hover={{ borderColor: "teal.300", transform: "translateY(-2px)" }}
              transition="all 0.2s ease"
            >
              <CardBody>
                <Stack spacing={3}>
                  <Flex align="center" gap={3}>
                    <Heading size="md">{room.title}</Heading>
                    <Badge colorScheme="teal" textTransform="capitalize">
                      {room.difficulty}
                    </Badge>
                  </Flex>
                  <Text color="gray.300">{room.description}</Text>
                  <Flex gap={2} wrap="wrap">
                    {room.tags?.split(",").filter(Boolean).map((tag) => (
                      <Badge key={tag} colorScheme="gray">
                        {tag}
                      </Badge>
                    ))}
                  </Flex>
                </Stack>
              </CardBody>
            </Card>
          </Link>
        ))}
      </SimpleGrid>
    </Box>
  );
}
