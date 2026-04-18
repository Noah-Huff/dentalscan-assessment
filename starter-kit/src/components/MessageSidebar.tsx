"use client";

import React, { useState, useEffect, useRef } from "react";
import { Send, MessageCircle } from "lucide-react";

interface Message {
  id: string;
  content: string;
  sender: string;
  createdAt: string;
}

interface Props {
  scanId: string;
}

export default function MessageSidebar({ scanId }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/messaging?scanId=${scanId}`)
      .then((r) => r.json())
      .then((data) => setMessages(data.messages ?? []));
  }, [scanId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scanId: threadId ? undefined : scanId,
          threadId: threadId ?? undefined,
          content: text,
          sender: "patient",
        }),
      });
      const data = await res.json();
      if (data.thread?.id) setThreadId(data.thread.id);
      if (data.message) setMessages((prev) => [...prev, data.message]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full max-w-md flex flex-col bg-zinc-900 border-t border-zinc-800" style={{ height: 320 }}>
      <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800 shrink-0">
        <MessageCircle size={15} className="text-blue-400" />
        <span className="text-sm font-semibold">Message Your Clinic</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {messages.length === 0 && (
          <p className="text-zinc-600 text-xs text-center mt-6">
            Have a question about your scan? Send a message.
          </p>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === "patient" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                msg.sender === "patient"
                  ? "bg-blue-600 text-white rounded-br-sm"
                  : "bg-zinc-700 text-zinc-100 rounded-bl-sm"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="px-3 pb-3 pt-2 border-t border-zinc-800 flex gap-2 shrink-0">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          placeholder="Type a message…"
          className="flex-1 bg-zinc-800 rounded-full px-4 py-2 text-sm outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-zinc-600"
        />
        <button
          onClick={send}
          disabled={!input.trim() || sending}
          className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform shrink-0"
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
