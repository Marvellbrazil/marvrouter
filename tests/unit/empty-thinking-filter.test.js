import { describe, expect, it } from "vitest";
import { openaiToClaudeResponse } from "../../open-sse/translator/response/openai-to-claude.js";
import { openAICompletionToClaudeMessage } from "../../open-sse/translator/concerns/claudeMessage.js";

function createState() {
  return { toolCalls: new Map(), nextBlockIndex: 0 };
}

function collectText(events) {
  return events
    .filter((e) => e.type === "content_block_delta" && e.delta?.type === "text_delta")
    .map((e) => e.delta.text)
    .join("");
}

function runChunks(chunks) {
  const state = createState();
  const events = [];
  for (const chunk of chunks) {
    const res = openaiToClaudeResponse(chunk, state);
    if (res) events.push(...res);
  }
  return events;
}

describe("empty <thinking> stripping", () => {
  it("drops empty <thinking> text-only turns before tool_calls", () => {
    const events = runChunks([
      { id: "chatcmpl-1", model: "deepseek-v4.1-flash-1214-hemat", choices: [{ delta: { content: "<thinking> </thinking>\n\n" } }] },
      { id: "chatcmpl-1", model: "deepseek-v4.1-flash-1214-hemat", choices: [{ delta: { tool_calls: [{ index: 0, id: "toolu_1", function: { name: "Bash", arguments: "{}" } }] }, finish_reason: "tool_calls" }] },
    ]);
    expect(collectText(events)).toBe("");
    expect(events.some((e) => e.content_block?.type === "text")).toBe(false);
    expect(events.some((e) => e.content_block?.type === "tool_use")).toBe(true);
  });

  it("strips repeated empty tags split across SSE chunks", () => {
    const events = runChunks([
      { id: "chatcmpl-2", model: "m", choices: [{ delta: { content: "<think" } }] },
      { id: "chatcmpl-2", model: "m", choices: [{ delta: { content: "ing>   </thi" } }] },
      { id: "chatcmpl-2", model: "m", choices: [{ delta: { content: "nking>\n" } }] },
      { id: "chatcmpl-2", model: "m", choices: [{ delta: { content: "<thinking> </thinking>\n\n" } }] },
      { id: "chatcmpl-2", model: "m", choices: [{ delta: { content: "Done." }, finish_reason: "stop" }] },
    ]);
    expect(collectText(events)).toBe("Done.");
  });

  it("preserves non-empty thinking tags and normal HTML/angle brackets", () => {
    const events = runChunks([
      { id: "chatcmpl-3", model: "m", choices: [{ delta: { content: "<thinking>keep me</thinking> and a < b and <div>ok</div>" }, finish_reason: "stop" }] },
    ]);
    expect(collectText(events)).toBe("<thinking>keep me</thinking> and a < b and <div>ok</div>");
  });

  it("strips repeated empty tags inside a long loop before real text", () => {
    const spam = "<thinking> </thinking>\n".repeat(500);
    const events = runChunks([
      { id: "chatcmpl-4", model: "m", choices: [{ delta: { content: spam + "Final answer" }, finish_reason: "stop" }] },
    ]);
    expect(collectText(events)).toBe("Final answer");
  });

  it("does not touch native reasoning_content thinking blocks", () => {
    const events = runChunks([
      { id: "chatcmpl-5", model: "m", choices: [{ delta: { reasoning_content: "Real thought" } }] },
      { id: "chatcmpl-5", model: "m", choices: [{ delta: { content: "<thinking> </thinking>\n\nOK" }, finish_reason: "stop" }] },
    ]);
    const thinking = events
      .filter((e) => e.type === "content_block_delta" && e.delta?.type === "thinking_delta")
      .map((e) => e.delta.thinking)
      .join("");
    expect(thinking).toBe("Real thought");
    expect(collectText(events)).toBe("OK");
  });

  it("strips empty tags in non-streaming openAICompletionToClaudeMessage", () => {
    const withTool = openAICompletionToClaudeMessage({
      id: "chatcmpl-ns1",
      model: "m",
      choices: [{
        message: {
          content: "<thinking> </thinking>\n\n",
          tool_calls: [{ id: "toolu_1", function: { name: "Read", arguments: "{}" } }],
        },
        finish_reason: "tool_calls",
      }],
    });
    expect(withTool.content).toHaveLength(1);
    expect(withTool.content[0].type).toBe("tool_use");

    const withText = openAICompletionToClaudeMessage({
      id: "chatcmpl-ns2",
      model: "m",
      choices: [{
        message: { content: "<thinking> </thinking>\n<thinking> </thinking>\n\nHalo" },
        finish_reason: "stop",
      }],
    });
    expect(withText.content).toEqual([{ type: "text", text: "Halo" }]);

    const onlyEmpty = openAICompletionToClaudeMessage({
      id: "chatcmpl-ns3",
      model: "m",
      choices: [{
        message: { content: "<thinking> </thinking>\n\n" },
        finish_reason: "stop",
      }],
    });
    expect(onlyEmpty.content).toEqual([{ type: "text", text: "" }]);
  });
});
