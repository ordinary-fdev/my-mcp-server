import { z } from 'zod';

// Types for documentation fetching
export interface DocumentationSource {
  name: string;
  version?: string;
  type: 'framework' | 'library' | 'local' | 'internal';
  url?: string;
}

export interface DocumentationResult {
  source: DocumentationSource;
  content: string;
  examples: string[];
  apiReference: string;
  bestPractices: string[];
  lastUpdated: string;
}

export interface LibraryDetectionResult {
  libraries: DocumentationSource[];
  frameworks: DocumentationSource[];
  localComponents: DocumentationSource[];
  internalPackages: DocumentationSource[];
}

export class DocumentationService {
  private mockDocumentation: Map<string, DocumentationResult>;

  constructor() {
    this.mockDocumentation = new Map();
    this.initializeMockData();
  }

  /**
   * Initialize mock documentation data
   */
  private initializeMockData(): void {
    // React documentation mock
    this.mockDocumentation.set('react', {
      source: { name: 'React', version: '18.2.0', type: 'framework' },
      content: `React is a JavaScript library for building user interfaces. Key concepts:
- Components: Reusable UI pieces
- JSX: JavaScript syntax extension
- Hooks: Functions that let you use state and other React features
- Virtual DOM: Efficient UI updates`,
      examples: [
        `// Functional Component with useState
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  );
}`,
        `// useEffect Hook
useEffect(() => {
  document.title = \`Count: \${count}\`;
}, [count]);`
      ],
      apiReference: `useState(initialState) - Returns [state, setState]
useEffect(effect, deps) - Runs side effects
useContext(context) - Consumes context values`,
      bestPractices: [
        'Use functional components with hooks',
        'Keep components small and focused',
        'Use TypeScript for better type safety',
        'Implement proper error boundaries'
      ],
      lastUpdated: '2024-11-07'
    });

    // Angular documentation mock
    this.mockDocumentation.set('angular', {
      source: { name: 'Angular', version: '17.0.0', type: 'framework' },
      content: `Angular is a platform for building mobile and desktop web applications. Core features:
- Component-based architecture
- Dependency injection
- TypeScript by default
- Reactive programming with RxJS`,
      examples: [
        `// Component with service injection
@Component({
  selector: 'app-user',
  template: '<div>{{user.name}}</div>'
})
export class UserComponent {
  user: User;
  
  constructor(private userService: UserService) {}
  
  ngOnInit() {
    this.userService.getUser().subscribe(user => this.user = user);
  }
}`,
        `// Service with HTTP client
@Injectable({ providedIn: 'root' })
export class UserService {
  constructor(private http: HttpClient) {}
  
  getUser(): Observable<User> {
    return this.http.get<User>('/api/user');
  }
}`
      ],
      apiReference: `@Component - Defines a component
@Injectable - Marks a class as available for DI
HttpClient - HTTP communication service`,
      bestPractices: [
        'Use OnPush change detection strategy',
        'Implement proper error handling',
        'Use reactive forms for complex forms',
        'Follow the Angular style guide'
      ],
      lastUpdated: '2024-11-07'
    });

    // Next.js documentation mock
    this.mockDocumentation.set('nextjs', {
      source: { name: 'Next.js', version: '14.0.0', type: 'framework' },
      content: `Next.js is a React framework for production. Key features:
- Server-side rendering (SSR)
- Static site generation (SSG)
- App Router with nested layouts
- Built-in optimization`,
      examples: [
        `// App Router page component
export default function HomePage() {
  return <h1>Welcome to Next.js</h1>;
}

// Server action
export async function createUser(formData: FormData) {
  'use server';
  const name = formData.get('name');
  // Save user logic
}`,
        `// API route
export async function GET() {
  const data = await fetchData();
  return Response.json(data);
}`
      ],
      apiReference: `use server - Marks server actions
generateMetadata() - Dynamic metadata
generateStaticParams() - Static params for SSG`,
      bestPractices: [
        'Use Server Components by default',
        'Implement proper loading and error states',
        'Optimize images with next/image',
        'Use TypeScript for better DX'
      ],
      lastUpdated: '2024-11-07'
    });

    // Local Component Library mock
    this.mockDocumentation.set('local-components', {
      source: { name: 'Local Component Library', version: '2.1.0', type: 'local' },
      content: `Custom component library replacing Tailwind CSS. Provides:
- Design system components
- Consistent styling tokens
- Accessibility built-in
- TypeScript support`,
      examples: [
        `// Button component
<Button variant="primary" size="lg" onClick={handleClick}>
  Save Changes
</Button>

// Form components
<FormField>
  <Label required>Email</Label>
  <Input type="email" placeholder="Enter your email" />
  <HelperText>We'll never share your email</HelperText>
</FormField>`,
        `// Layout components
<Card>
  <CardHeader>
    <CardTitle>User Profile</CardTitle>
  </CardHeader>
  <CardContent>
    <UserInfo user={user} />
  </CardContent>
</Card>`
      ],
      apiReference: `Button - Primary UI button component
Card - Container component with header/content
FormField - Form input wrapper with validation`,
      bestPractices: [
        'Use semantic variants instead of custom styles',
        'Always include proper ARIA attributes',
        'Follow the design system tokens',
        'Use TypeScript interfaces for props'
      ],
      lastUpdated: '2024-11-07'
    });

    // Go Wrapper Packages mock
    this.mockDocumentation.set('go-wrappers', {
      source: { name: 'Go Wrapper Packages', version: '1.5.0', type: 'internal' },
      content: `Custom Go packages for backend functionality:
- Database operations with type safety
- Authentication and authorization
- HTTP middleware and routing
- Configuration management`,
      examples: [
        `// Database wrapper
user, err := db.Users.GetByID(ctx, userID)
if err != nil {
    return nil, fmt.Errorf("failed to get user: %w", err)
}

// Create with validation
newUser := &models.User{
    Email: "user@example.com",
    Name:  "John Doe",
}
if err := db.Users.Create(ctx, newUser); err != nil {
    return nil, err
}`,
        `// HTTP middleware
func AuthMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        token := extractToken(r)
        if !validateToken(token) {
            http.Error(w, "Unauthorized", http.StatusUnauthorized)
            return
        }
        next.ServeHTTP(w, r)
    })
}`
      ],
      apiReference: `db.Users - User database operations
AuthMiddleware - JWT authentication middleware
ConfigLoader - Environment configuration`,
      bestPractices: [
        'Always use context for cancellation',
        'Implement proper error wrapping',
        'Use structured logging',
        'Follow Go naming conventions'
      ],
      lastUpdated: '2024-11-07'
    });
  }

  /**
   * Detect libraries and frameworks from text/code
   */
  async detectLibraries(text: string): Promise<LibraryDetectionResult> {
    const libraries: DocumentationSource[] = [];
    const frameworks: DocumentationSource[] = [];
    const localComponents: DocumentationSource[] = [];
    const internalPackages: DocumentationSource[] = [];

    const lowercaseText = text.toLowerCase();

    // Detect frameworks
    if (lowercaseText.includes('react') || lowercaseText.includes('jsx') || lowercaseText.includes('usestate')) {
      frameworks.push({ name: 'React', version: '18.2.0', type: 'framework' });
    }
    if (lowercaseText.includes('angular') || lowercaseText.includes('@component') || lowercaseText.includes('ngonit')) {
      frameworks.push({ name: 'Angular', version: '17.0.0', type: 'framework' });
    }
    if (lowercaseText.includes('next') || lowercaseText.includes('nextjs') || lowercaseText.includes('app router')) {
      frameworks.push({ name: 'Next.js', version: '14.0.0', type: 'framework' });
    }

    // Detect local components (keywords that suggest UI work)
    if (lowercaseText.includes('button') || lowercaseText.includes('card') || lowercaseText.includes('form') ||
      lowercaseText.includes('ui') || lowercaseText.includes('component') || lowercaseText.includes('styling')) {
      localComponents.push({ name: 'Local Component Library', version: '2.1.0', type: 'local' });
    }

    // Detect Go/backend references
    if (lowercaseText.includes('go') || lowercaseText.includes('golang') || lowercaseText.includes('backend') ||
      lowercaseText.includes('api') || lowercaseText.includes('server') || lowercaseText.includes('database')) {
      internalPackages.push({ name: 'Go Wrapper Packages', version: '1.5.0', type: 'internal' });
    }

    return {
      libraries,
      frameworks,
      localComponents,
      internalPackages
    };
  }

  /**
   * Fetch documentation for a specific library/framework
   */
  async fetchDocumentation(source: DocumentationSource): Promise<DocumentationResult | null> {
    const key = source.name.toLowerCase().replace(/[.\s]/g, '');

    // Mock implementation - in real version, this would make API calls
    const mockResult = this.mockDocumentation.get(key);
    if (mockResult) {
      return mockResult;
    }

    // Fallback for unknown sources
    return {
      source,
      content: `Documentation for ${source.name} (${source.type}) - Mock content would be fetched from external sources.`,
      examples: [`// Example code for ${source.name} would be fetched dynamically`],
      apiReference: `API reference for ${source.name} would be loaded from documentation sources`,
      bestPractices: [`Best practices for ${source.name} would be compiled from multiple sources`],
      lastUpdated: new Date().toISOString().split('T')[0]
    };
  }

  /**
   * Fetch multiple documentation sources
   */
  async fetchMultipleDocumentation(sources: DocumentationSource[]): Promise<DocumentationResult[]> {
    const results: DocumentationResult[] = [];

    for (const source of sources) {
      const doc = await this.fetchDocumentation(source);
      if (doc) {
        results.push(doc);
      }
    }

    return results;
  }

  /**
   * Get enhanced context for code generation
   */
  async getEnhancedContext(prompt: string): Promise<{
    detectedLibraries: LibraryDetectionResult;
    documentation: DocumentationResult[];
    contextSummary: string;
  }> {
    const detectedLibraries = await this.detectLibraries(prompt);

    // Collect all detected sources
    const allSources = [
      ...detectedLibraries.frameworks,
      ...detectedLibraries.libraries,
      ...detectedLibraries.localComponents,
      ...detectedLibraries.internalPackages
    ];

    const documentation = await this.fetchMultipleDocumentation(allSources);

    // Create summary
    const contextSummary = this.createContextSummary(detectedLibraries, documentation);

    return {
      detectedLibraries,
      documentation,
      contextSummary
    };
  }

  /**
   * Create a summary of the fetched context
   */
  private createContextSummary(detected: LibraryDetectionResult, docs: DocumentationResult[]): string {
    const sections: string[] = [];

    if (detected.frameworks.length > 0) {
      sections.push(`**Frameworks:** ${detected.frameworks.map(f => `${f.name} v${f.version}`).join(', ')}`);
    }

    if (detected.localComponents.length > 0) {
      sections.push(`**Local Components:** ${detected.localComponents.map(c => c.name).join(', ')}`);
    }

    if (detected.internalPackages.length > 0) {
      sections.push(`**Internal Packages:** ${detected.internalPackages.map(p => p.name).join(', ')}`);
    }

    if (docs.length > 0) {
      sections.push(`**Documentation Loaded:** ${docs.length} sources with examples and best practices`);
    }

    return sections.join('\n');
  }
}