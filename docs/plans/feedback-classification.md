# Feedback topics, intent, and contextual details

Status: proposed design; no product implementation or canonical requirement changes authorized by this document. The user requested a full suggestion after agreeing to distinguish feedback topics from intent and asking for area-specific fields. This is the design-only branch of `opine-feature`.

## Outcome and boundaries

Help a player explain what their feedback concerns, what they want to communicate, and which concrete part of the game or service is involved. Help readers and community managers find related feedback without requiring manual curation or a maintained game database.

Replace the flat tag-picking experience with one primary topic, one feedback intent, optional topic-specific details, and up to two related topics. Keep title and description central; suggested improvement remains optional. New submissions require an explicit topic and intent, with General game feedback and Share an experience as legitimate choices, not preselected defaults. Existing posts remain valid without the new classifications.

These are recommendations for discussion, not yet accepted product contracts. In particular, requiring classification and admitting suspected bugs amend the present v1 scope. Preserve the existing discussion types, official responses, private review labels, reactions, notifications, author ownership, and moderation behavior.

## Topic and intent are independent

Topic answers “What is this about?” Intent answers “What would you like to tell us?” A weak spell, broken spell, and spell worth preserving share a topic and can have different intents. Balance is a kind of adjustment; accessibility can affect many topics, not only UI. Do not classify sentiment or infer priority from the intent.

Recommended intent choices, each with a short explanation:

| Intent                       | Prompt                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------ |
| Adjust something             | What feels off, and what effect does it have? A proposed solution is optional. |
| Suggest something new        | What is missing, and what would it help you do?                                |
| Something seems broken       | What did you expect, and what happened instead?                                |
| Share an experience          | What happened, and how did it affect your experience?                          |
| Ask a question               | What would you like clarified?                                                 |
| Praise or preserve something | What works well, and why should it be kept?                                    |

Choose the main intent when a post covers several; prose can carry nuance. These post-level intents do not replace the four ordinary comment contribution types. Intent changes prompts and optional diagnostics, not access rights, workflow status, voting weight, or notification rules.

## Topic menu and optional contextual fields

Use a grouped, searchable topic selector with short descriptions. Groups organize choices rather than adding another required step. The EQ:L installation starts with the following vocabulary; Opine core does not embed an authoritative game catalog.

| Group                | Topic                                 | Optional detail fields                                                                                       |
| -------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Character and combat | Classes and builds                    | Class or class combination; level range; relevant play context (solo, group, raid, or other)                 |
| Character and combat | Spells and abilities                  | Spell/ability names; rank or version; class or class combination; level range                                |
| Character and combat | Items and equipment                   | Item names; acquisition source; relevant class/build                                                         |
| World and activities | Zones, NPCs, and encounters           | Zone; NPC/enemy/encounter names; level range; aspect (difficulty, population, spawn timing, drops, or other) |
| World and activities | Quests and other content              | Quest/content name; zone; stage or objective                                                                 |
| World and activities | Progression and rewards               | Progression system; level range or stage; activity/reward involved                                           |
| World and activities | Crafting, trading, and economy        | Craft/profession, item or currency; market/activity; aspect (availability, pricing, usefulness, or other)    |
| World and activities | Social and group play                 | Activity (grouping, guilds, raids, friends, or other); relevant level range                                  |
| World and activities | Events                                | Event name; approximate date or recurrence; activity involved                                                |
| Game experience      | Interface and controls                | Screen/window/action; input method; specific obstacle                                                        |
| Game experience      | Accessibility                         | Affected feature; barrier encountered; input or display context, without requesting medical information      |
| Game experience      | Performance and stability             | Symptom (lag, frame rate, disconnect, crash, or other); affected place/activity; approximate frequency       |
| Game experience      | Art, audio, and world presentation    | Aspect (visuals, animation, sound, music, lore, or other); asset/location/content name                       |
| Game experience      | General game feedback                 | No extra fields; description is sufficient                                                                   |
| Studio and services  | Communication and community relations | Channel or announcement; approximate date; optional public reference link                                    |
| Studio and services  | Pricing, shop, and value              | Product/offer; purchase context (expansion, subscription, shop, or other); optional price and currency       |
| Studio and services  | Customer service                      | Service channel; approximate date; issue category; experience/outcome                                        |
| Studio and services  | Fair play and enforcement             | Policy or behavior category; affected activity/context; optional public policy link                          |

All contextual fields are optional, including the named spell or item. A post may concern a whole system, an unknown name, or several subjects. Name fields support up to five short entries; other contextual text fields are bounded, normally 200 characters. Keep longer explanations in the description. Class combinations are not forced into one class. Exact level, build, price, or date is never necessary to give useful feedback.

Use plain text or small established choice lists. Do not require a wiki URL, game identifier, scraped data, third-party autocomplete, or external network request. Names are author-provided and not verified entity identities; spelling variants remain distinct. Future autocomplete can supplement free entry if a reliable source and a separate need are established.

## Submission and editing

Use one page with progressive disclosure, not a multi-page wizard:

1. What is this about? Select the primary topic from grouped choices; show its explanation.
2. What would you like to tell us? Choose intent; no default intent.
3. Optional specifics for this topic. Show two or three most useful fields first; put further context behind an accessible “Add more details” disclosure.
4. Title and description. Adjust description guidance to the selected intent while retaining the same core content contract.
5. Optional suggested improvement, visible whenever populated and available through a disclosure when empty. Changing intent never silently deletes it or hides populated public content from the author. Praise does not require inventing a problem or remedy.
6. Optional related topics (up to two distinct topics other than the primary). These aid discovery and do not open additional forms.

All entered information is public. For Customer service and Fair play, put a concise reminder beside the detail section: discuss the experience or policy here; keep account details, ticket IDs, payment data, and reports identifying other players in the appropriate private channel. Link to an operator-configured support/report destination when one exists; do not invent URLs. These topics do not create private tickets or promise customer-service resolution.

When a topic changes, preserve title, description, intent, and shared compatible fields. If populated topic-specific fields would become inapplicable, explain what will be removed and let the author cancel before clearing them. Do not submit hidden stale fields. During a save failure, preserve valid draft input and focus the relevant error. Use existing in-memory request scopes; no local-storage drafts or automatic mutation retries. A confirmed save is applied without requiring a second successful fetch.

Changing intent removes any populated intent-specific diagnostics only after the same explicit discard interaction. Do not infer a new intent from the user's text. Readers see only applicable, populated fields; empty prompts do not become blank rows.

The form remains operable with a keyboard and at narrow widths. Topic choices have text labels, instructions, visible focus, and associated errors; decorative icons are supplementary. Expanding details does not unexpectedly move focus. A failed catalog read allows retry while preserving the draft; it does not silently submit unclassified new feedback.

## Suspected bugs: explicit proposed scope change

`requirements.md` V1-S02 currently excludes bug reporting and diagnostic fields. Recommend allowing suspected bugs as ordinary public feedback in this revision, with expected/actual behavior as description guidance and optional brief reproduction steps, game version, and platform under an additional-details disclosure when the intent is Something seems broken. Do not duplicate the narrative in separate required expected/actual text areas. Do not require proof or diagnose whether an issue is really a bug. Bound these diagnostic text fields and keep the overall request-size limit.

This does not add crash/log uploads, attachments, device fingerprinting, severity or priority fields, a separate bug tracker, automatic triage, or game telemetry. Performance experience feedback does not require the broken intent. If bug intake is not adopted, omit that intent and its diagnostic fields; retain Performance and stability as experience feedback. Do not silently contradict V1-S02 during implementation.

## Reading, filtering, and search

List rows remain compact: show primary topic and intent, plus a short subject summary when present. Put complete labeled details on the post page near the description. Related topics are secondary chips. Keep the official-response indicator distinct, and do not display private manager information through any new projection.

Public lists and the CM queue get the same topic and intent filters. Topic matches either primary or related topics; choosing several topics means OR within that filter. Intent is OR within its filter. Different filter dimensions combine with AND, including text search. Apply filters before pagination, avoid duplicate rows, and preserve the existing public chronological ordering and private queue sort choices. Changing filters resets the cursor.

Extend the existing literal, case-insensitive text search to public contextual values and subject names, including the CM queue so it can locate named subjects. Escape SQL wildcard characters as the current search does. No dedicated per-spell, per-item, date, class, or every-field facet in the initial version. A search for an entered name is useful without pretending spelling variants refer to the same entity.

Use stable topic identifiers in new shareable filter URLs so display-name changes do not break them. Preserve the existing `tags=<names>` filter path and its existing matching behavior for old links; do not reinterpret it as intent or silently drop unknown tags. Do not promise previously unsupported historical aliases after renames. Reject ambiguous combinations of legacy and new topic-filter parameters with a clear error; ordinary legacy links still work.

Legacy posts without a primary topic or intent remain visible in All and ordinary text search. Show existing tags as before and a quiet Unclassified indication when classification is relevant. They do not match an intent they have never declared. Provide an Unclassified filter for finding these posts, without requiring managers to reclassify them.

## Administration and data design

Extend the current tag catalog into Topics rather than building a parallel arbitrary tagging system. Retain stable IDs, icons, name uniqueness, availability, and administrator version checks. Add display grouping, short descriptions, and a detail-template reference. Start with the four fixed display groups above, customizable through installation configuration; administration assigns a topic to a group but does not include a group-builder interface. Existing post/tag associations remain; a new primary-topic reference distinguishes the main topic from secondary associations.

Use a small code-owned set of versioned detail templates, represented by browser-safe TypeScript contracts and validators. Administrators may create, rename, describe, group, disable, and re-enable topics and select an existing template for new assignments. A topic can use a no-extra-fields template. Do not build an arbitrary field/form/schema editor or executable conditional logic. Keep EQ:L labels and initial topic-template assignments in installation seed/configuration data, not game-specific branches across components.

On a new submission or explicit primary-topic change, the client sends the selected topic and the template key/version it displayed. Under the existing catalog-locking pattern, the server verifies that this is the topic's current assigned template; the client cannot select any arbitrary registered template. A concurrent template reassignment produces a typed conflict rather than silently accepting or dropping mismatched values. The new client refreshes the catalog, preserves the draft, and asks the author to review affected fields before resubmitting. This is a catalog compatibility check, not a numeric post-edit version. Text/detail edits to an unchanged primary topic continue using the post's stored supported template.

Persist each post's selected template key/version with its bounded contextual values, provisionally as validated JSONB alongside primary topic and intent. A catalog template change affects new assignments; existing posts keep rendering and editing with their stored supported template version until the author explicitly changes classification. Preserve old template validators/renderers while referenced; do not reinterpret old values under a new template. Reject unknown keys, unsupported templates, wrong types, excess entries, and oversized values at the server boundary. Field definition changes are reviewed code/schema changes.

On new posts, the primary topic is also part of the topic-association set, with at most two related topics. Keep that relationship consistent in the use-case transaction. Legacy posts may retain their existing larger association set unchanged. A text-only edit preserves omitted classification and details; explicitly reclassifying opts into the new one-primary/two-related structure after the author reviews removed associations. Do not invent intent during a text-only edit.

Use one optional `classification` object in the new edit contract for primary topic, intent, related topics, template reference, and contextual values. Omission preserves all classification data; an explicit object is a complete validated replacement, not a partially applied set of fields. Do not accept both legacy `tagIds` and a new classification object in one request. Old editors currently send `tagIds` even on text-only saves: allow an unchanged association set on classified posts, but reject legacy-shaped association changes on classified posts so an old tab cannot break the primary/related relationship. On still-unclassified legacy posts, preserve the old tag-edit rules. Compare sets under the post lock; a stale mismatch fails without partial writes. The new editor uses the classification object when classifications change and handles the conflict explicitly. Old tabs may show generic error messages, as with stale creates.

Post edits remain author-only and latest-successful-save. An actual classification/detail change updates the edit marker and appends the normal typed business event in the same transaction. An unchanged normalized save creates neither edit marker nor duplicate event. Event metadata records changed field names and identifiers, never free-text subject/details snapshots. Topic administrator updates retain version conflict handling, with no administrator authority to rewrite another author's classification.

Disabled topics remain readable/filterable and retain existing values; existing assignments may be kept or removed, but cannot be newly selected. An already-primary disabled topic may stay primary; promoting an existing disabled related topic to primary counts as a new primary selection and is rejected. Use the existing catalog-locking pattern so a concurrent disable and assignment have a defined outcome. Archive/lock checks, transaction ownership, role boundaries, internal author IDs, and private queue projections remain intact.

## Migration and compatibility

- Add classification fields as nullable; do not backfill a primary topic, intent, or details from existing text or tags.
- Preserve existing tag IDs, names, icons, custom entries, inactive state, joins, posts, edit markers, public IDs, discussions, reactions, follows, and official responses. Do not merge old labels into broader topics or rewrite author choices automatically. Existing labels can remain alongside new defaults in suitable groups; the recommended topic menu is a fresh-install vocabulary, not permission to overwrite an existing installation's catalog.
- Produce an explicit reviewed default-catalog upgrade map before implementation. Match only known, untouched seeded entries for safe metadata additions. Preserve customized definitions and report collisions rather than overwrite them. Existing labels such as Audio and Visuals may remain separate; consolidation is a later explicit catalog action, not an inferred data migration.
- Seed new topics idempotently; keep already-disabled entries disabled. Reset uses the new fresh-install defaults only for the already-destructive explicit reset command. Repeated example seeding does not rewrite existing posts or restore their removed associations.
- Preserve legacy read/filter behavior and text-only edit semantics. New creation requires topic and intent after the final application cutover. Stale clients submitting the old create shape are rejected without creating a partial post; no automatic retry. Already-running old JavaScript currently maps generic HTTP 400 responses to a tag-selection message, so server changes alone cannot guarantee an actionable new-classification error. Test and document that limitation at cutover; tell users to copy unsent text before reloading, and never force a reload that discards their draft. The new client must handle classification/catalog errors explicitly. If a seamless stale-client transition is required, ship and verify a preparatory client compatibility release before enforcing the new create contract.
- Additive nullable database changes can be prepared compatibly, but old application writers do not understand the new post classification invariants. Do not assume safe rolling deployment from an additive schema alone. Use the documented maintenance/drain/backup procedure for the final cutover unless a separate compatibility release is designed and proven against the actual live revision. Rollback must preserve new data and may require the matching database/application backup.

## Simpler alternative considered

The smallest useful version is one primary topic, one intent, and a single optional subject field per topic, without related topics. It delivers classification and naming quickly. The recommended version adds a small number of topic-specific fields because a zone/NPC pair, a spell/rank pair, or a product/currency pair answers different useful questions. Up to two related topics preserve cross-cutting discovery (for example spells plus accessibility) without opening multiple forms. These additions earn their place through concrete player examples, but should be reduced if usability testing shows authors struggle. Do not add a generic form builder, entity catalog, or every-field filters to support them.

## Implementation ownership and sequence, if adopted

Keep this in the existing feedback layer. No new Nuxt layer or dependency is proposed.

1. Ratify topic/intent/cardinality choices and the suspected-bug scope change; update canonical requirements and acceptance journeys as part of implementation.
2. Add shared classification/template contracts in `layers/feedback/shared/posts/`, migration and schema changes, and topic catalog operations under `server/posts/`. Extend creation/editing and explicit public projections in the same capability.
3. Extend the existing submission/editor composables, topic picker, and post presentation under `app/posts/`. Add deterministic stories covering each template and common failure states; retain reusable primitives in `layers/ui/`.
4. Extend `server/common/list-input.ts`, public post queries, and review queue queries for combined filters and search. Keep private contracts in review; do not leak them through shared public projections.
5. Update topic administration, defaults/example data, event metadata types, and tests. Complete implementation review and deployment compatibility assessment.

This sequence is an implementation proposal, not authorization to start product changes now.

## Acceptance and verification

- A player can submit broad feedback with no contextual fields using General game feedback and a chosen intent; description/title are still required.
- A player can name several spells/items, a class combination, or an unknown subject without choosing from an external catalog; they may also leave all subject fields empty.
- Each topic shows its correct optional fields; switching topic/intent cannot silently lose entered data or save stale hidden fields. Error states preserve draft values and meaningful focus.
- Positive feedback does not require a complaint or remedy. Related topics do not multiply forms. Post intent and comment contribution types remain independent.
- Reads expose only public contextual data; archived posts stay excluded from search, filter results, direct reads, and notifications. Locked edits and non-author edits are rejected.
- Primary/related assignments, details, edits, and events commit or roll back together. No-op edits remain no-ops; forged fields/templates and inactive new assignments are rejected. Test concurrent topic disable and assignment, template reassignment versus submission, forged topic/template combinations, disabled-topic promotion, and administrator version conflicts.
- Combined topic, intent, and literal-text filters operate before pagination with no duplicates, including special characters, subjects outside the first page, disabled topics, and unclassified legacy posts. Exercise public and private queue behavior separately.
- Migrations preserve legacy content and custom/disabled tags byte-for-byte where fields are unchanged. Legacy tag URLs and text-only edits work; explicit reclassification preserves unrelated post relationships. Template changes do not reinterpret previously saved detail values. Test old-client creates and both unchanged and changed legacy tag sets on classified and unclassified posts; rejected writes leave text and classification unchanged.
- Keyboard and narrow-screen journeys cover topic search, intent selection, detail disclosure, validation, switching, and saved post display. Restart checks retain classifications and details.

Use existing lightweight validation tests, feedback/database integration suites, application browser suites, and Storybook checks. Extend `tests/suites.ts` registrations as needed without adding containers merely for this feature. Run the existing verification and implementation-review workflows. No code tests are needed for this proposal-only commit; check Markdown formatting and links.

## Documentation and open decisions

Before implementation, confirm the proposed required topic/intent selection, optional detail templates, primary plus two related topics, and public suspected-bug intake. The current user request authorizes a recommendation, not these exact final contracts.

Update `requirements.md` (including V1-S02, F05, F09, F17/F18, F29), `journeys.md`, `docs/feedback.md`, and `layers/feedback/README.md` for the final behavior. Update `docs/events.md` for event metadata; architecture/UI/testing and migration/deployment guides only where their reusable rules change. Track implementation and deployed checks in `docs/TODO.md` without calling local evidence deployed verification. Remove this plan and its TODO link once implementation and canonical documentation are complete.

## Design review

Independent read-only review identified catalog-template races, stale-client write limitations, disabled-topic promotion, and hidden suggested-improvement text. The proposal now defines assignment checks and typed conflicts, legacy edit behavior, preservation of old-client limitations, rejection of disabled-topic promotion, and visibility of populated improvement text. It also keeps expected/actual behavior as narrative guidance, avoids a group-builder interface, and records the simpler alternative. Acceptance criteria include these edge cases.

Design review is complete for proposal discussion; implementation remains blocked on settling the proposed product choices, not on this document being a coding authorization. No implementation has started.
