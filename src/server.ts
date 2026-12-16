import { Plugin } from "@opencode/plugin"

/**
 * Server entry. It runs no server-side logic: its only job is to register the plugin with a stable
 * id. The desktop GUI part in ./dist/gui-experimental.cjs inherits that id wherever the package is
 * installed from (npm, a local directory or a file: URL).
 */
export default Plugin.define({
  id: "zh-completion",
  setup() {
    return
  },
})
