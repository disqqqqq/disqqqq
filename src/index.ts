/**
 * AI Sales CRM - Main Entry Point
 */

import { Hono } from 'hono';
import { config } from './config';
import { aiBrain, BrainEventType } from './ai/brain';
import { memoryManager } from './ai/memory';
import { intentEngine } from './ai/intent';
import { sentimentEngine } from './ai/sentiment';
import { PersonalityEngine } from './ai/personality';
import type { Message, Conversation, Lead, IntentResult } from './types';

const app = new Hono();

app.use('*', async (c, next) => {
  await next();
  console.log(`${c.req.method} ${c.req.path}`);
});

app.get('/health', (c) => c.json({ status: 'ok', version: '1.0.0' }));

const eventBuffer: any[] = [];
aiBrain.on(BrainEventType.MESSAGE_RECEIVED, (e) => eventBuffer.push({ t: 'msg', ts: new Date() }));
aiBrain.on(BrainEventType.INTENT_DETECTED, (e) => eventBuffer.push({ t: 'intent', ts: new Date() }));

app.post('/api/v1/messages/process', async (c) => {
  const body = await c.req.json();
  if (!body.message || !body.conversation || !body.lead) return c.json({ error: 'Missing fields' }, 400);
  const decision = await aiBrain.processMessage(body.message, body.conversation, body.lead);
  return c.json({ success: true, data: { decision } });
});

app.post('/api/v1/intent/analyze', async (c) => {
  const { text } = await c.req.json();
  if (!text) return c.json({ error: 'Text required' }, 400);
  const intent = await intentEngine.classify(text);
  return c.json({ success: true, data: intent });
});

app.post('/api/v1/sentiment/analyze', async (c) => {
  const { text } = await c.req.json();
  if (!text) return c.json({ error: 'Text required' }, 400);
  const sentiment = await sentimentEngine.analyze(text);
  return c.json({ success: true, data: sentiment });
});

app.get('/api/v1/personality/presets', (c) => c.json({ success: true, data: PersonalityEngine.getPresets() }));

app.post('/api/v1/context/build', async (c) => {
  const { conversationId, leadId } = await c.req.json();
  if (!conversationId) return c.json({ error: 'Required' }, 400);
  const context = await memoryManager.buildContext(conversationId, leadId);
  return c.json({ success: true, data: { context } });
});

app.get('/api/v1/dashboard', (c) => c.json({ success: true, data: { events: eventBuffer.slice(-20), status: 'ok' } }));

app.notFound((c) => c.json({ error: 'Not Found' }, 404));

console.log(`🤖 AI SALES CRM on http://${config.app.host}:${config.app.port}`);

export default { port: config.app.port, hostname: config.app.host, fetch: app.fetch };
