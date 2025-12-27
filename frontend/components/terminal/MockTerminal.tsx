"use client";

import { Box, Flex, Input, Text, useToast } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";

type TerminalLine = {
  id: number;
  content: string;
  variant?: "error" | "hint" | "effect";
};

export type RoomState = {
  current_directory: string;
  discovered_files: string[];
  discovered_flags: string[];
  completed: boolean;
  points?: number;
};

export function MockTerminal({ slug, onStateChange }: { slug: string; onStateChange?: (state: RoomState) => void }) {
  const [history, setHistory] = useState<TerminalLine[]>([
    { id: 0, content: "Welcome to the mocked terminal. No commands are executed on a real system." }
  ]);
  const [input, setInput] = useState("");
  const [promptPath, setPromptPath] = useState("/");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const lineId = useRef(1);
  const historyRef = useRef<string[]>([]);
  const historyIndex = useRef(-1);

  useEffect(() => {
    inputRef.current?.focus();
    const fetchState = async () => {
      try {
        const res = await api.get(`/rooms/${slug}/state`);
        const state: RoomState = res.data;
        setPromptPath(state.current_directory);
        onStateChange?.(state);
      } catch (err) {
        toast({
          status: "error",
          title: "State unavailable",
          description: "Ensure you are logged in and the backend is running."
        });
      }
    };
    fetchState();
  }, [slug, toast, onStateChange]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [input]);

  const appendLine = (content: string, variant?: TerminalLine["variant"]) => {
    setHistory((prev) => [...prev, { id: lineId.current++, content, variant }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const command = input;
    historyRef.current.push(command);
    historyIndex.current = historyRef.current.length;
    appendLine(`user@${slug}:${promptPath}$ ${command}`);
    setInput("");
    setLoading(true);
    try {
      const res = await api.post(`/rooms/${slug}/command`, { command });
      const { stdout, stderr, effects } = res.data;
      if (stdout) appendLine(stdout);
      if (stderr) appendLine(stderr, "error");
      if (effects?.unlocked_flags?.length) {
        appendLine(`Flags unlocked: ${effects.unlocked_flags.join(", ")}`, "effect");
      }
      if (effects?.unlocked_files?.length) {
        appendLine(`Files unlocked: ${effects.unlocked_files.join(", ")}`, "effect");
      }
      if (effects?.awarded_points) {
        appendLine(`Points awarded: ${effects.awarded_points} (total: ${effects.total_points ?? "?"})`, "effect");
      }
      if (effects?.hints?.length) {
        effects.hints.forEach((hint: string) => appendLine(`Hint: ${hint}`, "hint"));
      }

      // Refresh state for prompt path
      const stateRes = await api.get(`/rooms/${slug}/state`);
      const state: RoomState = stateRes.data;
      setPromptPath(state.current_directory);
      onStateChange?.(state);
    } catch (err) {
      appendLine("Command failed. Check authentication or backend status.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyIndex.current > 0) {
        historyIndex.current -= 1;
        setInput(historyRef.current[historyIndex.current] || "");
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex.current < historyRef.current.length - 1) {
        historyIndex.current += 1;
        setInput(historyRef.current[historyIndex.current] || "");
      } else {
        historyIndex.current = historyRef.current.length;
        setInput("");
      }
    }
  };

  return (
    <Box
      bg="rgba(2,6,23,0.9)"
      border="1px solid rgba(255,255,255,0.08)"
      borderRadius="lg"
      p={4}
      minH="400px"
      maxH="520px"
      overflowY="auto"
      fontFamily="var(--font-mono)"
      onClick={() => inputRef.current?.focus()}
    >
      {history.map((line) => (
        <Text
          key={line.id}
          color={
            line.variant === "error" ? "red.300" : line.variant === "hint" ? "yellow.300" : "terminal.green"
          }
          whiteSpace="pre-wrap"
        >
          {line.content}
        </Text>
      ))}
      <form onSubmit={handleSubmit}>
        <Flex align="center" mt={2} gap={2}>
          <Text color="terminal.green" fontWeight="bold">
            user@{slug}:{promptPath}$
          </Text>
          <Input
            variant="unstyled"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            ref={inputRef}
            disabled={loading}
            autoFocus
          />
        </Flex>
      </form>
    </Box>
  );
}
