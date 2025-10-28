export class RendererService {
  renderTemplate(template: string, variables: Record<string, any> = {}): string {
    try {
      // Simple variable substitution using regex
      let result = template;
      
      // Handle simple {{variable}} substitution
      result = result.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
        return variables[varName] !== undefined ? String(variables[varName]) : match;
      });

      // Handle {{#each array}} loops
      result = result.replace(/\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (match, arrayName, content) => {
        const array = variables[arrayName];
        if (!Array.isArray(array)) return '';
        
        return array.map(item => {
          let itemContent = content;
          
          // Handle {{this}} for primitive values
          itemContent = itemContent.replace(/\{\{this\}\}/g, String(item));
          
          // Handle {{this.property}} for object properties
          if (typeof item === 'object' && item !== null) {
            itemContent = itemContent.replace(/\{\{this\.(\w+)\}\}/g, (propMatch: string, propName: string) => {
              return item[propName] !== undefined ? String(item[propName]) : propMatch;
            });
          }
          
          // Handle {{#if this.property}} conditionals within loops
          itemContent = itemContent.replace(/\{\{#if this\.(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (condMatch: string, propName: string, condContent: string) => {
            return item[propName] ? condContent : '';
          });
          
          return itemContent;
        }).join('');
      });

      // Handle {{#if variable}} conditionals
      result = result.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (match, varName, content) => {
        return variables[varName] ? content : '';
      });

      return result;
    } catch (error) {
      throw new Error(`Template rendering failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Utility to extract variables from a template
  extractVariables(template: string): string[] {
    const regex = /\{\{(\w+)\}\}/g;
    const variables = new Set<string>();
    let match;

    while ((match = regex.exec(template)) !== null) {
      variables.add(match[1]);
    }

    return Array.from(variables);
  }
}