'use strict';
/* global __dirname */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WORKFLOW_PATH = path.join(__dirname, '..', '..', '.github', 'workflows', 'discord.yml');
const workflowText = fs.readFileSync(WORKFLOW_PATH, 'utf8');

/**
 * Extracts the raw text block for a top-level job (e.g. "notify-push")
 * from the workflow's `jobs:` section, up to the next sibling job or EOF.
 */
function extractJobBlock(text, jobName) {
  const jobHeaderRegex = new RegExp(`^  ${jobName}:\\n([\\s\\S]*?)(?=^  [A-Za-z0-9_-]+:\\n|$(?![\\s\\S]))`, 'm');
  const match = text.match(jobHeaderRegex);
  assert.ok(match, `Expected to find job block for "${jobName}"`);
  return match[0];
}

/**
 * Extracts the heredoc payload (between `<<EOF` and the closing `EOF` line)
 * embedded in a job's `run:` shell script.
 */
function extractHeredocPayload(jobBlock) {
  const heredocRegex = /<<EOF\n([\s\S]*?)\n\s*EOF\s*$/m;
  const match = jobBlock.match(heredocRegex);
  assert.ok(match, 'Expected to find a `<<EOF ... EOF` heredoc block');
  return match[1];
}

/**
 * Simulates what bash + curl would actually send as the JSON body:
 *  - GitHub Actions `${{ ... }}` expressions are substituted by the runner
 *    before the shell ever sees them, so we replace them with a safe
 *    placeholder string.
 *  - Bash strips a backslash used to escape backticks/dollars/backslashes
 *    inside an unquoted heredoc, so we mirror that unescaping.
 * The result should always be valid, parseable JSON.
 */
function renderHeredocAsJson(payloadText) {
  const withPlaceholders = payloadText.replace(/\$\{\{[^{}]*\}\}/g, 'PLACEHOLDER_VALUE');
  const withUnescapedShellChars = withPlaceholders
    .replace(/\\`/g, '`')
    .replace(/\\\$/g, '$');
  return JSON.parse(withUnescapedShellChars);
}

describe('.github/workflows/discord.yml', () => {
  test('workflow file exists and is non-empty', () => {
    assert.ok(workflowText.length > 0);
  });

  test('does not use tab characters for indentation (invalid in YAML)', () => {
    assert.ok(!/\n\t/.test(workflowText) && !workflowText.startsWith('\t'));
  });

  test('declares the expected workflow name', () => {
    assert.match(workflowText, /^name: Discord Notification\s*$/m);
  });

  describe('triggers', () => {
    test('runs on push to main only', () => {
      assert.match(workflowText, /on:\n\s+push:\n\s+branches: \[main\]/);
    });

    test('runs on the expected pull_request event types', () => {
      assert.match(
        workflowText,
        /pull_request:\n\s+types: \[opened, reopened, ready_for_review\]/
      );
    });
  });

  test('defines exactly the notify-push and notify-pr jobs', () => {
    const jobsSection = workflowText.slice(workflowText.indexOf('\njobs:\n'));
    const jobNames = [...jobsSection.matchAll(/^  ([A-Za-z0-9_-]+):\n/gm)].map((m) => m[1]);
    assert.deepEqual(jobNames, ['notify-push', 'notify-pr']);
  });

  describe('notify-push job', () => {
    const jobBlock = extractJobBlock(workflowText, 'notify-push');

    test('only runs for push events', () => {
      assert.match(jobBlock, /if: github\.event_name == 'push'/);
    });

    test('runs on ubuntu-latest', () => {
      assert.match(jobBlock, /runs-on: ubuntu-latest/);
    });

    test('reads the webhook URL from secrets via an env var (never inlined directly)', () => {
      assert.match(jobBlock, /env:\s*\n\s*DISCORD_WEBHOOK: \$\{\{ secrets\.DISCORD_WEBHOOK \}\}/);
      // The secret expression should only appear once, inside the env: block,
      // and never be interpolated directly into the curl command/body.
      const secretMentions = jobBlock.match(/secrets\.DISCORD_WEBHOOK/g) || [];
      assert.equal(secretMentions.length, 1);
    });

    test('posts with curl using -sf (fail on HTTP error) and the env-expanded webhook', () => {
      assert.match(jobBlock, /curl -sf -H "Content-Type: application\/json"/);
      assert.match(jobBlock, /-X POST/);
      assert.match(jobBlock, /-d @-/);
      assert.match(jobBlock, /"\$DISCORD_WEBHOOK" <<EOF/);
    });

    test('sends a well-formed JSON payload', () => {
      const payload = renderHeredocAsJson(extractHeredocPayload(jobBlock));
      assert.equal(payload.embeds.length, 1);

      const embed = payload.embeds[0];
      assert.equal(embed.title, 'New push to PLACEHOLDER_VALUE');
      assert.equal(embed.description, 'PLACEHOLDER_VALUE');
      assert.equal(embed.url, 'PLACEHOLDER_VALUE');
      assert.equal(embed.color, 3447003);
      assert.equal(typeof embed.color, 'number');

      assert.equal(embed.author.name, 'PLACEHOLDER_VALUE');
      assert.equal(embed.author.icon_url, 'PLACEHOLDER_VALUE');

      assert.deepEqual(embed.fields, [
        { name: 'Branch', value: 'PLACEHOLDER_VALUE', inline: true },
        { name: 'Commit', value: '`PLACEHOLDER_VALUE`', inline: true },
      ]);
    });

    test('embeds reference the expected GitHub context values', () => {
      assert.match(jobBlock, /New push to \$\{\{ github\.repository \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.head_commit\.message \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.head_commit\.url \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.actor \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.sender\.avatar_url \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.ref_name \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.sha \}\}/);
    });
  });

  describe('notify-pr job', () => {
    const jobBlock = extractJobBlock(workflowText, 'notify-pr');

    test('only runs for pull_request events', () => {
      assert.match(jobBlock, /if: github\.event_name == 'pull_request'/);
    });

    test('runs on ubuntu-latest', () => {
      assert.match(jobBlock, /runs-on: ubuntu-latest/);
    });

    test('reads the webhook URL from secrets via an env var (never inlined directly)', () => {
      assert.match(jobBlock, /env:\s*\n\s*DISCORD_WEBHOOK: \$\{\{ secrets\.DISCORD_WEBHOOK \}\}/);
      const secretMentions = jobBlock.match(/secrets\.DISCORD_WEBHOOK/g) || [];
      assert.equal(secretMentions.length, 1);
    });

    test('posts with curl using -sf (fail on HTTP error) and the env-expanded webhook', () => {
      assert.match(jobBlock, /curl -sf -H "Content-Type: application\/json"/);
      assert.match(jobBlock, /-X POST/);
      assert.match(jobBlock, /-d @-/);
      assert.match(jobBlock, /"\$DISCORD_WEBHOOK" <<EOF/);
    });

    test('sends a well-formed JSON payload', () => {
      const payload = renderHeredocAsJson(extractHeredocPayload(jobBlock));
      assert.equal(payload.embeds.length, 1);

      const embed = payload.embeds[0];
      assert.equal(embed.title, 'PR #PLACEHOLDER_VALUE: PLACEHOLDER_VALUE');
      assert.equal(embed.description, 'Opened by PLACEHOLDER_VALUE');
      assert.equal(embed.url, 'PLACEHOLDER_VALUE');
      assert.equal(embed.color, 15844367);
      assert.equal(typeof embed.color, 'number');
      assert.equal(embed.author, undefined);

      assert.deepEqual(embed.fields, [
        { name: 'Base', value: 'PLACEHOLDER_VALUE', inline: true },
        { name: 'Head', value: 'PLACEHOLDER_VALUE', inline: true },
      ]);
    });

    test('embeds reference the expected GitHub context values', () => {
      assert.match(jobBlock, /PR #\$\{\{ github\.event\.pull_request\.number \}\}: \$\{\{ github\.event\.pull_request\.title \}\}/);
      assert.match(jobBlock, /Opened by \$\{\{ github\.actor \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.pull_request\.html_url \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.pull_request\.base\.ref \}\}/);
      assert.match(jobBlock, /\$\{\{ github\.event\.pull_request\.head\.ref \}\}/);
    });
  });

  test('push and PR notifications use distinct embed colors', () => {
    const pushBlock = extractJobBlock(workflowText, 'notify-push');
    const prBlock = extractJobBlock(workflowText, 'notify-pr');
    const pushColor = renderHeredocAsJson(extractHeredocPayload(pushBlock)).embeds[0].color;
    const prColor = renderHeredocAsJson(extractHeredocPayload(prBlock)).embeds[0].color;
    assert.notEqual(pushColor, prColor);
  });

  test('both jobs open and close their heredoc payload exactly once', () => {
    const openings = workflowText.match(/<<EOF/g) || [];
    const closings = workflowText.match(/^\s*EOF\s*$/gm) || [];
    assert.equal(openings.length, 2);
    assert.equal(closings.length, 2);
  });
});