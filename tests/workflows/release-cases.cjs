function releaseContext(
  eventName = "workflow_dispatch",
  ref = "refs/heads/main",
) {
  return {
    eventName,
    ref,
    payload: { repository: { default_branch: "main" } },
  };
}

const releaseEvents = [
  ["workflow_dispatch", "refs/heads/main", true],
  ["schedule", "refs/heads/main", true],
  ["workflow_dispatch", "refs/tags/v1.2.3", true],
  ["pull_request", "refs/heads/main", false],
  ["push", "refs/heads/main", false],
  ["workflow_dispatch", "refs/heads/feature", false],
  ["schedule", "refs/tags/v1.2.3", false],
].map(([eventName, ref, allowed]) => ({
  context: releaseContext(eventName, ref),
  allowed,
}));

const invalidTags = ["", "v01.2.3", "v1.2.3-rc.1", "package@1.2.3", "v1.2.3\n"];

module.exports = { releaseContext, releaseEvents, invalidTags };
