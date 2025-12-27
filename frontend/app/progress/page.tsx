"use client";

import { useEffect, useState } from "react";
import {
  Badge,
  Box,
  Card,
  CardBody,
  Flex,
  Heading,
  Spinner,
  Stack,
  Text,
  useToast,
  SimpleGrid,
  Progress as ChakraProgress
} from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";

type RoomProgress = {
  room_slug: string;
  room_title: string;
  points: number;
  completed: boolean;
};

type UserProgress = {
  user_id: number;
  email: string;
  total_points: number;
  rooms: RoomProgress[];
};

export default function ProgressPage() {
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const router = useRouter();

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const res = await api.get("/users/me/progress");
        setProgress(res.data);
      } catch (err: any) {
        if (err?.response?.status === 401) {
          router.push("/login");
          toast({ status: "warning", title: "Login required", description: "Please sign in to view progress." });
        } else {
          toast({ status: "error", title: "Unable to load progress", description: "Check backend availability." });
        }
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, [router, toast]);

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center">
        <Spinner />
      </Flex>
    );
  }

  if (!progress) return null;

  return (
    <Box px={{ base: 4, lg: 10 }} py={6}>
      <Flex justify="space-between" align="center" mb={6} wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Your Progress</Heading>
          <Text color="gray.300">{progress.email}</Text>
        </Box>
        <Badge colorScheme="teal" px={3} py={1} borderRadius="full">
          Total Points: {progress.total_points}
        </Badge>
      </Flex>

      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
        {progress.rooms.map((room) => (
          <Card
            key={room.room_slug}
            bg="rgba(255,255,255,0.02)"
            border="1px solid rgba(255,255,255,0.06)"
            _hover={{ borderColor: "teal.300", transform: "translateY(-2px)" }}
            transition="all 0.2s ease"
          >
            <CardBody>
              <Stack spacing={3}>
                <Flex align="center" gap={3} justify="space-between">
                  <Box>
                    <Heading size="md">{room.room_title}</Heading>
                    <Text fontSize="sm" color="gray.400">
                      {room.room_slug}
                    </Text>
                  </Box>
                  <Badge colorScheme={room.completed ? "green" : "gray"}>{room.completed ? "Completed" : "In progress"}</Badge>
                </Flex>
                <Flex align="center" gap={2}>
                  <Badge colorScheme="pink">Points: {room.points}</Badge>
                  <ChakraProgress
                    flex="1"
                    size="sm"
                    value={room.completed ? 100 : Math.min(90, room.points)} /* simplistic visual */
                    colorScheme="teal"
                    borderRadius="md"
                    background="rgba(255,255,255,0.06)"
                  />
                </Flex>
              </Stack>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>
    </Box>
  );
}
