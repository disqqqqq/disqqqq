/**
 * AI Memory System - Ultra Advanced Multi-Layer Memory
 * Short-term, Long-term, Semantic, and Team Memory
 */

import { v4 as uuidv4 } from 'uuid';
import type { 
  MemorySystem, 
  ShortTermMemory, 
  LongTermMemory, 
  SemanticMemory, 
  TeamMemory,
  Message,
  LeadProfile,
  ContextItem,
  Embedding,
  KnowledgeArticle,
  FAQ,
  SalesScript,
  UUID,
  Timestamp,
} from '@/types';
import { getDefaultProvider } from '../providers';

// ============================================
// MEMORY MANAGER
// ============================================

export class MemoryManager {
  private shortTerm: Map<string, ShortTermMemory>;
  private longTerm: Map<string, LongTermMemory>;
  private semantic: SemanticMemory;
  private team: TeamMemory;
  private embeddingsCache: Map<string, number[]>;
  
  constructor() {
    this.shortTerm = new Map();
    this.longTerm = new Map();
    this.semantic = {
      embeddings: [],
      index: {
        type: 'vector',
        dimensions: 1536,
        distance: 'cosine',
      },
    };
    this.team = {
      knowledgeBase: [],
      salesScripts: [],
      faqs: [],
      internalNotes: [],
    };
    this.embeddingsCache = new Map();
  }

  // ==========================================
  // SHORT-TERM MEMORY OPERATIONS
  // ==========================================

  getShortTerm(conversationId: string): ShortTermMemory {
    if (!this.shortTerm.has(conversationId)) {
      this.shortTerm.set(conversationId, this.createShortTermMemory());
    }
    return this.shortTerm.get(conversationId)!;
  }

  private createShortTermMemory(): ShortTermMemory {
    return {
      recentMessages: [],
      activeContext: [],
      intentChain: [],
      unresolvedQuestions: [],
      sessionStart: new Date(),
    };
  }

  async addMessage(conversationId: string, message: Message): Promise<void> {
    const memory = this.getShortTerm(conversationId);
    memory.recentMessages.push(message);
    
    // Keep only last 20 messages in short-term
    if (memory.recentMessages.length > 20) {
      memory.recentMessages = memory.recentMessages.slice(-20);
    }

    // Update context based on message
    await this.updateContext(conversationId, message);
  }

  async updateContext(conversationId: string, message: Message): Promise<void> {
    const memory = this.getShortTerm(conversationId);
    
    // Extract key points from message
    if (message.role === 'user' && message.content) {
      const keyPoints = await this.extractKeyPoints(message.content);
      for (const point of keyPoints) {
        if (!memory.activeContext.some(c => c.value === point)) {
          memory.activeContext.push({
            type: 'key_point',
            key: `kp_${uuidv4().slice(0, 8)}`,
            value: point,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 min
          });
        }
      }
    }

    // Track unresolved questions
    if (await this.isQuestion(message.content)) {
      memory.unresolvedQuestions.push(message.content);
    }

    // Clean expired context
    const now = new Date();
    memory.activeContext = memory.activeContext.filter(
      c => !c.expiresAt || c.expiresAt > now
    );
  }

  async addIntent(conversationId: string, intent: any): Promise<void> {
    const memory = this.getShortTerm(conversationId);
    memory.intentChain.push(intent);
    
    // Keep last 10 intents
    if (memory.intentChain.length > 10) {
      memory.intentChain = memory.intentChain.slice(-10);
    }
  }

  resolveQuestion(conversationId: string, question: string): void {
    const memory = this.getShortTerm(conversationId);
    memory.unresolvedQuestions = memory.unresolvedQuestions.filter(
      q => q !== question
    );
  }

  clearShortTerm(conversationId: string): void {
    this.shortTerm.delete(conversationId);
  }

  // ==========================================
  // LONG-TERM MEMORY OPERATIONS
  // ==========================================

  getLongTerm(leadId: string): LongTermMemory | null {
    return this.longTerm.get(leadId) || null;
  }

  async createOrUpdateLongTerm(leadId: string, profile: Partial<LeadProfile>): Promise<LongTermMemory> {
    let memory = this.longTerm.get(leadId);
    
    if (!memory) {
      memory = {
        leadId,
        profile: {
          interests: [],
          painPoints: [],
          objections: [],
          preferences: {
            tone: 'friendly',
            formality: 'neutral',
            verbosity: 'normal',
            emojiUsage: 'minimal',
            proactiveLevel: 5,
          },
          buyingStage: 'unaware',
          language: 'en',
          ...profile,
        },
        history: {
          totalConversations: 0,
          totalMessages: 0,
          averageResponseTime: 0,
          commonTopics: [],
          pastPurchases: [],
          pastObjections: [],
          successfulApproaches: [],
        },
        preferences: memory?.preferences || {
          tone: 'friendly',
          formality: 'neutral',
          verbosity: 'normal',
          emojiUsage: 'minimal',
          proactiveLevel: 5,
        },
        patterns: [],
      };
    } else {
      // Merge profile updates
      memory.profile = { ...memory.profile, ...profile };
    }

    this.longTerm.set(leadId, memory);
    return memory;
  }

  async updateFromConversation(leadId: string, conversationId: string): Promise<void> {
    const memory = this.getLongTerm(leadId);
    const shortTerm = this.getShortTerm(conversationId);
    
    if (!memory) return;

    // Update history
    memory.history.totalConversations += 1;
    memory.history.totalMessages += shortTerm.recentMessages.length;

    // Extract and store patterns
    const patterns = await this.extractPatterns(shortTerm.recentMessages);
    for (const pattern of patterns) {
      const existing = memory.patterns.find(p => p.type === pattern.type);
      if (existing) {
        existing.frequency += 1;
        existing.lastSeen = new Date();
      } else {
        memory.patterns.push(pattern);
      }
    }

    // Update preferences based on interaction
    await this.adaptPreferences(memory, shortTerm.recentMessages);
  }

  private async extractPatterns(messages: Message[]): Promise<any[]> {
    // Simple pattern extraction - can be enhanced with ML
    const patterns: any[] = [];
    
    const topics = messages
      .filter(m => m.role === 'user')
      .map(m => m.content.toLowerCase())
      .filter(t => t.length > 10);

    if (topics.length > 0) {
      patterns.push({
        type: 'topic_interest',
        description: `Interested in: ${topics.slice(0, 3).join(', ')}`,
        frequency: 1,
        lastSeen: new Date(),
      });
    }

    return patterns;
  }

  private async adaptPreferences(memory: LongTermMemory, messages: Message[]): Promise<void> {
    // Analyze message patterns to adapt communication preferences
    const avgLength = messages.reduce((sum, m) => sum + m.content.length, 0) / messages.length;
    
    if (avgLength < 50) {
      memory.preferences.verbosity = 'concise';
    } else if (avgLength > 200) {
      memory.preferences.verbosity = 'detailed';
    }

    // Detect emoji usage preference
    const hasEmojis = messages.some(m => /[\p{Emoji}]/u.test(m.content));
    if (hasEmojis) {
      memory.preferences.emojiUsage = 'moderate';
    }
  }

  // ==========================================
  // SEMANTIC MEMORY OPERATIONS
  // ==========================================

  async embed(text: string): Promise<number[]> {
    const cacheKey = this.hashText(text);
    
    if (this.embeddingsCache.has(cacheKey)) {
      return this.embeddingsCache.get(cacheKey)!;
    }

    const provider = getDefaultProvider();
    const response = await provider.embed({
      input: text,
      model: provider.defaultModels.embedding,
    });

    const embedding = response.embeddings[0];
    this.embeddingsCache.set(cacheKey, embedding);
    
    return embedding;
  }

  async storeSemantic(text: string, metadata: Record<string, unknown> = {}): Promise<Embedding> {
    const embedding: Embedding = {
      id: uuidv4(),
      text,
      vector: await this.embed(text),
      metadata,
      createdAt: new Date(),
    };

    this.semantic.embeddings.push(embedding);
    return embedding;
  }

  async searchSemantic(query: string, limit: number = 5): Promise<Embedding[]> {
    const queryEmbedding = await this.embed(query);
    
    const scored = this.semantic.embeddings.map(e => ({
      embedding: e,
      score: this.cosineSimilarity(queryEmbedding, e.vector),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.embedding);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const normA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const normB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dot / (normA * normB);
  }

  private hashText(text: string): string {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  // ==========================================
  // TEAM MEMORY OPERATIONS
  // ==========================================

  addKnowledge(article: Omit<KnowledgeArticle, 'id' | 'updatedAt'>): KnowledgeArticle {
    const knowledge: KnowledgeArticle = {
      ...article,
      id: uuidv4(),
      updatedAt: new Date(),
    };
    this.team.knowledgeBase.push(knowledge);
    return knowledge;
  }

  addFAQ(faq: Omit<FAQ, 'id'>): FAQ {
    const faqEntry: FAQ = {
      ...faq,
      id: uuidv4(),
    };
    this.team.faqs.push(faqEntry);
    return faqEntry;
  }

  addSalesScript(script: Omit<SalesScript, 'id'>): SalesScript {
    const salesScript: SalesScript = {
      ...script,
      id: uuidv4(),
    };
    this.team.salesScripts.push(salesScript);
    return salesScript;
  }

  searchKnowledge(query: string): Promise<KnowledgeArticle[]> {
    return this.searchInCollection(query, this.team.knowledgeBase, ['title', 'content']);
  }

  searchFAQs(query: string): Promise<FAQ[]> {
    return this.searchInCollection(query, this.team.faqs, ['question', 'answer']);
  }

  private async searchInCollection<T extends { [key: string]: any }>(
    query: string,
    collection: T[],
    fields: string[]
  ): Promise<T[]> {
    const queryEmbedding = await this.embed(query);
    
    const scored = collection.map(item => {
      const text = fields.map(f => item[f]).filter(Boolean).join(' ');
      return {
        item,
        score: 0, // Would calculate similarity with stored embeddings
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 5).map(s => s.item);
  }

  // ==========================================
  // CONTEXT BUILDING
  // ==========================================

  async buildContext(conversationId: string, leadId?: string): Promise<string> {
    const shortTerm = this.getShortTerm(conversationId);
    const longTerm = leadId ? this.getLongTerm(leadId) : null;

    const contextParts: string[] = [];

    // Add recent conversation history
    if (shortTerm.recentMessages.length > 0) {
      const recent = shortTerm.recentMessages.slice(-10);
      contextParts.push('=== Recent Conversation ===');
      for (const msg of recent) {
        const role = msg.role === 'user' ? 'Lead' : 'Assistant';
        contextParts.push(`${role}: ${msg.content}`);
      }
    }

    // Add active context items
    if (shortTerm.activeContext.length > 0) {
      contextParts.push('\n=== Active Context ===');
      for (const ctx of shortTerm.activeContext) {
        contextParts.push(`• ${ctx.value}`);
      }
    }

    // Add long-term memory
    if (longTerm) {
      contextParts.push('\n=== Lead Profile ===');
      if (longTerm.profile.name) {
        contextParts.push(`Name: ${longTerm.profile.name}`);
      }
      if (longTerm.profile.company) {
        contextParts.push(`Company: ${longTerm.profile.company}`);
      }
      if (longTerm.profile.interests.length > 0) {
        contextParts.push(`Interests: ${longTerm.profile.interests.join(', ')}`);
      }
      if (longTerm.profile.painPoints.length > 0) {
        contextParts.push(`Pain Points: ${longTerm.profile.painPoints.join(', ')}`);
      }
      contextParts.push(`Buying Stage: ${longTerm.profile.buyingStage}`);
      contextParts.push(`Communication Style: ${longTerm.preferences.tone}, ${longTerm.preferences.formality}`);
    }

    // Add unresolved questions
    if (shortTerm.unresolvedQuestions.length > 0) {
      contextParts.push('\n=== Unresolved Questions ===');
      for (const q of shortTerm.unresolvedQuestions) {
        contextParts.push(`• ${q}`);
      }
    }

    return contextParts.join('\n');
  }

  // ==========================================
  // UTILITIES
  // ==========================================

  private async extractKeyPoints(text: string): Promise<string[]> {
    // Simple extraction - can be enhanced with NLP
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    return sentences.slice(0, 3).map(s => s.trim());
  }

  private async isQuestion(text: string): Promise<boolean> {
    return text.trim().endsWith('?') || 
           /^(what|how|why|when|where|who|can|could|would|is|are|do|does)/i.test(text.trim());
  }

  // ==========================================
  // SERIALIZATION
  // ==========================================

  toJSON(): string {
    return JSON.stringify({
      shortTerm: Array.from(this.shortTerm.entries()),
      longTerm: Array.from(this.longTerm.entries()),
      semantic: this.semantic,
      team: this.team,
    });
  }

  static fromJSON(json: string): MemoryManager {
    const data = JSON.parse(json);
    const manager = new MemoryManager();
    
    manager.shortTerm = new Map(data.shortTerm);
    manager.longTerm = new Map(data.longTerm);
    manager.semantic = data.semantic;
    manager.team = data.team;
    
    return manager;
  }
}

export const memoryManager = new MemoryManager();
