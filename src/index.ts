#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { PromptService } from './lib/promptService.js';
import { RendererService } from './lib/rendererService.js';
import { DocumentationService } from './lib/documentationService.js';
import { ContextInjectionService } from './lib/contextInjectionService.js';
import path from 'path';
import { fileURLToPath } from 'url';

// Get the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize services with explicit path to data
const dataPath = path.join(__dirname, '..', 'data', 'prompts.json');
const promptService = new PromptService(dataPath);
const rendererService = new RendererService();
const documentationService = new DocumentationService();
const contextInjectionService = new ContextInjectionService();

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

// Enhanced tools with documentation fetching
mcpServer.registerTool(
  'enhancedCodeGeneration',
  {
    title: 'Enhanced Code Generation',
    description: 'Generate code with dynamically fetched documentation and best practices',
    inputSchema: {
      language: z.string().describe('Programming language'),
      functionality: z.string().describe('What the code should accomplish'),
      requirements: z.array(z.string()).optional().describe('List of specific requirements'),
      additionalContext: z.string().optional().describe('Any additional context or constraints'),
    },
  },
  async ({ language, functionality, requirements = [], additionalContext = '' }) => {
    const enhanced = await contextInjectionService.enhanceCodeGenerationPrompt(
      language,
      functionality,
      requirements,
      additionalContext
    );

    return {
      content: [
        {
          type: 'text',
          text: `# Enhanced Code Generation Request\n\n${enhanced.injectedContext ? '**Documentation Context Loaded:**\n' + enhanced.detectedLibraries.frameworks.map(f => f.name).join(', ') + '\n\n' : ''}${enhanced.enhancedPrompt}`,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'enhancedCodeReview',
  {
    title: 'Enhanced Code Review',
    description: 'Review code with dynamically fetched documentation and framework-specific guidance',
    inputSchema: {
      language: z.string().describe('Programming language of the code'),
      code: z.string().describe('The code to review'),
      focusAreas: z.array(z.string()).optional().describe('Specific areas to focus on during review'),
    },
  },
  async ({ language, code, focusAreas = ['Security', 'Performance', 'Maintainability', 'Best Practices'] }) => {
    const enhanced = await contextInjectionService.enhanceCodeReviewPrompt(language, code, focusAreas);

    return {
      content: [
        {
          type: 'text',
          text: `# Enhanced Code Review\n\n**Libraries Detected:** ${enhanced.detectedLibraries.frameworks.concat(enhanced.detectedLibraries.libraries).map(l => l.name).join(', ') || 'None'}\n\n${enhanced.enhancedPrompt}`,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'detectLibraries',
  {
    title: 'Detect Libraries and Frameworks',
    description: 'Analyze code or text to detect libraries, frameworks, and components',
    inputSchema: {
      content: z.string().describe('Code or text to analyze'),
    },
  },
  async ({ content }) => {
    const detected = await contextInjectionService.detectLibrariesInCode(content);
    
    const summary = [
      `**Frameworks:** ${detected.frameworks.map(f => `${f.name} v${f.version}`).join(', ') || 'None'}`,
      `**Libraries:** ${detected.libraries.map(l => l.name).join(', ') || 'None'}`,
      `**Local Components:** ${detected.localComponents.map(c => c.name).join(', ') || 'None'}`,
      `**Internal Packages:** ${detected.internalPackages.map(p => p.name).join(', ') || 'None'}`
    ].join('\n');

    return {
      content: [
        {
          type: 'text',
          text: `# Library Detection Results\n\n${summary}\n\n**Note:** This detection helps determine which documentation to fetch for enhanced code generation and review.`,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'fetchDocumentation',
  {
    title: 'Fetch Documentation',
    description: 'Fetch documentation for specific libraries or frameworks',
    inputSchema: {
      sources: z.array(z.string()).describe('List of library/framework names to fetch documentation for'),
      includeExamples: z.boolean().optional().default(true).describe('Include code examples'),
      includeBestPractices: z.boolean().optional().default(true).describe('Include best practices'),
    },
  },
  async ({ sources, includeExamples = true, includeBestPractices = true }) => {
    const documentation = await contextInjectionService.getDocumentationForSources(sources);
    
    if (documentation.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No documentation found for the specified sources. Available sources include: React, Angular, Next.js, Local Component Library, Go Wrapper Packages.',
          },
        ],
      };
    }

    const formattedDocs = documentation.map(doc => {
      const sections = [
        `## ${doc.source.name} v${doc.source.version}`,
        doc.content
      ];

      if (includeExamples && doc.examples.length > 0) {
        sections.push('### Examples');
        doc.examples.forEach((example, i) => {
          sections.push(`#### Example ${i + 1}`);
          sections.push('```' + (doc.source.name.toLowerCase().includes('go') ? 'go' : 'typescript'));
          sections.push(example);
          sections.push('```');
        });
      }

      if (includeBestPractices && doc.bestPractices.length > 0) {
        sections.push('### Best Practices');
        sections.push(doc.bestPractices.map(p => `- ${p}`).join('\n'));
      }

      return sections.join('\n\n');
    }).join('\n\n---\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `# Documentation for ${sources.join(', ')}\n\n${formattedDocs}`,
        },
      ],
    };
  }
);

mcpServer.registerTool(
  'enhancePrompt',
  {
    title: 'Enhance Any Prompt',
    description: 'Enhance any prompt with dynamically fetched documentation',
    inputSchema: {
      prompt: z.string().describe('The original prompt to enhance'),
      includeExamples: z.boolean().optional().default(true).describe('Include code examples'),
      includeBestPractices: z.boolean().optional().default(true).describe('Include best practices'),
      includeApiReference: z.boolean().optional().default(true).describe('Include API reference'),
    },
  },
  async ({ prompt, includeExamples = true, includeBestPractices = true, includeApiReference = true }) => {
    const enhanced = await contextInjectionService.enhancePrompt(prompt, {
      includeExamples,
      includeBestPractices,
      includeApiReference
    });

    const contextSummary = enhanced.documentation.length > 0 
      ? `**Documentation Loaded:** ${enhanced.documentation.map(d => d.source.name).join(', ')}\n\n`
      : '**No specific documentation detected for this prompt.**\n\n';

    return {
      content: [
        {
          type: 'text',
          text: `# Enhanced Prompt\n\n${contextSummary}${enhanced.enhancedPrompt}`,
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

  // Enhanced API endpoints
  app.post('/api/enhance-code-generation', async (req, res) => {
    try {
      const { language, functionality, requirements = [], additionalContext = '' } = req.body;
      if (!language || !functionality) {
        return res.status(400).json({ error: 'Missing required fields: language, functionality' });
      }

      const enhanced = await contextInjectionService.enhanceCodeGenerationPrompt(
        language,
        functionality,
        requirements,
        additionalContext
      );

      res.json({
        enhanced: enhanced.enhancedPrompt,
        originalPrompt: enhanced.originalPrompt,
        detectedLibraries: enhanced.detectedLibraries,
        documentation: enhanced.documentation.map(doc => ({
          name: doc.source.name,
          version: doc.source.version,
          type: doc.source.type
        }))
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to enhance code generation prompt';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/enhance-code-review', async (req, res) => {
    try {
      const { language, code, focusAreas = ['Security', 'Performance', 'Maintainability', 'Best Practices'] } = req.body;
      if (!language || !code) {
        return res.status(400).json({ error: 'Missing required fields: language, code' });
      }

      const enhanced = await contextInjectionService.enhanceCodeReviewPrompt(language, code, focusAreas);

      res.json({
        enhanced: enhanced.enhancedPrompt,
        originalPrompt: enhanced.originalPrompt,
        detectedLibraries: enhanced.detectedLibraries,
        documentation: enhanced.documentation.map(doc => ({
          name: doc.source.name,
          version: doc.source.version,
          type: doc.source.type
        }))
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to enhance code review prompt';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/detect-libraries', async (req, res) => {
    try {
      const { content } = req.body;
      if (!content) {
        return res.status(400).json({ error: 'Missing required field: content' });
      }

      const detected = await contextInjectionService.detectLibrariesInCode(content);
      res.json(detected);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to detect libraries';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/fetch-documentation', async (req, res) => {
    try {
      const { sources, includeExamples = true, includeBestPractices = true } = req.body;
      if (!Array.isArray(sources) || sources.length === 0) {
        return res.status(400).json({ error: 'Missing or invalid sources array' });
      }

      const documentation = await contextInjectionService.getDocumentationForSources(sources);
      res.json(documentation);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch documentation';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/enhance-prompt', async (req, res) => {
    try {
      const { 
        prompt, 
        includeExamples = true, 
        includeBestPractices = true, 
        includeApiReference = true 
      } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Missing required field: prompt' });
      }

      const enhanced = await contextInjectionService.enhancePrompt(prompt, {
        includeExamples,
        includeBestPractices,
        includeApiReference
      });

      res.json({
        enhanced: enhanced.enhancedPrompt,
        originalPrompt: enhanced.originalPrompt,
        detectedLibraries: enhanced.detectedLibraries,
        documentation: enhanced.documentation.map(doc => ({
          name: doc.source.name,
          version: doc.source.version,
          type: doc.source.type
        }))
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to enhance prompt';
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
        console.error('Standard Endpoints:');
        console.error('  GET  /api/prompts                    - List all prompt templates');
        console.error('  GET  /api/prompts/:id                - Get specific prompt template');
        console.error('  POST /api/render                     - Render prompt with variables');
        console.error('Enhanced Endpoints:');
        console.error('  POST /api/enhance-code-generation    - Enhanced code generation with docs');
        console.error('  POST /api/enhance-code-review        - Enhanced code review with docs');
        console.error('  POST /api/detect-libraries           - Detect libraries in code/text');
        console.error('  POST /api/fetch-documentation        - Fetch docs for specific sources');
        console.error('  POST /api/enhance-prompt             - Enhance any prompt with docs');
        console.error('MCP Protocol:');
        console.error('  POST /mcp                            - MCP protocol endpoint');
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