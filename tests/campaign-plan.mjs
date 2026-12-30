import assert from 'node:assert/strict';
import { generatePlan, parsePlan } from '../lib/campaign-plan.ts';

const expected = {
  objective: 'Drive qualified trial signups.',
  audienceHypothesis: 'Creators may want to reduce planning time.',
  strategy: 'Demonstrate the workflow and invite people to try it.',
  validation: 'Interview five creators about how they plan a week.',
  linkedinDraft: 'Here is what changed when we planned a week in one sitting.',
  instagramDraft: 'From blank page to a week of ideas. Save this workflow.',
  youtubeDraft: 'Hook: planning block? Try this three-step workflow.',
};
const input = {
  campaign: { title: 'Launch', brief: 'Introduce the creator workspace.' },
  brand: { name: 'ViralForge', description: '', audience: 'Creators', tone: 'Plain', guidelines: '' },
};
const success = (text) => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] });
const plan = await generatePlan(input, 'test-key', 'test-model', async (url, init) => {
  const payload = JSON.parse(init.body);
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(payload.store, false);
  assert.equal(payload.text.format.strict, true);
  assert.equal(payload.model, 'test-model');
  assert.deepEqual(JSON.parse(payload.input), input);
  return success(JSON.stringify(expected));
});
assert.deepEqual(plan, expected);
assert.equal(parsePlan({ ...expected, source: 'Invented' }), null);
assert.equal(parsePlan({ ...expected, strategy: ' ' }), null);
await assert.rejects(() => generatePlan(input, 'test-key', 'test-model', async () => success('{}')), /failed validation/);
await assert.rejects(() => generatePlan(input, 'test-key', 'test-model', async () => Response.json({ status: 'incomplete' })), /incomplete/);
await assert.rejects(() => generatePlan(input, 'test-key', 'test-model', async () => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] })), /unavailable/);
await assert.rejects(() => generatePlan(input, 'test-key', 'test-model', async () => new Response('', { status: 429 })), /provider request failed/);
console.log('PASS: structured request, response parsing, refusal, incomplete output, malformed output, and provider error');
