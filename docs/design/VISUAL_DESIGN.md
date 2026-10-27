# Simple RolePlay Visual Design

Updated: October 27, 2026

A beautiful, modern writing studio with another intelligence sitting beside the writer. Contemporary, sophisticated, comfortable and slightly atmospheric. The manuscript commands 80 to 90 percent of the writer's attention; interface controls support the prose.

This brief records the owner's direction and supplied references for version one. It complements the [project plan](../../PROJECT_PLAN.md). The owner approved the interactive Midnight/Paper mockup as the starting visual baseline on October 27, 2026. Application implementation has not started.

The approved exploration is preserved in [writing-studio-mockup.html](writing-studio-mockup.html). It is a conversation-preview HTML fragment with simulated AI output and transient prose edits, not a working application or durable editor. It includes the corrected blank continuation paragraph. Its visual hierarchy, themes and restrained controls are the implementation baseline; its editing code is disposable.

## Visual character

Use the owner's phrase "quietly luxurious" as a direction for restraint, quality and comfort. Avoid decorative futurism, faux-medieval parchment, quill imagery, chat bubbles, large avatars, flashing effects and dashboard-style visual density. The AI's personality should be expressed through its writing. Its session name and identity may be available without a permanent portrait.

The attention target is a visual hierarchy goal, not a requirement to stretch text across 80 to 90 percent of the screen. Keep a comfortable reading column with generous margins even on a wide monitor.

Do not include a persistent AI suggestion system that constantly offers improvements to existing prose. Cooperative continuation and explicitly requested assistance must not turn into unsolicited editorial nudges.

## Typography and themes

Use an excellent literary serif for manuscript text, with the Baskerville family as the preferred direction. Pair it with a restrained sans-serif for navigation, controls and supporting metadata. Choose readable sizes, comfortable line spacing and enough separation between paragraphs without making the manuscript feel fragmented. Final font choice, distribution rights and rendering quality must be checked before bundling a font.

Include both reference directions in version one:

| Theme | Surfaces and text | Accents |
| --- | --- | --- |
| Midnight | Layered deep charcoal surfaces, warm light manuscript text, softly differentiated panels | Muted warm gold and subdued blue-gray or teal |
| Paper | Warm off-white writing surface, softly contrasting surrounding surface, dark ink text | Restrained brown or brass and muted blue-gray or teal |

These are palette directions from the supplied image, not finalized color values. Use accents sparingly for useful states and small details. Give AI prose the same ordinary manuscript treatment as human prose. Verify text, selection, focus and control contrast in both themes; visual softness must not make controls or text difficult to read.

![Midnight and Paper theme reference](references/midnight-paper-palettes.png)

The supplied palette image establishes tone and color relationships. Its card layout and sample font sizes are not a specification for the editor layout or typography.

## Everyday writing tools

Keep the following first-version tools natural to reach and visually secondary. Use standard editor shortcuts and a restrained formatting menu or contextual toolbar; avoid a permanently expanded ribbon.

| Tool | Expected behavior |
| --- | --- |
| Rich text | Bold, italics, underline, strikethrough and a small set of heading styles. |
| Spellcheck | Inline suggestions with deliberate acceptance; do not unexpectedly autocorrect character names. Provide a way to ignore or accept story-specific names. |
| Find and replace | Search the full manuscript, navigate matches in both directions, replace a match or all matches, and undo replacements. |
| Undo and redo | Human edits remain undoable while AI text arrives. Generated contributions have coherent history rather than an undo step for each streamed token. |
| Word count | Document, scene and selection counts in a quiet status area or on demand. |
| Scene breaks | A tasteful divider such as `* * *`, with an optional name and navigator entry. |
| Typography | Font family, size, line spacing, margins and paragraph spacing, with comfortable defaults. |
| Revision history | Recover earlier prose regardless of its original author; AI output is fully editable. |
| Keyboard shortcuts | Standard formatting, find/replace and undo/redo, plus discoverable access to panels, Focus Mode and generation controls. |
| Typewriter scrolling | Optional positioning of the active human writing line within a comfortable area of the window. Never follow AI insertions in place of the human caret. |

Typewriter scrolling should yield when the writer intentionally scrolls away to read or select earlier text. Its exact anchor position is a design choice. Updating counts or spellcheck should not interrupt selection or typing on long manuscripts. Typography controls change presentation without manufacturing narrative edits or replacing the default literary character of the studio.

## Creative writing assistance

Include lightweight bookmarks, annotations and out-of-character instructions attached to passages in version one. An instruction such as "Make this encounter more tense" or "Elara has not learned his name" stays outside the manuscript. Distinguish instructions intended for the AI from personal annotations, and show which passage each belongs to. Attaching an instruction does not automatically rewrite the selection.

Annotations should follow their passages through surrounding edits. If a passage is removed or replaced beyond recognition, expose the unresolved anchor instead of quietly moving the note elsewhere. Keep notes accessible from a small contextual action and the reference panel without permanent comment clutter in the margin.

The reference panel begins with editable notes and links back to passages. Character, location, event and continuity records can enrich it during the continuity milestone. Defer passage revision comparison and selection-based AI editing until after the initial release; preserve versions and provenance now so those interfaces can be added later. Future selection editing offers an alternative for explicit acceptance and does not silently replace prose.

## Manuscript and panel layout

The center of the application is the editable manuscript, presented as continuous fiction. Titles, chapters and scene labels provide restrained hierarchy. Do not add ornamental frames around every contribution or expose the underlying database structure in normal reading.

Two collapsible panels support the manuscript:

- Left: manuscript navigator with chapters, scenes and bookmarks. Contribution history may be surfaced here if it remains useful and unobtrusive; its exact placement is still open.
- Right: Story Notes with main characters, supporting characters, setting information, pinned continuity facts and model controls. More detailed story configuration is accessible here after writing has begun.

Both panels are hidden by default during active writing and have visible reveal controls and keyboard shortcuts. A panel deliberately opened by the writer stays available until dismissed; do not repeatedly close it on keystrokes. Opening a panel must preserve the active selection and reading position. On narrower windows, adapt panel presentation without squeezing the manuscript into an unusable column.

New Story opens an untitled document with the caret ready for prose. No dedicated setup screen interrupts this path. Optional configuration can be opened afterward, and an optional configured-start path may still be offered without becoming the default.

## AI presence in the manuscript

AI contributions appear in place as ordinary prose. A thin, subdued accent line in the margin marks the paragraph currently being generated. A compact activity indicator may identify that writing is underway. Neither indicator should pulse, flash or compete with the text.

Author and generation details appear on demand near a contribution, through hover or an equivalent keyboard-focus action. On completion, the active-generation treatment settles back into the normal manuscript. Authorship remains available without persistent color coding or an avatar.

## Invisible authorship

Track who wrote a contribution and when without putting permanent labels into the manuscript. Hovering near a paragraph or focusing its details control reveals attribution and timestamps. Distinguish the original contributor from later revisers: an AI paragraph revised by the human may contain mixed authorship and should not misleadingly attribute every current word to one author.

Preserve origin and revision history through paragraph splits, merges and reopening the project. On-demand details can say that a passage began as an AI contribution and was subsequently revised by the human. Exact metadata presentation remains a design choice. Attribution never determines edit permissions, and human edits must not leave AI prose protected or untouchable.

Authorship margin markers, if shown during inspection, disappear in Focus Mode. Keep activity and generation control discoverable without requiring persistent attribution marks. The provenance design can accommodate distinct AI writers later, but multiple AI writers are outside version one.

![Invisible authorship reference](references/invisible-authorship.png)

The reference makes human and AI attribution visible to explain the concept. Its labels and colored lines should be discreet or absent during ordinary writing, with details revealed on demand.

## Inline generation reference

![Inline generation reference](references/manuscript-generation.png)

The supplied manuscript image illustrates the restrained margin line and small writing status. Its example fiction, title and precise text styling are reference content, not required product copy or a seeded story.

## Editing during generation

The manuscript remains editable while the AI writes. The writer can select, revise or delete other prose without losing the caret, selection, undo history or reading position. Never force-scroll to arriving AI text while the writer is working elsewhere.

Use stable contribution boundaries so incoming text does not overwrite an edit or append to the wrong passage. When the writer edits or deletes the active generated contribution, stop that generation first and reject any late-arriving text for the canceled operation. The rest of the document remains available throughout. This behavior belongs to the editor interaction model as well as its visual design.

Show a graceful end to generation. Retain partial prose after stopping and make its status understandable without a blocking dialog or prominent error treatment.

Support stopping mid-sentence, editing the partial prose and continuing from that revised text. Continue creates a fresh request against the edited manuscript; it does not resurrect the old stream. Standard undo targets human editing without forcing the writer to step through incoming AI tokens, and contribution replacement/removal must preserve unrelated human changes.

## Writing controls

The supplied interaction concept proposes Automatic and Manual continuation, a Brief/Balanced/Detailed length preference, and a small Stop/Continue control group. Include these in first-version design while settling the precise automatic trigger and defaults during interaction exploration. Length is a writing preference, not a promise of an exact word count or a provider setting every model supports.

Manual mode continues on an explicit action. Automatic mode participates after appropriate human turn boundaries once writing is underway; it must not generate endlessly from its own output or restart immediately after the writer stops it to edit. Resolve its trigger and rearming behavior explicitly. The screenshot's selected Automatic and Balanced options illustrate a state, not a final decision about defaults.

![Writing controls reference](references/writing-controls.png)

Keep the control group compact and available when needed. The reference is an interaction concept; its explanatory footer and layout are not required product copy.

## Stopping and automatic continuation

Use a discreet control for the active generation, with a pause-style icon if it communicates well. Avoid a giant red Stop button. The accessible label, tooltip and resulting state must state what the control actually does.

Keep two different operations distinct:

| Operation | Meaning |
| --- | --- |
| Stop current contribution | End the current generation and retain its partial prose. It does not imply that the provider can resume the same stream. |
| Pause automatic continuation | Disable future automatic starts. The interface must separately state whether an already running contribution continues. |

Automatic continuation's triggering gesture, initial mode and rearming behavior are still unresolved. Do not assume a typing pause means the writer has finished. Decide the interaction and exact labels during design exploration; do not overload one ambiguous Pause control with both behaviors.

## Focus Mode

Include Focus Mode in version one. Gently fade nonessential interface elements so the prose becomes the dominant experience. Reveal controls when the pointer moves toward the relevant controls, on keyboard focus, or through a shortcut. Reveal behavior must not shift text or steal the caret, and repeatedly moving the pointer over the prose should not cause distracting flashing.

Hide side panels, normal controls and attribution markers for uninterrupted fiction. Panel visibility should be restored deliberately when leaving Focus Mode. The active-generation margin line can also disappear while activity and Stop remain reachable through the reveal controls and keyboard.

Keep an obvious way to exit Focus Mode, preserve keyboard access to hidden controls, and keep generation state and its stop action discoverable. Focus Mode must not conceal a save failure or other problem requiring action. Honor reduced-motion preferences; fading is an enhancement, not a prerequisite for using the mode.

## Interaction qualities

| Quality | Required behavior |
| --- | --- |
| Responsive | Typing, selection and scrolling remain immediate in large manuscripts; background retrieval and summaries do not block editing. |
| Calm | No unnecessary animation, repeated save notifications, flashing statuses or attention-seeking indicators. |
| Fluid | Panels transition smoothly, the editor reflows deliberately, and arriving AI text does not jump the writer's position. |
| Tactile | Subtle hover, pressed and focus states provide feedback; avoid oversized effects or layout shifts. |
| Trustworthy | Autosave is unobtrusive, save failures are actionable, revisions are recoverable, and AI activity is visible when needed. |

Do not smooth streaming by adding artificial delays that impede control or make the application feel slow. Keep selection and focus styling legible in both themes. Provide keyboard equivalents for hover-only details and panel controls.

## Version one design review

Review the empty document, active writing, generation, completion, interruption, failure and recovery states in both themes. Include panels closed and open, Focus Mode, keyboard navigation, reduced motion and narrower windows.

The design is ready for implementation when:

- New Story reaches an immediately writable manuscript without required configuration.
- Prose is the first and strongest visual focus, with an intentional serif and comfortable reading measure.
- Both theme directions feel coherent and retain readable text, controls, selections and focus indicators.
- Panel access, notes and model selection are discoverable without permanently crowding the page.
- AI text enters naturally with restrained presence, while editing elsewhere preserves position and selection.
- Everyday formatting, spelling, search and replace, word counts and typography settings are usable without a crowded toolbar.
- Human undo remains predictable during streaming; stopping, editing and continuing uses the revised text.
- Authorship and timestamps are inspectable, mixed authorship is represented honestly, and no attribution restricts editing.
- Passage notes remain outside prose, preserve their anchors, and expose lost anchors when their source is removed.
- Optional typewriter scrolling follows human writing and yields to deliberate navigation.
- Stopping a generation and pausing any automatic continuation are clearly distinct.
- Focus Mode works with both pointer and keyboard and does not hide actionable failures.
- Long-manuscript testing checks typing, selection, scrolling and streaming together, not just initial load time.

## Remaining design choices

Choose the exact serif and sans-serif pair, color values, text sizes, reading-column dimensions, shortcut bindings, panel widths and transition timings during visual exploration. Select the default theme and decide whether to follow the system preference. Resolve automatic continuation triggers and defaults, contribution-history placement, typewriter scroll position and mixed-authorship details with the owner. Preserve the agreed visual character and behavior while evaluating those details.
