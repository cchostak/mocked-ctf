"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  Divider,
  Flex,
  Heading,
  List,
  ListIcon,
  ListItem,
  Spinner,
  Stack,
  Text,
  useToast
} from "@chakra-ui/react";
import { CheckCircleIcon, UnlockIcon } from "@chakra-ui/icons";
import { api } from "../../../lib/api";
import { MockTerminal, RoomState } from "../../../components/terminal/MockTerminal";

type Room = {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  tags: string;
  flags: { id: number; flag_value: string; description: string }[];
};

export default function RoomDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const [room, setRoom] = useState<Room | null>(null);
  const [state, setState] = useState<RoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const router = useRouter();

  useEffect(() => {
    if (!slug) return;
    const fetchData = async () => {
      try {
        const [roomRes, stateRes] = await Promise.all([api.get(`/rooms/${slug}`), api.get(`/rooms/${slug}/state`)]);
        setRoom(roomRes.data);
        setState(stateRes.data);
      } catch (err) {
        toast({
          status: "error",
          title: "Unable to load room",
          description: "Check authentication and backend status."
        });
        router.push("/login");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug, toast, router]);

  const handleReset = async () => {
    await api.post(`/rooms/${slug}/reset`);
    const stateRes = await api.get(`/rooms/${slug}/state`);
    setState(stateRes.data);
    toast({ status: "info", title: "Room reset", description: "State cleared." });
  };

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center">
        <Spinner />
      </Flex>
    );
  }

  if (!room) return null;

  return (
    <Box px={{ base: 4, lg: 10 }} py={6}>
      <Flex justify="space-between" align="center" mb={4} gap={4} wrap="wrap">
        <Box>
          <Flex align="center" gap={3}>
            <Heading size="lg">{room.title}</Heading>
            <Badge colorScheme="teal" textTransform="capitalize">
              {room.difficulty}
            </Badge>
            <Badge colorScheme="pink">Points: {state?.points ?? 0}</Badge>
          </Flex>
          <Text color="gray.300" mt={1}>
            {room.description}
          </Text>
        </Box>
        <Flex gap={2} align="center">
          {room.tags
            ?.split(",")
            .filter(Boolean)
            .map((tag) => (
              <Badge key={tag} colorScheme="gray">
                {tag}
              </Badge>
            ))}
          <Button onClick={handleReset} variant="outline" colorScheme="teal" size="sm">
            Reset
          </Button>
        </Flex>
      </Flex>
      <Flex gap={6} direction={{ base: "column", lg: "row" }}>
        <Box flex="2">
          <MockTerminal slug={slug} onStateChange={(next) => setState(next)} />
        </Box>
        <Box flex="1">
          <Card bg="rgba(255,255,255,0.02)" border="1px solid rgba(255,255,255,0.06)">
            <CardBody>
              <Stack spacing={3}>
                <Heading size="sm">Flags</Heading>
                <Divider />
                <List spacing={2}>
                  {room.flags?.map((flag) => {
                    const discovered = state?.discovered_flags?.includes(flag.flag_value);
                    return (
                      <ListItem key={flag.id} display="flex" alignItems="center" gap={2} color="gray.200">
                        <ListIcon as={discovered ? CheckCircleIcon : UnlockIcon} color={discovered ? "teal.300" : "gray.500"} />
                        <Box>
                          <Text fontWeight="bold">{flag.flag_value}</Text>
                          <Text fontSize="sm" color="gray.400">
                            {flag.description}
                          </Text>
                        </Box>
                      </ListItem>
                    );
                  })}
                </List>
                {state?.completed && (
                  <Badge colorScheme="green" alignSelf="flex-start">
                    Completed
                  </Badge>
                )}
              </Stack>
            </CardBody>
          </Card>
        </Box>
      </Flex>
    </Box>
  );
}
