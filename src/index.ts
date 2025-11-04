#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { PromptService } from './lib/promptService.js';
import { RendererService } from './lib/rendererService.js';
import path from 'path';
import { fileURLToPath } from 'url';

// Get the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize services with explicit path to data
const dataPath = path.join(__dirname, '..', 'data', 'prompts.json');
const promptService = new PromptService(dataPath);
const rendererService = new RendererService();

// Create MCP server
const mcpServer = new McpServer({
  name: 'mcp-prompt-server',
  version: '1.0.0',
});

// Register MCP tools
mcpServer.registerTool(
  'listPrompts',
  {
    title: 'List Prompt Templates',
    description: 'Get all available prompt templates',
    inputSchema: {
      category: z.string().optional().describe('Filter by category'),
      tags: z.array(z.string()).optional().describe('Filter by tags'),
    },
  },
  async ({ category, tags }) => {
    const prompts = await promptService.getPrompts({ category, tags });
    
    // Format prompts for better readability in chat
    const promptList = prompts.map(prompt => 
      `**${prompt.name}** (${prompt.id})\n` +
      `${prompt.description}\n` +
      `Category: ${prompt.category}\n` +
      `Variables: ${prompt.variables.map(v => v.name).join(', ') || 'None'}\n` +
      `Tags: ${prompt.tags.join(', ') || 'None'}`
    ).join('\n\n---\n\n');

    const summary = `Found ${prompts.length} prompt template${prompts.length !== 1 ? 's' : ''}${category ? ` in category "${category}"` : ''}${tags ? ` with tags [${tags.join(', ')}]` : ''}:\n\n`;

    return {
      content: [
        {
          type: 'text',
          text: summary + promptList,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'getPrompt',
  {
    title: 'Get Prompt Template',
    description: 'Get a specific prompt template by ID',
    inputSchema: {
      id: z.string().describe('Prompt template ID'),
    },
  },
  async ({ id }) => {
    const prompt = await promptService.getPromptById(id);
    if (!prompt) {
      throw new Error(`Prompt template '${id}' not found`);
    }

    // Format prompt details for better readability
    const variables = prompt.variables.map(v => 
      `- **${v.name}** (${v.type}): ${v.description}${v.required ? ' *required*' : ''}`
    ).join('\n');

    const formattedPrompt = 
      `# ${prompt.name}\n\n` +
      `**ID:** ${prompt.id}\n` +
      `**Description:** ${prompt.description}\n` +
      `**Category:** ${prompt.category}\n` +
      `**Tags:** ${prompt.tags.join(', ') || 'None'}\n\n` +
      `## Variables\n${variables || 'No variables required'}\n\n` +
      `## Template\n\`\`\`\n${prompt.template}\n\`\`\``;

    return {
      content: [
        {
          type: 'text',
          text: formattedPrompt,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'renderPrompt',
  {
    title: 'Render Prompt Template',
    description: 'Render a prompt template with provided variables',
    inputSchema: {
      id: z.string().describe('Prompt template ID'),
      variables: z.record(z.any()).describe('Variables to substitute in template'),
    },
  },
  async ({ id, variables }) => {
    const prompt = await promptService.getPromptById(id);
    if (!prompt) {
      throw new Error(`Prompt template '${id}' not found`);
    }

    const rendered = rendererService.renderTemplate(prompt.template, variables);
    
    // Format the response with context
    const variablesList = Object.entries(variables).map(([key, value]) => 
      `- ${key}: ${JSON.stringify(value)}`
    ).join('\n');

    const response = 
      `# Rendered Prompt: ${prompt.name}\n\n` +
      `**Variables used:**\n${variablesList || 'None'}\n\n` +
      `---\n\n` +
      `${rendered}`;

    return {
      content: [
        {
          type: 'text',
          text: response,
        },
      ],
    };
  }
);

// HTTP Server setup
function createHttpServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  
  // Serve static files from public directory
  const publicPath = path.join(__dirname, '..', 'public');
  app.use(express.static(publicPath));

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'healthy', service: 'mcp-prompt-server' });
  });

  // Serve the main web application
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  });

  // REST API endpoints
  app.get('/api/prompts', async (req, res) => {
    try {
      const { category, tags } = req.query;
      const filters = {
        category: category as string,
        tags: tags ? (Array.isArray(tags) ? tags as string[] : [tags as string]) : undefined,
      };
      const prompts = await promptService.getPrompts(filters);
      res.json(prompts);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch prompts' });
    }
  });

  app.get('/api/prompts/:id', async (req, res) => {
    try {
      const prompt = await promptService.getPromptById(req.params.id);
      if (!prompt) {
        return res.status(404).json({ error: 'Prompt template not found' });
      }
      res.json(prompt);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch prompt' });
    }
  });

  app.post('/api/render', async (req, res) => {
    try {
      const { id, variables } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'Missing prompt template ID' });
      }

      const prompt = await promptService.getPromptById(id);
      if (!prompt) {
        return res.status(404).json({ error: 'Prompt template not found' });
      }

      const rendered = rendererService.renderTemplate(prompt.template, variables || {});
      res.json({ rendered, template: prompt });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to render prompt';
      res.status(500).json({ error: message });
    }
  });

  // MCP endpoint
  app.post('/mcp', async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on('close', () => {
      transport.close();
    });

    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  return app;
}

async function main() {
  const args = process.argv.slice(2);
  const isHttpMode = args.includes('--http');
  const port = parseInt(args.find(arg => arg.startsWith('--port='))?.split('=')[1] || '3000');

  try {
    // Load prompts
    await promptService.loadPrompts();

    if (isHttpMode) {
      // HTTP server mode
      const app = createHttpServer();
      app.listen(port, () => {
        console.error(`MCP Prompt Server running on http://localhost:${port}`);
        console.error('Endpoints:');
        console.error('  GET  /api/prompts       - List all prompt templates');
        console.error('  GET  /api/prompts/:id   - Get specific prompt template');
        console.error('  POST /api/render        - Render prompt with variables');
        console.error('  POST /mcp               - MCP protocol endpoint');
      });
    } else {
      // STDIO mode (default for MCP)
      const transport = new StdioServerTransport();
      await mcpServer.connect(transport);
      console.error('MCP Prompt Server running on stdio');
    }
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.error('Shutting down...');
  process.exit(0);
});

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});