# Opine — first-version user journeys

These journeys cover only the reduced first version in [requirements.md](requirements.md). `V1-` identifiers replace the broader draft's journey identifiers.

These describe release acceptance, not a claim that every journey is already implemented. The [implementation checklist](docs/TODO.md) tracks completion; operational readiness and release verification are the next work.

## Discover feedback

- In a new browser, open `/` and arrive at About. Verify About comes first in the main navigation, then follow Explore community feedback. Reopening `/` in the same browser leads to Community feedback. Opening a direct post or filtered feedback link in a new browser preserves its destination.

- V1-J01: As a visitor, I can browse recent feedback and read posts, comments, and official responses without signing in.
- V1-J02: As a visitor, I can search feedback and filter it by topics and intent before deciding whether to post. Filter changes update the URL and chips without reloading the document; prior results remain visible during refresh, and failures offer Retry without discarding them. Rapid changes show only the latest results, and stale pagination cannot append old matches.
- V1-J03: As a visitor, I can open a shared link to a post, comment, or official response and understand its context.

## Contribute to feedback

- V1-J04: As a community member, I can sign in with Discord and submit a title, my feedback, an explicit primary topic and intent, optional contextual details.
- V1-J05: As a community member, I can edit my own post text, classification and details or ordinary comment, with an Edited indicator and latest-save behavior, without retaining previous text.
- V1-J06: As a community member, I can choose, change, or remove one Agree / Disagree reaction on a post, with separate counts and no effect on visibility or ranking.
- V1-J07: As a community member, I can explicitly choose Same experience, Context or example, Different view, or Suggestion, see guidance for that choice, and publish my one editable opinion on another member's feedback, displaying its type. I can join Discussion on any post, including my own, for questions and exchanges.
- V1-J08: As a visitor, I can read interleaved opinions chronologically, select any combination of opinion types using checkboxes, switch to Discussion, and read the independent Official responses section, including results beyond the first page.

## Follow the outcome

- V1-J09: As a visitor, I can distinguish the author's proposal and latest official response, and follow an Official response indicator without receiving internal review data.
- V1-J10: As a community member, I automatically follow my new posts and can follow or unfollow any post.
- V1-J11: As a follower, I can receive an in-platform notification for an official response, open the response directly, and mark the notification as read.

## Manage and respond to feedback

- V1-J12: As a community manager, I can browse All feedback by default, search public contextual text and filter by topics, intent and optional private label, and sort oldest first, by newest activity, or by most comments.
- V1-J13: As a community manager, I can see how many member comments arrived after the latest official response, independently of a post's optional label. A post without an official response has no count baseline.
- V1-J15: As a community manager, I can explicitly publish an official response that appears above the discussion, including a focused question when I need more examples. I can also participate through ordinary comments without an official badge.
- V1-J16: As a community manager, I can set or remove Needs action and Resolved labels individually or in bulk without a required review mode. Comments and publication never change those labels. Earlier official responses remain accessible; a correction uses a new response.

## Moderate and administer

- V1-J17: As a reader, I can read community rules and recognize a locked post; its existing content remains available while new contributions and edits are disabled.
- V1-J18: As a community manager, I can lock and unlock a feedback post to stop or resume edits, comments, reactions and official publications.
- V1-J19: As a community manager, I can archive a feedback post so it and its discussion disappear from application views, direct links, review queues and notifications. The data remains stored, but there is no unarchive UI.
- V1-J20: As an administrator, I can grant and revoke privileged roles without automatically making my own contributions official.
- V1-J21: As an administrator, I can configure the installation's name, rules and community link through the [documented configuration mechanism](docs/community.md), with public rules available without signing in.

- V1-J22: As an installation operator, I can select `eqlegends` as the game package and receive its complete code-defined topics, fields and dashboard mappings. There is no topic administration or template selection.

## Operate an independent installation

- V1-J23: As an operator, I can install and upgrade Opine for one community, back up its data and configuration, and verify restoration using the documentation.
- V1-J24: As an operator, I can follow the documented process for account deletion/anonymization requests while preserving contributions and handling attribution consistently.

## Pilot walkthrough

1. A player follows a link from Discord, searches existing feedback, and signs in with Discord to submit feedback if it is not already represented.
2. Other players explicitly choose types to add context, a different view or a suggestion in one opinion each. The author and other players use Discussion for questions and exchanges. Readers browse all opinion types together; optional Agree / Disagree reactions remain secondary.
3. A CM finds the post in the default All queue, filters to Unlabelled, and sets Needs action. Repeat with selected posts in bulk. Try the three sorts. Labels are optional and require no discussion-loading or acknowledgement step; changing them does not publish or notify.
4. A CM publishes an official response. The author and other followers receive one notification. The proposal and Official responses history remain distinct while readers browse opinions or switch to Discussion. Multiple managers may publish independent responses.
5. After the official response, add a player comment and verify the manager-only comments-since-response count increases while the label stays unchanged. Set Resolved, add another comment, and verify it stays Resolved. Publish another official response: the label still stays unchanged and the count uses the new response baseline. On a post without an official response, verify the count is unavailable rather than zero.
6. As an anonymous reader, member, administrator without the manager role, and revoked manager, inspect API responses: none contain private labels, comments-since-response counts, or manager queue data. Private individual and bulk label endpoints reject those callers. Also verify a manager receives no private data through public endpoints.
7. A CM locks the post. Readers can still view the discussion and manage following, but attempts to edit, comment, react or publish official updates are rejected. The CM unlocks it and those actions become available again.
8. A CM archives the post. Verify it and its related content disappear from public and CM queries, shared links and notifications, including unread counts. No follower alert is generated, no new interaction is accepted, and the underlying records remain stored.

Separately verify the configured public name in the header, community link in the footer, and public `/rules` page reached from the footer and contribution forms. Also verify production Discord sign-in, accessibility, the operator retention process and a documented backup restoration. These release checks complement the product walkthrough.

The walkthrough requires no curator, summary, duplicate merge, or Discord bot integration. Removed workflows are listed under "Explicitly deferred" in the requirements and are not first-release acceptance criteria.

## Classification walkthrough

- Submit broad feedback with General game feedback and a chosen intent, leaving all details empty. Neither choice is preselected.
- Submit a spell adjustment with multiple free-text names and a class combination. Submit item feedback with an optional relevant class/build. Submit suspected breakage with diagnostic information in the description; positive feedback needs no complaint or remedy.
- Change topic or intent with populated details. Review the removal explanation and cancel without losing the draft, then confirm and verify no stale hidden fields are saved.
- Search a named subject and combine topic and intent filters in public and manager lists. Match primary topics and results beyond the first page without duplicates.
- Review service and fair-play guidance and configured private-channel links. All submitted details remain public.
- Verify the configured game supplies every topic and field without fetching an editable catalog. Old template properties, unknown topic IDs and another game ID must be rejected by the API.

## Explore feedback trends

Open **Community feedback** and use Search feedback with topic/type and date controls.
Verify All time initially, 7/30-day presets and inclusive custom UTC ranges. Select topics/types to add chips immediately; change dates or type a search without an
Apply button. Remove chips, clear, reload and use Back/Forward to restore results. Invalid dates retain
drafts with a useful error. Pagination preserves filters and avoids duplicate posts.

Open **Statistics**. All feedback / Monthly is initially selected. Switch to Bug Reports
and Weekly with the keyboard; reload and Back restore those display choices. Topic and
subject counts are read-only, chart bars are not actions, and there is no search panel or
Explore feedback section. Subject tabs still switch the displayed category. Legacy search
or drilldown URL parameters do not silently filter Statistics. Check narrow layouts,
empty data and a failed request followed by Retry.

With `statisticsPublic: true`, anonymous and member accounts can read statistics. With
`false`, navigation and direct page/API access require a community manager or administrator;
public Community feedback search remains available. Private review data and manager actions
retain their authorization. See the [domain rules](docs/feedback.md#feedback-dashboard).

## Moderate individual contributions

- As a CM, open an opinion or Discussion comment's **…** menu (or right-click it), optionally
  enter a private note, and delete or select a timeout without another confirmation step.
- Permanently ban a non-privileged account through confirmation. Compare leaving its previous
  contributions visible with selecting **Also hide all user contributions on Opine**.
- Open **Moderation** to inspect targeted-user and feedback action counts, drill into history,
  and remove a timeout or ban. CM/admin targets have no restriction actions.
- Enable **Show deleted** to read retained archived posts and comments; disable it and verify
  those bodies disappear. Ordinary users and administrator-only users cannot inspect them.
- Sign in as a restricted demo member: reading/following remains available while new posts,
  comments, edits and reactions are denied. After a CM lifts the restriction, participation
  resumes but archived content stays archived. Reseeding does not reapply a lifted restriction.

## Catalog-backed contextual fields

On Share feedback, choose the classes/builds topic or Items, then search for and
select one or more classes. Enter selects a suggestion; each choice becomes a
removable chip. Choose a zone on encounter or quest feedback in the same control,
with one selection that can be replaced. Submit and reopen the editor: selections
and public labelled details retain the same canonical names.

Unfinished or unknown input cannot silently disappear on submission or a topic
change. Select or clear it first. Existing unavailable saved values stay visible;
remove or replace them before saving classification. Cancelling leaves saved data
unchanged. Try keyboard navigation, duplicate selection, removal, disabled/busy
state and a narrow viewport. Item/spell names remain free text.
