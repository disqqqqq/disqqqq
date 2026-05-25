/**
 * Sentiment & Emotion Analysis Engine
 * Multi-dimensional sentiment analysis with emotion detection
 */

import type { SentimentResult, SentimentScore, EmotionScores, Emotion } from '@/types';

export class SentimentEngine {
  private positiveWords: Set<string>;
  private negativeWords: Set<string>;
  private intensifiers: Map<string, number>;
  private negators: Set<string>;
  private emotionKeywords: Map<string, keyof EmotionScores>;

  constructor() {
    this.positiveWords = new Set();
    this.negativeWords = new Set();
    this.intensifiers = new Map();
    this.negators = new Set();
    this.emotionKeywords = new Map();
    
    this.initializeLexicons();
  }

  private initializeLexicons(): void {
    // Positive words with sentiment strength
    const positiveWords = [
      'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'awesome',
      'perfect', 'love', 'like', 'good', 'happy', 'pleased', 'satisfied',
      'impressed', 'excited', 'delighted', 'thrilled', 'outstanding',
      'superb', 'brilliant', 'exceptional', 'remarkable', 'positive',
      'helpful', 'useful', 'beneficial', 'valuable', 'worthwhile',
      'recommend', 'best', 'favorite', 'enjoy', 'appreciate', 'thank',
      'beautiful', 'nice', 'friendly', 'professional', 'efficient',
      'quick', 'fast', 'easy', 'simple', 'smooth', 'seamless',
    ];

    for (const word of positiveWords) {
      this.positiveWords.add(word.toLowerCase());
    }

    // Negative words with sentiment strength
    const negativeWords = [
      'terrible', 'awful', 'horrible', 'worst', 'bad', 'poor',
      'disappointing', 'frustrated', 'angry', 'upset', 'annoyed',
      'useless', 'waste', 'broken', 'failed', 'failure', 'error',
      'problem', 'issue', 'difficult', 'hard', 'complicated', 'confusing',
      'slow', 'delayed', 'late', 'unprofessional', 'rude', 'unfriendly',
      'expensive', 'overpriced', 'cheap', 'low-quality', 'defective',
      'hate', 'dislike', 'regret', 'complaint', 'dissatisfied',
      'unhappy', 'unsatisfied', 'concerned', 'worried', 'anxious',
    ];

    for (const word of negativeWords) {
      this.negativeWords.add(word.toLowerCase());
    }

    // Intensifiers that amplify sentiment
    this.intensifiers = new Map([
      ['very', 1.5],
      ['extremely', 2.0],
      ['really', 1.4],
      ['incredibly', 1.8],
      ['absolutely', 2.0],
      ['totally', 1.6],
      ['completely', 1.7],
      ['highly', 1.5],
      ['super', 1.4],
      ['quite', 1.2],
      ['so', 1.3],
      ['too', 1.4],
    ]);

    // Negators that flip sentiment
    this.negators = new Set([
      'not', "n't", 'no', 'never', 'neither', 'nobody', 'nothing',
      'nowhere', 'hardly', 'barely', 'scarcely',
    ]);

    // Emotion keyword mapping
    this.emotionKeywords = new Map([
      // Joy
      ['happy', 'joy'], ['glad', 'joy'], ['pleased', 'joy'], ['delighted', 'joy'],
      ['cheerful', 'joy'], ['joyful', 'joy'], ['excited', 'joy'], ['thrilled', 'joy'],
      
      // Sadness
      ['sad', 'sadness'], ['unhappy', 'sadness'], ['depressed', 'sadness'],
      ['disappointed', 'sadness'], ['down', 'sadness'], ['blue', 'sadness'],
      
      // Anger
      ['angry', 'anger'], ['mad', 'anger'], ['furious', 'anger'], ['annoyed', 'anger'],
      ['frustrated', 'anger'], ['irritated', 'anger'], ['outraged', 'anger'],
      
      // Fear
      ['afraid', 'fear'], ['scared', 'fear'], ['worried', 'fear'], ['anxious', 'fear'],
      ['nervous', 'fear'], ['concerned', 'fear'], ['panic', 'fear'],
      
      // Surprise
      ['surprised', 'surprise'], ['shocked', 'surprise'], ['amazed', 'surprise'],
      ['astonished', 'surprise'], ['wow', 'surprise'],
      
      // Disgust
      ['disgusted', 'disgust'], ['gross', 'disgust'], ['revolted', 'disgust'],
      
      // Trust
      ['trust', 'trust'], ['confident', 'trust'], ['reliable', 'trust'],
      ['believe', 'trust'], ['faith', 'trust'],
      
      // Anticipation
      ['expect', 'anticipation'], ['looking forward', 'anticipation'], ['eager', 'anticipation'],
      ['anticipate', 'anticipation'], ['waiting', 'anticipation'],
    ]);
  }

  async analyze(text: string, recentMessages: string[] = []): Promise<SentimentResult> {
    const normalizedText = text.toLowerCase();
    const words = normalizedText.split(/\s+/);

    // Calculate base sentiment score
    let baseScore = 0;
    let intensifier = 1.0;
    let isNegated = false;

    for (let i = 0; i < words.length; i++) {
      const word = words[i];

      // Check for intensifiers
      if (this.intensifiers.has(word)) {
        intensifier = this.intensifiers.get(word)!;
        continue;
      }

      // Check for negators
      if (this.negators.has(word)) {
        isNegated = true;
        continue;
      }

      // Check sentiment words
      let wordScore = 0;
      if (this.positiveWords.has(word)) {
        wordScore = 1.0;
      } else if (this.negativeWords.has(word)) {
        wordScore = -1.0;
      }

      // Apply negation and intensification
      if (wordScore !== 0) {
        if (isNegated) {
          wordScore = -wordScore * 0.5; // Negation reduces intensity
        } else {
          wordScore *= intensifier;
        }
        baseScore += wordScore;
        
        // Reset modifiers after applying
        intensifier = 1.0;
        isNegated = false;
      }
    }

    // Normalize score to -1 to 1 range
    const normalizedScore = this.normalizeScore(baseScore, words.length);

    // Calculate emotions
    const emotions = this.calculateEmotions(normalizedText);

    // Calculate intensity based on punctuation and caps
    const intensity = this.calculateIntensity(text, normalizedScore);

    // Determine overall sentiment label
    const overall = this.determineOverallSentiment(normalizedScore);

    // Analyze trends from recent messages
    const trends = this.analyzeTrends(recentMessages);

    return {
      overall,
      emotions,
      intensity,
      trends,
    };
  }

  private normalizeScore(rawScore: number, wordCount: number): number {
    if (wordCount === 0) return 0;
    
    // Normalize by word count but keep some sensitivity to absolute values
    const avgScore = rawScore / Math.sqrt(wordCount);
    
    // Clamp to -1 to 1
    return Math.max(-1, Math.min(1, avgScore));
  }

  private calculateEmotions(text: string): EmotionScores {
    const scores: EmotionScores = {
      joy: 0,
      sadness: 0,
      anger: 0,
      fear: 0,
      surprise: 0,
      disgust: 0,
      trust: 0,
      anticipation: 0,
    };

    const emotionCounts = new Map<keyof EmotionScores, number>();

    for (const [keyword, emotion] of this.emotionKeywords.entries()) {
      if (text.includes(keyword)) {
        const count = emotionCounts.get(emotion) || 0;
        emotionCounts.set(emotion, count + 1);
      }
    }

    // Convert counts to normalized scores (0-1)
    const maxCount = Math.max(1, ...emotionCounts.values());
    
    for (const [emotion, count] of emotionCounts.entries()) {
      scores[emotion] = count / maxCount;
    }

    return scores;
  }

  private calculateIntensity(text: string, baseScore: number): number {
    let intensity = 0.5; // Base intensity

    // Exclamation marks increase intensity
    const exclamationCount = (text.match(/!/g) || []).length;
    intensity += Math.min(exclamationCount * 0.1, 0.3);

    // ALL CAPS increases intensity
    const words = text.split(/\s+/);
    const capsWords = words.filter(w => w === w.toUpperCase() && w.length > 1);
    intensity += Math.min(capsWords.length * 0.05, 0.2);

    // Question marks can indicate uncertainty or frustration
    const questionCount = (text.match(/\?/g) || []).length;
    if (baseScore < 0) {
      intensity += Math.min(questionCount * 0.05, 0.15);
    }

    // Ellipsis can indicate hesitation or trailing thought
    if (text.includes('...')) {
      intensity += 0.1;
    }

    return Math.min(intensity, 1.0);
  }

  private determineOverallSentiment(score: number): SentimentScore {
    let label: 'positive' | 'neutral' | 'negative';
    
    if (score >= 0.2) {
      label = 'positive';
    } else if (score <= -0.2) {
      label = 'negative';
    } else {
      label = 'neutral';
    }

    return {
      label,
      score: Math.round(score * 100) / 100,
    };
  }

  private analyzeTrends(recentMessages: string[]): Array<{ timestamp: Date; score: number; trigger?: string }> {
    const trends: Array<{ timestamp: Date; score: number; trigger?: string }> = [];
    
    for (const message of recentMessages.slice(-5)) {
      const result = this.calculateSimpleScore(message);
      trends.push({
        timestamp: new Date(),
        score: result.score,
        trigger: result.trigger,
      });
    }

    return trends;
  }

  private calculateSimpleScore(text: string): { score: number; trigger?: string } {
    const normalizedText = text.toLowerCase();
    let score = 0;
    let trigger: string | undefined;

    for (const word of this.positiveWords) {
      if (normalizedText.includes(word)) {
        score += 1;
        if (!trigger) trigger = word;
      }
    }

    for (const word of this.negativeWords) {
      if (normalizedText.includes(word)) {
        score -= 1;
        if (!trigger) trigger = word;
      }
    }

    return {
      score: Math.max(-1, Math.min(1, score)),
      trigger,
    };
  }

  // ==========================================
  // ADVANCED ANALYSIS METHODS
  // ==========================================

  detectFrustration(text: string): boolean {
    const frustrationIndicators = [
      /\b(not working|doesn't work|broken|useless|waste)\b/i,
      /\b(angry|frustrated|annoyed|fed up)\b/i,
      /!{2,}/, // Multiple exclamation marks
      /\b(why|how come|what's wrong)\b.*\?/i,
    ];

    return frustrationIndicators.some(pattern => pattern.test(text));
  }

  detectUrgency(text: string): number {
    const urgencyWords = ['urgent', 'asap', 'immediately', 'right now', 'today', 'emergency'];
    const urgencyPatterns = [
      /need\s+(it|this|help)\s+(now| asap|immediately)/i,
      /when\s+can\s+(you|i)\s+(get|have)\s+this/i,
      /deadline|due\s+(date|by)/i,
    ];

    let score = 0;
    const normalizedText = text.toLowerCase();

    for (const word of urgencyWords) {
      if (normalizedText.includes(word)) {
        score += 0.3;
      }
    }

    for (const pattern of urgencyPatterns) {
      if (pattern.test(text)) {
        score += 0.2;
      }
    }

    return Math.min(score, 1.0);
  }

  detectHesitation(text: string): boolean {
    const hesitationPatterns = [
      /\b(maybe|i guess|i think|perhaps|probably)\b/i,
      /\b(not sure|uncertain|confused|unsure)\b/i,
      /\b(um|uh|err|hmm)\b/i,
      /\.{3,}/, // Ellipsis
      /\b(think about|consider|decide)\b/i,
    ];

    return hesitationPatterns.some(pattern => pattern.test(text));
  }

  detectExcitement(text: string): boolean {
    const excitementPatterns = [
      /[!]{2,}/,
      /\b(amazing|awesome|excellent|fantastic|love it)\b/i,
      /\b(can't wait|so excited|looking forward)\b/i,
      /\b(wow|yay|woohoo)\b/i,
    ];

    return excitementPatterns.some(pattern => pattern.test(text));
  }

  getDominantEmotion(emotions: EmotionScores): Emotion {
    const entries = Object.entries(emotions) as Array<[Emotion, number]>;
    const maxEntry = entries.reduce((max, current) => 
      current[1] > max[1] ? current : max
    );
    
    return maxEntry[1] > 0.3 ? maxEntry[0] : 'neutral';
  }

  // ==========================================
  // SENTIMENT COMPARISON
  // ==========================================

  compareSentiments(a: SentimentResult, b: SentimentResult): {
    improved: boolean;
    delta: number;
    emotionShift: string;
  } {
    const delta = b.overall.score - a.overall.score;
    const improved = delta > 0.1;
    
    const aDominant = this.getDominantEmotion(a.emotions);
    const bDominant = this.getDominantEmotion(b.emotions);
    const emotionShift = aDominant !== bDominant ? `${aDominant} → ${bDominant}` : 'stable';

    return {
      improved,
      delta: Math.round(delta * 100) / 100,
      emotionShift,
    };
  }
}

export const sentimentEngine = new SentimentEngine();
