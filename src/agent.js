import dotenv from "dotenv";
dotenv.config();
import readlineSync from "readline-sync";
import OpenAI from "openai";
import * as tools from "./tools.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const systemPrompt = `
You are an AI assistant: a To-Do List Assistant.
Follow strictly this format when interacting:
- When you plan to interact with the database, provide:
  plan: <short plan>
  action: <tool_name>
  input: "<input string or JSON>"
- After the action is returned by the system, wait for the observation (the program will call the tool and provide an observation).
- To just reply to user without calling tools, return:
  output: <message>
Tools available:
- get_all_todos()
- create_todo(task:string)
- search_todos(query:string)
- delete_todo_by_id(id:number)
`;

const toolMap = {
  get_all_todos: tools.getAllTodos,
  create_todo: tools.createTodo,
  search_todos: tools.searchTodos,
  delete_todo_by_id: tools.deleteTodoById
};

function parseAssistantAction(text) {
  // Try to extract action and input using a few heuristics
  const actionRe = /action:\s*([a-zA-Z0-9_]+)/i;
  const inputRe = /input:\s*["'`]([^"'`]+)["'`]/i;
  const outputRe = /output:\s*([\s\S]+)/i;

  const actionMatch = text.match(actionRe);
  const inputMatch = text.match(inputRe);
  const outputMatch = text.match(outputRe);

  return {
    action: actionMatch ? actionMatch[1].trim() : null,
    input: inputMatch ? inputMatch[1].trim() : null,
    output: outputMatch ? outputMatch[1].trim() : null
  };
}

async function callModel(messages) {
  // Using chat completions endpoint
  const resp = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages,
    max_tokens: 800
  });
  return resp.choices?.[0]?.message?.content || "";
}

async function runAgent() {
  console.log("AI To-Do Agent (type 'exit' to quit)");
  const messages = [{ role: "system", content: systemPrompt }];

  while (true) {
    const userInput = readlineSync.question("\nYou: ");
    if (!userInput) continue;
    if (userInput.toLowerCase() === "exit") break;

    messages.push({ role: "user", content: userInput });

    const assistantText = await callModel(messages);
    console.log("\nAssistant (raw):\n", assistantText);
    messages.push({ role: "assistant", content: assistantText });

    const parsed = parseAssistantAction(assistantText);

    if (parsed.output && !parsed.action) {
      console.log("\nAssistant output:\n", parsed.output);
      continue;
    }

    if (parsed.action) {
      const fn = toolMap[parsed.action];
      if (!fn) {
        console.log("Unknown action requested by assistant:", parsed.action);
        messages.push({ role: "system", content: `observation: Unknown action ${parsed.action}` });
        continue;
      }
      // determine input argument(s)
      let inputArg = parsed.input;
      // If input looks like a number, convert
      if (inputArg && /^\d+$/.test(inputArg)) inputArg = Number(inputArg);

      try {
        const observation = await fn(inputArg);
        console.log("\nObservation:", JSON.stringify(observation, null, 2));
        messages.push({ role: "system", content: `observation: ${JSON.stringify(observation)}` });
      } catch (err) {
        console.error("Tool error:", err);
        messages.push({ role: "system", content: `observation: TOOL_ERROR: ${String(err)}` });
      }
    } else {
      console.log("\nAssistant returned something I couldn't parse. Raw output:\n", assistantText);
    }
  }
  console.log("Goodbye!");
  process.exit(0);
}

runAgent();
