<script setup lang="ts">
useHead({ title: 'About Opine' })
</script>

<template>
  <main id="main-content" class="content-column about-column" tabindex="-1">
    <h1>About Opine</h1>
    <p class="lead">
      Game feedback is valuable. So are different experiences and disagreements. Opine gives each
      perspective room to be heard, without making readers follow a long debate.
    </p>

    <div class="about-sections">
      <div>
        <section aria-labelledby="feedback-heading">
          <h2 id="feedback-heading">Start with your experience</h2>
          <p>
            Share what could work better, what you’d like to see, or what’s already working well.
            Choose a topic and intent to help others understand your feedback. Describe what
            happened and why it matters to you; you don’t need to have a solution.
          </p>
        </section>

        <section aria-labelledby="opinions-heading">
          <h2 id="opinions-heading">One person, one opinion</h2>
          <p>
            Each other player can leave one opinion on your feedback, choosing the type that best
            describes their contribution:
          </p>
          <ul>
            <li>
              <strong>Same experience:</strong>
              share how the feedback matches your experience.
            </li>
            <li>
              <strong>Context or example:</strong>
              add details that help others understand it.
            </li>
            <li>
              <strong>Different view:</strong>
              explain another experience or perspective.
            </li>
            <li>
              <strong>Suggestion:</strong>
              propose an idea and explain how it could help.
            </li>
          </ul>
          <p>
            Opinions appear in posting order, with filters for their types. You can edit your
            opinion once every 10 minutes, starting from when you post it. This keeps space for
            considered updates while discouraging back-and-forth exchanges through edits.
          </p>
          <p>
            The feedback author can update their original post and join Discussion, but cannot add
            an opinion to their own feedback.
          </p>
        </section>
      </div>
      <div>
        <section aria-labelledby="discussion-heading">
          <h2 id="discussion-heading">A separate place to talk</h2>
          <p>
            Questions, replies and longer exchanges belong in the Discussion tab. Everyone who is
            signed in can take part, including the feedback author. Keeping that conversation
            separate makes individual opinions easier to read and compare.
          </p>
          <p>
            This structure aims to reduce conversational noise, not eliminate disagreement or
            guarantee that every exchange will be constructive. The
            <NuxtLink to="/rules">community rules</NuxtLink>
            still apply in both spaces.
          </p>
        </section>

        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Help the team make feedback actionable</h2>
          <p>
            Community managers can search and filter feedback, track it privately, and publish
            clearly marked official responses. Those responses appear together above community
            opinions and Discussion, so the team’s position is easy to find. Follow a post to
            receive an in-app notification when an official response is published.
          </p>
          <p>
            Agree and Disagree counts are another way to express a view. They are not a
            representative survey, a ranking, or a promise that a change will be made. An official
            response explains the team’s position; it does not automatically mean a fix is coming.
          </p>
        </section>
      </div>
    </div>

    <p class="participation-note">
      Anyone can read feedback. Sign in with Discord to share feedback, add an opinion, join
      Discussion, react or follow a post. Locked posts remain readable but cannot receive new
      contributions or edits.
    </p>
    <NuxtLink to="/feedback">Explore community feedback →</NuxtLink>
  </main>
</template>

<style scoped>
.about-column {
  max-width: 1440px;
  line-height: 1.7;
}

h1 {
  margin-top: 0;
}

.lead {
  max-width: 80ch;
  font-size: 1.15rem;
  color: var(--color-text-muted);
}

.about-sections {
  display: grid;
  gap: 32px;
  margin-block: 32px;
}

.about-sections > div {
  display: flex;
  flex-direction: column;
  gap: 32px;
  min-width: 0;
}

section > :first-child {
  margin-top: 0;
}

section > :last-child {
  margin-bottom: 0;
}

@media (min-width: 1000px) {
  .about-sections {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 64px;
  }
}

h2 {
  margin-bottom: var(--space-3);
}

li {
  margin-block: var(--space-2);
}

.participation-note {
  color: var(--color-text-muted);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-6);
  margin-bottom: var(--space-6);
}
</style>
