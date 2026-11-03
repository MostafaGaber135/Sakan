// Base class for expected business-rule failures whose message is safe to show to users.
// Services throw a subclass; actions turn it into a form error through `@/lib/action-result`.
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
