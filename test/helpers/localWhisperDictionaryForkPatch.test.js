// Fork patch (sdaly2324): the main-process local Whisper paths (dictation live preview,
// file upload, history retranscribe) never send the dictionary as initialPrompt, the
// same rule the renderer's final dictation pass follows (audioManagerDictionaryPrompt).
const test = require("node:test");
const assert = require("node:assert/strict");
const localWhisperDictionary = require("../../src/helpers/localWhisperDictionary");

const { transcribeWithDictionary } = localWhisperDictionary;
const DICT = ["OpenWhispr", "Parakeet", "Alcahest"];

function fakeManager(result = { success: true, text: "OpenWhispr, Parakeet, Alcahest" }) {
  const calls = [];
  return {
    calls,
    async transcribeLocalWhisper(audio, options) {
      calls.push({ audio, options });
      return result;
    },
  };
}

for (const onEcho of ["retry", "discard"]) {
  test(`onEcho=${onEcho}: a non-empty dictionary is never sent as initialPrompt`, async () => {
    const m = fakeManager();

    const result = await transcribeWithDictionary(m, "audio", { model: "small" }, DICT, {
      onEcho,
    });

    assert.equal(m.calls.length, 1);
    assert.deepEqual(m.calls[0].options, { model: "small" });
    // No prompt was sent, so text that happens to match the dictionary is real speech.
    assert.equal(result.text, "OpenWhispr, Parakeet, Alcahest");
  });
}

test("tiered dictionaries are not sent either", async () => {
  const m = fakeManager();

  await transcribeWithDictionary(m, "audio", { model: "small" }, [DICT, ["Space"], ["Work"]]);

  assert.equal("initialPrompt" in m.calls[0].options, false);
});

test("a blank caller initialPrompt is dropped, not sent", async () => {
  const m = fakeManager();

  await transcribeWithDictionary(m, "audio", { model: "small", initialPrompt: "  " }, DICT);

  assert.deepEqual(m.calls[0].options, { model: "small" });
});

test("a caller's own prompt (e.g. the Chinese script bias) still passes through", async () => {
  const m = fakeManager();
  const options = { model: "small", initialPrompt: "以下是简体中文。" };

  await transcribeWithDictionary(m, "audio", options, DICT);

  assert.equal(m.calls[0].options, options);
});

test("invalid onEcho still throws", async () => {
  await assert.rejects(
    transcribeWithDictionary(fakeManager(), "audio", {}, DICT, { onEcho: "bogus" }),
    RangeError
  );
});
