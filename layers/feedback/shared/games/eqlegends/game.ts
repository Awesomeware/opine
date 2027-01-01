import { eqlegendsClasses, eqlegendsProgressionSystems, eqlegendsZones } from './options.ts'
import type { DetailField, GamePackage } from '../types.ts'

const text = (key: string, label: string): DetailField => ({
  key,
  label,
  kind: 'text',
  maxLength: 200,
})
const names = (key: string, label: string): DetailField => ({
  key,
  label,
  kind: 'names',
  maxLength: 100,
})

const classes = (label: string): DetailField => ({
  key: 'classes',
  label,
  kind: 'choice',
  maxLength: 200,
  options: eqlegendsClasses,
  multiple: true,
  limit: 5,
})
const zone = (): DetailField => ({
  key: 'zone',
  label: 'Zone',
  kind: 'choice',
  maxLength: 200,
  options: eqlegendsZones,
  multiple: false,
  limit: 1,
})

export const eqlegends: GamePackage = {
  id: 'eqlegends',
  name: 'EQ: Legends',
  topicGroups: [
    { value: 'character', label: 'Character and combat' },
    { value: 'world', label: 'World and activities' },
    { value: 'experience', label: 'Game experience' },
    { value: 'services', label: 'Studio and services' },
  ],
  topics: [
    {
      id: 'abilities',
      name: 'Classes, builds, spells and abilities',
      icon: '🪄',
      group: 'character',
      description: 'Feedback about classes, builds, spells and abilities.',
      fields: [names('names', 'Spell or ability names'), classes('Class or class combination')],
    },
    {
      id: 'items',
      name: 'Items and equipment',
      icon: '🏹',
      group: 'character',
      description: 'Feedback about items and equipment.',
      fields: [names('names', 'Item names'), classes('Relevant class or build')],
    },
    {
      id: 'encounters',
      name: 'Zones, NPCs, and encounters',
      icon: '🗺️',
      group: 'world',
      description: 'Feedback about zones, npcs, and encounters.',
      fields: [zone(), names('names', 'NPC, enemy, or encounter names')],
    },
    {
      id: 'quests',
      name: 'Quests and other content',
      icon: '📜',
      group: 'world',
      description: 'Feedback about quests and other content.',
      fields: [names('names', 'Quest or content names'), zone()],
    },
    {
      id: 'progression',
      name: 'Progression and rewards',
      icon: '📈',
      group: 'world',
      description: 'Feedback about progression and rewards.',
      fields: [
        {
          key: 'systems',
          label: 'Progression system',
          kind: 'choice',
          maxLength: 200,
          options: eqlegendsProgressionSystems,
          multiple: true,
          limit: 5,
        },
      ],
    },
    {
      id: 'economy',
      name: 'Crafting, trading, and economy',
      icon: '🛠️',
      group: 'world',
      description: 'Feedback about crafting, trading, and economy.',
      fields: [names('names', 'Craft, item, or currency')],
    },
    {
      id: 'social',
      name: 'Social and group play',
      icon: '👥',
      group: 'world',
      description: 'Feedback about social and group play.',
      fields: [],
    },
    {
      id: 'events',
      name: 'Events',
      icon: '🎉',
      group: 'world',
      description: 'Feedback about events.',
      fields: [names('names', 'Event names')],
    },
    {
      id: 'interface',
      name: 'Interface and controls',
      icon: '💻',
      group: 'experience',
      description: 'Feedback about interface and controls.',
      fields: [text('feature', 'Screen, window, or action')],
    },
    {
      id: 'accessibility',
      name: 'Accessibility',
      icon: '♿',
      group: 'experience',
      description: 'Feedback about accessibility.',
      fields: [text('feature', 'Affected feature')],
    },
    {
      id: 'performance',
      name: 'Performance and stability',
      icon: '⚡',
      group: 'experience',
      description: 'Feedback about performance and stability.',
      fields: [],
    },
    {
      id: 'presentation',
      name: 'Art, audio, and world presentation',
      icon: '🎨',
      group: 'experience',
      description: 'Feedback about art, audio, and world presentation.',
      fields: [names('names', 'Asset, location, or content names')],
    },
    {
      id: 'general',
      name: 'General game feedback',
      icon: '🎮',
      group: 'experience',
      description: 'Feedback about general game feedback.',
      fields: [],
    },
    {
      id: 'communication',
      name: 'Communication and community relations',
      icon: '💬',
      group: 'services',
      description: 'Feedback about communication and community relations.',
      fields: [text('reference', 'Public reference link')],
    },
    {
      id: 'pricing',
      name: 'Pricing, shop, and value',
      icon: '🛍️',
      group: 'services',
      description: 'Feedback about pricing, shop, and value.',
      fields: [text('product', 'Product or offer')],
    },
    {
      id: 'service',
      name: 'Customer service',
      icon: '🤝',
      group: 'services',
      description: 'Feedback about customer service.',
      fields: [],
      privacyHelp:
        'Describe the support process and experience, not an individual ticket. All details are public: do not include account details, ticket IDs or payment data.',
      privateContact: 'support',
    },
    {
      id: 'enforcement',
      name: 'Fair play and enforcement',
      icon: '⚖️',
      group: 'services',
      description: 'Feedback about fair play and enforcement.',
      fields: [text('reference', 'Public policy link')],
      privacyHelp:
        'Describe policy and enforcement experience, not reports against individual players. All details are public; use the game’s private reporting channel for individual reports.',
      privateContact: 'report',
    },
  ],
  subjectGroups: [
    {
      id: 'zone',
      label: 'Zones',
      singular: 'zone',
      sources: [
        {
          topicId: 'encounters',
          field: 'zone',
        },
        {
          topicId: 'quests',
          field: 'zone',
        },
      ],
    },
    {
      id: 'item',
      label: 'Items',
      singular: 'item',
      sources: [
        {
          topicId: 'items',
          field: 'names',
        },
      ],
    },
    {
      id: 'class',
      label: 'Classes',
      singular: 'class',
      sources: [
        {
          topicId: 'abilities',
          field: 'classes',
        },
        {
          topicId: 'items',
          field: 'classes',
        },
      ],
    },
    {
      id: 'ability',
      label: 'Abilities',
      singular: 'ability',
      sources: [
        {
          topicId: 'abilities',
          field: 'names',
        },
      ],
    },
  ],
}
