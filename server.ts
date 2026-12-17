import express from "express";
import path from "path";
import fs from "fs/promises";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function buildFileTree(dirPath: string, name: string): Promise<any> {
  const stats = await fs.stat(dirPath);
  if (stats.isDirectory()) {
    const children = await fs.readdir(dirPath);
    const childrenNodes = [];
    for (const child of children) {
      if (child.startsWith('.') || child === 'node_modules' || child === '__pycache__') continue;
      const childNode = await buildFileTree(path.join(dirPath, child), child);
      if (childNode) {
        childrenNodes.push(childNode);
      }
    }
    childrenNodes.sort((a, b) => {
      if (a.type === b.type) return a.name.localeCompare(b.name);
      return a.type === 'folder' ? -1 : 1;
    });
    return { name, type: 'folder', children: childrenNodes, path: dirPath };
  } else {
    let language = 'text';
    if (name.endsWith('.json')) language = 'json';
    else if (name.endsWith('.md')) language = 'markdown';
    else if (name.endsWith('.toml')) language = 'toml';
    else if (name.endsWith('.ts') || name.endsWith('.tsx')) language = 'typescript';
    else if (name.endsWith('.sh')) language = 'shell';
    else if (name.endsWith('.py')) language = 'python';

    return { name, type: 'file', language, path: dirPath };
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/files", async (req, res) => {
    try {
      const rootPath = path.join(process.cwd(), "codex-kata-profile");
      const tree = await buildFileTree(rootPath, "codex-kata-profile");
      res.json([tree]);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/files/content", async (req, res) => {
    try {
      const filePath = req.query.path as string;
      if (!filePath) {
         return res.status(400).json({ error: "Invalid path" });
      }
      // Ensure path is inside codex-kata-profile for safety
      if (!filePath.includes("codex-kata-profile")) {
         return res.status(403).json({ error: "Access denied" });
      }
      const content = await fs.readFile(filePath, "utf-8");
      res.json({ content });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const { messages } = req.body;
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Invalid messages format" });
      }

      let systemInstruction = "You are Codex, a highly capable coding assistant.";
      try {
        const agentsMdPath = path.join(process.cwd(), "codex-kata-profile", "AGENTS.md");
        const agentsMdContent = await fs.readFile(agentsMdPath, "utf-8");
        systemInstruction = "You are Codex. Follow these system rules:\n\n" + agentsMdContent;
      } catch (e) {}

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: messages.map((m: any) => ({
          role: m.role === 'assistant' ? 'model' : m.role,
          parts: [{ text: m.content }]
        })),
        config: {
          systemInstruction: systemInstruction,
        }
      });
      
      const reply = response.text || "I'm sorry, I couldn't generate a response.";
      res.json({ reply });
    } catch (err) {
      console.error("Chat error:", err);
      res.status(500).json({ error: "Failed to generate response." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
