const EMPTY_THINKING_RE = /<thinking>\s*<\/thinking>/gi;
const LEADING_EMPTY_THINKING_RE = /^(?:\s*<thinking>\s*<\/thinking>)+\s*/i;
const OPEN_TAG = "<thinking>";
const CLOSE_TAG = "</thinking>";
const MAX_HOLD_CHARS = 1024;

function isPrefixOf(str, target) {
  return str.length <= target.length && target.startsWith(str);
}

function findHoldIndex(buffer) {
  const lower = buffer.toLowerCase();
  let idx = lower.indexOf("<");
  while (idx !== -1) {
    const tail = lower.slice(idx);
    if (tail.length > MAX_HOLD_CHARS) {
      idx = lower.indexOf("<", idx + 1);
      continue;
    }
    if (isPrefixOf(tail, OPEN_TAG)) return idx;
    if (tail.startsWith(OPEN_TAG)) {
      const afterOpen = tail.slice(OPEN_TAG.length);
      const trimmedAfterOpen = afterOpen.replace(/^\s+/, "");
      if (trimmedAfterOpen.length === 0) return idx;
      if (isPrefixOf(trimmedAfterOpen, CLOSE_TAG)) return idx;
    }
    idx = lower.indexOf("<", idx + 1);
  }
  return -1;
}

export function stripEmptyThinkingTags(text) {
  if (typeof text !== "string" || !text) return "";
  if (!text.toLowerCase().includes("<thinking>")) return text;
  const withoutLeading = text.replace(LEADING_EMPTY_THINKING_RE, "");
  return withoutLeading.replace(/(?:\s*<thinking>\s*<\/thinking>)+/gi, "");
}

export function pushEmptyThinkingChunk(state, chunk, flush = false) {
  let buf = (state.emptyThinkingBuffer || "") + (chunk || "");
  if (state.stripLeadingAfterEmptyThinking && buf) {
    const trimmed = buf.replace(/^\s+/, "");
    if (trimmed.length === 0) {
      if (flush) {
        state.emptyThinkingBuffer = "";
        state.stripLeadingAfterEmptyThinking = false;
      } else {
        state.emptyThinkingBuffer = buf;
      }
      return "";
    }
    buf = trimmed;
    state.stripLeadingAfterEmptyThinking = false;
  }

  if (!buf) {
    state.emptyThinkingBuffer = "";
    return "";
  }

  if (!state.textBlockStarted) {
    const before = buf;
    buf = buf.replace(LEADING_EMPTY_THINKING_RE, "");
    if (buf !== before) {
      state.stripLeadingAfterEmptyThinking = buf.length === 0;
    }
  }

  if (EMPTY_THINKING_RE.test(buf)) {
    EMPTY_THINKING_RE.lastIndex = 0;
    const prevStarted = Boolean(state.textBlockStarted);
    buf = buf.replace(/(?:\s*<thinking>\s*<\/thinking>)+/gi, "");
    if (!prevStarted && buf.length === 0) {
      state.stripLeadingAfterEmptyThinking = true;
    }
  }
  EMPTY_THINKING_RE.lastIndex = 0;

  if (flush) {
    state.emptyThinkingBuffer = "";
    state.stripLeadingAfterEmptyThinking = false;
    return buf;
  }

  const holdIdx = findHoldIndex(buf);
  if (holdIdx === -1) {
    state.emptyThinkingBuffer = "";
    return buf;
  }

  state.emptyThinkingBuffer = buf.slice(holdIdx);
  return buf.slice(0, holdIdx);
}
