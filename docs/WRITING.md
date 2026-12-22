# Writing with VoltaScribe

[Download the Windows beta](https://voltascribe.com) · [AI setup](#connect-an-ai-partner) · [Story continuity](#keep-track-of-your-story) · [Backups](#save-and-back-up)

Open **New Story** and write a few lines. You can add characters, chapters and background as the story takes shape. The Windows installer includes everything you need to write offline.

## Make the page comfortable

Switch between **Midnight** and **Paper**. Under **Settings → Appearance**, adjust the typeface, size, line spacing and margins, or try typewriter scrolling. **Focus** gives the manuscript more room. **Formatting** is still available in Focus.

| To do this | Shortcut |
| --- | --- |
| Open Stories | Ctrl+O |
| Save now | Ctrl+S |
| Find and replace | Ctrl+F |
| Toggle Focus | Ctrl+Shift+F |
| Ask your partner to continue | Ctrl+Enter |
| Revise selected text | Ctrl+Shift+E |
| Link a selection to a reference | Ctrl+Shift+X |
| Export a manuscript | Ctrl+Shift+S |

Use **Manuscript → Organize manuscript** to add a chapter heading, scene break or bookmark. The story title names the whole work. Chapter and scene headings mark places inside it.

## Connect an AI partner

Open **Settings → AI Connection** and choose a **Writing partner**. You can switch connections without moving your stories.

### LM Studio or Ollama

1. Start the local service and load or install a text model.
2. Choose **LM Studio** or **Ollama** in VoltaScribe.
3. Select **Find available models** and pick a text model.

If LM Studio exposes a **Thinking** option, it applies to VoltaScribe requests. For Ollama model and memory guidance, see [Ollama setup](OLLAMA.md).

### ChatGPT

1. Choose **ChatGPT** and **Add an account or workspace**.
2. Select **Continue with ChatGPT** and authorize access in your browser. Choose **Enable ChatGPT plan usage** if you signed in for identity only.
3. Return to the studio, check for **Using ChatGPT plan**, then choose a model.

This connection uses an eligible ChatGPT plan. Plan limits apply. It does not switch to paid API usage if a request fails. **Manage usage** opens the usage settings. Signing out clears local tokens and attempts to revoke the remote session.

### API providers

1. Choose **API connection → Add a connection**.
2. Select OpenAI API, OpenRouter, DeepSeek, Anthropic or a compatible service. Check the base URL and enter the API key for that service. A local server with authentication disabled can use an empty key.
3. Select **Save connection** and choose a model. If the service has no catalog, open **Advanced connection settings** and enter the exact **Model ID**. The first writing request tests access.

API charges depend on the provider. Removing a connection clears the local copy of the key. Revoke it separately with the provider if needed.

## Take turns

Choose **Settings → Collaboration** to decide who writes which characters.

- In **Roleplay**, the default, you can put “the station keeper” under **I write** and “the surveyor” under **AI writes**. Names and descriptions both work. Leave these fields blank to let the model infer roles from the scene.
- In **Co-Writing**, the AI can write for the whole cast. Your Roleplay assignments are saved for when you switch back.

Choose when to hand off in the editor. **Automatic** starts a turn when you press Enter on the empty final paragraph. **Manual** keeps Enter for writing. In either mode, **Continue** or **Ctrl+Enter** requests a turn. **Pause auto** suspends future automatic turns. **Stop writing** interrupts a request already in progress.

### Guide the next passage

Use **Settings → AI Writing** to adjust response length, initiative, pacing and creative freedom. **Next contribution** is for a single turn. An interrupted reply keeps that instruction for another attempt. Use **Story Notes → Keep in mind** for ongoing background.

For recurring guidance, choose **Writing Directions** from a paragraph’s margin menu, the selection toolbar or **Formatting**. Enable the direction in **Story Reference** and choose whether it applies to the whole story or the linked passage. A passage direction depends on its source quote still being present.

Writing preferences, character assignments and content boundaries guide the model. Review the result, especially when a character should keep a secret.

## Revise a passage

- **Selected text.** Highlight the passage and choose **Revise Selection**. Review the alternative, then accept or discard it. If you edit the same text in the meantime, the old suggestion cannot overwrite it.
- **Whole paragraph.** Open the margin menu to redo, expand, correct grammar, polish wording or give a custom instruction. A completed revision replaces that paragraph. You can restore the previous version, including its formatting. The new AI revision uses plain text.
- **Authorship.** Gold marks paragraphs you started and blue marks paragraphs the AI started. A merged paragraph can show both colors. All text stays editable.

Undo and redo apply to the current session. Saved paragraph alternatives and story snapshots remain available after you reopen the story.

## Keep track of your story

**Story Reference** holds character sheets, locations, lore and plot threads. **X-Ray** highlights names and aliases. Select a highlight to check a match, link the occurrence, ignore it or find other mentions. To link unfamiliar wording, select it and choose **Link Reference**.

**Pin Note** attaches a private note to selected text. Edit the suggested title if you like. **Story Notes** shows the five most recent notes. Open **Pinned Notes** for the full list. If the source changes, the original quote stays available. Pinned notes, bookmarks and private annotations stay out of AI writing requests.

### Discovery and memory

1. Open **Settings → Story Discovery**. Choose an analysis model or select **Use Selected Writing Model**. Changing your writing model later leaves this choice in place.
2. Choose **Scan New / Changed Text** or enable automatic detection for this open story. Automatic detection waits for a pause in writing. Reopening or switching stories turns it off.
3. Inspect suggestions in **Story Reference**, **X-Ray** or **Story Memory**. **Discovery Activity** shows progress. Use **Retry Skipped Excerpts** for failed excerpts. Reviewing saved suggestions is optional.

Open **Story Reference → Story Memory** to inspect events and evidence. On a character sheet, **Knowledge & Secrets** lets you distinguish what a character knows, believes or suspects from what the AI may use. An **Author only** flag excludes the memory record. It cannot hide the same information in your prose or directions, or recall a previous request.

### What the model sees

Even with Discovery off, writing requests can draw on earlier passages, recent prose, relevant reference sheets, permitted memories and enabled directions. Remote writing sends that context to the selected provider. Remote Discovery sends manuscript excerpts to its separately selected analysis provider. Both can use plan allowances or incur charges.

Open a request in **AI Activity → Context Used** to see what fit and what was omitted. Adjust the model budget under **Settings → Story Discovery → Writing Context**. The complete story stays on your computer even when only part fits in a request.

## Save and back up

Look for **Saved on this device** after editing. If saving fails, keep the window open and retry. If you need to close, **Export Backup and Quit** can save the current draft without the usual database history.

- **Recover a draft.** Open **Stories**, select the story and inspect its history. Restoring a snapshot creates a new version.
- **Keep a separate copy.** In **Stories**, open the story’s **⋯** menu and choose **Export Story Backup**. The `.vs.json` file includes the manuscript, notes, references, settings, alternatives and retained history. Importing creates a separate copy. Older `.srp.json` backups are supported.
- **Share your writing.** Choose **File → Export Manuscript** for PDF, Word, Markdown or plain text. See [export and formatting options](MANUSCRIPT_EXPORT.md).

For problems, choose **Help → Submit Bug Report**. Review the optional diagnostics and leave private writing and credentials out of the report.

[Back to VoltaScribe](../README.md)
