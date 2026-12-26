// Approved fictional responses for the reviewed 2026-12-26 sample.
export const feedbackSeedResponses: Record<
  string,
  { body: string; locked?: boolean; relatedPost?: string }
> = {
  'post-0015': {
    body: 'Thanks for the details; we’ll investigate. If you can reproduce it elsewhere, please add the zone and any error message.',
  },
  'post-0025': {
    body: 'Thanks, we’ll look into this. What’s your class combination, and does it happen with a freshly summoned pet?',
  },
  'post-0018': {
    body: 'Closing as a duplicate of “On Zone Guide.” Please add any further feedback there.',
    relatedPost: 'post-0004',
    locked: true,
  },
  'post-0021': {
    body: 'We’re keeping the Backstab name for now. Clearer ability text should help explain the positioning rules.',
    locked: true,
  },
}
