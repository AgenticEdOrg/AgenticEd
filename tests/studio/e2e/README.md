# End-to-end tests

legacy.spec.mjs covers existing search/metrics layering, navigation, lesson/quiz/
portfolio persistence, certification links and the mocked chatbot on desktop and
mobile. Run `npm.cmd run test:e2e` from the repository root. External requests are
stubbed. Cross-lab journeys will be added once Studio exists; see docs/studio/TESTING.md.
