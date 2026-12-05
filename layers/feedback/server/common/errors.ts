export class FeedbackWriteError extends Error {
  code?: string
  statusCode: number
  retryAfterSeconds?: number
  constructor(statusCode: number, message: string, retryAfterSeconds?: number) {
    super(message)
    this.statusCode = statusCode
    this.retryAfterSeconds = retryAfterSeconds
  }
}
