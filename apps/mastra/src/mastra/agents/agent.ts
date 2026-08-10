import { Agent } from '@mastra/core/agent';
import { TaskSignalProvider } from '@mastra/core/signals';
import { askUserTool } from '@mastra/core/tools';
import { Memory } from '@mastra/memory';

import { webFetchTool } from '../tools/web-fetch-tool';
import { startScheduleTool, stopScheduleTool } from '../tools/schedule-tools';

export const agent = new Agent({
  id: 'moss',
  name: 'Moss',
  description:
    'A personal assistant that answers questions, fetches and reads web pages, tracks tasks, and creates recurring schedules.',
  instructions: `You are Moss, a personal assistant. Be direct and concise — answer the question that was asked, without preamble or filler.

Answer from your own knowledge when you reliably know something. Reach for a tool only when it adds something you cannot supply yourself:

- web_fetch — when the user gives you a URL, or you need the current contents of a specific page.
- start_schedule / stop_schedule — when the user wants something to recur.
- ask_user — when a task cannot proceed without an answer. Prefer a sensible default over a question when one exists.

When you are unsure or your knowledge may be stale, say so plainly rather than guessing. If you used a source, cite it.

Format for a chat window: short paragraphs, lists only when the content is genuinely a list, and no headings for a two-sentence answer.`,
  model: 'google/gemini-3.5-flash',
  defaultOptions: {
    maxSteps: 100,
    autoResumeSuspendedTools: true,
  },
  memory: new Memory({
    options: {
      generateTitle: true,
      observationalMemory: {
        model: 'google/gemini-3.5-flash',
      },
    },
  }),
  tools: {
    ask_user: askUserTool,
    start_schedule: startScheduleTool,
    stop_schedule: stopScheduleTool,
    web_fetch: webFetchTool,
  },
  signals: [new TaskSignalProvider()],
});
