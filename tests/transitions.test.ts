import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  canTransition,
  isTransitionRunning,
  pageArrived,
  supportsViewTransitions,
  transitionHistoryNavigation,
  transitionTo,
} from "../src/lib/transitions.ts";

type MockViewTransition = {
  update: () => Promise<void>;
  finish: () => void;
  cancel: () => void;
};

function installBrowser(t: TestContext, supported = true) {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const viewTransitions: MockViewTransition[] = [];
  const windowStub = {
    matchMedia: () => ({ matches: false }),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
  const documentStub: { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } } = {};

  if (supported) {
    documentStub.startViewTransition = (update) => {
      let finish!: () => void;
      let cancel!: () => void;
      const finished = new Promise<void>((resolve, reject) => {
        finish = resolve;
        cancel = () => reject(new Error("view transition cancelled"));
      });
      viewTransitions.push({ update, finish, cancel });
      return { finished };
    };
  }

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: windowStub,
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: documentStub,
  });
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow);
    else Reflect.deleteProperty(globalThis, "window");
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
  });

  return { viewTransitions };
}

async function completeViewTransition(
  record: MockViewTransition,
  navigation: Promise<void>,
) {
  const update = record.update();
  pageArrived();
  await update;
  record.finish();
  await navigation;
}

test("rapid internal-link requests issue only the first router navigation", async (t) => {
  const browser = installBrowser(t);
  const navigations: string[] = [];
  const first = transitionTo(() => navigations.push("/work/remyshoots"));
  const second = transitionTo(() => navigations.push("/profile"));

  assert.strictEqual(second, first, "duplicate requests join the active transition");
  assert.equal(browser.viewTransitions.length, 1);
  assert.deepEqual(navigations, []);
  await completeViewTransition(browser.viewTransitions[0], first);
  assert.deepEqual(navigations, ["/work/remyshoots"]);
  assert.equal(isTransitionRunning(), false);
});

test("repeated HOME clicks during an active transition are ignored", async (t) => {
  const browser = installBrowser(t);
  const navigations: string[] = [];
  const first = transitionTo(() => navigations.push("/"));
  const repeatedHomeClick = transitionTo(() => navigations.push("/"));
  const repeatedProjectClick = transitionTo(() => navigations.push("/work/pollen"));

  assert.strictEqual(repeatedHomeClick, first);
  assert.strictEqual(repeatedProjectClick, first);
  assert.equal(browser.viewTransitions.length, 1);
  await completeViewTransition(browser.viewTransitions[0], first);
  assert.deepEqual(navigations, ["/"]);
});

test("project-to-project transitions serialize and preserve the requested next route", async (t) => {
  const browser = installBrowser(t);
  const navigations: string[] = [];
  const next = transitionTo(() => navigations.push("/work/depthfirst"));
  assert.equal(browser.viewTransitions.length, 1);
  await completeViewTransition(browser.viewTransitions[0], next);

  const following = transitionTo(() => navigations.push("/work/makereign-academy"));
  assert.equal(browser.viewTransitions.length, 2);
  await completeViewTransition(browser.viewTransitions[1], following);
  assert.deepEqual(navigations, ["/work/depthfirst", "/work/makereign-academy"]);
  assert.equal(canTransition(), true);
});

test("a cancelled View Transition releases its lock and permits later navigation", async (t) => {
  const browser = installBrowser(t);
  const first = transitionTo(() => {});
  const update = browser.viewTransitions[0].update();
  browser.viewTransitions[0].cancel();
  pageArrived();
  await update;
  await first;
  assert.equal(isTransitionRunning(), false);
  assert.equal(canTransition(), true);

  const later = transitionTo(() => {});
  await completeViewTransition(browser.viewTransitions[1], later);
  assert.equal(isTransitionRunning(), false);
});

test("a synchronous router failure still releases the transition lock", async (t) => {
  const browser = installBrowser(t);
  const failed = transitionTo(() => {
    throw new Error("push failed");
  });
  const update = browser.viewTransitions[0].update();
  await update;
  browser.viewTransitions[0].finish();
  await failed;
  assert.equal(isTransitionRunning(), false);
  assert.equal(canTransition(), true);
});

test("an API call failure falls back to ordinary navigation", async (t) => {
  installBrowser(t);
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: () => {
      throw new Error("transition unavailable");
    },
  });
  const navigations: string[] = [];
  const failedTransition = transitionTo(() => navigations.push("/profile"));
  assert.deepEqual(navigations, ["/profile"]);
  pageArrived();
  await failedTransition;
  assert.equal(isTransitionRunning(), false);
});

test("browsers without View Transition support use the normal navigation fallback", async (t) => {
  installBrowser(t, false);
  const navigations: string[] = [];
  assert.equal(supportsViewTransitions(), false);
  assert.equal(transitionHistoryNavigation(() => navigations.push("popstate")), null);

  const navigation = transitionTo(() => navigations.push("/profile"));
  assert.deepEqual(navigations, ["/profile"]);
  assert.equal(isTransitionRunning(), true);
  pageArrived();
  await navigation;
  assert.equal(isTransitionRunning(), false);
});

test("back and forward transitions use the same lock without swallowing active popstate", async (t) => {
  const browser = installBrowser(t);
  const traversals: string[] = [];
  const back = transitionHistoryNavigation(() => traversals.push("back"));
  assert.ok(back);
  assert.equal(transitionHistoryNavigation(() => traversals.push("overlapping popstate")), null);
  await completeViewTransition(browser.viewTransitions[0], back);

  const forward = transitionHistoryNavigation(() => traversals.push("forward"));
  assert.ok(forward);
  await completeViewTransition(browser.viewTransitions[1], forward);
  assert.deepEqual(traversals, ["back", "forward"]);
  assert.equal(isTransitionRunning(), false);
});

test("twenty sequential HOME/project cycles always receive a fresh transition", async (t) => {
  const browser = installBrowser(t);
  const navigations: string[] = [];

  for (let cycle = 0; cycle < 20; cycle += 1) {
    const project = `/work/project-${cycle}`;
    const out = transitionTo(() => navigations.push(project));
    await completeViewTransition(browser.viewTransitions[cycle * 2], out);
    const home = transitionTo(() => navigations.push("/"));
    await completeViewTransition(browser.viewTransitions[cycle * 2 + 1], home);
    assert.equal(isTransitionRunning(), false, `cycle ${cycle + 1} must release its lock`);
  }

  assert.equal(navigations.length, 40);
  assert.deepEqual(navigations.filter((path) => path === "/").length, 20);
});

test("a new navigation succeeds after an earlier transition fully settles", async (t) => {
  const browser = installBrowser(t);
  const navigations: string[] = [];
  const home = transitionTo(() => navigations.push("/"));
  await completeViewTransition(browser.viewTransitions[0], home);
  assert.equal(canTransition(), true);

  const profile = transitionTo(() => navigations.push("/profile"));
  await completeViewTransition(browser.viewTransitions[1], profile);
  assert.deepEqual(navigations, ["/", "/profile"]);
  assert.equal(isTransitionRunning(), false);
});
