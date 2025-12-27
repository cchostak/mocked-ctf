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
import Link from "next/link";
import { api, setToken } from "../../lib/api";

export default function RegisterPage() {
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

  const handleRegister = async (e: React.FormEvent) => {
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
      await api.post("/auth/register", { email, password });
      const res = await api.post("/auth/login", { email, password });
      setToken(res.data.access_token);
      toast({ status: "success", title: "Registered", description: "Account created." });
      router.push("/rooms");
    } catch (err) {
      toast({ status: "error", title: "Registration failed", description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex minH="100vh" align="center" justify="center" px={6}>
      <Box bg="rgba(255,255,255,0.02)" border="1px solid rgba(255,255,255,0.05)" borderRadius="lg" p={8} w="380px">
        <Stack spacing={4}>
          <Heading size="lg" textAlign="center">
            Register
          </Heading>
          <form onSubmit={handleRegister}>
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
                Create account
              </Button>
            </Stack>
          </form>
          <Text fontSize="sm" color="gray.400" textAlign="center">
            Already registered?{" "}
            <Link href="/login">
              <Text as="span" color="teal.200">
                Go to login
              </Text>
            </Link>
          </Text>
        </Stack>
      </Box>
    </Flex>
  );
}
