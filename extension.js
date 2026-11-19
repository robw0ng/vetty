// Entry point: wires the shared refs and registers everything. The behavior lives in src/:
//   core.js (app, git, review-state, base, guided, content) — plumbing: process helpers, persisted
//                 review state, base-branch inference, Claude's review file, diff content providers
//   tree.js / todos.js / comments-view.js — the three views; review-nav.js — open/navigate/toggles
//   search.js   — the Search webview + scoped in-panel text search
//   comments.js / pr.js / guided-notes.js — local threads, the GitHub PR flow, Claude's notes
//   commands.js / stage.js / groups.js / branchpick.js — command handlers and the pickers
const vscode = require('vscode');
const core = require('./src/core');
const { app } = core;
const tree = require('./src/tree');
const todos = require('./src/todos');
const nav = require('./src/review-nav');
const search = require('./src/search');
const comments = require('./src/comments');
const commentsView = require('./src/comments-view');
const pr = require('./src/pr');
const cmds = require('./src/commands');
const stage = require('./src/stage');
const groups = require('./src/groups');

/** @param {vscode.ExtensionContext} context */
function activate(context) {
  app.context = context;
  core.updateDebugFlag();
  app.diffTree = new tree.DiffTree(context);
  app.todoTree = new todos.TodoTree(context);
  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(core.BASE_SCHEME, core.baseContentProvider),
    vscode.workspace.registerTextDocumentContentProvider(core.BLOB_SCHEME, core.blobContentProvider),
    vscode.window.registerFileDecorationProvider(tree.fileDecorations),
    vscode.window.registerWebviewViewProvider('vettySearch', new search.SearchView()),
    (app.diffTreeView = vscode.window.createTreeView('vettyView', { treeDataProvider: app.diffTree, canSelectMany: true })),
    (app.todoTreeView = vscode.window.createTreeView('vettyTodos', { treeDataProvider: app.todoTree, canSelectMany: true })),
    (app.commentsTreeView = vscode.window.createTreeView('vettyComments', {
      treeDataProvider: (app.commentsTree = new commentsView.CommentsTree(context)),
      canSelectMany: true,
    })),
    vscode.commands.registerCommand('vetty.commentGoTo', (rel, line, anchor) => commentsView.commentGoTo(rel, line, anchor)),
    vscode.commands.registerCommand('vetty.commentOpen', (item) => commentsView.commentOpen(context, item)),
    vscode.commands.registerCommand('vetty.commentEdit', (item) => commentsView.commentEdit(context, item)),
    vscode.commands.registerCommand('vetty.commentCopy', (item, sel) => commentsView.commentCopy(context, item, sel)),
    vscode.commands.registerCommand('vetty.copySection', (item) => commentsView.copySection(context, item)),
    vscode.commands.registerCommand('vetty.commentFileMenu', (item) => commentsView.commentFileMenu(context, item)),
    vscode.commands.registerCommand('vetty.commentDelete', (item, sel) => commentsView.commentDelete(context, item, sel)),
    vscode.commands.registerCommand('vetty.openTodo', (rel, line) => todos.openTodo(rel, line)),
    vscode.commands.registerCommand('vetty.copyTodos', () => todos.copyTodos()),
    vscode.commands.registerCommand('vetty.todoOpenItem', (item) => todos.todoOpenItem(item)),
    vscode.commands.registerCommand('vetty.todoCopyItems', (item, sel) => todos.todoCopyItems(item, sel)),
    vscode.commands.registerCommand('vetty.exportTodos', () => todos.exportTodos()),
    vscode.commands.registerCommand('vetty.openMatch', (rel, line, col, len) => nav.openMatch(rel, line, col, len)),
    vscode.commands.registerCommand('vetty.openAll', () => cmds.openAll(context)),
    vscode.commands.registerCommand('vetty.openUnviewed', () => cmds.openByViewed(context, false)),
    vscode.commands.registerCommand('vetty.openViewed', () => cmds.openByViewed(context, true)),
    vscode.commands.registerCommand('vetty.toggleViewed', () => cmds.applyViewed(context)),
    vscode.commands.registerCommand('vetty.markViewed', () => cmds.applyViewed(context, true)),
    vscode.commands.registerCommand('vetty.unmarkViewed', () => cmds.applyViewed(context, false)),
    vscode.commands.registerCommand('vetty.clearViewed', () => cmds.clearViewed(context)),
    // Tree (Activity Bar) commands.
    vscode.commands.registerCommand('vetty.treePickBranch', () => cmds.treePickBranch(context)),
    vscode.commands.registerCommand('vetty.treeRefresh', () => app.diffTree.load(true)), // manual: full rescan
    vscode.commands.registerCommand('vetty.treeOpenUnviewed', () => cmds.treeOpenUnviewed(context)),
    vscode.commands.registerCommand('vetty.treeOpenFile', (item, sel) => cmds.treeOpenFile(item, sel)),
    vscode.commands.registerCommand('vetty.treeOpenDiff', (item, sel) => cmds.treeOpenDiff(item, sel)),
    vscode.commands.registerCommand('vetty.openFigma', (item) => cmds.openFigma(item)),
    vscode.commands.registerCommand('vetty.treeView', (item, sel) => cmds.treeSetViewed(context, item, sel, true)),
    vscode.commands.registerCommand('vetty.treeUnview', (item, sel) => cmds.treeSetViewed(context, item, sel, false)),
    // Same handlers, stage-on-view titles ("View & Stage") — menus swap on config.vetty.stageOnView.
    vscode.commands.registerCommand('vetty.treeViewStage', (item, sel) => cmds.treeSetViewed(context, item, sel, true)),
    vscode.commands.registerCommand('vetty.treeUnviewStage', (item, sel) => cmds.treeSetViewed(context, item, sel, false)),
    vscode.commands.registerCommand('vetty.treeIgnore', (item, sel) => cmds.treeSetIgnored(context, item, sel, true)),
    vscode.commands.registerCommand('vetty.treeUnignore', (item, sel) => cmds.treeSetIgnored(context, item, sel, false)),
    vscode.commands.registerCommand('vetty.viewAsTree', () => nav.toggleNesting(context)),
    vscode.commands.registerCommand('vetty.viewAsList', () => nav.toggleNesting(context)),
    vscode.commands.registerCommand('vetty.diffSinceCommit', () => nav.toggleRange(context)),
    vscode.commands.registerCommand('vetty.diffWholeBranch', () => nav.toggleRange(context)),
    vscode.commands.registerCommand('vetty.sinceReviewOn', () => nav.toggleSinceReview(context)),
    vscode.commands.registerCommand('vetty.sinceReviewOff', () => nav.toggleSinceReview(context)),
    vscode.commands.registerCommand('vetty.guidedReviewOn', () => nav.toggleGuidedReview(context)),
    vscode.commands.registerCommand('vetty.guidedNotesExpand', () => nav.toggleGuidedNotes(context)),
    vscode.commands.registerCommand('vetty.guidedNotesCollapse', () => nav.toggleGuidedNotes(context)),
    vscode.commands.registerCommand('vetty.guidedReviewOff', () => nav.toggleGuidedReview(context)),
    vscode.commands.registerCommand('vetty.copyPaths', () => cmds.copyPaths()),
    vscode.commands.registerCommand('vetty.showMore', (key) => nav.showMore(key)),
    vscode.commands.registerCommand('vetty.fetch', () => cmds.fetchAndRefresh(context)),
    vscode.commands.registerCommand('vetty.pickFolder', () => cmds.pickFolder(context)),
    vscode.commands.registerCommand('vetty.reviewPr', () => pr.reviewPr(context)),
    vscode.commands.registerCommand('vetty.finishReview', () => pr.finishReview(context)),
    vscode.commands.registerCommand('vetty.submitReview', () => pr.submitReview(context)),
    vscode.commands.registerCommand('vetty.pullPrComments', () => pr.pullPrComments()),
    vscode.commands.registerCommand('vetty.nextUnviewed', () => nav.navigateUnviewed(context, 1)),
    vscode.commands.registerCommand('vetty.prevUnviewed', () => nav.navigateUnviewed(context, -1)),
    vscode.commands.registerCommand('vetty.viewCurrent', () => cmds.applyViewed(context)),
    vscode.commands.registerCommand('vetty.togglePrMode', () => pr.togglePrMode()),
    vscode.commands.registerCommand('vetty.stageViewed', () => stage.stageViewed(context)),
    vscode.commands.registerCommand('vetty.stageFile', (item, sel) => stage.stageFiles(context, item, sel)),
    vscode.commands.registerCommand('vetty.unstageFile', (item, sel) => stage.unstageFiles(context, item, sel)),
    vscode.commands.registerCommand('vetty.addToGroup', (item, sel) => groups.addToGroup(context, item, sel)),
    vscode.commands.registerCommand('vetty.removeFromGroup', (item, sel) => groups.removeFromGroup(context, item, sel)),
    vscode.commands.registerCommand('vetty.stageGroup', () => groups.stageGroup(context)),
    vscode.commands.registerCommand('vetty.markGroupViewed', () => groups.markGroupViewed(context)),
    vscode.commands.registerCommand('vetty.openGroup', () => groups.openGroup(context)),
    vscode.commands.registerCommand('vetty.ungroup', () => groups.ungroup(context)),
    vscode.commands.registerCommand('vetty.clearGroups', () => groups.clearGroups(context)),
    vscode.commands.registerCommand('vetty.collapseAll', () => nav.collapseFolders()),
    vscode.commands.registerCommand('vetty.expandAll', () => nav.expandAll()),
    vscode.commands.registerCommand('vetty.hideWhitespace', () => nav.toggleWhitespace(context)),
    vscode.commands.registerCommand('vetty.showWhitespace', () => nav.toggleWhitespace(context)),
    vscode.commands.registerCommand('vetty.revertFile', (item, sel) => stage.revertFiles(context, item, sel)),
    vscode.commands.registerCommand('vetty.revertToViewed', (item, sel) => stage.revertToViewed(context, item, sel)),
    vscode.commands.registerCommand('vetty.toggleStageOnView', () => stage.toggleStageOnView()),
    vscode.commands.registerCommand('vetty.showDebugLog', () => core.showDebugLog()),
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('vetty.debug')) core.updateDebugFlag();
      if (e.affectsConfiguration('vetty.ignorePatterns')) {
        core.resetIgnorePatterns();
        app.diffTree.load(); // regroup with the new patterns
      }
      if (!e.affectsConfiguration('vetty.pullRequests.enabled')) return;
      await core.updatePrMode();
      // Disabling mid-review → clean up the checkout so the user isn't stranded on the PR branch.
      if (!core.prEnabled() && context.workspaceState.get(core.REVIEW_KEY)) await pr.finishReview(context);
    }),
    vscode.commands.registerCommand('vetty.treeOpenGroup', (item) => groups.treeOpenGroup(item)),
    vscode.commands.registerCommand('vetty.treeMarkAllViewed', (item) => cmds.treeMarkAllViewed(context, item)),
    vscode.commands.registerCommand('vetty.treeMarkAllUnviewed', (item) => cmds.treeMarkAllUnviewed(context, item)),
    vscode.window.onDidChangeActiveTextEditor(() => core.updateViewedContext(context)),
    vscode.workspace.onDidSaveTextDocument(() => {
      core.updateViewedContext(context);
      core.refreshTree();
      app.todoTree.load();
    })
  );
  comments.initComments(context);

  vscode.commands.executeCommand('setContext', 'vetty.nested', app.diffTree.nested);
  vscode.commands.executeCommand('setContext', 'vetty.diffRange', core.diffRange(context));
  vscode.commands.executeCommand('setContext', 'vetty.sinceReview', core.sinceReviewOn(context));
  vscode.commands.executeCommand('setContext', 'vetty.guidedReview', core.guidedReviewOn(context));
  vscode.commands.executeCommand('setContext', 'vetty.guidedNotesExpanded', core.guidedNotesExpanded(context));
  vscode.commands.executeCommand('setContext', 'vetty.hideWhitespace', app.diffTree.hideWhitespace);
  vscode.commands.executeCommand('setContext', 'vetty.reviewing', !!context.workspaceState.get(core.REVIEW_KEY));
  pr.updatePrTitle(context);

  (async () => {
    // Resolve the repo toplevel first — it can sit ABOVE the opened folder (workspace = subdir of
    // the repo), and every git path join depends on it.
    await core.resolveRepoRoot();
    // Auto-refresh: react to git state (checkout/pull/commit) AND any working-tree edit, including
    // files written outside the editor (e.g. an AI tool editing files directly, no save event).
    const cwd = core.getCwd();
    if (cwd) {
      let timer = null;
      // `kind`: 'change' = an existing file's contents (the untracked list can't have moved);
      // anything else (create/delete, a .git event, no uri) also re-runs the untracked scan.
      app.bumpReload = (uri, kind) => {
        if (uri) core.dbg(`watch → reload: ${uri.fsPath ?? uri}`); // churn attribution
        if (kind !== 'change') app.diffTree.markUntrackedStale();
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => app.diffTree.load(), 400); // load() re-resolves the base (handles branch switches)
      };
      core.watchGitDir(context, app.bumpReload);
      // Working files, all roots. VS Code applies files.watcherExclude (node_modules, etc.) automatically.
      const fileWatcher = vscode.workspace.createFileSystemWatcher('**/*');
      // ...but its default excludes cover .git/objects only, NOT refs, logs, or index. Every git
      // command writes some of those, so without this filter a reload schedules another reload.
      // The .git files that genuinely matter are watchGitDir's job (HEAD, ORIG_HEAD, index).
      const bumpWorkingFile = (uri, kind) => {
        const p = (uri?.fsPath ?? String(uri)).replace(/\\/g, '/');
        // Both the contents AND the directory itself. Every git write goes through .git/index.lock,
        // and creating/removing that file mutates the .git DIRECTORY — which VS Code reports as a
        // change to `.../.git`, a path containing no '/.git/' segment. Miss that and the reload
        // loop survives with its index events already suppressed: a different door, same room.
        if (p.includes('/.git/') || p.endsWith('/.git')) return;
        app.bumpReload(uri, p.endsWith('/.gitignore') ? 'create' : kind); // an ignore edit changes the untracked set
      };
      fileWatcher.onDidChange((uri) => bumpWorkingFile(uri, 'change'));
      fileWatcher.onDidCreate((uri) => bumpWorkingFile(uri, 'create'));
      fileWatcher.onDidDelete((uri) => bumpWorkingFile(uri, 'delete'));
      context.subscriptions.push(fileWatcher);
      await core.detectGh(cwd);
      await core.pruneStaleState(context, cwd); // GC stale per-base state (deleted branches)
    }
    await app.diffTree.load(); // resolves the base for the current branch
    core.updateViewedContext(context);
  })();
}

function deactivate() {}

module.exports = { activate, deactivate };
