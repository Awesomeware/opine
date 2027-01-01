# EQ: Legends field options

The [EQL option catalog](../layers/feedback/shared/games/eqlegends/options.ts) supplies
16 classes, 105 zones and 13 progression systems to generic choice fields. Classes
and zones reviewed 26 December 2026; progression systems agreed 1 January 2027.
These are code-owned options, not a live lookup service or an exhaustive official
manifest. New options are ordinary reviewed code changes. Class combinations allow
up to five selections; Zone allows one. Progression system is optional and allows
up to five selections. Other entity names remain free text.

## Sources and scope

The [official Kunark Epic table](https://www.everquestlegends.com/news/eql-kunark-epics)
lists all 16 classes, including Beastlord and Berserker. Use **Shadow Knight**.
The [official Nektropos announcement](https://www.everquestlegends.com/news/eql-nektropos-castle)
names **Lake Nerius**, **Nektropos Castle** and **The Nektropos Undercroft**.

Classic regions, city districts, the tutorial, and the Fear/Hate/Sky planes are
included. The geographic names come from the community-maintained
[EQL Wiki zone index](https://eqlwiki.com/Faydwer),
[zone experience table](https://eqlwiki.com/Zone_Experience_Modifier), and
[EQ Legends Tools zones](https://eqlegendstools.com/zones/) (v5.1.19, updated
23 December). The official [November 17 notes](https://www.everquestlegends.com/patch-notes/eql-update-notes-11-17-2026)
confirm expanded names including Permafrost Keep, The Ruins of Old Guk and The
Ruins of Old Paineel. Common shortened names are not additional zones.

The [official Kunark page](https://www.everquestlegends.com/rulers-of-kunark)
confirms combined **Cabilis** and **Tomar's Terrorfields**, replacing Firiona Vie.
The community catalogs enumerate 25 distinct Kunark geographic names; official
marketing says 27 zones without a complete enumeration. The catalog includes the
25 supported names rather than guessing two more or duplicating raid instances.
Kelethin is part of Greater Faydark, not a separate zone option.

The [September 1 notes](https://www.everquestlegends.com/patch-notes/eql-update-notes-9-01-2026)
mark Freeport Sewers, Jaggedpine Forest, Caverns of Exile and Nedaria's Landing
inaccessible; they are excluded. Velious and its Growth/Mischief planes are outside
the requested scope.

## Progression systems

The progression catalog describes feedback subjects rather than an exhaustive list
of game mechanics. It covers experience and levelling, AA, class/race/deity unlocks,
reincarnation, combined item/spell/discipline upgrades, motes and fragments,
exaltations, achievements, collections, loot and reward distribution, and faction
progression. Arte unlocks and an Other option are intentionally omitted.

The combined **Item, Spell, Discipline upgrades** option is one value, including
its commas. Multiple selections use the same slash-separated storage as classes.
Existing posts may leave the field empty; adding the optional field requires no
database migration or automatic reclassification.

## Saved data and maintenance

The choices use canonical names as values, with case-insensitive exact matching;
there is no inferred abbreviation or alias matching. Existing saved free text is
not rewritten. Unmatched values remain readable and appear as removable unavailable
chips in the editor; authors select a supported replacement or clear them before
saving classification. New seed imports must satisfy the current catalog, so older
exports containing abbreviations may need explicit corrections before import.
Catalog renames/removals require considering existing posts, not silently replacing
their values. See [field behavior](feedback.md#topics-and-intent) and
[game packages](community.md#game-package).
