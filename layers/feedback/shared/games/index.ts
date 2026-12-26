import configuration from '../../../../config/game.json' with { type: 'json' }
import { fields } from '../input.ts'
import { eqlegends } from './eqlegends/index.ts'
import type { GamePackage } from './types.ts'

const games: GamePackage[] = [eqlegends]
const slug = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/** Fail builds for inconsistent package definitions instead of hiding fields or analytics. */
export function validateGamePackage(game: GamePackage): GamePackage {
  const invalid = (message: string): never => {
    throw new Error(`Invalid game package ${game.id}: ${message}`)
  }
  const uniqueIds = (ids: string[]) =>
    ids.every((id) => slug.test(id)) && new Set(ids).size === ids.length
  if (!slug.test(game.id) || !game.name.trim()) invalid('provide a stable game ID and name.')
  if (!game.topicGroups.length || !uniqueIds(game.topicGroups.map((group) => group.value))) {
    invalid('topic groups need unique stable IDs.')
  }
  if (!game.topics.length || !uniqueIds(game.topics.map((topic) => topic.id))) {
    invalid('topics need unique stable IDs.')
  }
  for (const topic of game.topics) {
    if (!topic.name.trim() || !game.topicGroups.some((group) => group.value === topic.group)) {
      invalid(`topic ${topic.id} needs a name and a supported group.`)
    }
    if (!uniqueIds(topic.fields.map((field) => field.key))) {
      invalid(`topic ${topic.id} has invalid or duplicate fields.`)
    }
    for (const field of topic.fields) {
      if (
        !field.label.trim() ||
        !['text', 'names', 'choice'].includes(field.kind) ||
        !Number.isSafeInteger(field.maxLength) ||
        field.maxLength < 1
      ) {
        invalid(`topic ${topic.id} has an invalid field ${field.key}.`)
      }
      if (field.kind === 'choice') {
        const normalized = field.options.map((option) => option.trim().toLowerCase())
        if (
          !field.options.length ||
          new Set(normalized).size !== normalized.length ||
          field.options.some(
            (option) =>
              !option.trim() ||
              option !== option.trim() ||
              option.includes('\0') ||
              option.length > field.maxLength ||
              (field.multiple && option.includes('/')),
          ) ||
          typeof field.multiple !== 'boolean' ||
          !Number.isSafeInteger(field.limit) ||
          field.limit < 1 ||
          (!field.multiple && field.limit !== 1)
        )
          invalid(`topic ${topic.id} has invalid choices for ${field.key}.`)
      }
    }
  }
  if (!game.subjectGroups.length || !uniqueIds(game.subjectGroups.map((group) => group.id))) {
    invalid('subject groups need unique stable IDs.')
  }
  for (const group of game.subjectGroups) {
    if (
      group.id === 'all' ||
      !group.label.trim() ||
      !group.singular.trim() ||
      !group.sources.length
    ) {
      invalid(`subject group ${group.id} needs labels and sources.`)
    }
    const sources = new Set<string>()
    for (const source of group.sources) {
      const topic = game.topics.find((topic) => topic.id === source.topicId)
      const key = `${source.topicId}:${source.field}`
      if (!topic?.fields.some((field) => field.key === source.field) || sources.has(key)) {
        invalid(`subject group ${group.id} has an unsupported or duplicate source ${key}.`)
      }
      sources.add(key)
    }
  }
  return game
}

export function selectGame(input: unknown): GamePackage {
  const value = fields(input, ['game'])
  const game = games.find((game) => game.id === value?.game)
  if (!game) throw new Error('Invalid config/game.json: select a supported game (eqlegends).')
  return validateGamePackage(game)
}

/** One build-time choice supplies the same public definitions to server, app and Storybook. */
export const selectedGame = selectGame(configuration)
export const topics = selectedGame.topics
export const topicGroups = selectedGame.topicGroups
export const getTopic = (id: string) => topics.find((topic) => topic.id === id)
