const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const history = ts.transpileModule(
  fs.readFileSync("src/features/studio/useDesignHistory.ts", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;

module.exports = function studioHistory(hooks) {
  const context = {
    exports: {},
    require: (name) => {
      if (name === "react") return hooks;
      throw Error("Unexpected history dependency " + name);
    },
  };
  vm.runInNewContext(history, context);
  return context.exports.useDesignHistory;
};
