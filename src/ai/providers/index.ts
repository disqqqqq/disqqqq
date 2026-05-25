/**
 * AI Provider Abstraction Layer
 * Supports OpenAI, Anthropic, Google, Ollama, vLLM
 */

import { z } from 'zod';
import type { ModelProvider, ModelSpec, MessageRole } from '@/types';

export interface ChatMessage {
  role: MessageRole;
  content: string;
  name?: string;
}

export interface ChatCompletionRequest {
  messages: ChatMessage[];
  model: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  stream?: boolean;
}

export interface ChatCompletionResponse {
  id: string;
  model: string;
  choices: ChatChoice[];
  usage: TokenUsage;
  provider: ModelProvider;
}

export interface ChatChoice {
  index: number;
  message: ChatMessage;
  finishReason: string | null;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface EmbeddingRequest {
  input: string | string[];
  model: string;
}

export interface EmbeddingResponse {
  embeddings: number[][];
  model: string;
  usage: TokenUsage;
}

export const ProviderConfigSchema = z.object({
  apiKey: z.string(),
  baseURL: z.string().optional(),
  timeout: z.number().default(30000),
  maxRetries: z.number().default(3),
});

export type ProviderConfig = z.infer<typeof ProviderConfigSchema>;

export abstract class AIProvider {
  protected config: ProviderConfig;
  abstract readonly provider: ModelProvider;
  protected readonly defaultModels: Record<string, string>;

  constructor(config: ProviderConfig) {
    this.config = config;
    this.defaultModels = {
      chat: 'default',
      embedding: 'default',
      classification: 'default',
    };
  }

  abstract chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse>;
  abstract chatStream(request: ChatCompletionRequest): AsyncIterableIterator<string>;
  abstract embed(request: EmbeddingRequest): Promise<EmbeddingResponse>;
  abstract getModelInfo(model: string): Promise<ModelInfo>;

  async validateConnection(): Promise<boolean> {
    try {
      await this.getModelInfo(this.defaultModels.chat);
      return true;
    } catch {
      return false;
    }
  }

  protected buildMessages(systemPrompt: string, userMessages: ChatMessage[]): ChatMessage[] {
    return [
      { role: 'system', content: systemPrompt },
      ...userMessages,
    ];
  }

  protected sanitizeResponse(text: string): string {
    return text.trim();
  }
}

export interface ModelInfo {
  id: string;
  name: string;
  contextWindow: number;
  maxOutputTokens: number;
  supportsStreaming: boolean;
  supportsFunctionCalling: boolean;
  pricing: {
    inputPer1K: number;
    outputPer1K: number;
  };
}

// ============================================
// OPENAI PROVIDER
// ============================================

export class OpenAIProvider extends AIProvider {
  readonly provider: ModelProvider = 'openai';

  constructor(config: ProviderConfig) {
    super(config);
    this.defaultModels = {
      chat: 'gpt-4o',
      embedding: 'text-embedding-3-large',
      classification: 'gpt-4o-mini',
    };
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    // Implementation with actual OpenAI SDK
    const response = await this.makeRequest('/chat/completions', request);
    return this.parseChatResponse(response);
  }

  async *chatStream(request: ChatCompletionRequest): AsyncIterableIterator<string> {
    request.stream = true;
    // Implementation with streaming
    yield* this.streamRequest('/chat/completions', request);
  }

  async embed(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const response = await this.makeRequest('/embeddings', request);
    return this.parseEmbeddingResponse(response);
  }

  async getModelInfo(model: string): Promise<ModelInfo> {
    // Return model info from cache or API
    return {
      id: model,
      name: model,
      contextWindow: 128000,
      maxOutputTokens: 16384,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      pricing: { inputPer1K: 0.005, outputPer1K: 0.015 },
    };
  }

  private async makeRequest(path: string, body: unknown): Promise<unknown> {
    // Actual implementation with fetch/axios
    const url = `${this.config.baseURL || 'https://api.openai.com/v1'}${path}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    return response.json();
  }

  private parseChatResponse(data: any): ChatCompletionResponse {
    return {
      id: data.id,
      model: data.model,
      choices: data.choices.map((c: any) => ({
        index: c.index,
        message: { role: c.message.role, content: c.message.content },
        finishReason: c.finish_reason,
      })),
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
      provider: 'openai',
    };
  }

  private parseEmbeddingResponse(data: any): EmbeddingResponse {
    return {
      embeddings: data.data.map((d: any) => d.embedding),
      model: data.model,
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: 0,
        totalTokens: data.usage.total_tokens,
      },
    };
  }

  private async *streamRequest(path: string, body: unknown): AsyncIterableIterator<string> {
    // Implementation for streaming
    const url = `${this.config.baseURL || 'https://api.openai.com/v1'}${path}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader!.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') return;
          
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch {
            // Skip invalid JSON
          }
        }
      }
    }
  }
}

// ============================================
// ANTHROPIC PROVIDER
// ============================================

export class AnthropicProvider extends AIProvider {
  readonly provider: ModelProvider = 'anthropic';

  constructor(config: ProviderConfig) {
    super(config);
    this.defaultModels = {
      chat: 'claude-3-5-sonnet-20240620',
      embedding: 'none', // Anthropic doesn't have embeddings yet
      classification: 'claude-3-haiku-20240307',
    };
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    // Convert to Anthropic format
    const anthropicRequest = this.convertToAnthropicFormat(request);
    const response = await this.makeRequest('/v1/messages', anthropicRequest);
    return this.parseChatResponse(response);
  }

  async *chatStream(request: ChatCompletionRequest): AsyncIterableIterator<string> {
    request.stream = true;
    const anthropicRequest = this.convertToAnthropicFormat(request);
    yield* this.streamRequest('/v1/messages', anthropicRequest);
  }

  async embed(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    throw new Error('Anthropic does not support embeddings');
  }

  async getModelInfo(model: string): Promise<ModelInfo> {
    return {
      id: model,
      name: model,
      contextWindow: 200000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      pricing: { inputPer1K: 0.003, outputPer1K: 0.015 },
    };
  }

  private convertToAnthropicFormat(request: ChatCompletionRequest): any {
    const { messages, ...rest } = request;
    const systemMessage = messages.find(m => m.role === 'system');
    const otherMessages = messages.filter(m => m.role !== 'system');

    return {
      ...rest,
      system: systemMessage?.content,
      messages: otherMessages.map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    };
  }

  private async makeRequest(path: string, body: unknown): Promise<unknown> {
    const url = `${this.config.baseURL || 'https://api.anthropic.com'}${path}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.statusText}`);
    }

    return response.json();
  }

  private parseChatResponse(data: any): ChatCompletionResponse {
    return {
      id: data.id,
      model: data.model,
      choices: [{
        index: 0,
        message: { role: 'assistant', content: data.content[0].text },
        finishReason: data.stop_reason,
      }],
      usage: {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
      },
      provider: 'anthropic',
    };
  }

  private async *streamRequest(path: string, body: any): AsyncIterableIterator<string> {
    body.stream = true;
    
    const url = `${this.config.baseURL || 'https://api.anthropic.com'}${path}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader!.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const events = chunk.split('\n\n');

      for (const event of events) {
        if (event.startsWith('data: ')) {
          try {
            const data = JSON.parse(event.slice(6));
            if (data.type === 'content_block_delta' && data.delta?.text) {
              yield data.delta.text;
            }
          } catch {
            // Skip invalid JSON
          }
        }
      }
    }
  }
}

// ============================================
// GOOGLE PROVIDER
// ============================================

export class GoogleProvider extends AIProvider {
  readonly provider: ModelProvider = 'google';

  constructor(config: ProviderConfig) {
    super(config);
    this.defaultModels = {
      chat: 'gemini-1.5-pro',
      embedding: 'text-embedding-004',
      classification: 'gemini-1.5-flash',
    };
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    // Implementation with Google Generative AI
    const response = await this.makeRequest('/models/' + request.model + ':generateContent', request);
    return this.parseChatResponse(response);
  }

  async *chatStream(request: ChatCompletionRequest): AsyncIterableIterator<string> {
    // Streaming implementation
    yield* this.streamRequest(request);
  }

  async embed(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const response = await this.makeRequest('/models/' + request.model + ':embedContent', {
      content: { parts: [{ text: Array.isArray(request.input) ? request.input.join('\n') : request.input }] },
    });
    return this.parseEmbeddingResponse(response);
  }

  async getModelInfo(model: string): Promise<ModelInfo> {
    return {
      id: model,
      name: model,
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      pricing: { inputPer1K: 0.00035, outputPer1K: 0.00105 },
    };
  }

  private async makeRequest(path: string, body: unknown): Promise<unknown> {
    const url = `https://generativelanguage.googleapis.com/v1beta${path}?key=${this.config.apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Google API error: ${response.statusText}`);
    }

    return response.json();
  }

  private parseChatResponse(data: any): ChatCompletionResponse {
    return {
      id: crypto.randomUUID(),
      model: data.modelVersion || 'gemini',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: data.candidates?.[0]?.content?.parts?.[0]?.text || '' },
        finishReason: data.candidates?.[0]?.finishReason || 'stop',
      }],
      usage: {
        promptTokens: data.usageMetadata?.promptTokenCount || 0,
        completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
        totalTokens: data.usageMetadata?.totalTokenCount || 0,
      },
      provider: 'google',
    };
  }

  private parseEmbeddingResponse(data: any): EmbeddingResponse {
    return {
      embeddings: [[data.embedding?.values || []].flat()],
      model: data.model,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
  }

  private async *streamRequest(request: ChatCompletionRequest): AsyncIterableIterator<string> {
    // Google streaming implementation
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${request.model}:streamGenerateContent?key=${this.config.apiKey}&alt=sse`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ contents: request.messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }),
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader!.read();
      if (done) break;

      const chunk = decoder.decode(value);
      // Parse SSE and yield content
      const matches = chunk.match(/\{[^}]+\}/g);
      for (const match of matches || []) {
        try {
          const data = JSON.parse(match);
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) yield text;
        } catch {
          // Skip
        }
      }
    }
  }
}

// ============================================
// PROVIDER FACTORY
// ============================================

export function createProvider(provider: ModelProvider, config: ProviderConfig): AIProvider {
  switch (provider) {
    case 'openai':
      return new OpenAIProvider(config);
    case 'anthropic':
      return new AnthropicProvider(config);
    case 'google':
      return new GoogleProvider(config);
    case 'ollama':
    case 'vllm':
      // Local model providers - similar implementation
      return new OpenAIProvider({ ...config, baseURL: config.baseURL || 'http://localhost:11434/v1' });
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

export function getDefaultProvider(): AIProvider {
  const { config } = require('@/config');
  const aiProviders = config.aiProviders;
  
  if (aiProviders.openai.enabled) {
    return createProvider('openai', { apiKey: aiProviders.openai.apiKey! });
  }
  if (aiProviders.anthropic.enabled) {
    return createProvider('anthropic', { apiKey: aiProviders.anthropic.apiKey! });
  }
  if (aiProviders.google.enabled) {
    return createProvider('google', { apiKey: aiProviders.google.apiKey! });
  }
  
  throw new Error('No AI providers configured');
}
