// eslint-plugin-jsx-a11y ships no type declarations. This declares only the
// part eslint.config.mts uses, so the config stays fully type-checked.
declare module "eslint-plugin-jsx-a11y" {
  import type { Linter } from "eslint";

  const plugin: {
    readonly flatConfigs: {
      readonly recommended: Linter.Config;
      readonly strict: Linter.Config;
    };
  };
  export default plugin;
}
