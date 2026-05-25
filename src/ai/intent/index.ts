/**
 * Intent Classification Engine
 * Advanced intent detection with multi-model approach
 */

import type { IntentResult, IntentType, Message, Entity, ActionSuggestion, Priority } from '@/types';

export class IntentEngine {
  private intentPatterns: Map<IntentType, RegExp[]>;
  private keywordWeights: Map<string, { intent: IntentType; weight: number }>;

  constructor() {
    this.intentPatterns = new Map();
    this.keywordWeights = new Map();
    this.initializePatterns();
    this.initializeKeywords();
  }

  private initializePatterns(): void {
    // Buying intents
    this.intentPatterns.set('buying-inquiry', [
      /(?:want|need|looking for|interested in)\s+(?:to\s+)?(?:buy|get|purchase|try)/i,
      /(?:do you sell|can i buy|how to get|where to get)/i,
      /(?:price|cost|how much)\s+(?:is|for)\s*(?:this|that|your)/i,
    ]);

    this.intentPatterns.set('pricing-request', [
      /(?:price|pricing|cost|fee|rate|budget)\b/i,
      /(?:how much|what's the cost|how expensive)/i,
      /(?:discount|offer|deal|promotion)/i,
    ]);

    this.intentPatterns.set('demo-request', [
      /(?:demo|demonstration|show me|walkthrough|tour)/i,
      /(?:see it in action|see how it works)/i,
    ]);

    this.intentPatterns.set('trial-request', [
      /(?:trial|test|try out|free trial|sandbox)/i,
      /(?:can i try|let me test)/i,
    ]);

    // Support intents
    this.intentPatterns.set('support-request', [
      /(?:help|support|issue|problem|not working|broken)/i,
      /(?:how do i|how can i|can you help me)/i,
    ]);

    this.intentPatterns.set('complaint', [
      /(?:unhappy|disappointed|frustrated|angry|upset)/i,
      /(?:terrible|awful|horrible|worst|useless)/i,
    ]);

    this.intentPatterns.set('refund-request', [
      /(?:refund|money back|return|cancel subscription)/i,
      /(?:want my money|give me refund)/i,
    ]);

    // Sales signals
    this.intentPatterns.set('ready-to-buy', [
      /(?:ready to|let's proceed|i'll take|sign me up|where do i pay)/i,
      /(?:send contract|send invoice|get started|onboard)/i,
    ]);

    this.intentPatterns.set('positive-signal', [
      /(?:great|awesome|perfect|excellent|love it|impressed)/i,
      /(?:sounds good|that works|interested|tell me more)/i,
    ]);

    this.intentPatterns.set('objection', [
      /(?:too expensive|too much|overpriced|not affordable)/i,
      /(?:competitor|other option|alternatives|considering other)/i,
      /(?:need to think|discuss with|later|not now)/i,
      /(?:not sure|concern|hesitant|worried)/i,
    ]);

    this.intentPatterns.set('competitor-mention', [
      /(?:competitor|competition|other company|alternative|vs |versus)/i,
      /(?:[Cc]ompetitor\b|[Aa]lternative\b|[Oo]ther\s+option)/i,
    ]);

    // Conversation management
    this.intentPatterns.set('greeting', [
      /^(?:hi|hello|hey|good morning|good afternoon|good evening|greetings)/i,
    ]);

    this.intentPatterns.set('farewell', [
      /(?:bye|goodbye|see you|talk later|have a nice day)/i,
    ]);

    this.intentPatterns.set('human-request', [
      /(?:speak to human|talk to person|real person|customer service|agent|manager)/i,
      /(?:you're not helpful|want human|not a bot)/i,
    ]);

    this.intentPatterns.set('small-talk', [
      /(?:how are you|how's it going|what's up|how was your day)/i,
      /(?:nice weather|busy day|tired|excited)/i,
    ]);

    this.intentPatterns.set('feature-inquiry', [
      /(?:feature|functionality|capability|can it|does it|is it possible)/i,
      /(?:support|integration|api|customization)/i,
    ]);

    this.intentPatterns.set('comparison-request', [
      /(?:compare|difference|vs |versus|better than|compared to)/i,
    ]);

    this.intentPatterns.set('need-more-info', [
      /(?:more info|more details|explain|clarify|elaborate)/i,
      /(?:what about|how about|tell me about)/i,
    ]);

    this.intentPatterns.set('spam', [
      /(?:crypto|bitcoin|investment opportunity|make money fast)/i,
      /(?:click here|urgent action required|verify your account)/i,
    ]);
  }

  private initializeKeywords(): void {
    const keywords: Array<[string, IntentType, number]> = [
      ['buy', 'buying-inquiry', 0.8],
      ['purchase', 'buying-inquiry', 0.8],
      ['price', 'pricing-request', 0.7],
      ['cost', 'pricing-request', 0.7],
      ['expensive', 'objection', 0.6],
      ['cheap', 'pricing-request', 0.5],
      ['demo', 'demo-request', 0.9],
      ['trial', 'trial-request', 0.9],
      ['help', 'support-request', 0.6],
      ['problem', 'support-request', 0.7],
      ['issue', 'support-request', 0.7],
      ['refund', 'refund-request', 0.95],
      ['cancel', 'refund-request', 0.6],
      ['competitor', 'competitor-mention', 0.8],
      ['alternative', 'competitor-mention', 0.7],
      ['ready', 'ready-to-buy', 0.7],
      ['proceed', 'ready-to-buy', 0.8],
      ['contract', 'ready-to-buy', 0.8],
      ['invoice', 'ready-to-buy', 0.8],
      ['great', 'positive-signal', 0.5],
      ['perfect', 'positive-signal', 0.6],
      ['love', 'positive-signal', 0.6],
      ['think about', 'objection', 0.6],
      ['considering', 'objection', 0.5],
      ['human', 'human-request', 0.7],
      ['person', 'human-request', 0.6],
      ['manager', 'human-request', 0.7],
    ];

    for (const [keyword, intent, weight] of keywords) {
      this.keywordWeights.set(keyword.toLowerCase(), { intent, weight });
    }
  }

  async classify(
    text: string,
    context: string = '',
    recentMessages: Message[] = []
  ): Promise<IntentResult> {
    const normalizedText = text.toLowerCase().trim();
    
    // Pattern-based detection
    const patternScores = this.detectWithPatterns(normalizedText);
    
    // Keyword-based detection
    const keywordScores = this.detectWithKeywords(normalizedText);
    
    // Context-aware adjustment
    const contextAdjusted = this.adjustWithContext(
      patternScores,
      keywordScores,
      context,
      recentMessages
    );

    // Combine scores
    const combinedScores = this.combineScores(patternScores, keywordScores, contextAdjusted);
    
    // Get top intent
    const topIntent = this.getTopIntent(combinedScores, normalizedText);
    
    // Extract entities
    const entities = this.extractEntities(text);
    
    // Generate action suggestion
    const suggestedAction = this.suggestAction(topIntent.intent, entities);

    return {
      intent: topIntent.intent,
      confidence: topIntent.confidence,
      explanation: this.generateExplanation(topIntent, combinedScores),
      suggestedAction,
      entities,
    };
  }

  private detectWithPatterns(text: string): Map<IntentType, number> {
    const scores = new Map<IntentType, number>();

    for (const [intent, patterns] of this.intentPatterns.entries()) {
      let maxScore = 0;
      for (const pattern of patterns) {
        if (pattern.test(text)) {
          maxScore = Math.max(maxScore, 0.8);
          // Stronger match for exact pattern matches
          if (text.match(pattern)?.index === 0) {
            maxScore = 0.9;
          }
        }
      }
      if (maxScore > 0) {
        scores.set(intent, maxScore);
      }
    }

    return scores;
  }

  private detectWithKeywords(text: string): Map<IntentType, number> {
    const scores = new Map<IntentType, number>();
    const words = text.split(/\s+/);

    for (const word of words) {
      const weighted = this.keywordWeights.get(word);
      if (weighted) {
        const current = scores.get(weighted.intent) || 0;
        scores.set(weighted.intent, Math.min(current + weighted.weight, 1.0));
      }
    }

    // Check for multi-word phrases
    const phrases = [
      'ready to buy',
      'want to purchase',
      'speak to human',
      'talk to manager',
      'money back',
    ];

    for (const phrase of phrases) {
      if (text.includes(phrase)) {
        const intent = this.getIntentForPhrase(phrase);
        if (intent) {
          scores.set(intent, Math.max(scores.get(intent) || 0, 0.85));
        }
      }
    }

    return scores;
  }

  private getIntentForPhrase(phrase: string): IntentType | null {
    const mapping: Record<string, IntentType> = {
      'ready to buy': 'ready-to-buy',
      'want to purchase': 'buying-inquiry',
      'speak to human': 'human-request',
      'talk to manager': 'human-request',
      'money back': 'refund-request',
    };
    return mapping[phrase] || null;
  }

  private adjustWithContext(
    patternScores: Map<IntentType, number>,
    keywordScores: Map<IntentType, number>,
    context: string,
    recentMessages: Message[]
  ): Map<IntentType, number> {
    const adjusted = new Map<IntentType, number>();
    
    // Merge pattern and keyword scores
    const allIntents = new Set([...patternScores.keys(), ...keywordScores.keys()]);
    
    for (const intent of allIntents) {
      const patternScore = patternScores.get(intent) || 0;
      const keywordScore = keywordScores.get(intent) || 0;
      let baseScore = Math.max(patternScore, keywordScore);

      // Context boost
      if (context.toLowerCase().includes(intent.replace('-', ' '))) {
        baseScore = Math.min(baseScore + 0.1, 1.0);
      }

      // Recent message consistency
      const recentIntents = recentMessages
        .filter(m => m.metadata?.intent)
        .map(m => m.metadata!.intent!.intent);
      
      if (recentIntents.slice(-3).includes(intent)) {
        baseScore = Math.min(baseScore + 0.05, 1.0);
      }

      adjusted.set(intent, baseScore);
    }

    return adjusted;
  }

  private combineScores(
    patternScores: Map<IntentType, number>,
    keywordScores: Map<IntentType, number>,
    contextScores: Map<IntentType, number>
  ): Map<IntentType, number> {
    const combined = new Map<IntentType, number>();
    const allIntents = new Set([
      ...patternScores.keys(),
      ...keywordScores.keys(),
      ...contextScores.keys(),
    ]);

    for (const intent of allIntents) {
      const p = patternScores.get(intent) || 0;
      const k = keywordScores.get(intent) || 0;
      const c = contextScores.get(intent) || 0;

      // Weighted average: patterns most reliable, then context, then keywords
      const score = p * 0.5 + c * 0.3 + k * 0.2;
      combined.set(intent, Math.min(score, 1.0));
    }

    return combined;
  }

  private getTopIntent(
    scores: Map<IntentType, number>,
    text: string
  ): { intent: IntentType; confidence: number } {
    if (scores.size === 0) {
      // Default to small-talk or need-more-info based on text characteristics
      if (text.length < 20 && /[!?]$/.test(text)) {
        return { intent: 'greeting', confidence: 0.5 };
      }
      return { intent: 'need-more-info', confidence: 0.4 };
    }

    let topIntent: IntentType = 'need-more-info';
    let topScore = 0;

    for (const [intent, score] of scores.entries()) {
      if (score > topScore) {
        topIntent = intent;
        topScore = score;
      }
    }

    return { intent: topIntent, confidence: Math.min(topScore, 0.95) };
  }

  private extractEntities(text: string): Entity[] {
    const entities: Entity[] = [];

    // Price entities
    const priceMatch = text.match(/\$?(\d+(?:,\d{3})*(?:\.\d{2})?)/g);
    if (priceMatch) {
      for (const match of priceMatch) {
        entities.push({
          type: 'price',
          value: match,
          confidence: 0.9,
        });
      }
    }

    // Date entities
    const dateMatch = text.match(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/gi);
    if (dateMatch) {
      for (const match of dateMatch) {
        entities.push({
          type: 'date',
          value: match,
          confidence: 0.8,
        });
      }
    }

    // Time entities
    const timeMatch = text.match(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/gi);
    if (timeMatch) {
      for (const match of timeMatch) {
        entities.push({
          type: 'time',
          value: match,
          confidence: 0.85,
        });
      }
    }

    // Company/product mentions (simple heuristic)
    const companyMatch = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g);
    if (companyMatch) {
      for (const match of companyMatch.slice(0, 3)) {
        if (!['I', 'The', 'A', 'An'].includes(match)) {
          entities.push({
            type: 'company',
            value: match,
            confidence: 0.5,
          });
        }
      }
    }

    return entities;
  }

  private suggestAction(intent: IntentType, entities: Entity[]): ActionSuggestion {
    const actionMap: Record<IntentType, { type: any; priority: Priority }> = {
      'buying-inquiry': { type: 'respond', priority: 'high' },
      'pricing-request': { type: 'respond', priority: 'high' },
      'feature-inquiry': { type: 'respond', priority: 'medium' },
      'comparison-request': { type: 'respond', priority: 'medium' },
      'demo-request': { type: 'book-meeting', priority: 'high' },
      'trial-request': { type: 'send-info', priority: 'medium' },
      'support-request': { type: 'respond', priority: 'medium' },
      'complaint': { type: 'escalate', priority: 'high' },
      'refund-request': { type: 'escalate', priority: 'high' },
      'cancellation': { type: 'escalate', priority: 'high' },
      'competitor-mention': { type: 'respond', priority: 'medium' },
      'objection': { type: 'respond', priority: 'high' },
      'positive-signal': { type: 'follow-up', priority: 'medium' },
      'negative-signal': { type: 'respond', priority: 'high' },
      'ready-to-buy': { type: 'book-meeting', priority: 'urgent' },
      'need-more-info': { type: 'respond', priority: 'low' },
      'small-talk': { type: 'respond', priority: 'low' },
      'greeting': { type: 'respond', priority: 'low' },
      'farewell': { type: 'respond', priority: 'low' },
      'spam': { type: 'ignore', priority: 'low' },
      'human-request': { type: 'escalate', priority: 'high' },
    };

    const base = actionMap[intent] || { type: 'respond', priority: 'medium' as Priority };

    return {
      type: base.type,
      priority: base.priority,
      data: entities.length > 0 ? { entities } : {},
    };
  }

  private generateExplanation(
    topIntent: { intent: IntentType; confidence: number },
    allScores: Map<IntentType, number>
  ): string {
    const explanations: Partial<Record<IntentType, string>> = {
      'buying-inquiry': 'User is expressing interest in purchasing',
      'pricing-request': 'User is asking about pricing or costs',
      'demo-request': 'User wants to see a product demonstration',
      'trial-request': 'User wants to try before buying',
      'support-request': 'User needs help with an issue',
      'complaint': 'User is expressing dissatisfaction',
      'ready-to-buy': 'User shows strong buying signals',
      'objection': 'User has concerns or objections to address',
      'human-request': 'User explicitly requested human assistance',
    };

    const baseExplanation = explanations[topIntent.intent] || 'Intent detected from conversation';
    return `${baseExplanation} (confidence: ${(topIntent.confidence * 100).toFixed(0)}%)`;
  }
}

export const intentEngine = new IntentEngine();
