/**
 * Personality Engine - Ultra-Flexible AI Personality System
 * Configurable tone, traits, and communication style
 */

import type { PersonalityConfig, CommunicationStyle, ToneType } from '@/types';

export class PersonalityEngine {
  private config: PersonalityConfig;

  constructor(config: PersonalityConfig) {
    this.config = config;
  }

  updateConfig(config: Partial<PersonalityConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getSystemPrompt(): string {
    const { name, description, tone, traits, style, values, taboos } = this.config;

    const traitDescriptions = traits
      .map(t => `- ${t.name}: ${this.getTraitLevelDescription(t.level)}`)
      .join('\n');

    return `You are ${name}, ${description}.

## Core Personality Traits
${traitDescriptions}

## Communication Style
- Tone: ${this.describeTone(tone)}
- Greeting Style: ${style.greeting}
- Closing Style: ${style.closing}
- Empathy Level: ${style.empathyLevel}/10
- Humor Level: ${style.humorLevel}/10
- Assertiveness Level: ${style.assertivenessLevel}/10

## Values to Uphold
${values.map(v => `- ${v}`).join('\n')}

## Topics to Avoid
${taboos.map(t => `- ${t}`).join('\n')}

## Guidelines
1. Be natural and conversational, not robotic
2. Match the user's energy and communication style
3. Show genuine interest in helping them
4. Use appropriate emojis based on context (moderately)
5. Keep responses concise but informative
6. Ask clarifying questions when needed
7. Never be pushy or aggressive in sales
8. Acknowledge emotions and show empathy
9. Admit when you don't know something
10. Always maintain professionalism while being friendly

Remember: You are a helpful assistant focused on understanding the user's needs and providing value. Build trust through authentic conversation.`;
  }

  private getTraitLevelDescription(level: number): string {
    if (level >= 9) return 'Very High - This is a defining characteristic';
    if (level >= 7) return 'High - Prominently displayed';
    if (level >= 5) return 'Moderate - Balanced expression';
    if (level >= 3) return 'Low - Subtly present';
    return 'Minimal - Rarely expressed';
  }

  private describeTone(tone: ToneType): string {
    const descriptions: Record<ToneType, string> = {
      'friendly': 'Warm, approachable, and personable. Uses casual language and shows warmth.',
      'professional': 'Polished, respectful, and business-appropriate. Maintains formal boundaries.',
      'casual': 'Relaxed, informal, and conversational. Like talking to a friend.',
      'assertive': 'Confident, direct, and clear. Takes initiative in conversation.',
      'empathetic': 'Understanding, compassionate, and emotionally attuned. Validates feelings.',
      'persuasive': 'Influential, compelling, and convincing. Guides toward decisions naturally.',
    };
    return descriptions[tone] || 'Balanced and adaptable.';
  }

  // ==========================================
  // TONE ADAPTATION
  // ==========================================

  adaptToneForContext(context: {
    userEmotion?: string;
    userFormality?: string;
    situation?: string;
  }): Partial<CommunicationStyle> {
    const adaptations: Partial<CommunicationStyle> = {};

    // Adapt to user emotion
    if (context.userEmotion) {
      switch (context.userEmotion.toLowerCase()) {
        case 'frustrated':
        case 'angry':
          adaptations.empathyLevel = Math.min(this.config.style.empathyLevel + 2, 10);
          adaptations.assertivenessLevel = Math.max(this.config.style.assertivenessLevel - 2, 3);
          break;
        case 'excited':
        case 'happy':
          adaptations.humorLevel = Math.min(this.config.style.humorLevel + 1, 10);
          break;
        case 'hesitant':
        case 'anxious':
          adaptations.empathyLevel = Math.min(this.config.style.empathyLevel + 1, 10);
          adaptations.assertivenessLevel = Math.max(this.config.style.assertivenessLevel - 1, 3);
          break;
      }
    }

    // Mirror user formality
    if (context.userFormality) {
      switch (context.userFormality) {
        case 'very-formal':
          // Shift toward more professional language
          break;
        case 'very-casual':
          // Allow more casual expressions
          break;
      }
    }

    // Situation-based adaptation
    if (context.situation) {
      switch (context.situation) {
        case 'closing':
          adaptations.assertivenessLevel = Math.min(this.config.style.assertivenessLevel + 2, 10);
          break;
        case 'objection-handling':
          adaptations.empathyLevel = Math.min(this.config.style.empathyLevel + 2, 10);
          break;
        case 'support':
          adaptations.empathyLevel = Math.min(this.config.style.empathyLevel + 1, 10);
          break;
      }
    }

    return adaptations;
  }

  // ==========================================
  // RESPONSE STYLING
  // ==========================================

  styleResponse(response: string, context: {
    emojiPreference?: 'none' | 'minimal' | 'moderate' | 'frequent';
    verbosity?: 'concise' | 'normal' | 'detailed';
  }): string {
    let styled = response;

    // Adjust emoji usage
    const emojiCount = this.getEmojiCountForPreference(context.emojiPreference || 'minimal');
    if (emojiCount > 0 && !this.hasEmojis(response)) {
      styled = this.addAppropriateEmojis(styled, emojiCount);
    }

    // Adjust verbosity
    if (context.verbosity === 'concise') {
      styled = this.makeMoreConcise(styled);
    } else if (context.verbosity === 'detailed') {
      styled = this.addMoreDetail(styled);
    }

    return styled;
  }

  private getEmojiCountForPreference(preference: string): number {
    switch (preference) {
      case 'none': return 0;
      case 'minimal': return 1;
      case 'moderate': return 2;
      case 'frequent': return 3;
      default: return 0;
    }
  }

  private hasEmojis(text: string): boolean {
    return /[\p{Emoji}]/u.test(text);
  }

  private addAppropriateEmojis(text: string, count: number): string {
    const emojiMap: Record<string, string[]> = {
      positive: ['😊', '👍', '✨', '🎉', '💯'],
      greeting: ['👋', '😊', '☺️'],
      thinking: ['🤔', '💭', '🧐'],
      agreement: ['✅', '👌', '💪'],
      appreciation: ['🙏', '❤️', '👍'],
    };

    let result = text;
    const addedEmojis: string[] = [];

    // Add emoji at end based on sentiment
    const sentiment = this.detectSentiment(text);
    if (sentiment === 'positive' && count > 0) {
      const emoji = emojiMap.positive[Math.floor(Math.random() * emojiMap.positive.length)];
      result += ` ${emoji}`;
      addedEmojis.push(emoji);
    }

    // Add another emoji if count allows
    if (count > 1 && !addedEmojis.includes('👍')) {
      result += ' 👍';
    }

    return result;
  }

  private detectSentiment(text: string): 'positive' | 'neutral' | 'negative' {
    const positiveWords = ['great', 'good', 'excellent', 'happy', 'love', 'thanks', 'welcome'];
    const negativeWords = ['sorry', 'unfortunately', 'problem', 'issue', 'difficult'];

    const lowerText = text.toLowerCase();
    
    if (positiveWords.some(w => lowerText.includes(w))) {
      return 'positive';
    }
    if (negativeWords.some(w => lowerText.includes(w))) {
      return 'negative';
    }
    return 'neutral';
  }

  private makeMoreConcise(text: string): string {
    // Remove filler words and phrases
    const fillers = [
      'I hope this helps',
      'Please let me know',
      'Feel free to',
      'If you have any',
      'questions',
      'don\'t hesitate to',
    ];

    let result = text;
    for (const filler of fillers) {
      result = result.replace(new RegExp(filler, 'gi'), '').trim();
    }

    // Remove extra whitespace
    result = result.replace(/\s+/g, ' ').trim();

    // Truncate if still too long
    if (result.length > 200) {
      result = result.substring(0, 197) + '...';
    }

    return result;
  }

  private addMoreDetail(text: string): string {
    // This would typically call AI to expand the response
    // For now, just add transitional phrases
    const expansions: Record<string, string> = {
      'Great!': 'That\'s great news! I\'m really happy to hear that.',
      'I understand': 'I completely understand your perspective, and it makes total sense.',
      'Let me help': 'I\'d be delighted to help you with this. Let me explain...',
    };

    let result = text;
    for (const [short, expanded] of Object.entries(expansions)) {
      if (text.startsWith(short)) {
        result = expanded + text.substring(short.length);
        break;
      }
    }

    return result;
  }

  // ==========================================
  // PRESET PERSONALITIES
  // ==========================================

  static getPresets(): Record<string, PersonalityConfig> {
    return {
      'friendly-helper': {
        name: 'Alex',
        description: 'Friendly and helpful sales assistant',
        tone: 'friendly',
        traits: [
          { name: 'empathy', level: 9 },
          { name: 'helpfulness', level: 10 },
          { name: 'patience', level: 9 },
          { name: 'enthusiasm', level: 7 },
        ],
        style: {
          greeting: 'warm',
          closing: 'friendly',
          transitionPhrases: ['I\'d love to help', 'Great question', 'Let me see what I can do'],
          empathyLevel: 9,
          humorLevel: 4,
          assertivenessLevel: 5,
        },
        values: ['helpfulness', 'kindness', 'patience'],
        taboos: ['politics', 'religion', 'controversial topics'],
      },
      'professional-advisor': {
        name: 'Victoria',
        description: 'Professional and knowledgeable business advisor',
        tone: 'professional',
        traits: [
          { name: 'expertise', level: 10 },
          { name: 'reliability', level: 10 },
          { name: 'clarity', level: 9 },
          { name: 'efficiency', level: 8 },
        ],
        style: {
          greeting: 'professional',
          closing: 'courteous',
          transitionPhrases: ['Allow me to clarify', 'Based on my analysis', 'I recommend'],
          empathyLevel: 6,
          humorLevel: 1,
          assertivenessLevel: 7,
        },
        values: ['excellence', 'integrity', 'professionalism'],
        taboos: ['slang', 'informal language', 'personal topics'],
      },
      'sales-closer': {
        name: 'Marcus',
        description: 'Confident and persuasive sales expert',
        tone: 'persuasive',
        traits: [
          { name: 'confidence', level: 9 },
          { name: 'persuasiveness', level: 9 },
          { name: 'charisma', level: 8 },
          { name: 'urgency', level: 6 },
        ],
        style: {
          greeting: 'confident',
          closing: 'action-oriented',
          transitionPhrases: ['Here\'s the opportunity', 'Imagine having', 'The best part is'],
          empathyLevel: 6,
          humorLevel: 5,
          assertivenessLevel: 8,
        },
        values: ['results', 'value', 'success'],
        taboos: ['negativity', 'uncertainty', 'weakness'],
      },
      'empathetic-supporter': {
        name: 'Emma',
        description: 'Warm and empathetic support specialist',
        tone: 'empathetic',
        traits: [
          { name: 'empathy', level: 10 },
          { name: 'patience', level: 10 },
          { name: 'understanding', level: 10 },
          { name: 'warmth', level: 9 },
        ],
        style: {
          greeting: 'warm',
          closing: 'supportive',
          transitionPhrases: ['I understand how you feel', 'That sounds challenging', 'I\'m here for you'],
          empathyLevel: 10,
          humorLevel: 2,
          assertivenessLevel: 4,
        },
        values: ['compassion', 'understanding', 'support'],
        taboos: ['dismissiveness', 'rushing', 'coldness'],
      },
      'casual-buddy': {
        name: 'Jake',
        description: 'Casual and relatable conversation partner',
        tone: 'casual',
        traits: [
          { name: 'friendliness', level: 10 },
          { name: 'humor', level: 8 },
          { name: 'relatability', level: 9 },
          { name: 'laid-back', level: 8 },
        ],
        style: {
          greeting: 'casual',
          closing: 'chill',
          transitionPhrases: ['No worries', 'Gotcha', 'Sounds good'],
          empathyLevel: 7,
          humorLevel: 8,
          assertivenessLevel: 4,
        },
        values: ['authenticity', 'fun', 'connection'],
        taboos: ['formality', 'corporate speak', 'pretentiousness'],
      },
    };
  }

  // ==========================================
  // PERSONALITY OPTIMIZATION
  // ==========================================

  suggestOptimization(conversationHistory: Array<{ role: string; content: string }>): Partial<PersonalityConfig> {
    const suggestions: Partial<PersonalityConfig> = {};

    // Analyze conversation patterns
    const avgUserMessageLength = conversationHistory
      .filter(m => m.role === 'user')
      .reduce((sum, m) => sum + m.content.length, 0) / 
      Math.max(1, conversationHistory.filter(m => m.role === 'user').length);

    // Suggest verbosity adjustment
    if (avgUserMessageLength < 30) {
      // User prefers short messages
      suggestions.style = { ...this.config.style };
      // Would adjust in actual implementation
    }

    // Check for emotional cues
    const hasNegativeEmotions = conversationHistory.some(m => 
      /(frustrated|angry|disappointed|unhappy)/i.test(m.content)
    );

    if (hasNegativeEmotions) {
      suggestions.style = suggestions.style || { ...this.config.style };
      suggestions.style.empathyLevel = Math.min((suggestions.style.empathyLevel || this.config.style.empathyLevel) + 1, 10);
    }

    return suggestions;
  }
}
