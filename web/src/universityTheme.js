// Tailwind tokens shared by the University card, sign-in and workspace.
export const universityPalette = `
  [--u-primary:#175d6d] [--u-primary-hover:#104652] [--u-deep:#17252e]
  [--u-highlight:#64b5c4] [--u-highlight-light:#9edce5] [--u-focus:#28788b]
  [--u-bg:#f7fafb] [--u-surface:#fff] [--u-soft:#e3f1f3]
  [--u-text:#1c2e36] [--u-muted:#50646c] [--u-border:#d9e5e8]
  [--u-accent:var(--u-primary)] [--u-action-text:#fff]
`;

export const universityWorkspacePalette = `
  [--u-sidebar-bg:#f0f7f8] [--u-sidebar-surface:#e8f4f6]
  [--u-sidebar-active:#d8edf1] [--u-sidebar-border:#c9e1e6]
  [--u-sidebar-text:#23434c] [--u-sidebar-muted:#4b6870]
  dark:[--u-sidebar-bg:#17252e] dark:[--u-sidebar-surface:#243a44]
  dark:[--u-sidebar-active:#2c4b58] dark:[--u-sidebar-border:#45606c]
  dark:[--u-sidebar-text:#e8f0f3] dark:[--u-sidebar-muted:#bccfd5]
  dark:[--u-bg:#131e24] dark:[--u-surface:#1b2931] dark:[--u-soft:#223d47]
  dark:[--u-text:#edf7f9] dark:[--u-muted:#b5cbd2] dark:[--u-border:#36525e]
  dark:[--u-accent:#a0dce6] dark:[--u-focus:var(--u-highlight-light)]
  dark:scheme-dark
  [--brand-primary:var(--u-primary)] [--brand-on-primary:var(--u-action-text)]
  [--brand-accent:var(--u-highlight)] [--brand-on-accent:var(--u-deep)]
  [--focus-ring:var(--u-focus)]

  [--color-blue-50:#f0f8f9] [--color-blue-100:#e3f1f3] [--color-blue-200:#c6e4ea]
  [--color-blue-300:#9edce5] [--color-blue-400:#64b5c4] [--color-blue-500:#398b9e]
  [--color-blue-600:#216f81] [--color-blue-700:var(--u-primary)]
  [--color-blue-800:var(--u-primary-hover)] [--color-blue-900:#123944]
  [--color-blue-950:var(--u-deep)]
  [--color-indigo-50:var(--color-blue-50)] [--color-indigo-100:var(--color-blue-100)]
  [--color-indigo-200:var(--color-blue-200)] [--color-indigo-300:var(--color-blue-300)]
  [--color-indigo-400:var(--color-blue-400)] [--color-indigo-500:var(--color-blue-500)]
  [--color-indigo-600:var(--color-blue-600)] [--color-indigo-700:var(--color-blue-700)]
  [--color-indigo-800:var(--color-blue-800)] [--color-indigo-900:var(--color-blue-900)]
  [--color-indigo-950:var(--color-blue-950)]
`;

export const universityModuleClasses = `
  bg-(--u-bg)! text-(--u-text)!
  [&_button.primary:not(.danger):enabled]:bg-(--u-primary)!
  [&_button.primary:not(.danger):enabled]:border-(--u-primary)!
  [&_button.primary:not(.danger):enabled]:text-(--u-action-text)!
  [&_button.primary:not(.danger):enabled:hover]:bg-(--u-primary-hover)!
  [&_button.primary:not(.danger):enabled:hover]:border-(--u-highlight)!
  [&_input:is([type=checkbox],[type=radio])]:accent-(--u-accent)
  [&_:is(input,select,textarea):focus-visible]:outline-(--u-focus)!
  [&_:is(input,select,textarea):focus-visible]:border-(--u-focus)!
`;
