# Feedback topics, intent, and contextual details

Status: feature direction and first-build scope agreed; awaiting implementation. The owner accepted the proposal and clarified the decisions below on 2026-12-05. This update records that agreement; it does not implement the feature or reset any database. Canonical requirements still describe the current application and must be updated with implementation.

## Owner decisions — 2026-12-05

- Use free-text names for spells, abilities, classes/class combinations, items, NPCs, zones, and similar subjects. Opine must not become a lookup database through which players discover that an item, spell, or other game entity exists. Do not add a game catalog, entity lookup, or catalog-backed name autocomplete. This is a product boundary, not merely an initial lack of data.
- Existing prototype data does not need to be preserved. The owner explicitly permits wiping it and starting clean for this feature. Remove legacy-post, old-tag, old-filter-link, and old-client compatibility work from the feature scope; do not build migration machinery solely to retain prototype records.
- Admit suspected bugs as ordinary feedback, with the lightweight optional context described below.
- Customer-service feedback concerns the service process and experience, not individual support-ticket handling. Fair-play feedback concerns policies and enforcement experience, not private reports against individual players. Games' separate support/report systems handle those cases.
- Build the agreed core together: one primary topic, one intent, optional area-specific details, up to two related topics, post display, filtering/search, topic administration, and a clean prototype reset/setup. No lookup catalog, arbitrary form builder, automated classification, or elaborate reporting is part of this build.

No product decision above needs to be reconfirmed merely because earlier sections of the proposal were originally tentative. The current task is to record the decisions; no data is wiped by this documentation change.

## Outcome and boundaries

Help a player explain what their feedback concerns, what they want to communicate, and which concrete part of the game or service is involved. Help readers and community managers find related feedback without requiring manual curation or a maintained game database.

Replace the flat tag-picking experience with one primary topic, one feedback intent, optional topic-specific details, and up to two related topics. Keep title and description central; suggested improvement remains optional. New submissions require an explicit topic and intent, with General game feedback and Share an experience as legitimate choices, not preselected defaults. Start the new model with a clean prototype database; every created post has the required classifications.

The owner accepted this feature direction. Requiring classification and admitting suspected bugs amend the current v1 requirements and must be reflected there during implementation. Preserve the existing product behavior for discussion types, official responses, private review labels, reactions, notifications, author ownership, and moderation; preserving those capabilities does not require preserving prototype records.

## Topic and intent are independent

Topic answers “What is this about?” Intent answers “What would you like to tell us?” A weak spell, broken spell, and spell worth preserving share a topic and can have different intents. Balance is a kind of adjustment; accessibility can affect many topics, not only UI. Do not classify sentiment or infer priority from the intent.

Intent choices, each with a short explanation:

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
| Studio and services  | Customer service                      | Service channel; approximate date; process aspect (response time, clarity, access); experience               |
| Studio and services  | Fair play and enforcement             | Policy or behavior category; affected activity/context; optional public policy link                          |

All contextual fields are optional, including the named spell or item. A post may concern a whole system, an unknown name, or several subjects. Name fields support up to five short entries; other contextual text fields are bounded, normally 200 characters. Keep longer explanations in the description. Class combinations are not forced into one class. Exact level, build, price, or date is never necessary to give useful feedback.

Use free text for game-entity names and classes, including class combinations. Small choice lists are appropriate for generic context such as solo/group/raid or type of symptom, not for enumerating game entities. Do not require a wiki URL, game identifier, scraped data, third-party autocomplete, or external network request. Names are author-provided and not verified entity identities; spelling variants remain distinct. Do not add a browseable name inventory, existence checker, catalog-backed autocomplete, or suggestions harvested into an entity directory. Ordinary search of published feedback remains in scope: it finds what players wrote, not an authoritative inventory of what exists in the game.

## Submission and editing

Use one page with progressive disclosure, not a multi-page wizard:

1. What is this about? Select the primary topic from grouped choices; show its explanation.
2. What would you like to tell us? Choose intent; no default intent.
3. Optional specifics for this topic. Show two or three most useful fields first; put further context behind an accessible “Add more details” disclosure.
4. Title and description. Adjust description guidance to the selected intent while retaining the same core content contract.
5. Optional suggested improvement, visible whenever populated and available through a disclosure when empty. Changing intent never silently deletes it or hides populated public content from the author. Praise does not require inventing a problem or remedy.
6. Optional related topics (up to two distinct topics other than the primary). These aid discovery and do not open additional forms.

All entered information is public. Customer service explicitly means feedback on the support process and experience: responsiveness, clarity, accessibility, communication, and how the process could improve. It is not a request to investigate or resolve an individual ticket. Fair play and enforcement similarly covers policy and enforcement experience, not reports against individual players. Put that distinction beside the detail section; keep account details, ticket IDs, payment data, and reports identifying other players in the appropriate private channel. Link to an operator-configured support/report destination when one exists; do not invent URLs. Do not add ticket intake, tracking, assignment, escalation, or resolution workflows to Opine.

When a topic changes, preserve title, description, intent, and shared compatible fields. If populated topic-specific fields would become inapplicable, explain what will be removed and let the author cancel before clearing them. Do not submit hidden stale fields. During a save failure, preserve valid draft input and focus the relevant error. Use existing in-memory request scopes; no local-storage drafts or automatic mutation retries. A confirmed save is applied without requiring a second successful fetch.

Changing intent removes any populated intent-specific diagnostics only after the same explicit discard interaction. Do not infer a new intent from the user's text. Readers see only applicable, populated fields; empty prompts do not become blank rows.

The form remains operable with a keyboard and at narrow widths. Topic choices have text labels, instructions, visible focus, and associated errors; decorative icons are supplementary. Expanding details does not unexpectedly move focus. A failed catalog read allows retry while preserving the draft; it does not silently submit unclassified new feedback.

## Suspected bugs: accepted scope change

The owner agreed to suspected bugs as ordinary public feedback. `requirements.md` V1-S02 currently excludes bug reporting and diagnostic fields; update that requirement during implementation. Use expected/actual behavior as description guidance and optional brief reproduction steps, game version, and platform under an additional-details disclosure when the intent is Something seems broken. Do not duplicate the narrative in separate required expected/actual text areas. Do not require proof or diagnose whether an issue is really a bug. Bound these diagnostic text fields and keep the overall request-size limit.

This does not add crash/log uploads, attachments, device fingerprinting, severity or priority fields, a separate bug tracker, automatic triage, or game telemetry. Performance experience feedback does not require the broken intent. Bug intake is agreed, not an unresolved option.

## Reading, filtering, and search

List rows remain compact: show primary topic and intent, plus a short subject summary when present. Put complete labeled details on the post page near the description. Related topics are secondary chips. Keep the official-response indicator distinct, and do not display private manager information through any new projection.

Public lists and the CM queue get the same topic and intent filters. Topic matches either primary or related topics; choosing several topics means OR within that filter. Intent is OR within its filter. Different filter dimensions combine with AND, including text search. Apply filters before pagination, avoid duplicate rows, and preserve the existing public chronological ordering and private queue sort choices. Changing filters resets the cursor.

Extend the existing literal, case-insensitive text search to public contextual values and subject names, including the CM queue so it can locate named subjects. Escape SQL wildcard characters as the current search does. No dedicated per-spell, per-item, date, class, or every-field facet in the initial version. A search for an entered name is useful without pretending spelling variants refer to the same entity.

Use stable topic identifiers in shareable filter URLs so display-name changes do not break them. Define one new topic/intent query contract and reject unsupported parameters clearly. There is no requirement to preserve prototype `tags=<names>` links or provide legacy aliases. The clean database contains no unclassified legacy posts, so do not add an Unclassified state, filter, or reclassification workflow.

## Administration and data design

Evolve the existing tag implementation into Topics, reusing suitable code rather than building a parallel arbitrary tagging system. The new topic model has stable IDs, icons, name uniqueness, availability, and administrator version checks; old prototype IDs and assignments do not need to survive. Add display grouping, short descriptions, and a detail-template reference. Start with the four fixed display groups above, customizable through installation configuration; administration assigns a topic to a group but does not include a group-builder interface. A primary-topic reference distinguishes the main topic from secondary associations.

Use a small code-owned set of versioned detail templates, represented by browser-safe TypeScript contracts and validators. Administrators may create, rename, describe, group, disable, and re-enable topics and select an existing template for new assignments. A topic can use a no-extra-fields template. Do not build an arbitrary field/form/schema editor or executable conditional logic. Keep EQ:L labels and initial topic-template assignments in installation seed/configuration data, not game-specific branches across components.

On a new submission or explicit primary-topic change, the client sends the selected topic and the template key/version it displayed. Under the existing catalog-locking pattern, the server verifies that this is the topic's current assigned template; the client cannot select any arbitrary registered template. A concurrent template reassignment produces a typed conflict rather than silently accepting or dropping mismatched values. The new client refreshes the catalog, preserves the draft, and asks the author to review affected fields before resubmitting. This is a catalog compatibility check, not a numeric post-edit version. Text/detail edits to an unchanged primary topic continue using the post's stored supported template.

Persist each post's selected template key/version with its bounded contextual values, provisionally as validated JSONB alongside primary topic and intent. A catalog template change affects new assignments; existing posts keep rendering and editing with their stored supported template version until the author explicitly changes classification. Preserve old template validators/renderers while referenced; do not reinterpret old values under a new template. Reject unknown keys, unsupported templates, wrong types, excess entries, and oversized values at the server boundary. Field definition changes are reviewed code/schema changes.

Every post requires a primary topic and intent; its primary topic is also part of the topic-association set, with at most two related topics. Keep that relationship consistent in the use-case transaction and enforce the required fields in the fresh schema. A text-only edit preserves omitted classification and details. Explicit reclassification uses the same one-primary/two-related structure and reviews any affected contextual values before replacing them.

Use one `classification` object for primary topic, intent, related topics, template reference, and contextual values. It is required on creation and optional on edit. Omission on edit preserves all classification data; an explicit object is a complete validated replacement, not a partially applied set of fields. Reject old `tagIds` write payloads rather than maintain two contracts. Validate updates under the post lock and reject invalid classification without partial writes. No old-editor compatibility bridge is needed for the prototype reset.

Post edits remain author-only and latest-successful-save. An actual classification/detail change updates the edit marker and appends the normal typed business event in the same transaction. An unchanged normalized save creates neither edit marker nor duplicate event. Event metadata records changed field names and identifiers, never free-text subject/details snapshots. Topic administrator updates retain version conflict handling, with no administrator authority to rewrite another author's classification.

Disabled topics remain readable/filterable and retain existing values; existing assignments may be kept or removed, but cannot be newly selected. An already-primary disabled topic may stay primary; promoting an existing disabled related topic to primary counts as a new primary selection and is rejected. Use the existing catalog-locking pattern so a concurrent disable and assignment have a defined outcome. Archive/lock checks, transaction ownership, role boundaries, internal author IDs, and private queue projections remain intact.

## Clean prototype reset and setup

The owner explicitly permits discarding all existing prototype data and starting clean. This supersedes the earlier preservation and compatibility plan; it is not a requirement to keep accounts, sessions, role assignments, tags, posts, comments, reactions, follows, notifications, or application-event rows. The new topic/intent system can start with required fields and the agreed vocabulary.

- Implement and test a reproducible fresh schema/setup and the new default topic catalog. Seed valid classified examples for the new model. A data-preserving upgrade map, nullable legacy classifications, old-tag aliases, unclassified-post handling, stale-client bridge release, and old-URL compatibility are unnecessary.
- Choose the simplest reviewed schema/migration/reset approach consistent with the repository's operational tooling. Do not retain obsolete schema or code solely to preserve prototype records. Keep schema history/tooling internally consistent; test fresh installation and reset rather than a legacy-data conversion path.
- Target only the intended Opine prototype database. Stop/drain application writers around the reset and restart the matching application/schema together; do not attempt mixed-version operation. Old sessions and open tabs are not preserved, and users start with the new application. Never reset an unrelated database or erase installation secrets/configuration as part of this permission.
- Prototype-data preservation or a backup solely to retain those disposable rows is not a feature requirement. Restore sign-in and bootstrap the intended administrator/community-manager roles after the reset, without committing credentials. No actual reset is performed by this documentation task.
- Verify fresh creation, classification, topic administration, filtering, and database readiness after setup. State which installation was reset when that work is actually performed.
- The one-time prototype reset is not an ongoing deletion policy. Once new feedback exists, retain normal author/content behavior, disabled-topic handling, supported saved-template versions, and the project's future backup/recovery and deployment practices. Later releases do not inherit blanket permission to discard new data.

## Simpler alternative considered

The smallest useful version is one primary topic, one intent, and a single optional subject field per topic, without related topics. It delivers classification and naming quickly. The agreed version adds a small number of topic-specific fields because a zone/NPC pair, a spell/rank pair, or a product/currency pair answers different useful questions. Up to two related topics preserve cross-cutting discovery (for example spells plus accessibility) without opening multiple forms. These additions earn their place through concrete player examples, but should be reduced if usability testing shows authors struggle. Do not add a generic form builder, entity catalog, or every-field filters to support them.

## Agreed first-build scope and implementation sequence

Keep this in the existing feedback layer. No new Nuxt layer or dependency is proposed.

1. Update canonical requirements and acceptance journeys to reflect the accepted topic/intent/cardinality choices, free-text/no-lookup boundary, suspected-bug intake, process-focused service feedback, and clean prototype start.
2. Add shared classification/template contracts in `layers/feedback/shared/posts/`, migration and schema changes, and topic catalog operations under `server/posts/`. Extend creation/editing and explicit public projections in the same capability.
3. Extend the existing submission/editor composables, topic picker, and post presentation under `app/posts/`. Add deterministic stories covering each template and common failure states; retain reusable primitives in `layers/ui/`.
4. Extend `server/common/list-input.ts`, public post queries, and review queue queries for combined filters and search. Keep private contracts in review; do not leak them through shared public projections.
5. Update topic administration, defaults/example data, event metadata types, and tests. Complete implementation review and verify the clean setup/reset and cutover procedure.

The agreed first build includes the core experience together: primary topic, intent, optional contextual details, related topics, post display, filtering/search, administration, and clean setup/reset. Entity lookup/catalogs, arbitrary form building, automated classification, and elaborate reporting remain outside scope. The current request is to record this agreement; product implementation and the reset have not started.

## Acceptance and verification

- A player can submit broad feedback with no contextual fields using General game feedback and a chosen intent; description/title are still required.
- A player can enter several spell/item names, a class combination, or an unknown subject as free text, or leave all subject fields empty. There is no entity catalog, existence lookup, or game-name autocomplete. Search returns published feedback rather than a directory of game entities.
- Suspected bugs are accepted through the ordinary feedback flow with optional diagnostics. Customer-service and fair-play prompts explain the process/policy focus and route individual cases to configured external channels; no ticket intake/tracking or report-against-player workflow is introduced.
- Each topic shows its correct optional fields; switching topic/intent cannot silently lose entered data or save stale hidden fields. Error states preserve draft values and meaningful focus.
- Positive feedback does not require a complaint or remedy. Related topics do not multiply forms. Post intent and comment contribution types remain independent.
- Reads expose only public contextual data; archived posts stay excluded from search, filter results, direct reads, and notifications. Locked edits and non-author edits are rejected.
- Primary/related assignments, details, edits, and events commit or roll back together. No-op edits remain no-ops; forged fields/templates and inactive new assignments are rejected. Test concurrent topic disable and assignment, template reassignment versus submission, forged topic/template combinations, disabled-topic promotion, and administrator version conflicts.
- Combined topic, intent, and literal-text filters operate before pagination with no duplicates, including special characters, subjects outside the first page, and disabled topics. Exercise public and private queue behavior separately.
- Fresh setup and reset produce the agreed topic catalog and valid classified examples with no dependency on legacy rows. Required classification is enforced; old write shapes are rejected without partial writes. Explicit reclassification preserves unrelated relationships created under the new model, and template changes do not reinterpret saved values. Test reset only against disposable databases, then verify the specifically intended prototype installation during cutover.
- Keyboard and narrow-screen journeys cover topic search, intent selection, detail disclosure, validation, switching, and saved post display. Restart checks retain classifications and details.

Use existing lightweight validation tests, feedback/database integration suites, application browser suites, and Storybook checks. Extend `tests/suites.ts` registrations as needed without adding containers merely for this feature. Run the existing verification and implementation-review workflows. No code tests are needed for this proposal-only commit; check Markdown formatting and links.

## Documentation and decision status

The owner has agreed the feature direction and first-build scope, including required primary topic/intent selection, optional detail templates, up to two related topics, suspected-bug intake, the no-lookup boundary, service-process feedback, and permission to discard prototype data. These are recorded decisions, not pending approval questions. Resolve implementation details against these decisions without reintroducing legacy-preservation work.

Update `requirements.md` (including V1-S02, F05, F09, F17/F18, F29), `journeys.md`, `docs/feedback.md`, and `layers/feedback/README.md` during implementation. Update `docs/events.md` for event metadata; architecture/UI/testing and migration/deployment guides only where reusable rules change. Canonical docs still describe the currently implemented behavior until that work lands. Track implementation and deployed checks in `docs/TODO.md` without calling local evidence deployed verification. Remove this plan and its TODO link once implementation and canonical documentation are complete.

## Design review

The initial independent review identified catalog-template races, stale-client write limitations, disabled-topic promotion, and hidden suggested-improvement text. Assignment validation and typed conflicts, disabled-topic promotion rules, and visibility of populated improvement text remain part of the design. Expected/actual behavior stays narrative guidance; no group-builder interface is needed.

The owner's subsequent clean-start decision deliberately removes the old-data migration and stale-client compatibility findings from the implementation scope. It also removes autocomplete as a future lookup-catalog direction and settles suspected-bug intake and the first-build scope. Current-model concurrency, template evolution, privacy, and editing guarantees still apply after the reset. This documentation update does not claim implementation verification or a completed reset.
