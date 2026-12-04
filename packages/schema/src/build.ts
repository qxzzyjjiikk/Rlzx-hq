export * as Build from "./build.js"

import { Schema } from "effect"
import { Shell } from "./shell.js"
import { SessionID } from "./session-id.js"

export const Profile = Schema.Struct({
  id: Schema.String,
  command: Schema.String,
  script: Schema.String,
  before: Schema.String,
  after: Schema.String,
  revision: Schema.String,
  manager: Schema.String,
})
export type Profile = typeof Profile.Type

export const Snapshot = Schema.Struct({
  revision: Schema.String,
  complete: Schema.Boolean,
  files: Schema.Number,
})
export type Snapshot = typeof Snapshot.Type

export const Artifact = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  size: Schema.Number,
  sha256: Schema.String,
})
export type Artifact = typeof Artifact.Type

export const Run = Schema.Struct({
  id: Shell.ID,
  sessionID: SessionID,
  profile: Profile,
  source: Snapshot,
  status: Schema.Literals([
    "running",
    "passed",
    "failed",
    "cancelled",
    "timeout",
    "interrupted",
    "stale",
    "unverified",
  ]),
  startedAt: Schema.Number,
  finishedAt: Schema.optionalKey(Schema.Number),
  exit: Schema.optionalKey(Schema.Number),
  artifacts: Schema.Array(Artifact),
  warning: Schema.String,
})
export type Run = typeof Run.Type

export const Start = Schema.Struct({
  sessionID: SessionID,
  profileID: Schema.String,
  revision: Schema.String,
  trusted: Schema.Boolean,
  timeout: Schema.Int.check(Schema.isBetween({ minimum: 1_000, maximum: 3_600_000 })),
})
export type Start = typeof Start.Type
