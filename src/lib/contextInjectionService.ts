import { DocumentationService, DocumentationResult, LibraryDetectionResult } from './documentationService.js';

export interface EnhancedPromptResult {
  originalPrompt: string;
  enhancedPrompt: string;
  injectedContext: string;
  detectedLibraries: LibraryDetectionResult;
  documentation: DocumentationResult[];
}

export class ContextInjectionService {
  private documentationService: DocumentationService;

  constructor() {
    this.documentationService = new DocumentationService();
  }

  /**
   * Enhance a prompt with dynamically fetched documentation
   */
  async enhancePrompt(originalPrompt: string, options?: {
    includeExamples?: boolean;
    includeBestPractices?: boolean;
    includeApiReference?: boolean;
    maxContextLength?: number;
  }): Promise<EnhancedPromptResult> {
    const opts = {
      includeExamples: true,
      includeBestPractices: true,
      includeApiReference: true,
      maxContextLength: 5000,
      ...options
    };

    // Get enhanced context
    const context = await this.documentationService.getEnhancedContext(originalPrompt);
    
    // Build the injected context
    const injectedContext = this.buildInjectedContext(context.documentation, opts);
    
    // Create enhanced prompt
    const enhancedPrompt = this.createEnhancedPrompt(originalPrompt, injectedContext, context.contextSummary);

    return {
      originalPrompt,
      enhancedPrompt,
      injectedContext,
      detectedLibraries: context.detectedLibraries,
      documentation: context.documentation
    };
  }

  /**
   * Build the context section from documentation
   */
  private buildInjectedContext(documentation: DocumentationResult[], options: {
    includeExamples?: boolean;
    includeBestPractices?: boolean;
    includeApiReference?: boolean;
    maxContextLength?: number;
  }): string {
    if (documentation.length === 0) {
      return '';
    }

    const sections: string[] = [];

    documentation.forEach((doc, index) => {
      const docSections: string[] = [];
      
      // Add main content
      docSections.push(`## ${doc.source.name} v${doc.source.version} (${doc.source.type})`);
      docSections.push(doc.content);

      // Add API reference if requested
      if (options.includeApiReference && doc.apiReference) {
        docSections.push(`### API Reference`);
        docSections.push(doc.apiReference);
      }

      // Add examples if requested
      if (options.includeExamples && doc.examples.length > 0) {
        docSections.push(`### Examples`);
        doc.examples.forEach((example, i) => {
          docSections.push(`#### Example ${i + 1}`);
          docSections.push('```' + (doc.source.name.toLowerCase().includes('go') ? 'go' : 'typescript'));
          docSections.push(example);
          docSections.push('```');
        });
      }

      // Add best practices if requested
      if (options.includeBestPractices && doc.bestPractices.length > 0) {
        docSections.push(`### Best Practices`);
        doc.bestPractices.forEach(practice => {
          docSections.push(`- ${practice}`);
        });
      }

      sections.push(docSections.join('\n\n'));
    });

    const fullContext = sections.join('\n\n---\n\n');

    // Truncate if too long
    if (options.maxContextLength && fullContext.length > options.maxContextLength) {
      return fullContext.substring(0, options.maxContextLength) + '\n\n[Content truncated due to length...]';
    }

    return fullContext;
  }

  /**
   * Create the enhanced prompt with injected context
   */
  private createEnhancedPrompt(originalPrompt: string, injectedContext: string, contextSummary: string): string {
    if (!injectedContext) {
      return originalPrompt;
    }

    const enhancedPrompt = `# Enhanced Prompt with Dynamic Documentation

${contextSummary}

## Injected Documentation Context

${injectedContext}

---

## Original Request

${originalPrompt}

## Instructions

You are an AI coding assistant with access to the above up-to-date documentation and examples. When responding:

1. **Use the provided documentation** - Reference the specific APIs, patterns, and examples shown above
2. **Follow the detected library conventions** - Use the component library for UI elements, Go wrappers for backend tasks
3. **Apply best practices** - Implement the best practices mentioned in the documentation
4. **Avoid hallucination** - Only use APIs and patterns that are documented above
5. **Be version-aware** - Use features appropriate for the versions specified above

Please ensure your response strictly follows the documentation provided and uses the latest patterns and APIs shown in the examples.`;

    return enhancedPrompt;
  }

  /**
   * Enhance a code generation prompt specifically
   */
  async enhanceCodeGenerationPrompt(
    language: string,
    functionality: string,
    requirements: string[] = [],
    additionalContext: string = ''
  ): Promise<EnhancedPromptResult> {
    const originalPrompt = `Generate ${language} code for ${functionality}.

Requirements:
${requirements.map(req => `- ${req}`).join('\n')}

${additionalContext ? `Additional context:\n${additionalContext}` : ''}

Please provide clean, well-documented code with error handling and following best practices.`;

    return this.enhancePrompt(originalPrompt);
  }

  /**
   * Enhance a code review prompt specifically
   */
  async enhanceCodeReviewPrompt(
    language: string,
    code: string,
    focusAreas: string[] = ['Security', 'Performance', 'Maintainability', 'Best Practices']
  ): Promise<EnhancedPromptResult> {
    const originalPrompt = `Please review this ${language} code for:

${focusAreas.map(area => `- ${area}`).join('\n')}

Code to review:
\`\`\`${language}
${code}
\`\`\`

Provide feedback on code quality, potential issues, and suggestions for improvement.`;

    return this.enhancePrompt(originalPrompt);
  }

  /**
   * Detect libraries without enhancing prompt (for analysis)
   */
  async detectLibrariesInCode(code: string): Promise<LibraryDetectionResult> {
    return this.documentationService.detectLibraries(code);
  }

  /**
   * Get documentation for specific sources
   */
  async getDocumentationForSources(sources: string[]): Promise<DocumentationResult[]> {
    const documentationSources = sources.map(name => ({
      name,
      type: 'library' as const
    }));

    return this.documentationService.fetchMultipleDocumentation(documentationSources);
  }
}