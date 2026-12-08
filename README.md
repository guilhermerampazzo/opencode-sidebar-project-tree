# OpenCode Sidebar Project Tree

A GUI plugin for OpenCode Desktop that makes the Customize sidebar easier to scan:

- shows how long ago each session was updated (`now`, `10min`, `2h`, `3d`);
- nests `/fork` sessions under their parent, with a `●` marker for the parent and `├─` / `└─` branches for children;
- collapses and expands a fork family by clicking its `●` / `○` bullet, and remembers the choice;
- highlights the project that has a running session with a soft background and a pulsing dot.

OpenCode already groups sessions by project and sorts them by activity. This plugin adds the time labels, the fork tree, and the running project highlight.

## Requirements

- OpenCode Desktop 2.4.5 or newer.
- Settings > Preferences > Interface layout: Side tabs.
- Settings > Experimental > Organize vertical sidebar: Customize.
- In the sidebar view options, sort by Updated.

## Install

```sh
opencode plugin add github:guilhermerampazzo/opencode-sidebar-project-tree
```

Or add it to `~/.config/opencode/opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:guilhermerampazzo/opencode-sidebar-project-tree"]
}
```

Restart OpenCode Desktop after the first install, or reload the window.

## How it works

The plugin is a single CommonJS GUI bundle. It reads `time.updated` and `fork.sessionID` through the desktop client, then decorates the sidebar DOM. It does not send data anywhere.

Fork rows are ordered parent first, then children. A fork whose parent is not visible in the current list appears at the top level. Sessions behind "Show more" get labels when they are rendered.

The list follows the session's `time.updated`, including activity in forks. Selecting a chat does not move it up by itself; a new message or agent activity does. This avoids the native open-tab rule that jumps a clicked chat to the top.

## Compatibility

The plugin targets OpenCode Desktop 2.4.5. It uses the DOM attributes of the Customize sidebar, so a future OpenCode release can change the selectors. The selectors live in `gui-experimental.cjs`.

## Author

Guilherme Rampazzo da Silva

## License

MIT
