// Approved fictional responses for the reviewed 2026-12-26 sample.
export const feedbackSeedResponses: Record<string, { body: string; relatedPost?: string }> = {
  'post-0001': {
    body: 'Thanks for flagging this. We’ll review how the tutorial explains invocations, stances and dungeon instances.',
  },
  'post-0015': {
    body: 'Thanks for the details; we’ll investigate. If you can reproduce it elsewhere, please add the zone and any error message.',
  },
  'post-0025': {
    body: 'Thanks, we’ll look into this. What’s your class combination, and does it happen with a freshly summoned pet?',
  },
  'post-0018': {
    body: 'Closing as a duplicate of “On Zone Guide.” Please add any further feedback there.',
    relatedPost: 'post-0004',
  },
  'post-0021': {
    body: 'We’re keeping the Backstab name for now. Clearer ability text should help explain the positioning rules.',
  },
}

export const feedbackSeedLockedPosts = new Set(['post-0003', 'post-0005', 'post-0018'])
