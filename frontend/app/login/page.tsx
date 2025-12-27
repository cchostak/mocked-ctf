"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  Input,
  Stack,
  Text,
  useToast
} from "@chakra-ui/react";
import { api, setToken } from "../../lib/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const router = useRouter();

  const isValid = email.includes("@") && password.length >= 8 && password.length <= 72;

  const errMessage = (err: unknown) => {
    const anyErr = err as any;
    return (
      anyErr?.response?.data?.detail ||
      anyErr?.message ||
      "Request failed. Check inputs, password length (<=72), and backend availability."
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      toast({
        status: "error",
        title: "Invalid input",
        description: "Enter a valid email and a password between 8 and 72 characters."
      });
      return;
    }
    setLoading(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      setToken(res.data.access_token);
      router.push("/rooms");
    } catch (err) {
      toast({
        status: "error",
        title: "Login failed",
        description: errMessage(err),
        duration: 4000,
        isClosable: true
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!isValid) {
      toast({
        status: "error",
        title: "Invalid input",
        description: "Enter a valid email and a password between 8 and 72 characters."
      });
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/register", { email, password });
      toast({ status: "success", title: "Registered", description: "Account created. Logging in..." });
      const res = await api.post("/auth/login", { email, password });
      setToken(res.data.access_token);
      router.push("/rooms");
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = errMessage(err);
      if (status === 409 || detail?.toLowerCase().includes("already registered")) {
        // If already registered, fall back to login.
        try {
          const res = await api.post("/auth/login", { email, password });
          setToken(res.data.access_token);
          router.push("/rooms");
          toast({ status: "info", title: "Logged in", description: "Account already existed." });
          return;
        } catch (loginErr) {
          toast({ status: "error", title: "Registration failed", description: errMessage(loginErr) });
          return;
        }
      }
      toast({ status: "error", title: "Registration failed", description: detail });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex minH="100vh" align="center" justify="center" px={6}>
      <Box bg="rgba(255,255,255,0.02)" border="1px solid rgba(255,255,255,0.05)" borderRadius="lg" p={8} w="380px">
        <Stack spacing={4}>
          <Heading size="lg" textAlign="center">
            Login
          </Heading>
          <form onSubmit={handleSubmit}>
            <Stack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Email</FormLabel>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Password</FormLabel>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="super-secret"
                  maxLength={72}
                />
                <Text fontSize="xs" color="gray.400" mt={1}>
                  8-72 characters (bcrypt limit).
                </Text>
              </FormControl>
              <Button type="submit" colorScheme="teal" isLoading={loading} isDisabled={!isValid}>
                Login
              </Button>
              <Button onClick={handleRegister} variant="outline" colorScheme="teal" isLoading={loading} isDisabled={!isValid}>
                Quick Register
              </Button>
            </Stack>
          </form>
          <Text fontSize="sm" color="gray.400" textAlign="center">
            Deterministic labs, no shells or VMs.
          </Text>
        </Stack>
      </Box>
    </Flex>
  );
}
