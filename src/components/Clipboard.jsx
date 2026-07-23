import { useEffect, useRef, useState } from "react";
import { FaCopy, FaPaste, FaTrash } from "react-icons/fa";
import supabase from "../lib/supabase";

export default function Clipboard() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("Loading...");
  const [lastUpdated, setLastUpdated] = useState("");
  const [toast, setToast] = useState("");

  const debounceTimer = useRef(null);

  // -----------------------------
  // Load initial clipboard
  // -----------------------------
  useEffect(() => {
    loadClipboard();

    const channel = supabase
      .channel("clipboard-sync")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "clipboard",
        },
        (payload) => {
          setText(payload.new.text || "");
          setStatus("Synced");
          setLastUpdated(new Date().toLocaleTimeString());
        }
      )
      .subscribe();

    return () => {
      clearTimeout(debounceTimer.current);
      supabase.removeChannel(channel);
    };
  }, []);

  // -----------------------------
  // Keyboard shortcuts
  // -----------------------------
  useEffect(() => {
    const handleKey = async (e) => {
      // Ctrl+S
      if (e.ctrlKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        await saveClipboard(text);
        showToast("Saved");
      }

      // Ctrl+Shift+C
      if (
        e.ctrlKey &&
        e.shiftKey &&
        e.key.toLowerCase() === "c"
      ) {
        e.preventDefault();
        await copyText();
      }

      // Ctrl+V anywhere
      if (e.ctrlKey && e.key.toLowerCase() === "v") {
        setTimeout(async () => {
          try {
            const value = await navigator.clipboard.readText();
            setText(value);
            await saveClipboard(value);
            showToast("Pasted");
          } catch {}
        }, 50);
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [text]);

  // -----------------------------
  // Helpers
  // -----------------------------
  function showToast(message) {
    setToast(message);

    setTimeout(() => {
      setToast("");
    }, 1500);
  }

  async function loadClipboard() {
    const { data, error } = await supabase
      .from("clipboard")
      .select("*")
      .eq("id", 1);

    if (error) {
      console.error(error);
      setStatus("Error");
      return;
    }

    if (data.length) {
      setText(data[0].text || "");
      setStatus("Synced");
      setLastUpdated(new Date().toLocaleTimeString());
    }
  }

  async function saveClipboard(value) {
    setStatus("Saving...");

    const { error } = await supabase
      .from("clipboard")
      .update({
        text: value,
      })
      .eq("id", 1);

    if (error) {
      console.error(error);
      setStatus("Error");
      return;
    }

    setStatus("Synced");
    setLastUpdated(new Date().toLocaleTimeString());
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied");
    } catch {
      showToast("Copy failed");
    }
  }

  async function pasteText() {
    try {
      const value = await navigator.clipboard.readText();

      setText(value);

      await saveClipboard(value);

      showToast("Pasted");
    } catch {
      showToast("Clipboard permission denied");
    }
  }

  async function clearText() {
    setText("");
    await saveClipboard("");
    showToast("Cleared");
  }

  function handleTyping(value) {
    setText(value);
    setStatus("Saving...");

    clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(() => {
      saveClipboard(value);
    }, 300);
  }

  return (
    <div className="w-full max-w-4xl rounded-2xl bg-slate-800 p-6 shadow-2xl">

      <h1 className="mb-6 text-center text-3xl font-bold text-green-400">
        ⚡ Quick Clipboard
      </h1>

      <textarea
        autoFocus
        value={text}
        onChange={(e) => handleTyping(e.target.value)}
        placeholder="Paste or type anything..."
        className="h-96 w-full resize-none rounded-xl border border-slate-700 bg-slate-900 p-4 text-white outline-none focus:border-green-500"
      />

      <div className="mt-6 flex flex-wrap justify-center gap-4">

        <button
          onClick={copyText}
          className="rounded-xl bg-green-500 px-6 py-3 font-semibold transition hover:bg-green-600"
        >
          <FaCopy className="mr-2 inline" />
          Copy
        </button>

        <button
          onClick={pasteText}
          className="rounded-xl bg-blue-500 px-6 py-3 font-semibold transition hover:bg-blue-600"
        >
          <FaPaste className="mr-2 inline" />
          Paste
        </button>

        <button
          onClick={clearText}
          className="rounded-xl bg-red-500 px-6 py-3 font-semibold transition hover:bg-red-600"
        >
          <FaTrash className="mr-2 inline" />
          Clear
        </button>

      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between text-sm text-slate-300">

        <span>
          {text.length} characters
        </span>

        <span>
          {status}
        </span>

        <span>
          {lastUpdated && `Updated ${lastUpdated}`}
        </span>

      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 rounded-lg bg-green-500 px-5 py-3 font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}