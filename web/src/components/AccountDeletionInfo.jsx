import React from "react";
import { t } from "../i18n.js";

export default function AccountDeletionInfo() {
  return (
    <main className="min-h-screen grid place-items-center p-4 sm:p-8" aria-labelledby="account-deletion-title">
      <section className="panel w-full max-w-2xl space-y-4">
        <h1 className="text-xl font-bold sm:text-2xl" id="account-deletion-title">{t("Request account deletion")}</h1>
        <p>
          {t(
            "Students, parents, teachers and other users must request account deletion through their respective institution.",
          )}
        </p>
        <p>
          {t(
            "Sign in to GAINT Academy and submit a password-confirmed account deletion request, or follow your institution's account-support process.",
          )}
        </p>
        <p>
          {t(
            "GAINT Academy does not publish a global account-deletion email address or contact URL.",
          )}
        </p>
        <a className="primary inline-flex items-center justify-center no-underline" href="/">
          {t("Sign in")}
        </a>
      </section>
    </main>
  );
}
