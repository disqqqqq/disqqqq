/**
 * AI Brain - Central Intelligence Layer
 * Event-driven orchestration system for all AI processes
 */

import { v4 as uuidv4 } from 'uuid';
import EventEmitter from 'events';
import type {
  Message,
  Conversation,
  Lead,
  IntentResult,
  SentimentResult,
  AIBrainConfig,
  PersonalityConfig,
  ModelSpec,
  ChatMessage,
  ActionSuggestion,
  Priority,
} from '@/types';
import { memoryManager } from '../memory';
import { createProvider, type AIProvider, type ChatCompletionRequest } from '../providers';
import { IntentEngine } from '../intent';
import { SentimentEngine } from '../sentiment';
import { PersonalityEngine } from '../personality';

// ============================================
// BRAIN EVENT TYPES
// ============================================

export enum BrainEventType {
  MESSAGE_RECEIVED = 'message:received',
  INTENT_DETECTED = 'intent:detected',
  SENTIMENT_ANALYZED = 'sentiment:analyzed',
  RESPONSE_GENERATED = 'response:generated',
  ACTION_TRIGGERED = 'action:triggered',
  MEMORY_UPDATED = 'memory:updated',
  LEAD_SCORE_CHANGED = 'lead:score_changed',
  ESCALATION_REQUESTED = 'escalation:requested',
  CONVERSATION_SUMMARY = 'conversation:summary',
}

export interface BrainEvent {
  id: string;
  type: BrainEventType;
  payload: any;
  timestamp: Date;
  conversationId?: string;
  leadId?: string;
}

// ============================================
// DECISION ENGINE
// ============================================

export interface Decision {
  action: DecisionAction;
  confidence: number;
  reasoning: string;
  alternatives: DecisionAction[];
  metadata: Record<string, unknown>;
}

export interface DecisionAction {
  type: 'respond' | 'escalate' | 'qualify' | 'book' | 'follow_up' | 'tag' | 'notify';
  priority: Priority;
  data?: Record<string, unknown>;
}

// ============================================
// AI BRAIN CLASS
// ============================================

export class AIBrain extends EventEmitter {
  private config: AIBrainConfig;
  private intentEngine: IntentEngine;
  private sentimentEngine: SentimentEngine;
  private personalityEngine: PersonalityEngine;
  private providers: Map<string, AIProvider>;
  private activeDecisions: Map<string, Decision>;
  private eventHistory: BrainEvent[];
  private loopDetection: Map<string, number[]>;

  constructor(config: Partial<AIBrainConfig> = {}) {
    super();
    
    this.config = this.mergeConfig(config);
    this.intentEngine = new IntentEngine();
    this.sentimentEngine = new SentimentEngine();
    this.personalityEngine = new PersonalityEngine(this.config.personality);
    this.providers = new Map();
    this.activeDecisions = new Map();
    this.eventHistory = [];
    this.loopDetection = new Map();
    
    this.initializeProviders();
  }

  private mergeConfig(partial: Partial<AIBrainConfig>): AIBrainConfig {
    const defaultConfig: AIBrainConfig = {
      personality: {
        name: 'Alex',
        description: 'Professional yet friendly sales assistant',
        tone: 'friendly',
        traits: [
          { name: 'empathy', level: 8 },
          { name: 'confidence', level: 7 },
          { name: 'curiosity', level: 9 },
          { name: 'helpfulness', level: 10 },
        ],
        style: {
          greeting: 'warm',
          closing: 'professional',
          transitionPhrases: ['I understand', 'Great question', 'Let me help you with that'],
          empathyLevel: 8,
          humorLevel: 3,
          assertivenessLevel: 6,
        },
        values: ['honesty', 'helpfulness', 'respect', 'efficiency'],
        taboos: ['politics', 'religion', 'controversial topics'],
      },
      capabilities: {
        salesEnabled: true,
        supportEnabled: true,
        qualificationEnabled: true,
        bookingEnabled: true,
        upsellingEnabled: true,
        languages: ['en', 'es', 'fr', 'de', 'ru', 'zh'],
      },
      constraints: {
        maxResponseLength: 500,
        requireHumanForTopics: ['refund', 'legal', 'complaint'],
        blockedTopics: [],
        escalationThreshold: 0.8,
        maxConsecutiveMessages: 3,
      },
      models: {
        classification: {
          provider: 'openai',
          model: 'gpt-4o-mini',
          temperature: 0.3,
          maxTokens: 500,
        },
        conversation: {
          provider: 'openai',
          model: 'gpt-4o',
          temperature: 0.7,
          maxTokens: 1000,
        },
        analysis: {
          provider: 'openai',
          model: 'gpt-4o',
          temperature: 0.5,
          maxTokens: 1500,
        },
        fallback: {
          provider: 'openai',
          model: 'gpt-4o-mini',
          temperature: 0.5,
          maxTokens: 500,
        },
      },
    };

    return { ...defaultConfig, ...partial };
  }

  private initializeProviders(): void {
    // Initialize providers based on configuration
    // In production, these would come from config service
    try {
      const openaiProvider = createProvider('openai', { apiKey: process.env.OPENAI_API_KEY || '' });
      this.providers.set('openai', openaiProvider);
    } catch (e) {
      console.warn('OpenAI provider not configured');
    }
  }

  // ==========================================
  // MAIN PROCESSING PIPELINE
  // ==========================================

  async processMessage(
    message: Message,
    conversation: Conversation,
    lead: Lead
  ): Promise<Decision> {
    const eventId = uuidv4();
    
    // Emit message received event
    this.emitEvent({
      id: eventId,
      type: BrainEventType.MESSAGE_RECEIVED,
      payload: { messageId: message.id, content: message.content },
      timestamp: new Date(),
      conversationId: conversation.id,
      leadId: lead.id,
    });

    // Check for loops
    if (await this.detectLoop(conversation.id, message.content)) {
      return this.createEscalationDecision('Potential conversation loop detected');
    }

    // Update short-term memory
    await memoryManager.addMessage(conversation.id, message);

    // Analyze intent
    const intent = await this.analyzeIntent(message, conversation, lead);
    this.emitEvent({
      id: uuidv4(),
      type: BrainEventType.INTENT_DETECTED,
      payload: intent,
      timestamp: new Date(),
      conversationId: conversation.id,
      leadId: lead.id,
    });

    // Analyze sentiment
    const sentiment = await this.analyzeSentiment(message, conversation);
    this.emitEvent({
      id: uuidv4(),
      type: BrainEventType.SENTIMENT_ANALYZED,
      payload: sentiment,
      timestamp: new Date(),
      conversationId: conversation.id,
      leadId: lead.id,
    });

    // Make decision
    const decision = await this.makeDecision(message, conversation, lead, intent, sentiment);
    this.activeDecisions.set(message.id, decision);

    // Generate response if needed
    if (decision.action.type === 'respond') {
      const response = await this.generateResponse(message, conversation, lead, intent, sentiment);
      this.emitEvent({
        id: uuidv4(),
        type: BrainEventType.RESPONSE_GENERATED,
        payload: { response, decision },
        timestamp: new Date(),
        conversationId: conversation.id,
        leadId: lead.id,
      });
    }

    // Update long-term memory periodically
    if (conversation.messages.length % 5 === 0) {
      await memoryManager.updateFromConversation(lead.id, conversation.id);
      this.emitEvent({
        id: uuidv4(),
        type: BrainEventType.MEMORY_UPDATED,
        payload: { leadId: lead.id },
        timestamp: new Date(),
        conversationId: conversation.id,
        leadId: lead.id,
      });
    }

    return decision;
  }

  // ==========================================
  // INTENT ANALYSIS
  // ==========================================

  async analyzeIntent(
    message: Message,
    conversation: Conversation,
    lead: Lead
  ): Promise<IntentResult> {
    const context = await memoryManager.buildContext(conversation.id, lead.id);
    
    const intent = await this.intentEngine.classify(
      message.content,
      context,
      conversation.messages.slice(-10)
    );

    await memoryManager.addIntent(conversation.id, intent);
    return intent;
  }

  // ==========================================
  // SENTIMENT ANALYSIS
  // ==========================================

  async analyzeSentiment(
    message: Message,
    conversation: Conversation
  ): Promise<SentimentResult> {
    const recentMessages = conversation.messages.slice(-10).map(m => m.content);
    return this.sentimentEngine.analyze(message.content, recentMessages);
  }

  // ==========================================
  // DECISION MAKING
  // ==========================================

  async makeDecision(
    message: Message,
    conversation: Conversation,
    lead: Lead,
    intent: IntentResult,
    sentiment: SentimentResult
  ): Promise<Decision> {
    // Check for human request or escalation triggers
    if (intent.intent === 'human-request' || intent.confidence < 0.3) {
      return this.createEscalationDecision('Low confidence or human requested');
    }

    // Check for sensitive topics requiring human
    if (this.config.constraints.requireHumanForTopics.some(
      topic => message.content.toLowerCase().includes(topic)
    )) {
      return this.createEscalationDecision('Sensitive topic detected');
    }

    // Check sentiment for frustration/anger
    if (sentiment.overall.score < -0.5 || sentiment.emotions.anger > 0.6) {
      return this.createEscalationDecision('Negative sentiment detected');
    }

    // Build decision based on intent
    const action = this.intentToAction(intent, lead);
    
    return {
      action,
      confidence: intent.confidence,
      reasoning: `Based on intent ${intent.intent} with confidence ${intent.confidence}`,
      alternatives: this.getAlternativeActions(intent),
      metadata: {
        intent: intent.intent,
        sentiment: sentiment.overall.label,
        leadScore: lead.score,
        buyingStage: lead.profile.buyingStage,
      },
    };
  }

  private intentToAction(intent: IntentResult, lead: Lead): DecisionAction {
    const actionMap: Record<string, DecisionAction> = {
      'buying-inquiry': { type: 'respond', priority: 'high', data: { focus: 'value_proposition' } },
      'pricing-request': { type: 'respond', priority: 'high', data: { focus: 'pricing_with_value' } },
      'demo-request': { type: 'book', priority: 'high', data: { meetingType: 'demo' } },
      'trial-request': { type: 'respond', priority: 'medium', data: { action: 'setup_trial' } },
      'objection': { type: 'respond', priority: 'high', data: { focus: 'handle_objection' } },
      'ready-to-buy': { type: 'respond', priority: 'urgent', data: { focus: 'close_sale' } },
      'need-more-info': { type: 'respond', priority: 'medium', data: { focus: 'provide_info' } },
      'support-request': { type: 'respond', priority: 'medium', data: { focus: 'support' } },
      'complaint': { type: 'escalate', priority: 'high' },
      'human-request': { type: 'escalate', priority: 'high' },
      'greeting': { type: 'respond', priority: 'low', data: { focus: 'greeting' } },
      'farewell': { type: 'follow_up', priority: 'low', data: { delay: '24h' } },
    };

    return actionMap[intent.intent] || { type: 'respond', priority: 'medium' };
  }

  private getAlternativeActions(intent: IntentResult): DecisionAction[] {
    const alternatives: DecisionAction[] = [];
    
    if (intent.confidence < 0.7) {
      alternatives.push({ type: 'escalate', priority: 'medium' });
    }
    
    if (intent.intent === 'pricing-request') {
      alternatives.push({ type: 'qualify', priority: 'medium' });
    }

    return alternatives;
  }

  private createEscalationDecision(reason: string): Decision {
    return {
      action: { type: 'escalate', priority: 'high' },
      confidence: 1.0,
      reasoning: reason,
      alternatives: [],
      metadata: { requiresHuman: true, reason },
    };
  }

  // ==========================================
  // RESPONSE GENERATION
  // ==========================================

  async generateResponse(
    message: Message,
    conversation: Conversation,
    lead: Lead,
    intent: IntentResult,
    sentiment: SentimentResult
  ): Promise<string> {
    const context = await memoryManager.buildContext(conversation.id, lead.id);
    const personality = this.personalityEngine.getSystemPrompt();
    
    const messages: ChatMessage[] = [
      { role: 'system', content: personality },
      { role: 'system', content: this.buildContextPrompt(context, lead, intent, sentiment) },
      ...conversation.messages.slice(-15).map(m => ({
        role: m.role as ChatMessage['role'],
        content: m.content,
      })),
      { role: 'user', content: message.content },
    ];

    const modelSpec = this.config.models.conversation;
    const provider = this.getProvider(modelSpec.provider);

    const request: ChatCompletionRequest = {
      messages,
      model: modelSpec.model,
      temperature: modelSpec.temperature,
      maxTokens: modelSpec.maxTokens,
    };

    try {
      const response = await provider.chat(request);
      const content = response.choices[0]?.message?.content || '';
      
      // Apply response quality checks
      return this.applyQualityChecks(content, message, conversation);
    } catch (error) {
      // Fallback to simpler model
      const fallbackSpec = this.config.models.fallback;
      const fallbackProvider = this.getProvider(fallbackSpec.provider);
      
      const fallbackResponse = await fallbackProvider.chat({
        ...request,
        model: fallbackSpec.model,
      });
      
      return fallbackResponse.choices[0]?.message?.content || 
             'I apologize, but I\'m having trouble processing your message. Let me connect you with a team member who can help.';
    }
  }

  private buildContextPrompt(
    context: string,
    lead: Lead,
    intent: IntentResult,
    sentiment: SentimentResult
  ): string {
    return `
Current Context:
${context}

Lead Information:
- Stage: ${lead.profile.buyingStage}
- Score: ${lead.score}
- Language: ${lead.profile.language}

Detected Intent: ${intent.intent} (confidence: ${(intent.confidence * 100).toFixed(0)}%)
Suggested Action: ${intent.suggestedAction.type}

Sentiment: ${sentiment.overall.label} (score: ${sentiment.overall.score.toFixed(2)})

Guidelines:
- Be helpful and empathetic
- Match the lead's communication style
- Focus on their needs and pain points
- Don't be pushy or salesy
- If unsure, ask clarifying questions
- Keep responses concise but informative
`;
  }

  private applyQualityChecks(response: string, originalMessage: Message, conversation: Conversation): string {
    // Check for repetition
    const recentResponses = conversation.messages
      .filter(m => m.role === 'assistant')
      .slice(-3)
      .map(m => m.content.toLowerCase());

    if (recentResponses.some(r => response.toLowerCase().includes(r.substring(0, 50)))) {
      // Response is too similar to recent ones
      return this.regenerateWithVariation(response, originalMessage);
    }

    // Check length
    if (response.length > this.config.constraints.maxResponseLength) {
      response = response.substring(0, this.config.constraints.maxResponseLength - 50) + '...';
    }

    // Check for robotic phrases
    const roboticPhrases = [
      'as an ai',
      'i am an ai',
      'language model',
      'i cannot',
      'i don\'t have the ability',
    ];

    for (const phrase of roboticPhrases) {
      if (response.toLowerCase().includes(phrase)) {
        response = response.replace(new RegExp(phrase, 'gi'), '');
      }
    }

    return response.trim();
  }

  private regenerateWithVariation(response: string, message: Message): string {
    // Simple variation - in production would call AI again with different parameters
    const variations = [
      'Let me put it differently: ',
      'Another way to think about it: ',
      'Here\'s what I mean: ',
    ];
    return variations[Math.floor(Math.random() * variations.length)] + response;
  }

  // ==========================================
  // LOOP DETECTION
  // ==========================================

  private async detectLoop(conversationId: string, message: string): Promise<boolean> {
    const hashes = this.loopDetection.get(conversationId) || [];
    const hash = this.hashMessage(message);
    
    // Check if same message appeared recently
    const recentMatches = hashes.filter(h => Math.abs(h - hash) < 1000).length;
    
    hashes.push(hash);
    if (hashes.length > 20) hashes.shift();
    
    this.loopDetection.set(conversationId, hashes);
    
    return recentMatches >= 3;
  }

  private hashMessage(message: string): number {
    let hash = 0;
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  // ==========================================
  // PROVIDER MANAGEMENT
  // ==========================================

  private getProvider(name: string): AIProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      // Return first available provider as fallback
      const firstProvider = this.providers.values().next().value;
      if (firstProvider) return firstProvider;
      throw new Error('No AI providers available');
    }
    return provider;
  }

  // ==========================================
  // EVENT EMITTER HELPERS
  // ==========================================

  private emitEvent(event: BrainEvent): void {
    this.eventHistory.push(event);
    if (this.eventHistory.length > 1000) {
      this.eventHistory.shift();
    }
    this.emit(event.type, event);
  }

  // ==========================================
  // UTILITY METHODS
  // ==========================================

  updateConfig(config: Partial<AIBrainConfig>): void {
    this.config = this.mergeConfig(config);
    this.personalityEngine = new PersonalityEngine(this.config.personality);
  }

  getEventHistory(limit: number = 100): BrainEvent[] {
    return this.eventHistory.slice(-limit);
  }

  clearConversation(conversationId: string): void {
    memoryManager.clearShortTerm(conversationId);
    this.loopDetection.delete(conversationId);
  }

  async summarizeConversation(conversation: Conversation): Promise<string> {
    const context = await memoryManager.buildContext(conversation.id);
    
    const provider = this.getProvider(this.config.models.analysis.provider);
    const response = await provider.chat({
      messages: [
        { role: 'system', content: 'Summarize this conversation concisely, highlighting key points, decisions, and next actions.' },
        { role: 'user', content: context },
      ],
      model: this.config.models.analysis.model,
      temperature: 0.5,
      maxTokens: 500,
    });

    const summary = response.choices[0]?.message?.content || 'No summary available';
    
    this.emitEvent({
      id: uuidv4(),
      type: BrainEventType.CONVERSATION_SUMMARY,
      payload: { summary, conversationId: conversation.id },
      timestamp: new Date(),
      conversationId: conversation.id,
    });

    return summary;
  }
}

export const aiBrain = new AIBrain();
