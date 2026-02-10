#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NOTES_DIR = path.join(__dirname, "notes");

// Create server instance
const server = new Server(
  {
    name: "notes-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "list_notes",
        description: "List all available notes",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "read_note",
        description: "Read the contents of a specific note",
        inputSchema: {
          type: "object",
          properties: {
            filename: {
              type: "string",
              description: "Name of the note file to read",
            },
          },
          required: ["filename"],
        },
      },
      {
        name: "create_note",
        description: "Create a new note with the given content",
        inputSchema: {
          type: "object",
          properties: {
            filename: {
              type: "string",
              description: "Name for the new note file",
            },
            content: {
              type: "string",
              description: "Content of the note",
            },
          },
          required: ["filename", "content"],
        },
      },
      {
        name: "search_notes",
        description: "Search for notes containing specific text",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Text to search for in notes",
            },
          },
          required: ["query"],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_notes": {
        const files = await fs.readdir(NOTES_DIR);
        const noteFiles = files.filter((f) => f.endsWith(".txt"));
        return {
          content: [
            {
              type: "text",
              text: noteFiles.length > 0
                ? `Found ${noteFiles.length} notes:\n${noteFiles.join("\n")}\n\n(Looking in: ${NOTES_DIR})`
                : `No notes found.\n\n(Looking in: ${NOTES_DIR})`,
            },
          ],
        };
      }

      case "read_note": {
        const filePath = path.join(NOTES_DIR, args.filename);
        const content = await fs.readFile(filePath, "utf-8");
        return {
          content: [
            {
              type: "text",
              text: content,
            },
          ],
        };
      }

      case "create_note": {
        const filePath = path.join(NOTES_DIR, args.filename);
        await fs.writeFile(filePath, args.content, "utf-8");
        return {
          content: [
            {
              type: "text",
              text: `Note '${args.filename}' created successfully.`,
            },
          ],
        };
      }

      case "search_notes": {
        const files = await fs.readdir(NOTES_DIR);
        const noteFiles = files.filter((f) => f.endsWith(".txt"));
        const results = [];

        for (const file of noteFiles) {
          const filePath = path.join(NOTES_DIR, file);
          const content = await fs.readFile(filePath, "utf-8");
          if (content.toLowerCase().includes(args.query.toLowerCase())) {
            results.push(file);
          }
        }

        return {
          content: [
            {
              type: "text",
              text: results.length > 0
                ? `Found in ${results.length} notes:\n${results.join("\n")}`
                : `No notes found containing '${args.query}'.`,
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Notes MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
