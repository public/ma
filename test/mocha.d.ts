// web-test-runner runs the tests with Mocha's globals; these are the ones the tests use.
declare function describe(title: string, fn: () => void): void;
declare function it(title: string, fn: (this: { timeout(ms: number): void }) => void | Promise<unknown>): void;
declare function afterEach(fn: () => void | Promise<unknown>): void;
declare function after(fn: () => void | Promise<unknown>): void;
declare function before(fn: () => void | Promise<unknown>): void;
declare function beforeEach(fn: () => void | Promise<unknown>): void;
