// Tailwind tokens shared by the University card, sign-in and workspace.
export const universityPalette = `
  [--u-primary:#762d46] [--u-primary-hover:#5d2036] [--u-deep:#361923]
  [--u-brass:#be995f] [--u-brass-light:#e4c496] [--u-focus:#986032]
  [--u-bg:#f8f3ed] [--u-surface:#fffdf9] [--u-soft:#f2e4e8]
  [--u-text:#33262b] [--u-muted:#6b555d] [--u-border:#e6d8d1]
  [--u-accent:var(--u-primary)] [--u-action-text:#fff]
`;

export const universityWorkspacePalette = `
  [--u-sidebar-surface:#522637] [--u-sidebar-active:#684052]
  [--u-sidebar-border:#805468] [--u-sidebar-text:#f5e8ed]
  [--u-sidebar-muted:#e0c9d2]
  dark:[--u-bg:#21181d] dark:[--u-surface:#2d2228] dark:[--u-soft:#3e2933]
  dark:[--u-text:#fcf0f3] dark:[--u-muted:#d8bfc8] dark:[--u-border:#533d47]
  dark:[--u-accent:#efb7cb] dark:[--u-focus:var(--u-brass-light)]
  dark:scheme-dark
  [--brand-primary:var(--u-primary)] [--brand-on-primary:var(--u-action-text)]
  [--brand-accent:var(--u-brass)] [--brand-on-accent:var(--u-deep)]
  [--focus-ring:var(--u-focus)]

  [--color-blue-50:#fcf4f6] [--color-blue-100:#f5e4ea] [--color-blue-200:#eed0db]
  [--color-blue-300:#e5b4c6] [--color-blue-400:#cc879f] [--color-blue-500:#aa5875]
  [--color-blue-600:#8a3f5a] [--color-blue-700:var(--u-primary)]
  [--color-blue-800:var(--u-primary-hover)] [--color-blue-900:#471b2b]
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
  [&_button.primary:not(.danger):enabled:hover]:border-(--u-brass)!
  [&_input:is([type=checkbox],[type=radio])]:accent-(--u-accent)
  [&_:is(input,select,textarea):focus-visible]:outline-(--u-focus)!
  [&_:is(input,select,textarea):focus-visible]:border-(--u-focus)!
`;
