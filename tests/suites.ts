import type { TestSuite } from './run-suites.ts'

// A suite owns one fresh database and may include several related test files.
// Keep suites cohesive; adding a file does not require adding another suite.
export const suites: Record<'integration' | 'e2e', TestSuite[]> = {
  integration: [
    {
      name: 'database',
      files: [
        'server/db/db.integration.ts',
        'layers/feedback/server/posts/combined-topic.integration.ts',
        'layers/feedback/server/posts/hidden-fields.integration.ts',
        'layers/feedback/server/posts/game-packages.integration.ts',
        'server/db/readiness.integration.ts',
        'server/participation/migration.integration.ts',
        'layers/feedback/server/common/public-id.integration.ts',
        'server/db/example-data.integration.ts',
        'server/db/backup.integration.ts',
        'scripts/local-demo.integration.ts',
      ],
    },
    { name: 'authentication', files: ['layers/auth/server/auth.integration.ts'] },
    {
      name: 'feedback',
      files: [
        'layers/feedback/server/posts/posts.integration.ts',
        'layers/feedback/server/analytics/analytics.integration.ts',
        'layers/feedback/server/discussion/participation.integration.ts',
        'layers/feedback/server/discussion/contribution-types.integration.ts',
        'layers/feedback/server/review/outcomes.integration.ts',
        'layers/feedback/server/review/moderation.integration.ts',
        'layers/feedback/server/discussion/archived-content.integration.ts',
        'layers/feedback/server/subscriptions/subscriptions.integration.ts',
        'layers/feedback/server/posts/topics.integration.ts',
      ],
    },
  ],
  e2e: [
    { name: 'local-demo', files: ['tests/e2e/local-demo.e2e.ts'] },
    {
      name: 'application-smoke',
      files: [
        'tests/e2e/smoke.e2e.ts',
        'tests/e2e/accessibility.e2e.ts',
        'tests/e2e/appearance.e2e.ts',
        'layers/auth/tests/auth.e2e.ts',
        'layers/feedback/tests/posts/feedback.e2e.ts',
        'layers/feedback/tests/discussion/participation.e2e.ts',
        'layers/feedback/tests/discussion/contribution-types.e2e.ts',
        'layers/feedback/tests/review/outcomes.e2e.ts',
        'layers/feedback/tests/review/moderation.e2e.ts',
        'layers/feedback/tests/review/moderation-url.e2e.ts',
        'layers/feedback/tests/review/inspection.e2e.ts',
        'layers/feedback/tests/review/queue.e2e.ts',
        'layers/feedback/tests/analytics/dashboard.e2e.ts',
        'layers/feedback/tests/posts/topics.e2e.ts',
        'layers/feedback/tests/persistence-setup.e2e.ts',
      ],
      restartFiles: ['layers/feedback/tests/persistence.e2e.ts'],
    },
  ],
}
