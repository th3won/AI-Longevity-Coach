// Errors whose message is written for the user and can be shown as is.
export class CoachingError extends Error {}
export class PhotoError extends CoachingError {}
export class BackupError extends Error {}
