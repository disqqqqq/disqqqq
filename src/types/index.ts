/**
 * Core Type Definitions for AI Sales CRM System
 */

// ============================================
// BASE TYPES
// ============================================

export type UUID = string;

export type Timestamp = Date;

export interface BaseEntity {
  id: UUID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// USER & TEAM
// ============================================

export interface User extends BaseEntity {
  email: string;
  name: string;
  role: UserRole;
  timezone: string;
  language: string;
  avatarUrl?: string;
  settings: UserSettings;
}

export type UserRole = 'admin' | 'manager' | 'agent' | 'viewer';

export interface UserSettings {
  notifications: NotificationSettings;
  theme: 'light' | 'dark' | 'system';
  language: string;
}

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  telegram: boolean;
  highPriorityOnly: boolean;
}

export interface Team extends BaseEntity {
  name: string;
  slug: string;
  settings: TeamSettings;
  members: TeamMember[];
}

export interface TeamMember {
  userId: UUID;
  role: TeamRole;
  joinedAt: Timestamp;
}

export type TeamRole = 'owner' | 'admin' | 'member';

export interface TeamSettings {
  workingHours: WorkingHours;
  timezone: string;
  defaultLanguage: string;
  aiEnabled: boolean;
}

export interface WorkingHours {
  enabled: boolean;
  schedule: DaySchedule[];
}

export interface DaySchedule {
  day: number; // 0-6 (Sunday-Saturday)
  start: string; // HH:mm
  end: string; // HH:mm
}

// ============================================
// LEAD & CONTACT
// ============================================

export interface Lead extends BaseEntity {
  teamId: UUID;
  source: LeadSource;
  status: LeadStatus;
  stage: LeadStage;
  score: number;
  contact: ContactInfo;
  profile: LeadProfile;
  tags: string[];
  assignedTo?: UUID;
  customFields: Record<string, unknown>;
  lastActivityAt?: Timestamp;
}

export type LeadSource = 
  | 'telegram' 
  | 'website' 
  | 'import' 
  | 'api' 
  | 'manual'
  | 'referral';

export type LeadStatus = 
  | 'new' 
  | 'contacted' 
  | 'qualified' 
  | 'unqualified' 
  | 'converted' 
  | 'lost';

export type LeadStage =
  | 'awareness'
  | 'interest'
  | 'consideration'
  | 'intent'
  | 'evaluation'
  | 'purchase'
  | 'retention'
  | 'advocacy';

export interface ContactInfo {
  telegramId?: string;
  phone?: string;
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
}

export interface LeadProfile {
  name?: string;
  company?: string;
  position?: string;
  budget?: BudgetRange;
  interests: string[];
  painPoints: string[];
  objections: string[];
  preferences: CommunicationPreferences;
  emotionalProfile?: EmotionalProfile;
  buyingStage: BuyingStage;
  timezone?: string;
  language: string;
}

export interface BudgetRange {
  min?: number;
  max?: number;
  currency: string;
}

export interface CommunicationPreferences {
  tone: ToneType;
  formality: FormalityLevel;
  verbosity: VerbosityLevel;
  emojiUsage: EmojiUsage;
  proactiveLevel: number; // 0-10
}

export type ToneType = 
  | 'friendly' 
  | 'professional' 
  | 'casual' 
  | 'assertive' 
  | 'empathetic'
  | 'persuasive';

export type FormalityLevel = 'very-formal' | 'formal' | 'neutral' | 'casual' | 'very-casual';

export type VerbosityLevel = 'concise' | 'normal' | 'detailed';

export type EmojiUsage = 'none' | 'minimal' | 'moderate' | 'frequent';

export type BuyingStage =
  | 'unaware'
  | 'problem-aware'
  | 'solution-aware'
  | 'product-aware'
  | 'most-aware';

export interface EmotionalProfile {
  dominantEmotion?: Emotion;
  emotionalStability: number; // 0-10
  responsiveness: number; // 0-10
  urgency: number; // 0-10
  trustLevel: number; // 0-10
}

export type Emotion = 
  | 'neutral' 
  | 'happy' 
  | 'excited' 
  | 'curious' 
  | 'hesitant' 
  | 'frustrated' 
  | 'angry' 
  | 'anxious' 
  | 'confident';

// ============================================
// CONVERSATION
// ============================================

export interface Conversation extends BaseEntity {
  teamId: UUID;
  leadId: UUID;
  channel: ConversationChannel;
  channelId: string;
  status: ConversationStatus;
  messages: Message[];
  context: ConversationContext;
  metadata: ConversationMetadata;
}

export type ConversationChannel = 'telegram' | 'web' | 'whatsapp' | 'sms' | 'email';

export type ConversationStatus = 'active' | 'paused' | 'closed' | 'escalated';

export interface Message extends BaseEntity {
  conversationId: UUID;
  role: MessageRole;
  content: string;
  parts?: MessagePart[];
  metadata: MessageMetadata;
  sentAt: Timestamp;
  deliveredAt?: Timestamp;
  readAt?: Timestamp;
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'human';

export interface MessagePart {
  type: 'text' | 'image' | 'file' | 'button' | 'quick-reply';
  content: string;
  metadata?: Record<string, unknown>;
}

export interface MessageMetadata {
  model?: string;
  tokens?: number;
  latency?: number;
  intent?: IntentResult;
  sentiment?: SentimentResult;
  emotion?: Emotion;
  language?: string;
  humanEdited?: boolean;
  aiGenerated?: boolean;
}

export interface ConversationContext {
  summary?: string;
  keyPoints: string[];
  unresolvedQuestions: string[];
  activeGoals: Goal[];
  completedGoals: Goal[];
  entities: Entity[];
}

export interface Goal {
  id: string;
  type: GoalType;
  description: string;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
}

export type GoalType = 
  | 'qualify' 
  | 'book-meeting' 
  | 'answer-question' 
  | 'handle-objection'
  | 'close-sale'
  | 'follow-up';

export interface Entity {
  type: EntityType;
  value: string;
  confidence: number;
}

export type EntityType = 
  | 'person' 
  | 'company' 
  | 'product' 
  | 'price' 
  | 'date' 
  | 'time' 
  | 'location'
  | 'feature';

export interface ConversationMetadata {
  source?: string;
  campaign?: string;
  medium?: string;
  keyword?: string;
  referrer?: string;
}

// ============================================
// AI BRAIN & ORCHESTRATION
// ============================================

export interface AIBrainConfig {
  personality: PersonalityConfig;
  capabilities: CapabilityConfig;
  constraints: ConstraintConfig;
  models: ModelRoutingConfig;
}

export interface PersonalityConfig {
  name: string;
  description: string;
  tone: ToneType;
  traits: PersonalityTrait[];
  style: CommunicationStyle;
  values: string[];
  taboos: string[];
}

export interface PersonalityTrait {
  name: string;
  level: number; // 0-10
}

export interface CommunicationStyle {
  greeting: string;
  closing: string;
  transitionPhrases: string[];
  empathyLevel: number;
  humorLevel: number;
  assertivenessLevel: number;
}

export interface CapabilityConfig {
  salesEnabled: boolean;
  supportEnabled: boolean;
  qualificationEnabled: boolean;
  bookingEnabled: boolean;
  upsellingEnabled: boolean;
  languages: string[];
}

export interface ConstraintConfig {
  maxResponseLength: number;
  requireHumanForTopics: string[];
  blockedTopics: string[];
  escalationThreshold: number;
  maxConsecutiveMessages: number;
}

export interface ModelRoutingConfig {
  classification: ModelSpec;
  conversation: ModelSpec;
  analysis: ModelSpec;
  fallback: ModelSpec;
}

export interface ModelSpec {
  provider: ModelProvider;
  model: string;
  temperature: number;
  maxTokens: number;
}

export type ModelProvider = 'openai' | 'anthropic' | 'google' | 'ollama' | 'vllm';

// ============================================
// MEMORY SYSTEM
// ============================================

export interface MemorySystem {
  shortTerm: ShortTermMemory;
  longTerm: LongTermMemory;
  semantic: SemanticMemory;
  team: TeamMemory;
}

export interface ShortTermMemory {
  recentMessages: Message[];
  activeContext: ContextItem[];
  intentChain: IntentResult[];
  unresolvedQuestions: string[];
  sessionStart: Timestamp;
}

export interface ContextItem {
  type: string;
  key: string;
  value: string;
  expiresAt?: Timestamp;
}

export interface LongTermMemory {
  leadId: UUID;
  profile: LeadProfile;
  history: InteractionHistory;
  preferences: CommunicationPreferences;
  patterns: Pattern[];
}

export interface InteractionHistory {
  totalConversations: number;
  totalMessages: number;
  averageResponseTime: number;
  commonTopics: string[];
  pastPurchases: string[];
  pastObjections: string[];
  successfulApproaches: string[];
}

export interface Pattern {
  type: string;
  description: string;
  frequency: number;
  lastSeen: Timestamp;
}

export interface SemanticMemory {
  embeddings: Embedding[];
  index: MemoryIndex;
}

export interface Embedding {
  id: UUID;
  text: string;
  vector: number[];
  metadata: Record<string, unknown>;
  createdAt: Timestamp;
}

export interface MemoryIndex {
  type: 'vector' | 'keyword' | 'hybrid';
  dimensions: number;
  distance: 'cosine' | 'euclidean' | 'dot';
}

export interface TeamMemory {
  knowledgeBase: KnowledgeArticle[];
  salesScripts: SalesScript[];
  faqs: FAQ[];
  internalNotes: InternalNote[];
}

export interface KnowledgeArticle {
  id: UUID;
  title: string;
  content: string;
  category: string;
  tags: string[];
  embedding?: number[];
  updatedAt: Timestamp;
}

export interface SalesScript {
  id: UUID;
  name: string;
  scenario: string;
  steps: ScriptStep[];
  variables: string[];
}

export interface ScriptStep {
  order: number;
  trigger: string;
  response: string;
  alternatives: string[];
}

export interface FAQ {
  id: UUID;
  question: string;
  answer: string;
  category: string;
  embedding?: number[];
}

export interface InternalNote {
  id: UUID;
  authorId: UUID;
  content: string;
  visibility: 'team' | 'private';
  createdAt: Timestamp;
}

// ============================================
// INTENT & SENTIMENT
// ============================================

export interface IntentResult {
  intent: IntentType;
  confidence: number;
  explanation: string;
  suggestedAction: ActionSuggestion;
  entities: Entity[];
}

export type IntentType =
  | 'buying-inquiry'
  | 'pricing-request'
  | 'feature-inquiry'
  | 'comparison-request'
  | 'demo-request'
  | 'trial-request'
  | 'support-request'
  | 'complaint'
  | 'refund-request'
  | 'cancellation'
  | 'competitor-mention'
  | 'objection'
  | 'positive-signal'
  | 'negative-signal'
  | 'ready-to-buy'
  | 'need-more-info'
  | 'small-talk'
  | 'greeting'
  | 'farewell'
  | 'spam'
  | 'human-request';

export interface ActionSuggestion {
  type: ActionType;
  priority: Priority;
  data?: Record<string, unknown>;
}

export type ActionType =
  | 'respond'
  | 'escalate'
  | 'qualify'
  | 'book-meeting'
  | 'send-info'
  | 'follow-up'
  | 'tag'
  | 'notify'
  | 'ignore';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface SentimentResult {
  overall: SentimentScore;
  emotions: EmotionScores;
  intensity: number;
  trends: SentimentTrend[];
}

export interface SentimentScore {
  label: 'positive' | 'neutral' | 'negative';
  score: number; // -1 to 1
}

export interface EmotionScores {
  joy: number;
  sadness: number;
  anger: number;
  fear: number;
  surprise: number;
  disgust: number;
  trust: number;
  anticipation: number;
}

export interface SentimentTrend {
  timestamp: Timestamp;
  score: number;
  trigger?: string;
}

// ============================================
// LEAD SCORING
// ============================================

export interface LeadScore {
  leadId: UUID;
  overall: number; // 0-100
  components: ScoreComponents;
  factors: ScoreFactor[];
  calculatedAt: Timestamp;
}

export interface ScoreComponents {
  engagement: number;
  intent: number;
  fit: number;
  timing: number;
  sentiment: number;
}

export interface ScoreFactor {
  name: string;
  impact: number; // -10 to +10
  description: string;
}

// ============================================
// PLAYBOOK & AUTOMATION
// ============================================

export interface Playbook extends BaseEntity {
  teamId: UUID;
  name: string;
  description: string;
  triggers: Trigger[];
  conditions: Condition[];
  actions: AutomationAction[];
  enabled: boolean;
  priority: number;
  cooldown?: CooldownConfig;
  statistics: PlaybookStats;
}

export interface Trigger {
  type: TriggerType;
  config: TriggerConfig;
}

export type TriggerType =
  | 'message-received'
  | 'intent-detected'
  | 'sentiment-change'
  | 'score-threshold'
  | 'inactivity'
  | 'keyword-match'
  | 'stage-change'
  | 'tag-added'
  | 'time-window'
  | 'custom';

export interface TriggerConfig {
  [key: string]: unknown;
  keywords?: string[];
  regex?: string;
  intents?: IntentType[];
  sentimentThreshold?: number;
  scoreThreshold?: number;
  inactivityMinutes?: number;
  stages?: LeadStage[];
  tags?: string[];
  timeWindows?: TimeWindow[];
}

export interface TimeWindow {
  start: string; // HH:mm
  end: string; // HH:mm
  days: number[];
  timezone: string;
}

export interface Condition {
  type: ConditionType;
  operator: Operator;
  field: string;
  value: unknown;
  logicalOp?: 'AND' | 'OR';
}

export type ConditionType = 'field' | 'expression' | 'script';

export type Operator = 
  | 'equals' 
  | 'not-equals' 
  | 'contains' 
  | 'greater-than' 
  | 'less-than'
  | 'regex-match';

export interface AutomationAction {
  type: ActionExecutionType;
  config: ActionConfig;
  delay?: DelayConfig;
  retry?: RetryConfig;
}

export type ActionExecutionType =
  | 'ai-response'
  | 'assign-manager'
  | 'create-task'
  | 'send-notification'
  | 'change-stage'
  | 'add-tag'
  | 'remove-tag'
  | 'send-message'
  | 'schedule-followup'
  | 'webhook'
  | 'internal-note'
  | 'escalate'
  | 'update-field';

export interface ActionConfig {
  [key: string]: unknown;
  template?: string;
  variables?: Record<string, string>;
  managerId?: UUID;
  taskType?: string;
  dueDate?: string;
  recipients?: UUID[];
  message?: string;
  stage?: LeadStage;
  tag?: string;
  webhookUrl?: string;
  payload?: Record<string, unknown>;
}

export interface DelayConfig {
  seconds: number;
  businessHoursOnly: boolean;
}

export interface RetryConfig {
  maxAttempts: number;
  backoff: 'linear' | 'exponential';
  delaySeconds: number;
}

export interface CooldownConfig {
  duration: number; // seconds
  perLead: boolean;
  perConversation: boolean;
  global: boolean;
}

export interface PlaybookStats {
  executions: number;
  successes: number;
  failures: number;
  averageExecutionTime: number;
  lastExecutedAt?: Timestamp;
}

// ============================================
// FLOW ENGINE
// ============================================

export interface Flow extends BaseEntity {
  teamId: UUID;
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  variables: FlowVariable[];
  enabled: boolean;
  version: number;
}

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  config: NodeConfig;
  position: Position;
}

export type FlowNodeType =
  | 'trigger'
  | 'ai-message'
  | 'condition'
  | 'delay'
  | 'webhook'
  | 'human-handoff'
  | 'classification'
  | 'split'
  | 'merge'
  | 'memory-update'
  | 'action'
  | 'end';

export interface NodeConfig {
  [key: string]: unknown;
  message?: string;
  model?: string;
  condition?: string;
  delaySeconds?: number;
  webhookUrl?: string;
  actionType?: ActionType;
}

export interface Position {
  x: number;
  y: number;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  condition?: string;
}

export interface FlowVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object';
  defaultValue?: unknown;
}

export interface FlowExecution {
  id: UUID;
  flowId: UUID;
  conversationId: UUID;
  currentNodeId?: string;
  status: 'running' | 'completed' | 'failed' | 'paused';
  variables: Record<string, unknown>;
  logs: FlowLog[];
  startedAt: Timestamp;
  completedAt?: Timestamp;
}

export interface FlowLog {
  timestamp: Timestamp;
  nodeId: string;
  eventType: 'enter' | 'exit' | 'error' | 'wait';
  data?: Record<string, unknown>;
  error?: string;
}

// ============================================
// ANALYTICS
// ============================================

export interface AnalyticsDashboard {
  overview: OverviewMetrics;
  conversations: ConversationMetrics;
  leads: LeadMetrics;
  ai: AIMetrics;
  team: TeamMetrics;
}

export interface OverviewMetrics {
  totalLeads: number;
  activeConversations: number;
  conversionRate: number;
  averageResponseTime: number;
  aiAutomationRate: number;
  customerSatisfaction: number;
}

export interface ConversationMetrics {
  total: number;
  byStatus: Record<ConversationStatus, number>;
  byChannel: Record<ConversationChannel, number>;
  averageLength: number;
  resolutionRate: number;
  escalationRate: number;
}

export interface LeadMetrics {
  total: number;
  byStage: Record<LeadStage, number>;
  bySource: Record<LeadSource, number>;
  conversionByStage: Record<LeadStage, number>;
  averageScore: number;
}

export interface AIMetrics {
  totalMessages: number;
  aiGeneratedPercentage: number;
  averageLatency: number;
  intentAccuracy: number;
  sentimentAccuracy: number;
  humanTakeoverRate: number;
  topIntents: IntentCount[];
  modelUsage: ModelUsage[];
}

export interface IntentCount {
  intent: IntentType;
  count: number;
}

export interface ModelUsage {
  provider: ModelProvider;
  model: string;
  requests: number;
  tokens: number;
  cost: number;
}

export interface TeamMetrics {
  messagesPerMember: MemberMetric[];
  responseTimes: MemberMetric[];
  conversionRates: MemberMetric[];
}

export interface MemberMetric {
  memberId: UUID;
  name: string;
  value: number;
}

// ============================================
// API & EVENTS
// ============================================

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: APIError;
  meta?: PaginationMeta;
}

export interface APIError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface WebSocketEvent {
  type: EventType;
  payload: unknown;
  timestamp: Timestamp;
}

export type EventType =
  | 'conversation.created'
  | 'message.sent'
  | 'message.received'
  | 'lead.updated'
  | 'intent.detected'
  | 'sentiment.changed'
  | 'score.updated'
  | 'playbook.executed'
  | 'flow.started'
  | 'flow.completed'
  | 'human.escalation'
  | 'ai.response';

// ============================================
// TELEGRAM SPECIFIC
// ============================================

export interface TelegramChat {
  id: string;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  username?: string;
  title?: string;
  firstName?: string;
  lastName?: string;
  photo?: string;
  bio?: string;
}

export interface TelegramMessage {
  messageId: number;
  chat: TelegramChat;
  from?: TelegramUser;
  text?: string;
  entities?: TelegramEntity[];
  photo?: TelegramPhoto[];
  document?: TelegramDocument;
  replyToMessage?: TelegramMessage;
  date: Timestamp;
}

export interface TelegramUser {
  id: number;
  isBot: boolean;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
}

export interface TelegramEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
  user?: TelegramUser;
}

export interface TelegramPhoto {
  fileId: string;
  width: number;
  height: number;
  fileSize?: number;
}

export interface TelegramDocument {
  fileId: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
}

// ============================================
// UTILITIES
// ============================================


export interface ResultOk<T> { success: true; data: T; }
export interface ResultErr<E> { success: false; error: E; }
export type Result<T, E = Error> = ResultOk<T> | ResultErr<E>;
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>;

export interface QueueJob { id: string; type: JobType; data: Record<string, unknown>; priority: number; scheduledAt?: Timestamp; attempts: number; maxAttempts: number; }
export type JobType = 'process-message' | 'analyze-intent' | 'analyze-sentiment' | 'calculate-score' | 'execute-playbook' | 'run-flow' | 'send-message' | 'schedule-followup' | 'embed-memory' | 'cleanup';
