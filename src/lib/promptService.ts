import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';

// Schema for prompt template validation
const PromptVariableSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  type: z.enum(['string', 'number', 'boolean', 'array', 'object']),
  default: z.any().optional(),
});

const PromptTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  template: z.string(),
  variables: z.array(PromptVariableSchema),
  category: z.string(),
  tags: z.array(z.string()),
});

export type PromptVariable = z.infer<typeof PromptVariableSchema>;
export type PromptTemplate = z.infer<typeof PromptTemplateSchema>;

export interface PromptFilters {
  category?: string;
  tags?: string[];
}

export class PromptService {
  private prompts: PromptTemplate[] = [];
  private dataPath: string;

  constructor(dataPath = 'data/prompts.json') {
    this.dataPath = path.resolve(dataPath);
  }

  async loadPrompts(): Promise<void> {
    try {
      const data = await fs.readFile(this.dataPath, 'utf-8');
      const rawPrompts = JSON.parse(data);
      
      // Validate each prompt template
      this.prompts = rawPrompts.map((prompt: any) => {
        return PromptTemplateSchema.parse(prompt);
      });
      
      console.error(`Loaded ${this.prompts.length} prompt templates`);
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        console.error(`Prompt file not found: ${this.dataPath}`);
        this.prompts = [];
      } else {
        console.error('Failed to load prompts:', error);
        throw error;
      }
    }
  }

  async getPrompts(filters?: PromptFilters): Promise<PromptTemplate[]> {
    let filtered = this.prompts;

    if (filters?.category) {
      filtered = filtered.filter(p => p.category === filters.category);
    }

    if (filters?.tags && filters.tags.length > 0) {
      filtered = filtered.filter(p => 
        filters.tags!.some(tag => p.tags.includes(tag))
      );
    }

    return filtered;
  }

  async getPromptById(id: string): Promise<PromptTemplate | null> {
    return this.prompts.find(p => p.id === id) || null;
  }

  validateVariables(prompt: PromptTemplate, variables: Record<string, any>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check required variables
    for (const variable of prompt.variables) {
      if (variable.required && !(variable.name in variables)) {
        errors.push(`Missing required variable: ${variable.name}`);
      }
    }

    // Type validation could be added here
    // For now, we'll keep it simple

    return {
      valid: errors.length === 0,
      errors
    };
  }
}