import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeSubject, splitSubjectNames } from './subject-names.ts'

test('subject names split slash, hyphen, comma and semicolon and deduplicate normalized names', () => {
  assert.deepEqual(splitSubjectNames(' / Druid - Warrior,DRUID; Shadow Knight / warrior ;,- '), [
    'druid',
    'warrior',
    'shadow knight',
  ])
  assert.deepEqual(splitSubjectNames('Harm Touch-Rampage/Thrash,Checkmate;HARM TOUCH'), [
    'harm touch',
    'rampage',
    'thrash',
    'checkmate',
  ])
  assert.deepEqual(splitSubjectNames(' /- ,; '), [])
  assert.deepEqual(splitSubjectNames(''), [])
})

test('whitespace is collapsed within a name and never splits multi-word subjects', () => {
  assert.deepEqual(splitSubjectNames('　Harm\t\n\u00a0Touch　; Shadow\u202fKnight '), [
    'harm touch',
    'shadow knight',
  ])
  assert.deepEqual(splitSubjectNames('Druid Warrior'), ['druid warrior'])
  assert.equal(normalizeSubject('　PLANE\tOF\u2003HATE　'), 'plane of hate')
  assert.equal(normalizeSubject(' Druid / Warrior '), 'druid / warrior')
})
